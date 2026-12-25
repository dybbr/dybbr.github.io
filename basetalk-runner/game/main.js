import { createPlay, autoStep, grade, badge, WINDOWS, noteY, clampSpeed, FEVER_COMBO } from './engine.js';
import { startTitle } from './title.js';
import { DL, initAudioStore, songData, download, enqueue, dequeue, removeSongs, setPaused, freeSpace } from './audiostore.js';
import { bgStart, bgStop, bgSong, genreHue } from './bg.js';
import { createCapsule } from './capsule.js';
import { loadLrc, karaokeList, lyricEditor } from './lyrics.js';
import { withNames } from './names.js';
import { resetFx, judgeFx, tickFx, holdSpark, holdEndFx, chordFx, drawFx, drawJudge, drawMilestone, setFxLow } from './fx.js';

const $ = id => document.getElementById(id);
// 피아노 건반식 흰/파랑. 6키는 전부 같은 두께 막대 노트(D6-15), 다른 키 모드는 폭·모양 차이로 레인 구분
const WHITE = '#F4F8FF', BLUE = '#1F5BFF';
const PRESSED = { [WHITE]: '#DCE2EE', [BLUE]: '#1A50E6' }; // 눌린 윗면: 살짝 어둡게
const W_ = WHITE, B_ = BLUE, GAP = 26; // 왼손 | 오른손 분리대 (짝수 모드)
// 키 모드 표 (SPEC v5). 흰/파랑 번갈아 좌우 대칭, 폭은 바깥·가운데가 넓음
const MODES = {
  // 5키: 오락실식 지그재그 (아래 흰 Z X C가 넓은 주 버튼, 위 파랑 S D는 좁고 작게), 가운데 분리대 없음
  5: { codes: ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC'], labels: ['Z', 'S', 'X', 'D', 'C'], colors: [W_, B_, W_, B_, W_], widths: [92, 54, 92, 54, 92], gap: 0, zigzag: true, skin: 'dugout' },
  4: { codes: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'], labels: ['D', 'F', 'J', 'K'], colors: [W_, B_, B_, W_], widths: [86, 96, 96, 86], skin: 'dugout' },
  6: { codes: ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'], labels: ['S', 'D', 'F', 'J', 'K', 'L'], colors: [W_, B_, W_, W_, B_, W_], widths: [70, 56, 80, 80, 56, 70] },
  8: { codes: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'], labels: ['A', 'S', 'D', 'F', 'J', 'K', 'L', ';'], colors: [B_, W_, B_, W_, W_, B_, W_, B_], widths: [52, 46, 46, 54, 54, 46, 46, 52], skin: 'diamond' },
};
const MODE_KEYS = [4, 5, 6, 8];
// 스킨: 배경·레인·노트·판정선·키캡 색만 다르고 엔진·판정·이펙트·가사·라이프 캡슐은 공용
const SKINS = {
  arena: { panel: 'rgba(3,6,24,.88)', sep: 'rgba(255,255,255,.08)', tint: 'rgba(31,91,255,.08)', floor: 'rgba(255,255,255,.10)',
    beamW: '255,255,255', beamB: '61,123,255', divider: '#01020a', divLine: '#36E6FF', judge: '#bff7ff', judgeGlow: '#36E6FF' },
  // 더그아웃 (design/Dugout.dc.html): 짙은 녹색 벽·잔디, 흰 공·초록 캡슐 노트, 호박색 판정선, 짙은 녹색 키캡
  dugout: { panel: '#050B08', sep: '#16271E', tint: 'rgba(63,174,94,.07)', floor: 'rgba(168,194,179,.14)',
    beamW: '255,248,225', beamB: '124,217,146', divider: '#0E1A14', divLine: '#2F4A3B', judge: '#FFB000', judgeGlow: '#FFB000' },
  // 다이아몬드 (design/Diamond.dc.html): 밤 경기장·관중석·잔디, 흙 내야 위 레인이 홈플레이트로 모이는 원근, 흰 분필 줄, 흰 판정선, 노란 키 빔
  diamond: { panel: null, sep: 'rgba(255,255,255,.45)', tint: 'rgba(29,95,208,.10)', floor: 'rgba(255,255,255,.2)',
    beamW: '255,210,63', beamB: '255,210,63', divider: 'rgba(40,20,8,.35)', divLine: '#F4F7FF', judge: '#F4F7FF', judgeGlow: '#ffffff' },
};
// 원근: 다이아몬드 스킨만 위로 갈수록 레인이 가운데로 모임 (화면 위 55% → 판정선 100%). 다른 스킨은 그대로
const persp = y => (SKIN === 'diamond' ? 0.55 + 0.45 * Math.max(0, Math.min(1, y / JY)) : 1);
const PX = (x, y) => (PL + PR) / 2 + (x - (PL + PR) / 2) * persp(y);
function quad(x0, x1, y0, y1) { g.beginPath(); g.moveTo(PX(x0, y0), y0); g.lineTo(PX(x1, y0), y0); g.lineTo(PX(x1, y1), y1); g.lineTo(PX(x0, y1), y1); g.closePath(); }
// 현재 판의 레인 배치 (setMode가 채움). 모양: 바깥 공, 가운데 굵은 막대, 나머지 얇은 막대
let KEYS, LABELS, COLORS, SHAPE, LANE_W, LANE_X, PL, PR, GX, gap, zigzag, SKIN = 'arena';
function setMode(k) {
  const m = MODES[k], h = k / 2, km = keymap(k); // 짝수면 h = 왼손 레인 수, 홀수면 가운데 = (k-1)/2
  KEYS = km.codes; LABELS = km.labels; COLORS = m.colors; LANE_W = m.widths; gap = m.gap ?? GAP; zigzag = !!m.zigzag; SKIN = SKINS[m.skin] ? m.skin : 'arena';
  SHAPE = KEYS.map((_, l) => (l === 0 || l === k - 1 ? 'ball' : l === h - 1 || l === h || l === (k - 1) / 2 ? 'thick' : 'thin'));
  LANE_X = [];
  for (let l = 0, x = (W - LANE_W.reduce((a, b) => a + b) - gap) / 2; l < k; x += LANE_W[l++]) {
    if (gap && l === h) x += gap;
    LANE_X.push(x);
  }
  PL = LANE_X[0]; PR = LANE_X[k - 1] + LANE_W[k - 1]; GX = gap ? LANE_X[h - 1] + LANE_W[h - 1] : PR;
}
const JCOLOR = { homerun: '#FFD23F', hit: '#36E6FF', bunt: '#7CFF9B', out: '#FF2E88' };
const JNAME = { homerun: 'HOMERUN', hit: 'HIT', bunt: 'BUNT', out: 'OUT' };
const DIFFS = ['intro', 'easy', 'normal', 'hard'], JUDGES = ['EASY', 'NORMAL', 'HARD'];
const dn = d => d === 'intro' ? '입문' : d.toUpperCase(); // [D6-03] 입문 = EASY 채보를 솎아 만든 가장 쉬운 단계
const QS = new URLSearchParams(location.search);
const M = QS.has('m'); // 스마트폰 4키 전용 (dybbr.github.io/basetalk-runner/m/ → game/?m). 기기 자동 판별은 안 함
// [D6-11] 태블릿(짧은 변 600px 이상): 손가락 화면이지만 4·5·6·8키 모두 · 곡 선택 패널을 넓게 (?tl=a|b|c 시안, ?tab 강제)
const TAB = M && (QS.has('tab') || Math.min(screen.width, screen.height) >= 600);
if (TAB) document.documentElement.classList.add('t');
let KB = !M; // 키보드로 치는 중 → 레인에 키 글자 (태블릿에 키보드를 붙이면 PC처럼)
const SP = M ? 'brm.' : 'br.';
const LY = ['a', 'b', 'c', 'd'].includes(QS.get('ly')) ? QS.get('ly') : 'd'; // [D6-02] 폰 가사: 하코 선택 D-2(레인 위에 흐릿하게 + 글자 톡톡). 다른 시안은 ?ly=a|b|c
const LYV = { a: { lead: 0, shown: 3 }, b: { lead: 1, shown: 3 }, c: { lead: 0, shown: 4 }, d: { lead: 0, shown: 2 } }[LY];
// [D6-15] 6키 건반 노트 (하코 선택 A 납작 막대): 6키는 야구공 없이 레인 폭 막대, 흰 건반 줄 = 흰 노트 · 파랑 건반 줄 = 파랑 노트
const keyNotes = () => SKIN === 'arena' && KEYS.length === 6;
const LFX = LY !== 'd' ? 0 : ['1', '2', '3'].includes(QS.get('lfx')) ? +QS.get('lfx') : 2; // [D6-02] D안 가사 효과: 기본 2(글자 톡톡), 시안 확인 ?lfx=1(박자 빛) 3(떠오르기)
if (LFX) LYV.fx = LFX;
if (M) document.documentElement.classList.add('ly-' + LY, ...(LFX ? ['lfx-' + LFX] : []));
if (QS.get('photo') === '0') document.documentElement.classList.add('nophoto'); // [D6-04] 예전 그림 배경으로
const RS = ['a', 'b', 'c'].includes(QS.get('rs')) ? QS.get('rs') : QS.get('rs') === '0' ? '' : 'b'; // [D6-05] 결과 화면 게임풍: 하코 선택 B 네온 아케이드 (?rs=a|c 다른 시안, ?rs=0 예전 글자 모습)
if (RS) document.documentElement.classList.add('rs-' + RS);
const TDBG = QS.has('touchdebug'); // 진단: 탭한 곳·인식된 레인·판정 오차(±ms)를 화면에 점으로
let AUTO = QS.has('auto'), AUTO_SKIP = +QS.get('auto') || 0; // 확인용 자동 플레이 (?auto, ?auto=8 이면 처음 8개는 일부러 놓침). 개발자 칸(Ctrl+Shift+D)에서도 바꿈

const store = {
  get: (k, d) => { const v = localStorage.getItem(SP + k); return v === null ? d : JSON.parse(v); },
  set: (k, v) => localStorage.setItem(SP + k, JSON.stringify(v)),
};
if (M) {
  document.documentElement.classList.add('m');
  const sheet = document.createElement('div');
  sheet.id = 'mSheet'; sheet.className = 'overlay';
  sheet.innerHTML = '<div class="sheet" role="dialog" aria-label="설정"><div class="sheetHead"><i class="grab"></i><b>설정</b><button id="mSheetClose">닫기</button></div></div>';
  document.body.append(sheet);
  const body = sheet.firstChild, secs = [...$('selOpts').children];
  if (!TAB) secs[0].style.display = 'none'; // MODE: 폰은 4키만 (태블릿은 4·5·6·8키) (.sec의 display가 hidden 속성을 덮어서 style로)
  // 설정 시트: 한 줄에 하나 (왼쪽 이름·설명, 오른쪽 스위치·버튼). 컨트롤은 원래 요소를 옮겨 와서 id·동작 그대로, 빈 원래 칸은 숨김
  const el = (tag, cls, html = '') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; return d; };
  const item = (name, desc, ...ctl) => { const d = el('div', 'mItem', `<div class="mTxt"><b>${name}</b>${desc ? `<small>${desc}</small>` : ''}</div>`); d.append(...ctl); return d; };
  const sec = (title, ...nodes) => { const d = el('section', 'mSec', `<h3>${title}</h3>`); d.append(...nodes); body.append(d); };
  const sw = id => { const inp = $(id), l = el('label', 'mSw'); l.setAttribute('aria-label', id); l.append(inp, inp.nextElementSibling); return l; }; // 체크박스 + 스위치 그림
  if (!TAB) { sec('판정', $('judges')); sec('배속', item('노트 속도', '빠를수록 노트 간격이 넓어져요', $('hsv').closest('.speed'))); } // 태블릿은 패널에 그대로
  const sfxLbl = $('sfxOn').closest('label');
  if (!TAB) sec('플레이', item('연습 모드', '탈락 없음 · TOP10에는 안 올라가요', sw('practice')), item('판정 오차 표시', 'FAST · SLOW와 ±ms', sw('showMs')), item('보기 효과', '가속 · 히든 · 서든', $('mods')));
  sec('화면', item('곡 목록 모양', '', $('wsSeg')), item('곡 고르기 버튼', '목록 아래 ▲▼·학년 버튼 띠', sw('keyStripOn'))); // [D6-18]
  const tkl = el('label', 'mSw', '<input id="tickOn" type="checkbox"><i></i>'); tkl.setAttribute('aria-label', 'tickOn');
  sec('소리', item('타격음', '', sw('sfxOn')), item('타격음 크기', '', $('sfxVol')), item('목록 넘김 틱', '곡이 지나갈 때 짧은 소리 · 진동', tkl));
  $('tickOn').checked = store.get('tickOn', true); $('tickOn').onchange = e => store.set('tickOn', e.target.checked);
  const syncItem = item('탭 싱크 맞추기', '블루투스 이어폰이면 꼭 맞춰 주세요', $('toSync')); syncItem.firstChild.append($('offv'));
  sec('싱크 · 저장 공간', syncItem, item('노래 저장 공간', '받아 둔 곡 보기 · 지우기', $('toStore')));
  for (const s of secs.slice(TAB ? 5 : 2)) s.style.display = 'none';
  if (TAB) sfxLbl.style.display = 'none'; // [D6-11] 태블릿: 판정·배속·연습·효과는 패널에, 소리·화면·싱크만 설정 시트
  $('toSync').textContent = '맞추기'; $('toStore').textContent = '열기';
  for (const id of ['toSync', 'toStore']) $(id).addEventListener('click', () => sheet.classList.remove('on')); // 시트에서 다른 화면으로 가면 시트는 닫음
  $('sysBox').hidden = false; $('pPause').textContent = '⏸'; $('pPause').setAttribute('aria-label', '일시정지'); $('start').textContent = 'PLAY BALL!';
  // 아래로 끌어내려도 닫힘 (위쪽 손잡이·제목 줄)
  { let y0 = null; const reset = () => { y0 = null; body.style.transform = ''; };
    body.addEventListener('pointerdown', e => { if (e.target.closest('.sheetHead') && !e.target.closest('button')) { y0 = e.clientY; body.setPointerCapture(e.pointerId); } });
    body.addEventListener('pointermove', e => { if (y0 != null) body.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
    body.addEventListener('pointerup', e => { if (y0 == null) return; const dy = e.clientY - y0; reset(); if (dy > 70) sheet.classList.remove('on'); });
    body.addEventListener('pointercancel', reset); }
  // 일시정지: 큰 세로 버튼 (아이콘) · 결과·싱크 글자
  $('pzGo').textContent = '▶  계속하기'; $('pzRetry').textContent = '↻  다시 하기'; $('pzQuit').textContent = '☰  곡 선택으로';
  $('toTitle').textContent = '⌂ 처음으로'; $('again').textContent = '↻ 다시 도전'; $('back').textContent = '곡 선택 ☰';
  $('sync').querySelector('h1').textContent = '탭 싱크 맞추기'; $('result').querySelector('h1').textContent = '결과'; $('pause').querySelector('.big').textContent = '일시정지';
  document.querySelector('#play aside:last-of-type .box .muted').textContent = '점수'; $('gaugeV').previousElementSibling.textContent = '라이프';
  $('nick').addEventListener('focus', () => setTimeout(() => $('nick').scrollIntoView({ block: 'center', behavior: 'smooth' }), 350)); // 키보드가 올라와도 입력칸이 보이게
  const row = document.createElement('div'); row.className = 'mRow';
  const set = document.createElement('button'); set.id = 'mSet'; set.textContent = '⚙ 설정';
  $('start').before(row); row.append(set, $('start'));
  set.onclick = () => sheet.classList.add('on');
  // [D6-01] 곡 선택 위쪽: 절대 위치로 겹치던 탭·저장 막대·처음으로를 흐름 배치로 (목록은 그 아래 남은 칸에서만 보임)
  const head = $('selHead'), mTop = document.createElement('div'), posRow = document.createElement('div'); // A안: 1줄 처음으로+저장 막대 · 2줄 학년 탭 · 3줄 곡 위치
  mTop.className = 'mTop'; posRow.className = 'mPosRow';
  $('selPos').before(posRow); posRow.append($('selPos'));
  mTop.append($('toTitle'), $('toTut'), $('dlBar')); head.prepend(mTop);
  $('mSheetClose').onclick = () => sheet.classList.remove('on');
  sheet.onclick = e => { if (e.target === sheet) sheet.classList.remove('on'); }; // 시트 바깥(어두운 곳)을 누르면 닫힘
  addEventListener('contextmenu', e => e.preventDefault()); // 길게 누르기 메뉴 막기
  const KH = [[/\s*\((Enter|Esc|R|Q|P|W|S|T|F|←|→|⌫|Space)\)/g, ''], [/Enter로 다시/g, '눌러서 다시'], [/←→ 학년 · Space 고르기/g, '학년을 눌러 고르기'],
    [/Enter·PLAY 한 번 더 · /g, 'PLAY를 한 번 더 누르면 시작 · '], [/Esc·여기 누르면 취소/g, '이 상자를 누르면 취소'], [/ · 플레이 중 ↑↓/g, ''], [/↑↓·1~8\s*/g, ''], [/↓ 받기/g, '받기'], [/↓ (?=\d)/g, '받기 '], [/^↓$/, '⬇']]; // 화살표도 키처럼 보여서 뺌
  const strip = root => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { let t = n.data; for (const [re, s] of KH) t = t.replace(re, s); if (t !== n.data) n.data = t; } };
  const mo = new MutationObserver(ms => ms.forEach(m => strip(m.target.nodeType === 3 ? m.target.parentNode : m.target)));
  for (const id of ['select', 'mSheet', 'dlSetup', 'dlSet', 'pause', 'result', 'sync', 'play']) { strip($(id)); mo.observe($(id), { subtree: true, childList: true, characterData: true }); }
  $('sync').querySelector('div').textContent = '딸깍 소리에 맞춰 화면을 탭하세요 (8번 이상). 첫 4박은 듣기만.';
  $('confirm').lastElementChild.textContent = 'PLAY를 한 번 더 누르면 시작 · 이 상자를 누르면 취소';
}
// 뒤로가기(안드로이드 뒤로 버튼·브라우저 뒤로): 앱 안에서 이전 화면으로. 플레이 중이면 일시정지, 일시정지 중이면 곡 선택으로, 타이틀에서는 앱 밖으로
// [D6-02] 폰·태블릿·PC 모두. 크롬은 손짓(탭·키) 없이 넣은 기록을 뒤로가기 때 건너뛰어 페이지를 나가 버리므로, 손짓이 있을 때 막이를 다시 넣음
let backArmed = false;
const pushGuard = () => { history.pushState({ br: 2 }, ''); backArmed = navigator.userActivation ? navigator.userActivation.isActive : true; };
history.replaceState({ br: 1 }, ''); pushGuard();
for (const k of ['pointerup', 'touchend', 'keydown']) addEventListener(k, () => { if (!backArmed && navigator.userActivation?.isActive !== false) pushGuard(); }, true);
addEventListener('popstate', () => {
  const scr = document.querySelector('.screen.on')?.id;
  if (scr === 'title' && !document.querySelector('.overlay.on')) return history.back();
  pushGuard();
  if ($('dlSet').classList.contains('on')) return closeDlSet(); // 맨 위 창부터
  if ($('dlSetup').classList.contains('on')) return closeDlSetup(0);
  if ($('mSheet')?.classList.contains('on')) return $('mSheet').classList.remove('on');
  if ($('tutAsk').classList.contains('on')) return $('tutNo').click(); // [D6-10]
  if ($('tutEnd').classList.contains('on')) return tutQuit(false);
  if (scr === 'play') { if (!G || G.deadAt) return; return G.paused ? $('pzQuit').click() : playEsc(); }
  if (scr === 'result') return $('back').click();
  if (scr === 'sync') return $('syncBack').click();
  if (scr === 'keyset' || scr === 'lrced') return dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
  if (scr === 'select') return confirmAt ? cancelConfirm() : goTitle(false);
});
const opt = { song: null, keys: M && !TAB ? 4 : store.get('keys', M ? 4 : 6), diff: store.get('diff', M ? 'intro' : 'normal') /* [D6-03] 폰은 입문 기본 */, judge: store.get('judge', 'NORMAL') /* [D6-11] 폰도 판정 NORMAL 기본 (하코 결정: 팀 순위 공정 · EASY는 연습용) */, hs: clampSpeed(store.get('speed', 2)), offset: store.get('offset', 0),
  practice: store.get('practice', false), mods: store.get('mods', []), showMs: store.get('showMs', true), sfxOn: store.get('sfxOn', true), sfxVol: store.get('sfxVol', 0.4) };

let ctx;
const audio = () => (ctx ||= new AudioContext());
// 폰 브라우저는 손가락을 '뗄 때'(touchend·pointerup·click)만 소리를 켜 줌 (누르는 순간 pointerdown은 안 됨).
// 꺼진 채로 남으면 판정 시계(ctx.currentTime)가 멈춰 노트가 안 움직임 → 뗄 때마다 꺼져 있으면 켬
if (navigator.audioSession) navigator.audioSession.type = 'playback'; // 아이폰 무음 스위치가 켜져 있어도 게임 소리
let audioOpened = false;
const openAudio = () => {
  const c = audio();
  if (c.state !== 'running') c.resume().catch(() => {});
  if (!audioOpened) { audioOpened = true; const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); } // 아이폰: 무음 한 번으로 잠금 해제
};
for (const k of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(k, () => { if (!G?.paused) openAudio(); }, { capture: true, passive: true });
const buffers = new Map();
let songs = [], allSongs = [], tab = store.get('tab', 0); // songs = 지금 학년 탭의 곡 (휠에 도는 목록)

let wake = null;
async function keepAwake(on) {
  try {
    if (on && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => (wake = null)); }
    else if (!on && wake) { await wake.release(); wake = null; }
  } catch {} // 안 되는 기기·권한 없음은 그냥 진행
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('play').classList.contains('on')) keepAwake(true); });
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  id === 'select' ? (selectEnter(), fitSelect()) : selectLeave();
  setPaused(id === 'play'); // 게임 중엔 뒤에서 받기 멈춤 (끊김 방지)
  keepAwake(id === 'play');
  if (id === 'select' && DL.web && !store.get('dlAsked', false)) openDlSetup(); // 받기 모드로 처음 켰을 때 한 번
  if (id === 'select') maybeTutAsk(); // [D6-03] 폰에서 처음이면 튜토리얼을 한 번 권함
  fitScreen();
}
// 결과·설정 화면: 창 배율로 키운 뒤에도 세로로 넘치면 넘치지 않을 때까지 조금씩 줄임
function fitScreen() {
  const el = document.querySelector('#result.on, #lrced.on, #keyset.on, #sync.on');
  if (!el) return;
  let z = 1; el.style.setProperty('--z', z);
  if (M) return; // 폰: 줄이지 않고 세로로 스크롤
  while (z > 0.5 && el.scrollHeight > el.clientHeight + 1) el.style.setProperty('--z', (z -= 0.05).toFixed(2));
}

// 등급·배지 표시 (SPEC v8): SSS·SS·S 금색, A·B 은색, C 이하 무채색
const gradeOf = r => grade(r.score, r.failed);
const gradeClass = g => (/^S/.test(g) ? 'g-gold' : /^[AB]$/.test(g) ? 'g-silver' : 'g-gray');
const gradeHTML = r => { const g = gradeOf(r); return `<span class="${gradeClass(g)}">${g}</span>`; };
const badgeHTML = r => { const b = badge(r); return (b ? ` <span class="badge ${b === 'PERFECT' ? 'pf' : 'fc'}">${b === 'PERFECT' ? 'PERFECT' : 'FC'}</span>` : '') + modsHTML(r.mods); };
// 보기 효과 (판정·시계와 무관, 노트 그리는 방식만): 가속·히든·서든. 기록엔 ACC/HID/SUD 배지
const MODS = ['accel', 'hidden', 'sudden'], MOD_SHORT = { accel: 'ACC', hidden: 'HID', sudden: 'SUD' }, MOD_NAME = { accel: '가속', hidden: '히든', sudden: '서든' };
const modsHTML = m => (m || []).map(k => ` <span class="badge mod">${MOD_SHORT[k]}</span>`).join('');

