// [D35-02] 퍼즐 · 두뇌 게임 공통 모듈 (games/pzkit/pzkit.js)
//   숫자야구 추리왕(numbase) · 주루 한붓그리기(basepath) · 전광판 합 만들기(sumball) 가 함께 씀
//   · 화면: 360×640 무대를 화면에 맞춰 늘이고 줄임 (폰 세로 · 태블릿 · PC 모두)
//   · 소리: 파일 없이 코드로 만든 효과음 + 관중 함성(../../sfx/cheer.mp3)
//   · 효과: 불꽃 · 색종이 · 흙먼지 (캔버스), 터짐 그림, 큰 띠, 점수 튀어오르기
//   · 순위: ../rank.js (DYRank) · 대결: ../net.js (DYNet) 를 그대로 씀 — 서버 호출은 rank.js 한 곳뿐
//   쓰는 법: PZ.boot({ id, en, ko, ... }) 뒤 PZ.stage 에 게임 화면을 그림
(function () {
  'use strict';
  const QS = new URLSearchParams(location.search);
  const DIR = (document.currentScript && document.currentScript.src || '').replace(/pzkit\.js.*$/, '');
  const PZ = window.PZ = { QS, DIR };
  const $ = (s, r) => (r || PZ.stage).querySelector(s);
  PZ.$ = $;
  PZ.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  PZ.now = () => performance.now();
  PZ.sleep = ms => new Promise(r => setTimeout(r, ms));
  PZ.fmtT = ms => { const s = Math.max(0, ms) / 1000; return s < 60 ? s.toFixed(1) + '초' : Math.floor(s / 60) + '분 ' + String(Math.floor(s % 60)).padStart(2, '0') + '초'; };
  PZ.clock = ms => { const s = Math.floor(Math.max(0, ms) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  PZ.fmt = n => Number(n || 0).toLocaleString('ko-KR');
  PZ.mkRnd = s => { s = s >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  PZ.shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  PZ.seed = () => (+QS.get('seed') || ((Math.random() * 4294967295) >>> 0)) >>> 0;
  PZ.demo = QS.get('demo') || '';
  PZ.vib = ms => { if (!PZ.opt('vib', true)) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  // ---------- 기기 저장 ----------
  let P = 'pz.';
  PZ.get = (k, d) => { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  PZ.set = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {} };
  PZ.opt = (k, d) => { try { const v = localStorage.getItem('pz.opt.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  PZ.setOpt = (k, v) => { try { localStorage.setItem('pz.opt.' + k, JSON.stringify(v)); } catch (e) {} };

  // ---------- 소리 (코드로 만듦) ----------
  let AC = null, master = null;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination); } catch (e) { AC = null; } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function tone(f, d = .08, type = 'triangle', vol = .07, slide = 0, at = 0) {
    if (!PZ.opt('snd', true)) return; const a = ac(); if (!a) return;
    try { const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + .03); } catch (e) {}
  }
  function noise(d = .15, vol = .08, hp = 800, at = 0) {
    if (!PZ.opt('snd', true)) return; const a = ac(); if (!a) return;
    try { const t = a.currentTime + at, n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = a.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(master); s.start(t); } catch (e) {}
  }
  PZ.tone = tone; PZ.noise = noise;
  PZ.sfx = {
    tap: () => tone(700, .05, 'triangle', .06),
    pick: () => { tone(880, .06, 'square', .035); tone(1320, .05, 'triangle', .03, 0, .03); },
    undo: () => tone(420, .07, 'triangle', .05, -120),
    bad: () => { tone(190, .2, 'sawtooth', .05, -70); },
    ok: () => { tone(784, .08, 'square', .04); tone(1175, .14, 'square', .04, 0, .07); },
    coin: () => { tone(988, .06, 'square', .04); tone(1319, .16, 'square', .04, 0, .06); },
    strike: () => { tone(1250, .08, 'square', .04); tone(1660, .1, 'triangle', .03, 0, .05); },
    ball: () => tone(620, .1, 'square', .04),
    out: () => { tone(160, .3, 'sawtooth', .05, -50); noise(.12, .04, 300); },
    swish: () => noise(.18, .06, 2400),
    thud: () => { tone(90, .12, 'sine', .12, -30); noise(.06, .05, 200); },
    step: n => tone(420 + (n || 0) * 38, .05, 'triangle', .045),
    chain: n => tone(500 + (n || 0) * 110, .07, 'square', .03),
    pop: () => { noise(.09, .07, 1500); tone(1400, .08, 'triangle', .04, 400); },
    win: () => [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, .18, 'square', .045, 0, i * .085)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, .24, 'triangle', .06, 0, i * .17)),
    tick: () => tone(1500, .03, 'square', .03),
    alarm: () => { tone(880, .12, 'square', .05); tone(660, .12, 'square', .05, 0, .14); }
  };
  let cheerEl = null;
  PZ.cheer = (vol = .5) => { if (!PZ.opt('snd', true)) return; try { if (!cheerEl) cheerEl = new Audio(DIR + '../../sfx/cheer.mp3'); cheerEl.volume = vol; cheerEl.currentTime = 0; cheerEl.play().catch(() => {}); } catch (e) {} };
  addEventListener('pointerdown', () => ac(), { once: true, capture: true });

  // ---------- 무대 ----------
  function mount() {
    const w = document.createElement('div'); w.id = 'pzWrap';
    w.innerHTML = '<div id="pzScr"><div id="pzStage"><div class="pz-bg"></div><canvas class="pz-fx"></canvas><div class="pz-toast"></div><div class="pz-banner"><b></b><small></small></div><div class="pz-ov"><div class="pz-card"></div></div></div></div>';
    document.body.prepend(w);
    PZ.scr = w.firstChild; PZ.stage = w.querySelector('#pzStage');
    PZ.stage.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = ACT[b.dataset.a]; if (f) { PZ.sfx.tap(); f(b, e); } });
    fx.init(PZ.stage.querySelector('.pz-fx'));
    fit(); addEventListener('resize', fit);
  }
  function fit() {
    const W = innerWidth, H = innerHeight, wide = W / H >= 2 / 3;
    const s = wide ? Math.min((H * .97) / 640, (W * .97) / 360) : Math.min(W / 360, H / 640);
    const sw = wide ? 360 * s : W, sh = wide ? 640 * s : H;
    PZ.scr.style.width = sw + 'px'; PZ.scr.style.height = sh + 'px';
    PZ.stage.style.transform = `translate(${(sw - 360 * s) / 2}px, ${(sh - 640 * s) / 2}px) scale(${s})`;
    PZ.scale = s; fx.resize(s);
  }
  // 화면 좌표 → 요소 안 무대 좌표
  PZ.local = (e, el) => { const r = el.getBoundingClientRect(), s = PZ.scale || 1; return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s }; };
  // 요소 가운데의 무대 좌표
  PZ.center = el => { const r = el.getBoundingClientRect(), s0 = PZ.stage.getBoundingClientRect(), s = PZ.scale || 1; return { x: (r.left + r.width / 2 - s0.left) / s, y: (r.top + r.height / 2 - s0.top) / s }; };
  PZ.setBg = url => { const b = PZ.stage.querySelector('.pz-bg'); b.style.backgroundImage = url ? `url(${url})` : 'none'; };

  // ---------- 알림 ----------
  const ACT = PZ.ACT = {};
  PZ.on = (a, f) => { ACT[a] = f; };
  let toastT = 0, banT = 0;
  PZ.toast = (t, ms = 900, bad) => { const el = $('.pz-toast'); el.textContent = t; el.classList.toggle('bad', !!bad); el.style.fontSize = t.length > 16 ? '17px' : t.length > 11 ? '21px' : ''; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms); };
  PZ.banner = (t, sub = '', ms = 1100) => { const el = $('.pz-banner'); el.querySelector('b').textContent = t; el.querySelector('small').textContent = sub; el.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => el.classList.remove('on'), ms); };
  PZ.pop = (x, y, t, c) => { const p = document.createElement('div'); p.className = 'pz-pop'; p.style.left = x + 'px'; p.style.top = y + 'px'; p.textContent = t; if (c) p.style.color = c; PZ.stage.append(p); setTimeout(() => p.remove(), 1000); };
  PZ.burst = (x, y, size = 120) => { const i = document.createElement('img'); i.className = 'pz-burst'; i.src = DIR + 'assets/burst.webp'; i.style.left = x + 'px'; i.style.top = y + 'px'; i.style.width = size + 'px'; PZ.stage.append(i); setTimeout(() => i.remove(), 600); };
  PZ.shake = el => { el.classList.remove('pz-shake'); void el.offsetWidth; el.classList.add('pz-shake'); };
  PZ.modal = (html, cls) => { const ov = $('.pz-ov'), c = ov.querySelector('.pz-card'); c.className = 'pz-card ' + (cls || ''); c.innerHTML = html; ov.classList.add('on'); };
  PZ.close = () => $('.pz-ov').classList.remove('on');
  PZ.isOpen = () => $('.pz-ov').classList.contains('on');
  PZ.on('close', () => PZ.close());

  // ---------- 효과 (캔버스 입자) ----------
  const fx = PZ.fx = (() => {
    let cv, ctx, parts = [], raf = 0, dpr = 1;
    const COL = ['#ffd23f', '#ff3b6b', '#38e8ff', '#3fe07a', '#ffffff', '#ff8a1f', '#a77bff'];
    function init(c) { cv = c; ctx = c.getContext('2d'); }
    function resize(s) { dpr = Math.min(3, (window.devicePixelRatio || 1) * s); cv.width = 360 * dpr; cv.height = 640 * dpr; }
    function loop() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, 360, 640);
      parts = parts.filter(p => (p.t += 1 / 60) < p.life);
      for (const p of parts) {
        p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        const k = 1 - p.t / p.life; ctx.globalAlpha = Math.min(1, k * 1.6);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        if (p.k === 'conf') { ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
        else if (p.k === 'star') { ctx.fillStyle = p.c; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? p.s * .35 : p.s; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.fill(); }
        else if (p.k === 'dust') { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.s * (1.4 - k * .4)); g.addColorStop(0, p.c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, p.s * (1.4 - k * .4), 0, 7); ctx.fill(); }
        else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(0, 0, p.s * k + .5, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      raf = parts.length ? requestAnimationFrame(loop) : 0;
      if (!raf) ctx.clearRect(0, 0, 360, 640);
    }
    const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const add = p => parts.push(Object.assign({ t: 0, life: 1, g: 0, drag: .96, r: 0, vr: 0, k: 'dot', s: 3, c: '#fff' }, p));
    return {
      init, resize,
      sparks(x, y, n = 18, cols) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 2 + Math.random() * 5; add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .12, life: .5 + Math.random() * .5, s: 2 + Math.random() * 2.5, c: (cols || COL)[i % (cols || COL).length], k: i % 3 ? 'dot' : 'star', vr: .2 }); } go(); },
      confetti(n = 90) { for (let i = 0; i < n; i++) add({ x: 180 + (Math.random() - .5) * 120, y: 300, vx: (Math.random() - .5) * 12, vy: -6 - Math.random() * 9, g: .22, drag: .985, life: 1.8 + Math.random(), s: 6 + Math.random() * 5, c: COL[i % COL.length], k: 'conf', r: Math.random() * 6, vr: (Math.random() - .5) * .4 }); go(); },
      dust(x, y, n = 8, c = 'rgba(214,160,104,.55)') { for (let i = 0; i < n; i++) { const a = Math.PI + (Math.random() - .5) * 2.2; add({ x, y, vx: Math.cos(a) * (1 + Math.random() * 2), vy: Math.sin(a) * (1 + Math.random()) - .4, drag: .93, life: .5 + Math.random() * .4, s: 5 + Math.random() * 6, c, k: 'dust' }); } go(); },
      ring(x, y, c = '#ffd23f') { for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; add({ x, y, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, drag: .9, life: .45, s: 3, c }); } go(); }
    };
  })();

  // ---------- 첫 화면 ----------
  //   o: { key(그림), en, ko, desc, best(글자), onSolo, onVs, onRank, onHow }
  PZ.title = o => {
    let el = $('.pz-title'); if (el) el.remove();
    el = document.createElement('div'); el.className = 'pz-title';
    const snd = PZ.opt('snd', true), night = PZ.isNight();
    el.innerHTML = `<div class="key" style="background-image:url(${o.key})"><a class="pz-ib" href="../" style="left:8px" aria-label="게임 목록">‹</a><button class="pz-ib" data-a="how" style="right:8px" aria-label="하는 법">?</button></div>
      <div class="logo"><small>${PZ.esc(o.en)}</small><b${o.ko.length > 7 ? ' style="font-size:' + Math.floor(310 / o.ko.length) + 'px"' : ''}>${PZ.esc(o.ko)}</b><p>${o.desc}</p></div>
      <div class="menu"><button class="pz-btn hot main" data-a="solo">▶ 혼자 하기</button>
        <div class="two"><button class="pz-btn cy" data-a="vs">🤝 친구랑 대결</button><button class="pz-btn gold" data-a="rank">🏆 순위</button></div>
        ${o.best ? `<div class="best">${o.best}</div>` : ''}
        <div class="opts"><button data-a="optSnd">${snd ? '🔊 소리 켜짐' : '🔇 소리 꺼짐'}</button>${o.dayBg ? `<button data-a="optBg">${night ? '🌙 밤 경기' : '☀️ 낮 경기'}</button>` : ''}<button data-a="how">❓ 하는 법</button></div></div>`;
    PZ.stage.insertBefore(el, $('.pz-fx'));
    PZ.on('solo', () => { el.remove(); PZ.titleOn = false; o.onSolo(); });
    PZ.on('vs', () => o.onVs());
    PZ.on('rank', () => PZ.rank.open());
    PZ.on('how', () => o.onHow());
    PZ.on('optSnd', b => { PZ.setOpt('snd', !PZ.opt('snd', true)); b.textContent = PZ.opt('snd', true) ? '🔊 소리 켜짐' : '🔇 소리 꺼짐'; });
    PZ.on('optBg', b => { PZ.setOpt('night.' + PZ.id, !PZ.isNight()); b.textContent = PZ.isNight() ? '🌙 밤 경기' : '☀️ 낮 경기'; PZ.applyBg(); });
    PZ.titleOn = true;
  };
  PZ.hideTitle = () => { const el = $('.pz-title'); if (el) el.remove(); PZ.titleOn = false; };
  PZ.isNight = () => PZ.opt('night.' + PZ.id, (PZ.cfg.bg || {}).def !== 'day');
  PZ.applyBg = () => { const B = PZ.cfg.bg || {}; PZ.setBg(PZ.isNight() || !B.day ? B.night : B.day); PZ.stage.classList.toggle('pz-day', !PZ.isNight() && !!B.day); };

  // ---------- 하는 법 ----------
  PZ.how = (steps, then) => {
    PZ.modal(`<div class="hero" style="background-image:url(${DIR}assets/bk-think.webp)"></div><h2>하는 법</h2><div class="pz-how">${steps.map((s, i) => `<div class="st"><i>${i + 1}</i><p>${s}</p></div>`).join('')}</div>
      <div class="row">${then ? '<button class="pz-btn ghost" data-a="close">닫기</button><button class="pz-btn hot" data-a="howTut">직접 해 보기</button>' : '<button class="pz-btn hot" data-a="close">알겠어요!</button>'}</div>`);
    PZ.on('howTut', () => { PZ.close(); then(); });
  };

  // ---------- 첫 연습 말풍선 (부캉이가 짚어 줌) ----------
  //   PZ.coach(글, { el: 짚을 요소, y: 말풍선 위치, next: '다음' 버튼 글자 | null }) → Promise (다음을 누르면)
  let coachEl = null, pointEl = null;
  PZ.coach = (html, o = {}) => new Promise(res => {
    if (!coachEl) { coachEl = document.createElement('div'); coachEl.className = 'pz-coach'; coachEl.innerHTML = '<div class="who"></div><div class="say"></div>'; PZ.stage.append(coachEl); }
    if (!pointEl) { pointEl = document.createElement('div'); pointEl.className = 'pz-point'; PZ.stage.append(pointEl); }
    const say = coachEl.querySelector('.say');
    say.innerHTML = html + (o.next !== null ? `<button>${o.next || '다음 ▶'}</button>` : '');
    coachEl.style.top = (o.y == null ? 380 : o.y) + 'px';
    coachEl.classList.add('on');
    if (o.el) { const r = o.el.getBoundingClientRect(), s0 = PZ.stage.getBoundingClientRect(), s = PZ.scale || 1, pad = o.pad == null ? 6 : o.pad; Object.assign(pointEl.style, { display: 'block', left: (r.left - s0.left) / s - pad + 'px', top: (r.top - s0.top) / s - pad + 'px', width: r.width / s + pad * 2 + 'px', height: r.height / s + pad * 2 + 'px', borderRadius: (o.round || 16) + 'px' }); }
    else pointEl.style.display = 'none';
    const b = say.querySelector('button'); if (b) b.onclick = () => { PZ.sfx.tap(); res(); }; else res();
  });
  PZ.coachOff = () => { if (coachEl) coachEl.classList.remove('on'); if (pointEl) pointEl.style.display = 'none'; };

  // ---------- 순위 (../rank.js) ----------
  PZ.rank = {
    setup(unit) { if (window.DYRank) DYRank.setup({ game: PZ.id, modes: { a: '기본' }, unit: unit || '점' }); },
    submit(score) { if (PZ.demo || !window.DYRank || !(score > 0)) return; setTimeout(() => DYRank.submit({ score: Math.round(score), mode: 'a' }), 1200); },
    open() { if (window.DYRank) DYRank.open({ mode: 'a' }); else PZ.toast('순위는 게임 사이트에서 볼 수 있어요', 1500); }
  };
  PZ.best = score => { const b = PZ.get('best', 0); if (score > b) { PZ.set('best', score); return true; } return false; };

  // ---------- 🤝 친구랑 대결 (../net.js) ----------
  //   o: { title, min, max, rules, setup(), onStart(ses), onLobby(), onExit() }
  //   와이파이 안내(같은 와이파이에는 한 대만)는 net.js 대기실 첫 화면에 늘 나옴
  PZ.net = {
    ses: null,
    open(o, code) {
      if (!window.DYNet) return PZ.toast('대결은 게임 사이트에서 돼요', 1500);
      const av = DYNet.available(); if (!av.ok) return PZ.toast(av.msg, 1800, true);
      DYNet.lobby({ game: PZ.id, title: o.title, icon: '🤝', min: o.min || 2, max: o.max || 6, join: code || '', rules: o.rules || '',
        setup: o.setup, onStart: ses => { PZ.net.ses = ses; PZ.close(); PZ.hideTitle(); o.onStart(ses); }, onLobby: () => { PZ.close(); o.onLobby && o.onLobby(); },
        onExit: () => { PZ.net.ses = null; PZ.close(); o.onExit && o.onExit(); } });
    },
    on: () => !!PZ.net.ses
  };
  // 같은 판 경쟁(진행 막대 · 결과 순위) 도우미
  PZ.race = (() => {
    const R = { prog: {}, fin: {}, sendAt: 0, recorded: false };
    function bar() {
      let el = $('.pz-opp'); const ses = PZ.net.ses;
      if (!el) { el = document.createElement('div'); el.className = 'pz-opp'; PZ.stage.insertBefore(el, $('.pz-fx')); }
      if (!ses) { el.classList.remove('on'); return; }
      el.classList.add('on');
      el.innerHTML = ses.players.slice(0, 6).map(p => { const g = R.prog[p.id] || { p: 0, t: '' }, f = R.fin[p.id];
        return `<div class="${p.me ? 'me' : ''} ${f ? 'fin' : ''}"><b>${PZ.esc(p.name)}${p.left ? ' (나감)' : ''}</b><span>${PZ.esc(f ? '✔ ' + f.t : g.t || '준비')}</span><i><u style="width:${(f ? 1 : g.p) * 100}%"></u></i></div>`; }).join('');
    }
    return {
      R,
      start(ses, onEvt) {
        clearTimeout(R.tm); R.tm = 0; R.prog = {}; R.fin = {}; R.recorded = false; R.onEvt = onEvt;
        ses.on('rp', (m, id) => { if (m && typeof m.p === 'number') { R.prog[id] = { p: Math.min(1, Math.max(0, m.p)), t: String(m.t || '').slice(0, 14), x: m.x }; bar(); onEvt && onEvt('p', id, m); } });
        ses.on('rf', (m, id) => { if (m && typeof m.k === 'number') { R.fin[id] = { k: m.k, t: String(m.t || '').slice(0, 18) }; bar(); if (R.fin[ses.me]) this.result(); } });
        ses.on('left', () => { bar(); if (R.fin[ses.me]) this.result(); });
        bar();
      },
      // 진행 보내기 (0~1, 짧은 글자, 덧붙일 것 x)
      //   0.3초에 한 번까지만 보내고, 그 사이 바뀐 마지막 상태는 뒤에 꼭 한 번 더 보냄
      prog(p, t, x, force) {
        const ses = PZ.net.ses; if (!ses) return; R.prog[ses.me] = { p, t, x };
        const out = () => { R.sendAt = PZ.now(); clearTimeout(R.tm); R.tm = 0; const m = R.prog[ses.me]; if (PZ.net.ses === ses) ses.send('rp', { p: Math.round(m.p * 1000) / 1000, t: String(m.t).slice(0, 14), x: m.x }); };
        const gap = PZ.now() - R.sendAt;
        if (force || gap > 300 || p >= 1) out(); else if (!R.tm) R.tm = setTimeout(out, 300 - gap);
        bar();
      },
      // 끝 (k: 작을수록 1등)
      finish(k, t) { const ses = PZ.net.ses; if (!ses) return false; R.fin[ses.me] = { k, t }; ses.send('rf', { k, t }); bar(); this.result(); return true; },
      result() {
        const ses = PZ.net.ses; if (!ses) return;
        const ps = ses.players, wait = ps.filter(p => !p.left && !R.fin[p.id]);
        const list = ps.filter(p => R.fin[p.id]).sort((a, b) => R.fin[a.id].k - R.fin[b.id].k);
        const won = !wait.length && list[0] && list[0].me;
        if (!wait.length && !R.recorded) { R.recorded = true; ses.record(won); if (won) { PZ.sfx.win(); PZ.fx.confetti(); PZ.cheer(); } }
        PZ.modal(`<div class="hero" style="background-image:url(${won ? DIR + '../crossing/assets/bk-win.webp' : wait.length ? DIR + 'assets/bk-think.webp' : DIR + '../crossing/assets/bk-cheer.webp'})"></div>
          <h2>${wait.length ? '친구를 기다려요…' : won ? '🏆 1등!' : '대결 끝!'}</h2>
          <ol>${list.map((p, i) => `<li class="${p.me ? 'me' : ''}"><em>${i + 1}</em><span>${PZ.esc(p.name)}</span><b>${PZ.esc(R.fin[p.id].t)}</b></li>`).join('')}${wait.map(p => `<li><em>…</em><span>${PZ.esc(p.name)}</span><b>하는 중</b></li>`).join('')}</ol>
          <div class="row">${ses.isHost ? '<button class="pz-btn hot" data-a="netAgain">한 판 더</button>' : '<button class="pz-btn ghost" disabled>방장이 「한 판 더」</button>'}<button class="pz-btn ghost" data-a="netLeave">나가기</button></div>`);
      },
      bar
    };
  })();
  PZ.on('netAgain', () => PZ.net.ses && PZ.net.ses.toLobby());
  PZ.on('netLeave', () => PZ.net.ses && PZ.net.ses.leave());

  // ---------- 시작 ----------
  //   cfg: { id, storage, bg: { night, day }, unit }
  PZ.boot = cfg => {
    PZ.cfg = cfg; PZ.id = cfg.id; P = (cfg.storage || cfg.id) + '.';
    mount(); PZ.applyBg(); PZ.rank.setup(cfg.unit);
    // 휴대폰 뒤로 가기: 게임 중이면 멈춤 창 (cfg.onBack 이 처리)
    try { history.pushState({ pz: 1 }, ''); addEventListener('popstate', () => { if (cfg.onBack && cfg.onBack()) history.pushState({ pz: 1 }, ''); else history.back(); }); } catch (e) {}
    // 게임 중 화면 꺼짐 막기
    //   [D49] 다른 앱에 갔다 오면 브라우저가 잠금을 스스로 풀어 버려서(lock 은 남아 있어 다시 안 걸던 것) → 돌아오면 다시 걺
    let lock = null, want = false;
    const req = () => { try { if (navigator.wakeLock && !lock) navigator.wakeLock.request('screen').then(l => { lock = l; l.addEventListener && l.addEventListener('release', () => { if (lock === l) lock = null; }); if (!want) { l.release(); lock = null; } }).catch(() => {}); } catch (e) {} };
    PZ.awake = on => { want = !!on; try { if (on) req(); else if (lock) { lock.release(); lock = null; } } catch (e) {} };
    // [D49] 다른 앱으로 가거나 화면이 꺼지면 게임을 멈춤 (전에는 기록 도전 시간 · 공이 뒤에서 계속 흘렀음)
    //   대결 중 · 창이 열려 있을 때 · 첫 화면은 그대로. 스스로 멈추는 게임(리듬게임 · 글러브)은 cfg.autoPause:false
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { if (want) req(); return; }
      if (cfg.autoPause === false || !ACT.pause || PZ.titleOn || PZ.isOpen() || PZ.net.on()) return;
      try { ACT.pause(); } catch (e) {}
    });
  };
})();
