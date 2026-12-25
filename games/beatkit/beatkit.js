// [D41-01] 야구 리듬게임 공통 바탕 (games/beatkit/) — 다이아몬드 스텝(dstep) · 스윙 존 9(zone9) · 스텝 & 스윙(stepswing) 이 함께 씀
//   · 응원 리듬왕(basetalk-runner)의 것을 고치지 않고 그대로 불러 씀:
//       판정 · 점수 · 라이프 = game/engine.js (createPlay) · 음원 받기와 저장 = game/audiostore.js (같은 IndexedDB 라 리듬왕에서 받은 곡은 바로 됨)
//       선수 이름 채우기 = game/names.js (🔒 공개 파일엔 이름 없음) · 곡 = songs/index.json · 악보 = charts/<id>/4k-<난이도>.json
//   · 화면 틀 · 소리 · 창 · 순위는 pzkit(PZ) 위에. 게임마다 다른 건 노트 배치(build) · 그리기(draw) · 손가락 자리뿐
//   쓰는 법: BK.boot({ id, en, ko, desc, key, bg, approach, build(notes, info) → { notes, keys }, mount(G), draw(g, now, G), judgeAt(lane) → {x,y}, keys: { 키코드: lane }, how: [...] })
//   확인용 주소 꼬리: ?auto (자동 플레이, 기록 안 함) · ?song=<id> · ?diff=easy · ?demo=1 (음원 없이 조용히, 화면 캡처용)
(function () {
  'use strict';
  const BK = window.BK = {};
  const QS = PZ.QS;
  const RUN = PZ.DIR + '../../basetalk-runner/';
  const DIFFS = [['intro', '입문'], ['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']];
  const dname = d => (DIFFS.find(x => x[0] === d) || [, d])[1];
  const JNAME = { homerun: '홈런!', hit: '안타', bunt: '번트', out: '아웃' };
  const JCOL = { homerun: '#ffd23f', hit: '#38e8ff', bunt: '#3fe07a', out: '#ff3b6b' };
  const AUTO = QS.has('auto'), SILENT = !!PZ.demo;
  let C = null;            // 게임 설정
  let E = null, AS = null, NM = null;   // engine · audiostore · names 모듈
  let songs = [], LEVELS = {}, ready = null;
  let ac = null; const buffers = new Map();
  let G = null;            // 지금 판
  const opt = {};
  BK.QS = QS; BK.JNAME = JNAME; BK.JCOL = JCOL;

  // ---------- 불러오기 ----------
  function loadAll() {
    if (ready) return ready;
    ready = (async () => {
      [E, AS, NM] = await Promise.all([import(RUN + 'game/engine.js'), import(RUN + 'game/audiostore.js'), import(RUN + 'game/names.js')]);
      const ids = await (await fetch(RUN + 'songs/index.json', { cache: 'no-cache' })).json();
      songs = (await Promise.all(ids.map(id => fetch(RUN + `songs/${id}/meta.json`, { cache: 'no-cache' }).then(r => r.json()).catch(() => null)))).filter(Boolean).map(s => NM.withNames(s));
      songs.sort((a, b) => (a.grade || 9) - (b.grade || 9) || a.no - b.no || verOrd(a) - verOrd(b) || a.title.localeCompare(b.title, 'ko'));
      fetch(RUN + 'charts/levels.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(j => { LEVELS = j || {}; if (selOn()) renderList(); }).catch(() => {});
      await AS.initAudioStore(songs);
      AS.DL.onChange = id => { if (selOn()) id ? updCard(id) : renderList(); if (G && G.loading) loadMsg(); };
      return songs;
    })();
    ready.catch(() => { ready = null; });
    return ready;
  }
  const verOrd = s => /^숏/.test(s.version) ? 0 : /^롱/.test(s.version) ? 1 : 1 + (parseInt(String(s.version).replace(/\D/g, '')) || 50);
  function audio() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); return ac; }
  async function loadChart(song, diff) {
    if (diff === 'intro') { const c = await loadChart(song, 'easy'); return c && { ...c, notes: introNotes(c.notes, c.bpm), level: 1 }; }
    const r = await fetch(RUN + `charts/${song.id}/4k-${diff}.json`, { cache: 'no-cache' }).catch(() => null);
    if (!r || !r.ok) return null;
    const c = await r.json();
    return { notes: c.notes, bpm: c.bpm || song.bpm, level: c.level };
  }
  // 입문: 응원 리듬왕과 같은 규칙 (쉬움에서 동시치기 · 길게 빼고 사이를 넉넉히, 처음 40%는 가운데 두 칸)
  function introNotes(notes, bpm) {
    const beat = 60000 / (bpm || 120), gap = Math.max(520, beat * (bpm > 125 ? 2 : 1)), out = [];
    for (const n of [...notes].sort((a, b) => a.t - b.t)) if (!out.length || n.t - out[out.length - 1].t >= gap - 5) out.push({ t: n.t, lane: n.lane });
    const cut = out.length * 0.4;
    return out.map((n, i) => i < cut ? { t: n.t, lane: n.lane < 2 ? 1 : 2 } : n);
  }
  async function loadBuffer(song) {
    if (SILENT) { const a = audio(); return a.createBuffer(1, Math.ceil(a.sampleRate * (song.durationSec || 90)), a.sampleRate); }
    let b = buffers.get(song.id);
    if (!b) b = await audio().decodeAudioData(await AS.songData(song));
    buffers.delete(song.id); buffers.set(song.id, b);
    while (buffers.size > 2) buffers.delete(buffers.keys().next().value);
    return b;
  }
  // 같은 줄에서 너무 붙은 노트 정리 (줄을 합친 게임용): 앞 노트 끝 + gap 안이면 뺌, 같은 시각 중복 뺌
  BK.tidy = (notes, gap = 110) => {
    const last = {}, out = [];
    for (const n of [...notes].sort((a, b) => a.t - b.t || a.lane - b.lane)) {
      const p = last[n.lane];
      if (p && n.t < p.t + (p.len || 0) + gap) continue;
      out.push(n); last[n.lane] = n;
    }
    return out;
  };

  // ---------- 저장 ----------
  opt.diff = PZ.get('diff', 'easy'); opt.speed = PZ.get('speed', 1); opt.practice = PZ.get('practice', false); opt.tab = PZ.get('tab', 0);
  const offset = () => { const v = PZ.opt('bkOffset', null); if (v != null) return +v || 0; try { return +JSON.parse(localStorage.getItem('brm.offset') || localStorage.getItem('br.offset') || '0') || 0; } catch (e) { return 0; } };
  const bestKey = (s, d) => 'best.' + s.id + '.' + d;

  // ---------- 곡 고르기 ----------
  let selEl = null, curSong = null;
  const selOn = () => !!(selEl && selEl.isConnected);
  BK.openSelect = async () => {
    PZ.hideTitle(); PZ.close();
    if (!selEl) { selEl = document.createElement('div'); selEl.className = 'bk-sel'; }
    selEl.innerHTML = '<div class="pz-top"><button class="pz-ib" data-a="selBack" aria-label="처음 화면">‹</button><div class="tt"><small>' + PZ.esc(C.en) + '</small><b>곡 고르기</b></div><button class="pz-ib" data-a="rankSel" aria-label="이 곡 순위" style="font-size:18px">🏆</button></div><div class="bk-load">곡 목록을 불러오는 중…</div>';
    PZ.stage.insertBefore(selEl, PZ.stage.querySelector('.pz-fx'));
    try { await loadAll(); } catch (e) { selEl.querySelector('.bk-load').textContent = '곡 목록을 못 불러왔어요. 인터넷을 확인해 주세요.'; return; }
    curSong = songs.find(s => s.id === (QS.get('song') || PZ.get('song', ''))) || curSong || songs[0];
    const grades = [...new Set(songs.map(s => s.grade).filter(Boolean))];
    selEl.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="selBack" aria-label="처음 화면">‹</button><div class="tt"><small>${PZ.esc(C.en)}</small><b>곡 고르기</b></div><button class="pz-ib" data-a="rankSel" aria-label="이 곡 순위" style="font-size:18px">🏆</button></div>
      <div class="bk-tabs">${[[0, '전체'], ...grades.map(g => [g, g + '학년']), ['recent', '🕘 최근']].map(([k, n]) => `<button data-a="tab" data-k="${k}" class="${String(k) === String(opt.tab) ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="bk-list"></div>
      <div class="bk-bot">
        <div class="bk-diff">${DIFFS.map(([k, n]) => `<button data-a="diff" data-k="${k}" class="${k === opt.diff ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="bk-opts"><button data-a="practice">${opt.practice ? '🛟 연습 켜짐' : '🛟 연습 꺼짐'}</button><button data-a="speed">⏩ 빠르기 ${opt.speed}배</button><button data-a="sync">🎧 싱크 ${offset()}ms</button></div>
        <button class="pz-btn hot bk-go" data-a="go"><span>▶ 시작</span><small></small></button>
      </div>`;
    renderList(true);
  };
  function inTab(s) { if (opt.tab === 'recent') return PZ.get('recent', []).includes(s.id); return !opt.tab || String(s.grade) === String(opt.tab); }
  function lv(s) { const l = LEVELS[s.id] && LEVELS[s.id]['4']; return l ? l[opt.diff === 'intro' ? 'easy' : opt.diff] : null; }
  function cardHtml(s) {
    const b = PZ.get(bestKey(s, opt.diff), null), dl = AS && AS.DL, pr = dl && dl.prog.get(s.id), l = lv(s);
    const st = !dl || !dl.web || dl.saved.has(s.id) ? '<i class="ok">✓</i>' : pr && !pr.fail ? `<i class="dl">${Math.round(pr.got / Math.max(1, pr.total) * 100)}%</i>` : `<i class="dl">⬇ ${((s.sizeBytes || 0) / 1048576).toFixed(1)}MB</i>`;
    return `<button class="bk-card${s === curSong ? ' on' : ''}" data-a="pick" data-id="${PZ.esc(s.id)}"><span class="no">${PZ.esc(s.no)}</span><span class="tx"><b>${PZ.esc(s.title)}</b><small>${PZ.esc(s.player)} · ${PZ.esc(s.version || '')} · ${Math.round(s.bpm)} BPM</small></span><span class="rt">${l ? `<em>Lv.${opt.diff === 'intro' ? 1 : l}</em>` : ''}${b ? `<u class="g${b.grade}">${b.grade}</u>` : ''}${st}</span></button>`;
  }
  function renderList(scroll) {
    if (!selOn()) return;
    const L = selEl.querySelector('.bk-list'); if (!L) return;
    const list = opt.tab === 'recent' ? PZ.get('recent', []).map(id => songs.find(s => s.id === id)).filter(Boolean) : songs.filter(inTab);
    L.innerHTML = list.length ? list.map(cardHtml).join('') : '<div class="bk-load">아직 없어요</div>';
    const go = selEl.querySelector('.bk-go small'); if (go && curSong) go.textContent = curSong.title + ' · ' + dname(opt.diff);
    if (scroll) { const on = L.querySelector('.bk-card.on'); if (on) L.scrollTop = on.offsetTop - L.clientHeight / 2 + on.offsetHeight / 2; }
  }
  function updCard(id) { const el = selEl && selEl.querySelector(`.bk-card[data-id="${CSS.escape(id)}"]`), s = songs.find(x => x.id === id); if (el && s) el.outerHTML = cardHtml(s); }
  PZ.on('selBack', () => { if (selEl) selEl.remove(); showTitle(); });
  PZ.on('tab', b => { opt.tab = /^\d+$/.test(b.dataset.k) ? +b.dataset.k : b.dataset.k; PZ.set('tab', opt.tab); selEl.querySelectorAll('.bk-tabs button').forEach(x => x.classList.toggle('on', x === b)); renderList(true); });
  PZ.on('diff', b => { opt.diff = b.dataset.k; PZ.set('diff', opt.diff); selEl.querySelectorAll('.bk-diff button').forEach(x => x.classList.toggle('on', x === b)); renderList(); });
  PZ.on('pick', b => { const s = songs.find(x => x.id === b.dataset.id); if (!s) return; if (s === curSong) return start(); curSong = s; PZ.set('song', s.id); selEl.querySelectorAll('.bk-card.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); renderList(); if (AS.DL.web && !AS.DL.saved.has(s.id)) AS.download(s).catch(() => {}); });
  PZ.on('practice', b => { opt.practice = !opt.practice; PZ.set('practice', opt.practice); b.textContent = opt.practice ? '🛟 연습 켜짐' : '🛟 연습 꺼짐'; if (opt.practice) PZ.toast('연습: 실수해도 끝까지 · 순위엔 안 올라가요', 1800); });
  PZ.on('speed', b => { const v = [0.75, 1, 1.25, 1.5, 2]; opt.speed = v[(v.indexOf(opt.speed) + 1) % v.length]; PZ.set('speed', opt.speed); b.textContent = '⏩ 빠르기 ' + opt.speed + '배'; });
  PZ.on('sync', () => syncBox());
  PZ.on('go', () => start());
  PZ.on('rankSel', () => openRank(curSong, opt.diff));
  function syncBox() {
    const v = offset();
    PZ.modal(`<h2>🎧 싱크 맞추기</h2><p>박자보다 <b>늦게</b> 쳤다고 자주 나오면 <b>+</b>, <b>일찍</b>이면 <b>−</b> 로 옮겨요.<br>블루투스 이어폰은 보통 +100 안팎이에요.</p><div class="big" id="bkOff">${v > 0 ? '+' : ''}${v}ms</div>
      <div class="row"><button class="pz-btn ghost" data-a="off" data-d="-10">−10</button><button class="pz-btn ghost" data-a="off" data-d="10">+10</button><button class="pz-btn ghost" data-a="off" data-d="0">0</button></div><div class="row"><button class="pz-btn hot" data-a="close">다 됐어요</button></div>`);
  }
  PZ.on('off', b => { const d = +b.dataset.d, v = d ? Math.max(-300, Math.min(400, offset() + d)) : 0; PZ.setOpt('bkOffset', v); PZ.$('#bkOff').textContent = (v > 0 ? '+' : '') + v + 'ms'; const s = selEl && selEl.querySelector('[data-a=sync]'); if (s) s.textContent = '🎧 싱크 ' + v + 'ms'; });

  // ---------- 판 ----------
  const hud = {};
  function mountPlay() {
    const el = document.createElement('div'); el.className = 'bk-play ' + (C.cls || '');
    el.innerHTML = `<canvas class="bk-cv"></canvas><div class="bk-game"></div>
      <div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">Ⅱ</button><div class="tt"><small class="bk-who"></small><b class="bk-title"></b></div><div class="pz-chip"><small>점수</small><b class="bk-score">0</b></div></div>
      <div class="bk-meter"><i class="bk-prog"></i><i class="bk-life"></i></div>
      <div class="bk-combo"><b></b><small>COMBO</small></div><div class="bk-j"></div><div class="bk-auto">AUTO</div>`;
    PZ.stage.insertBefore(el, PZ.stage.querySelector('.pz-fx'));
    hud.el = el; hud.cv = el.querySelector('.bk-cv'); hud.g = hud.cv.getContext('2d'); hud.game = el.querySelector('.bk-game');
    ['who', 'title', 'score', 'prog', 'life', 'combo', 'j', 'auto'].forEach(k => { hud[k] = el.querySelector('.bk-' + k); });
    fitCv(); addEventListener('resize', fitCv);
  }
  function fitCv() { if (!hud.cv) return; const d = Math.min(3, (devicePixelRatio || 1) * (PZ.scale || 1)); hud.dpr = d; hud.cv.width = 360 * d; hud.cv.height = 640 * d; }

  function loadMsg() {
    if (!G || !G.loading) return;
    const p = AS && AS.DL.prog.get(G.song.id);
    const t = p ? (p.fail ? '음원을 못 받았어요. 인터넷을 확인해 주세요.' : `음원 받는 중… ${Math.round(p.got / Math.max(1, p.total) * 100)}% (한 번 받으면 다음부턴 바로)`) : '불러오는 중…';
    const m = PZ.$('.bk-loading p'); if (m) m.textContent = t;
  }
  async function start() {
    const song = curSong; if (!song || (G && G.loading)) return;
    PZ.set('recent', [song.id, ...PZ.get('recent', []).filter(x => x !== song.id)].slice(0, 30));
    G = { loading: true, song };
    PZ.modal(`<div class="bk-loading"><div class="sp"></div><h2>${PZ.esc(song.title)}</h2><p>불러오는 중…</p></div><div class="row"><button class="pz-btn ghost" data-a="cancelLoad">그만</button></div>`);
    loadMsg();
    try {
      audio().resume();
      const [chart, buf] = await Promise.all([loadChart(song, opt.diff), loadBuffer(song)]);
      if (!G || G.song !== song || !G.loading) return;
      if (!chart) throw new Error('이 곡 악보가 아직 없어요');
      play(song, chart, buf);
    } catch (e) {
      G = null; const m = e && /[가-힣]/.test(e.message || '') ? e.message : '음원을 못 받았어요. 인터넷 연결을 확인하고 다시 해 주세요.';
      PZ.modal(`<h2>앗!</h2><p>${PZ.esc(m)}</p><div class="row"><button class="pz-btn hot" data-a="close">확인</button></div>`);
    }
  }
  PZ.on('cancelLoad', () => { G = null; PZ.close(); });

  function play(song, chart, buf) {
    const built = C.build(chart.notes.map(n => ({ ...n })), { bpm: chart.bpm, diff: opt.diff, song });
    const notes = built.notes, keys = built.keys;
    if (!hud.el) mountPlay();
    if (selEl) selEl.remove();
    PZ.close(); hud.el.style.display = '';
    const a = audio(), lat = Math.round(((a.outputLatency || a.baseLatency || 0) * 1000));
    const src = a.createBufferSource(), vol = a.createGain(); src.buffer = buf; src.connect(vol).connect(a.destination);
    const startAt = a.currentTime + 1.8; src.start(startAt);
    const P = E.createPlay(notes, 'NORMAL', chart.bpm, keys, { noFail: opt.practice || AUTO });
    const endT = Math.max(...notes.map(n => n.t + (n.len || 0))) + 1800;
    G = { song, chart, P, notes, keys, src, vol, startAt, endT, lat, off: offset(), speed: opt.speed, bpm: chart.bpm, diff: opt.diff, practice: opt.practice, auto: AUTO, autoI: 0, held: {}, flash: {}, hits: [], paused: false, done: false, lastJ: null, jAt: -1e9 };
    hud.who.textContent = 'No.' + song.no + ' ' + song.player + ' · ' + dname(opt.diff) + (opt.practice ? ' · 연습' : '');
    hud.title.textContent = song.title;
    hud.auto.style.display = AUTO ? '' : 'none';
    hud.j.className = 'bk-j'; hud.combo.classList.remove('on');
    C.mount(G, hud.game);
    PZ.awake(true);
    G.raf = requestAnimationFrame(frame);
  }
  const songNow = () => (ac.currentTime - G.startAt) * 1000 - G.lat + G.off;
  BK.now = () => G ? songNow() : 0;
  BK.G = () => G;

  // 입력: 게임이 손가락 · 키를 레인으로 바꿔서 부름
  BK.press = (lane, src) => {
    if (!G || !G.P || G.paused || G.done || G.auto) return;
    if (G.held[lane]) return;
    G.held[lane] = src || 1; G.flash[lane] = songNow();
    handle(G.P.press(lane, songNow()));
    C.onPress && C.onPress(lane, G);
    if (PZ.opt('hitSnd', true)) PZ.tone(C.hitHz ? C.hitHz(lane) : 330, .05, 'sine', .05, -150);
  };
  BK.release = lane => {
    if (!G || !G.P || !G.held[lane]) return;
    G.held[lane] = 0;
    if (G.paused || G.done) return;
    handle(G.P.release(lane, songNow()));
  };
  BK.releaseAll = () => { if (G && G.P) for (const k in G.held) if (G.held[k]) BK.release(+k); };
  addEventListener('keydown', e => {
    if (!G || !G.P || G.done || e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { G.paused && !G.counting ? resume() : pause(); return; }
    const l = C.keys[e.code]; if (l == null) return;
    e.preventDefault(); BK.press(l, 'k' + e.code);
  });
  addEventListener('keyup', e => { if (!G || !G.P) return; const l = C.keys[e.code]; if (l != null && G.held[l] === 'k' + e.code) BK.release(l); });
  // 손가락: 요소마다 pointer → lane (pointerId 기억해서 뗄 때 같은 레인)
  BK.bindPad = (el, lane) => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} BK.press(typeof lane === 'function' ? lane(e) : lane, 'p' + e.pointerId); });
    const up = e => { if (!G || !G.P) return; for (const k in G.held) if (G.held[k] === 'p' + e.pointerId) BK.release(+k); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  };

  function handle(ev) {
    for (const e of ev) {
      if (e.dead) { G.failed = true; continue; }
      if (e.empty) { C.onEmpty && C.onEmpty(e, G); continue; }
      if (e.judgment && !e.tick && !e.ticks) {
        G.lastJ = e; G.jAt = songNow();
        const p = C.judgeAt(e.lane, G);
        hud.j.textContent = JNAME[e.judgment] + (e.judgment === 'out' || e.delta == null ? '' : Math.abs(e.delta) > 22 ? (e.delta < 0 ? ' ·빨리' : ' ·늦게') : '');
        hud.j.style.left = p.x + 'px'; hud.j.style.top = p.y + 'px'; hud.j.style.color = JCOL[e.judgment];
        hud.j.className = 'bk-j'; void hud.j.offsetWidth; hud.j.className = 'bk-j on j-' + e.judgment;
        if (e.judgment !== 'out') G.hits.push({ lane: e.lane, j: e.judgment, at: songNow() });
        if (e.judgment === 'homerun' && !PZ.QS.has('nofx')) PZ.fx.sparks(p.x, p.y + 30, 10);
        C.onJudge && C.onJudge(e, G);
      }
    }
  }

  function frame() {
    if (!G || G.done) return;
    G.raf = requestAnimationFrame(frame);
    if (G.paused) return;
    const now = songNow();
    if (G.auto) { const r = E.autoStep(G.P, G.autoI, now); G.autoI = r.i; handle(r.ev); r.pressed.forEach(n => { G.flash[n.lane] = n.t; C.onPress && C.onPress(n.lane, G); }); }
    handle(G.P.tick(now));
    paint(now);
    const P = G.P;
    hud.score.textContent = PZ.fmt(P.score());
    hud.prog.style.width = Math.max(0, Math.min(100, now / G.endT * 100)) + '%';
    hud.life.style.width = P.life + '%'; hud.life.classList.toggle('low', P.life < 30);
    if (P.combo >= 5) { hud.combo.querySelector('b').textContent = P.combo; hud.combo.classList.add('on'); } else hud.combo.classList.remove('on');
    hud.combo.classList.toggle('fever', P.combo >= E.FEVER_COMBO);
    if (G.failed || now > G.endT || (P.finished() && now > G.endT - 1200)) end();
  }

  // [D53] 3D 화면이 켜져 있으면 그림은 view3d.js 가 맡고, 여기 그림은 안 보이는 종이에 (버튼 불 켜기 · 박자 세기 같은 일은 그대로 돌아감)
  let ghost = null;
  function paint(now) {
    let g = hud.g; const on = !!(window.D3 && D3.on);
    if (on) g = ghost || (ghost = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'));
    else { g.setTransform(hud.dpr, 0, 0, hud.dpr, 0, 0); g.clearRect(0, 0, 360, 640); }
    C.draw(g, now, G);
  }
  addEventListener('d3on', () => { if (hud.cv) hud.g.clearRect(0, 0, hud.cv.width, hud.cv.height); });
  addEventListener('d3off', () => { if (G && G.P && !G.done) paint(songNow()); });

  // ---------- 멈춤 ----------
  // [D49] 3 · 2 · 1 세는 중에도 멈출 수 있게 (전엔 세는 중 멈춤 · 다른 앱으로 가기가 무시돼, 숨은 채로 노래가 다시 나왔음)
  function pause() {
    if (!G || !G.P || G.done || (G.paused && !G.counting)) return;
    G.cnt = (G.cnt || 0) + 1; if (G.counting) { G.counting = false; hud.j.className = 'bk-j'; }
    G.paused = true; BK.releaseAll(); ac.suspend();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${PZ.esc(G.song.title)} · ${dname(G.diff)}</p><div class="row"><button class="pz-btn hot" data-a="resume">▶ 계속</button></div><div class="row"><button class="pz-btn ghost" data-a="retry">처음부터</button><button class="pz-btn ghost" data-a="quit">곡 고르기</button></div>`);
  }
  function resume() {
    if (!G || !G.paused || G.counting) return;
    PZ.close(); G.counting = true; const tok = G.cnt = (G.cnt || 0) + 1, g0 = G;
    let n = 3; hud.j.className = 'bk-j cnt on'; hud.j.style.left = '180px'; hud.j.style.top = '300px'; hud.j.style.color = '#fff';
    const step = () => { if (G !== g0 || !G.paused || G.cnt !== tok) return; if (n === 0) { hud.j.className = 'bk-j'; G.paused = false; G.counting = false; ac.resume(); return; } hud.j.textContent = n--; PZ.sfx.tick(); setTimeout(step, 600); };
    step();
  }
  PZ.on('pause', () => pause());
  PZ.on('resume', () => resume());
  PZ.on('retry', () => { stop(); start(); });
  PZ.on('quit', () => { stop(); BK.openSelect(); });
  PZ.on('again', () => { stop(); start(); });
  PZ.on('toSel', () => { stop(); BK.openSelect(); });
  PZ.on('rankRes', () => G && openRank(G.song, G.diff));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  function stop() {
    if (!G) return;
    try { G.src.stop(); } catch (e) {}
    if (G.raf) cancelAnimationFrame(G.raf);
    G.done = true; PZ.awake(false);
    if (ac && ac.state === 'suspended') ac.resume();
    if (hud.el) hud.el.style.display = 'none';
    C.unmount && C.unmount(G);
    G = null; PZ.close();
  }

  // ---------- 결과 ----------
  const rankMode = (s, d) => String(s.id).replace(/[^A-Za-z0-9_\-]/g, '').slice(0, 24) + '-' + d;
  function rankSetup(s, d) { if (!window.DYRank) return null; const m = rankMode(s, d); DYRank.setup({ game: C.id, modes: { [m]: s.title + ' · ' + dname(d) }, unit: '점' }); return m; }
  function openRank(s, d) { if (!window.DYRank || !s) return PZ.toast('순위는 게임 사이트에서 볼 수 있어요', 1500); DYRank.open({ mode: rankSetup(s, d) }); }
  function end() {
    if (!G || G.done) return;
    G.done = true; cancelAnimationFrame(G.raf); PZ.awake(false);
    const fade = G.failed ? .4 : .01;
    try { G.vol.gain.setTargetAtTime(0, ac.currentTime, fade); G.src.stop(ac.currentTime + 1.5); } catch (e) {}
    const P = G.P, score = P.score(), failed = !!G.failed, gr = E.grade(score, failed), bd = E.badge({ counts: P.counts, failed });
    const bk = bestKey(G.song, G.diff), old = PZ.get(bk, null), rankable = !failed && !G.practice && !G.auto && !PZ.demo;
    const best = rankable && (!old || score > old.score);
    if (best) PZ.set(bk, { score, grade: gr });
    C.onEnd && C.onEnd(G, { score, grade: gr, failed });
    const c = P.counts, ex = C.extra ? C.extra(G) : '';
    const hero = failed ? PZ.DIR + '../crossing/assets/bk-sad.webp' : /^(SSS|SS|S)$/.test(gr) ? PZ.DIR + '../crossing/assets/bk-win.webp' : PZ.DIR + '../crossing/assets/bk-cheer.webp';
    if (!failed) { PZ.sfx.win(); if (/^(SSS|SS|S|A)$/.test(gr)) { PZ.fx.confetti(); PZ.cheer(.4); } } else PZ.sfx.lose();
    PZ.modal(`<div class="hero" style="background-image:url(${hero})"></div>
      <h2>${failed ? '아웃! 탈락' : bd ? bd : '경기 끝!'}</h2>
      <p class="bk-rs">${PZ.esc(G.song.title)} · ${dname(G.diff)}${G.practice ? ' · 연습' : ''}${G.auto ? ' · AUTO' : ''}</p>
      <div class="bk-grade g${gr}">${gr}</div><div class="big">${PZ.fmt(score)}</div>
      ${best ? '<p class="bk-new">🎉 이 곡 내 최고 기록!</p>' : old ? `<p class="bk-old">내 최고 ${PZ.fmt(old.score)} (${old.grade})</p>` : ''}
      <div class="bk-cnt"><span><b style="color:${JCOL.homerun}">${c.homerun}</b>홈런</span><span><b style="color:${JCOL.hit}">${c.hit}</b>안타</span><span><b style="color:${JCOL.bunt}">${c.bunt}</b>번트</span><span><b style="color:${JCOL.out}">${c.out}</b>아웃</span><span><b>${P.maxCombo}</b>최대 콤보</span></div>
      ${ex}${P.errN > 20 && Math.abs(P.errMean()) > 25 ? `<p class="bk-tip">평균 ${Math.abs(Math.round(P.errMean()))}ms ${P.errMean() > 0 ? '늦게' : '일찍'} 쳤어요 · 곡 고르기 「🎧 싱크」에서 맞출 수 있어요</p>` : ''}
      <div class="row"><button class="pz-btn hot" data-a="again">↻ 다시</button><button class="pz-btn cy" data-a="toSel">♪ 곡 고르기</button></div>
      <div class="row"><button class="pz-btn ghost" data-a="rankRes">🏆 이 곡 팀 순위</button></div>`, 'bk-res');
    if (window.DYRank && rankable && score > 0) { rankSetup(G.song, G.diff); setTimeout(() => DYRank.submit({ score, mode: rankMode(G.song, G.diff) }), 1200); }
  }

  // ---------- 처음 화면 ----------
  function showTitle() {
    let best = 0, n = 0;
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf(C.id + '.best.') === 0) { n++; best = Math.max(best, (JSON.parse(localStorage.getItem(k)) || {}).score || 0); } } } catch (e) {}
    PZ.title({ key: C.key, en: C.en, ko: C.ko, desc: C.desc, best: n ? `깬 곡 <b>${n}</b>곡 · 최고 <b>${PZ.fmt(best)}</b>점` : '응원곡 <b>381곡</b> · 응원 리듬왕에서 받은 곡은 바로 돼요', onSolo: () => BK.openSelect(), onVs: () => {}, onHow: () => PZ.how(C.how) });
    const t = PZ.$('.pz-title'), vs = t && t.querySelector('[data-a=vs]');
    const main = t && t.querySelector('[data-a=solo]'); if (main) main.textContent = '▶ 곡 고르고 시작';
    if (vs) { vs.textContent = '🎧 싱크 맞추기'; vs.dataset.a = 'sync'; }
    PZ.on('rank', () => openRank(curSong || songs[0], opt.diff));
  }

  BK.boot = cfg => {
    C = cfg;
    PZ.boot({ id: cfg.id, bg: { night: cfg.bg }, unit: '점', autoPause: false, onBack: () => { if (G && G.loading) { G = null; PZ.close(); return true; } if (G && !G.done) { G.paused && !G.counting ? resume() : pause(); return true; } if (PZ.isOpen()) { PZ.close(); return true; } if (selOn()) { selEl.remove(); showTitle(); return true; } return false; } });
    loadAll().catch(() => {});
    if (QS.has('song') || AUTO) { opt.diff = QS.get('diff') || opt.diff; BK.openSelect().then(() => { if (QS.has('play') || AUTO) start(); }); }
    else showTitle();
  };
})();