// ---------- 곡 선택 (휠 캐러셀) ----------
const info = new Map(); // song.id → { easy:{n,bpm,test}, ... }
let sel = 0, pos = 0, wheelRaf = 0, cards = [];
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const mod = (a, n) => ((a % n) + n) % n;
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

async function loadSongs() {
  const ids = await (await fetch('../songs/index.json', { cache: 'no-cache' })).json(); // 곡·채보가 계속 늘어서 매번 서버에 확인 (안 바뀌었으면 304)
  // ⚡ 대연초 앱 v2.233.0: 곡 정보는 all.json 한 파일로 (예전엔 곡마다 meta.json 을 417번 받음) · all.json 에 없는 곡만 따로 받음
  const all = await fetch('../songs/all.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []);
  const byId = new Map((Array.isArray(all) ? all : []).filter(m => m && m.id).map(m => [m.id, m]));
  allSongs = (await Promise.all(ids.map(id => byId.get(id) || fetch(`../songs/${id}/meta.json`, { cache: 'no-cache' }).then(r => r.json())))).map(withNames); // 🔒 이름은 이 기기의 대연초 앱 명단으로 채움 (names.js)
  allSongs.sort((a, b) => (a.grade || 9) - (b.grade || 9) || a.no - b.no || verOrd(a) - verOrd(b) || a.title.localeCompare(b.title, 'ko')); // 학년 → 배번 → 숏·롱·추가 순
  opt.song = allSongs.find(s => s.id === store.get('song')) || allSongs[0];
  await initAudioStore(allSongs, QS.has('web')); // ?web = 로컬 mp3가 있어도 받기 모드로 (확인용)
  DL.onChange = dlChanged; applyDlMode();
  $('selMain').onwheel = e => { e.preventDefault(); moveSel(Math.sign(e.deltaY)); };
  applyWs();
  TABS = [0, ...new Set(allSongs.map(s => s.grade).filter(Boolean)), ...Object.keys(FOLDERS)]; // 곡 meta의 학년으로 탭을 만듦 (이미 학년 순 정렬) + [D6-18] 폴더
  setTab(TABS.includes(tab) ? tab : 0, 0);
}
const verOrd = s => /^숏/.test(s.version) ? 0 : /^롱/.test(s.version) ? 1 : 1 + (parseInt(String(s.version).replace(/\D/g, '')) || 50);
let TABS = [0]; const tabName = g => FOLDERS[g] || (g ? g + '학년' : '전체');
// [D6-18] B 폴더·정렬 (하코 선택 A+B): 학년 탭 뒤에 ★즐겨찾기·🕘최근·🆕안 해 본 곡, 정렬(학년·레벨·제목), 🎲 랜덤. 모두 이 기기에만 저장
const FOLDERS = { fav: '★ 즐겨찾기', recent: '🕘 최근', new: '🆕 새 도전' };
const SORTS = { grade: '학년순', level: '레벨순', title: '제목순' };
let sortBy = SORTS[store.get('sort')] ? store.get('sort') : 'grade', LEVELS = {};
fetch('../charts/levels.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : {})).then(j => { LEVELS = j || {}; if (sortBy === 'level' && allSongs.length) setTab(tab, 0); }).catch(() => {}); // dev/tools/levels.py 로 만든 레벨 모음
const favSet = () => new Set(store.get('favs', []));
function toggleFav(s = opt.song) {
  if (!s) return; const f = favSet(); f.has(s.id) ? f.delete(s.id) : f.add(s.id); store.set('favs', [...f]);
  $('msg').textContent = f.has(s.id) ? `★ 즐겨찾기에 넣었어요 · ${s.title}` : `즐겨찾기에서 뺐어요 · ${s.title}`;
  if (tab === 'fav') setTab('fav', 0); else renderSelect();
}
function pushRecent(id) { store.set('recent', [id, ...store.get('recent', []).filter(x => x !== id)].slice(0, 30)); }
function playedIds() { // 기록이 있거나 최근에 한 곡 (이 기기)
  const ids = new Set(store.get('recent', [])), re = new RegExp('^' + SP.replace(/[.|]/g, '\\$&') + 'rank\\.(.+)\\.\\d+k\\.');
  for (let i = 0; i < localStorage.length; i++) { const m = re.exec(localStorage.key(i) || ''); if (m) ids.add(m[1]); }
  return ids;
}
const lvKey = s => LEVELS[s.id]?.[opt.keys]?.[opt.diff === 'intro' ? 'easy' : opt.diff] ?? 99; // 입문은 EASY 레벨 순서
function sortSongs(list) {
  if (sortBy === 'title') return list.slice().sort((a, b) => a.title.localeCompare(b.title, 'ko'));
  if (sortBy === 'level') return list.slice().sort((a, b) => lvKey(a) - lvKey(b) || allSongs.indexOf(a) - allSongs.indexOf(b));
  return list;
}
function folderSongs(g) {
  if (g === 'fav') { const f = favSet(); return sortSongs(allSongs.filter(s => f.has(s.id))); }
  if (g === 'recent') return store.get('recent', []).map(id => allSongs.find(s => s.id === id)).filter(Boolean); // 최근은 한 순서 그대로
  if (g === 'new') { const p = playedIds(); return sortSongs(allSongs.filter(s => !p.has(s.id))); }
  return sortSongs(allSongs.filter(s => !g || s.grade === g));
}
function cycleSort() { const ks = Object.keys(SORTS); sortBy = ks[(ks.indexOf(sortBy) + 1) % ks.length]; store.set('sort', sortBy); $('msg').textContent = `정렬: ${SORTS[sortBy]}`; setTab(tab, 0); }
function pickRandom() {
  const n = songs.length; if (n < 2) return;
  let k; do k = Math.floor(Math.random() * n); while (songs[k] === opt.song);
  moveSel(Math.round(mod(k - mod(sel, n) + n / 2, n) - n / 2));
}
// 학년 탭: 휠 목록을 바꾸고, 지금 곡이 없으면 그 학년 첫 곡으로. dir = 슬라이드 방향
function setTab(g, dir = 1) {
  tab = g; store.set('tab', g);
  songs = folderSongs(g);
  if (!songs.length) { songs = sortSongs(allSongs); $('msg').textContent = `${tabName(g)}에 곡이 없어요${g === 'fav' ? ' · 곡 이름 옆 ☆를 누르거나 V 키로 넣어요' : ''} · 전체 곡을 보여 줘요`; }
  const prev = opt.song;
  if (!songs.includes(opt.song)) { opt.song = songs[0]; store.set('song', opt.song.id); }
  stopFlick(); sel = pos = songs.indexOf(opt.song); tw = null;
  $('wheel').innerHTML = '';
  cards = songs.map((s, i) => {
    const c = document.createElement('div');
    c.className = 'card';
    c.style.setProperty('--h', genreHue(s.genre));
    c.onclick = e => { if (e.target.closest('.fv') && songs[i] === opt.song) return toggleFav(); moveSel(Math.round(mod(i - pos + songs.length / 2, songs.length) - songs.length / 2)); }; // 클릭은 선택만, 시작은 PLAY BALL/Enter · [D6-18] 고른 곡의 ☆는 즐겨찾기
    $('wheel').append(c);
    return c;
  });
  $('gradeTabs').innerHTML = TABS.map((t, i) => `${t === 'fav' ? '<i class="br"></i>' : ''}<button class="${t === tab ? 'sel' : ''}${FOLDERS[t] ? ' fd' : ''}" data-i="${i}">${tabName(t)}</button>`).join('')
    + `<button class="srt" id="sortBtn" title="정렬 바꾸기">⇅ ${SORTS[sortBy]}</button><button class="rnd" id="rndBtn" title="랜덤으로 한 곡">🎲 랜덤</button><span class="muted">Q · E · Tab · G 정렬 · R 랜덤 · V 즐겨찾기</span>`;
  $('gradeTabs').querySelectorAll('button[data-i]').forEach(b => (b.onclick = () => { const i = +b.dataset.i; setTab(TABS[i], Math.sign(i - TABS.indexOf(tab)) || 1); }));
  $('sortBtn').onclick = cycleSort; $('rndBtn').onclick = pickRandom;
  { const gt = $('gradeTabs'), b = gt.querySelector('.sel'); if (b && gt.scrollWidth > gt.clientWidth) gt.scrollTo({ left: b.offsetLeft - (gt.clientWidth - b.offsetWidth) / 2, behavior: RM.matches || !dir ? 'auto' : 'smooth' }); } // 고른 학년 탭이 보이게
  if (dir && !RM.matches) { const w = $('wheel'); w.style.setProperty('--dx', dir * 60 + 'px'); w.classList.remove('tabIn'); void w.offsetWidth; w.classList.add('tabIn'); }
  renderSelect(); layoutCards();
  if (dir && prev !== opt.song && $('select').classList.contains('on')) { stopPreviewTimer(); songFocus(); }
}
const stepTab = d => setTab(TABS[mod(TABS.indexOf(tab) + d, TABS.length)], d);
// ---------- 음원 받기 (웹 배포, BR-엔진-37) ----------
const MB = b => (b >= 1e9 ? (b / 1e9).toFixed(1) + 'GB' : Math.max(0, Math.round(b / 1e6)) + 'MB');
const sizeOf = list => list.reduce((a, s) => a + (s.sizeBytes || 0), 0);
const grades = () => [...new Set(allSongs.map(s => s.grade).filter(Boolean))];
const dlState = s => (!DL.web || DL.saved.has(s.id) ? 'ok' : DL.prog.get(s.id)?.fail ? 'fail' : DL.prog.has(s.id) ? 'dl' : 'no');
const dlPct = s => { const p = DL.prog.get(s.id); return p?.total ? Math.min(99, Math.floor(p.got / p.total * 100)) : 0; };
function dlBadge(s) {
  if (!DL.web) return '';
  const st = dlState(s);
  return `<span class="dlb ${st}" data-dl="${s.id}">${st === 'ok' ? '● 저장됨' : st === 'dl' ? `◔ ${dlPct(s)}%` : st === 'fail' ? '! 다시 받기' : `↓ ${MB(s.sizeBytes || 0)}`}</span>`;
}
function dlChanged(id) {
  const s = id && allSongs.find(x => x.id === id);
  if (s) document.querySelectorAll(`.dlb[data-dl="${id}"]`).forEach(el => (el.outerHTML = dlBadge(s)));
  else if ($('select').classList.contains('on')) return renderSelect(); // 인터넷 연결 바뀜 등
  renderDlBar();
  if (s === opt.song) renderDlSel();
  if ($('dlSet').classList.contains('on') && (!s || DL.saved.has(id) || DL.prog.get(id)?.fail)) renderDlSet();
}
// 고른 곡: 원형 % 게이지 + PLAY 버튼이 %만큼 차오름
function renderDlSel() {
  const s = opt.song, b = $('start'), r = $('dlRing');
  if (!s) return;
  const st = dlState(s), p = dlPct(s), off = !navigator.onLine;
  r.hidden = st === 'ok';
  b.classList.toggle('dling', st !== 'ok');
  if (st === 'ok') { if (b.dataset.dl) { delete b.dataset.dl; b.textContent = confirmAt ? '한 번 더 눌러 시작!' : 'PLAY BALL! (Enter)'; } return; }
  b.dataset.dl = 1; b.style.setProperty('--dlp', p + '%'); r.style.setProperty('--p', p + '%');
  b.textContent = off ? '인터넷 없음 · 저장된 곡만 시작' : st === 'dl' ? `받는 중 ${p}% · 끝나면 바로 시작` : st === 'fail' ? '받기 실패 · Enter로 다시 받기' : `↓ 받기 ${MB(s.sizeBytes || 0)} (Enter)`;
  r.innerHTML = `<b>${st === 'dl' ? p + '%' : st === 'fail' ? '!' : '↓'}</b><small>${off ? '인터넷 없음' : st === 'dl' ? '받는 중' : st === 'fail' ? '실패' : '안 받음'}</small>`;
}
// 곡 선택 화면 오른쪽 위: 저장된 곡 n/전체 막대 (누르면 저장 공간)
function renderDlBar() {
  const b = $('dlBar');
  b.hidden = !DL.web;
  if (!DL.web) return;
  const n = DL.saved.size, N = allSongs.length, q = DL.queue.length;
  b.innerHTML = `<span>저장된 곡</span><b>${n} / ${N}</b><i style="--p:${N ? n / N * 100 : 0}%"></i>${!navigator.onLine ? '<em class="off">인터넷 없음</em>' : q ? `<em>${DL.paused ? '게임 중 멈춤' : '받는 중'} · 남은 ${q}곡</em>` : ''}`;
}
$('dlBar').onclick = () => openDlSet();
addEventListener('online', () => { if (DL.web && opt.song && dlState(opt.song) === 'fail') download(opt.song).catch(() => {}); }); // 다시 연결되면 고른 곡부터 다시 받기
// 받는 방법: song(곡마다) · grade(학년별, dlGrades) · all(전체) — 학년별·전체는 뒤에서 차례로
function applyDlMode() {
  if (!DL.web) return;
  const mode = store.get('dlMode', 'song'), dg = store.get('dlGrades', []), first = allSongs.filter(s => s.grade === opt.song?.grade); // 지금 학년부터
  dequeue();
  const want = mode === 'all' ? allSongs : mode === 'grade' ? allSongs.filter(s => dg.includes(s.grade)) : [];
  enqueue([...new Set([...first.filter(s => want.includes(s)), ...want])].map(s => s.id));
}
// DL1: 처음 켰을 때 받는 방법 고르기 (↑↓ 고르기 · ←→ 학년 · Space 학년 고르기 · Enter 시작 · Esc 나중에)
let dlPick = null;
function openDlSetup() { dlPick = { opt: 0, grades: new Set(store.get('dlGrades', [])), gi: 0 }; renderDlSetup(); $('dlSetup').classList.add('on'); }
function renderDlSetup() {
  const P = dlPick, G = grades(), gs = g => sizeOf(allSongs.filter(s => s.grade === g));
  $('dlSetup').innerHTML = `<div class="dlp" role="dialog" aria-label="노래 저장 방법">
    <h2>노래를 이 기기에 저장할까요?</h2><p class="muted">한 번 저장한 곡은 다음부터 인터넷 없이 바로 시작돼요. 나중에 SYSTEM › 저장 공간에서 언제든 바꿀 수 있어요.</p>
    <button class="dlo${P.opt === 0 ? ' sel' : ''}" data-o="0"><i></i><span><b>고를 때마다 한 곡씩 받기 <em>추천</em></b><small>지금 받는 것 없음 · 곡을 처음 고를 때 약 ${MB(sizeOf(allSongs) / allSongs.length)}씩</small></span><strong>0MB</strong></button>
    <div class="dlo${P.opt === 1 ? ' sel' : ''}" data-o="1"><div class="dlrow"><i></i><span><b>학년 골라서 받기</b><small>←→ 학년 · Space 고르기</small></span><strong>${MB([...P.grades].reduce((a, g) => a + gs(g), 0))}</strong></div>
      <div class="dlgs">${G.map((g, i) => `<button class="${P.grades.has(g) ? 'on' : ''}${P.opt === 1 && P.gi === i ? ' cur' : ''}" data-g="${g}">${P.grades.has(g) ? '✓ ' : ''}${g}학년 ${MB(gs(g))}</button>`).join('')}</div></div>
    <button class="dlo${P.opt === 2 ? ' sel' : ''}" data-o="2"><i></i><span><b>전체 받기</b><small>${allSongs.length}곡 · 와이파이에서 받는 걸 권해요</small></span><strong>${MB(sizeOf(allSongs))}</strong></button>
    <div class="dlf"><span class="muted" id="dlFree"></span><button id="dlLater">나중에 (Esc)</button><button id="dlGo" class="go">이대로 시작 (Enter)</button></div></div>`;
  freeSpace().then(f => { if (f != null && $('dlFree')) $('dlFree').textContent = `이 기기 남은 저장 공간 약 ${MB(f)}`; });
}
$('dlSetup').onclick = e => {
  const P = dlPick, g = e.target.closest('[data-g]'), o = e.target.closest('[data-o]');
  if (e.target.closest('#dlLater')) return closeDlSetup(0);
  if (e.target.closest('#dlGo')) return closeDlSetup(P.opt);
  if (g) { const v = +g.dataset.g; P.grades.has(v) ? P.grades.delete(v) : P.grades.add(v); P.opt = 1; } else if (o) P.opt = +o.dataset.o; else return;
  renderDlSetup();
};
function closeDlSetup(o) {
  const dg = [...dlPick.grades];
  store.set('dlAsked', true); store.set('dlGrades', dg);
  store.set('dlMode', o === 2 ? 'all' : o === 1 && dg.length ? 'grade' : 'song'); // 나중에 = 한 곡씩
  $('dlSetup').classList.remove('on');
  applyDlMode(); renderSelect(); maybeTutAsk();
}
function dlKey(e) {
  if ($('dlSetup').classList.contains('on')) {
    const P = dlPick, G = grades();
    e.preventDefault();
    if (e.repeat) return true;
    if (e.code === 'Escape') return closeDlSetup(0), true;
    if (e.code === 'Enter') return closeDlSetup(P.opt), true;
    if (/^Arrow(Up|Down)$/.test(e.code)) P.opt = (P.opt + (e.code === 'ArrowUp' ? 2 : 1)) % 3;
    else if (/^Arrow(Left|Right)$/.test(e.code)) { P.opt = 1; P.gi = (P.gi + (e.code === 'ArrowLeft' ? G.length - 1 : 1)) % G.length; }
    else if (e.code === 'Space' && P.opt === 1) { const g = G[P.gi]; P.grades.has(g) ? P.grades.delete(g) : P.grades.add(g); }
    else return true;
    renderDlSetup();
    return true;
  }
  if ($('dlSet').classList.contains('on')) { if (e.code === 'Escape') { e.preventDefault(); closeDlSet(); } return true; } // 나머지 키는 창 안 버튼용
  return false;
}
// DL4: SYSTEM › 저장 공간 (쓴 용량 · 받는 방법 · 학년별 받기/지우기 · 모두 지우기). 지워도 기록·설정은 그대로
let dlArm = null; // 지우기는 두 번 눌러야
function openDlSet() { if (!DL.web) return; dlArm = null; renderDlSet(); $('dlSet').classList.add('on'); }
function closeDlSet() { $('dlSet').classList.remove('on'); if ($('select').classList.contains('on')) renderSelect(); }
function renderDlSet() {
  const all = allSongs, have = all.filter(s => DL.saved.has(s.id)), mode = store.get('dlMode', 'song'), pct = sizeOf(all) ? sizeOf(have) / sizeOf(all) * 100 : 0;
  const rows = grades().map(g => {
    const a = all.filter(s => s.grade === g), h = a.filter(s => DL.saved.has(s.id)), full = h.length === a.length, q = a.some(s => DL.queue.includes(s.id));
    return `<div class="dlgr"><b>${g}학년</b><span><small>${h.length} / ${a.length}곡 · ${MB(sizeOf(h))} / ${MB(sizeOf(a))}</small><i class="${full ? 'full' : ''}" style="--p:${a.length ? h.length / a.length * 100 : 0}%"></i></span>`
      + `<button data-get="${g}"${full || q ? ' disabled' : ''}>${full ? '✓ 다 받음' : q ? '받는 중…' : `남은 ${a.length - h.length}곡 받기`}</button>`
      + `<button class="del" data-del="${g}"${h.length ? '' : ' disabled'}>${dlArm === g ? '한 번 더 누르면 지워요' : '이 학년 지우기'}</button></div>`;
  }).join('');
  $('dlSet').innerHTML = `<div class="dlp wide" role="dialog" aria-label="노래 저장 공간"><div class="dlsh"><span class="muted">SYSTEM › 저장 공간</span><h2>노래 저장 공간</h2><button id="dlClose">닫기 (Esc)</button></div>
    <div class="dlcols"><div class="dlleft"><div class="dlring" style="--p:${pct}%"><span><b>${MB(sizeOf(have))}</b><small>전체 ${MB(sizeOf(all))} 중</small><small>${have.length} / ${all.length}곡</small></span></div>
      <div class="dlmode"><b>받는 방법</b><div class="seg3">${[['song', '곡마다'], ['grade', '학년별'], ['all', '전체']].map(([m, n]) => `<button data-mode="${m}" class="${mode === m ? 'sel' : ''}">${n}</button>`).join('')}</div></div></div>
    <div class="dlright">${rows}<div class="dlf"><small class="muted">지워도 기록과 설정은 그대로 남아요. 곡을 다시 고르면 다시 받아요.</small><button class="del" id="dlDelAll"${have.length ? '' : ' disabled'}>${dlArm === 'all' ? '한 번 더 누르면 모두 지워요' : '모두 지우기'}</button></div></div></div></div>`;
}
$('dlSet').onclick = async e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return;
  const dg = new Set(store.get('dlGrades', [])), ids = g => allSongs.filter(s => s.grade === g).map(s => s.id);
  if (t.id === 'dlClose') return closeDlSet();
  if (t.dataset.mode) {
    const m = t.dataset.mode;
    if (m === 'grade' && !dg.size && opt.song?.grade) dg.add(opt.song.grade); // 학년별인데 고른 학년이 없으면 지금 곡의 학년
    store.set('dlMode', m); store.set('dlGrades', [...dg]); applyDlMode();
  } else if (t.dataset.get) {
    dg.add(+t.dataset.get); store.set('dlGrades', [...dg]);
    if (store.get('dlMode', 'song') !== 'all') store.set('dlMode', 'grade');
    applyDlMode();
  } else if (t.dataset.del || t.id === 'dlDelAll') {
    const k = t.id === 'dlDelAll' ? 'all' : +t.dataset.del;
    if (dlArm !== k) { dlArm = k; return renderDlSet(); }
    dlArm = null;
    if (k === 'all') { store.set('dlMode', 'song'); store.set('dlGrades', []); await removeSongs([...DL.saved]); }
    else { dg.delete(k); store.set('dlGrades', [...dg]); if (store.get('dlMode') === 'grade' && !dg.size) store.set('dlMode', 'song'); await removeSongs(ids(k)); }
    if (store.get('dlMode') === 'all') store.set('dlMode', 'grade'), store.set('dlGrades', grades().filter(g => g !== k)); // 전체 받기 중 한 학년을 지우면 나머지 학년만
    applyDlMode();
  } else return;
  renderDlSet();
};
$('toStore').onclick = () => openDlSet();

// 휠 모양: 기본(3D 카드) · 리스트(세로 9곡 + 상세) · 다이얼(원호 + 상세). W 키·OPTION 버튼으로 돌아가며, 저장
const WSTYLES = ['3d', 'list', 'dial'], WS_NAME = { '3d': '기본', list: '리스트', dial: '다이얼' };
let wsty = WSTYLES.includes(store.get('wstyle')) ? store.get('wstyle') : M ? 'list' : '3d'; // 폰은 큰 카드 목록이 기본
function applyWs() {
  const m = $('selMain'); WSTYLES.forEach(w => m.classList.toggle('ws-' + w, w === wsty));
  $('wsSeg').querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.ws === wsty));
}
const cycleWs = () => setWs(WSTYLES[(WSTYLES.indexOf(wsty) + 1) % WSTYLES.length]);
function setWs(w) {
  if (w === wsty) return;
  wsty = w; store.set('wstyle', wsty);
  applyWs();
  if (!RM.matches) { const b = $('wheelBox'); b.classList.remove('wsIn'); void b.offsetWidth; b.classList.add('wsIn'); }
  renderSelect(); layoutCards();
}
$('wsSeg').onclick = e => { const w = e.target.closest('button')?.dataset.ws; if (w) setWs(w); };
// [D6-18] 곡 줄: 내 등급(지금 키·난이도) + 즐겨찾기 별 (고른 곡은 빈 별도 보여서 눌러 넣을 수 있음)
const bestOf = (s, d = opt.diff) => { const nick = store.get('nick', ''); return store.get(`rank.${s.id}.${opt.keys}k.${d}`, []).filter(q => !nick || q.nickname === nick).sort((a, b) => b.score - a.score)[0]; };
const favHTML = s => { const f = favSet().has(s.id); return f || s === opt.song ? `<span class="fv${f ? ' on' : ''}" role="button" aria-label="즐겨찾기">${f ? '★' : '☆'}</span>` : ''; };
const rowHTML = s => { const r = info.get(s.id)?.[opt.keys], b = bestOf(s); return `<span class="rn">${s.no}</span><span class="rp">${esc(s.player)}</span><span class="rt">${esc(s.title)}</span>${favHTML(s)}${b ? `<span class="rg">${gradeHTML(b)}</span>` : ''}${dlBadge(s)}<span class="rd">${DIFFS.map(d => `<i class="d-${d}${r && !r[d] ? ' off' : ''}"></i>`).join('')}</span>`; };
const detailHTML = s => `<div class="dHead">${esc(s.player)} · ${s.grade}학년 · ${esc(s.version)}</div><div class="card cur${hasChart(s, opt.keys) === false ? ' na' : ''}" style="--h:${genreHue(s.genre)}">${cardHTML(s)}</div>`;
// 화면 크기 맞춤: 오른쪽 패널은 넘치지 않을 때까지 k를 줄이고, 가운데 휠은 남은 폭·높이에 맞춰 확대·축소
function fitSelect() {
  if (!$('select').classList.contains('on')) return;
  const p = $('selPanel'), cols = [...p.querySelectorAll('.col')];
  let k = 1; p.style.setProperty('--k', k);
  if (matchMedia('(pointer:coarse)').matches) p.style.setProperty('--k', Math.max(1, 600 / innerHeight).toFixed(2)); // 손가락: 줄이지 않고 글자를 키움 (패널은 스크롤)
  else while (k > 0.5 && cols.some(c => c.scrollHeight > c.clientHeight + 1)) p.style.setProperty('--k', (k -= 0.04).toFixed(2));
  const m = $('selMain');
  if (M) { // [D6-01] 폰: 위쪽은 흐름 배치라 paddingTop 없음. 리스트는 남은 칸 높이만큼 줄 수를 늘림
    m.style.paddingTop = ''; const wb = $('wheelBox');
    if (wsty === 'list') { wb.style.scale = ''; const k = Math.min(TAB ? 1.15 : 1.25, (wb.clientWidth - 16) / (TAB ? 560 : 380)); $('wheel').style.setProperty('--wk', k.toFixed(3)); listLim = Math.max(3, wb.clientHeight / 2 / (66 * k) + 0.6); return; }
    wb.style.scale = Math.max(0.45, Math.min(1.4, (m.clientWidth - 30) / (wsty === '3d' ? 660 : 410), (m.clientHeight - $('selHead').offsetHeight - 20) / (wsty === '3d' ? 640 : 330))).toFixed(3); return;
  }
  const ksH = m.classList.contains('ks') ? $('keyStrip').getBoundingClientRect().height + 12 : 0; // [D6-18] 아래 건반 띠만큼 비움
  if (wsty === '3d') { m.style.paddingTop = ''; $('wheelBox').style.scale = Math.max(0.55, Math.min(1.6, (m.clientWidth - 60) / 660, (m.clientHeight - 150 - ksH * 2) / 640)).toFixed(3); return; }
  const top = $('selHead').getBoundingClientRect().bottom - m.getBoundingClientRect().top + 8; // 리스트·다이얼은 제목·탭 아래 남은 칸에 맞춤
  m.style.paddingTop = top + 'px';
  $('wheelBox').style.scale = Math.max(0.45, Math.min(1.6, (m.clientWidth - 40) / (M ? 410 : 1076), (m.clientHeight - top - 20 - ksH) / (M ? 330 : 560))).toFixed(3);
}
// 창 크기 배율 --s (1366×768 = 1): 글자·칸은 CSS zoom으로 벡터 그대로 커져 흐리지 않음
const fitScale = () => document.documentElement.style.setProperty('--s', Math.max(0.5, Math.min(2.5, innerWidth / 1366, innerHeight / 768)).toFixed(3));
fitScale();
addEventListener('resize', () => { fitScale(); fitSelect(); fitScreen(); });

