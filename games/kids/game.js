// [D40-02] 꼬마 놀이터 (games/kids/game.js) — 3~4세 동생용 미니게임 5가지 모음
//   놀이터(고르는 화면) → 🎈 공 톡톡 · 🧺 색깔 바구니 · 🙈 부캉이 까꿍 · ⚾ 뻥! 홈런 · 🧩 그림자 짝꿍
//   유아용 약속: 글 없이 그림 · 목소리(기기의 읽어 주기 목소리, 없으면 말풍선만), 큰 터치, 실패 · 시간 제한 · 점수 · 순위 없음
//   🏠는 어른이 1.2초 꾹 (게임 → 놀이터 → 게임 목록), 10분 놀면 「부캉이도 쉬어요」 (어른이 꾹 눌러야 더 놀기)
//   순위 · 대결이 없어 서버(GR_GAMES)는 바꿀 것 없음. 주소: ?g=pop|basket|peek|homerun|shadow 바로 들어가기, ?demo=1 · 2 캡처용, ?rest=초 쉬는 시간 시험
(function () {
  'use strict';
  const QS = PZ.QS, DEMO = PZ.demo;
  const IT = '../blocks/assets/items/', BL = '../bubble/assets/balls/', CR = '../crossing/assets/', RC = '../numbase/assets/';
  const DAY = '../bubble/assets/bg/day.jpg', FIELD = '../catch/assets/a-bg-t.jpg';
  PZ.boot({ id: 'kids', bg: { night: DAY }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), $$ = s => [...ST.querySelectorAll(s)];
  ST.classList.add('kids');
  const R = Math.random, rint = (a, b) => a + Math.floor(R() * (b - a + 1)), pickOne = a => a[Math.floor(R() * a.length)];
  const at = e => PZ.local(e, ST);
  const REST = (+QS.get('rest') || 600) * 1000;   // 10분

  // ---------- 목소리 (기기의 읽어 주기 · 목소리 끄기 가능) ----------
  const said = [];
  const voiceOn = () => PZ.opt('voice', true) && PZ.opt('snd', true);
  const TTS = (() => {
    const ok = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window; let voice = null;
    const pick = () => { try { voice = speechSynthesis.getVoices().find(v => /^ko([-_]|$)/i.test(v.lang)) || null; } catch (e) {} };
    if (ok) { pick(); try { speechSynthesis.addEventListener('voiceschanged', pick); } catch (e) {} }
    const f = t => {
      said.push(t);
      if (!ok || !voiceOn()) return;
      try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; if (voice) u.voice = voice; u.rate = 1; u.pitch = 1.35; speechSynthesis.speak(u); } catch (e) {}
    };
    f.stop = () => { try { ok && speechSynthesis.cancel(); } catch (e) {} };
    return f;
  })();
  let sayT = 0;
  function say(t, o = {}) {
    const el = $('#kSay');
    if (el && !o.nobub) { el.innerHTML = o.html || PZ.esc(t); el.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => el.classList.remove('on'), o.ms || Math.max(1500, t.length * 150)); }
    if (!o.mute) TTS(t);
  }
  const NOTE = [523, 587, 659, 784, 880, 1046, 1175];
  const chime = i => { PZ.tone(NOTE[i % 7], .16, 'triangle', .09); PZ.tone(NOTE[i % 7] * 2, .1, 'sine', .03, 0, .04); };
  const yay = () => [0, 2, 4, 5].forEach((n, i) => PZ.tone(NOTE[n], .14, 'triangle', .08, 0, i * .09));
  const boing = () => { PZ.tone(330, .22, 'sine', .1, -160); PZ.tone(250, .18, 'sine', .06, 120, .14); };
  const twinkle = p => { PZ.fx.sparks(p.x, p.y, 8, ['#fff', '#ffd23f', '#8fd3ff']); PZ.tone(1320 + R() * 400, .05, 'sine', .04); };

  // ---------- 한 화면(놀이터 또는 게임 하나)의 시간표: 나가면 남은 일을 모두 멈춤 ----------
  let SES = null;
  function session() {
    const s = { on: true, ts: [] };
    s.later = (f, ms) => { const id = setTimeout(() => { if (s.on) f(); }, ms); s.ts.push(id); return id; };
    s.wait = ms => new Promise(r => s.later(r, ms));   // 나가면 끝까지 안 풀림 → 뒤 코드가 멈춤
    s.end = () => { s.on = false; s.ts.forEach(clearTimeout); };
    return s;
  }

  // ---------- 길게 누르기 (어른용) ----------
  function hold(el, done, onShort) {
    let t = 0;
    const stop = () => { clearTimeout(t); el.classList.remove('hold'); };
    el.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); el.classList.add('hold'); t = setTimeout(() => { stop(); done(); }, 1200); });
    el.addEventListener('pointerup', e => { e.stopPropagation(); if (el.classList.contains('hold')) { stop(); onShort && onShort(); } });
    el.addEventListener('pointerleave', stop); el.addEventListener('pointercancel', stop);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  const HOME_SVG = '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/></svg>';

  // ---------- 게임 5가지 ----------
  const G = [
    { id: 'pop', ko: '공 톡톡', icon: '🎈', age: '3세~', c: '#ff8a5c', bg: DAY, hero: CR + 'bk-cheer.webp', run: Pop, hello: '공을 톡 쳐 봐!',
      tile: `<div class="pic" style="background-image:url(${BL}red.webp),url(${BL}blue.webp),url(${BL}yellow.webp);background-size:46%,40%,36%;background-position:22% 80%,72% 18%,88% 92%"></div>` },
    { id: 'basket', ko: '색깔 바구니', icon: '🧺', age: '3세~', c: '#4fc36a', bg: FIELD, hero: CR + 'bk-win.webp', run: Basket, hello: '같은 색 바구니에 쏙!',
      tile: `<div class="pic"><div class="mb"></div><div class="shd" style="left:30%;top:0;width:40%;height:52%;background-image:url(${BL}red.webp);animation:kBob 1.4s ease-in-out infinite"></div></div>` },
    { id: 'peek', ko: '부캉이 까꿍', icon: '🙈', age: '3세~', c: '#a77bff', bg: FIELD, hero: '../catch/assets/bk-peek.webp', run: Peek, hello: '부캉이를 찾아 줘!',
      tile: `<div class="pic" style="background-image:url(${IT}cap.webp),url(../catch/assets/bk-peek.webp);background-size:auto 56%,auto 100%;background-position:50% 100%,50% 0%"></div>` },
    { id: 'homerun', ko: '뻥! 홈런', icon: '⚾', age: '4세~', c: '#2f8bff', bg: DAY, hero: '../brick/assets/bk-swing.webp', run: Homer, hello: '공이 오면 톡!',
      tile: `<div class="pic" style="background-image:url(${CR}ball.webp),url(../brick/assets/bk-swing.webp);background-size:26%,auto 100%;background-position:90% 30%,30% 100%"></div>` },
    { id: 'shadow', ko: '그림자 짝꿍', icon: '🧩', age: '4세~', c: '#ffb321', bg: FIELD, hero: CR + 'bk-idle.webp', run: Shadow, hello: '같은 모양을 찾아 줘!',
      tile: `<div class="pic"><div class="shd" style="left:44%;top:2%;width:52%;height:90%;background-image:url(${IT}glove.webp);filter:brightness(0) opacity(.3)"></div><div class="shd" style="left:6%;top:10%;width:50%;height:88%;background-image:url(${IT}glove.webp)"></div></div>` }
  ];
  const byId = id => G.find(g => g.id === id);

  // ---------- 화면 틀 ----------
  let cur = null, played = 0, lastTick = PZ.now();
  function screen(cls) {
    if (SES) SES.end(); TTS.stop(); clearTimeout(sayT);
    $$('.k-scr, .k-start').forEach(x => x.remove()); PZ.close();
    SES = session();
    const L = document.createElement('div'); L.className = 'pz-layer k-scr ' + cls; L.id = 'game';
    ST.insertBefore(L, $('.pz-fx'));
    return L;
  }
  function hub() {
    cur = null; PZ.awake(false); PZ.setBg(DAY);
    const L = screen('hub');
    L.innerHTML = `<div class="pz-top"><button class="k-home" id="kHome" aria-label="어른이 길게 누르면 게임 목록으로">🏠${HOME_SVG}</button><div class="tt"><small>KIDS PLAYGROUND</small><b>꼬마 놀이터</b></div></div>
      <div class="hero"><div class="bk"></div><h1>꼬마 놀이터</h1><p>3~4세 동생용 놀이 5가지<br>그림을 톡 누르면 시작해요</p></div>
      <div class="tiles">${G.map((g, i) => `<button class="tile" data-g="${g.id}" style="--c:${g.c};animation-delay:${i * 60}ms" aria-label="${g.ko}">${g.tile}<b>${g.ko}</b><span class="age">${g.age}</span></button>`).join('')}
        <div class="set"><button id="kSnd"></button><button id="kVoice"></button><small>🏠는 어른이 꾹 눌러요</small></div></div>
      <div class="k-say" id="kSay"></div>`;
    hold($('#kHome'), () => { location.href = '../'; }, () => say('어른이 길게 누르면 나가요', { mute: true }));
    $$('.hub .tile').forEach(b => b.addEventListener('click', () => { PZ.sfx.ok(); go(byId(b.dataset.g)); }));
    const lab = () => { $('#kSnd').textContent = PZ.opt('snd', true) ? '🔊 소리 켜짐' : '🔇 소리 꺼짐'; $('#kVoice').textContent = PZ.opt('voice', true) ? '🗣 목소리 켜짐' : '🤐 목소리 꺼짐'; };
    $('#kSnd').addEventListener('click', () => { PZ.setOpt('snd', !PZ.opt('snd', true)); lab(); PZ.sfx.tap(); });
    $('#kVoice').addEventListener('click', () => { PZ.setOpt('voice', !PZ.opt('voice', true)); lab(); if (PZ.opt('voice', true)) say('목소리 켰어요!'); });
    lab();
  }
  function go(g, cold) {
    cur = g; PZ.setBg(g.bg); PZ.awake(true);
    const L = screen('g-' + g.id);
    L.innerHTML = `<div class="pz-top"><button class="k-home" id="kHome" aria-label="어른이 길게 누르면 놀이터로">🏠${HOME_SVG}</button><div class="tt"><small>꼬마 놀이터</small><b>${g.icon} ${g.ko}</b></div></div>
      <div class="pz-layer" id="kF"></div><div class="k-say" id="kSay"></div><div class="k-party" id="kParty"></div>`;
    hold($('#kHome'), hub, () => say('어른이 길게 누르면 놀이터로 가요', { mute: true }));
    const run = () => { g.run($('#kF'), SES); if (!DEMO) say(g.hello); };
    if (!cold || DEMO) { run(); return; }
    // 주소로 바로 들어오면 첫 톡(click)으로 소리 · 목소리를 켬 (폰은 그 전엔 소리를 막음)
    const s = document.createElement('div'); s.className = 'k-start';
    s.innerHTML = `<div class="pic" style="background-image:url(${g.hero})"></div><h1>${g.ko}</h1><p>화면 아무 데나 톡!</p><button class="go" aria-label="시작"></button>`;
    ST.append(s); s.addEventListener('click', () => { s.remove(); PZ.sfx.ok(); run(); }, { once: true });
  }
  function stars(n, on) { let el = $('.k-stars'); if (!el) { el = document.createElement('div'); el.className = 'k-stars'; $('#game').append(el); } el.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : ''}">⭐</i>`).join(''); }
  function party(img, line) {
    const p = $('#kParty'); if (!p) return; p.style.backgroundImage = `url(${img})`;
    p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
    PZ.fx.confetti(110); PZ.sfx.win(); PZ.cheer(.3); PZ.vib([30, 40, 30]);
    if (line) say(line);
    SES.later(() => p.classList.remove('on'), 2700);
  }
  function finger(a, b) {
    const f = document.createElement('div'); f.className = 'k-finger'; f.textContent = '👆';
    f.style.left = a.x + 'px'; f.style.top = a.y + 'px'; $('#game').append(f);
    requestAnimationFrame(() => requestAnimationFrame(() => { f.style.left = b.x + 'px'; f.style.top = b.y + 'px'; }));
    setTimeout(() => { f.style.opacity = 0; }, 1500); setTimeout(() => f.remove(), 1800);
  }

  // ---------- 10분 놀면 쉬는 화면 ----------
  setInterval(() => {
    const now = PZ.now(), dt = now - lastTick; lastTick = now;
    if (!cur || document.hidden || $('.k-start')) return;
    played += Math.min(dt, 2000);
    if (played >= REST) { played = 0; rest(); }
  }, 1000);
  function rest() {
    hub();
    const s = document.createElement('div'); s.className = 'k-start';
    s.innerHTML = `<div class="pic" style="background-image:url(${CR}bk-idle.webp)"></div><div class="zz">Z z z</div><h1>부캉이도 쉬어요</h1><p>눈이랑 손가락도 잠깐 쉬어요.<br>물 한 모금 마시고 올까요?</p>
      <button class="k-hold" id="kMore"><svg preserveAspectRatio="none" viewBox="0 0 100 40"><rect x="2" y="2" width="96" height="36" rx="10" ry="10"/></svg>어른이 꾹 누르면 더 놀아요</button>`;
    ST.append(s);
    say('부캉이도 잠깐 쉴게요! 눈을 쉬어 줘요.');
    hold($('#kMore'), () => { s.remove(); PZ.sfx.ok(); });
  }

  // =====================================================================
  // 🎈 공 톡톡 — 떠오르는 색 공을 톡 → 뽁 + 숫자 세기, 10개마다 부캉이 춤
  // =====================================================================
  function Pop(F, X) {
    const L = $('#game');
    L.insertAdjacentHTML('beforeend', `<div class="dots">${'<i></i>'.repeat(10)}</div><div class="cnt"><b id="aN"></b></div>`);
    const COL = [['red', '#ff3b4b'], ['orange', '#ff8a1f'], ['yellow', '#ffd23f'], ['green', '#2fc35a'], ['blue', '#2f6bff'], ['purple', '#a24bff']];
    const NUM = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
    const S = Pop.S = { balls: [], n: 0, busy: false, next: 0, last: PZ.now(), pops: 0 };
    function spawn(y) {
      const gold = R() < .08, ci = rint(0, 5), r = gold ? 50 : rint(48, 58);
      const b = { x0: rint(70, 290), y: y == null ? 640 + r : y, r, v: rint(55, 80), ph: R() * 6, w: .9 + R() * .8, amp: rint(10, 24), ci, gold, x: 0 };
      b.el = document.createElement('div'); b.el.className = 'ball';
      b.el.style.cssText = `width:${r * 2}px;height:${r * 2}px;background-image:url(${gold ? CR + 'gold.webp' : BL + COL[ci][0] + '.webp'})`;
      F.append(b.el); S.balls.push(b); place(b); return b;
    }
    function place(b) { b.x = b.x0 + Math.sin(b.ph) * b.amp; b.el.style.transform = `translate(${b.x - b.r}px,${b.y - b.r}px)`; }
    function loop(now) {
      if (!X.on) return;
      const dt = Math.min(.05, (now - S.last) / 1000); S.last = now;
      for (const b of S.balls) { b.y -= b.v * dt; b.ph += dt * b.w; place(b); }
      S.balls = S.balls.filter(b => { if (b.y < 40 - b.r) { b.el.remove(); return false; } return true; });
      if (now > S.next && S.balls.length < 6) { spawn(); S.next = now + rint(650, 1100); }
      requestAnimationFrame(loop);
    }
    function pop(b) {
      S.balls.splice(S.balls.indexOf(b), 1); b.el.remove(); S.pops++;
      const c = b.gold ? '#ffd23f' : COL[b.ci][1];
      PZ.burst(b.x, b.y, b.r * 2.6); PZ.fx.sparks(b.x, b.y, b.gold ? 40 : 22, [c, '#fff', '#ffd23f']);
      PZ.noise(.07, .06, 1800); chime(b.gold ? 6 : b.ci); if (b.gold) PZ.sfx.coin(); PZ.vib(15);
      if (S.busy) return;
      S.n++; const i = S.n - 1;
      const d = $$('.g-pop .dots i')[i]; d.classList.add('on'); d.style.backgroundImage = `url(${b.gold ? CR + 'gold.webp' : BL + COL[b.ci][0] + '.webp'})`;
      const N = $('#aN'); N.textContent = S.n; N.classList.remove('bump'); void N.offsetWidth; N.classList.add('bump');
      if (S.n < 10) { say(NUM[i], { nobub: true }); return; }
      S.busy = true; say('열! 우와, 최고야!'); party(CR + 'bk-cheer.webp');
      for (let k = 0; k < 4; k++) X.later(() => { spawn().v = 120; }, k * 120);
      X.later(() => { S.n = 0; S.busy = false; N.textContent = ''; $$('.g-pop .dots i').forEach(x => { x.classList.remove('on'); x.style.backgroundImage = ''; }); }, 2800);
    }
    F.addEventListener('pointerdown', e => {
      const p = at(e); let best = null, bd = 1e9;
      for (const b of S.balls) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < b.r + 26 && d < bd) { bd = d; best = b; } }
      if (best) pop(best); else twinkle(p);
    });
    for (let k = 0; k < 4; k++) spawn(260 + k * 95);
    requestAnimationFrame(loop);
    if (DEMO === '1') { [3, 5, 4, 1, 2].forEach(ci => { const b = spawn(500); b.ci = ci; pop(b); }); }
    if (DEMO === '2') { for (let k = 0; k < 10; k++) pop(spawn(400)); }
  }

  // =====================================================================
  // 🧺 색깔 바구니 — 공을 같은 색 바구니에 (끌기 또는 바구니 톡). 색 구분이 어려운 아이를 위해 모양 표시(● ★ ▲ ■)도
  // =====================================================================
  function Basket(F, X) {
    const C = { red: ['빨간', '#ff4d5e', '●'], blue: ['파란', '#3d7bff', '★'], yellow: ['노란', '#ffc61a', '▲'], green: ['초록', '#2fbf5a', '■'] };
    const ORDER = ['red', 'blue', 'yellow', 'green'], PER = 6, HOME = { x: 180, y: 300 };
    const S = Basket.S = { lv: 2, n: 0, cur: null, busy: true, bks: [], hist: [], idle: 0, ball: null, drag: null };
    function lay() {
      F.innerHTML = ''; S.bks = [];
      const n = S.lv, W = n === 2 ? 128 : n === 3 ? 100 : 78, g = n === 2 ? 40 : n === 3 ? 16 : 8, x0 = (360 - (n * W + (n - 1) * g)) / 2, tg = W < 90 ? 46 : 56;
      ORDER.slice(0, n).forEach((k, i) => {
        const b = document.createElement('button'); b.className = 'bk'; b.setAttribute('aria-label', C[k][0] + ' 바구니');
        b.style.cssText = `left:${x0 + i * (W + g)}px;width:${W}px;--c:${C[k][1]}`;
        b.innerHTML = `<div class="tub"><div class="tag" style="width:${tg}px;height:${tg}px;margin-left:${-tg / 2}px;background-image:url(${BL + k}.webp)"><i class="mk">${C[k][2]}</i></div></div><div class="in"></div><div class="rim"></div>`;
        b.addEventListener('pointerdown', e => { e.stopPropagation(); if (!S.drag) choose(b); });
        F.append(b); S.bks.push({ el: b, k, x: x0 + i * (W + g) + W / 2, w: W });
      });
      const bb = document.createElement('div'); bb.className = 'bb'; bb.style.display = 'none'; F.append(bb); S.ball = bb;
      bb.addEventListener('pointerdown', down);
      stars(PER, S.n);
    }
    const setBall = (x, y) => { S.ball.style.left = x + 'px'; S.ball.style.top = y + 'px'; };
    function next() {
      const ks = ORDER.slice(0, S.lv); let k;
      do { k = pickOne(ks); } while (S.hist.length >= 2 && S.hist.slice(-2).every(h => h === k));
      S.hist.push(k); S.cur = k;
      const bb = S.ball; bb.className = 'bb'; bb.style.transform = 'scale(.2)'; bb.style.display = ''; bb.style.backgroundImage = `url(${BL + k}.webp)`; bb.innerHTML = `<i class="mk">${C[k][2]}</i>`; setBall(HOME.x, HOME.y);
      requestAnimationFrame(() => { bb.classList.add('fly'); bb.style.transform = ''; X.later(() => { bb.className = 'bb idle'; S.busy = false; }, 380); });
      PZ.tone(660, .08, 'triangle', .06, 300);
      say(`${C[k][0]} 공! ${C[k][0]} 바구니에 쏙!`, { html: `<img src="${BL + k}.webp"> → 🧺 ${C[k][0]} 바구니에 쏙!` });
      clearTimeout(S.idle); S.idle = X.later(hint, 7000);
    }
    function hint() { if (S.busy) { S.idle = X.later(hint, 3000); return; } const b = S.bks.find(x => x.k === S.cur); b.el.classList.add('glow'); finger({ x: HOME.x, y: HOME.y }, { x: b.x, y: 520 }); X.later(() => b.el.classList.remove('glow'), 1800); S.idle = X.later(hint, 8000); }
    function down(e) {
      if (S.busy) return; e.stopPropagation(); e.preventDefault();
      const bb = S.ball; try { bb.setPointerCapture(e.pointerId); } catch (er) {} const p0 = at(e);
      S.drag = { moved: false }; bb.className = 'bb drag';
      const mv = ev => { const p = at(ev); if (Math.hypot(p.x - p0.x, p.y - p0.y) > 8) S.drag.moved = true; setBall(HOME.x + p.x - p0.x, HOME.y + p.y - p0.y); };
      const up = ev => {
        bb.removeEventListener('pointermove', mv); bb.removeEventListener('pointerup', up); bb.removeEventListener('pointercancel', up);
        const p = at(ev), x = HOME.x + p.x - p0.x, y = HOME.y + p.y - p0.y, moved = S.drag.moved; S.drag = null;
        const hit = S.bks.find(b => Math.abs(x - b.x) < b.w / 2 + 14 && y > 440);
        if (hit) { choose(hit.el, { x, y }); return; }
        bb.className = 'bb fly'; setBall(HOME.x, HOME.y); X.later(() => { if (!S.busy) bb.className = 'bb idle'; }, 400);
        if (!moved) say(`${C[S.cur][0]} 공!`, { html: `<img src="${BL + S.cur}.webp"> ${C[S.cur][0]} 공!` });
      };
      bb.addEventListener('pointermove', mv); bb.addEventListener('pointerup', up); bb.addEventListener('pointercancel', up);
    }
    function choose(el, from) {
      if (S.busy || !S.cur) return; S.busy = true; clearTimeout(S.idle);
      const b = S.bks.find(x => x.el === el), bb = S.ball;
      if (from) setBall(from.x, from.y);
      bb.className = 'bb fly';
      if (b.k === S.cur) {
        setBall(b.x, 500); bb.style.transform = 'scale(.35)';
        X.later(() => {
          bb.style.display = 'none';
          const inn = el.querySelector('.in'), m = document.createElement('img'), cnt = inn.children.length; m.src = BL + b.k + '.webp';
          m.style.left = (8 + (cnt * 23) % Math.max(10, b.w - 50)) + 'px'; m.style.bottom = (Math.floor(cnt / 3) * 6) + 'px'; inn.append(m);
          el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
          PZ.fx.sparks(b.x, 480, 26, [C[b.k][1], '#fff', '#ffd23f']); yay(); PZ.vib(20);
          S.n++; stars(PER, S.n);
          say(`${pickOne(['딩동댕!', '잘했어!', '맞았어!'])} ${C[b.k][0]}색!`);
          X.later(() => {
            if (S.n < PER) { next(); return; }
            party(CR + 'bk-win.webp', '다 넣었다! 최고야!');
            X.later(() => { S.lv = Math.min(4, S.lv + 1); S.n = 0; lay(); X.later(next, 300); }, 2800);
          }, 800);
        }, 380);
      } else {
        setBall(HOME.x + (b.x - HOME.x) * .6, HOME.y + (470 - HOME.y) * .6);
        X.later(() => { boing(); el.classList.remove('wig'); void el.offsetWidth; el.classList.add('wig'); setBall(HOME.x, HOME.y); }, 380);
        const good = S.bks.find(x => x.k === S.cur);
        X.later(() => { good.el.classList.add('glow'); say(`이건 ${C[S.cur][0]} 공이야!`, { html: `이건 <img src="${BL + S.cur}.webp"> ${C[S.cur][0]} 공이야!` }); }, 500);
        X.later(() => { good.el.classList.remove('glow'); bb.className = 'bb idle'; S.busy = false; S.idle = X.later(hint, 7000); }, 1500);
      }
    }
    F.addEventListener('pointerdown', e => twinkle(at(e)));
    if (DEMO === '2') S.lv = 3;
    lay();
    X.later(next, DEMO ? 0 : 500);
    if (DEMO === '2') X.later(() => { S.busy = false; choose(S.bks.find(b => b.k !== S.cur).el); }, 600);
  }

  // =====================================================================
  // 🙈 부캉이 까꿍 — 숨는 걸 보고 물건을 톡, 빈 곳엔 너구리 메롱. 3개 → 4개 → 섞기
  // =====================================================================
  function Peek(F, X) {
    const OBJ = ['cap', 'helmet', 'glove', 'trophy'];
    const POS = { 1: [[84, 350], [276, 350], [180, 505]], 2: [[96, 345], [264, 345], [96, 510], [264, 510]], 3: [[70, 430], [180, 430], [290, 430]] };
    const PER = 3;
    const S = Peek.S = { lv: 1, n: 0, busy: true, objs: [], hide: -1, idle: 0, miss: 0 };
    F.innerHTML = `<div class="bk2" id="cB"></div><div class="peek" id="cP"></div>`;
    const bk = $('#cB'), pk = $('#cP');
    const setP = (el, p) => { el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px'; };
    function lay() {
      $$('.g-peek .obj, .g-peek .shadow').forEach(x => x.remove()); S.objs = [];
      const ps = POS[S.lv], kinds = PZ.shuffle(OBJ.slice(), R).slice(0, ps.length);
      ps.forEach((p, i) => {
        const sh = document.createElement('div'); sh.className = 'shadow'; setP(sh, p); F.append(sh);
        const o = document.createElement('button'); o.className = 'obj'; o.style.backgroundImage = `url(${IT + kinds[i]}.webp)`; setP(o, p);
        o.addEventListener('pointerdown', e => { e.stopPropagation(); tap(i); });
        F.append(o); S.objs.push({ el: o, sh, p: p.slice() });
      });
      stars(PER, S.n);
    }
    async function round() {
      S.busy = true; S.miss = 0; clearTimeout(S.idle);
      S.hide = rint(0, S.objs.length - 1);
      bk.style.transition = 'none'; bk.style.backgroundImage = `url(${CR}bk-idle.webp)`; bk.style.opacity = 1; bk.style.transform = 'scale(.3)'; bk.style.zIndex = 35; setP(bk, [180, 205]);
      void bk.offsetWidth; bk.style.transition = ''; bk.style.transform = 'none';
      say('부캉이가 숨는대! 잘 봐!'); PZ.tone(523, .1, 'triangle', .07); PZ.tone(784, .14, 'triangle', .07, 0, .1);
      await X.wait(DEMO ? 300 : 1500);
      const o = S.objs[S.hide];
      bk.style.zIndex = 20; setP(bk, o.p); bk.style.transform = 'scale(.5)'; PZ.sfx.swish();
      await X.wait(750); bk.style.opacity = 0; o.el.classList.add('wig'); X.later(() => o.el.classList.remove('wig'), 1100); PZ.tone(880, .06, 'sine', .05);
      await X.wait(900);
      if (S.lv === 3) {
        for (let k = 0; k < 2; k++) {
          let a = rint(0, 2), b = rint(0, 1); if (b >= a) b++;
          const A2 = S.objs[a], B2 = S.objs[b], t = A2.p; A2.p = B2.p; B2.p = t;
          [A2, B2].forEach(x => { setP(x.el, x.p); setP(x.sh, x.p); });
          PZ.sfx.swish(); await X.wait(900);
        }
      }
      say('부캉이 어디 있지?'); S.busy = false;
      S.idle = X.later(hint, 7000);
    }
    function hint() { if (S.busy) return; const o = S.objs[S.hide]; o.el.classList.add('wig'); PZ.tone(1046, .06, 'square', .03); PZ.tone(1318, .06, 'square', .03, 0, .1); X.later(() => o.el.classList.remove('wig'), 1100); S.idle = X.later(hint, 6000); }
    async function tap(i) {
      if (S.busy) return; S.busy = true; clearTimeout(S.idle);
      const o = S.objs[i]; o.el.classList.add('up'); PZ.tone(600, .1, 'triangle', .06, 400);
      setP(pk, o.p);
      if (i === S.hide) {
        pk.style.backgroundImage = 'url(../catch/assets/bk-peek.webp)'; pk.style.width = pk.style.height = '130px'; pk.style.marginLeft = '-65px';
        pk.classList.add('on'); say('까꿍! 찾았다!');
        PZ.fx.sparks(o.p[0], o.p[1] - 20, 34); yay(); PZ.vib([20, 30, 20]);
        S.n++; stars(PER, S.n);
        await X.wait(1900);
        pk.classList.remove('on'); o.el.classList.remove('up');
        if (S.n >= PER) {
          party(CR + 'bk-win.webp', '다 찾았다! 최고야!'); await X.wait(2900);
          S.lv = Math.min(3, S.lv + 1); S.n = 0; lay();
        }
        await X.wait(300); round();
      } else {
        const rac = S.miss++ % 2 === 0;
        pk.style.backgroundImage = `url(${rac ? RC + 'rac-laugh.webp' : CR + 'ball.webp'})`; pk.style.width = pk.style.height = rac ? '150px' : '80px'; pk.style.marginLeft = rac ? '-75px' : '-40px';
        pk.classList.add('on'); boing();
        say(rac ? '너구리였네! 메롱~' : '여긴 공이네!');
        await X.wait(1100);
        pk.classList.remove('on'); o.el.classList.remove('up');
        await X.wait(250); S.busy = false; S.idle = X.later(hint, 6000);
      }
    }
    F.addEventListener('pointerdown', e => twinkle(at(e)));
    if (DEMO === '2') S.lv = 2;
    lay();
    round().then(() => { if (DEMO === '2') tap(S.hide); });
  }

  // =====================================================================
  // ⚾ 뻥! 홈런 — 너구리가 천천히 던진 공이 오면 화면 아무 데나 톡. 두 번 놓치면 느린 공 + 「지금!」 동그라미
  // =====================================================================
  function Homer(F, X) {
    const L = $('#game');
    L.insertAdjacentHTML('beforeend', `<div class="pit" id="dP"></div><div class="ring" id="dR"></div><div class="ball2" id="dB"></div><div class="bat" id="dK"></div><div class="arc" id="dA"></div><div class="hr" id="dH">홈런!</div>`);
    const P0 = { x: 182, y: 300, s: .12 }, P1 = { x: 222, y: 520, s: 1.2 }, PER = 5;
    const S = Homer.S = { st: 'idle', p: 0, t0: 0, T: 1900, hit0: .55, miss: 0, n: 0, swingAt: 0, help: false };
    const pit = $('#dP'), ball = $('#dB'), bat = $('#dK'), ring = $('#dR'), hr = $('#dH');
    pit.style.backgroundImage = `url(${RC}rac-idle.webp)`; bat.style.backgroundImage = 'url(../brick/assets/bk-swing.webp)';
    ball.style.display = 'none'; ring.style.left = P1.x + 'px'; ring.style.top = P1.y + 'px';
    const lerp = (a, b, k) => a + (b - a) * k;
    const put = (x, y, s, r = 0) => { ball.style.transform = `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`; };
    async function pitch() {
      S.st = 'wind'; pit.style.backgroundImage = `url(${RC}rac-laugh.webp)`;
      S.help = S.miss >= 2; S.T = S.help ? 2700 : 1900; S.hit0 = S.help ? .45 : .55;
      ring.classList.toggle('on', S.help); ring.classList.remove('now');
      await X.wait(DEMO ? 100 : 750);
      pit.style.backgroundImage = `url(${RC}rac-idle.webp)`; PZ.sfx.swish();
      S.st = 'fly'; S.t0 = PZ.now(); ball.style.display = ''; put(P0.x, P0.y, P0.s);
      requestAnimationFrame(fly);
    }
    function fly(now) {
      if (!X.on || S.st !== 'fly') return;
      const p = S.p = Math.min(1.15, (now - S.t0) / S.T), k = Math.pow(p, 1.5);
      put(lerp(P0.x, P1.x, k), lerp(P0.y, P1.y, k), lerp(P0.s, P1.s, Math.pow(p, 1.7)), p * 400);
      if (S.help && p >= S.hit0) ring.classList.add('now');
      if (p >= 1.15) { pass(); return; }
      requestAnimationFrame(fly);
    }
    function swing() {
      const now = PZ.now(); if (now - S.swingAt < 260) return; S.swingAt = now;
      bat.classList.remove('sw'); void bat.offsetWidth; bat.classList.add('sw');
      const a = $('#dA'); a.classList.remove('on'); void a.offsetWidth; a.classList.add('on');
      PZ.noise(.14, .06, 2600);
      if (S.st === 'fly' && S.p >= S.hit0) hit();
    }
    function hit() {
      S.st = 'hit'; S.miss = 0; ring.classList.remove('on', 'now');
      const k = Math.pow(Math.min(S.p, 1), 1.5), x0 = lerp(P0.x, P1.x, k), y0 = lerp(P0.y, P1.y, k), s0 = lerp(P0.s, P1.s, Math.pow(S.p, 1.7));
      const x1 = 180 + rint(-90, 90), t0 = PZ.now();
      PZ.tone(150, .12, 'square', .1, -60); PZ.noise(.1, .1, 900); PZ.fx.sparks(x0, y0, 30, ['#fff', '#ffd23f', '#ff8a1f']); PZ.vib(40);
      (function up(now) {
        if (!X.on) return;
        const t = Math.min(1, (now - t0) / 1100);
        put(lerp(x0, x1, t), lerp(y0, -40, 1 - Math.pow(1 - t, 2)), lerp(s0, .12, t), t * 900);
        if (t < 1) requestAnimationFrame(up); else ball.style.display = 'none';
      })(t0);
      X.later(() => {
        PZ.cheer(.4); hr.classList.add('on'); say('뻥! 홈런!');
        [[90, 150], [270, 130], [180, 90]].forEach(([x, y], i) => X.later(() => { PZ.fx.sparks(x, y, 40); PZ.fx.ring(x, y, ['#ffd23f', '#ff3b6b', '#38e8ff'][i]); PZ.noise(.2, .06, 400); }, i * 220));
        S.n++; stars(PER, S.n);
      }, 650);
      X.later(() => {
        hr.classList.remove('on');
        if (S.n >= PER) { party(CR + 'bk-win.webp', '홈런왕! 최고야!'); X.later(() => { S.n = 0; stars(PER, 0); pitch(); }, 3000); }
        else pitch();
      }, 2300);
    }
    function pass() {
      S.st = 'pass'; ball.style.display = 'none'; S.miss++;
      PZ.tone(120, .1, 'sine', .12, -30); PZ.noise(.05, .06, 300);
      say(S.miss >= 2 ? '천천히 던져 줄게! 공이 오면 톡!' : '괜찮아! 다시!');
      X.later(pitch, 1400);
    }
    F.addEventListener('pointerdown', e => { e.preventDefault(); swing(); });
    stars(PER, 0);
    if (DEMO === '1') { S.miss = 2; pitch(); X.later(() => { S.st = 'demo'; }, 100 + 2700 * .62); return; }
    if (DEMO === '2') { S.n = 2; stars(PER, 2); pitch(); X.later(swing, 100 + 1900 * .7); return; }
    X.later(pitch, 900);
  }

  // =====================================================================
  // 🧩 그림자 짝꿍 — 야구 물건을 같은 모양 그림자에 (끌기 또는 톡 → 톡), 맞히면 이름을 말해 줌
  // =====================================================================
  function Shadow(F, X) {
    F.innerHTML = '<div class="shelf"></div><div class="floor"></div>';
    const NM = { ball: '야구공', bat: '방망이', cap: '모자', glove: '글러브', helmet: '헬멧', trophy: '트로피', medal: '메달', megaphone: '확성기', plate: '홈 베이스' };
    const POS = { 3: { sh: [[70, 255], [180, 255], [290, 255]], it: [[70, 505], [180, 505], [290, 505]], sz: 96 },
      4: { sh: [[110, 200], [250, 200], [110, 312], [250, 312]], it: [[100, 455], [260, 455], [100, 560], [260, 560]], sz: 92 } };
    const S = Shadow.S = { r: 0, sh: [], it: [], sel: null, busy: false, done: 0, idle: 0 };
    function pickSet(n) { let ks; do { ks = PZ.shuffle(Object.keys(NM), R).slice(0, n); } while (ks.includes('cap') && ks.includes('helmet')); return ks; }
    function place(el, p, sz) { el.style.left = (p[0] - sz / 2) + 'px'; el.style.top = (p[1] - sz / 2) + 'px'; el.style.width = el.style.height = sz + 'px'; }
    function round() {
      $$('.g-shadow .sh, .g-shadow .it').forEach(x => x.remove()); S.sel = null; S.done = 0; S.busy = false;
      const n = S.r < 2 ? 3 : 4, P = POS[n], ks = pickSet(n), order = PZ.shuffle(ks.slice(), R);
      S.sh = ks.map((k, i) => {
        const el = document.createElement('div'); el.className = 'sh'; place(el, P.sh[i], P.sz); el.style.backgroundImage = `url(${IT + k}.webp)`; F.append(el);
        const sh = { el, k, p: P.sh[i] };
        el.addEventListener('pointerdown', e => { e.stopPropagation(); if (S.sel && !sh.ok) tryMatch(S.sel, sh); });
        return sh;
      });
      S.it = order.map((k, i) => {
        const el = document.createElement('button'); el.className = 'it'; el.setAttribute('aria-label', NM[k]); place(el, P.it[i], P.sz); el.style.backgroundImage = `url(${IT + k}.webp)`; F.append(el);
        const it = { el, k, home: P.it[i], sz: P.sz };
        el.addEventListener('pointerdown', e => down(e, it));
        return it;
      });
      stars(n, 0);
      clearTimeout(S.idle); S.idle = X.later(hint, 9000);
    }
    function hint() { const it = S.it.find(x => !x.ok); if (!it || S.busy) return; const sh = S.sh.find(s => s.k === it.k); finger({ x: it.home[0], y: it.home[1] }, { x: sh.p[0], y: sh.p[1] }); S.idle = X.later(hint, 9000); }
    function down(e, it) {
      e.stopPropagation(); e.preventDefault(); if (S.busy || it.ok) return;
      clearTimeout(S.idle);
      const el = it.el, p0 = at(e); try { el.setPointerCapture(e.pointerId); } catch (er) {} let moved = false;
      const mv = ev => { const p = at(ev); if (!moved && Math.hypot(p.x - p0.x, p.y - p0.y) > 10) { moved = true; el.classList.remove('back', 'sel'); el.classList.add('drag'); } if (moved) place(el, [it.home[0] + p.x - p0.x, it.home[1] + p.y - p0.y], it.sz); };
      const up = ev => {
        el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        el.classList.remove('drag');
        if (!moved) {   // 톡 → 고르기 (그다음 그림자를 톡)
          $$('.g-shadow .it.sel').forEach(x => x.classList.remove('sel')); el.classList.add('sel'); S.sel = it;
          PZ.tone(880, .06, 'triangle', .06); say(NM[it.k] + '!'); S.idle = X.later(hint, 9000); return;
        }
        const p = at(ev), x = it.home[0] + p.x - p0.x, y = it.home[1] + p.y - p0.y;
        let best = null, bd = 1e9; for (const s of S.sh) { if (s.ok) continue; const d = Math.hypot(s.p[0] - x, s.p[1] - y); if (d < bd) { bd = d; best = s; } }
        if (best && bd < 80) tryMatch(it, best); else { goBack(it); S.idle = X.later(hint, 9000); }
      };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    function goBack(it) { it.el.classList.add('back'); place(it.el, it.home, it.sz); X.later(() => it.el.classList.remove('back'), 360); }
    function tryMatch(it, sh) {
      it.el.classList.remove('sel'); S.sel = null; clearTimeout(S.idle);
      if (it.k === sh.k) {
        it.ok = sh.ok = true; it.el.classList.add('back'); place(it.el, sh.p, it.sz);
        X.later(() => { it.el.classList.add('done'); sh.el.classList.add('done'); PZ.fx.sparks(sh.p[0], sh.p[1], 26); }, 340);
        chime(S.done + 2); PZ.tone(NOTE[(S.done + 4) % 7], .16, 'triangle', .07, 0, .1); PZ.vib(20);
        S.done++; stars(S.sh.length, S.done);
        say(`${NM[it.k]}!`, { html: `<img src="${IT + it.k}.webp"> ${NM[it.k]}!` });
        if (S.done >= S.sh.length) { S.busy = true; X.later(() => party(CR + 'bk-cheer.webp', '다 찾았다! 최고야!'), 700); X.later(() => { S.r++; round(); }, 3600); }
        else S.idle = X.later(hint, 9000);
      } else {
        goBack(it); boing();
        const good = S.sh.find(s => s.k === it.k); good.el.classList.remove('wig'); void good.el.offsetWidth; good.el.classList.add('wig');
        say(`${NM[it.k]} 그림자는 어디 있을까?`);
        S.idle = X.later(hint, 9000);
      }
    }
    F.addEventListener('pointerdown', e => twinkle(at(e)));
    round();
    if (DEMO === '1') { const it = S.it[0]; tryMatch(it, S.sh.find(s => s.k === it.k)); X.later(() => { const i2 = S.it.find(x => !x.ok); place(i2.el, [i2.home[0] + 30, i2.home[1] - 120], i2.sz); i2.el.classList.add('drag'); }, 500); }
    if (DEMO === '2') S.it.forEach(it => tryMatch(it, S.sh.find(s => s.k === it.k)));
  }

  // ---------- 시작 ----------
  function onBack() { if (PZ.isOpen()) { PZ.close(); return true; } if (cur) { hub(); return true; } return false; }
  const first = byId(QS.get('g'));
  if (first) go(first, true); else hub();
  window.__kd = { said, G, Pop, Basket, Peek, Homer, Shadow, hub, go: id => go(byId(id)), get cur() { return cur && cur.id; }, get played() { return played; } };
})();
