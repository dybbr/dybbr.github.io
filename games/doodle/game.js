// [D44-04] 그림 사인 맞히기 (games/doodle/game.js)
//   ▶ 혼자 하기 = 부캉이가 그려요: 부캉이가 그림을 한 줄씩 그리면 4개 보기 중 정답을 톡. 빨리 맞힐수록 100점부터 줄어듦, 틀리면 반.
//      10문제 합계로 팀 순위. 🤝 친구랑 대결: 같은 10문제(같은 씨앗)를 동시에, 점수 순.
//   📱 폰 한 대로 가족 팀전 = 돌려 그리기: 2~4팀, 차례인 팀의 그릴 사람만 제시어를 보고 그리면 같은 팀이 소리 내어 맞힘.
//      맞혔는지는 그린 사람이 「맞혔다!」로 판정 (서버 · 순위 없음). 글자 · 숫자를 쓰면 반칙.
//   시험용 주소(?seed ?demo)는 팀 순위 제외 (rank.js)
(function () {
  'use strict';
  const DR = window.DOODLE, KEYS = Object.keys(DR), N = 10;
  PZ.boot({ id: 'doodle', unit: '점', bg: { night: '../homerun/assets/arena_t.webp' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  const chip = (id, v) => { const el = ST.querySelector('#' + id); if (el) el.textContent = v; };
  let S = null, stopLoop = null;

  // =====================================================================
  // 스케치북 — 내가 그리기 · 부캉이 그림 다시 그리기
  // =====================================================================
  const len = p => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
  function cut(p, L) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (L >= d) { o.push(p[i]); L -= d; } else { const k = L / d; o.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k]); break; } } return o; }
  function resample(p, step) { const o = [p[0]]; let carry = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = step - carry; while (t <= d) { o.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t += step; } carry = d - (t - step); } const l = p[p.length - 1], q = o[o.length - 1]; if (Math.hypot(l[0] - q[0], l[1] - q[1]) > .01) o.push(l); return o; }
  function Pad(top, h) {
    const el = document.createElement('div'); el.className = 'pad'; el.style.top = top + 'px'; el.style.height = h + 'px';
    el.innerHTML = '<canvas></canvas><div class="pen">✏️</div>';
    $('#game').append(el);
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), pen = el.querySelector('.pen');
    const W = 336, H = h, dpr = Math.min(3, (devicePixelRatio || 1) * (PZ.scale || 1));
    cv.width = W * dpr; cv.height = H * dpr;
    const U = Math.min(W, H) * .86 / 100, OX = (W - 100 * U) / 2, OY = (H - 100 * U) / 2;
    const P = { el, strokes: [], live: [], color: '#15204f', size: 6, on: false, ink: 0, rev: 0 };   // rev = 그림이 바뀐 횟수 (3D 화면이 봄)
    const toPx = ([x, y]) => [OX + x * U, OY + y * U];
    function line(pts, col, w) {
      if (!pts.length) return; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (pts.length === 1) { ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], w / 2, 0, 7); ctx.fill(); return; }
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
      const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]); ctx.stroke();
    }
    P.render = () => { P.rev++; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); for (const s of P.strokes) line(s.p, s.c, s.w); for (const s of P.live) line(s.p, s.c, s.w); };
    P.clear = () => { P.strokes = []; P.live = []; P.ink = 0; P.render(); };
    P.undo = () => { P.strokes.pop(); P.render(); };
    let cur = null;
    el.addEventListener('pointerdown', e => { if (!P.on) return; e.preventDefault(); el.setPointerCapture(e.pointerId); const p = PZ.local(e, el); cur = { p: [[p.x, p.y]], c: P.color, w: P.size }; P.strokes.push(cur); P.render(); pen.style.left = p.x + 'px'; pen.style.top = p.y + 'px'; pen.classList.add('on'); });
    el.addEventListener('pointermove', e => { if (!cur) return; const p = PZ.local(e, el), l = cur.p[cur.p.length - 1], d = Math.hypot(p.x - l[0], p.y - l[1]); if (d < 1.5) return; cur.p.push([p.x, p.y]); P.ink += d; P.render(); pen.style.left = p.x + 'px'; pen.style.top = p.y + 'px'; });
    const up = () => { if (!cur) return; cur = null; pen.classList.remove('on'); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    // 부캉이 그림: 사람 손처럼 살짝 흔들림 (같은 씨앗이면 똑같이)
    P.prep = (key, r, shake) => DR[key].s.map(st => ({ p: resample(st, 2.2).map(([x, y], i) => { const k = shake ? (Math.sin(i * .7 + r() * 6) * .9 + (r() - .5) * .8) * shake : 0; return toPx([x + k, y + k * .6]); }), c: P.color, w: P.size }));
    P.partial = (strokes, t) => {
      const tot = strokes.reduce((a, s) => a + len(s.p), 0); let left = tot * t; const out = [];
      for (const s of strokes) { const L = len(s.p); if (left <= 0) break; if (left >= L) { out.push(s); left -= L; continue; } out.push({ ...s, p: cut(s.p, left) }); left = 0; }
      P.live = out; P.render();
      const last = out[out.length - 1]; if (last && t < 1) { const q = last.p[last.p.length - 1]; pen.style.left = q[0] + 'px'; pen.style.top = q[1] + 'px'; pen.classList.add('on'); } else pen.classList.remove('on');
    };
    P.cover = html => { let c = el.querySelector('.cover'); if (!html) { if (c) c.remove(); return; } if (!c) { c = document.createElement('div'); c.className = 'cover'; el.append(c); } c.innerHTML = html; };
    P.render();
    return P;
  }
  function tbar(top) { const el = document.createElement('div'); el.className = 'tbar'; el.style.top = top + 'px'; el.innerHTML = '<i></i>'; $('#game').append(el); return k => { el.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; }; }
  function loop(f) { let id = 0, on = true; const t0 = PZ.now(); let pausedAt = 0, shift = 0; const step = () => { if (!on) return; if (S && S.pauseAt) { if (!pausedAt) pausedAt = PZ.now(); id = requestAnimationFrame(step); return; } if (pausedAt) { shift += PZ.now() - pausedAt; pausedAt = 0; } if (f(PZ.now() - t0 - shift) === false) return; id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); return () => { on = false; cancelAnimationFrame(id); }; }
  function stop() { if (stopLoop) stopLoop(); stopLoop = null; }
  function frame(cls, chips) {
    stop(); const old = $('#game'); if (old) old.remove();
    const L = document.createElement('div'); L.className = 'pz-layer ' + cls; L.id = 'game';
    L.innerHTML = `<div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>DOODLE SIGN</small><b>그림 사인 맞히기</b></div>${chips.map(([k, id, v]) => `<div class="pz-chip"><small>${k}</small><b id="${id}">${v}</b></div>`).join('')}</div>`;
    ST.insertBefore(L, $('.pz-fx'));
    return L;
  }

  // =====================================================================
  // ▶ 부캉이가 그려요 (혼자 · 대결)
  // =====================================================================
  let P = null, setT = null;
  function choices(r, key) {
    const same = PZ.shuffle(KEYS.filter(k => k !== key && DR[k].c === DR[key].c), r), other = PZ.shuffle(KEYS.filter(k => k !== key && DR[k].c !== DR[key].c), r);
    return PZ.shuffle([key, ...same.slice(0, 2), ...other].slice(0, 4), r);
  }
  function quizList(r) { const pick = lv => PZ.shuffle(KEYS.filter(k => DR[k].lv === lv), r); return [...pick(1).slice(0, 3), ...pick(2).slice(0, 4), ...pick(3).slice(0, 3)]; }
  function solo(md, seed) {
    const L = frame('dd' + (md === 'race' ? ' net' : ''), [['점수', 'cSc', '0'], ['문제', 'cQ', `1/${N}`]]);
    L.insertAdjacentHTML('beforeend', `<div class="qn" id="cQn"><b>1번째 그림</b>무엇일까요?</div><div class="pts" id="cPts">100<small>지금 맞히면</small></div><div class="owl" id="cOwl" style="top:52px"></div>`);
    const top = md === 'race' ? 150 : 112;
    P = Pad(top, md === 'race' ? 280 : 310); setT = tbar(top + (md === 'race' ? 286 : 316));
    L.insertAdjacentHTML('beforeend', `<div class="cho" id="cCho" style="top:${top + (md === 'race' ? 304 : 334)}px"></div><div class="hint" id="cHint" style="top:${md === 'race' ? 590 : 580}px"></div>`);
    const r = PZ.mkRnd(seed || PZ.seed());
    S = { mode: md, r, list: quizList(r), q: 0, sc: 0, hits: 0, fast: 0, pauseAt: 0, over: false };
    PZ.awake(true); prog(true);
    if (!PZ.get('tut', 0) && md === 'solo') { PZ.coach('부캉이가 스케치북에 <b>한 줄씩</b> 그림을 그려요. 무슨 그림인지 알겠으면 아래 보기를 <b>바로 톡!</b> 빨리 맞힐수록 점수가 커요.', { y: 300, next: '시작!' }).then(() => { PZ.coachOff(); PZ.set('tut', 1); ask(); }); }
    else ask();
  }
  function ask() {
    stop(); if (!S || S.over) return; if (S.q >= N) return soloEnd();
    const key = S.list[S.q], s0 = S; S.key = key; S.half = 0; S.pt = 100; S.k = 0; S.phase = 'q';
    chip('cQ', `${S.q + 1}/${N}`); $('#cQn').innerHTML = `<b>${S.q + 1}번째 그림</b>${['', '쉬움', '보통', '어려움 · 동작'][DR[key].lv]}`;
    const strokes = P.prep(key, S.r, .8).map(s => ({ ...s, c: '#15204f' })), dur = 5200 + DR[key].lv * 1300;
    $('#cCho').innerHTML = choices(S.r, key).map(k => `<button class="pz-btn" data-a="cAns" data-k="${k}">${DR[k].ko}</button>`).join('');
    $('#cOwl').className = 'owl draw'; $('#cHint').textContent = '알겠으면 바로 톡!';
    stopLoop = loop(ms => { if (S !== s0) return false; const k = ms / dur; P.partial(strokes, Math.min(1, k)); S.pt = Math.round(Math.max(20, 100 - 80 * Math.min(1, k)) / (S.half ? 2 : 1)); S.k = k; setT(1 - Math.min(1, ms / (dur + 3000))); $('#cPts').innerHTML = `${S.pt}<small>지금 맞히면</small>`; if (k >= 1) $('#cOwl').className = 'owl'; if (ms > dur + 3000) { miss(); return false; } });
  }
  PZ.on('cAns', b => {
    if (!S || S.phase !== 'q') return;
    if (b.dataset.k === S.key) {
      stop(); S.phase = 'done'; S.sc += S.pt; S.hits++; if (S.k < .5) S.fast++; chip('cSc', PZ.fmt(S.sc)); b.classList.add('ok'); PZ.sfx.ok(); PZ.vib(15);
      const c = PZ.center(b); PZ.fx.sparks(c.x, c.y, 16); PZ.pop(c.x, c.y - 34, '+' + S.pt); if (S.k < .35) PZ.toast('번개 정답! ⚡', 700);
      $('#cOwl').className = 'owl win'; P.partial(P.prep(S.key, PZ.mkRnd(1), .8), 1); S.q++; prog();
      setTimeout(ask, 1000);
    } else { b.classList.add('ng'); b.disabled = true; S.half = 1; PZ.sfx.bad(); PZ.shake(b); PZ.vib(40); }
  });
  function miss() { S.phase = 'done'; $('#cOwl').className = 'owl sad'; PZ.sfx.out(); PZ.toast(`정답: ${DR[S.key].ko}`, 1100, true); $$('#cCho .pz-btn').forEach(x => { if (x.dataset.k === S.key) x.classList.add('ok'); }); S.q++; prog(); setTimeout(ask, 1400); }
  function prog(force) { if (!S || S.mode !== 'race') return; PZ.race.prog(Math.min(.99, S.q / N), `${S.q}/${N} · ${PZ.fmt(S.sc)}점`, { s: S.sc }, force); }
  function soloEnd() {
    if (S.over) return; S.over = true; stop(); PZ.awake(false);
    if (S.mode === 'race') { PZ.race.finish(-S.sc, `${PZ.fmt(S.sc)}점 · ${S.hits}/${N}`); return; }
    const nb = PZ.best(S.sc); PZ.sfx.win(); PZ.fx.confetti(); if (nb) PZ.cheer(.4);
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>${S.hits}/${N} 맞혔어요!</h2><div class="big">${PZ.fmt(S.sc)}점</div>
      <p>${S.fast ? `⚡ 반도 안 그렸을 때 맞힌 그림 ${S.fast}개<br>` : ''}${nb ? '<b style="color:var(--gold)">🎉 내 최고 기록!</b>' : '내 최고 ' + PZ.fmt(PZ.get('best', 0)) + '점'}</p>
      <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
    PZ.rank.submit(S.sc);
  }
  PZ.on('again', () => { PZ.close(); solo('solo'); });

  // ---------- 🤝 친구랑 대결 ----------
  function netOpen(code) {
    PZ.net.open({ title: '그림 사인 대결', min: 2, max: 6,
      rules: '모두 <b>같은 10문제</b>를 동시에! 부캉이가 그리는 그림을 빨리 맞힐수록 점수가 커요. <b>점수 합이 높은 사람</b>이 1등.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { solo('race', ses.setup.seed); PZ.race.start(ses); prog(true); },
      onLobby: () => { stop(); S = null; },
      onExit: () => { S = null; home(); } }, code);
  }

  // =====================================================================
  // 📱 돌려 그리기 (폰 한 대 가족 팀전)
  // =====================================================================
  const TEAM = [{ n: '빨강팀', c: '#ff3b6b' }, { n: '파랑팀', c: '#38e8ff' }, { n: '초록팀', c: '#3fe07a' }, { n: '노랑팀', c: '#ffd23f' }];
  const WORDS = {
    1: ['야구공', '방망이', '야구 모자', '홈 플레이트', '우승 깃발', '금메달', '별', '하트', '해', '물병', '아이스크림', '시계', '부캉이', '응원봉', '버스', '달', '우산', '핫도그', '운동장', '선물'],
    2: ['글러브', '트로피', '헬멧', '전광판', '야구화', '야구장', '포수 마스크', '호루라기', '카메라', '왕관', '응원 북', '확성기', '마운드', '심판', '관중석', '더그아웃', '치킨', '피자', '구급상자', '불꽃놀이'],
    3: ['도루', '번트', '홈런', '세이프', '아웃', '슬라이딩', '강속구', '삼진', '만루', '끝내기 안타', '희생 플라이', '헹가래', '파울', '몸에 맞는 공', '병살', '견제구', '우천 취소', '비디오 판독', '사인 미스', '하이파이브']
  };
  const COLS = ['#15204f', '#e0284f', '#1b7fe0', '#14a04a'];
  const FS = { teams: 2, rounds: 3, sec: 60 };
  function famSetup() {
    PZ.hideTitle(); const o = Object.assign({}, FS, PZ.get('fam', {}));
    const opt = (k, vals, fmt) => `<div class="opt">${vals.map(v => `<button class="${o[k] === v ? 'on' : ''}" data-a="famOpt" data-k="${k}" data-v="${v}">${fmt(v)}</button>`).join('')}</div>`;
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-mega.webp)"></div><h2>📱 가족 팀 대결</h2><div class="fam-set">
      <h3>몇 팀?</h3>${opt('teams', [2, 3, 4], v => v + '팀')}<h3>팀마다 몇 번 그릴까요?</h3>${opt('rounds', [3, 5, 7], v => v + '번')}<h3>한 번에 몇 초?</h3>${opt('sec', [45, 60, 90], v => v + '초')}
      <p>폰 한 대를 돌려 가며 해요. 차례인 팀의 <b style="color:var(--gold)">그릴 사람</b>만 제시어를 보고, 같은 팀이 소리 내어 맞혀요. 글자 · 숫자를 쓰면 반칙!</p></div>
      <div class="row"><button class="pz-btn ghost" data-a="home">취소</button><button class="pz-btn hot" data-a="famGo">시작!</button></div>`);
    S = { mode: 'famset', o };
  }
  PZ.on('famOpt', b => { if (!S || S.mode !== 'famset') return; S.o[b.dataset.k] = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
  PZ.on('famGo', () => { if (!S || S.mode !== 'famset') return; PZ.set('fam', S.o); PZ.close(); family(S.o); });
  function family(o) {
    const L = frame('fam', [['차례', 'fRd', '1'], ['남은 시간', 'fTm', String(o.sec)]]);
    const tm = TEAM.slice(0, o.teams);
    L.insertAdjacentHTML('beforeend', `<div class="teams">${tm.map((t, i) => `<div id="fT${i}" style="--tc:${t.c}"><i style="background:${t.c}"></i><span>${t.n}</span><b>0</b></div>`).join('')}</div><div class="wordpop" id="fWord"></div>`);
    P = Pad(110, 352); setT = tbar(468);
    const tl = document.createElement('div'); tl.className = 'tools'; tl.style.top = '482px';
    tl.innerHTML = COLS.map((c, i) => `<button class="cl ${i ? '' : 'on'}" style="background:${c}" data-c="${c}" aria-label="색"></button>`).join('') + '<span class="sp"></span><button class="pz-btn ghost peek" id="fPeek" aria-label="꾹 눌러 제시어 보기">👁</button><button class="pz-btn ghost" data-t="undo" aria-label="되돌리기">↶</button><button class="pz-btn ghost" data-t="clr" aria-label="모두 지우기">🗑</button>';
    tl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S || S.mode !== 'fam') return; if (b.dataset.c) { PZ.sfx.tap(); P.color = b.dataset.c; tl.querySelectorAll('.cl').forEach(x => x.classList.toggle('on', x === b)); } else if (b.dataset.t === 'undo') { PZ.sfx.undo(); P.undo(); } else if (b.dataset.t === 'clr') { PZ.sfx.swish(); P.clear(); } });
    L.append(tl);
    L.insertAdjacentHTML('beforeend', `<div class="big2" style="top:540px"><button class="pz-btn ghost" data-a="fGive" style="flex:.62;font-size:19px">✖ 넘기기</button><button class="pz-btn hot" data-a="fGot" id="fGot">✔ 맞혔다!</button></div><div class="hint" id="fHint" style="top:606px"></div>`);
    // 👁 꾹 누르는 동안만 제시어
    const pk = $('#fPeek'), wp = $('#fWord');
    const on = e => { e.preventDefault(); if (!S || S.phase !== 'draw') return; wp.innerHTML = `${PZ.esc(S.word.w)}<small>그리는 사람만 봐요!</small>`; wp.classList.add('on'); pk.classList.add('on'); };
    const off = () => { wp.classList.remove('on'); pk.classList.remove('on'); };
    pk.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => pk.addEventListener(k, off));
    S = { mode: 'fam', o, tm, sc: tm.map(() => 0), turn: 0, rd: 1, used: new Set(), phase: 'cover', r: PZ.mkRnd(PZ.seed()), pauseAt: 0, log: [] };
    PZ.awake(true); cover();
  }
  function famScore() { S.tm.forEach((t, i) => { const d = $('#fT' + i); d.querySelector('b').textContent = S.sc[i]; d.classList.toggle('on', i === S.turn); }); chip('fRd', `${Math.min(S.o.rounds, S.rd)}/${S.o.rounds}`); }
  function cover() {
    stop(); S.phase = 'cover'; P.on = false; P.clear(); setT(1); chip('fTm', S.o.sec); famScore();
    const t = S.tm[S.turn];
    P.cover(`<b style="color:${t.c}">${t.n} 차례!</b><p><b style="font:inherit;color:#fff">그릴 사람 한 명</b>만 화면을 보고<br>나머지는 눈을 감아요 🙈</p><button class="pz-btn hot" data-a="fPeekW" style="margin-top:10px;width:220px">제시어 보기</button>`);
    $('#fHint').innerHTML = '같은 팀은 <b>소리 내어</b> 외쳐요!'; $('#fGot').disabled = true;
  }
  PZ.on('fPeekW', () => {
    if (!S || S.phase !== 'cover') return;
    const pick = lv => { let a = WORDS[lv].filter(w => !S.used.has(w)); if (!a.length) a = WORDS[lv]; return a[Math.floor(S.r() * a.length)]; };
    S.opts = [1, 2, 3].map(lv => ({ lv, w: pick(lv) }));
    PZ.modal(`<h2>무엇을 그릴까요?</h2><p>하나를 고르면 바로 ${S.o.sec}초 시작!</p><div class="word3">${S.opts.map((o, i) => `<button data-a="fPick" data-i="${i}">${PZ.esc(o.w)} <em>${['', '쉬움', '보통', '어려움'][o.lv]}</em><small>${'⚾'.repeat(o.lv)} ${o.lv}점</small></button>`).join('')}</div>
      <p style="font-size:13.5px;color:var(--sub);margin-top:10px">그리다 잊으면 👁 를 꾹 눌러 다시 봐요. 글자 · 숫자는 반칙!</p>`);
  });
  PZ.on('fPick', b => {
    if (!S || !S.opts) return; const o = S.opts[+b.dataset.i]; S.word = o; S.used.add(o.w); PZ.close();
    S.phase = 'draw'; P.cover(''); P.on = true; P.clear(); PZ.sfx.coin(); $('#fGot').disabled = false;
    $('#fHint').innerHTML = `${o.lv}점짜리 그림 · 맞히면 그린 사람이 <b>「맞혔다!」</b>`;
    const lim = S.o.sec * 1000, s0 = S;
    stopLoop = loop(ms => { if (S !== s0) return false; const left = lim - ms; setT(left / lim); chip('fTm', Math.max(0, Math.ceil(left / 1000))); if (left < 10000 && Math.ceil(left / 1000) !== S.lastT) { S.lastT = Math.ceil(left / 1000); PZ.sfx.tick(); } if (left <= 0) { famEnd(false, true); return false; } });
  });
  function famEnd(ok, timeUp) {
    if (!S || S.phase !== 'draw') return; stop(); S.phase = 'end'; P.on = false; $('#fGot').disabled = true;
    const t = S.tm[S.turn];
    if (ok) { S.sc[S.turn] += S.word.lv; PZ.sfx.win(); PZ.fx.confetti(60); PZ.banner(`+${S.word.lv}점!`, `${t.n} 「${S.word.w}」 정답`, 1500); }
    else { PZ.sfx.lose(); PZ.banner(timeUp ? '시간 끝!' : '넘겼어요', `정답은 「${S.word.w}」`, 1500); }
    famScore(); const s0 = S;
    // [D49] 멈춤 창이 떠 있으면 풀릴 때까지 기다림 (전엔 「폰을 넘겨요」가 멈춤 창을 덮어써서 다음 차례 그림판이 숨고 시간이 안 갔음)
    const pass = () => {
      if (S !== s0) return; if (S.pauseAt) return void setTimeout(pass, 150);
      S.turn = (S.turn + 1) % S.tm.length; if (S.turn === 0) S.rd++;
      if (S.rd > S.o.rounds) return famResult();
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-cheer.webp)"></div><h2>폰을 넘겨요!</h2><p><b style="color:${S.tm[S.turn].c}">${S.tm[S.turn].n}</b>에게 폰을 주세요</p><div class="row"><button class="pz-btn hot" data-a="fNext">받았어요</button></div>`);
    };
    setTimeout(pass, 1600);
  }
  PZ.on('fNext', () => { PZ.close(); if (S && S.mode === 'fam') cover(); });
  PZ.on('fGot', () => S && S.mode === 'fam' && famEnd(true));
  PZ.on('fGive', () => S && S.mode === 'fam' && famEnd(false));
  function famResult() {
    S.over = true; PZ.awake(false); const rk = S.tm.map((t, i) => ({ ...t, s: S.sc[i] })).sort((a, b) => b.s - a.s), tie = rk[1] && rk[0].s === rk[1].s;
    PZ.fx.confetti(); PZ.cheer(.4); PZ.sfx.win();
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/bk-win.webp)"></div><h2>${tie ? '비겼어요!' : rk[0].n + ' 승리!'}</h2><ol>${rk.map((t, i) => `<li><em>${i + 1}</em><span style="color:${t.c}">${t.n}</span><b>${t.s}점</b></li>`).join('')}</ol>
      <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="famAgain">한 판 더</button></div>`);
  }
  PZ.on('famAgain', () => { PZ.close(); family(PZ.get('fam', FS)); });

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['▶ <b>혼자 하기</b>: 부캉이가 스케치북에 한 줄씩 그림을 그려요. 알겠으면 4개 보기 중 <b>바로 톡!</b>', '빨리 맞힐수록 점수가 커요 (100점부터 줄어요). 틀리면 그 문제 점수가 반으로.', '10문제 합계로 🏆 팀 순위, 🤝 친구랑은 <b>같은 10문제</b>로 대결!', '📱 <b>가족 팀 대결</b>: 폰 한 대를 돌려 가며 한 명이 그리고 같은 팀이 소리 내어 맞혀요. 쉬움 1점 · 보통 2점 · 어려움 3점'];
  function home() {
    stop(); const g = $('#game'); if (g) g.remove(); S = null; PZ.close(); PZ.coachOff(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0);
    PZ.title({ key: 'assets/key.webp', en: 'DOODLE SIGN', ko: '그림 사인 맞히기',
      desc: '부캉이가 그리는 그림을 <b>빨리</b> 맞혀요!<br>가족끼리는 폰 한 대로 그림 팀 대결', best: b ? `내 최고 <b>${PZ.fmt(b)}</b>점` : '',
      onSolo: () => solo('solo'), onVs: () => netOpen(''), onHow: () => PZ.how(HOW) });
    const m = $('.pz-title .main'); if (m) m.insertAdjacentHTML('afterend', '<button class="pz-btn gold" data-a="family" style="font-size:20px">📱 폰 한 대로 가족 팀 대결</button>');
  }
  PZ.on('family', () => famSetup());
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S) return; const net = PZ.net.on();
    if (!net && !S.pauseAt) S.pauseAt = PZ.now();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '대결 중이에요. 나가면 대결이 끝나요.' : '그림과 시간이 같이 멈췄어요.'}</p><div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '대결 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
    if (!net && P && (S.mode === 'fam' || S.mode === 'solo')) P.el.style.visibility = 'hidden';   // [D49] 혼자 하기도 멈춘 동안 그림을 숨김 (멈춰 놓고 그림을 오래 보면 순위가 불공평)
  });
  PZ.on('resume', () => { PZ.close(); if (S) S.pauseAt = 0; if (P) P.el.style.visibility = ''; });
  function onBack() {
    if (PZ.isOpen()) { if (S && S.pauseAt) PZ.ACT.resume(); else if (S && S.mode === 'famset') home(); else PZ.close(); return true; }
    if (S && !S.over && (S.mode === 'solo' || S.mode === 'race' || S.mode === 'fam')) { PZ.ACT.pause(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo === '2') {
    PZ.hideTitle(); family({ teams: 3, rounds: 3, sec: 60 }); S.sc = [3, 2, 1]; S.turn = 1; S.rd = 2; famScore(); S.word = { w: '야구 모자', lv: 1 }; S.phase = 'draw'; P.cover(''); P.on = true; $('#fGot').disabled = false;
    $('#fHint').innerHTML = '1점짜리 그림 · 맞히면 그린 사람이 <b>「맞혔다!」</b>'; setT(.58); chip('fTm', '35');
    const r = PZ.mkRnd(5); P.strokes = P.prep('cap', r, 1.4).map((s, i) => ({ ...s, c: i === 1 ? COLS[2] : COLS[1] })); P.strokes.push(...P.prep('ball', r, 1.2).map(s => ({ ...s, p: s.p.map(([x, y]) => [x * .32 + 214, y * .32 + 236]), c: COLS[0], w: 4 }))); P.render();
  } else if (PZ.demo) {
    PZ.hideTitle(); PZ.set('tut', 1); solo('solo', 12); stop(); S.q = 3; S.sc = 248; chip('cSc', 248); chip('cQ', `4/${N}`); S.key = 'trophy'; $('#cQn').innerHTML = '<b>4번째 그림</b>보통';
    $('#cCho').innerHTML = choices(PZ.mkRnd(3), 'trophy').map(k => `<button class="pz-btn" data-k="${k}">${DR[k].ko}</button>`).join(''); P.partial(P.prep('trophy', PZ.mkRnd(2), .8).map(s => ({ ...s, c: '#15204f' })), .56); setT(.6); $('#cPts').innerHTML = '64<small>지금 맞히면</small>'; $('#cOwl').className = 'owl draw'; $('#cHint').textContent = '알겠으면 바로 톡!';
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__dd = { get S() { return S; }, get P() { return P; }, DR, solo, family, home };
})();