// 채보 정보(노트 수·BPM·있는지)는 휠에 보이는 곡만 그때 불러옴 (144곡 × 4모드 × 3난이도를 한꺼번에 받지 않게)
const infoLoading = new Set();
function ensureInfo(s, modes = [opt.keys]) {
  const all = info.get(s.id) || info.set(s.id, {}).get(s.id);
  for (const k of modes) {
    const key = s.id + ':' + k;
    if (all[k] || infoLoading.has(key)) continue;
    infoLoading.add(key);
    Promise.all(DIFFS.map(d => loadChart(s, d, k).then(c => [d, c && { n: c.notes.length, bpm: c.bpm, lv: c.level }]))).then(list => {
      all[k] = Object.fromEntries(list); infoLoading.delete(key);
      if ($('select').classList.contains('on')) { renderSelect(); if (s === opt.song) bgSong(s, songBpm(s)); }
    });
  }
}
const hasChart = (s, k, d) => { const r = info.get(s.id)?.[k]; return r ? (d ? !!r[d] : DIFFS.some(x => r[x])) : null; }; // null = 아직 모름

// 채보 BPM: 지금 모드 normal → 6키 normal 순 (박자 연출·틱 기준, meta.bpm은 최후)
const songBpm = s => { const r = info.get(s.id); return r && (r[opt.keys]?.normal || r[6]?.normal)?.bpm; };

// 레벨: 채보 JSON의 level(SPEC v12, 쉬움 1~3·보통 4~6·어려움 7~10)을 쓰고, 없으면 초당 노트 수로 어림
const lvOf = (s, x) => !x ? 0 : Math.min(10, Math.max(1, Math.round(Number.isFinite(x.lv) ? x.lv : x.n / s.durationSec * 1.4)));
function cardHTML(s) {
  const all = info.get(s.id), r = all?.[opt.keys], nick = store.get('nick', '');
  const rows = DIFFS.map(d => {
    const x = r?.[d], lv = lvOf(s, x);
    const best = store.get(`rank.${s.id}.${opt.keys}k.${d}`, []).filter(q => !nick || q.nickname === nick).sort((a, b) => b.score - a.score)[0];
    // 레벨 게이지 (시안 A): 난이도 태그 + 큰 레벨 숫자 + 노트 수, 아래 칸 10개가 레벨만큼 참
    return `<div class="lv d-${d} ${d === opt.diff ? 'sel' : ''}"><div class="lh"><span class="tag">${dn(d)}</span><span class="lvn">${lv || '-'}</span>`
      + `<span class="nt">${x ? x.n + ' 노트' : x === null ? '준비 중' : ''}</span><em>${best ? `${best.score.toLocaleString()} ${gradeHTML(best)}${badgeHTML(best)}` : 'BEST -'}</em></div>`
      + `<div class="gg">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(10 - lv)}</div></div>`;
  }).join('');
  const bpm = songBpm(s) ?? s.bpm;
  return `<div class="art"><span class="num">${s.no}</span><span class="pname">${esc(s.player)}</span><span class="no">No.${s.no}</span></div>`
    + `<div class="info"><div class="ttl">${esc(s.title)}${favHTML(s)}</div><div class="meta">${esc(s.genre)} · ${bpm} BPM · ${fmtTime(s.durationSec)}${r?.normal?.test ? ' · 테스트 채보' : ''} ${dlBadge(s)}</div>${rows}</div>`;
}

// 휠: pos가 sel까지 ease-out(끝에 살짝 튕김)으로 굴러감. 도중에 또 넘기면 지금 위치에서 이어서 굴러감
let tw = null; // { from, to, t0, dur }
let listLim = 4.8; // 폰 리스트: 가운데에서 위아래로 보이는 줄 수 (fitSelect가 남은 칸 높이로 정함)
const easeOutBack = p => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; // 약 4% 넘쳤다 돌아옴
const easeOutCubic = p => 1 - (1 - p) ** 3;
function layoutCards() {
  const n = songs.length, lim = wsty === 'list' ? (M ? listLim : 4.8) : wsty === 'dial' ? 3.8 : 2.2;
  cards.forEach((c, i) => {
    const d = mod(i - pos + n / 2, n) - n / 2, a = Math.abs(d), m = Math.min(a, 1);
    if (a > lim) { if (c.style.display !== 'none') c.style.display = 'none'; return; } // 먼 카드는 숨기기만 (144장 매 프레임 스타일 쓰기 방지)
    if (wsty === 'list') { // 위아래로 멀수록 흐리고 오른쪽으로 들여 씀
      c.style.transform = `translate(${m * 24 + a * 6}px, ${d * (M ? 66 : 56) + Math.sign(d) * m * 6}px) scale(${1 - m * 0.14})`;
      c.style.opacity = Math.max(0.3, 1 - a * 0.16) * Math.min(1, (lim - a) / 0.6);
    } else if (wsty === 'dial') { // 왼쪽 큰 원(반지름 520, 중심 x=-480)을 따라 놓임
      const ang = d * 0.15;
      c.style.transform = `translate(${-480 + 520 * Math.cos(ang)}px, ${520 * Math.sin(ang)}px) rotate(${ang}rad) scale(${1 - m * 0.2})`;
      c.style.opacity = Math.max(0.25, 1 - a * 0.22) * Math.min(1, (lim - a) / 0.6);
    } else {
      c.style.transform = `translateY(${d * 205}px) translateZ(${-a * 160}px) rotateX(${-d * 24}deg) scale(${1 - Math.min(a, 1.5) * 0.22})`;
      c.style.opacity = a < 1 ? 1 - a * 0.45 : 0.55 * Math.max(0, 1.6 - a) / 0.6; // 위아래 한 장씩만 보이고 나머지는 사라짐
    }
    if (c.style.display) c.style.display = '';
    c.style.filter = `brightness(${1 - Math.min(a, 1) * 0.5})`;
    c.style.zIndex = 100 - Math.round(a * 10);
  });
}
function wheelFrame(now) {
  wheelRaf = 0;
  if (tw) {
    const p = Math.min(1, (now - tw.t0) / tw.dur);
    pos = tw.from + (tw.to - tw.from) * (RM.matches ? easeOutCubic(p) : easeOutBack(p));
    if (p >= 1) { pos = tw.to; tw = null; songFocus(); } // 멈춘 뒤 미리듣기 예약
  }
  layoutCards();
  if (tw) wheelRaf = requestAnimationFrame(wheelFrame);
}
function kickWheel() { if (!wheelRaf) wheelRaf = requestAnimationFrame(wheelFrame); }

let movedAt = 0; // 곡을 바꾼 시각: 0.5초 동안 시작 입력 무시
// ←→: 다음/이전 선수의 첫 곡까지 몇 칸인지
function playerStep(dir) {
  const n = songs.length, cur = mod(sel, n), p = songs[cur].player;
  let k = 0;
  do k += dir; while (Math.abs(k) < n && songs[mod(cur + k, n)].player === p);
  const q = songs[mod(cur + k, n)].player;
  while (dir < 0 && Math.abs(k) < n && songs[mod(cur + k - 1, n)].player === q) k--; // 이전 선수는 그 선수의 첫 곡으로
  return k;
}
function moveSel(k) {
  if (!k || !songs.length) return;
  cancelConfirm();
  if (stopFlick()) sel = Math.round(pos);
  sel += k;
  tw = { from: pos, to: sel, t0: performance.now(), dur: 300 + 60 * Math.min(4, Math.abs(sel - pos) - 1) };
  movedAt = performance.now();
  opt.song = songs[mod(sel, songs.length)];
  store.set('song', opt.song.id);
  if (!RM.matches) { const sw = $('sweep'); sw.classList.remove('go'); void sw.offsetWidth; sw.classList.add('go'); }
  stopPreviewTimer();
  bgSong(opt.song, songBpm(opt.song));
  renderSelect();
  kickWheel();
}

// 휠이 멈추고 0.4초 뒤 하이라이트부터 미리듣기, 이전 곡과 크로스페이드
let pv = null, pvTimer = 0;
const stopPreviewTimer = () => { clearTimeout(pvTimer); pvTimer = 0; };
function songFocus() {
  bgSong(opt.song, songBpm(opt.song));
  stopPreviewTimer();
  const song = opt.song;
  pvTimer = setTimeout(async () => {
    pvTimer = 0;
    const buf = await loadBuffer(song).catch(() => null);
    if (!buf || opt.song !== song || tw || !$('select').classList.contains('on') || ctx.state !== 'running') return;
    stopPreview(0.6);
    const t = ctx.currentTime, src = ctx.createBufferSource(), gn = ctx.createGain(), st = song.highlightStartSec;
    src.buffer = buf; src.loop = true; src.loopStart = st; src.loopEnd = Math.min(buf.duration, st + 20);
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(0.8, t + 0.8);
    src.connect(gn).connect(ctx.destination); src.start(t, st);
    pv = { src, gn };
  }, 400);
}
function stopPreview(fade = 0.4) {
  stopPreviewTimer();
  if (!pv) return;
  const t = ctx.currentTime, { src, gn } = pv;
  gn.gain.cancelScheduledValues(t); gn.gain.setValueAtTime(gn.gain.value, t); gn.gain.linearRampToValueAtTime(0, t + fade);
  src.stop(t + fade + 0.05);
  pv = null;
}

function selectEnter() {
  cards.forEach(c => c.classList.remove('launch', 'confirm'));
  cancelConfirm();
  movedAt = performance.now(); // 화면에 들어온 직후 0.5초도 시작 입력 무시
  bgStart();
  if (opt.song) songFocus();
  kickWheel();
}
function selectLeave() { cancelConfirm(); if (!pv && !pvTimer) return bgStop(); stopPreview(0.3); bgStop(); }

