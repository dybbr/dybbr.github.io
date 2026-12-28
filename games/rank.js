// [D16-01] 게임 순위 공통 모듈 — 모든 게임이 함께 씀 (games/rank.js)
//   · 팀 순위: 게임이 끝나면 한 번만 서버(구글 시트 「게임기록」 · 「게임순위」 탭)에 보냄 → 답에 그 게임 순위가 같이 옴
//   · 내 기기 순위: 이 기기에만 저장 (로그인 안 해도 됨)
//   · 이름: 로그인한 선수 이름을 기본으로 채우고 바꿀 수 있음 (학부모 · 선수 구분이 안 되므로) — 바꾼 이름은 이 기기에 기억
//   · 순위 조회는 5분 동안 기기에 보관 (서버 호출 줄이기)
//   · 슈퍼관리자(대표님 · 개발자): 순위판 아래 「관리」 — 팀 순위 켜기 · 끄기, 이름 가림, 전체 순위 방식, 시즌 새로 시작, 이름 숨기기
//   쓰는 법 (각 게임):
//     <script src="../rank.js"></script>
//     DYRank.setup({ game: 'brick', modes: { a: '클래식' }, unit: '점' });
//     DYRank.submit({ score: 12345, mode: 'a' });   // 게임 끝날 때 한 번
//     DYRank.open();                                // 🏆 순위 버튼
//   베이스톡으로 옮길 때: API · KEY · GAMES · 저장 이름 앞머리(P)만 바꾸면 됨
(function () {
  'use strict';
  const API = {
    live: 'https://script.google.com/macros/s/AKfycbwAdnLPVvTMIUGt538hM18pS_upBZt8FhKRTESjWXNonKFHOH5e59Vxi0hjDqYend-IHg/exec',
    test: 'https://script.google.com/macros/s/AKfycbyice6XDf2YcMnEnJ8_DH5NMqWPI9g3yvhLQJjwnErIJSj1gIHSSS1TIZPPlvZw3cQVug/exec'
  };
  const KEY = 'dybbr2026hacohadrone';
  const P = 'dyrank.';                       // 기기 저장 이름 앞머리
  const GAMES = {
    runner: { ko: '응원 리듬왕', icon: '🎵' }, homerun: { ko: '홈런 한 방', icon: '💥' }, crossing: { ko: '부캉이 홈인!', icon: '🦈' },
    bubble: { ko: '야구공 팡팡팡', icon: '🫧' }, dash: { ko: '베이스 대시', icon: '🏃' }, blocks: { ko: '더블 플레이', icon: '🧩' },
    brick: { ko: '벽돌 홈런', icon: '🧱' }, steal: { ko: '연타! 도루왕', icon: '💨' }, catch: { ko: '나이스 캐치!', icon: '🧤' },
    quiz: { ko: '계산하는 타자', icon: '🧮' },   // [D25-02]
    sign: { ko: '사인 기억왕', icon: '🤙' },   // [D24-05]
    pento: { ko: '싹쓸이 펜토미노', icon: '🟨' },   // [D31-01]
    numbase: { ko: '숫자야구 추리왕', icon: '🔢' }, basepath: { ko: '주루 한붓그리기', icon: '✏️' }, sumball: { ko: '전광판 합 만들기', icon: '➕' },   // [D35-02]
    hr3d: { ko: '홈런 더비 3D', icon: '🏟️' },   // [D35-01] 12-10
    count: { ko: '볼카운트 지킴이', icon: '🚦' }, defense: { ko: '수비 판단왕', icon: '🧤' }, pixel: { ko: '픽셀 그림 퍼즐', icon: '🖼️' }, basket: { ko: '공 바구니 정리', icon: '🧺' },   // [D39] 12-14 시안 2탄 4종
    dstep: { ko: '다이아몬드 스텝', icon: '💎' }, zone9: { ko: '스윙 존 9', icon: '🎯' }, stepswing: { ko: '스텝 & 스윙', icon: '👟' },   // [D41] 12-14 리듬게임 3종 (모드 = 곡-난이도)
    glove: { ko: '글러브 서바이벌', icon: '🛡️' }, teamdef: { ko: '내 자리 지키기', icon: '🤝' },   // [D42] 12-14 로그라이크 · 팀 협동
    relay: { ko: '릴레이 송구', icon: '🤾' },   // [D58-02] 12-28 팀 협동 2탄
    owner: { ko: '꼬마 구단주', icon: '🧢' }, readpitch: { ko: '노림수 대결', icon: '🃏' },   // [D43] 12-14 시안 4탄 (readpitch 모드 a 3이닝 · b 9이닝)
    roll: { ko: '데굴데굴 미트', icon: '🧤' }, doodle: { ko: '그림 사인 맞히기', icon: '✏️' },   // [D44] 12-14 시안 5탄 (roll = 3단계 기록 도전 점수)
    spot: { ko: '틀린 그림 찾기', icon: '🔍' },   // [D45] 12-14 (3장 기록 도전 점수)
    dungeon: { ko: '주루 던전', icon: '🗝️' }   // [D58] 12-28 (오늘의 시즌 점수)
  };
  const CALC = { pts: '등수 점수 합 (1위 10점 … 10위 1점)', medal: '메달 수 (금 → 은 → 동)', pct: '1등 대비 점수 (게임마다 100점 만점)' };
  // 공평하게: 시안 · 시험용 주소 꼬리(?seed= ?v= ?dz= …)로 연 판은 팀 순위에 안 올림 (기기 순위만)
  const TEST_QS = /[?&](seed|shot|demo|skill|dev|dz|nx|play|inn|preview|bot|auto|dbg|debug|v|ctrl|ctl|diff|d|score|rankfake)(=|&|$)/;
  const SEND_WAIT = 5000;                    // 결과가 뜨고 이름을 바꿀 틈 (이 뒤에 자동으로 올림)
  const CACHE_MS = 5 * 60 * 1000;

  // ---------- 기기 저장 ----------
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {} }
  };
  const raw = k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => Number(n || 0).toLocaleString('ko-KR');
  const cleanName = v => String(v || '').replace(/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);

  // 로그인 정보 (대연초 앱과 같은 저장소)
  function token() { const exp = parseInt(raw('daeyeon_auth_expire'), 10); return exp && Date.now() < exp ? raw('daeyeon_token') : ''; }
  function loginKids() {
    try { const u = JSON.parse(raw('daeyeon_active_user') || 'null'); if (!u) return []; const c = Array.isArray(u.children) && u.children.length ? u.children : [{ name: u.name }]; return c.map(x => cleanName(x.name)).filter(Boolean); } catch (e) { return []; }
  }
  function isSuper() { const r = raw('daeyeon_admin_role'); return !!token() && (r === 'super' || r === 'dev'); }
  // 이름: 내가 바꾼 이름 > 로그인한 선수 이름 > 비어 있음
  function myName() { return LS.get('name', '') || loginKids()[0] || ''; }
  function setName(n) { n = cleanName(n); LS.set('name', n); return n; }

  // ---------- 서버 ----------
  const apiUrl = () => { let t = ''; try { t = new URLSearchParams(location.search).get('rankapi') || localStorage.getItem(P + 'api') || ''; } catch (e) {} return t === 'test' || t === '"test"' ? API.test : API.live; };
  async function call(params) {
    if (DY.mock) return DY.mock(params);
    const tk = token(); if (!tk) return { result: 'error', auth: true };
    const qs = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&');
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = setTimeout(() => ctl && ctl.abort(), 15000);
    try {
      const r = await fetch(apiUrl() + '?key=' + encodeURIComponent(KEY) + '&token=' + encodeURIComponent(tk) + '&' + qs + '&_t=' + Date.now(), { signal: ctl ? ctl.signal : undefined, keepalive: true });
      return await r.json();
    } catch (e) { return { result: 'error', net: true }; } finally { clearTimeout(tm); }
  }
  function cacheGet(k) { const c = LS.get('c.' + k, null); return c && Date.now() - c.t < CACHE_MS ? c.d : null; }
  function cachePut(k, d) { LS.set('c.' + k, { t: Date.now(), d }); }
  async function board(g, m, fresh) {
    const k = g + '|' + (m || ''), me = myName();
    let d = !fresh && cacheGet(k);
    if (d && d.me === me) return d;
    d = await call(g === 'all' ? { action: 'gameRank', g: 'all', me } : { action: 'gameRank', g, m, me });
    if (d && d.result === 'success') { d.me = me; cachePut(k, d); if (d.cfg) LS.set('cfg', d.cfg); }
    return d;
  }

  // ---------- 상태 ----------
  const THEME = 'A';   // 하코가 고른 시안 (A 띠 · B 오락실 · C 시상대)
  const S = { game: '', modes: {}, unit: '점', theme: THEME, last: null, pend: null, timer: 0, el: null, tab: 'team', mode: '', team: null, spot: '', btns: [], watch: 0, gone: 0 };
  const keyOf = (g, m) => g + '|' + (m || 'main');
  const local = (g, m) => LS.get('l.' + keyOf(g, m), []);
  function addLocal(g, m, n, s) {
    const a = local(g, m), me = { n, s, d: new Date().toISOString().slice(0, 10) };
    a.push(me); a.sort((x, y) => y.s - x.s);
    const top = a.slice(0, 10); LS.set('l.' + keyOf(g, m), top);
    const at = top.indexOf(me); return { rank: at >= 0 ? at + 1 : 0, of: a.length, best: top[0] ? top[0].s : s };
  }
  const modeName = m => S.modes[m] || (m === 'main' ? '' : m);

  // ---------- 기록 보내기 (끝나고 SEND_WAIT 뒤 · 창을 닫거나 다음 판을 시작하면 바로) ----------
  async function flush() {
    const p = S.pend; if (!p) return; S.pend = null; clearTimeout(S.timer);
    const q = LS.get('q', []);
    p.n = myName();
    if (!p.n) { render(); return; }
    S.team = { busy: 1 }; render();
    const r = await call({ action: 'gameScore', g: p.g, m: p.m, n: p.n, s: p.s, cid: raw('daeyeon_device_cid').slice(0, 20), q: JSON.stringify(q.slice(0, 5)) });
    if (r && r.result === 'success') {
      LS.set('q', q.slice(5)); if (r.cfg) LS.set('cfg', r.cfg);
      S.team = r.off ? { off: 1 } : r;
      if (!r.off) cachePut(p.g + '|' + p.m, Object.assign({ result: 'success', me: p.n, modes: [] }, r));
      try { localStorage.removeItem(P + 'c.all|'); } catch (e) {}
    } else {
      // 서버가 아직 순위 기능 전 버전이거나, 새 게임이 서버에 아직 안 올라감(「게임 이름이 없어요」) → 기록을 모아 두었다가 다음에 같이 보냄 [D35-01]
      const soon = r && (!r.result || r.newGame);
      if (r && (r.net || soon)) { q.push([p.g, p.m, p.n, p.s, p.t]); LS.set('q', q.slice(-20)); }
      S.team = r && r.auth ? { auth: 1 } : soon ? { soon: 1 } : { err: 1 };
    }
    render();
  }

  // ---------- 화면 ----------
  function host() {
    if (S.el) return S.el;
    // [D16-02] 게임 CSS 와 완전히 떼어 놓기 (shadow DOM): 게임의 .rk · .go 같은 이름이 순위 창에 섞여 글자가 어긋나던 것 방지 → 순위 창 모양은 아래 CSS 만 따름
    const box = document.createElement('div'); box.id = 'dyrank'; box.style.cssText = 'all:initial'; document.body.appendChild(box);
    const root = S.root = box.attachShadow ? box.attachShadow({ mode: 'open' }) : box;
    const st = document.createElement('style'); st.textContent = CSS; root.appendChild(st);
    const el = document.createElement('div'); el.className = 'dyr dyr-' + S.theme; el.hidden = true; root.appendChild(el);
    el.addEventListener('touchmove', e => e.stopPropagation(), { passive: true });   // 게임이 손가락 밀기를 막아도 순위 목록은 넘겨 볼 수 있게
    el.addEventListener('click', onClick); el.addEventListener('submit', e => { e.preventDefault(); const i = el.querySelector('.dyr-in'); if (i) saveName(i.value); });
    el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    el.addEventListener('keydown', e => e.stopPropagation());
    S.el = el; return el;
  }
  function close() { if (!S.el) return; S.el.hidden = true; S.view = ''; clearInterval(S.watch); S.btns = []; room(); flush(); if (typeof S.onClose === 'function') S.onClose(); }
  function saveName(v) {
    const n = setName(v); S.edit = false;
    if (!n) { S.edit = true; render(); return; }
    if (S.last) { const a = local(S.last.g, S.last.m); const me = a.find(x => x.s === S.last.s && x.n === S.last.n0); if (me) { me.n = n; LS.set('l.' + keyOf(S.last.g, S.last.m), a); } S.last.n0 = n; }
    if (S.pend) flush(); else render();
  }
  function onClick(e) {
    const b = e.target.closest('[data-a]'); if (!b) { if (e.target === S.el && S.view === 'board') close(); return; }
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'close') close();
    else if (a === 'board') { flush(); openBoard(S.tab === 'all' ? 'all' : 'team'); }
    else if (a === 'tab') { S.tab = v; render(); load(); }
    else if (a === 'mode') { S.mode = v; render(); load(); }
    else if (a === 'edit') { S.edit = true; clearTimeout(S.timer); render(); const i = S.el.querySelector('.dyr-in'); if (i) { i.focus(); i.select(); } }
    else if (a === 'kid') saveName(v);
    else if (a === 'ok') { const i = S.el.querySelector('.dyr-in'); saveName(i ? i.value : ''); }
    else if (a === 'adm') admin(v, b.dataset.n);
  }
  async function admin(op, n) {
    if (op === 'season' && !(window.confirm('이번 시즌 순위를 모두 비우고 새 시즌을 시작할까요?\n(시트 기록은 지우지 않고 남겨 둬요)'))) return;
    if (op === 'hide' && !window.confirm('「' + n + '」 이름을 순위에서 숨길까요?')) return;
    const r = await call({ action: 'gameRankCfg', op: op.replace(/^calc_/, 'calc'), v: op.indexOf('calc_') === 0 ? op.slice(5) : (n || '') });
    if (r && r.cfg) LS.set('cfg', r.cfg);
    Object.keys(localStorage).filter(k => k.indexOf(P + 'c.') === 0).forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    load(true);
  }
  async function load(fresh) {
    S.data = null; render();
    if (S.tab === 'device') return;
    const g = S.tab === 'all' ? 'all' : S.game, m = S.tab === 'all' ? '' : S.mode;
    const d = await board(g, m, fresh);
    if ((S.tab === 'all' ? 'all' : S.game) !== g) return;
    S.data = d || { result: 'error' }; render();
  }
  function openBoard(tab) {
    host(); S.view = 'board'; S.tab = tab || 'team'; if (!S.mode) S.mode = Object.keys(S.modes)[0] || 'main';
    S.el.hidden = false; S.el.className = 'dyr dyr-' + S.theme + ' is-board'; load();
  }

  // 순위 한 줄
  const medal = r => r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : '';
  function rowHtml(x, i, val, adm) {
    return '<li class="' + (x.me ? 'me ' : '') + (x.r <= 3 ? 'top t' + x.r : '') + '"><i>' + (S.theme === 'B' ? String(x.r).padStart(2, '0') : (medal(x.r) || x.r)) + '</i><b>' + esc(x.n) + (x.me ? ' <small>나</small>' : '') + '</b><em>' + val + '</em>'
      + (adm && !x.me ? '<button class="dyr-x" data-a="adm" data-v="hide" data-n="' + esc(x.n) + '" title="숨기기">숨김</button>' : '') + '</li>';
  }
  function podium(list, val) {
    const t = [list[1], list[0], list[2]];
    return '<div class="dyr-pod">' + t.map((x, i) => x ? '<div class="p p' + (i === 1 ? 1 : i === 0 ? 2 : 3) + (x.me ? ' me' : '') + '"><span class="md">' + medal(x.r) + '</span><b>' + esc(x.n) + '</b><em>' + val(x) + '</em><div class="st">' + x.r + '</div></div>' : '<div class="p empty"></div>').join('') + '</div>';
  }
  function listHtml(list, val, adm) {
    if (!list || !list.length) return '<p class="dyr-empty">아직 기록이 없어요. 첫 주인공이 되어 보세요!</p>';
    if (S.theme === 'C' && list.length >= 3) return podium(list, val) + '<ol class="dyr-list">' + list.slice(3).map((x, i) => rowHtml(x, i, val(x), adm)).join('') + '</ol>';
    return '<ol class="dyr-list">' + list.map((x, i) => rowHtml(x, i, val(x), adm)).join('') + '</ol>';
  }
  function boardBody() {
    const d = S.data, cfg = LS.get('cfg', {}), u = S.unit;
    if (S.tab === 'device') {
      const a = local(S.game, S.mode).map((x, i) => ({ r: i + 1, n: x.n || '-', s: x.s, me: S.last && S.last.s === x.s && S.last.n0 === x.n ? 1 : 0 }));
      return listHtml(a, x => fmt(x.s) + '<small>' + u + '</small>') + '<p class="dyr-note">이 기기에서 한 기록만 보여요. 로그인 없이도 저장돼요.</p>';
    }
    if (!d) return '<p class="dyr-empty dyr-load">순위 불러오는 중…</p>';
    if (d.auth) return '<p class="dyr-empty">대연초 앱에서 로그인하면 팀 순위를 볼 수 있어요.<br><small>내 기기 순위는 로그인 없이도 보여요.</small></p>';
    if (!d.result) return '<p class="dyr-empty">팀 순위는 곧 열려요.<br><small>내 기기 순위는 지금도 보여요.</small></p>';
    if (d.result !== 'success') return '<p class="dyr-empty">순위를 못 불러왔어요. 잠시 뒤 다시 열어 주세요.</p>';
    if (d.cfg && !d.cfg.on && !d.admin) return '<p class="dyr-empty">지금은 팀 순위를 쉬고 있어요.<br><small>내 기기 순위는 그대로 보여요.</small></p>';
    if (S.tab === 'all') {
      const all = d.all || { top: [] }, c = all.calc || 'pts';
      const val = x => c === 'medal' ? '🥇' + x.md[0] + ' 🥈' + x.md[1] + ' 🥉' + x.md[2] : fmt(x.t) + '<small>점 · ' + x.c + '게임</small>';
      return '<p class="dyr-calc">계산: ' + esc(CALC[c]) + '</p>' + listHtml(all.top, val, d.admin) + myLine(all.my, all.total, all.my && (c === 'medal' ? '' : fmt(all.my.t) + '점'));
    }
    return listHtml(d.top, x => fmt(x.s) + '<small>' + u + '</small>', d.admin) + myLine(d.my, d.total, d.my && d.my.s ? fmt(d.my.s) + u : '');
  }
  function myLine(my, total, txt) {
    const n = myName();
    if (!n) return '<p class="dyr-note">이름을 정하면 내 순위가 보여요.</p>';
    if (!my || !my.r) return '<p class="dyr-my">' + esc(n) + ' · 아직 기록 없음 <small>(' + (total || 0) + '명 참가)</small></p>';
    return '<p class="dyr-my"><b>' + esc(n) + '</b> · 내 순위 ' + my.r + '위 <small>/ ' + my.of + '명</small>' + (txt ? ' · ' + txt : '') + '</p>'; // [D6-13] 「OO이 아빠 팀 1위」가 팀 이름처럼 읽혀서 「내 순위」로
  }
  function adminHtml() {
    const d = S.data; if (!d || !d.admin || S.tab === 'device') return '';
    const c = d.cfg || {}, h = (c.hide || []);
    const btn = (op, label, on) => '<button class="dyr-sw' + (on ? ' on' : '') + '" data-a="adm" data-v="' + op + '">' + label + '</button>';
    return '<details class="dyr-adm"><summary>⚙ 슈퍼관리자</summary>'
      + '<div class="r"><span>팀 순위</span>' + btn('on', '켜기', c.on) + btn('off', '끄기', !c.on) + '</div>'
      + '<div class="r"><span>이름</span>' + btn('unmask', '공개', !c.mask) + btn('mask', '가림 (김*원)', c.mask) + '</div>'
      + '<div class="r"><span>전체 순위</span>' + Object.keys(CALC).map(k => btn('calc_' + k, { pts: '등수 점수', medal: '메달', pct: '1등 대비' }[k], c.calc === k)).join('') + '</div>'
      + '<div class="r"><span>시즌 ' + esc(c.season || 1) + '</span>' + btn('season', '새 시즌 시작 (순위 비우기)') + '</div>'
      + '<div class="r"><span>숨긴 이름</span>' + (h.length ? h.map(n => '<button class="dyr-sw" data-a="adm" data-v="unhide" data-n="' + esc(n) + '">' + esc(n) + ' ↺</button>').join('') : '<small>없음 · 순위 줄의 「숨김」으로 숨겨요</small>') + '</div>'
      + '</details>';
  }
  function boardHtml() {
    const g = GAMES[S.game] || { ko: '게임', icon: '🎮' }, ms = Object.keys(S.modes);
    const tabs = [['team', S.theme === 'B' ? 'TEAM' : '이 게임 팀 순위', '팀 순위'], ['all', S.theme === 'B' ? 'ALL GAMES' : '전체 순위', '전체'], ['device', S.theme === 'B' ? 'MY DEVICE' : '내 기기', '내 기기']];
    return '<div class="dyr-box"><header><div class="h"><small>' + (S.theme === 'B' ? 'HIGH SCORE' : 'RANKING') + '</small><h3>' + (S.tab === 'all' ? '🏆 모든 게임 전체 순위' : g.icon + ' ' + esc(g.ko)) + '</h3></div><button class="dyr-c" data-a="close" aria-label="닫기">✕</button></header>'
      + '<nav class="dyr-tabs">' + tabs.map(t => '<button data-a="tab" data-v="' + t[0] + '" class="' + (S.tab === t[0] ? 'on' : '') + '"><span class="l">' + t[1] + '</span><span class="s">' + t[2] + '</span></button>').join('') + '</nav>'
      + (S.tab !== 'all' && ms.length > 1 ? '<div class="dyr-modes">' + ms.map(m => '<button data-a="mode" data-v="' + m + '" class="' + (S.mode === m ? 'on' : '') + '">' + esc(S.modes[m]) + '</button>').join('') + '</div>' : '')
      + nameBar() + '<div class="dyr-body">' + boardBody() + adminHtml() + '</div></div>';
  }
  function nameBar() {
    const n = myName(), kids = loginKids();
    if (S.edit) return '<form class="dyr-name edit"><input class="dyr-in" maxlength="8" value="' + esc(n) + '" placeholder="이름 (8글자까지)" autocomplete="off" enterkeyhint="done"><button type="button" data-a="ok">확인</button>'
      + (kids.length ? '<div class="kids">' + kids.map(k => '<button type="button" data-a="kid" data-v="' + esc(k) + '">' + esc(k) + '</button>').join('') + '</div>' : '') + '<small>로그인한 선수 이름이 먼저 들어가요. 형제 · 친구가 하면 바꿔 주세요.</small></form>';
    return '<div class="dyr-name"><span>' + (n ? '이름 <b>' + esc(n) + '</b>' : '<b>이름을 정해 주세요</b>') + '</span><button data-a="edit">✎ 바꾸기</button></div>';
  }
  // 게임이 끝난 직후 화면
  function resultHtml() {
    const L = S.last, t = S.team || {}, g = GAMES[S.game] || {}, u = S.unit, n = myName();
    let team;
    if (t.skip) team = esc(t.skip);
    else if (!n) team = '이름을 정하면 팀 순위에 올라가요';
    else if (S.pend) team = '잠시 뒤 <b>' + esc(n) + '</b> 이름으로 팀 순위에 올라가요';
    else if (t.busy) team = '팀 순위에 올리는 중…';
    else if (t.auth) team = '로그인하면 팀 순위에도 올라가요';
    else if (t.off) team = '지금은 팀 순위를 쉬고 있어요';
    else if (t.soon) team = '팀 순위는 곧 열려요. 기록은 모아 뒀다가 같이 올려요';
    else if (t.err) team = '인터넷이 안 돼서 다음에 같이 올릴게요';
    else if (t.hidden) team = '이 이름은 순위에 안 보여요';
    else if (t.my && t.my.r) team = '';
    else team = '';
    const tr = t.my && t.my.r ? t.my.r : 0, nb = !!t.nb;
    const big = tr ? (S.theme === 'B' ? ord(tr) : tr + '위') : '';
    if (S.theme === 'A') {
      return '<div class="dyr-box"><div class="dyr-strip">'
        + '<div class="rk">' + (tr ? '<small>팀 순위</small><b>' + tr + '<u>위</u></b><span>/ ' + t.my.of + '명</span>' : '<small>기기 순위</small><b>' + (L.dev.rank || '-') + '<u>위</u></b><span>이 기기</span>') + '</div>'
        + '<div class="tx"><p class="sc">' + (nb && tr ? '🎉 최고 기록! ' : '') + fmt(L.s) + u + '</p>'
        + (team ? '<p class="st">' + team + '</p>' : '<p class="st">팀 ' + t.my.of + '명 중 ' + tr + '등 · 내 기기 ' + (L.dev.rank || '-') + '등</p>') + '</div>'
        + '<button class="go" data-a="board">🏆 순위</button><button class="dyr-c" data-a="close" aria-label="닫기">✕</button></div>' + (S.edit || !n ? nameBar() : '<div class="dyr-name sm"><span>이름 <b>' + esc(n) + '</b></span><button data-a="edit">✎ 다른 사람이에요</button></div>')
        + '<div class="dyr-mini"><b>' + (tr ? '팀 ' + tr : '기기 ' + (L.dev.rank || '-')) + '위</b><span>' + miniText(t, n, tr) + '</span><button data-a="board" aria-label="순위 보기">🏆</button><button data-a="edit" aria-label="다른 사람이에요 (이름 바꾸기)">✎</button><button class="dyr-c" data-a="close" aria-label="닫기">✕</button></div></div>';
    }
    const top = (t.top || []).slice(0, S.theme === 'C' ? 5 : 5);
    const val = x => fmt(x.s) + '<small>' + u + '</small>';
    return '<div class="dyr-box"><header><div class="h"><small>' + (S.theme === 'B' ? (nb ? 'NEW RECORD!' : 'GAME OVER') : (nb ? '내 최고 기록!' : '경기 끝')) + '</small><h3>' + esc(g.ko || '') + (modeName(L.m) ? ' · ' + esc(modeName(L.m)) : '') + '</h3></div><button class="dyr-c" data-a="close" aria-label="닫기">✕</button></header>'
      + '<div class="dyr-hero">' + (tr ? '<div class="big">' + (S.theme === 'C' ? '<span class="md">' + (medal(tr) || '🏅') + '</span>' : '') + '<small>' + (S.theme === 'B' ? 'TEAM RANK' : '팀 순위') + '</small><b>' + big + '</b><span>/ ' + t.my.of + (S.theme === 'B' ? ' PLAYERS' : '명') + '</span></div>' : '<div class="big wait"><small>' + (S.theme === 'B' ? 'TEAM RANK' : '팀 순위') + '</small><b>' + (S.theme === 'B' ? '--' : '…') + '</b></div>')
      + '<div class="sc"><small>SCORE</small><b>' + fmt(L.s) + '</b><span>이 기기 ' + (L.dev.rank || '-') + '등</span></div></div>'
      + (team ? '<p class="dyr-st">' + team + '</p>' : '')
      + nameBar()
      + (top.length ? (S.theme === 'C' && top.length >= 3 ? '<div class="dyr-pw">' + podium(top, val) + '</div>' : '<ol class="dyr-list">' + top.map((x, i) => rowHtml(x, i, val(x))).join('') + '</ol>') : '')
      + '<div class="dyr-btns"><button class="sub" data-a="board">🏆 전체 순위 보기</button><button class="go" data-a="close">계속 ▶</button></div></div>';
  }
  // 한 줄로 줄였을 때의 짧은 글
  function miniText(t, n, tr) {
    const me = '<u>' + esc(n) + '</u>';
    return t.skip || t.off ? '기기 순위만 남아요' : S.pend ? me + ' · 곧 올라가요' : t.busy ? me + ' · 올리는 중…' : t.auth ? '로그인하면 팀 순위도' : t.soon ? '팀 순위는 곧 열려요' : t.err ? '다음에 같이 올릴게요'
      : t.hidden ? '순위에 안 보이는 이름' : tr ? (t.nb ? '🎉 ' : '') + me + ' · ' + t.my.of + '명 중' : me;
  }
  const ord = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'ST' : n % 10 === 2 && n % 100 !== 12 ? 'ND' : n % 10 === 3 && n % 100 !== 13 ? 'RD' : 'TH');
  function render() {
    if (!S.el || S.el.hidden) return;
    const act = S.root.activeElement || document.activeElement, f = act && act.classList.contains('dyr-in') ? act.value : null;   // 순위 창 안에서 누른 칸은 S.root 가 알려 줌
    S.el.innerHTML = S.view === 'board' ? boardHtml() : resultHtml();
    if (f != null) { const i = S.el.querySelector('.dyr-in'); if (i) { i.value = f; i.focus(); } }
    place(); room();
  }
  // 결과 띠가 아래 가운데에 떠 있는 동안 그 높이를 --dyrank-h 로 알려 줌 → 게임 결과 화면이 아래를 비워 두면 단추가 안 가려짐 (쓰는 곳: 베이스 대시)
  function room() {
    const b = S.view === 'result' && !S.el.hidden && !/at-/.test(S.spot) && S.el.querySelector('.dyr-box'), st = document.documentElement.style;
    if (b) st.setProperty('--dyrank-h', b.offsetHeight + 10 + 'px'); else st.removeProperty('--dyrank-h');
  }

  // ---------- 띠 자리 고르기 · 저절로 닫기 (12-28) ----------
  //   · 게임 결과 화면의 단추(다시 하기 · 처음 화면 …)를 덮지 않는 자리를 스스로 고름
  //     아래 가운데 → 왼쪽 아래 → 오른쪽 아래 (넓은 화면만) → 한 줄로 줄여 아래 → 한 줄로 줄여 위
  //   · 다음 판을 시작하거나 처음 화면으로 가서 결과 단추가 사라지면 띠도 닫힘 (전에는 ✕ 를 눌러야만 닫혀서 놀이 화면 아래를 계속 덮었음)
  const SPOTS = ['', 'at-l', 'at-r', 'mini', 'mini at-t'];
  const BTN = 'button,a[href],input,select,summary,[role=button],[onclick],[data-act],[data-a]';
  // 지금 눈에 보이고 누를 수 있는 게임 단추인가 (다른 창 밑에 깔린 단추는 아님)
  function seen(e) {
    if (!e.isConnected) return null;
    const r = e.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (r.width < 8 || r.height < 8 || r.right < 4 || r.left > W - 4 || r.bottom < 4 || r.top > H - 4) return null;
    const x = Math.min(W - 2, Math.max(1, r.left + r.width / 2)), m = Math.min(8, r.height / 3);
    return [r.top + r.height / 2, r.top + m, r.bottom - m].some(y => {   // 넘겨 보는 창 끝에 걸쳐 반만 보이는 단추도 셈
      const t = y > 0 && y < H && document.elementsFromPoint(x, y).find(n => n.id !== 'dyrank');
      return t && e.contains(t);
    }) ? r : null;
  }
  function gameBtns() { return [...document.querySelectorAll(BTN)].filter(seen); }
  // 아래로 더 넘겨야 단추가 나오는 결과 창들 (끝까지 넘기면 단추가 맨 아래에 오므로 아래쪽 띠와 겹침)
  function scrollers() {
    const out = [];
    document.querySelectorAll(BTN).forEach(e => {
      if (!e.getClientRects().length || seen(e)) return;
      for (let x = e.parentElement; x; x = x.parentElement) {
        if (x.clientHeight < 80 || x.scrollHeight < x.clientHeight + 8 || !/auto|scroll/.test(getComputedStyle(x).overflowY)) continue;
        const r = x.getBoundingClientRect(), t = document.elementsFromPoint(r.left + r.width / 2, Math.min(innerHeight, r.bottom) / 2 + Math.max(0, r.top) / 2).find(n => n.id !== 'dyrank');
        if (t && x.contains(t) && !out.includes(x)) out.push(x);
        break;
      }
    });
    return out;
  }
  const cross = (e, b) => { const r = e.getBoundingClientRect(); return Math.min(r.right, b.right) - Math.max(r.left, b.left) > 2 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 2; };
  function setSpot(c) { const l = S.el.classList; l.remove('at-l', 'at-r', 'at-t', 'mini'); c.split(' ').forEach(k => k && l.add(k)); S.spot = c; }
  function place() {
    if (S.view !== 'result' || S.theme !== 'A' || !S.el || S.el.hidden) return;
    const bx = S.el.querySelector('.dyr-box'), now = S.spot, edit = S.edit || !myName();
    const can = SPOTS.filter(c => !(edit && /mini/.test(c)) && !(innerWidth < 720 && /at-[lr]/.test(c)));   // 이름을 적는 중에는 줄이지 않음
    let best = '', low = 1e9;
    S.el.classList.add('still');
    for (const c of can.includes(now) ? [now].concat(can) : can) {
      setSpot(c); room(); S.btns = gameBtns();
      const b = bx.getBoundingClientRect(), sc = scrollers(), n = S.btns.concat(/at-t/.test(c) ? [] : sc).filter(e => cross(e, b)).length;
      const v = n * 100 - S.btns.length;   // 덮는 단추가 적은 자리 → 그중 단추가 많이 보이는 자리
      if (v < low) { low = v; best = c; }
      if (!n && !sc.length) break;
    }
    setSpot(best); room(); S.el.classList.remove('still');
  }
  // 결과 창이 띠보다 늦게 뜨는 게임도 있어서 자리를 두 번 더 확인한 뒤, 결과 단추가 사라지는지 지켜봄
  function watch() {
    clearInterval(S.watch); S.gone = 0; let n = 0;
    S.watch = setInterval(() => {
      if (S.view !== 'result') return;
      if (++n <= 2) { place(); return; }
      if (S.edit || !S.btns.length) return;
      S.gone = S.btns.filter(e => !seen(e)).length > S.btns.length / 2 ? S.gone + 1 : 0;
      if (S.gone > 1) close();
    }, 450);
  }
  addEventListener('click', e => {
    if (S.view !== 'result' || !e.target.closest || e.target.id === 'dyrank') return;
    const b = e.target.closest(BTN); if (!b) return;
    setTimeout(() => { if (S.view === 'result' && !seen(b)) close(); }, 260);
  }, true);
  addEventListener('resize', () => { if (S.view === 'result' && !S.edit) place(); });

  // ---------- 바깥에서 부르는 것 ----------
  const DY = {
    GAMES, CALC,
    setup(o) { S.game = o.game; S.modes = o.modes || {}; S.unit = o.unit || '점'; if (o.theme) S.theme = o.theme; S.onClose = o.onClose; S.mode = ''; return DY; },
    name: myName, setName, kids: loginKids,
    // 게임이 끝날 때 한 번: { score, mode } — 0점이면 저장 안 함. show: false 면 화면 없이 저장만
    submit(o) {
      const s = Math.floor(Number(o && o.score) || 0); if (s <= 0) return null;
      if (S.pend) flush();
      const g = (o && o.game) || S.game, m = (o && o.mode) || Object.keys(S.modes)[0] || 'main', n = myName() || '';
      const dev = addLocal(g, m, n || '이름 없음', s);
      S.last = { g, m, s, n0: n || '이름 없음', dev }; S.team = null; S.mode = m; S.edit = !n;
      S.pend = { g, m, s, t: Date.now() };
      const why = o.team === false ? (o.why || '이 판은 팀 순위에 안 올라가요') : TEST_QS.test(location.search) ? '시험용 주소라 팀 순위에 안 올라가요' : '';
      if (why) { S.pend = null; S.team = { skip: why }; }
      else if (!token() && !DY.mock) { S.pend = null; S.team = { auth: 1 }; }
      else { clearTimeout(S.timer); S.timer = setTimeout(() => { if (!S.edit) flush(); }, SEND_WAIT); }
      if (o.show !== false) { host(); S.view = 'result'; S.spot = ''; S.el.hidden = false; S.el.className = 'dyr dyr-' + S.theme + ' is-result'; render(); S.el.classList.add('in'); setTimeout(() => S.el.classList.remove('in'), 450); watch(); }
      return S.last;
    },
    open(o) { if (o && o.mode) S.mode = o.mode; openBoard(o && o.tab); },
    // 예전 기기 순위를 한 번만 옮겨 옴: list = [{ n, s, d? }]
    importLocal(mode, list) {
      const k = keyOf(S.game, mode); if (LS.get('imp.' + k, 0) || !Array.isArray(list)) return; LS.set('imp.' + k, 1);
      const a = local(S.game, mode).concat(list.filter(x => x && x.s > 0).map(x => ({ n: cleanName(x.n) || '이름 없음', s: Math.floor(x.s), d: x.d || '' })));
      a.sort((x, y) => y.s - x.s); LS.set('l.' + k, a.slice(0, 10));
    },
    close, flush,
    theme(t) { S.theme = t; if (S.el) { S.el.className = 'dyr dyr-' + t + (S.view === 'board' ? ' is-board' : ' is-result'); render(); } },
    _S: S, mock: null
  };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.DYRank = DY;

  // ---------- 모양 (시안 A 띠 · B 아케이드 · C 시상대) ----------
  const CSS = `
.dyr{position:fixed;inset:0;z-index:2147483000;font-family:'Pretendard','Apple SD Gothic Neo','Noto Sans KR',system-ui,sans-serif;color:#fff;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;touch-action:manipulation;word-break:keep-all}
.dyr[hidden]{display:none}
.dyr *{box-sizing:border-box}
.dyr button{font:inherit;color:inherit;cursor:pointer;border:0;background:none}
.dyr input{font:inherit;-webkit-user-select:text;user-select:text}
.dyr .dyr-box{position:absolute;display:flex;flex-direction:column;overflow:hidden}
.dyr header{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:16px 16px 8px}
.dyr header small{display:block;font-size:11px;letter-spacing:.18em;opacity:.7;font-weight:800}
.dyr header h3{margin:2px 0 0;font-size:19px;font-weight:900;line-height:1.25}
.dyr .dyr-c{width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.12);font-size:16px;flex:none}
.dyr .dyr-tabs{display:flex;gap:6px;padding:4px 16px 8px}
.dyr .dyr-tabs button{flex:1;padding:9px 4px;border-radius:10px;background:rgba(255,255,255,.08);font-weight:800;font-size:13px}
.dyr .dyr-tabs .s{display:none}
.dyr .dyr-tabs button.on{background:#ffd23f;color:#1a1300}
.dyr .dyr-modes{display:flex;gap:6px;padding:0 16px 8px;overflow-x:auto}
.dyr .dyr-modes button{flex:none;padding:6px 12px;border-radius:99px;border:1px solid rgba(255,255,255,.25);font-size:12.5px;font-weight:700}
.dyr .dyr-modes button.on{background:#fff;color:#111}
.dyr .dyr-name{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 16px 8px;padding:8px 10px 8px 14px;border-radius:12px;background:rgba(255,255,255,.07);font-size:14px}
.dyr .dyr-name b{font-weight:900;color:#ffd23f}
.dyr .dyr-name>button{padding:6px 10px;border-radius:8px;background:rgba(255,255,255,.14);font-size:12.5px;font-weight:800;flex:none}
.dyr .dyr-name.edit{flex-wrap:wrap}
.dyr .dyr-in{flex:1;min-width:0;padding:10px 12px;border-radius:10px;border:2px solid #ffd23f;background:#0b0f1e;color:#fff;font-size:16px;font-weight:800}
.dyr .dyr-name.edit>button{padding:10px 14px;border-radius:10px;background:#ffd23f;color:#1a1300;font-weight:900}
.dyr .dyr-name .kids{display:flex;gap:6px;flex-wrap:wrap;width:100%}
.dyr .dyr-name .kids button{padding:5px 10px;border-radius:99px;background:rgba(255,255,255,.14);font-size:12.5px;font-weight:800}
.dyr .dyr-name.edit small{width:100%;opacity:.7;font-size:11.5px}
.dyr .dyr-box>*{flex:none}
.dyr .dyr-box>.dyr-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:0 16px 12px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.dyr .dyr-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.dyr .dyr-list li{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;background:rgba(255,255,255,.06);font-size:14.5px}
.dyr .dyr-list li i{width:30px;text-align:center;font-style:normal;font-weight:900;font-size:15px;flex:none}
.dyr .dyr-list li b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800}
.dyr .dyr-list li b small{font-size:10.5px;padding:1px 5px;border-radius:5px;background:#ffd23f;color:#1a1300;vertical-align:2px}
.dyr .dyr-list li em{font-style:normal;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap}
.dyr .dyr-list li em small{font-size:11px;opacity:.65;margin-left:2px;font-weight:700}
.dyr .dyr-list li.me{background:rgba(255,210,63,.22);outline:2px solid #ffd23f}
.dyr .dyr-x{padding:3px 7px;border-radius:6px;background:rgba(255,80,80,.25);font-size:11px;font-weight:800}
.dyr .dyr-empty{padding:28px 8px;text-align:center;opacity:.85;line-height:1.6}
.dyr .dyr-note,.dyr .dyr-calc{font-size:12px;opacity:.65;margin:8px 2px}
.dyr .dyr-calc{margin-top:0}
.dyr .dyr-my{margin:10px 0 0;padding:10px 12px;border-radius:10px;background:rgba(255,210,63,.14);font-size:14px}
.dyr .dyr-my small{opacity:.7}
.dyr .dyr-st{margin:0 16px 8px;font-size:13px;opacity:.85}
.dyr .dyr-adm{margin:12px 0 4px;padding:8px 12px;border-radius:12px;border:1px dashed rgba(255,255,255,.3);font-size:13px}
.dyr .dyr-adm summary{font-weight:900;cursor:pointer}
.dyr .dyr-adm .r{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}
.dyr .dyr-adm .r>span{width:72px;font-weight:800;opacity:.85}
.dyr .dyr-sw{padding:5px 10px;border-radius:8px;background:rgba(255,255,255,.1);font-size:12px;font-weight:800}
.dyr .dyr-sw.on{background:#38d39f;color:#04130d}
.dyr .dyr-hero{display:flex;gap:10px;padding:4px 16px 10px}
.dyr .dyr-hero>div{flex:1;border-radius:14px;padding:12px;text-align:center;background:rgba(255,255,255,.07)}
.dyr .dyr-hero small{display:block;font-size:11px;letter-spacing:.12em;opacity:.75;font-weight:800}
.dyr .dyr-hero b{display:block;font-size:34px;font-weight:900;line-height:1.15;font-variant-numeric:tabular-nums}
.dyr .dyr-hero span{font-size:12px;opacity:.75}
.dyr .dyr-btns{display:flex;gap:8px;padding:10px 16px 16px;margin-top:auto}
.dyr .dyr-btns button{flex:1;padding:14px;border-radius:14px;font-weight:900;font-size:16px}
.dyr .dyr-btns .go{background:linear-gradient(#ffb02e,#ff7a00);color:#2b1300}
.dyr .dyr-btns .sub{background:rgba(255,255,255,.12)}
.dyr-pw{padding:0 16px}
.dyr-pod{display:flex;align-items:flex-end;gap:6px;padding:6px 0 10px}
.dyr-pod .p{flex:1;text-align:center;min-width:0}
.dyr-pod .p b{display:block;font-weight:900;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dyr-pod .p em{display:block;font-style:normal;font-size:12px;opacity:.8;font-variant-numeric:tabular-nums}
.dyr-pod .p em small{font-size:10px}
.dyr-pod .md{font-size:26px;display:block}
.dyr-pod .st{margin-top:4px;border-radius:10px 10px 0 0;font-weight:900;font-size:22px;display:flex;align-items:flex-start;justify-content:center;padding-top:6px}
.dyr-pod .p1 .st{height:78px;background:linear-gradient(#ffe27a,#e0a800);color:#4a3500}
.dyr-pod .p2 .st{height:56px;background:linear-gradient(#eef2f7,#9aa6b6);color:#2b3440}
.dyr-pod .p3 .st{height:40px;background:linear-gradient(#ffc69a,#c26b2a);color:#3d1d05}
.dyr-pod .p.me b{color:#ffd23f}
/* ---- A: 아래에서 올라오는 띠 (게임 결과 화면을 가리지 않음) ---- */
.dyr-A.is-result{inset:auto 0 0 0;pointer-events:none}
.dyr-A.is-result .dyr-box{position:relative;pointer-events:auto;margin:0 auto 10px;width:min(560px,calc(100% - 20px));border-radius:18px;background:rgba(14,20,44,.96);border:1px solid rgba(255,255,255,.16);box-shadow:0 10px 40px rgba(0,0,0,.5);padding-top:10px}
.dyr-A.is-result.in .dyr-box{animation:dyrUp .35s ease-out}
.dyr-A.is-result.still .dyr-box{animation:none}
.dyr-A.at-l .dyr-box,.dyr-A.at-r .dyr-box{width:clamp(260px,27vw,400px);margin:0 0 12px 12px}
.dyr-A.at-r .dyr-box{margin:0 12px 12px auto}
.dyr-A .dyr-mini{display:none}
.dyr-A.mini .dyr-box{width:min(420px,calc(100% - 20px));padding:5px 6px;border-radius:16px}
.dyr-A.mini .dyr-strip,.dyr-A.mini .dyr-name{display:none}
.dyr-A.mini .dyr-mini{display:flex;align-items:center;gap:6px}
.dyr-A .dyr-mini b{flex:none;padding:0 9px;border-radius:10px;background:linear-gradient(#ffd23f,#ff9f1a);color:#2b1700;font-size:14px;font-weight:900;line-height:32px;white-space:nowrap}
.dyr-A .dyr-mini span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:700}
.dyr-A .dyr-mini u{text-decoration:none;color:#ffd23f;font-weight:900}
.dyr-A .dyr-mini button{flex:none;width:36px;height:34px;border-radius:10px;background:rgba(255,255,255,.14);font-size:15px;line-height:1}
.dyr-A .dyr-mini .dyr-c{width:34px;border-radius:50%;font-size:13px}
.dyr-A.is-result.at-t{inset:0 0 auto 0}
.dyr-A.at-t .dyr-box{margin:calc(6px + env(safe-area-inset-top,0px)) auto 0}
.dyr-A.is-result.at-t.in .dyr-box{animation:dyrDown .35s ease-out}
.dyr-A .dyr-strip{display:flex;align-items:center;gap:10px;padding:0 10px 8px 12px}
.dyr-A .dyr-strip .rk{flex:none;width:72px;text-align:center;border-radius:12px;background:linear-gradient(#ffd23f,#ff9f1a);color:#2b1700;padding:6px 0}
.dyr-A .dyr-strip .rk small{display:block;font-size:10px;font-weight:900}
.dyr-A .dyr-strip .rk b{display:block;font-size:26px;font-weight:900;line-height:1}
.dyr-A .dyr-strip .rk u{text-decoration:none;font-size:13px}
.dyr-A .dyr-strip .rk span{display:block;font-size:10px;font-weight:800}
.dyr-A .dyr-strip .tx{flex:1;min-width:0}
.dyr-A .dyr-strip .sc{margin:0;font-weight:900;font-size:16px}
.dyr-A .dyr-strip .st{margin:2px 0 0;font-size:12.5px;opacity:.8}
.dyr-A .dyr-strip .go{flex:none;padding:10px 12px;border-radius:12px;background:#ffd23f;color:#1a1300;font-weight:900;font-size:14px}
.dyr-A .dyr-strip .dyr-c{width:30px;height:30px;font-size:13px}
.dyr-A .dyr-name.sm{margin-bottom:10px;padding:5px 6px 5px 12px;font-size:13px}
@media (max-width:1180px){.dyr-A.at-l .dyr-strip,.dyr-A.at-r .dyr-strip{flex-wrap:wrap}.dyr-A.at-l .dyr-strip .go,.dyr-A.at-r .dyr-strip .go{order:5;flex:1 0 100%;padding:8px}}
.dyr-A.is-board{background:rgba(0,0,0,.55);animation:dyrFade .2s}
.dyr-A.is-board .dyr-box{left:0;right:0;bottom:0;max-height:86%;height:86%;margin:0 auto;width:min(640px,100%);border-radius:22px 22px 0 0;background:#10173a;border-top:1px solid rgba(255,255,255,.18);animation:dyrUp .3s ease-out}
.dyr-A.is-board .dyr-box:before{content:'';display:block;width:44px;height:5px;border-radius:9px;background:rgba(255,255,255,.3);margin:8px auto 0}
/* ---- B: 오락실 HIGH SCORE (화면 전체 · 네온) ---- */
.dyr-B{background:radial-gradient(120% 80% at 50% 0%,#2a0c4e 0%,#090418 60%,#000 100%);animation:dyrFade .25s}
.dyr-B .dyr-box{inset:0;margin:0 auto;max-width:620px;font-family:'Pretendard',system-ui,sans-serif}
.dyr-B header{padding-top:22px;text-align:center;justify-content:center;position:relative}
.dyr-B header .h{flex:1;text-align:center}
.dyr-B header small{font-size:14px;letter-spacing:.35em;color:#ff4fd8;text-shadow:0 0 12px #ff4fd8;opacity:1;animation:dyrBlink 1.1s steps(2) infinite}
.dyr-B header h3{font-size:22px;color:#7ff6ff;text-shadow:0 0 10px rgba(0,229,255,.7)}
.dyr-B header .dyr-c{position:absolute;right:14px;top:16px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2)}
.dyr-B .dyr-tabs button{background:transparent;border:2px solid #3b2a6b;color:#b9a7ff;letter-spacing:.06em;font-size:12.5px}
.dyr-B .dyr-tabs button.on{background:#ff2fb0;border-color:#ff7ad1;color:#fff;box-shadow:0 0 16px rgba(255,47,176,.6)}
.dyr-B .dyr-hero>div{background:transparent;border:2px solid #00e5ff;box-shadow:0 0 18px rgba(0,229,255,.35) inset}
.dyr-B .dyr-hero .big b{font-size:44px;color:#ffe14f;text-shadow:0 0 14px rgba(255,225,79,.8)}
.dyr-B .dyr-hero .sc{border-color:#ff2fb0;box-shadow:0 0 18px rgba(255,47,176,.35) inset}
.dyr-B .dyr-hero .sc b{color:#fff}
.dyr-B .dyr-list li{background:transparent;border-bottom:1px dashed rgba(127,246,255,.25);border-radius:0;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.dyr-B .dyr-list li i{color:#7ff6ff}
.dyr-B .dyr-list li.t1 i,.dyr-B .dyr-list li.t1 em{color:#ffe14f;text-shadow:0 0 8px rgba(255,225,79,.7)}
.dyr-B .dyr-list li.t2 i,.dyr-B .dyr-list li.t2 em{color:#e9f1ff}
.dyr-B .dyr-list li.t3 i,.dyr-B .dyr-list li.t3 em{color:#ffb27a}
.dyr-B .dyr-list li.me{background:rgba(255,47,176,.2);outline:2px solid #ff2fb0;animation:dyrGlow 1.2s ease-in-out infinite alternate}
.dyr-B .dyr-name{background:rgba(0,229,255,.08);border:1px solid rgba(0,229,255,.35)}
.dyr-B .dyr-name b{color:#7ff6ff}
.dyr-B .dyr-btns .go{background:#ff2fb0;color:#fff;box-shadow:0 0 18px rgba(255,47,176,.6)}
/* ---- C: 시상대 카드 (가운데 카드 · 1 · 2 · 3등 단상) ---- */
.dyr-C{background:rgba(5,10,28,.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);animation:dyrFade .2s}
.dyr-C .dyr-box{left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,calc(100% - 24px));max-height:calc(100% - 32px);border-radius:24px;background:linear-gradient(180deg,#1b3a8c 0%,#0e1d4d 40%,#0b1430 100%);border:2px solid rgba(255,255,255,.18);box-shadow:0 20px 60px rgba(0,0,0,.6);animation:dyrPop .3s cubic-bezier(.2,1.4,.4,1)}
.dyr-C header small{color:#9fd0ff}
.dyr-C .dyr-tabs button.on{background:#fff;color:#0e1d4d}
.dyr-C .dyr-hero .big{background:linear-gradient(#ffe27a,#f0a500);color:#3d2a00}
.dyr-C .dyr-hero .big .md{font-size:30px;display:block;line-height:1}
.dyr-C .dyr-hero .big.wait{background:rgba(255,255,255,.08);color:#fff}
.dyr-C .dyr-list li{background:rgba(255,255,255,.08)}
@keyframes dyrUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
@keyframes dyrDown{from{transform:translateY(-30px);opacity:0}to{transform:none;opacity:1}}
@keyframes dyrFade{from{opacity:0}to{opacity:1}}
@keyframes dyrPop{from{transform:translate(-50%,-46%) scale(.92);opacity:0}to{transform:translate(-50%,-50%);opacity:1}}
@keyframes dyrBlink{50%{opacity:.35}}
@keyframes dyrGlow{to{box-shadow:0 0 18px rgba(255,47,176,.6)}}
@media (min-width:900px){.dyr .dyr-list li{font-size:15.5px;padding:10px 14px}.dyr header h3{font-size:22px}}
@media (prefers-reduced-motion:reduce){.dyr *{animation:none!important}}
`;
})();