// 시작은 두 단계: PLAY BALL/Enter → 확인 상태(카드 확대 + 3초 카운트) → 한 번 더 → 시작. 자동 시작 없음
let confirmAt = 0, confirmRaf = 0;
function requestStart() {
  if (M && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  const now = performance.now(); // rAF가 멈춘 숨은 탭에서도 막히지 않게 시간으로 판단
  if (now - movedAt < 500 || (tw && now < tw.t0 + tw.dur) || flick) return; // 곡을 바꾼 직후·굴러가는 중엔 무시
  if (hasChart(opt.song, opt.keys, opt.diff) === false) { $('msg').textContent = `준비 중: 이 곡의 ${opt.keys}KEY ${dn(opt.diff)} 채보가 아직 없어요`; return; }
  if (DL.web && !DL.saved.has(opt.song.id)) { // 아직 안 받은 곡: 받기부터 (다 받으면 시작)
    if (!navigator.onLine) $('msg').textContent = '인터넷이 없어요 · 저장된 곡만 시작할 수 있어요';
    else { $('msg').textContent = '받는 중이에요 · 다 받으면 시작할 수 있어요'; download(opt.song).catch(() => {}); }
    return;
  }
  if (!confirmAt) {
    confirmAt = performance.now();
    cards[songs.indexOf(opt.song)]?.classList.add('confirm');
    $('confirm').classList.add('on');
    $('start').textContent = '한 번 더 눌러 시작!';
    (function tick() {
      if (!confirmAt) return;
      const left = Math.ceil(3 - (performance.now() - confirmAt) / 1000);
      $('confirmCount').textContent = left > 0 ? left : 'READY';
      confirmRaf = requestAnimationFrame(tick);
    })();
    return;
  }
  if (performance.now() - confirmAt < 250) return; // 두 번 빠르게 눌린 것(더블클릭)은 한 번으로
  launch();
}
function cancelConfirm() {
  if (!confirmAt) return;
  confirmAt = 0; cancelAnimationFrame(confirmRaf);
  cards.forEach(c => c.classList.remove('confirm'));
  $('confirm').classList.remove('on');
  $('start').textContent = 'PLAY BALL! (Enter)';
  renderDlSel();
}

function launch() {
  const c = cards[songs.indexOf(opt.song)];
  if (!c || c.classList.contains('launch')) return;
  confirmAt = 0; cancelAnimationFrame(confirmRaf);
  $('confirm').classList.remove('on');
  $('start').textContent = 'PLAY BALL! (Enter)';
  c.classList.remove('confirm');
  c.classList.add('launch');
  stopPreview(0.4);
  setTimeout(startGame, RM.matches ? 0 : 420); // 카드 확대가 보이도록
}

function pickRow(el, items, cur, onPick, label = x => x) {
  el.innerHTML = '';
  for (const it of items) {
    const b = document.createElement('button');
    b.innerHTML = label(it);
    b.className = (it === cur ? 'sel ' : '') + 'o-' + String(it).toLowerCase(); // o-easy 등: 칩 색
    b.onclick = () => { onPick(it); renderSelect(); };
    el.append(b);
  }
}

// 선수가 바뀌는 곡 위에 붙는 선수 이름 띠
function bandHTML(i) {
  const s = songs[i];
  if (i > 0 && songs[i - 1].player === s.player) return '';
  return `<div class="pband">${esc(s.player)}<span>No.${s.no} · ${s.grade ? s.grade + '학년' : ''} · ${songs.filter(x => x.player === s.player).length}곡</span></div>`;
}
function renderPos() {
  const s = opt.song; if (!s) return;
  const grp = songs.filter(x => x.player === s.player);
  $('selPos').innerHTML = `${tabName(tab)} · <b>${esc(s.player)}</b> ${grp.indexOf(s) + 1}/${grp.length}곡 · ${s.grade ? s.grade + '학년 · ' : ''}${esc(s.version || '')} <span class="muted">· ${mod(sel, songs.length) + 1}/${songs.length}</span>`;
}
function renderSelect() {
  const n = songs.length, R = wsty === '3d' ? 2 : wsty === 'list' ? (M ? Math.ceil(listLim) + 1 : 5) : 4;
  cards.forEach((c, i) => {
    const near = Math.abs(mod(i - sel + n / 2, n) - n / 2) <= R || Math.abs(mod(i - pos + n / 2, n) - n / 2) <= R; // 목표·지금 위치 주변만
    if (near) { ensureInfo(songs[i], songs[i] === opt.song ? MODE_KEYS : undefined); c.innerHTML = wsty === '3d' ? cardHTML(songs[i]) + bandHTML(i) : rowHTML(songs[i]); c.dataset.r = 1; } else if (c.dataset.r) { c.innerHTML = ''; delete c.dataset.r; }
    c.classList.toggle('cur', songs[i] === opt.song);
    c.classList.toggle('na', hasChart(songs[i], opt.keys) === false);
    c.classList.toggle('nodl', DL.web && !navigator.onLine && !DL.saved.has(songs[i].id)); // 인터넷 없으면 저장된 곡만
  });
  renderDlSel(); renderDlBar();
  if (wsty !== '3d' && opt.song) $('selDetail').innerHTML = detailHTML(opt.song);
  kickWheel();
  const avail = k => hasChart(opt.song, k) !== false; // 불러오는 중엔 막지 않음
  pickRow($('modes'), MODE_KEYS, opt.keys, k => { opt.keys = k; store.set('keys', k); if (sortBy === 'level') setTab(tab, 0); }, k => `<span class="ki">${'<i></i>'.repeat(k)}</span>${k}K${avail(k) ? '' : '<small>준비 중</small>'}`);
  [...$('modes').children].forEach((b, i) => (b.disabled = !avail(MODE_KEYS[i])));
  const ci = info.get(opt.song?.id)?.[opt.keys];
  pickRow($('diffs'), DIFFS, opt.diff, d => { opt.diff = d; store.set('diff', d); if (sortBy === 'level') setTab(tab, 0); }, d => { const x = ci?.[d]; return `${dn(d)}<small>${x ? `Lv.${lvOf(opt.song, x)}<i> · ${x.n}</i>` : x === null ? '준비 중' : '…'}</small>`; /* [D6-14] PC 좁은 칸은 노트 수(<i>)를 숨김 */ });
  pickRow($('judges'), JUDGES, opt.judge, j => { opt.judge = j; store.set('judge', j); }, j => j === 'EASY' ? 'EASY<small>연습용</small>' : j);
  $('hsv').textContent = 'x' + opt.hs.toFixed(1);
  renderSongBox(); renderPos(); renderStrip(); fitSelect();
  $('offv').textContent = `자동 지연 ${ctx ? outLat() + 'ms' : '?'} + 보정 ${opt.offset > 0 ? '+' : ''}${opt.offset}ms`;
  $('practice').checked = opt.practice; renderMods();
  $('toStore').hidden = !DL.web;
  $('devAuto').checked = AUTO; $('devSkip').value = AUTO_SKIP; $('devFps').checked = SHOW_FPS;
  $('showMs').checked = opt.showMs;
  $('sfxOn').checked = opt.sfxOn; $('sfxVol').value = opt.sfxVol;
}
// 패널 아래: 고른 곡 정보 + 내 최고 기록 + TOP3 (이 곡 × 모드 × 난이도)
function renderSongBox() {
  const s = opt.song; if (!s) return;
  const x = info.get(s.id)?.[opt.keys]?.[opt.diff], nick = store.get('nick', '');
  $('songInfo').innerHTML = `<div class="si-t">${esc(s.title)}</div><div class="si-m">${esc(s.player)} · No.${s.no}${s.grade ? ` · ${s.grade}학년` : ''}</div><div class="si-m">${esc(s.version || '')} · ${esc(s.genre)}</div><div class="si-m">${Math.round(songBpm(s) ?? s.bpm)} BPM · ${fmtTime(s.durationSec)}</div>`
    + `<div class="si-m">${opt.keys}KEY <b>${dn(opt.diff)}</b> ${x ? `Lv.${lvOf(s, x)} · ${x.n} 노트` : x === null ? '준비 중' : '…'}</div>`;
  let list = store.get(`rank.${s.id}.${opt.keys}k.${opt.diff}`, []);
  if (!list.length) { // [D6-13] 자동 저장 전에 한 판: 순위판(rank.js)이 이 기기에 남긴 점수라도 보여 줌
    let d = []; try { d = JSON.parse(localStorage.getItem('dyrank.l.runner|' + rankMode({ song: s.id, keys: opt.keys, difficulty: opt.diff })) || '[]'); } catch {}
    list = (Array.isArray(d) ? d : []).filter(q => q && Number.isFinite(q.s)).map(q => ({ score: q.s, nickname: q.n || '', grade: grade(q.s), maxCombo: '-', fromRank: true }));
  }
  const mine = list.filter(q => !nick || q.nickname === nick).sort((a, b) => b.score - a.score)[0] || (list.every(q => q.fromRank) ? list.slice().sort((a, b) => b.score - a.score)[0] : null);
  $('bestWho').textContent = nick ? `내 기록 (${nick})` : '내 기록';
  $('myBest').innerHTML = mine ? `<span class="sc">${mine.score.toLocaleString()}</span>${gradeHTML(mine)}${mine.fromRank ? '' : badgeHTML(mine)}<span class="mc">${mine.fromRank ? '순위판 기록' : 'MAX COMBO ' + mine.maxCombo}</span>` : '<span class="muted">기록 없음</span>';
  const top = list.filter(q => q.fromRank || rankable(q)).sort((a, b) => b.score - a.score).slice(0, 3);
  $('top3').innerHTML = top.length ? top.map((q, i) => `<li><b>${i + 1}</b><span>${esc(q.nickname || '-')}</span><em>${q.score.toLocaleString()}</em></li>`).join('') : '<li class="muted"><b></b><span>아직 기록 없음</span></li>';
}
const selSpeed = v => { setSpeed(v); $('hsv').textContent = 'x' + opt.hs.toFixed(1); };
$('hsDn').onclick = () => selSpeed(opt.hs - 0.5);
$('hsUp').onclick = () => selSpeed(opt.hs + 0.5);
$('sysBtn').onclick = () => { const b = $('sysBox'); b.hidden = !b.hidden; $('sysBtn').setAttribute('aria-expanded', !b.hidden); fitSelect(); };
// 곡 선택 패널 단축키 (Tab 없이 키보드만으로)
const stepPick = (el, d) => { const bs = [...el.children], i = bs.findIndex(b => b.classList.contains('sel')); bs[Math.max(0, Math.min(bs.length - 1, i + d))]?.click(); };
const SEL_KEYS = {
  F1: () => $('modes').children[0].click(), F2: () => $('modes').children[1].click(), F3: () => $('modes').children[2].click(), F4: () => $('modes').children[3].click(),
  PageUp: () => stepPick($('diffs'), -1), PageDown: () => stepPick($('diffs'), 1), Home: () => stepPick($('judges'), -1), End: () => stepPick($('judges'), 1),
  Minus: () => selSpeed(opt.hs - 0.5), NumpadSubtract: () => selSpeed(opt.hs - 0.5), Equal: () => selSpeed(opt.hs + 0.5), NumpadAdd: () => selSpeed(opt.hs + 0.5),
  KeyQ: () => stepTab(-1), KeyE: () => stepTab(1), KeyW: cycleWs,
  KeyP: () => $('practice').click(), KeyM: () => $('showMs').click(), KeyT: () => $('sfxOn').click(), KeyO: () => $('sysBtn').click(), // [D6-18] F·S는 건반 자리라 M·O로 옮김
  KeyG: cycleSort, KeyR: pickRandom, KeyV: () => toggleFav(),
};
// [D6-18] A 건반으로 고르기 (하코 선택 A+B): 곡 선택에서 연주 건반이 그대로 버튼. 가운데부터 바깥으로 곡 ▲▼ → 난이도 → 학년 → 선수, 5키는 가운데 = 시작
// 곡·선수 넘김은 꾹 누르면 0.38초 뒤부터 점점 빨리 계속 넘어감 (방향키·아래 버튼 띠도 같음)
const NAV = {
  up: { t: '▲ 곡', f: () => moveSel(-1), rep: 1 }, dn: { t: '▼ 곡', f: () => moveSel(1), rep: 1 },
  dL: { t: '◀ 난이도', f: () => stepPick($('diffs'), -1) }, dR: { t: '난이도 ▶', f: () => stepPick($('diffs'), 1) },
  gL: { t: '◀ 학년', f: () => stepTab(-1) }, gR: { t: '학년 ▶', f: () => stepTab(1) },
  pL: { t: '◀ 선수', f: () => moveSel(playerStep(-1)), rep: 1 }, pR: { t: '선수 ▶', f: () => moveSel(playerStep(1)), rep: 1 },
  go: { t: '시작', f: () => requestStart() },
};
const NAV_RINGS = { 4: [['up', 'dn'], ['gL', 'gR']], 5: [['go'], ['up', 'dn'], ['dL', 'dR']], 6: [['up', 'dn'], ['dL', 'dR'], ['gL', 'gR']], 8: [['up', 'dn'], ['dL', 'dR'], ['gL', 'gR'], ['pL', 'pR']] };
function navMap(k = opt.keys) { // 레인 번호 → 동작
  const rings = NAV_RINGS[k] || NAV_RINGS[4], out = Array(k).fill(null), c = (k - 1) / 2;
  if (k % 2) { out[c] = rings[0][0]; rings.slice(1).forEach(([a, b], r) => { out[c - r - 1] = a; out[c + r + 1] = b; }); }
  else rings.forEach(([a, b], r) => { out[k / 2 - 1 - r] = a; out[k / 2 + r] = b; });
  return out;
}
let hold = null;
function navPress(id, key) {
  navRelease(); const a = NAV[id]; if (!a) return;
  a.f();
  if (a.rep) { let n = 0; const tick = () => { if (!$('select').classList.contains('on')) return navRelease(); a.f(); n++; hold.timer = setTimeout(tick, Math.max(45, 130 - n * 12)); }; hold = { key, timer: setTimeout(tick, 380) }; }
}
function navRelease(key) { if (hold && (!key || hold.key === key)) { clearTimeout(hold.timer); hold = null; } }
addEventListener('blur', () => navRelease());
// 아래 건반 띠: 지금 키 모드 건반 모양 그대로 (흰·파랑), 키보드가 있을 때만 키 글자 (폰은 글자 없이 동작만)
function renderStrip() {
  const el = $('keyStrip'), on = store.get('keyStrip', true);
  $('selMain').classList.toggle('ks', on); el.hidden = !on;
  if (!on) return;
  const sig = opt.keys + ':' + KB; if (el.dataset.sig === sig) return; el.dataset.sig = sig;
  const km = keymap(opt.keys), cols = MODES[opt.keys].colors;
  el.querySelector('.ksKeys').innerHTML = navMap().map((id, l) => id ? `<button type="button" class="${cols[l] === WHITE ? 'w' : 'b'}" data-nav="${id}">${KB ? `<b>${esc(km.labels[l])}</b>` : ''}<small>${NAV[id].t}</small></button>` : '').join('');
  el.querySelector('.ksTip').textContent = KB ? '꾹 누르면 빨리 넘어가요 · Enter·Space 두 번 = 시작' : '꾹 누르면 빨리 넘어가요';
}
{ const ks = $('keyStrip');
  ks.addEventListener('pointerdown', e => { const b = e.target.closest('[data-nav]'); if (!b) return; e.preventDefault(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch {} navPress(b.dataset.nav, 'p' + e.pointerId); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) ks.addEventListener(t, e => { e.target.closest?.('[data-nav]')?.classList.remove('on'); navRelease('p' + e.pointerId); });
  $('keyStripOn').checked = store.get('keyStrip', true);
  $('keyStripOn').onchange = e => { store.set('keyStrip', e.target.checked); renderStrip(); fitSelect(); }; }
// 배속은 판정과 무관, 화면에만 영향 (SPEC v4)
function setSpeed(v) { opt.hs = clampSpeed(v); store.set('speed', opt.hs); if (G) G.speedAt = performance.now(); }
$('showMs').onchange = e => { opt.showMs = e.target.checked; store.set('showMs', opt.showMs); };
$('devAuto').onchange = e => { AUTO = e.target.checked; };
let DEBUG = false; // 디버그 모드: 입력 로그·판정 범위 띠·CSV (기록 저장 안 함)
$('devDebug').onchange = e => { DEBUG = e.target.checked; };
let fxLow = false;
function lowerFx() { // 입자 수를 줄이고 캔버스 빛 번짐(shadowBlur)을 끔 (이 판부터 계속)
  fxLow = true; setFxLow(true);
  Object.defineProperty(g, 'shadowBlur', { set() {}, get: () => 0 });
}
// 프레임 수 표시 (개발자 칸, 저장): 최근 3초의 프레임 시간으로 FPS(0.5초 평균)·최저 FPS·가장 긴 프레임. 판정·시계와 무관한 표시용
let SHOW_FPS = store.get('fps', false);
$('devFps').onchange = e => { SHOW_FPS = e.target.checked; store.set('fps', SHOW_FPS); };
function perfFrame(now) {
  const F = G.fps, t = performance.now(), dt = F.last ? t - F.last : 0;
  F.last = t;
  if (!dt || dt > 1000) return; // 첫 프레임·탭 숨김 뒤는 건너뜀
  if (G.frames) G.frames.push([Math.round(now), dt.toFixed(1)]); // 디버그 CSV용
  if (M && !fxLow) {
    F.ema = F.ema ? F.ema * 0.95 + 50 / dt : 1000 / dt; // FPS 지수 평균
    if (now > 2000 && F.ema < 50) { if (!F.lowAt) F.lowAt = t; else if (t - F.lowAt > 2000) lowerFx(); } else F.lowAt = 0;
  }
  $('fps').hidden = !SHOW_FPS;
  if (!SHOW_FPS) return;
  F.list.push([t, dt]);
  while (F.list[0][0] < t - 3000) F.list.shift();
  if (t - F.at < 250) return; // 글자는 0.25초마다 갱신
  F.at = t;
  const avg = from => { const xs = F.list.filter(x => x[0] >= from && x[0] < from + 500); return xs.length ? 1000 * xs.length / xs.reduce((s, x) => s + x[1], 0) : 0; };
  const cur = avg(t - 500), t0 = F.list[0][0];
  let low = cur;
  for (let s = t0; s + 500 <= t; s += 250) low = Math.min(low, avg(s) || low);
  const worst = Math.max(...F.list.map(x => x[1]));
  const col = v => (Math.round(v) < 30 ? 'bad' : Math.round(v) < 60 ? 'warn' : '');
  $('fps').innerHTML = `<b class="${col(cur)}">${Math.round(cur)} FPS</b> 최저 <b class="${col(low)}">${Math.round(low)}</b> · 최장 ${worst.toFixed(1)}ms`;
}
// 전곡 오토 연속: index.json 순서대로 지금 고른 키 모드·난이도로 오토, 결과 3초 뒤 다음 곡, Esc로 중단, 끝나면 요약표
let batch = null;
$('devAll').onclick = () => { batch = { i: -1, rows: [], prevAuto: AUTO }; AUTO = true; batchNext(); };
async function batchNext() {
  if (!batch) return;
  if (++batch.i >= songs.length) return batchEnd();
  opt.song = songs[batch.i];
  await startGame();
  if (batch && !G) { batch.rows.push({ title: opt.song.title, miss: $('msg').textContent || '시작 실패' }); batchNext(); } // 채보 없음 등은 건너뜀
}
function batchEnd() {
  if (!batch) return;
  const rows = batch.rows, done = batch.i >= songs.length;
  AUTO = batch.prevAuto; batch = null;
  $('batchTable').innerHTML = '<tr><th>곡</th><th>점수</th><th>등급</th><th>OUT</th><th>공타</th><th>결과</th></tr>'
    + rows.map(r => (r.miss ? `<tr><td></td><td colspan="5">${esc(r.miss)}</td></tr>`
      : `<tr><td></td><td>${r.score.toLocaleString()}</td><td>${gradeHTML(r)}</td><td>${r.counts.out}</td><td>${r.empty}</td><td>${r.failed ? '탈락 ' + r.progress + '%' : '완주'}</td></tr>`)).join('');
  [...$('batchTable').rows].slice(1).forEach((tr, i) => (tr.cells[0].textContent = rows[i].title));
  $('batchHead').textContent = `전곡 오토 결과 · ${opt.keys}KEY ${dn(opt.diff)} · 판정 ${opt.judge}${done ? '' : ' (중단됨)'}`;
  $('batchSum').classList.add('on');
  renderSelect(); show('select');
}
$('batchClose').onclick = () => $('batchSum').classList.remove('on');
$('devSkip').oninput = e => { AUTO_SKIP = Math.max(0, Math.floor(+e.target.value) || 0); };
$('practice').onchange = e => { opt.practice = e.target.checked; store.set('practice', opt.practice); };
// 효과 줄: 없음 = 모두 끔, 나머지는 각각 켜고 끔 (저장)
$('mods').onclick = e => {
  const k = e.target.closest('button')?.dataset.mod; if (!k) return;
  opt.mods = k === 'none' ? [] : opt.mods.includes(k) ? opt.mods.filter(x => x !== k) : [...opt.mods, k];
  store.set('mods', opt.mods); renderMods();
};
function renderMods() { [...$('mods').querySelectorAll('button')].forEach(b => b.classList.toggle('sel', b.dataset.mod === 'none' ? !opt.mods.length : opt.mods.includes(b.dataset.mod))); }
$('sfxOn').onchange = e => { opt.sfxOn = e.target.checked; store.set('sfxOn', opt.sfxOn); };
$('sfxVol').oninput = e => { opt.sfxVol = +e.target.value; store.set('sfxVol', opt.sfxVol); };
$('sfxVol').onchange = () => { audio().resume(); hitSound(); };

// 타격음: 배트 딱 소리 느낌 (짧은 고역 노이즈 + 낮게 떨어지는 톤)
let noiseBuf;
function noise() { // 짧게 사그라드는 노이즈 (한 번 만들어 재사용)
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.04, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  }
  return noiseBuf;
}
// HOMERUN 타격음: 일반 타격음 위에 묵직한 저음 '쿵' + 나무 배트 '딱' + (lv 3 이상) 짧은 금속성 울림
function homerunSound(lv) {
  if (!opt.sfxOn || !ctx || !opt.sfxVol) return;
  const t = ctx.currentTime, v = ctx.createGain();
  v.gain.value = opt.sfxVol * (0.5 + 0.1 * lv); v.connect(ctx.destination);
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.13);
  og.gain.setValueAtTime(1, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(og).connect(v); o.start(t); o.stop(t + 0.21);
  const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
  n.buffer = noise(); bp.type = 'bandpass'; bp.frequency.value = 2300; bp.Q.value = 1.3;
  ng.gain.setValueAtTime(1.3, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  n.connect(bp).connect(ng).connect(v); n.start(t);
  if (lv >= 3) {
    const q = ctx.createOscillator(), qg = ctx.createGain();
    q.frequency.setValueAtTime(980, t); q.frequency.exponentialRampToValueAtTime(720, t + 0.12);
    qg.gain.setValueAtTime(0.18, t); qg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    q.connect(qg).connect(v); q.start(t); q.stop(t + 0.15);
  }
}
function hitSound() {
  if (!opt.sfxOn || !ctx || !opt.sfxVol) return;
  // 부드러운 '톡': 저역 사인 + 3ms 어택(클릭 잡음 없음) + 짧은 감쇠, 2.2kHz 위는 걸러 거슬리지 않게
  const t = ctx.currentTime, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), og = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.05);
  lp.type = 'lowpass'; lp.frequency.value = 2200;
  og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(opt.sfxVol * 1.0, t + 0.003); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
  o.connect(lp).connect(og).connect(ctx.destination); o.start(t); o.stop(t + 0.08);
}
$('start').onclick = () => requestStart();
$('toTitle').onclick = () => { cancelConfirm(); goTitle(false); };
$('plPrev').onclick = () => moveSel(playerStep(-1));
$('plNext').onclick = () => moveSel(playerStep(1));
$('confirm').onclick = () => cancelConfirm();
// [D6-01] 곡 목록 손가락 스크롤: 손가락을 따라 움직이고, 튕기면 관성으로 "따라라락" 지나가다 가장 가까운 곡에 딱 멈춤
// pos(소수) = 보이는 위치, sel(정수) = 가운데 곡. 가운데를 지날 때마다 짧은 틱 소리·진동 (설정에서 끔)
const FLING_TAU = 325; // 관성으로 더 가는 거리 = 손가락 속도 × 이 값(ms)
let flick = null, flickRaf = 0, lastTick = 0;
const boxScale = () => +$('wheelBox').style.scale || 1;
const rowPx = () => wsty === 'list' ? (M ? 66 * (+$('wheel').style.getPropertyValue('--wk') || 1) : 56 * boxScale()) : (wsty === 'dial' ? 78 : 205) * boxScale();
function tickFeel() {
  if (!store.get('tickOn', true)) return;
  const now = performance.now(); if (now - lastTick < 28) return; lastTick = now; // 아주 빠를 땐 몇 개 건너뜀
  if (ctx && ctx.state === 'running') {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(2000, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.022);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 + 0.1 * opt.sfxVol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.04);
  }
  navigator.vibrate?.(4); // 안드로이드만 (아이폰은 진동 API 없음)
}
// 움직이는 중: 보이는 줄만 채우고, 가운데 곡이 바뀌면 표시만 가볍게 갱신 (무거운 renderSelect는 멈춘 뒤 한 번)
function fillNear() {
  const n = songs.length, R = Math.ceil(wsty === 'list' && M ? listLim : 5) + 1;
  for (let k = -R; k <= R; k++) {
    const i = mod(Math.round(pos) + k, n), c = cards[i];
    if (!c.dataset.r) { c.innerHTML = wsty === '3d' ? cardHTML(songs[i]) + bandHTML(i) : rowHTML(songs[i]); c.dataset.r = 1; }
  }
}
function liveTo(p) {
  pos = p;
  const i = Math.round(p);
  if (i !== sel) {
    sel = i;
    const s = songs[mod(i, songs.length)];
    if (s !== opt.song) { cards[songs.indexOf(opt.song)]?.classList.remove('cur'); opt.song = s; cards[mod(i, songs.length)].classList.add('cur'); renderPos(); tickFeel(); }
  }
  fillNear(); layoutCards();
}
function settle() {
  flick = null; flickRaf = 0;
  sel = Math.round(pos); pos = sel;
  const s = songs[mod(sel, songs.length)];
  opt.song = s; store.set('song', s.id); movedAt = performance.now();
  bgSong(s, songBpm(s)); renderSelect(); layoutCards(); songFocus();
}
function stopFlick() { if (flickRaf) cancelAnimationFrame(flickRaf); const was = !!flick; flick = null; flickRaf = 0; return was; }
// v = 줄/ms. 느리면 가까운 곡으로 살짝 튕기며 붙고, 빠르면 그 속도로 출발해 목표 곡에서 정확히 멈춤
function flingFrom(v) {
  const from = pos, slow = Math.abs(v) < 0.0015 || RM.matches;
  const to = slow ? Math.round(pos) : Math.round(pos + Math.max(-80, Math.min(80, v * FLING_TAU)));
  const amp = to - from;
  if (Math.abs(amp) < 0.001) { pos = to; return settle(); }
  const dur = slow ? 240 : Math.max(260, Math.min(2600, 3 * Math.abs(amp) / Math.abs(v))); // easeOutCubic 처음 속도 = 3·거리/시간 → 손가락 속도와 이어짐
  const ease = slow && !RM.matches ? easeOutBack : easeOutCubic;
  flick = { from, to, t0: performance.now(), dur, ease };
  const step = now => {
    if (!flick) return;
    const p = Math.min(1, (now - flick.t0) / flick.dur);
    liveTo(flick.from + (flick.to - flick.from) * flick.ease(p));
    if (p >= 1) { pos = flick.to; return settle(); }
    flickRaf = requestAnimationFrame(step);
  };
  flickRaf = requestAnimationFrame(step);
}
{ const box = $('wheelBox'); let dr = null, dragged = false;
  box.style.touchAction = 'none';
  box.addEventListener('pointerdown', e => {
    if (dr || !(e.pointerType === 'touch' || (M && e.button === 0))) return;
    const caught = stopFlick(); // 굴러가는 중에 잡으면 그 자리에서 멈춤
    if (tw) { pos = tw.to; tw = null; }
    dr = { id: e.pointerId, y0: e.clientY, p0: pos, rp: rowPx(), hist: [[e.timeStamp, e.clientY]], moved: false, caught };
    dragged = caught;
  });
  box.addEventListener('pointermove', e => {
    if (!dr || e.pointerId !== dr.id) return;
    const dy = e.clientY - dr.y0;
    if (!dr.moved) {
      if (Math.abs(dy) < 8) return;
      dr.moved = dragged = true; dr.y0 = e.clientY; dr.p0 = pos; // 8px 넘으면 그때부터 따라감 (탭과 구분)
      cancelConfirm(); stopPreviewTimer(); box.setPointerCapture?.(e.pointerId);
    }
    dr.hist.push([e.timeStamp, e.clientY]); while (dr.hist.length > 2 && e.timeStamp - dr.hist[0][0] > 100) dr.hist.shift();
    liveTo(dr.p0 - (e.clientY - dr.y0) / dr.rp);
  });
  const up = e => {
    if (!dr || e.pointerId !== dr.id) return;
    const d = dr; dr = null;
    if (!d.moved) { if (d.caught) flingFrom(0); return; } // 그냥 탭: 카드 click이 처리
    const h = d.hist, [t1, y1] = h[h.length - 1], [t0, y0] = h[0];
    const fresh = e.timeStamp - t1 < 60 && t1 - t0 > 8; // 손가락을 멈췄다 떼면 관성 없음
    flingFrom(fresh ? -(y1 - y0) / (t1 - t0) / d.rp : 0);
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('click', e => { if (dragged) { dragged = false; e.stopPropagation(); } }, true); // 민 뒤엔 카드 클릭으로 치지 않음
}
// 개발자 칸: 곡 선택 제목을 1초 길게 누르기 (Ctrl+Shift+D와 같음)
{ let t = 0; const h = $('selHead').querySelector('h1');
  h.addEventListener('pointerdown', () => { t = setTimeout(() => { $('devBox').hidden = !$('devBox').hidden; fitSelect(); }, 1000); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => h.addEventListener(k, () => clearTimeout(t))); }
// 플레이: 일시정지·배속 버튼, 일시정지 창 버튼
function playEsc() { if (!G) return; if (batch) { stopAudio(); setPause(false); G = null; return batchEnd(); } if (!G.deadAt) setPause(!G.paused); }
$('pPause').onclick = playEsc;
$('pSpDn').onclick = () => G && setSpeed(opt.hs - 0.5);
$('pSpUp').onclick = () => G && setSpeed(opt.hs + 0.5);
$('pzGo').onclick = () => G && setPause(false);
$('pzRetry').onclick = () => { if (!G) return; stopAudio(); setPause(false); T ? tutRun() : startGame(); };
$('pzQuit').onclick = () => G && quitToSelect();
// 싱크: 원을 탭해도 스페이스와 같음 · 가사 편집: 버튼으로도 찍기
$('syncDot').addEventListener('pointerdown', e => { e.preventDefault(); syncTap(); });
if (M) $('sync').addEventListener('pointerdown', e => { if (!e.target.closest('button') && e.target.id !== 'syncDot') { e.preventDefault(); syncTap(); } });
document.querySelectorAll('[data-lekey]').forEach(b => (b.onclick = () => LE.key({ code: b.dataset.lekey, repeat: false, preventDefault() {} })));
$('toSync').onclick = () => { show('sync'); syncLog(); };
$('toTut2').onclick = () => { cancelConfirm(); startTutorial(); }; // [D6-10] 설정에서 튜토리얼 다시 보기
const LE = lyricEditor({ $, audio, loadBuffer, offset: () => opt.offset, onBack: () => { renderSelect(); show('select'); } });
$('toLrc').onclick = () => { show('lrced'); LE.open(opt.song); };
$('toKeys').onclick = () => { ks.k = opt.keys; ks.wait = -1; held.clear(); heldMax = 0; show('keyset'); renderKeyset(); };

// ---------- 키 배치 설정 (SPEC v7): 모드별 localStorage, 기본값으로 ----------
function keymap(k) { return store.get(`keymap.${k}`, null) || { codes: MODES[k].codes, labels: MODES[k].labels }; }
const RESERVED = /^(Escape|Enter|ArrowUp|ArrowDown|Digit[1-8])$/; // 일시정지·배속에 쓰는 키
const keyLabel = e => (e.key.length === 1 && e.key !== ' ' ? e.key.toUpperCase() : e.code.replace(/^(Key|Digit|Numpad)/, '').replace('Left', 'L').replace('Right', 'R').slice(0, 6));
const ks = { k: 6, wait: -1 };
function renderKeyset(msg) {
  const m = keymap(ks.k), dup = m.codes.filter((c, i) => m.codes.indexOf(c) !== i);
  pickRow($('ksModes'), MODE_KEYS, ks.k, k => { ks.k = k; ks.wait = -1; renderKeyset(); }, k => k + 'KEY');
  $('ksLanes').innerHTML = '';
  m.codes.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = `lanebtn ${MODES[ks.k].colors[i] === BLUE ? 'blue' : 'white'}${ks.wait === i ? ' wait' : ''}${dup.includes(c) ? ' dup' : ''}`;
    b.innerHTML = `<small>${i + 1}번</small><b></b>`;
    b.querySelector('b').textContent = ks.wait === i ? '?' : m.labels[i];
    b.onclick = () => { ks.wait = i; renderKeyset(`${i + 1}번 레인: 바꿀 키를 누르세요 (Esc 취소)`); };
    $('ksLanes').append(b);
  });
  $('ksMsg').textContent = msg || (dup.length ? `⚠ 같은 키가 여러 레인에 있습니다: ${dup.map(c => m.labels[m.codes.indexOf(c)]).join(', ')} — 다른 키로 바꿔 주세요` : '레인을 누른 뒤 바꿀 키를 누르세요');
  $('ksMsg').classList.toggle('warn', !!dup.length && !msg);
  renderKsTest();
}
const held = new Set(); let heldMax = 0;
function renderKsTest() {
  const m = keymap(ks.k), row = document.createElement('div');
  row.className = 'row';
  m.labels.forEach((lb, i) => { const s = document.createElement('span'); s.className = 'ktest' + (held.has(m.codes[i]) ? ' down' : ''); s.textContent = lb; row.append(s); });
  $('ksTest').innerHTML = '<div class="muted">동시 입력 테스트: 레인 키를 여러 개 같이 눌러 보세요. 눌렀는데 불이 안 들어오면 키보드가 그 조합을 못 잡는 것(고스팅)</div>';
  $('ksTest').append(row, Object.assign(document.createElement('div'), { textContent: `지금 ${held.size}개 · 최대 ${heldMax}개 동시` }));
}
function keysetKey(e) {
  e.preventDefault();
  if (ks.wait < 0 && keymap(ks.k).codes.includes(e.code)) { held.add(e.code); heldMax = Math.max(heldMax, held.size); renderKsTest(); }
  if (ks.wait < 0) { if (e.code === 'Escape') $('ksBack').click(); return; }
  if (e.code === 'Escape') { ks.wait = -1; return renderKeyset(); }
  if (RESERVED.test(e.code)) return renderKeyset('Esc·Enter·↑↓·숫자 1~8은 게임 조작 키라서 쓸 수 없습니다. 다른 키를 누르세요');
  const m = keymap(ks.k), codes = [...m.codes], labels = [...m.labels];
  codes[ks.wait] = e.code; labels[ks.wait] = keyLabel(e);
  store.set(`keymap.${ks.k}`, { codes, labels });
  ks.wait = -1;
  renderKeyset();
}
$('ksReset').onclick = () => { localStorage.removeItem(`${SP}keymap.${ks.k}`); ks.wait = -1; renderKeyset(`${ks.k}KEY 기본값으로 되돌렸습니다`); };
$('ksBack').onclick = () => { ks.wait = -1; renderSelect(); show('select'); };

// ---------- 채보·음원 ----------
async function loadChart(song, diff, keys = opt.keys) {
  if (diff === 'intro') { const c = await loadChart(song, 'easy', keys); return c && { ...c, notes: introNotes(c.notes, c.bpm, c.keys), level: 1 }; }
  try {
    const r = await fetch(`../charts/${song.id}/${keys}k-${diff}.json`, { cache: 'no-cache' });
    if (r.ok) { const c = await r.json(); return { notes: c.notes, bpm: c.bpm || song.bpm, keys: c.keys || keys, level: c.level, test: false }; }
  } catch {}
  return null; // 채보가 없으면 '준비 중' (144곡 채보를 차례로 만드는 중이라 테스트 채보 대체는 쓰지 않음)
}

// [D6-03] 입문 채보: EASY에서 동시치기·롱노트를 빼고, 노트 사이를 넉넉히(빠른 곡은 2박) 벌림.
// 처음 40%는 가운데 두 칸만 쓰고(왼쪽 반 → 왼쪽 가운데, 오른쪽 반 → 오른쪽 가운데), 그 뒤로 모든 칸을 씀
function introNotes(notes, bpm, keys) {
  const beat = 60000 / (bpm || 120), gap = Math.max(520, beat * (bpm > 125 ? 2 : 1)), out = [];
  for (const n of [...notes].sort((a, b) => a.t - b.t)) if (!out.length || n.t - out.at(-1).t >= gap - 5) out.push({ t: n.t, lane: n.lane });
  const L = Math.floor((keys - 1) / 2), R = Math.ceil((keys - 1) / 2) === L ? L + 1 : Math.ceil((keys - 1) / 2), cut = out.length * 0.4;
  return out.map((n, i) => i < cut ? { t: n.t, lane: n.lane < keys / 2 ? L : R } : n);
}

async function loadBuffer(song) {
  let b = buffers.get(song.id);
  if (!b) b = await audio().decodeAudioData(await songData(song)); // 로컬 파일 또는 받아서 저장한 음원
  buffers.delete(song.id); buffers.set(song.id, b); // 최근에 쓴 곡을 맨 뒤로
  while (buffers.size > 3) buffers.delete(buffers.keys().next().value); // 디코딩한 음원은 곡당 수십 MB라 최근 3곡만
  return b;
}

// ---------- 플레이 ----------
const cv = $('cv'), g = cv.getContext('2d');
const W = 520; let H = 800, JY = 640; // 오른쪽 여백에 라이프 캡슐. 폰 세로(?m)는 화면 비율대로 H가 커짐
let G = null; // 현재 판
let K = 1; // 캔버스 실제 픽셀 ÷ 설계 픽셀 (보이는 크기 × devicePixelRatio) — 그리기는 계속 W×H 좌표
// [D6-01] 폰: 양손 엄지가 편하게 건반(판정선)을 화면 아래에서 높이의 8%만큼 올림
function fitCanvas() {
  const h = M && cv.clientWidth ? Math.round(Math.min(1400, Math.max(800, W * cv.clientHeight / cv.clientWidth))) : 800;
  const k = Math.max(0.5, cv.clientHeight * (devicePixelRatio || 1) / h);
  if (h !== H || cv.width !== Math.round(W * k)) { H = h; JY = H - 160 - (M ? Math.round(H * 0.08) : 0); K = k; cv.width = Math.round(W * K); cv.height = Math.round(H * K); dmBg = dugBg = null; }
  g.setTransform(K, 0, 0, K, 0, 0);
}

async function startGame(ov) { // ov = 튜토리얼: { song, load() → [채보, 음원, 가사], from(ms부터 재생), fade }
  const song = ov?.song || opt.song;
  $('msg').textContent = '불러오는 중…';
  try {
    const [chart, buf, lrc] = await (ov?.load ? ov.load() : Promise.all([loadChart(song, opt.diff), loadBuffer(song), loadLrc(song)]));
    if (!chart) throw new Error(`${opt.keys}키 ${dn(opt.diff)} 채보 준비 중`);
    setMode(chart.keys);
    if (!ov) pushRecent(song.id); // [D6-18] 🕘 최근 폴더
    dmBg = null; // 레인 위치가 모드마다 달라 다이아몬드 배경은 판마다 새로 그림
    $('play').classList.remove('skin-arena', 'skin-dugout', 'skin-diamond'); $('play').classList.add('skin-' + SKIN);
    await audio().resume();
    if (G) stopAudio();
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter(), vol = ctx.createGain();
    filter.type = 'lowpass'; filter.frequency.value = 20000;
    src.buffer = buf; src.connect(filter).connect(vol).connect(ctx.destination);
    const from = (ov?.from || 0) / 1000, startAt = ctx.currentTime + 1.5 - from; // 1.5초 준비 시간 (튜토리얼 4단계는 곡 중간부터)
    src.start(startAt + from, from);
    const P = createPlay(chart.notes, opt.judge, chart.bpm, chart.keys, { noFail: opt.practice || !!T });
    const endT = Math.max(...chart.notes.map(n => n.t + (n.len || 0))) + 1500;
    if (ov?.fade) { vol.gain.setValueAtTime(1, startAt + (endT - 1400) / 1000); vol.gain.linearRampToValueAtTime(0.0001, startAt + endT / 1000); }
    G = { song, chart, P, src, filter, vol, startAt, endT, capsule: createCapsule(), beamOn: Array(KEYS.length).fill(false), beamAt: Array(KEYS.length).fill(0), beamOff: Array(KEYS.length).fill(-1e9), prevCombo: 0, sparkT: [], milestone: null, chord: null, lastT: 0, crisis: false, beatAt: 0, counterAt: 0, deadAt: 0, deadSong: 0, tdbg: [], practice: opt.practice, mods: MODS.filter(k => opt.mods.includes(k)), vhs: opt.hs, auto: AUTO, lat: outLat(), dbg: DEBUG ? [] : null, frames: DEBUG ? [] : null, fps: { last: 0, list: [], at: 0 }, pressed: Array(KEYS.length).fill(false), last: null, comboAt: 0, autoI: 0, paused: false };
    $('msg').textContent = '';
    $('pNo').textContent = `No.${song.no} ${song.player}`;
    $('pTitle').textContent = song.title;
    $('pInfo').textContent = T ? `튜토리얼 ${T.step + 1}단계` : `${chart.keys}KEY · ${dn(opt.diff)} · 판정 ${opt.judge}${opt.practice ? ' · 연습 모드' : ''}${opt.mods.length ? ' · 효과 ' + MODS.filter(k => opt.mods.includes(k)).map(k => MOD_NAME[k]).join('·') : ''} · 노트 ${chart.notes.length} (틱 포함 ${P.total})${chart.test ? ' · 테스트 채보' : ''}`;
    // 노래방 가사: lyrics.lrc가 있을 때만 (현재 줄 크게 + 다음 줄 작게)
    $('lyrics').style.display = lrc?.length ? '' : 'none';
    G.lrc = lrc; G.kara = lrc?.length ? karaokeList($('lyrics'), lrc, M, LYV) : null; // 여러 줄 + 단어 타이밍 칠하기
    cv.style.filter = cv.style.transform = '';
    resetFx();
    $('dbgBox').hidden = !DEBUG; $('dbgLog').textContent = '';
    $('play').classList.toggle('tut', !!T); tutUI();
    show('play');
    requestAnimationFrame(frame);
  } catch (e) {
    if (T) { T = null; tutUI(); renderSelect(); show('select'); }
    $('msg').textContent = '불러오기 실패: ' + e.message;
    cards.forEach(c => c.classList.remove('launch'));
  }
}

function stopAudio() { try { G.src.stop(); } catch {} }
// 출력 지연: 소리가 스피커로 실제 나오기까지 걸리는 시간(브라우저가 주는 값, 없으면 0). 귀에 들리는 박자에 판정 시계를 맞춤
const outLat = () => (ctx ? Math.round((ctx.outputLatency || ctx.baseLatency || 0) * 1000) : 0);
const songNow = () => (ctx.currentTime - G.startAt) * 1000 - G.lat + opt.offset;

function handle(evs) {
  const at = performance.now();
  for (const e of evs) {
    if (e.dead) { onDeath(); continue; }
    if (e.holdEnd) { holdEndFx(LANE_X[e.lane] + LANE_W[e.lane] / 2, JY, at, e.ok); continue; } // 롱노트 끝: 성공 섬광
    if (e.empty || e.locked) { G.tap = { lane: e.lane, at, text: e.empty ? '공타' : 'LOCK' }; continue; } // v10 공타·난타 잠금
    if (e.judgment !== 'out') G.comboAt = at;
    if (T && e.judgment && e.judgment !== 'out' && !e.tick) tutHit(at);
    const cx = LANE_X[e.lane] + LANE_W[e.lane] / 2;
    if (e.tick) tickFx(cx, JY, at); // 틱: 불티·펄스 + 콤보 튐
    else if (e.judgment) {
      // HOMERUN 강도: 연속 10개마다 한 단계(최대 4), 피버 중엔 +1 → 1~5. 다른 판정이면 연속 끊김
      G.hrStreak = e.judgment === 'homerun' ? (G.hrStreak || 0) + 1 : 0;
      const lv = e.judgment === 'homerun' ? Math.min(4, 1 + Math.floor((G.hrStreak - 1) / 10)) + (G.P.combo >= FEVER_COMBO ? 1 : 0) : 1;
      G.last = { ...e, at, lv };
      judgeFx(e.judgment, cx, JY, LANE_X[e.lane], LANE_W[e.lane], at, lv, e.lane < KEYS.length / 2 ? -1 : 1, G.P.combo >= FEVER_COMBO);
      if (e.judgment === 'homerun') { G.punch = { at, lv }; homerunSound(lv); }
      if (e.judgment !== 'out' && e.t != null) { // 같은 시각 노트를 둘 이상 성공 → 레인 사이 빛줄기
        if (G.chord?.t === e.t) {
          G.chord.xs.push(cx);
          chordFx(Math.min(...G.chord.xs), Math.max(...G.chord.xs), JY, at);
        } else G.chord = { t: e.t, xs: [cx] };
      }
    }
    // 콤보 50·100·200(이후 100마다) 마일스톤
    const c = G.P.combo, ms = [50, 100, 200].find(m => G.prevCombo < m && c >= m) ?? (c >= 300 && Math.floor(c / 100) > Math.floor(G.prevCombo / 100) ? Math.floor(c / 100) * 100 : 0);
    if (ms) G.milestone = { n: ms, at };
    if (c > G.prevCombo && Math.floor(c / 10) > Math.floor(G.prevCombo / 10)) G.comboBigAt = at; // 10단위마다 크게 튐
    G.prevCombo = c;
  }
}

// 탈락: 슬로모션 + 음악이 느려지며 꺼짐 → 'OUT! 경기 종료' → 결과
// 탈락 연출 (BR-엔진-06 필수 수정): 0초 섬광·흔들림·캡슐 금 → 0~1.5초 슬로모션·흑백·음악 늘어지며 꺼짐
// → 1.0초 'OUT!' 도장 + 심판 콜 → 1.5~3초 정지(Enter: 결과 보기) → 3초 자동으로 결과 화면
function onDeath() {
  const last = Math.max(...G.chart.notes.map(n => n.t + (n.len || 0)));
  G.deadAt = performance.now(); G.deadSong = songNow();
  G.progress = Math.min(100, Math.max(0, Math.round(G.deadSong / last * 100)));
  const t = ctx.currentTime;
  G.src.playbackRate.cancelScheduledValues(t); G.src.playbackRate.setValueAtTime(1, t); G.src.playbackRate.linearRampToValueAtTime(0.3, t + 1.5);
  G.vol.gain.cancelScheduledValues(t); G.vol.gain.setValueAtTime(1, t); G.vol.gain.linearRampToValueAtTime(0.0001, t + 1.5);
  G.filter.frequency.cancelScheduledValues(t); G.filter.frequency.setValueAtTime(G.filter.frequency.value, t); G.filter.frequency.exponentialRampToValueAtTime(250, t + 1.5);
  try { G.src.stop(t + 1.6); } catch {}
  G.pressed.fill(false);
}

// 심판 콜 느낌: 낮게 떨어지는 '아웃!' 외침 두 마디 (톱니파 + 성대 비슷한 대역 필터)
function umpireCall() {
  const t = ctx.currentTime, out = ctx.createGain();
  out.gain.value = 0.9 * (opt.sfxOn ? Math.max(0.3, opt.sfxVol) : 0.5); out.connect(ctx.destination);
  for (const [dt, f0, f1, len] of [[0, 260, 170, 0.22], [0.26, 230, 120, 0.42]]) {
    const o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), bp2 = ctx.createBiquadFilter(), gn = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t + dt); o.frequency.exponentialRampToValueAtTime(f1, t + dt + len);
    bp.type = 'bandpass'; bp.frequency.value = 750; bp.Q.value = 4; bp2.type = 'bandpass'; bp2.frequency.value = 1200; bp2.Q.value = 5;
    gn.gain.setValueAtTime(0.0001, t + dt); gn.gain.exponentialRampToValueAtTime(1, t + dt + 0.03); gn.gain.exponentialRampToValueAtTime(0.0001, t + dt + len);
    o.connect(bp).connect(gn); o.connect(bp2).connect(gn); gn.connect(out);
    o.start(t + dt); o.stop(t + dt + len + 0.02);
  }
}

// 위기(20 이하) 들어가면 먹먹한 필터 + 심장 박동, 30 넘게 회복하면 풀리며 '반격!'
function lifeState() {
  const life = G.P.life, t = ctx.currentTime, pn = performance.now();
  if (!G.crisis && life <= 20) { G.crisis = true; G.filter.frequency.setTargetAtTime(900, t, 0.15); }
  else if (G.crisis && life > 30) { G.crisis = false; G.counterAt = pn; G.filter.frequency.setTargetAtTime(20000, t, 0.1); }
  if (G.crisis && pn - G.beatAt > 850) { G.beatAt = pn; heartbeat(); }
}
function heartbeat() {
  if (!opt.sfxOn || !opt.sfxVol) return;
  const t = ctx.currentTime;
  for (const [dt, v] of [[0, 1], [0.2, 0.65]]) {
    const o = ctx.createOscillator(), gn = ctx.createGain();
    o.frequency.setValueAtTime(75, t + dt); o.frequency.exponentialRampToValueAtTime(42, t + dt + 0.12);
    gn.gain.setValueAtTime(v * opt.sfxVol, t + dt); gn.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.16);
    o.connect(gn).connect(ctx.destination); o.start(t + dt); o.stop(t + dt + 0.17);
  }
}

function frame() {
  if (!G || !$('play').classList.contains('on')) return;
  fitCanvas();
  let now = songNow();
  perfFrame(now);
  if (G.deadAt) {
    const k = performance.now() - G.deadAt, kk = Math.min(k, 1500);
    now = G.deadSong + kk - 0.7 * kk * kk / 3000; // 속도 1 → 0.3으로 줄다가 1.5초에 정지
    cv.style.filter = `grayscale(${Math.min(1, k / 1500)}) brightness(${1 - 0.25 * Math.min(1, k / 1500)})`;
    cv.style.transform = k < 320 ? `translate(${Math.sin(k / 22) * 9 * (1 - k / 320)}px, ${Math.cos(k / 30) * 5 * (1 - k / 320)}px)` : '';
    if (k >= 1000 && !G.called) { G.called = true; umpireCall(); }
    if (k >= 3000) return endGame();
  } else if (G.punch) { // HOMERUN 줌 펀치 + 짧은 흔들림 (강도 lv), 0.18초
    const k = (performance.now() - G.punch.at) / 180;
    if (k >= 1 || RM.matches) { cv.style.transform = ''; G.punch = null; }
    else cv.style.transform = `translate(${Math.sin(k * 26) * 0.6 * G.punch.lv * (1 - k)}px, ${Math.cos(k * 31) * 0.35 * G.punch.lv * (1 - k)}px) scale(${1 + 0.003 * G.punch.lv * (1 - k) ** 2})`;
  }
  if (!G.deadAt && !G.paused) {
    if (G.auto) autoPlay(now);
    handle(G.P.tick(now));
    if (!G.deadAt) lifeState();
    if (T?.doneAt && performance.now() - T.doneAt > 1500) { stopAudio(); T.step++; tutRun(); return; } // 다음 단계
    if (G.P.finished() && now > G.endT) return T ? tutEnd() : endGame();
  }
  draw(now);
  side(now);
  requestAnimationFrame(frame);
}

// 오토: 프레임 시각이 아니라 노트 시각에 누름 (프레임이 밀리면 늦게 눌러 공타·OUT으로 탈락하던 문제, BR-엔진-15)
function autoPlay(now) {
  const r = autoStep(G.P, G.autoI, now, AUTO_SKIP);
  G.autoI = r.i;
  handle(r.ev);
  if (r.pressed.length) hitSound(); // 사람이 친 것처럼 타건음도
  for (const n of r.pressed) {
    G.pressed[n.lane] = true;
    setTimeout(() => G && (G.pressed[n.lane] = false), (n.len || 0) + 60);
  }
}

function drawNote(l, y, alpha = 1) {
  if (SKIN === 'dugout') return drawDugoutNote(l, y, alpha);
  if (SKIN === 'diamond') return drawDiamondNote(l, y, alpha);
  if (keyNotes()) return drawKeyNote(l, y, alpha);
  const x = LANE_X[l], w = LANE_W[l], c = COLORS[l], cx = x + w / 2;
  g.globalAlpha = alpha;
  g.shadowColor = c === WHITE ? '#bfe9ff' : '#3d7bff'; g.shadowBlur = 12;
  g.fillStyle = c; g.strokeStyle = c === WHITE ? '#8fa3c8' : '#9db8ff'; g.lineWidth = 2;
  if (SHAPE[l] === 'ball') { // 야구공
    const r = w / 2 - 12;
    g.beginPath(); g.arc(cx, y, r, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; g.stroke();
    g.strokeStyle = '#7a86b8';
    g.beginPath(); g.arc(cx - r * 1.35, y, r, -0.7, 0.7); g.stroke();
    g.beginPath(); g.arc(cx + r * 1.35, y, r, Math.PI - 0.7, Math.PI + 0.7); g.stroke();
  } else {
    const h = SHAPE[l] === 'thick' ? 22 : 9;
    g.fillRect(x + 4, y - h / 2, w - 8, h); g.shadowBlur = 0; g.strokeRect(x + 4, y - h / 2, w - 8, h);
  }
  g.shadowBlur = 0; g.globalAlpha = 1;
}

// [D6-15] 6키 건반 노트: 공 없이 레인 폭 막대, 흰 건반 레인 = 흰 노트 · 파랑 건반 레인 = 파랑 노트
function drawKeyNote(l, y, alpha) {
  const white = COLORS[l] === WHITE, x = LANE_X[l] + 3, w = LANE_W[l] - 6, h = 15;
  g.globalAlpha = alpha;
  g.fillStyle = white ? '#F6F9FF' : '#2F6BFF'; g.fillRect(x, y - h / 2, w, h);
  g.fillStyle = white ? '#ffffff' : '#8fb4ff'; g.fillRect(x, y - h / 2, w, 3); // 윗줄 광택
  g.fillStyle = white ? '#9aa6c4' : '#12349c'; g.fillRect(x, y + h / 2 - 3, w, 3); // 아랫줄 그늘
  g.globalAlpha = 1;
}

// [D6-04] 실사 배경(힉스필드, 밤 프로야구장): 레인 캔버스는 세로 사진(_t)을 깔고 위에 원래 무늬를 반투명으로. ?photo=0 이면 예전 그림
const PHOTO = QS.get('photo') !== '0', camImgs = {};
function camImg(skin) {
  if (!PHOTO) return null;
  let im = camImgs[skin];
  if (!im) { im = camImgs[skin] = new Image(); im.onload = () => { dmBg = dugBg = null; }; im.src = `assets/bg/${skin}_t.jpg`; }
  return im.complete && im.naturalWidth ? im : null;
}
function drawCover(x, im, w, h, ay = 0.5) { const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k; x.drawImage(im, (w - iw) / 2, (h - ih) * ay, iw, ih); }

// ---------- 다이아몬드 스킨 (8키) ----------
let dmBg = null, dmCrowd = null;
function drawDiamondBg(t) {
  if (!dmBg) {
    dmBg = document.createElement('canvas'); dmBg.width = W * K; dmBg.height = H * K;
    const x = dmBg.getContext('2d'); x.scale(K, K);
    x.fillStyle = '#0A1230'; x.fillRect(0, 0, W, H);
    const ph = camImg('diamond'); if (ph) { drawCover(x, ph, W, H); x.globalAlpha = 0.4; }
    for (let i = 0; i * 40 < W; i++) { x.fillStyle = i % 2 ? '#237A47' : '#1E6B3E'; x.fillRect(i * 40, 150, 40, H - 150); } // 세로 잔디 줄무늬
    x.globalAlpha = 1;
    for (const lx of [40, W - 40]) { // 경기장 조명 두 개
      const lg = x.createRadialGradient(lx, 10, 0, lx, 10, 150);
      lg.addColorStop(0, 'rgba(255,244,210,.6)'); lg.addColorStop(1, 'rgba(255,244,210,0)');
      x.fillStyle = lg; x.fillRect(0, 0, W, 200);
    }
    // 흙 내야 위 레인 무대 (원근 사다리꼴) + 흙 알갱이
    const cl = x.createLinearGradient(0, 0, 0, H);
    cl.addColorStop(0, '#9C6238'); cl.addColorStop(0.7, '#C08455'); cl.addColorStop(1, '#B07446');
    x.fillStyle = cl; x.beginPath(); x.moveTo(PX(PL - 6, 0), 0); x.lineTo(PX(PR + 6, 0), 0); x.lineTo(PR + 6, H); x.lineTo(PL - 6, H); x.closePath(); x.fill();
    x.save(); x.clip();
    for (let i = 0; i < 1400; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.1)'; x.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5); }
    const sh = x.createLinearGradient(0, 0, 0, JY); // 멀리 갈수록 어둡게
    sh.addColorStop(0, 'rgba(10,18,48,.55)'); sh.addColorStop(1, 'rgba(10,18,48,0)');
    x.fillStyle = sh; x.fillRect(0, 0, W, JY);
    x.restore();
    dmCrowd = document.createElement('canvas'); dmCrowd.width = W * K; dmCrowd.height = 90 * K;
    const c = dmCrowd.getContext('2d'); c.scale(K, K);
    for (let yy = 8; yy < 90; yy += 22) for (let xx = 8; xx < W; xx += 22) { c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(xx + (yy % 44 ? 11 : 0), yy, 5, 0, 6.28); c.fill(); }
  }
  g.drawImage(dmBg, 0, 0, W, H);
  g.save(); g.beginPath(); g.rect(0, 30, W, 115); g.clip(); // 관중석: 0.73초 주기로 물결
  g.drawImage(dmCrowd, 0, 40 + (RM.matches ? 0 : Math.sin(t / 116) * 4), W, 90);
  g.restore();
  if (G.P.combo >= FEVER_COMBO && !G.deadAt) { // 피버: 금빛 조명
    g.globalAlpha = 0.22 + 0.12 * Math.sin(t / 120);
    const fg = g.createRadialGradient(W / 2, 0, 0, W / 2, 0, 600);
    fg.addColorStop(0, '#FFD23F'); fg.addColorStop(0.5, 'rgba(255,46,136,.25)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  }
}
function drawDiamondNote(l, y, alpha) {
  const s = persp(y), x0 = PX(LANE_X[l] + 5, y), x1 = PX(LANE_X[l] + LANE_W[l] - 5, y), w = x1 - x0;
  const center = SHAPE[l] === 'thick', h = (center ? 24 : SHAPE[l] === 'thin' ? 16 : 22) * s;
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 10 * s; g.shadowOffsetY = 6 * s;
  let fill;
  if (center) { fill = g.createLinearGradient(0, y - h / 2, 0, y + h / 2); fill.addColorStop(0, '#fff3c0'); fill.addColorStop(1, '#e0a812'); } // 가운데 금색
  else if (COLORS[l] === WHITE) { fill = g.createRadialGradient(x0 + w * 0.4, y - h * 0.3, 1, x0 + w / 2, y, w * 0.6); fill.addColorStop(0, '#ffffff'); fill.addColorStop(0.55, '#e4e4dc'); fill.addColorStop(1, '#a8a89c'); }
  else { fill = g.createLinearGradient(0, y - h / 2, 0, y + h / 2); fill.addColorStop(0, '#bcd8ff'); fill.addColorStop(1, '#1d5fd0'); }
  g.fillStyle = fill; g.beginPath(); g.roundRect(x0, y - h / 2, w, h, h / 2); g.fill();
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x0 + h / 2, y - h / 2 + 1.5, w - h, 1.5 * s); // 윗면 광택
  if (COLORS[l] === WHITE && !center) { // 흰 공: 붉은 실밥 점선 테두리
    g.strokeStyle = '#C8102E'; g.lineWidth = 1.6 * s; g.setLineDash([3 * s, 3 * s]);
    g.beginPath(); g.roundRect(x0 + 1, y - h / 2 + 1, w - 2, h - 2, h / 2); g.stroke(); g.setLineDash([]);
  }
  g.globalAlpha = 1;
}
function drawDiamondKeys() {
  g.fillStyle = 'rgba(10,18,48,.88)'; g.fillRect(PL, JY + 8, PR - PL, H - JY - 8);
  for (let l = 0; l < KEYS.length; l++) {
    const p = G.pressed[l], cw = LANE_W[l] - 8, ch = 70, cx = LANE_X[l] + LANE_W[l] / 2, top = JY + 34 + (p ? 2.5 : 0), white = COLORS[l] === WHITE;
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = p ? 3 : 8; g.shadowOffsetY = p ? 2 : 4;
    g.fillStyle = white ? (p ? '#DDE3EF' : '#F4F7FF') : (p ? '#2a5fd8' : '#2f6df0');
    g.beginPath(); g.roundRect(cx - cw / 2, top, cw, ch, 6); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    const sh = g.createLinearGradient(0, top, 0, top + ch);
    sh.addColorStop(0, 'rgba(255,255,255,.4)'); sh.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = sh; g.beginPath(); g.roundRect(cx - cw / 2, top, cw, ch, 6); g.fill();
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.roundRect(cx - cw / 2, top + ch - 4, cw, 4, [0, 0, 6, 6]); g.fill();
    g.fillStyle = white ? '#0A1230' : '#ffffff'; g.font = '700 22px Consolas,"Arial Black",sans-serif'; g.textAlign = 'center';
    if (KB) g.fillText(LABELS[l], cx, top + ch * 0.62);
  }
  // 홈플레이트 (가운데, 판정선 바로 아래)
  const hx = gap ? GX + gap / 2 : (PL + PR) / 2, hw = (gap || 30) + 16;
  g.fillStyle = '#F4F7FF'; g.shadowColor = 'rgba(255,255,255,.6)'; g.shadowBlur = 10;
  g.beginPath(); g.moveTo(hx - hw / 2, JY + 6); g.lineTo(hx + hw / 2, JY + 6); g.lineTo(hx + hw / 2, JY + 18); g.lineTo(hx, JY + 30); g.lineTo(hx - hw / 2, JY + 18); g.closePath(); g.fill();
  g.shadowBlur = 0;
}

// ---------- 더그아웃 스킨 ----------
let dugBg = null; // 잔디 줄무늬·조명·비네팅은 한 번 그려 두고 재사용
function drawDugoutBg(t) {
  if (!dugBg) {
    dugBg = document.createElement('canvas'); dugBg.width = W * K; dugBg.height = H * K;
    const x = dugBg.getContext('2d'); x.scale(K, K);
    x.fillStyle = '#0B1A13'; x.fillRect(0, 0, W, H);
    const ph = camImg('dugout'); if (ph) { drawCover(x, ph, W, H); x.globalAlpha = 0.45; }
    x.save(); x.translate(W / 2, H / 2); x.rotate(-10 * Math.PI / 180); // 비스듬한 잔디 깎은 줄
    for (let i = -12; i < 12; i++) { x.fillStyle = i % 2 ? '#24603C' : '#2C6E45'; x.fillRect(i * 70, -H, 70, H * 2); }
    x.restore();
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < W; i += 5) x.fillRect(i, 0, 2, H); // 잔디 결
    x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 4; // 다이아몬드 라인
    x.save(); x.translate(W / 2, H + 120); x.rotate(Math.PI / 4); x.strokeRect(-280, -280, 560, 560); x.restore();
    const sp = x.createRadialGradient(W / 2, -40, 0, W / 2, -40, 420); // 더그아웃 천장 조명
    sp.addColorStop(0, 'rgba(255,250,225,.35)'); sp.addColorStop(1, 'rgba(255,250,225,0)');
    x.fillStyle = sp; x.fillRect(0, 0, W, H);
    const vg = x.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 560);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.7)');
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
  }
  g.drawImage(dugBg, 0, 0, W, H);
  if (G.P.combo >= FEVER_COMBO && !G.deadAt) { // 피버: 호박색 조명이 출렁임
    g.globalAlpha = 0.22 + 0.12 * Math.sin(t / 120);
    const fg = g.createRadialGradient(W / 2, 0, 0, W / 2, 0, 600);
    fg.addColorStop(0, '#FFB000'); fg.addColorStop(0.5, 'rgba(255,46,136,.3)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  }
}
function drawDugoutNote(l, y, alpha) {
  const x = LANE_X[l] + 5, w = LANE_W[l] - 10, h = SHAPE[l] === 'thin' ? 14 : 20;
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  let fill;
  if (COLORS[l] === WHITE) { // 흰 공 (가죽 질감 광택)
    fill = g.createRadialGradient(x + w * 0.4, y - h * 0.3, 1, x + w / 2, y, w * 0.6);
    fill.addColorStop(0, '#ffffff'); fill.addColorStop(0.6, '#d9d9d2'); fill.addColorStop(1, '#9a9a90');
  } else { // 초록 캡슐
    fill = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    fill.addColorStop(0, '#d6ffe0'); fill.addColorStop(1, '#3fae5e');
  }
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y - h / 2, w, h, h / 2); g.fill();
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.roundRect(x + 2, y + h / 2 - 4, w - 4, 3, 1.5); g.fill(); // 아래 그늘
  if (COLORS[l] === WHITE) { // 붉은 실밥 한 줄
    g.strokeStyle = 'rgba(200,40,50,.75)'; g.lineWidth = 1.2; g.setLineDash([2, 3]);
    g.beginPath(); g.moveTo(x + h / 2, y); g.lineTo(x + w - h / 2, y); g.stroke(); g.setLineDash([]);
  }
  g.globalAlpha = 1;
}
function drawDugoutKeys() {
  g.fillStyle = '#0E1A14'; g.fillRect(PL, JY + 6, PR - PL, H - JY - 6);
  const order = zigzag ? [...KEYS.keys()].sort((a, b) => (COLORS[a] === BLUE) - (COLORS[b] === BLUE)) : KEYS.keys();
  for (const l of order) {
    const up = zigzag && COLORS[l] === BLUE, p = G.pressed[l];
    // 지그재그(5키): 아래 흰 키캡은 레인 폭만큼 크게(주 버튼), 위 파랑은 작게
    const cw = zigzag ? LANE_W[l] - (up ? 4 : 10) : Math.min(LANE_W[l] - 14, 66), ch = up ? 46 : zigzag ? 82 : 88;
    const cx = LANE_X[l] + LANE_W[l] / 2, top = (up ? JY + 14 : zigzag ? JY + 62 : JY + 30) + (p ? 2.5 : 0);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = p ? 4 : 12; g.shadowOffsetY = p ? 2 : 6;
    g.fillStyle = COLORS[l] === WHITE ? (p ? '#1c2d24' : '#22362B') : (p ? '#183d28' : '#1d4a30');
    g.beginPath(); g.roundRect(cx - cw / 2, top, cw, ch, 6); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    const sh = g.createLinearGradient(0, top, 0, top + ch); // 위는 밝고 아래는 어두운 플라스틱 광택
    sh.addColorStop(0, 'rgba(255,255,255,.3)'); sh.addColorStop(1, 'rgba(0,0,0,.3)');
    g.fillStyle = sh; g.beginPath(); g.roundRect(cx - cw / 2, top, cw, ch, 6); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(cx - cw / 2, top + ch - 6, cw, 6, [0, 0, 6, 6]); g.fill(); // 아래 두께
    g.fillStyle = p ? '#C9D9CF' : '#A8C2B3'; g.font = `700 ${up ? 18 : zigzag ? 30 : 26}px Consolas,"Arial Black",sans-serif`; g.textAlign = 'center';
    if (KB) g.fillText(LABELS[l], cx, top + ch - 14);
  }
}

// [D53] 3D 화면이 켜져 있으면 구장 · 레인 · 노트 · 건반은 view3d.js 가 그리고, 여기서는 판정 불꽃 · 글자 · 라이프만
const on3 = () => !!(window.D3 && window.D3.on);
window.BR3 = { cv, noteY, PX, persp, WHITE, FEVER_COMBO, get G() { return G; }, get W() { return W; }, get H() { return H; }, get JY() { return JY; }, get L() { return { KEYS, COLORS, SHAPE, LANE_W, LANE_X, PL, PR, GX, gap, zigzag, SKIN }; } };
// 3D 건반 위의 글자 (자리는 view3d.js 의 건반과 같음)
function keyBox(l) {
  const x = LANE_X[l], w = LANE_W[l], up = zigzag && COLORS[l] === BLUE;
  if (SKIN === 'dugout') { const cw = zigzag ? w - (up ? 4 : 10) : Math.min(w - 14, 66), ch = up ? 46 : zigzag ? 82 : 88; return { x: x + w / 2, y: up ? JY + 14 : zigzag ? JY + 62 : JY + 30, w: cw, h: ch, up }; }
  if (SKIN === 'diamond') return { x: x + w / 2, y: JY + 34, w: w - 8, h: 70, up };
  return { x: x + w / 2, y: zigzag ? (up ? JY + 12 : JY + 54) : JY + 22, w: w - 6 + (up ? 24 : 0), h: zigzag ? (up ? 62 : 84) : 96, up };
}
window.BR3.keyBox = keyBox;
function drawKeyNames() {
  if (!KB) return; g.textAlign = 'center';
  for (let l = 0; l < KEYS.length; l++) { const b = keyBox(l); g.font = `900 ${b.up ? 20 : 28}px "Arial Black",sans-serif`; g.fillStyle = SKIN !== 'dugout' && COLORS[l] === WHITE ? '#0a1030' : '#ffffff'; g.fillText(LABELS[l], b.x, b.y + b.h * 0.62 + (G.pressed[l] ? 3 : 0)); }
}
function draw(now) {
  const t = performance.now(), fever = G.P.combo >= FEVER_COMBO && !G.deadAt;
  const S = SKINS[SKIN];
  const d3 = on3(); G.now3 = now; if (d3) g.clearRect(0, 0, W, H);
  else if (SKIN === 'dugout') drawDugoutBg(t);
  else if (SKIN === 'diamond') drawDiamondBg(t);
  else {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, fever ? '#3a0a3a' : '#060a24'); bg.addColorStop(1, fever ? '#5a3a08' : '#0e1650');
    const ph = camImg('arena'); if (ph) { drawCover(g, ph, W, H, 0.35); g.globalAlpha = 0.62; }
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  }
  if (fever) { // 피버: 핑크·노랑 조명이 박자처럼 출렁임
    g.globalAlpha = 0.25 + 0.15 * Math.sin(t / 120);
    const fg = g.createRadialGradient(W / 2, 0, 0, W / 2, 0, 600);
    fg.addColorStop(0, '#FF2E88'); fg.addColorStop(0.5, '#FFD23F55'); fg.addColorStop(1, '#0000');
    g.fillStyle = fg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  }
  if (S.panel && !d3) { g.fillStyle = S.panel; g.fillRect(PL, 0, PR - PL, H); }
  if (SKIN === 'dugout' && !d3) { g.fillStyle = '#2F4A3B'; g.fillRect(PL - 3, 0, 3, H); g.fillRect(PR, 0, 3, H); } // 더그아웃 벽 테두리

  if (!d3) for (let l = 0; l < KEYS.length; l++) {
    const x = LANE_X[l], w = LANE_W[l];
    if (keyNotes()) { // [D6-15] 흰 건반 레인은 밝은 회색, 파랑 건반 레인은 파랑으로 확실히
      g.fillStyle = COLORS[l] === BLUE ? 'rgba(47,107,255,.26)' : 'rgba(255,255,255,.07)'; quad(x, x + w, 0, JY); g.fill();
    } else if (COLORS[l] === BLUE) { g.fillStyle = S.tint; quad(x, x + w, 0, JY); g.fill(); }
    g.fillStyle = S.sep; quad(x, x + 1, 0, JY); g.fill(); quad(x + w - 1, x + w, 0, JY); g.fill();
    g.fillStyle = S.floor; g.font = '900 34px "Arial Black",sans-serif'; g.textAlign = 'center';
    if (KB) g.fillText(LABELS[l], PX(x + w / 2, JY - 30), JY - 30); // 레인 바닥 글자 (폰은 없음)
    const on = G.pressed[l]; // 키 빔: 누르면 아래에서 위로 자라고, 떼면 0.15초 페이드
    if (on && !G.beamOn[l]) G.beamAt[l] = t;
    if (!on && G.beamOn[l]) G.beamOff[l] = t;
    G.beamOn[l] = on;
    const fade = on ? 1 : 1 - (t - G.beamOff[l]) / 120;
    if (fade > 0) {
      const bh = 220 * (on ? Math.min(1, (t - G.beamAt[l]) / 60) : 1), rgb = COLORS[l] === WHITE ? S.beamW : S.beamB;
      const b = g.createLinearGradient(0, JY, 0, JY - bh);
      b.addColorStop(0, `rgba(${rgb},${0.26 * fade})`); b.addColorStop(0.4, `rgba(${rgb},${0.08 * fade})`); b.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = b; quad(x + 2, x + w - 2, JY - bh, JY); g.fill();
    }
  }
  // 왼손 | 오른손 분리대
  if (gap && !d3) {
    g.fillStyle = S.divider; quad(GX, GX + gap, 0, H); g.fill();
    g.fillStyle = S.divLine; g.globalAlpha = 0.5; quad(GX + 2, GX + 4, 0, H); g.fill(); quad(GX + gap - 4, GX + gap - 2, 0, H); g.fill(); g.globalAlpha = 1;
  }

  // 노트 (가속: 곡 처음 배속의 0.5배 → 끝날 때 2배, 노트 시간은 그대로 화면 위치만)
  G.vhs = G.mods.includes('accel') ? opt.hs * (0.5 + 1.5 * Math.min(1, Math.max(0, now / G.endT))) : opt.hs;
  if (!d3) for (const n of G.P.notes) {
    const held = G.P.holding[n.lane] === n;
    if (n.result && !held) { // 일찍 떼서 실패한 롱노트: 남은 몸통을 회색으로 흘려보냄
      if (n.broken && n.t + n.len > now) { const ty = noteY(n.t + n.len, now, G.vhs, JY), bw = LANE_W[n.lane] * 0.45; g.fillStyle = 'rgba(130,135,150,.4)'; quad(LANE_X[n.lane] + (LANE_W[n.lane] - bw) / 2, LANE_X[n.lane] + (LANE_W[n.lane] + bw) / 2, Math.max(-40, ty), JY); g.fill(); }
      continue;
    }
    let y = noteY(n.t, now, G.vhs, JY);
    if (y < -40) break; // 노트는 시간순: 이후는 모두 화면 위
    if (held) y = JY;
    if (n.len) {
      const ty = noteY(n.t + n.len, now, G.vhs, JY), w = LANE_W[n.lane] * (keyNotes() ? 0.66 : SHAPE[n.lane] === 'thin' ? 0.35 : 0.5);
      g.fillStyle = SKIN === 'diamond' ? (SHAPE[n.lane] === 'thick' ? (held ? 'rgba(255,225,120,.85)' : 'rgba(255,210,63,.45)') : COLORS[n.lane] === WHITE ? (held ? 'rgba(244,247,255,.85)' : 'rgba(244,247,255,.45)') : (held ? 'rgba(120,170,255,.85)' : 'rgba(29,95,208,.5)'))
        : SKIN === 'dugout' ? (COLORS[n.lane] === WHITE ? (held ? 'rgba(245,245,235,.8)' : 'rgba(245,245,235,.35)') : (held ? 'rgba(124,217,146,.85)' : 'rgba(63,174,94,.45)'))
        : COLORS[n.lane] === WHITE ? (held ? '#ffffffcc' : '#ffffff55') : (held ? '#3d7bffdd' : '#1F5BFF77');
      const bx0 = LANE_X[n.lane] + (LANE_W[n.lane] - w) / 2, bx1 = LANE_X[n.lane] + (LANE_W[n.lane] + w) / 2, top = Math.max(-40, ty);
      quad(bx0, bx1, top, y); g.fill();
      if (held && y > top) { // 홀드 중: 몸통이 밝게 빛나고 아래→위로 빛이 흐름
        g.save(); quad(bx0, bx1, top, y); g.clip(); g.globalCompositeOperation = 'lighter';
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, top, W, y - top);
        for (let k = 0; k < 2; k++) {
          const span = 120, yy = y - (((t / 420) + k / 2) % 1) * (y - top + span) + span / 2, lg = g.createLinearGradient(0, yy - span / 2, 0, yy + span / 2);
          lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,250,225,.6)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = lg; g.fillRect(0, yy - span / 2, W, span);
        }
        g.restore();
      }
      drawNote(n.lane, ty, 0.7); // 끝 표시
    }
    drawNote(n.lane, y);
  }

  if (G.dbg) { // 디버그: 각 노트의 실제 판정 범위 띠 — 이 띠가 판정선에 걸려 있을 때 누르면 그 판정
    const w = WINDOWS[opt.judge], zones = [['out', 'rgba(255,46,85,.16)'], ['bunt', 'rgba(124,255,155,.16)'], ['hit', 'rgba(54,230,255,.18)'], ['homerun', 'rgba(255,210,63,.26)']];
    for (const n of G.P.notes) {
      if (n.result || Math.abs(n.t - now) > 900) continue;
      for (const [k, c] of zones) {
        const y1 = noteY(n.t + w[k], now, G.vhs, JY), y2 = noteY(n.t - w[k], now, G.vhs, JY);
        g.fillStyle = c; g.fillRect(LANE_X[n.lane] + 2, y1, LANE_W[n.lane] - 4, y2 - y1);
      }
    }
  }
  // 서든: 위쪽 30%를 가리고 그 아래로 서서히 보임 · 히든: 판정선 쪽 30%에서 서서히 사라짐 (둘 다면 가운데 띠만)
  if (G.mods.includes('sudden') || G.mods.includes('hidden')) {
    const bg = SKIN === 'dugout' ? '11,26,19' : SKIN === 'diamond' ? '10,18,48' : '6,10,36', cover = (y0, y1, a0, a1) => { const lg = g.createLinearGradient(0, y0, 0, y1); lg.addColorStop(0, `rgba(${bg},${a0})`); lg.addColorStop(1, `rgba(${bg},${a1})`); g.fillStyle = lg; quad(PL, PR, y0, y1); g.fill(); };
    if (G.mods.includes('sudden')) { cover(0, JY * 0.30, 1, 1); cover(JY * 0.30, JY * 0.42, 1, 0); }
    if (G.mods.includes('hidden')) { cover(JY * 0.70, JY * 0.82, 0, 1); cover(JY * 0.82, JY, 1, 1); }
  }
  for (let l = 0; l < KEYS.length; l++) if (G.P.holding[l] && t - (G.sparkT[l] || 0) > 30) { G.sparkT[l] = t; holdSpark(LANE_X[l] + LANE_W[l] / 2, JY, LANE_W[l]); }
  // 판정선
  g.shadowColor = S.judgeGlow; g.shadowBlur = 18;
  const jh = SKIN === 'dugout' ? 5 : SKIN === 'diamond' ? 6 : 4;
  if (!d3) { g.fillStyle = S.judge; g.fillRect(PL, JY - jh / 2, GX - PL, jh); if (gap) g.fillRect(GX + gap, JY - jh / 2, PR - GX - gap, jh); }
  g.shadowBlur = 0;

  // 판정 폭발 (틱은 작은 반짝임)
  drawFx(g, t, G.lastT ? Math.min(50, t - G.lastT) : 16, H);
  if (TDBG) { // 진단 점: 1.5초 동안 보임
    G.tdbg = G.tdbg.filter(p => t - p.at < 1500);
    g.textAlign = 'center'; g.font = '700 17px Consolas,monospace';
    for (const p of G.tdbg) {
      g.globalAlpha = 1 - (t - p.at) / 1500;
      g.fillStyle = 'rgba(54,230,255,.18)'; g.fillRect(LANE_X[p.l], 0, LANE_W[p.l], JY);
      g.fillStyle = '#36E6FF'; g.beginPath(); g.arc(p.x, p.y, 13, 0, 6.29); g.fill();
      g.fillStyle = '#fff'; g.fillText(`${p.l + 1}번 ${p.empty ? '공타' : p.d == null ? '-' : (p.d > 0 ? '+' : '') + p.d + 'ms ' + p.judg}`, Math.min(W - 70, Math.max(70, p.x)), p.y - 22);
    }
    g.globalAlpha = 1;
  }
  G.lastT = t;

  // 큰 네모 키캡 (누르면 내려가고 어두워짐)
  if (d3) drawKeyNames();
  else if (SKIN === 'dugout') drawDugoutKeys();
  else if (SKIN === 'diamond') drawDiamondKeys();
  else {
  const order = zigzag ? [...KEYS.keys()].sort((a, b) => (COLORS[a] === BLUE) - (COLORS[b] === BLUE)) : KEYS.keys();
  // 6키 아레나: 가운데 F·J가 가장 크고 바깥으로 갈수록 작게 (100% / 88% / 76%), 아래 맞춤. 레인·판정 폭은 그대로, 그림만
  // [D6-16] 하코: 건반 노트(D6-15)에 맞춰 6키 건반도 줄 폭 그대로 · 같은 높이 (크기 차이 없앰). F·J 돌기는 그대로
  const SIZE6 = null, BUMP6 = SKIN === 'arena' && KEYS.length === 6;
  for (const l of order) {
    const up = zigzag && COLORS[l] === BLUE, rk = SIZE6?.[l];
    let base = zigzag ? (up ? JY + 12 : JY + 54) : JY + 22, hh = zigzag ? (up ? 62 : 84) : 96;
    let x = LANE_X[l] + 3 - (up ? 12 : 0), w = LANE_W[l] - 6 + (up ? 24 : 0);
    if (rk) { w = 72 * rk; x = LANE_X[l] + LANE_W[l] / 2 - w / 2; base += hh * (1 - rk); hh *= rk; }
    const p = G.pressed[l], c = COLORS[l], y = base + (p ? 3 : 0); // 실제 키보드처럼 3px 눌림
    g.fillStyle = '#000'; g.fillRect(x, base + 10, w, hh + 14);
    g.fillStyle = c === WHITE ? '#7d89a8' : '#0c2a7a'; g.fillRect(x, y + 8, w, hh + 4); // 옆면
    g.fillStyle = p ? PRESSED[c] : c; g.fillRect(x, y, w, hh);
    g.fillStyle = c === WHITE ? '#ffffff' : '#5c8cff'; if (!p) g.fillRect(x, y, w, 5);
    g.fillStyle = c === WHITE ? '#0a1030' : '#ffffff';
    g.font = `900 ${Math.round((up ? 32 : 40) * (rk || 1))}px "Arial Black",sans-serif`; g.textAlign = 'center';
    if (KB) g.fillText(LABELS[l], x + w / 2, y + hh * 0.64);
    if (rk === 1 || (BUMP6 && (l === 2 || l === 3))) { // 홈포지션 돌기 (F·J): 글자 아래 볼록한 짧은 막대
      const bx = x + w / 2 - 9, by = y + hh * 0.8;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(bx, by + 1.5, 18, 4, 2); g.fill(); // 그림자
      g.fillStyle = c === WHITE ? '#c3cbe0' : '#4d7dff'; g.beginPath(); g.roundRect(bx, by, 18, 4, 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(bx + 2, by, 14, 1); // 위쪽 빛
    }
  }
  }

  // 판정 글자
  g.textAlign = 'center';
  if (G.last && !G.deadAt) drawJudge(g, G.last, t, W / 2, 380, opt.showMs);
  if (G.tap && t - G.tap.at < 600) { // 공타·잠금: 그 레인에 작게
    g.globalAlpha = 1 - (t - G.tap.at) / 600; g.font = '700 15px "Malgun Gothic",sans-serif'; g.fillStyle = G.tap.text === 'LOCK' ? '#ff9d5c' : '#9aa3b8';
    g.fillText(G.tap.text, LANE_X[G.tap.lane] + LANE_W[G.tap.lane] / 2, JY - 56); g.globalAlpha = 1;
  }
  // 콤보: 판정·틱마다 튀어나옴
  if (G.P.combo > 1 && t - G.comboAt < 800) {
    const k = Math.min(1, (t - G.comboAt) / 100), big = t - (G.comboBigAt || -1e9) < 260 ? 1 - (t - G.comboBigAt) / 260 : 0;
    g.font = `900 ${Math.round(64 + 18 * (1 - k) + 34 * big)}px Impact,sans-serif`; g.fillStyle = big ? '#FFE27A' : '#fff';
    g.fillText(G.P.combo, W / 2, 300);
    g.font = '700 16px sans-serif'; g.fillText('COMBO', W / 2, 322);
  }
  if (G.milestone && !G.deadAt) drawMilestone(g, G.milestone, t, W, H);
  if (fever) { g.font = '900 30px Impact,sans-serif'; g.fillStyle = t % 300 < 150 ? '#FFD23F' : '#FF2E88'; g.fillText('FEVER!!', W / 2, 200); }
  // 배속 표시: 구석에 항상, 바꾼 직후 1초는 가운데 크게
  g.textAlign = 'right'; g.font = '900 20px Impact,sans-serif'; g.fillStyle = '#36E6FF'; g.fillText('x' + opt.hs, W - 8, 26); g.textAlign = 'center';
  if (t - (G.speedAt || -1e9) < 1000) { g.globalAlpha = 1 - (t - G.speedAt) / 1000; g.font = '900 72px Impact,sans-serif'; g.fillText('x' + opt.hs, W / 2, 480); g.globalAlpha = 1; }
  if (G.auto) { g.textAlign = 'left'; g.font = '900 20px Impact,sans-serif'; g.fillStyle = '#FF2E88'; g.fillText('AUTO', 8, 26); g.textAlign = 'center'; }
  if (now < 0) { g.font = '900 48px Impact,sans-serif'; g.fillStyle = '#FFD23F'; g.fillText('READY', W / 2, 360); }
  drawLife(t, now);
  if (!T) drawProg(now, t);
  if (T) drawTut(now, t);
}

// [D6-12] 곡 진행 표시 (하코: 노래가 언제 끝날지 모르는 느낌, 하코 선택 A 위쪽 진행 바). 진행 = 지금 ÷ 곡 끝, 마지막 10초는 금색으로 깜빡
function drawProg(now, t) {
  const end = G.endT, cur = G.deadAt ? G.deadSong : now, p = Math.min(1, Math.max(0, cur / end));
  const left = Math.max(0, Math.ceil((end - Math.max(0, cur)) / 1000)), mm = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const last = left <= 10 && !G.deadAt && now > 0, hot = last && t % 500 < 250;
  const col = last ? (hot ? '#FFF3B0' : '#FFD23F') : '#36E6FF';
  g.save();
  // 하코 선택 A: 위쪽 끝에서 끝까지 얇은 진행 바 + 가운데 남은 시간
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 0, W, 7);
  const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#36E6FF'); gr.addColorStop(1, last ? '#FFD23F' : '#B04BFF');
  g.fillStyle = gr; g.fillRect(0, 0, W * p, 7);
  g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 10; g.fillRect(W * p - 3, 0, 6, 9); g.shadowBlur = 0;
  g.textAlign = 'center'; g.font = '800 17px sans-serif'; g.fillStyle = last ? col : 'rgba(244,248,255,.85)';
  g.fillText(last ? `마지막 ${left}초!` : `남은 ${mm(left)}`, W / 2, 24);
  g.restore();
}

function drawLife(t, now) {
  const p = Math.min(1, Math.exp(-(t - G.beatAt) / 220) + 0.35 * Math.exp(-Math.max(0, t - G.beatAt - 200) / 220)); // 심장 박동 맥박
  G.capsule(g, { x: W - 21, top: 70, bot: JY - 40, life: G.P.life, combo: G.P.combo, t, beat: (Math.max(0, now) * G.chart.bpm / 60000) % 1,
    pulse: p, crisis: G.crisis && !G.deadAt, deadAt: G.deadAt });
  g.textAlign = 'center';
  if (G.crisis && !G.deadAt) { // 가장자리 붉은 맥박 (심장 박동에 맞춰)
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    v.addColorStop(0, 'rgba(255,0,40,0)'); v.addColorStop(1, `rgba(255,0,40,${0.25 + 0.45 * p})`);
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    g.font = '900 18px Impact,sans-serif'; g.fillStyle = `rgba(255,80,100,${0.5 + 0.5 * p})`; g.fillText('DANGER', W / 2, 160);
  }
  const c = t - G.counterAt;
  if (G.counterAt && c < 1300) { // 회복 연출
    const k = Math.min(1, c / 120);
    if (c < 200) { g.fillStyle = `rgba(120,255,160,${0.35 * (1 - c / 200)})`; g.fillRect(0, 0, W, H); }
    g.globalAlpha = c > 900 ? (1300 - c) / 400 : 1;
    g.font = `900 ${Math.round(78 - 22 * k)}px "Malgun Gothic",sans-serif`; g.fillStyle = '#7CFF9B'; g.shadowColor = '#00ff88'; g.shadowBlur = 24;
    g.fillText('반격!', W / 2, 195); g.shadowBlur = 0; g.globalAlpha = 1;
  }
  if (G.deadAt) {
    const k = t - G.deadAt;
    if (k < 450) { // 판정선 빨간 섬광
      const a = 1 - k / 450, fl = g.createLinearGradient(0, JY - 140, 0, JY + 40);
      fl.addColorStop(0, 'rgba(255,0,40,0)'); fl.addColorStop(0.75, `rgba(255,30,60,${0.85 * a})`); fl.addColorStop(1, 'rgba(255,0,40,0)');
      g.fillStyle = fl; g.fillRect(0, JY - 140, W, 180);
      g.fillStyle = `rgba(255,220,220,${a})`; g.fillRect(PL, JY - 3, PR - PL, 6);
    }
    g.fillStyle = `rgba(8,0,4,${0.6 * Math.min(1, k / 1500)})`; g.fillRect(0, 0, W, H);
    if (k >= 1000) { // 'OUT!' 도장: 크게 찍혔다가 살짝 작아짐
      const s = k - 1000, sc = s < 110 ? 1.9 - 1.0 * s / 110 : s < 220 ? 0.9 + 0.1 * (s - 110) / 110 : 1;
      g.save(); g.translate(W / 2, 360); g.scale(sc, sc); g.rotate(-0.06);
      g.font = '900 110px Impact,"Arial Black",sans-serif'; g.fillStyle = '#FF2E88'; g.shadowColor = '#ff0033'; g.shadowBlur = 30;
      g.fillText('OUT!', 0, 0); g.shadowBlur = 0;
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeText('OUT!', 0, 0);
      g.restore();
      g.globalAlpha = Math.min(1, s / 250); g.font = '900 30px "Malgun Gothic",sans-serif'; g.fillStyle = '#fff';
      g.fillText(`경기 종료 · 진행 ${G.progress}%`, W / 2, 425); g.globalAlpha = 1;
    }
    if (k >= 1500) {
      g.globalAlpha = 0.55 + 0.45 * Math.sin(k / 160); g.font = '700 20px "Malgun Gothic",sans-serif'; g.fillStyle = '#FFD23F';
      g.fillText(M ? '화면을 터치하면 결과 보기' : 'Enter · 터치: 결과 보기', W / 2, 500); g.globalAlpha = 1;
    }
  }
}

function statsHTML(c, maxCombo, empty = 0) {
  return Object.keys(JNAME).map(k => `<div class="stat c-${k}"><span>${JNAME[k]}</span><span>${c[k]}</span></div>`).join('')
    + `<div class="stat"><span>MAX COMBO</span><span>${maxCombo}</span></div>`
    + `<div class="stat" style="color:#9aa3b8"><span>공타</span><span>${empty}회</span></div>`;
}

function side(now) {
  $('pScore').textContent = G.P.score().toLocaleString();
  $('pStats').innerHTML = statsHTML(G.P.counts, G.P.maxCombo, G.P.empty);
  $('pHs').textContent = 'x' + opt.hs + (G.mods.length ? ' · ' + G.mods.map(k => MOD_SHORT[k]).join(' ') + (G.mods.includes('accel') ? ` (지금 x${G.vhs.toFixed(1)})` : '') : '');
  if (G.dbg && G.dbgDirty) { G.dbgDirty = false; $('dbgLog').textContent = G.dbg.slice(-10).map(r => `${r.at} ${r.lane} ${r.near === '' ? '' : (r.near > 0 ? '+' : '') + r.near + 'ms'} ${r.judg} ${r.path}`).join('\n'); }
  $('gauge').style.width = G.P.life + '%';
  $('gauge').style.background = `hsl(${G.P.life * 1.2},90%,55%)`;
  $('gaugeV').textContent = Math.ceil(G.P.life) + (G.P.combo >= FEVER_COMBO ? ' · FEVER' : '') + (G.practice ? ' · 연습' : '');
  if (G.kara) G.kara(now);
  if (LFX === 1) $('lyrics').style.setProperty('--bp', (1 - (Math.max(0, now) * G.chart.bpm / 60000) % 1) ** 3); // 박마다 확 밝았다가 잦아듦
}

function setPause(on) {
  G.paused = on;
  $('pause').classList.toggle('on', on);
  on ? ctx.suspend() : ctx.resume();
}

function quitToSelect() { stopAudio(); setPause(false); G = null; T = null; tutUI(); renderSelect(); show('select'); }

// ---------- [D6-03] 튜토리얼 모드 (하코 선택 A안: 단계별 따라하기, 약 2분) ----------
// 1~3단계는 노래 없이 박자 소리(딸깍+쿵)에 맞춰 연습, 단계마다 5번 성공하면 다음 단계. 4단계는 고른 응원곡 입문 채보 20초.
// 탈락 없음, 기록·랭킹 저장 없음. 끝나면 「이제 진짜 곡에 도전!」 → 입문 난이도로 곡 선택
const TUT_BPM = 96, TUT_GOAL = 5, TUT_N = 40;
const TUT = [
  { title: '1단계 · 가운데 두 칸', msg: '공이 아래 줄에 닿을 때 톡!', lanes: [1, 2], every: 2, pat: i => [1, 1, 2, 2, 1, 2, 2, 1][i % 8] },
  { title: '2단계 · 번갈아 치기', msg: '왼손, 오른손, 번갈아 톡! 톡!', lanes: [1, 2], every: 1, pat: i => 1 + (i % 2) },
  { title: '3단계 · 네 칸 모두', msg: '공이 오는 칸을 찾아서 톡!', lanes: [0, 1, 2, 3], every: 2, pat: i => [1, 2, 0, 3, 1, 3, 0, 2, 2, 1, 3, 0][i % 12] },
  { title: '4단계 · 진짜 응원곡', msg: '노래에 맞춰 20초! 신나게 톡톡', song: true },
];
let T = null; // { step, ok, okAt, doneAt }
function tutChart(s) {
  const beat = 60000 / TUT_BPM;
  return { notes: Array.from({ length: TUT_N }, (_, i) => ({ t: Math.round((4 + i * s.every) * beat), lane: s.pat(i) })), bpm: TUT_BPM, keys: 4, level: 1, test: false };
}
function clickTrack(beats) { // 박자 소리: 첫 박은 높은 딸깍, 매 박 낮은 쿵 (음원 파일 없이 만듦)
  const sr = audio().sampleRate, bt = 60 / TUT_BPM, len = Math.ceil((beats * bt + 1) * sr), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
  for (let i = 0; i < beats; i++) {
    const s0 = Math.round(i * bt * sr), acc = i % 4 === 0, f = acc ? 1568 : 1175;
    for (let j = 0; j < sr * 0.18 && s0 + j < len; j++) {
      const x = j / sr;
      d[s0 + j] += Math.sin(2 * Math.PI * f * x) * Math.exp(-x / 0.014) * (acc ? 0.45 : 0.28)
        + Math.sin(2 * Math.PI * (50 * x + 90 * 0.03 * (1 - Math.exp(-x / 0.03)))) * Math.exp(-x / 0.07) * 0.55;
    }
  }
  return b;
}
function startTutorial() { store.set('tutAsked', true); $('tutAsk').classList.remove('on'); $('tutEnd').classList.remove('on'); T = { step: 0 }; tutRun(); }
function tutRun() {
  const s = TUT[T.step]; Object.assign(T, { ok: 0, okAt: 0, doneAt: 0 });
  if (!s.song) { const ch = tutChart(s); return startGame({ load: async () => [ch, clickTrack(4 + TUT_N * s.every + 4), null] }); }
  const song = opt.song; let from = 0;
  return startGame({ song, fade: true, get from() { return from; }, load: async () => {
    const [c, buf, lrc] = await Promise.all([loadChart(song, 'intro', 4).then(c => c || loadChart(song, 'intro', opt.keys)), loadBuffer(song), loadLrc(song)]);
    if (!c?.notes.length) throw new Error('이 곡은 아직 채보가 없어요. 다른 곡을 고른 뒤 다시 해 주세요');
    const t0 = c.notes[0].t; from = Math.max(0, t0 - 3000); // 긴 전주는 건너뛰고 첫 노트 3초 전부터
    return [{ ...c, notes: c.notes.filter(n => n.t <= t0 + 20000) }, buf, lrc];
  } });
}
function tutHit(at) {
  T.ok++; T.okAt = at;
  if (!TUT[T.step].song && T.ok >= TUT_GOAL && !T.doneAt) T.doneAt = at;
  tutUI();
}
function tutEnd() { // 노트가 다 지나감: 1~3단계는 같은 단계를 다시, 4단계는 끝
  if (!TUT[T.step].song) { stopAudio(); return tutRun(); }
  stopAudio(); G = null; $('tutEnd').classList.add('on');
}
function tutQuit(go) { // 건너뛰기·끝: 입문 난이도로 곡 선택
  $('tutEnd').classList.remove('on'); store.set('tutAsked', true);
  if (G) stopAudio(); G = null; T = null; tutUI();
  if (go) { opt.diff = 'intro'; store.set('diff', 'intro'); }
  renderSelect(); show('select');
}
function tutUI() {
  $('tut').hidden = !T; if (!T) return;
  const s = TUT[T.step];
  $('tutTitle').textContent = s.title; $('tutMsg').textContent = T.doneAt ? '잘했어요! 다음 단계로 가요 👏' : s.msg + (KB && s.lanes ? ` · 키보드 ${s.lanes.map(l => LABELS[l]).join(' ')}` : ''); // [D6-10] PC는 누를 키 이름
  $('tutDots').innerHTML = s.song ? `<span class="tsong">성공 ${T.ok || 0}번</span>` : Array.from({ length: TUT_GOAL }, (_, i) => `<i class="${i < T.ok ? 'on' : ''}"></i>`).join('');
  $('tutSteps').textContent = `${T.step + 1} / ${TUT.length}`;
}
function drawTut(now, t) { // 쓰지 않는 칸은 어둡게 + 다음 공 칸에 손가락 + 「지금 톡!」 말풍선
  const s = TUT[T.step];
  if (s.lanes) { g.fillStyle = 'rgba(2,4,14,.62)'; for (let l = 0; l < KEYS.length; l++) if (!s.lanes.includes(l)) { quad(LANE_X[l], LANE_X[l] + LANE_W[l], 0, H); g.fill(); } }
  if (T.doneAt) { // 단계 성공
    const k = Math.min(1, (t - T.doneAt) / 250);
    g.globalAlpha = k; g.font = `900 ${Math.round(46 + 14 * (1 - k))}px "Malgun Gothic",sans-serif`; g.fillStyle = '#FFE27A'; g.strokeStyle = '#000'; g.lineWidth = 6;
    g.strokeText('잘했어요!', W / 2, 430); g.fillText('잘했어요!', W / 2, 430); g.globalAlpha = 1; return;
  }
  const n = G.P.notes.find(n => !n.result);
  if (!n || T.step >= 3 && T.ok >= 8) return; // 4단계는 처음 몇 번만 도와줌
  const dt = n.t - now, cx = PX(LANE_X[n.lane] + LANE_W[n.lane] / 2, JY), near = Math.abs(dt) < 220;
  if (dt > 2600) return;
  const bob = near ? 0 : Math.sin(t / 140) * 6;
  g.font = '48px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.globalAlpha = near ? 1 : 0.8;
  if (!KB) g.fillText('👆', cx, JY + 70 + bob + (near ? -10 : 0));
  else { // [D6-10] PC: 손가락 대신 눌러야 할 키 모양
    const kw = near ? 66 : 60, ky = JY + 85; // 건반 글자 위에 겹쳐서 「이 키」를 노랗게
    g.fillStyle = near ? '#FFD23F' : 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect(cx - kw / 2, ky - kw / 2, kw, kw, 12); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#1a1f3a'; g.font = '900 30px "Malgun Gothic",sans-serif'; g.fillText(LABELS[n.lane], cx, ky + 1);
  }
  g.globalAlpha = 1;
  if (dt < 700) { // 말풍선: 가까워질수록 커지고, 닿는 순간 노랗게
    const k = near ? 1 : Math.max(0, 1 - (dt - 220) / 480), bw = 132 * (0.8 + 0.2 * k), bh = 46, by = JY - 118;
    const bx = Math.max(PL + bw / 2, Math.min(PR - bw / 2, cx));
    g.globalAlpha = 0.5 + 0.5 * k; g.fillStyle = near ? '#FFD23F' : 'rgba(255,255,255,.92)';
    g.beginPath(); g.roundRect(bx - bw / 2, by - bh / 2, bw, bh, 23); g.fill();
    g.beginPath(); g.moveTo(cx - 10, by + bh / 2 - 1); g.lineTo(cx + 10, by + bh / 2 - 1); g.lineTo(cx, by + bh / 2 + 14); g.fill();
    g.fillStyle = '#1a1f3a'; g.font = '900 24px "Malgun Gothic",sans-serif'; g.fillText(near ? (!KB ? '지금 톡!' : `지금 ${LABELS[n.lane]}!`) : '준비…', bx, by + 1); g.globalAlpha = 1;
  }
  g.textBaseline = 'alphabetic';
}
$('toTut').onclick = () => { cancelConfirm(); startTutorial(); };
$('tutSkip').onclick = () => tutQuit(true);
$('tutGo').onclick = () => tutQuit(true);
$('tutAgain').onclick = () => startTutorial();
$('tutYes').onclick = () => startTutorial();
$('tutNo').onclick = () => { store.set('tutAsked', true); $('tutAsk').classList.remove('on'); };
function maybeTutAsk() { if (!store.get('tutAsked', false) && !G && !$('dlSetup').classList.contains('on') && $('select').classList.contains('on')) $('tutAsk').classList.add('on'); }

addEventListener('keydown', e => {
  if (dlKey(e)) return; // 음원 받기 창이 열려 있으면 그 창만
  if (!KB && (KEYS || keymap(opt.keys).codes).includes(e.code)) { KB = true; renderStrip(); } // [D6-11] 태블릿·폰에 키보드를 붙여 치면 키 글자를 보여 줌 (D6-18 곡 선택 건반 띠도)
  if ($('tutAsk').classList.contains('on')) { if (e.code === 'Enter') { e.preventDefault(); startTutorial(); } else if (e.code === 'Escape') $('tutNo').click(); return; } // [D6-10] 튜토리얼 권함 창: Enter 해 보기 · Esc 괜찮아요
  if ($('tutEnd').classList.contains('on')) { if (e.code === 'Enter') { e.preventDefault(); tutQuit(true); } else if (e.code === 'KeyR') startTutorial(); else if (e.code === 'Escape') tutQuit(false); return; }
  if (e.ctrlKey && e.shiftKey && e.code === 'KeyD') { e.preventDefault(); $('devBox').hidden = !$('devBox').hidden; fitSelect(); return; }
  const scr = document.querySelector('.screen.on').id;
  if (batch && e.code === 'Escape') { e.preventDefault(); if (G) { stopAudio(); setPause(false); G = null; } return batchEnd(); }
  if (scr === 'play' && G) {
    if (G.deadAt) { if (e.code === 'Enter' && !e.repeat && performance.now() - G.deadAt >= 1500) endGame(); return; } // 탈락 연출 중엔 입력 막음
    if (e.code === 'Escape') return playEsc();
    if (G.paused) {
      if (e.code === 'KeyQ') quitToSelect();
      if (e.code === 'KeyR') { stopAudio(); setPause(false); T ? tutRun() : startGame(); }
      return;
    }
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      setSpeed(opt.hs + (e.code === 'ArrowUp' ? 0.5 : -0.5)); e.preventDefault(); return;
    }
    if (/^Digit[1-8]$/.test(e.code)) return setSpeed(+e.code[5]);
    const l = KEYS.indexOf(e.code);
    if (G.dbg && l >= 0 && e.repeat) dbgPush({ code: e.code, lane: LABELS[l], at: Math.round(songNow()), lag: Math.round(evLag(e)), near: '', judg: '-', path: 'e.repeat 무시', life: Math.round(G.P.life) });
    if (l < 0 || e.repeat) return;
    lanePress(l, evLag(e), e.code);
  } else if (scr === 'select') {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'range';
    const nav = !typing && !e.ctrlKey && !e.altKey && !e.metaKey && navMap()[keymap(opt.keys).codes.indexOf(e.code)]; // [D6-18] 연주 건반 = 곡 선택 버튼
    if (e.code === 'Enter' || e.code === 'Space' || nav || /^(Arrow|Page|Home$|End$|F[1-4]$)/.test(e.code)) e.preventDefault(); // 브라우저 도움말·찾기·스크롤 막음 // 포커스된 버튼이 Enter로 한 번 더 눌리지 않게
    if (e.repeat) return; // 꾹 누름은 navPress가 직접 반복 (브라우저 반복 무시)
    if (nav) navPress(nav, e.code);
    else if (e.code === 'Enter' || e.code === 'Space') requestStart();
    else if (/^Arrow(Up|Down)$/.test(e.code)) navPress(e.code === 'ArrowUp' ? 'up' : 'dn', e.code);
    else if (/^Arrow(Left|Right)$/.test(e.code)) navPress(e.code === 'ArrowLeft' ? 'pL' : 'pR', e.code); // 선수 단위로 넘김
    else if (e.code === 'Escape') confirmAt ? cancelConfirm() : goTitle(false);
    else if (/^Digit[1-8]$/.test(e.code)) selSpeed(+e.code[5]);
    else if (e.code === 'Tab') { e.preventDefault(); if (!confirmAt) stepTab(e.shiftKey ? -1 : 1); }
    else if (SEL_KEYS[e.code] && !e.ctrlKey && !e.altKey && !confirmAt && document.activeElement?.type !== 'number') { e.preventDefault(); SEL_KEYS[e.code](); }
  }
  else if (scr === 'result' && e.code === 'Enter' && !e.repeat && performance.now() - resultAt > 800 && document.activeElement !== $('nick')) $('back').click();
  else if (scr === 'sync' && e.code === 'Space') { e.preventDefault(); syncTap(); }
  else if (scr === 'keyset' && !e.repeat) keysetKey(e);
  else if (scr === 'lrced') LE.key(e);
});

addEventListener('keyup', e => {
  navRelease(e.code); // [D6-18] 꾹 누름 끝
  if (e.code === 'Space' && document.querySelector('.screen.on').id === 'select') e.preventDefault(); // 포커스된 버튼이 Space로 눌리지 않게
  if (document.querySelector('.screen.on').id === 'keyset') { held.delete(e.code); return renderKsTest(); }
  if (!G || G.paused) return; // shortcut: 일시정지 중 뗀 키는 무시, 롱노트는 재개 후 그대로 이어짐
  const l = KEYS.indexOf(e.code);
  if (l < 0) return;
  laneRelease(l, evLag(e));
});

// lag = 입력이 실제로 일어난 뒤 처리되기까지 걸린 ms (e.timeStamp 기준). 메인 스레드가 밀려도 누른 순간으로 판정
// 확인용 연결부: 사람 경로 봇·디버그가 곡 시각·노트·키를 읽음 (게임 동작엔 영향 없음)
window.__br = { now: () => (G && !G.deadAt ? songNow() : null), notes: () => G?.P.notes, keys: () => KEYS, play: () => G?.P };
const evLag = e => Math.min(250, Math.max(0, performance.now() - e.timeStamp));
function lanePress(l, lag = 0, code = '') {
  G.pressed[l] = true; hitSound();
  const at = songNow() - lag, ev = G.P.press(l, at);
  if (G.dbg) dbgPress(code, l, at, lag, ev);
  handle(ev);
  return ev;
}
// 디버그: 누른 순간 그 레인에서 가장 가까운 노트와의 차이·판정·처리 경로를 기록
function dbgPress(code, l, at, lag, ev) {
  let near = null;
  for (const n of G.P.notes) if (n.lane === l && (near === null || Math.abs(at - n.t) < Math.abs(near))) near = at - n.t;
  const j = ev.find(e => e.judgment && !e.tick), e0 = ev[0];
  const path = e0?.empty ? '공타' : e0?.locked ? '난타 잠금' : j?.judgment === 'out' ? (j.delta < 0 ? '너무 이름(OUT 소모)' : '늦음(OUT)') : j ? '정상' : G.P.holding[l] ? '무시(홀드 중)' : '무시';
  dbgPush({ code, lane: LABELS[l], at: Math.round(at), lag: Math.round(lag), near: near === null ? '' : Math.round(near), judg: j?.judgment || '-', path, life: Math.round(G.P.life) });
}
function dbgPush(r) { G.dbg.push(r); G.dbgDirty = true; }
function laneRelease(l, lag = 0) { G.pressed[l] = false; handle(G.P.release(l, songNow() - lag)); }

// 터치 (스마트폰 가로 겸용): 레인을 손가락으로 누르면 누름, 떼면 뗌. 손가락마다 따로라 롱노트·동시치기 가능
const fingers = new Map();
cv.addEventListener('pointerdown', e => {
  if (G?.deadAt && !G.paused && performance.now() - G.deadAt >= 1500) return endGame();
  if (!G || G.paused || G.deadAt || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width;
  if (x < PL - 30 || x > PR + 30) return; // 레인 밖(라이프 캡슐 쪽)은 무시
  let l = 0; // 가장 가까운 레인 (분리대를 눌러도 옆 레인으로)
  LANE_X.forEach((lx, i) => { if (Math.abs(x - lx - LANE_W[i] / 2) < Math.abs(x - LANE_X[l] - LANE_W[l] / 2)) l = i; });
  e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
  fingers.set(e.pointerId, l); const ev = lanePress(l, evLag(e), 'touch');
  if (TDBG) { const j = ev.find(v => v.judgment && !v.tick); G.tdbg.push({ x, y: (e.clientY - r.top) * H / r.height, l, d: j ? Math.round(j.delta) : null, empty: !!ev[0]?.empty, judg: j?.judgment, at: performance.now() }); }
});
const fingerUp = e => { const l = fingers.get(e.pointerId); if (l == null) return; fingers.delete(e.pointerId); if (G && !G.paused && !G.deadAt) laneRelease(l, evLag(e)); };
cv.addEventListener('pointerup', fingerUp);
cv.addEventListener('pointercancel', fingerUp);

// ---------- 결과 ----------
let R = null;
const rankable = r => !r.failed && !r.practice;
const rankKey = r => `rank.${r.song}.${r.keys}k.${r.difficulty}`;
// [D6-13] 이름: 러너 닉네임 > 순위판(rank.js) 이름 > '나'. 결과가 뜨면 기록을 이 기기에 바로 저장 (하코: 팀 순위엔 올라갔는데 곡 선택 「내 기록」이 비어 있던 것)
const myNick = () => { let n = store.get('nick', ''); if (!n) try { n = JSON.parse(localStorage.getItem('dyrank.name') || '""') || ''; } catch {} return String(n || '').trim().slice(0, 12) || '나'; };
function autoSave() {
  const { title, auto, dbg, ...rec } = R;
  if (auto || dbg || batch) return;
  rec.nickname = myNick();
  const list = store.get(rankKey(rec), []); list.push(rec); store.set(rankKey(rec), list);
  R.savedAt = rec.playedAt; R.nickname = rec.nickname;
}

let resultAt = 0;
function endGame() {
  stopAudio();
  cv.style.filter = cv.style.transform = '';
  resultAt = performance.now();
  const P = G.P, score = P.score(), last = Math.max(...G.chart.notes.map(n => n.t + (n.len || 0)));
  R = { song: G.song.id, keys: G.chart.keys, difficulty: opt.diff, judge: opt.judge, score, grade: grade(score, !!G.deadAt),
    maxCombo: P.maxCombo, counts: { ...P.counts }, empty: P.empty, errMean: P.errN ? Math.round(P.errMean()) : null, errN: P.errN, outWhy: { ...P.outWhy }, playedAt: new Date().toISOString(), nickname: '',
    failed: !!G.deadAt, progress: G.deadAt ? G.progress : 100, practice: G.practice, mods: [...G.mods] };
  R.title = G.song.title; R.auto = G.auto; R.dbg = G.dbg; R.frames = G.frames; // 화면용, 저장 땐 뺀다
  window.__lastResult = { grade: R.grade, score: R.score, counts: R.counts, empty: R.empty, outWhy: R.outWhy, errMean: R.errMean, failed: R.failed, progress: R.progress, mods: R.mods }; // 확인용 (사람 경로 봇)
  G = null;
  $('rSong').textContent = `No.${opt.song.no} ${opt.song.player} · ${R.title} · ${R.keys}KEY ${dn(R.difficulty)} · 판정 ${R.judge}${R.mods.length ? ' · 효과 ' + R.mods.map(k => MOD_SHORT[k]).join('/') : ''}`;
  $('rFail').textContent = R.failed ? (RS ? 'GAME OVER · 탈락' : `탈락 · 곡 진행 ${R.progress}%`) : R.practice ? '연습 모드 (TOP10 제외)' : '';
  $('rProg').classList.toggle('on', R.failed);
  $('rProgBar').style.width = R.progress + '%';
  $('rProgV').textContent = `곡 진행 ${R.progress}%`;
  $('again').textContent = R.failed ? '다시 도전' : '다시 하기';
  $('rGrade').textContent = R.grade;
  $('rGrade').className = 'grade ' + gradeClass(R.grade) + (RS ? ' stamp' : '');
  const b = badge(R);
  $('rBadge').innerHTML = b ? badgeHTML(R) : '';
  $('rPerfect').classList.toggle('on', b === 'PERFECT');
  if (b === 'PERFECT') setTimeout(perfectShow, 50);
  $('rScore').textContent = R.score.toLocaleString();
  if (RS && !matchMedia('(prefers-reduced-motion: reduce)').matches) countUp($('rScore'), R.score, 900);
  $('rStats').innerHTML = statsHTML(R.counts, R.maxCombo, R.empty);
  if (RS === 'b') { const tot = Math.max(1, Object.values(R.counts).reduce((a, b) => a + b, 0)); for (const k of Object.keys(JNAME)) $('rStats').querySelector('.c-' + k)?.insertAdjacentHTML('beforeend', `<span class="bar"><i style="width:${(R.counts[k] / tot * 100).toFixed(1)}%"></i></span>`); }
  const em = R.errMean, w = R.outWhy;
  const errTxt = em == null ? '평균 오차 -' : `평균 오차 ${em > 0 ? '+' : ''}${em}ms (${em < 0 ? 'FAST 빨리 침' : em > 0 ? 'SLOW 늦게 침' : '딱 맞음'})`, outTxt = `OUT 원인: 이름 ${w.early} · 늦음 ${w.late} · 놓침 ${w.miss}`;
  if (RS) { $('rErr').innerHTML = ''; for (const t of [errTxt, outTxt, `공타 ${R.empty}`]) { const c = document.createElement('span'); c.className = 'chip'; c.textContent = t; $('rErr').append(c); } }
  else $('rErr').textContent = errTxt + ` · ${outTxt} · 공타 ${R.empty}`;
  $('applySync').hidden = !!R.auto || R.errN < 10 || Math.abs(em) < 5; // 10개 이상 맞혔고 5ms 넘게 치우쳤을 때만
  $('applySync').disabled = false;
  { const st = syncStep(em); $('applySync').textContent = `싱크 보정에 반영 (${st > 0 ? '+' : ''}${st}ms)`; $('applySync').hidden ||= !st || clampOff(opt.offset + st) === opt.offset; }
  autoSave();
  $('nick').value = R.savedAt ? R.nickname : store.get('nick', '');
  $('save').disabled = !!(R.auto || R.dbg); $('save').textContent = R.auto ? 'AUTO 판은 저장 안 함' : R.dbg ? '디버그 판은 저장 안 함' : R.savedAt ? '저장됨 · 이름 바꾸기' : '기록 저장';
  $('dbgCsv').hidden = !R.dbg;
  renderRank(R.savedAt);
  show('result');
  if (batch) { batch.rows.push({ ...R }); const b0 = batch; setTimeout(() => batch === b0 && batchNext(), 3000); }
  // [D16-01] 팀 순위 (../../games/rank.js) — 곡 × 키 수 × 난이도마다 따로. 공평하게: 판정 EASY(판정 넓힘) · 탈락 · 연습 · AUTO 판은 팀 순위 제외 (기기 순위만)
  if (window.DYRank && !R.auto && !R.dbg && rankable(R)) {
    const rm = rankMode(R); window.DYRank.setup({ game: 'runner', modes: { [rm]: R.title + ' · ' + R.keys + 'K ' + dn(R.difficulty) }, unit: '점' });
    window.DYRank.submit(R.judge === 'EASY' ? { score: R.score, mode: rm, team: false, why: '판정 EASY 판은 팀 순위에 안 올라가요 (설정에서 판정 NORMAL)' } : { score: R.score, mode: rm });
  }
}

function renderRank(savedAt) {
  const list = store.get(rankKey(R), []);
  const nick = $('nick').value.trim();
  const mine = list.filter(r => r.nickname === nick).sort((a, b) => b.score - a.score)[0];
  $('rBest').innerHTML = mine ? `내 최고 기록 (${nick}): <b>${mine.score.toLocaleString()}</b> ${gradeHTML(mine)}${badgeHTML(mine)}` : '내 최고 기록: 없음';
  const top = list.filter(rankable).sort((a, b) => b.score - a.score).slice(0, 10); // 탈락·연습 판은 TOP10 제외, 내 기록엔 남음
  $('rTop').innerHTML = `<tr><th>#</th><th>닉네임</th><th>점수</th><th>등급</th><th>콤보</th><th>판정</th></tr>`
    + top.map((r, i) => `<tr class="${r.playedAt === savedAt ? 'me' : ''}"><td>${i + 1}</td><td></td><td>${r.score.toLocaleString()}</td><td>${gradeHTML(r)}${badgeHTML(r)}</td><td>${r.maxCombo}</td><td>${r.judge}</td></tr>`).join('');
  [...$('rTop').rows].slice(1).forEach((tr, i) => (tr.cells[1].textContent = top[i].nickname)); // 닉네임은 textContent로
}

let fxRaf = 0;
function countUp(el, to, ms) { // 점수가 0부터 올라감 (끝 값은 그대로)
  const t0 = performance.now(), step = now => { const k = Math.min(1, (now - t0) / ms), v = Math.round(to * (1 - (1 - k) ** 3)); el.textContent = v.toLocaleString(); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function perfectShow() {
  if (RM.matches || !$('result').classList.contains('on')) return;
  const c = $('rfx'), x = c.getContext('2d'), w = (c.width = innerWidth), h = (c.height = innerHeight), t0 = performance.now();
  const parts = [], colors = ['#FFD23F', '#FF2E88', '#36E6FF', '#ffffff', '#7CFF9B'];
  let next = 0;
  c.classList.add('on');
  cancelAnimationFrame(fxRaf);
  (function f(now) {
    const t = now - t0;
    x.clearRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) { // 경기장 조명 두 줄기가 교차하며 흔들림
      const sx = w / 2 + side * w * 0.45, tx = w / 2 + Math.sin(t / 600 + (side > 0 ? 2 : 0)) * w * 0.35;
      const lg = x.createLinearGradient(sx, 0, tx, h);
      lg.addColorStop(0, 'rgba(255,240,190,.35)'); lg.addColorStop(1, 'rgba(255,240,190,0)');
      x.fillStyle = lg; x.beginPath(); x.moveTo(sx - 20, 0); x.lineTo(sx + 20, 0); x.lineTo(tx + w * 0.12, h); x.lineTo(tx - w * 0.12, h); x.fill();
    }
    if (t > next && t < 4200) { // 폭죽 한 발
      next = t + 280;
      const bx = w * (0.15 + Math.random() * 0.7), by = h * (0.12 + Math.random() * 0.4), col = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 4.5; parts.push({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col }); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.vx *= 0.985; p.life -= 0.012;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      x.globalAlpha = p.life; x.fillStyle = p.col; x.beginPath(); x.arc(p.x, p.y, 2.2, 0, 6.28); x.fill();
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    if (t < 6500 && $('result').classList.contains('on')) fxRaf = requestAnimationFrame(f);
    else { x.clearRect(0, 0, w, h); c.classList.remove('on'); }
  })(t0);
}

$('applySync').onclick = () => { // 평균 오차만큼 판정 시계를 옮김 (늦게 쳤으면 보정값을 줄임)
  opt.offset = clampOff(opt.offset + syncStep(R.errMean)); store.set('offset', opt.offset); // [D6-19] 절반만·한 번에 ±20ms까지 (판마다 흔들림·손이 따라가는 것 때문에 왔다 갔다 하지 않게)
  $('applySync').disabled = true; $('applySync').textContent = `반영됨 → 보정 ${opt.offset}ms`;
};
$('dbgCsv').onclick = () => { // 디버그 입력 로그 전체를 CSV로 (엑셀에서 한글 깨지지 않게 BOM)
  const head = '곡ms,키,레인,가까운노트차이ms,입력지연보정ms,판정,처리경로,라이프';
  const rows = R.dbg.map(r => [r.at, r.code, r.lane, r.near, r.lag, r.judg, r.path, r.life].join(','));
  if (R.frames?.length) rows.push('', '곡ms,프레임시간ms', ...R.frames.map(f => f.join(','))); // 아래쪽에 프레임마다 걸린 시간
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + [head, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `br-input-log-${R.song}-${R.keys}k-${R.difficulty}.csv`; document.body.append(a); a.click(); a.remove();
};
$('nick').oninput = () => renderRank();
function rankMode(r) { return String(r.song).replace(/[^A-Za-z0-9_\-]/g, '').slice(0, 24) + '-' + r.keys + 'k-' + r.difficulty; }   // [D16-01] 팀 순위 칸 이름
if (window.DYRank && TAB) { $('selRank').hidden = false; $('selRank').onclick = () => { const s = opt.song; if (!s) return; const r = { song: s.id, keys: opt.keys, difficulty: opt.diff }, m = rankMode(r); window.DYRank.setup({ game: 'runner', modes: { [m]: s.title + ' · ' + opt.keys + 'K ' + dn(opt.diff) }, unit: '점' }); window.DYRank.open({ mode: m }); }; } // [D6-11] 태블릿 곡 선택에서 이 곡 팀 순위
if (window.DYRank) { window.DYRank.setup({ game: 'runner', unit: '점' }); $('teamRank').onclick = () => { if (R) window.DYRank.setup({ game: 'runner', modes: { [rankMode(R)]: R.title + ' · ' + R.keys + 'K ' + dn(R.difficulty) }, unit: '점' }); window.DYRank.open(R ? { mode: rankMode(R) } : {}); }; } else $('teamRank').hidden = true;   // [D16-01]
$('nick').onkeydown = e => { if (e.code === 'Enter') $('save').click(); };
$('save').onclick = () => {
  const nick = $('nick').value.trim();
  if (!nick) return $('nick').focus();
  const { title, auto, dbg, savedAt, ...rec } = R;
  if (auto || dbg) return; // 오토·디버그 판은 저장 안 함
  rec.nickname = nick;
  const list = store.get(rankKey(rec), []);
  const i = savedAt ? list.findIndex(q => q.playedAt === savedAt) : -1; // [D6-13] 이미 자동 저장된 판은 이름만 바꿈 (두 번 저장 안 함)
  if (i >= 0) list[i].nickname = nick; else list.push(rec);
  store.set(rankKey(rec), list);
  store.set('nick', nick); R.savedAt = rec.playedAt; R.nickname = nick;
  $('save').disabled = true; $('save').textContent = '저장됨';
  renderRank(rec.playedAt);
};
$('back').onclick = () => { renderSelect(); show('select'); };
$('again').onclick = () => startGame();

// ---------- 싱크 보정 ----------
// [D6-19] 보정값은 ±150ms 안. 결과 화면 반영은 평균 오차의 절반만, 한 번에 ±20ms까지
const clampOff = v => Math.max(-150, Math.min(150, Math.round(v)));
const syncStep = em => (em == null ? 0 : Math.max(-20, Math.min(20, Math.round(-em / 2))));
const BEAT = 0.6; // 100 BPM
let sync = null;

$('syncStart').onclick = async () => {
  await audio().resume();
  const t0 = ctx.currentTime + 0.5;
  for (let i = 0; i < 24; i++) { // 딸깍 24번
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.frequency.value = i % 4 ? 880 : 1320;
    v.gain.setValueAtTime(0.5, t0 + i * BEAT); v.gain.exponentialRampToValueAtTime(0.001, t0 + i * BEAT + 0.08);
    o.connect(v).connect(ctx.destination); o.start(t0 + i * BEAT); o.stop(t0 + i * BEAT + 0.1);
  }
  sync = { t0, errs: [] };
  syncLog();
};

function syncTap() {
  if (!sync) return;
  const t = ctx.currentTime - sync.t0, i = Math.round(t / BEAT);
  $('syncDot').style.background = '#36E6FF';
  setTimeout(() => ($('syncDot').style.background = ''), 80);
  if (i < 4 || i > 23) return;
  sync.errs.push(Math.round((t - i * BEAT) * 1000 - outLat())); // 딸깍도 출력 지연만큼 늦게 들림 → 그만큼 빼서 사람 오차만
  syncLog();
}

const syncMean = () => sync && sync.errs.length ? Math.round(sync.errs.reduce((a, b) => a + b) / sync.errs.length) : null;
function syncLog() {
  const m = syncMean();
  $('syncLog').innerHTML = `자동 지연 ${outLat()}ms(자동 반영) · 현재 보정 ${opt.offset}ms<br>` + (sync ? `탭 ${sync.errs.length}번: ${sync.errs.join(', ')}` + (m !== null ? `<br>평균 ${m}ms 늦음 → 오프셋 ${-m}ms` : '') : '');
}
$('syncSave').onclick = () => {
  if (!sync || sync.errs.length < 8) return alert('8번 이상 눌러 주세요.');
  opt.offset = clampOff(-syncMean()); // 늦게 누르는 만큼 판정 시계를 당긴다 ([D6-19] ±150ms 안)
  store.set('offset', opt.offset);
  syncLog();
};
$('syncReset').onclick = () => { opt.offset = 0; store.set('offset', 0); syncLog(); }; // [D6-19] 보정 0으로 되돌리기
$('syncBack').onclick = () => { sync = null; renderSelect(); show('select'); };

// ---------- 타이틀 ----------
function tickerText() {
  const items = [];
  for (const s of songs) for (const k of MODE_KEYS) for (const d of DIFFS) {
    const top = store.get(`rank.${s.id}.${k}k.${d}`, []).filter(rankable).sort((a, b) => b.score - a.score)[0];
    if (top) items.push(`⚾ ${s.title} ${k}KEY ${dn(d)} 1위 ${top.nickname} ${top.score.toLocaleString()}`);
  }
  return items.length ? items.join('      ') : '⚾ 첫 기록의 주인공이 되어 보세요!  ⚾ 대연초 야구부 파이팅!';
}
function goTitle(full) {
  show('title');
  startTitle({ full, tickerText: tickerText(), unlock: () => (audio().resume(), ctx), done: () => { renderSelect(); show('select'); } });
}
loadSongs().then(() => { goTitle(!sessionStorage.getItem('br.intro')); sessionStorage.setItem('br.intro', '1'); });
