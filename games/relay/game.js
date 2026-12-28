// [D58-02] 릴레이 송구 (games/relay/game.js) — 팀 협동: 공을 떨어뜨리지 않고 차례로 이어 던지기
//   방장이 「가족이랑 함께」로 방(4자리 번호 · QR)을 만들면 2~5명이 각자 폰으로 들어와 홈플레이트 둘레의 한 자리씩 맡아요.
//   빈 자리는 🤖 로봇 친구가 채워서 혼자서도(「혼자 연습」) 할 수 있어요. 점수는 모두 함께 받는 팀 점수.
//   한 번 잇기: 공을 든 사람 화면에 「다음은 → 엄마!」 → 그 사람 쪽으로 밀어서 던지기 → 받는 사람은 고리가 맞을 때 눌러 잡기 → 다음 이름
//   9이닝 × 10번. 이닝마다 새 규칙이 하나씩(황금공 · 너구리 · 얼굴로 부르기 · 자리 바꾸기 …). 놓치면 연속이 0 이 되고 하트가 하나 줄어요.
//   기다리는 사람은 👏 📣 를 두드려 불꽃 타임(점수 두 배)을 만들고, 앞을 막은 너구리를 톡톡 쫓아내요.
//   연결: ../net.js (폰끼리 직접, 우리 서버 호출 0번). 방장 폰이 심판(차례 · 점수)이고, 시간 · 타이밍은 각자 폰이 자기 화면 기준으로 재서 알려 줌
//     → 인터넷이 조금 느려도 억울하게 지지 않아요.
//   화면은 2D(캔버스)와 3D(view3d.js) 두 가지. 둘 다 여기 window.RL 의 같은 상태를 보고 그리기만 함
(function () {
  'use strict';
  const INN = 9, PER = 10;                                                    // 이닝 수 · 한 이닝에 던지는 횟수
  const TL = [4300, 3700, 3250, 2900, 2600, 2350, 2100, 1850, 1600];          // 이닝별 던질 시간(ms)
  const FL = [900, 870, 830, 790, 750, 710, 670, 630, 600];                   // 이닝별 공이 날아가는 시간
  const BOT = [760, 700, 650, 600, 560, 520, 480, 440, 410];                  // 이닝별 로봇이 던지기까지
  const WIN = { early: 430, late: 380, nice: 130 };                           // 잡기 판정 (ms)
  const SLOW = 1.7, FEVER = 9000;                                             // 🐣 천천히 = 시간 1.7배 · 불꽃 타임 길이
  const KIND = ['bukang', 'dog', 'cat', 'rabbit', 'otter'];                   // 들어온 순서대로 맡는 캐릭터
  const KO = { bukang: '부캉이', dog: '강아지', cat: '고양이', rabbit: '토끼', otter: '수달' };
  const COL = { bukang: '#ff7a80', dog: '#6aa6ff', cat: '#ffcf3f', rabbit: '#cf9bff', otter: '#35e0c8' };
  //   이닝 규칙: 숫자는 나올 확률. rac 너구리 · face 얼굴로 부르기 · back 되돌려 주기 · two 공 두 개(3명 이상)
  const EV = {
    base: { t: '몸풀기', s: '이름이 뜬 친구 쪽으로 밀어서 던져요', i: '' },
    gold: { t: '황금공', s: '황금공을 이으면 점수가 3배!', i: '✨', gold: .5 },
    rac: { t: '너구리가 나타났다', s: '앞을 막은 너구리를 톡톡 쫓아내요', i: '🦝', rac: .6 },
    face: { t: '얼굴 보고 던지기', s: '이름 대신 얼굴이 떠요. 누구일까요?', i: '👀', face: 1 },
    swap: { t: '자리 바꾸기', s: '친구들이 자리를 바꿔요. 잘 봐요!', i: '🔄', swap: 1 },
    hot: { t: '뜨거운 공', s: '앗 뜨거! 빨리 던지면 점수가 2배', i: '🔥', hot: .55 },
    back: { t: '되돌려 주기', s: '↩ 가 뜨면 방금 던져 준 친구에게 다시!', i: '↩', back: .5 },
    two: { t: '공 두 개', s: '공이 두 개로 돌아요. 정신 바짝!', i: '⚾⚾', two: 1, gold: .15 },
    mix: { t: '모두 섞어서', s: '지금까지 나온 것이 다 나와요', i: '🌪', gold: .25, rac: .25, face: .4, hot: .2, back: .2 },
    last: { t: '마지막 이닝', s: '끝까지 이어서 완주해요!', i: '🏁', gold: .3, rac: .25, face: .4, hot: .25, back: .2, swap: .5 }
  };
  const SEQ = ['base', 'gold', 'rac', 'face', 'swap', 'hot', 'back', 'mix', 'last'];
  // 「나를 야구장에 데려가 줘」(1908년 노래, 저작권 끝남) 후렴 32마디: 한 번 이을 때마다 한 마디씩 → 연속이 이어지면 노래가 완성됨. [반음(도=0), 박] …
  const SONG = [[0, 2, 12, 1], [9, 1, 7, 1, 4, 1], [7, 3], [2, 3], [0, 2, 12, 1], [9, 1, 7, 1, 4, 1], [7, 3], [7, 1, 9, 1, 11, 1], [9, 1, 8, 1, 9, 1], [4, 1, 5, 1, 7, 1], [9, 2, 5, 1], [2, 3], [9, 2, 9, 1], [9, 1, 11, 1, 12, 1], [14, 1, 11, 1, 9, 1], [7, 1, 4, 1, 2, 1],
    [0, 2, 12, 1], [9, 1, 7, 1, 4, 1], [7, 3], [2, 2, 2, 1], [0, 2, 2, 1], [4, 1, 5, 1, 7, 1], [9, 3], [9, 1, 9, 1, 11, 1], [12, 3], [12, 3], [12, 1, 11, 1, 9, 1], [7, 1, 6, 1, 7, 1], [9, 3], [11, 3], [12, 1, 16, 1, 19, 1], [24, 3]];
  // 카메라: 지평선 H(무대 px) · 초점거리 F · 눈높이 E(캐릭터 키 = 1). view3d.js 의 CAM · SEAT 와 같은 값이라야 2D · 3D 의 자리가 같음
  const CAM = { E: 2, F: 805, H: 190 }, SEAT = [{ x: 0, z: 3.5 }, { x: -.89, z: 5.425 }, { x: -.55, z: 8.05 }, { x: .55, z: 8.05 }, { x: .89, z: 5.425 }];   // 0 나 · 1 왼쪽 앞 · 2 왼쪽 뒤 · 3 오른쪽 뒤 · 4 오른쪽 앞 (넓은 화면에서는 vars() 가 옆으로 벌림)
  const WD = { hx: 0, vt: 0, k: 0 };                                          // 무대(360×640) 옆 · 위아래로 더 보이는 폭 (무대 px)
  const AT = window.RLATLAS;

  let G = null;            // 모두가 보는 경기 모습
  let H = null;            // 방장만: 진행 · 판정
  let BL = [], RC = null;  // 화면의 공(0~2개) · 너구리
  const A = {};            // 캐릭터마다 하는 동작 { p, t0, sw }

  PZ.boot({ id: 'relay', unit: '점', bg: { night: 'assets/bg.webp' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), ses = () => PZ.net.ses, D3on = () => !!(window.D3 && D3.on), cl = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- 시계 ----------
  //   멈출 수 있는 시계 하나로 화면 · 심판 · 로봇이 함께 움직임. 혼자 할 때 멈추면 모두 그대로 서 있음 (함께할 때는 안 멈춤)
  const CK = { off: 0, at: 0 }; let Q = [];
  const now = () => (CK.at || PZ.now()) - CK.off;
  const freeze = () => { if (!CK.at) CK.at = PZ.now(); ST.classList.add('ry-stop'); }, thaw = () => { if (CK.at) { CK.off += PZ.now() - CK.at; CK.at = 0; } ST.classList.remove('ry-stop'); };
  const later = (ms, f) => { Q.push({ at: now() + ms, f, g: G }); };
  function pump() { if (CK.at || !G) return; for (let n = 0; n < 60; n++) { const t = now(); let k = -1; for (let i = 0; i < Q.length; i++) if (Q[i].at <= t && (k < 0 || Q[i].at < Q[k].at)) k = i; if (k < 0) return; const q = Q.splice(k, 1)[0]; if (q.g === G && G) q.f(); if (!G) return; } }
  setInterval(pump, 40);   // 화면이 가려져도(방장이 잠깐 다른 앱) 심판은 계속 봄

  // ---------- 반짝이 · 꽃가루 ----------
  //   창 전체를 덮는 얇은 그림판. 날아다니는 것이 있을 때만 켜짐. 2D · 3D 가 함께 씀 (자리는 무대 px)
  const FX = (() => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); let L = [], raf = 0, k = 1, w = 0, h = 0, last = 0; cv.className = 'ry-spark'; ST.insertBefore(cv, ST.querySelector('.pz-fx'));
    const COL = ['#ffd23f', '#ff3b6b', '#38e8ff', '#3fe07a', '#ffffff', '#ff8a1f', '#a77bff'], R = Math.random, add = o => L.push(Object.assign({ t: 0, life: .8, g: 0, dr: .06, a: 0, va: 0, s: 3 }, o));
    function size() { w = 360 + WD.hx * 2; h = 640 + WD.vt * 2; k = Math.min(2, (window.devicePixelRatio || 1) * PZ.scale, Math.sqrt(2.4e6 / (w * h))); cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.style.cssText = `left:${-WD.hx}px;top:${-WD.vt}px;width:${w}px;height:${h}px;display:${L.length ? 'block' : 'none'}`; }
    function loop(t) {
      raf = 0; const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)), f = dt * 60; last = t; g.setTransform(k, 0, 0, k, WD.hx * k, WD.vt * k); g.clearRect(-WD.hx, -WD.vt, w, h); L = L.filter(p => (p.t += dt) < p.life);
      for (const p of L) {
        const d = Math.pow(1 - p.dr, f); p.vx *= d; p.vy = p.vy * d + p.g * f; p.x += p.vx * f; p.y += p.vy * f; p.a += p.va * f; const q = 1 - p.t / p.life; g.globalAlpha = Math.min(1, q * 1.7);
        if (p.k === 'paper') { const c = Math.cos(p.a * 2.3); g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, c); g.fillStyle = c > 0 ? p.c : p.c2; g.fillRect(-p.s / 2, -p.s * .32, p.s, p.s * .64); g.restore(); }
        else if (p.k === 'ring') { g.strokeStyle = p.c; g.lineWidth = 5 * q; g.beginPath(); g.arc(p.x, p.y, p.s * (1 - q * q), 0, 7); g.stroke(); }
        else { g.globalCompositeOperation = 'lighter'; const v = Math.hypot(p.vx, p.vy); g.strokeStyle = p.c; g.lineCap = 'round'; g.lineWidth = p.s * (q * .8 + .2); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * Math.min(2.4, 9 / (v + .1)), p.y - p.vy * Math.min(2.4, 9 / (v + .1))); g.stroke(); g.globalCompositeOperation = 'source-over'; }
      }
      g.globalAlpha = 1; if (L.length) raf = requestAnimationFrame(loop); else cv.style.display = 'none';
    }
    const go = () => { if (!raf) { last = performance.now(); cv.style.display = 'block'; raf = requestAnimationFrame(loop); } }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .35 : 1;
    return { size,
      sparks(x, y, n = 14, c = COL, v = 1) { for (let i = 0; i < n * calm; i++) { const a = R() * 7, q = (2 + R() * 5.5) * v; add({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 1, g: .13, life: .35 + R() * .45, s: 2 + R() * 3, c: c[i % c.length] }); } go(); },
      ring(x, y, c = '#ffffff', r = 46) { add({ k: 'ring', x, y, vx: 0, vy: 0, life: .34, s: r, c }); go(); },
      confetti(n = 90) { const m = Math.min(2.2, 1 + WD.hx / 300); n *= m * calm; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, c = COL[i % COL.length]; add({ k: 'paper', x: 180 + s * (110 + Math.min(WD.hx, 420)) * (.75 + R() * .3), y: 470 + R() * 60, vx: -s * (2 + R() * 7) * (1 + WD.hx / 500), vy: -9 - R() * 11, g: .2, dr: .018, life: 1.7 + R() * 1.1, s: 7 + R() * 6, c, c2: '#ffffff', a: R() * 6, va: (R() - .5) * .34 }); } go(); } };
  })();
  // ---------- 화면 틀 ----------
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer'; L.id = 'game';
    L.innerHTML = `<div class="ry-bg"></div><canvas id="ryBd" width="456" height="189"></canvas><canvas id="ryCv"></canvas><div class="ry-fire" id="ryFire"></div>
      <svg class="ry-aim" viewBox="0 -90 360 820"><path id="ryAim" d=""/></svg><div id="ryTags"></div><div class="ry-here" id="ryHere"></div>
      <button class="ry-rac" id="ryRac" aria-label="너구리 쫓기"><i>톡톡!</i></button>
      <div class="ry-ring" id="ryRing"><svg viewBox="0 0 120 120"><circle class="b" cx="60" cy="60" r="34"/><circle class="g" cx="60" cy="60" r="34"/><circle class="o" cx="60" cy="60" r="34"/><circle class="t" cx="60" cy="60" r="34"/></svg></div>
      <div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small>RELAY CHAIN</small><b>릴레이 송구</b></div>
        <div class="pz-chip"><small id="ryEv">이닝</small><b id="ryInn">1회</b></div><div class="pz-chip"><small>하트</small><b class="ry-hearts" id="ryHp"></b></div><div class="ry-prog"><i id="ryPr"></i></div></div>
      <div class="ry-cue" id="ryCue"></div>
      <div class="ry-say" id="rySay"></div>
      <button class="ry-ch l" data-c="0" aria-label="박수"><span>👏</span><b>박수</b></button>
      <button class="ry-ch r" data-c="1" aria-label="응원"><svg viewBox="0 0 98 98"><circle cx="49" cy="49" r="45"/><circle id="ryG" cx="49" cy="49" r="45" stroke-dasharray="282.7" stroke-dashoffset="282.7"/></svg><span>📣</span><b>응원</b></button>`;
    ST.insertBefore(L, $('.pz-fx')); sizeCv();
    $('#ryRac').addEventListener('pointerdown', e => { e.preventDefault(); shoo(); });
    L.querySelectorAll('.ry-ch').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); if (tryCatch()) { e.stopPropagation(); return; } cheerTap(b); }); });
  }
  const other = () => G.ring.filter(id => id !== G.me);
  const seatNo = id => { const n = G.ring.length; return (G.ring.indexOf(id) - G.ring.indexOf(G.me) + n) % n; };
  const isBot = id => { const p = G.P[id]; return !p || p.bot || !!G.away[id]; };
  const nm = id => id === G.me ? '나' : G.P[id].name;
  const humans = () => Object.keys(G.P).filter(id => !G.P[id].bot);
  const colOf = id => COL[G.P[id].kind];

  function tags() {
    $('#ryTags').innerHTML = other().map(id => `<div class="ry-tag" data-id="${PZ.esc(id)}" style="--c:${colOf(id)}"><kbd></kbd>${isBot(id) ? '<em>🤖</em>' : ''}${PZ.esc(G.P[id].name)}</div>`).join('');
    TG.length = 0; $('#ryTags').querySelectorAll('.ry-tag').forEach(el => TG.push({ id: el.dataset.id, el, k: el.querySelector('kbd'), x: 0, y: 0, c: '' }));
  }
  const TG = [];
  function hud() {
    if (!G || !$('#game')) return;
    $('#ryInn').textContent = Math.max(1, Math.min(G.inn, INN)) + '회'; $('#ryEv').textContent = (EV[G.ev] || EV.base).i || '이닝';
    $('#ryHp').textContent = '❤'.repeat(Math.max(0, G.hp)) + '♡'.repeat(Math.max(0, G.hm - G.hp)); $('#ryHp').style.color = '#ff6a8a';
    $('#ryPr').style.width = G.pr / PER * 100 + '%'; $('#ryG').style.strokeDashoffset = 282.7 * (1 - (fever() ? 1 : G.g / 100)); $('#ryFire').classList.toggle('on', fever());
    ST.querySelectorAll('.ry-ch').forEach(b => { b.classList.toggle('off', !!mine() || G.over); b.classList.toggle('full', fever()); }); BD.k = '';
  }
  const fever = () => !!G && G.fv > now();
  // 부르는 칸: 내가 들었으면 크게, 나에게 오면 「잡아요」, 다음이 나면 「준비」, 아니면 누가 누구에게
  let cueK = '';
  function cue() {
    if (!G || !$('#ryCue')) return; const el = $('#ryCue'), m = mine(), b = m || BL.find(x => x && x.st === 'hold' && x.to === G.me) || BL.filter(x => x && x.st !== 'none').sort((a, z) => z.t0 - a.t0)[0]; let h = '', c = 'ry-cue', col = '#fff';
    const fc = id => `<i class="fc" style="background-image:var(--f-${G.P[id].kind})"></i>`;
    if (!b) h = '<small>잠깐만요…</small>';
    else if (m && m.st === 'hold' && m.from === G.me) { col = colOf(m.to); c += ' me in'; h = m.c === 'b' ? (col = '#ffd23f', '<small>준 친구에게</small><b>↩ 되돌려 주기!</b>') : m.c === 'f' ? `<small>다음은</small><b>→</b>${fc(m.to)}` : `<small>다음은</small><b>→ ${PZ.esc(nm(m.to))}!</b>`; h += '<u id="ryBar"></u>'; }
    else if (m) { col = '#ffd23f'; c += ' me in'; h = '<small>공이 와요</small><b>잡아요!</b>'; }
    else if (b.st === 'hold' && b.to === G.me) { col = '#ffd23f'; c += ' soon'; h = `${fc(b.from)}<b style="color:#ffd23f">다음은 나! 준비해요</b>`; }
    else { col = colOf(b.to); h = `${fc(b.from)}<small>${PZ.esc(nm(b.from))}</small><b style="font-size:18px;color:#fff">→</b>${fc(b.to)}<b>${PZ.esc(nm(b.to))}</b>`; }
    const k = c + h; if (k === cueK && el.innerHTML) return; cueK = k; el.className = c; el.style.setProperty('--c', col); el.innerHTML = h; const f = el.querySelector('b'); if (c.includes('me') && f && f.textContent.length > 9) f.style.fontSize = '28px';
  }
  let sayT = 0; function say(t, hot, ms) { const el = $('#rySay'); if (!el) return; if (!t) { el.classList.remove('on'); return; } el.innerHTML = t; el.className = 'ry-say on' + (hot ? ' hot' : ''); sayT = ms ? now() + ms : 0; }

  // ---------- 자리 → 화면 ----------
  const proj = (x, y, z) => ({ x: 180 + CAM.F * x / z, y: CAM.H + CAM.F * (CAM.E - y) / z, s: CAM.F / z });
  const P = (x, y, z) => (D3on() && RL.at) ? RL.at(x, y, z) : proj(x, y, z);      // 이름표 · 고리처럼 두 화면이 함께 쓰는 것: 3D 면 3D 카메라가 본 자리
  function spot(id) {      // 지금 서 있는 자리(자리 바꾸는 중이면 그 사이)
    const s = SEAT[seatNo(id)], w = A[id] && A[id].sw; if (!w) return s; const k = (now() - w.t0) / w.T; if (k >= 1) { A[id].sw = null; return s; } const e = k * k * (3 - 2 * k), b = Math.sin(Math.PI * k);
    return { x: w.x + (s.x - w.x) * e + b * w.bx, z: w.z + (s.z - w.z) * e + b * w.bz, run: k };
  }

  // ---------- 캐릭터 동작 ----------
  function pose(id, p, ms) { if (!A[id]) A[id] = {}; const a = A[id]; if (a.p === p && p !== 'throw' && p !== 'got' && p !== 'cheer') return; a.was = a.p; a.p = p; a.t0 = now(); a.ms = ms || 0; }
  const gotMs = () => Math.max(105, 176 - G.inn * 8), MOVE = 95;      // 글러브에 머무는 시간 · 던질 손으로 옮기는 시간
  function settle(id) {    // 짧은 동작이 끝나면 저절로 다음 자세로
    const a = A[id], t = now() - a.t0;
    if (a.p === 'throw' && t > 420) pose(id, 'ready'); else if ((a.p === 'cheer' || a.p === 'sad') && t > (a.ms || 900)) pose(id, BL.some(b => b && b.st === 'hold' && b.from === id) ? 'hold' : 'ready'); else if (a.p === 'got' && t > gotMs()) pose(id, 'hold');
    return a;
  }
  //   2D 그림의 몇 번째 칸을 어떻게 놓을지. f: 0 준비 1 잡기 2 공 들기 3 뒤로 젖히기 4 놓기 5 마무리 6 응원 7 시무룩
  function frame2d(id) {
    const a = settle(id), t = now() - a.t0, sd = id.charCodeAt(id.length - 1) * 1.7, w = Math.sin(now() / 380 + sd), o = { f: 0, dy: 0, sx: 1, sy: 1 + w * .012, r: 0 };
    if (a.p === 'reach') { o.f = 1; o.sy = 1 + Math.min(1, t / 110) * .03; }
    else if (a.p === 'got') { o.f = 1; const k = Math.sin(Math.min(1, t / gotMs()) * Math.PI); o.sy = 1 - k * .09; o.sx = 1 + k * .06; }
    else if (a.p === 'hold') { const b = BL.find(x => x && x.st === 'hold' && x.from === id), k = b ? (now() - b.t0) / b.T : 0; o.f = b && (isBot(id) ? b.T - (now() - b.t0) < 210 : id === G.me && aim) ? 3 : 2; if (k > .72 && !isBot(id)) o.r = Math.sin(now() / 28) * .016; }
    else if (a.p === 'throw') { o.f = t < 34 ? 3 : t < 150 ? 4 : 5; o.sx = t < 150 ? 1.03 : 1; }
    else if (a.p === 'cheer') { const h = Math.abs(Math.sin(t / 143)); o.f = 6; o.dy = -h * .15; o.sy = .97 + h * .06; }
    else if (a.p === 'sad') { o.f = 7; o.sy = .98 + w * .008; }
    if (a.sw) { const h = Math.abs(Math.sin((now() - a.sw.t0) / 75)); o.f = 0; o.dy = -h * .07; o.r = Math.sin((now() - a.sw.t0) / 75) * .05; }
    return o;
  }
  // 그림 이름 · 좌우 뒤집기: 나는 뒷모습, 오른쪽 자리는 뒤집은 앞모습(부캉이는 가슴 글자 때문에 따로 찍은 것)
  function sheet(id) { const k = G.P[id].kind; if (id === G.me) return ['b-' + k, 1]; const r = spot(id).x > 0; return r && k === 'bukang' ? ['r-bukang', 1] : ['f-' + k, r ? -1 : 1]; }
  // 손 · 글러브 자리 (장면 좌표)
  function hand(id, glove) { const s = spot(id), f = frame2d(id), [n, m] = sheet(id), c = AT[n].f[glove ? 1 : f.f], i = glove ? 8 : 6; return { x: s.x + c[i] * m, y: -c[i + 1] - (glove ? id === G.me ? -.04 : 0 : f.dy), z: s.z - .12 }; }

  // ---------- 공 ----------
  const R0 = .094;          // 공 반지름(보기 좋게 실제보다 조금 크게)
  function startFly(b, d, t0) {
    const old = BL[b], w0 = hand(d.from), far = Math.hypot(SEAT[seatNo(d.from)].x - SEAT[seatNo(d.to)].x, SEAT[seatNo(d.from)].z - SEAT[seatNo(d.to)].z);
    pose(d.from, 'throw'); BL[b] = { st: 'fly', b, n: d.n, from: d.from, to: d.to, F: d.F, t0, k: old && old.n === d.n ? old.k : d.k || '', nx: d.nx || null, w0, arc: .22 + far * .07 + (d.to === G.me ? .24 : d.from === G.me ? [0, .27, .13, 0, 0][seatNo(d.to)] : 0),      // 내 머리에 가리지 않게 높이 던짐
      wrong: !!d.wrong, sp: Math.random() * 6 };
    PZ.sfx.swish(); if (d.to === G.me && !d.wrong) { BL[b].arm = G.slowMe ? 1 : 0; PZ.vib(20); }
    return BL[b];
  }
  const flyAt = (b, u, z) => ({ x: b.w0.x + (z.x - b.w0.x) * u, y: b.w0.y + (z.y - b.w0.y) * u + b.arc * Math.sin(Math.PI * u), z: b.w0.z + (z.z - b.w0.z) * u });
  // 공이 지금 있는 자리 (2D 용). 3D 는 view3d.js 가 진짜 손 · 글러브 자리로 스스로 잼
  function ballAt(b) {
    if (b.st === 'hold') { const a = A[b.from], k = (now() - a.t0) / MOVE; if (a.p === 'got') return hand(b.from, 1); const h = hand(b.from); if (a.p !== 'hold' || a.was !== 'got' || k >= 1) return h; const g = hand(b.from, 1), e = k * k * (3 - 2 * k); return { x: g.x + (h.x - g.x) * e, y: g.y + (h.y - g.y) * e + Math.sin(Math.PI * e) * .05, z: h.z }; }
    if (b.st === 'fly') return flyAt(b, cl((now() - b.t0) / b.F, 0, 1), hand(b.to, 1));
    if (b.st === 'drop') { const t = (now() - b.t0) / 1000, g = 5.2; let y = b.w0.y + .5 * t - g * t * t / 2, v = 0; if (y < R0) { const tl = (.5 + Math.sqrt(.25 + 2 * g * (b.w0.y - R0))) / g, s = t - tl; v = 1.25; y = R0 + Math.max(0, v * s - g * s * s / 2); if (s > 2 * v / g) { const q = s - 2 * v / g; y = R0 + Math.max(0, .55 * q - g * q * q / 2); } } return { x: b.w0.x + b.vx * t, y, z: Math.max(2.9, b.w0.z + b.vz * t) }; }
    return null;
  }
  function dropBall(b, id, fromHand) { const w = b.st === 'fly' ? ballAt(b) : hand(id, fromHand ? 0 : 1), s = SEAT[seatNo(id)]; b.st = 'drop'; b.t0 = now(); b.w0 = w; b.vx = s.x === 0 ? .32 : -Math.sign(s.x) * .28; b.vz = s.z > 4 ? -.5 : .55; later(1300, () => { if (BL[b.b] === b) { b.st = 'none'; } }); }

  // ---------- 내 차례 ----------
  const mine = () => BL.find(b => b && !b.sent && ((b.st === 'hold' && b.from === G.me) || (b.st === 'fly' && b.to === G.me && !b.wrong && !b.land))) || null;
  const hold = () => { const m = mine(); return m && m.st === 'hold' ? m : null; }, coming = () => { const m = mine(); return m && m.st === 'fly' ? m : null; };
  const live = () => !!G && !G.over && !CK.at && !PZ.isOpen() && !PZ.titleOn;
  const PT = { on: 0, x0: 0, y0: 0, x: 0, y: 0 }; let aim = '';
  // 민 쪽에 있는 사람: 손가락을 댄 자리에서 본 방향이 먼저. 내 캐릭터에서 본 방향으로도 맞으면 맞은 것으로 봐 줌(엄지로 툭 튕기는 사람)
  function near(ox, oy, dx, dy) { const a = Math.atan2(dx, -dy); if (Math.abs(a) > 2.2) return ''; let best = '', bd = 9; for (const id of other()) { const s = SEAT[seatNo(id)], p = P(s.x, .5, s.z), d = Math.abs(a - Math.atan2(p.x - ox, oy - p.y)); if (d < bd) { bd = d; best = id; } } return best; }
  function pickDir(dx, dy) {
    const on = hitPerson(PT.x, PT.y); if (on && on !== hitPerson(PT.x0, PT.y0)) return on;                       // 그 사람 위까지 끌고 갔으면 그 사람
    const a = near(PT.x0, Math.max(PT.y0, 500), dx, dy), b = near(194, 505, dx, dy), h = hold(); return h && b === h.to ? b : a;
  }
  // 그 자리에 있는 사람: 이름표 위면 그 이름표 주인, 아니면 몸 가운데에서 가장 가까운 사람
  function hitPerson(x, y) { for (const g of TG) if (Math.abs(x - g.x) < 36 && Math.abs(y - g.y - 10) < 15) return g.id; let best = '', bd = 1; for (const id of other()) { const s = SEAT[seatNo(id)], p = P(s.x, .55, s.z), u = P(s.x, 0, s.z).y - P(s.x, 1, s.z).y, d = Math.max(Math.abs(x - p.x) / (u * .46), Math.abs(y - p.y) / (u * .72)); if (d < bd) { bd = d; best = id; } } return best; }
  const OUT = 'button,a,input,select,textarea,#dynet,#dyrank,.pz-coach .say,.sw3d';
  addEventListener('pointerdown', e => {
    if (G && !G.solo && !G.over && G.away[G.me]) toHost('aw', { v: 0 });
    if (!live() || (e.target.closest && e.target.closest(OUT)) || PT.on) return; const p = PZ.local(e, ST); PT.on = e.pointerId || 1; PT.id = e.pointerId; PT.x0 = PT.x = p.x; PT.y0 = PT.y = p.y; aim = ''; tryCatch();
  });
  addEventListener('pointermove', e => { if (!PT.on || e.pointerId !== PT.id) return; const p = PZ.local(e, ST); PT.x = p.x; PT.y = p.y; aiming(); }, { passive: true });
  const upFn = e => {
    if (!PT.on || e.pointerId !== PT.id) return; const p = PZ.local(e, ST); if (e.type === 'pointerup') { PT.x = p.x; PT.y = p.y; } aiming(); PT.on = 0; const h = hold(), d = Math.hypot(PT.x - PT.x0, PT.y - PT.y0), a = aim; aim = '';
    if (!live() || !h || e.type !== 'pointerup') return;
    if (d >= 22) { if (a) throwTo(a); else { say('친구 쪽으로 <b>위로</b> 밀어요', 1, 900); } } else { const t = PT.arm === h.n ? '' : hitPerson(PT.x, PT.y); if (t) throwTo(t); }
  };
  addEventListener('pointerup', upFn); addEventListener('pointercancel', upFn);
  function aiming() { const h = hold(); if (!h) { aim = ''; return; } const dx = PT.x - PT.x0, dy = PT.y - PT.y0, a = Math.hypot(dx, dy) >= 14 ? pickDir(dx, dy) : ''; if (a !== aim) { aim = a; if (a) { PZ.sfx.tick(); PZ.vib(8); } } }
  addEventListener('keydown', e => {
    if (!live() || e.repeat || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    if (e.code === 'Space' || e.code === 'Enter') { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); e.preventDefault(); if (tryCatch()) return; if (RC && RC.hp > 0) return shoo(); if (!mine()) cheerTap($('.ry-ch.r')); return; }
    const k = '1234'.indexOf(e.key); if (k >= 0 && hold()) { const id = other().find(x => seatNo(x) === k + 1); if (id) throwTo(id); }
  });

  // 잡기: 도착 0.43초 전부터 0.38초 뒤까지. 미리 눌러도 되고, 딱 맞으면 「나이스」
  function tryCatch() {
    const b = coming(); if (!b || !live()) return false; const d = now() - b.t0 - b.F;
    if (b.arm && !(G.slowMe && b.arm < 2)) return true;
    if (d < -WIN.early) { if (!b.arm) { say('아직이에요! 고리가 <b>딱 맞을 때</b>', 0, 500); } return true; }
    b.tap = 1; b.arm = Math.abs(d) <= WIN.nice ? 2 : Math.max(1, b.arm || 0); pose(G.me, 'reach'); PT.arm = b.nx ? b.nx.n : -1; if (d >= 0) land(b, b.arm); return true;
  }
  function land(b, q) {
    b.land = true; toHost('ca', { n: b.n, q, auto: b.tap ? 0 : 1 });
    if (!q) { if (!G.host) { dropBall(b, G.me); pose(G.me, 'sad', 1500); PZ.sfx.bad(); } return; }
    if (!G.host) { gotFx(b, q, G.me); if (b.nx) beginHold(b.nx, now()); else { b.st = 'none'; hud(); cue(); } }
  }
  // 던지기
  function throwTo(id) {
    const h = hold(); if (!h || !live()) return; const ms = now() - h.t0;
    if (RC && RC.n === h.n && RC.hp > 0 && id === h.to) { say('🦝 너구리가 막고 있어요! <b>톡톡</b>', 1, 900); PZ.sfx.bad(); RC.lt = now(); return; }
    const d = { n: h.n, b: h.b, from: G.me, to: id, F: flyMs(), k: h.k, wrong: id !== h.to }; aim = ''; PZ.vib(18); say('');
    if (!G.host) { startFly(h.b, d, now()); hud(); cue(); }
    toHost('tw', { n: h.n, p: id, ms: Math.round(ms) });
  }
  const flyMs = () => FL[cl(G.inn, 1, INN) - 1];

  // ---------- 너구리 · 응원 ----------
  function shoo() {
    if (!live() || !RC || RC.hp <= 0) return; RC.hit = now(); RC.my = (RC.my || 0) + 1; const p = racAt(), q = P(p.x, .7, p.z); FX.sparks(q.x, q.y, 6, ['#ffd23f', '#ffffff']); PZ.tone(300 + RC.my * 60, .07, 'square', .05); PZ.noise(.05, .08, 700); PZ.vib(20); toHost('rk', { n: RC.n, c: 1 });
  }
  function racAt() { const s = SEAT[seatNo(RC.to)], c = seatNo(RC.to) === 0 ? { x: .1, z: 4.9 } : s.z < 6.5 ? { x: s.x - Math.sign(s.x) * .27, z: s.z - .8 } : { x: s.x * .93, z: s.z - 1 }; if (RC.out) { const k = (now() - RC.out) / 620; return { x: c.x + (c.x < 0 ? -1 : 1) * k * 1.9, z: c.z - k * .3, k, y: 0 }; } const i = cl((now() - RC.t0) / 260, 0, 1); return { x: c.x, z: c.z, k: 0, y: -(1 - i) * (1 - i) * .9, i }; }
  let chN = 0, chT = 0;
  function cheerTap(b) {
    if (!G || G.over || CK.at || mine()) return; if (b) { b.classList.add('dn'); setTimeout(() => b.classList.remove('dn'), 70); }
    chN++; const c = b && b.dataset.c === '0'; PZ.vib(10); if (c) { PZ.noise(.05, .12, 1300); PZ.noise(.05, .07, 2200, .012); } else PZ.tone(520 + (chN % 4) * 65, .07, 'square', .035);
    pop1(G.me, c ? '👏' : '📣'); if (A[G.me].p === 'ready' || A[G.me].p === 'cheer') { if (A[G.me].p !== 'cheer') pose(G.me, 'cheer', 520); else A[G.me].ms = now() - A[G.me].t0 + 420; }
    if (!chT) { chT = 1; setTimeout(() => { chT = 0; const n = Math.min(6, chN); chN = 0; if (G && n) toHost('ch', { c: n }); }, 350); }
  }
  let popN = 0; function pop1(id, t) { if (!$('#ryTags') || ST.querySelectorAll('.ry-fx').length > 10) return; const s = spot(id), p = P(s.x, id === G.me ? .95 : 1.05, s.z), e = document.createElement('div'); e.className = 'ry-fx'; e.textContent = t; e.style.left = p.x + ((popN++ % 5) - 2) * (id === G.me ? 26 : 12) + 'px'; e.style.top = p.y + 'px'; $('#game').append(e); setTimeout(() => e.remove(), 900); }

  // ---------- 소리 ----------
  function bar(i) { const m = SONG[((i % 32) + 32) % 32], bt = cl(.36 - G.inn * .008, .27, .36); let t = 0; for (let k = 0; k < m.length; k += 2) { const f = 261.63 * Math.pow(2, m[k] / 12), d = m[k + 1] * bt; PZ.tone(f, d * .96, 'square', .026, 0, t); PZ.tone(f * 2, d * .7, 'triangle', .03, 0, t); PZ.tone(f / 2, d * .9, 'triangle', .035, 0, t); t += d; } }
  let voice = null; const TTS = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window; if (TTS) { const pk = () => { try { voice = speechSynthesis.getVoices().find(v => /^ko([-_]|$)/i.test(v.lang)) || null; } catch (e) {} }; pk(); try { speechSynthesis.addEventListener('voiceschanged', pk); } catch (e) {} }
  function speak(t) { if (!TTS || !PZ.opt('snd', true)) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; if (voice) u.voice = voice; u.rate = 1.15; u.pitch = 1.3; speechSynthesis.speak(u); } catch (e) {} }   // 🐣 천천히: 아직 글을 못 읽는 동생을 위해 이름을 불러 줌

  // ---------- 주고받기 ----------
  //   방장 → 모두: st(경기 모습) · in(이닝 시작) · tn(차례 시작) · th(던짐 + 받은 뒤의 다음 차례) · ok(이어짐) · ms(놓침) · rc(너구리) · em(응원) · fv(불꽃 타임) · end
  //   각자 → 방장: tw(던지기) · ca(잡기) · rk(너구리 톡) · ch(응원) · sl(🐣 천천히) · aw(다른 앱에 감)
  const TO_ALL = ['st', 'in', 'tn', 'th', 'ok', 'ms', 'rc', 'em', 'fv', 'end'], TO_HOST = ['tw', 'ca', 'rk', 'ch', 'sl', 'aw'];
  function bcast(k, d) { const s = ses(); if (s) s.send(k, d); recv(k, d); }
  function toHost(k, d) { if (G.tut) return G.tut(k, d); if (G.host) hostRecv(k, d, G.me); else { const s = ses(); if (s) s.send(k, d); } }
  function wire(s) {
    TO_ALL.forEach(k => s.on(k, (d, id) => { if (!G || G.host || id !== G.hostId || !d) return; recv(k, d); }));
    TO_HOST.forEach(k => s.on(k, (d, id) => { if (G && G.host && d && G.P[id]) hostRecv(k, d, id); }));
    s.on('left', id => {
      if (!G || !G.P[id]) return;
      if (id === G.hostId && !G.host) { if (!G.over) { G.over = true; PZ.awake(false); PZ.modal('<h2>방장이 나갔어요</h2><p>경기를 이어 갈 수 없어요.</p><div class="row"><button class="pz-btn hot" data-a="netLeave">나가기</button></div>'); } return; }
      if (G.over) return; G.P[id].bot = true; tags(); PZ.toast(`${G.P[id].name} 자리는 🤖 로봇이 맡아요`, 1600); if (G.host) { syncSt(); hostKick(id); }
    });
  }

  // ---------- 받은 것 보여 주기 (모두 · 방장 포함) ----------
  function beginHold(d, t0) {
    const was = BL[d.b]; if (was && was.st === 'hold' && was.n === d.n) return;
    BL[d.b] = { st: 'hold', b: d.b, n: d.n, from: d.from, to: d.to, T: d.T, k: d.k || '', c: d.c || '', t0, sp: was && was.sp || 0 };
    if (A[d.from].p !== 'got') pose(d.from, 'hold'); if (A[d.to].p === 'sad') pose(d.to, 'ready');
    if (d.r > 0) { RC = { n: d.n, b: d.b, to: d.to, hp: d.r, m: d.r, t0, hit: 0, out: 0, my: 0 }; PZ.sfx.alarm(); say(d.from === G.me ? '🦝 너구리를 <b>톡톡!</b> 쫓고 던져요' : '🦝 너구리를 <b>톡톡!</b> 도와줘요', 1); }
    if (d.from === G.me) { if (PT.on) { PT.x0 = PT.x; PT.y0 = PT.y; } aim = ''; if (G.slowMe) speak(d.c === 'b' ? '되돌려 주기!' : G.P[d.to].name + '!'); if (!(d.r > 0)) { if (G.inn === 1 && G.pr < 4) say('화면을 <b>친구 쪽으로 밀어요</b>'); else say(''); } } else if (!(d.r > 0) && !coming()) say('');
    hud(); cue();
  }
  function gotFx(b, q, id) {
    pose(id, 'got'); const w = hand(id, 1), p = P(w.x, w.y, w.z); PZ.noise(.06, .15, 900); PZ.tone(170, .09, 'sine', .15, -60); if (q === 2) { FX.sparks(p.x, p.y, 14, ['#ffd23f', '#ffffff', '#3fe07a']); PZ.tone(1568, .09, 'square', .03); PZ.tone(2093, .12, 'square', .03, 0, .06); } else FX.ring(p.x, p.y, '#ffffff'); if (id === G.me) PZ.vib(q === 2 ? 35 : 22);
  }
  function recv(k, d) {
    if (!G) return; G.rx = now();
    if (k === 'st') { for (const id in d.away || {}) if (!G.away[id] && G.P[id] && !G.P[id].bot) { if (id === G.me) { if (!document.hidden) say('🤖 로봇이 대신하고 있어요. <b>화면을 톡!</b>', 1); } else PZ.toast(`${G.P[id].name} 대신 🤖가 도와요`, 1500); } if (G.away[G.me] && !(d.away || {})[G.me]) say(''); for (const x of ['inn', 'ev', 'hp', 'hm', 'sk', 'bs', 'sc', 'pr', 'g', 'away', 'slow']) if (d[x] !== undefined) G[x] = d[x]; if (d.ring && d.ring.join() !== G.ring.join()) G.ring = d.ring; for (const id of d.bots || []) if (G.P[id]) G.P[id].bot = true; if (!G.solo && !!G.slow[G.me] !== G.slowMe) toHost('sl', { v: G.slowMe ? 1 : 0 }); tags(); hud(); cue(); return; }
    if (k === 'in') {
      G.inn = d.i; G.ev = d.ev; G.pr = 0; BL = []; RC = null; for (const id of G.ring) if (A[id].p !== 'cheer') pose(id, 'ready'); const e = EV[d.ev] || EV.base; say(''); hud(); cue();
      PZ.banner(`${d.i}회 ${e.t}`, e.s, 1900); fitBanner(`${d.i}회 ${e.t}`); [0, .12, .24].forEach((a, i) => PZ.tone([523, 659, 784][i], .13, 'square', .035, 0, a));
    } else if (k === 'tn') { RC = null; beginHold(d, now()); }
    else if (k === 'th') {
      const b = BL[d.b]; if (RC && RC.n === d.n) RC = null;
      if (b && b.n === d.n && b.st === 'fly') { b.nx = d.nx; } else startFly(d.b, d, now()); const f = BL[d.b]; f.nx = d.nx; if (d.qk && d.from === G.me) f.qk = 1;
      if (d.sw) swapAnim(d.sw); { const n = d.n; later(Math.max(0, f.t0 + d.F * .35 - now()), () => { const q = BL[d.b]; if (q && q.n === n && q.st === 'fly') pose(d.to, 'reach'); }); } hud(); cue(); if (d.to === G.me && !G.slowMe && G.inn === 1 && G.pr < 5) say('고리가 딱 맞을 때 <b>꾹!</b>');
    } else if (k === 'ok') {
      const b = BL[d.b]; Object.assign(G, { sk: d.sk, sc: d.sc, bs: d.bs, pr: d.pr, g: d.g }); const id = d.id; if (b && b.n === d.n && b.st === 'fly') { gotFx(b, d.q, id); const nx = b.nx; b.st = 'none'; if (nx) beginHold(nx, now()); } else if (b && b.st === 'none' && b.nx && b.n === d.n && !d.nx) { /* 이닝 끝 */ }
      const s = spot(id), p = P(s.x, id === G.me ? 1.08 : 1.12, s.z); PZ.pop(cl(p.x, 60 - WD.hx, 300 + WD.hx), p.y - 6, (d.q === 2 ? '나이스! ' : d.qk ? '번개! ' : '') + '+' + d.ad, d.k === 'gold' ? '#ffd23f' : fever() ? '#ff9a3f' : '#ffffff'); bar(d.sk - 1);
      if (d.sk % 32 === 0) { PZ.banner('🎵 응원가 완성!', '연속 32번! +2,000', 1500); FX.confetti(110); PZ.cheer(.6); allCheer(1500); } else if (d.sk % 10 === 0) { PZ.toast(`${d.sk}연속!`, 850); FX.confetti(40); PZ.cheer(.3); cheerCrowd(id); }
      hud(); cue();
    } else if (k === 'ms') onMiss(d);
    else if (k === 'rc') { if (RC && RC.n === d.n) { RC.hp = d.hp; if (d.id !== G.me) { RC.hit = now(); const p = racAt(), q = P(p.x, .8, p.z); FX.sparks(q.x, q.y, 4, ['#ffd23f']); } if (d.hp <= 0 && !RC.out) { RC.out = now(); PZ.sfx.pop(); say(RC && hold() ? '지금이에요! <b>밀어요</b>' : '쫓아냈어요!', 1, 700); const r = RC; later(620, () => { if (RC === r) RC = null; }); } } }
    else if (k === 'em') { G.g = d.g; if (d.id !== G.me && G.P[d.id]) { for (let i = 0; i < Math.min(3, d.c); i++) setTimeout(() => G && pop1(d.id, i % 2 ? '👏' : '📣'), i * 90); if (A[d.id].p === 'ready') pose(d.id, 'cheer', 700); } hud(); }
    else if (k === 'fv') { G.fv = d.on ? now() + d.ms : 0; if (d.on) { PZ.banner('🔥 불꽃 타임!', '지금부터 점수가 두 배', 1000); PZ.cheer(.5); PZ.sfx.coin(); FX.sparks(180, 150, 26, ['#ff8a1f', '#ffd23f', '#ff3b3b']); } G.g = d.g || 0; hud(); }
    else if (k === 'end') over(d);
  }
  const fitBanner = t => { const b = $('.pz-banner b'); if (b) b.style.fontSize = t.length > 11 ? '31px' : t.length > 9 ? '35px' : ''; };
  const allCheer = ms => { for (const id of G.ring) if (!/hold|got|reach|throw/.test(A[id].p)) pose(id, 'cheer', ms); }, cheerCrowd = x => { for (const id of G.ring) if (id !== x && A[id].p === 'ready') pose(id, 'cheer', 800); };
  function swapAnim([a, z]) {
    const from = {}; for (const id of G.ring) from[id] = { ...spot(id) }; const r = G.ring.slice(), i = r.indexOf(a), j = r.indexOf(z); if (i < 0 || j < 0) return; r[i] = z; r[j] = a; G.ring = r;
    for (const id of r) { if (id === G.me) continue; const s = SEAT[seatNo(id)], f = from[id]; if (Math.hypot(s.x - f.x, s.z - f.z) < .05) continue; const far = Math.abs(s.z - f.z) > 1; A[id].sw = { x: f.x, z: f.z, t0: now(), T: 640, bx: far ? Math.sign(s.x + f.x || (id === a ? 1 : -1)) * .16 : 0, bz: far ? 0 : (id === a ? -.7 : .7) }; } PZ.sfx.step(3); PZ.tone(660, .1, 'triangle', .05, 300);
  }
  function onMiss(d) {
    const b = BL[d.b], who = d.who, inFly = b && b.n === d.n && b.st === 'fly'; Object.assign(G, { sk: 0, hp: d.hp, pr: d.pr, g: d.g == null ? G.g : d.g }); if (RC) { if (d.why === 'time' && RC.hp > 0) RC.lt = now(); RC.out = RC.out || now(); const r = RC; later(620, () => { if (RC === r) RC = null; }); }
    BL.forEach(x => { if (x && x !== b) x.st = 'none'; }); aim = ''; say('');
    const down = () => { if (!G) return; const q = BL[d.b]; if (!q || q.n !== d.n || q.st === 'drop') return; dropBall(q, d.why === 'wrong' ? d.p : who, d.why === 'time'); pose(d.why === 'wrong' ? d.p : who, 'sad', 1300); if (d.why === 'wrong') pose(who, 'sad', 1300); PZ.sfx.thud(); };
    let txt = '';
    if (d.why === 'wrong') { if (!inFly) startFly(d.b, { n: d.n, b: d.b, from: who, to: d.p, F: flyMs(), k: b ? b.k : '', wrong: true }, now()); BL[d.b].wrong = true; const q = BL[d.b]; later(Math.max(60, q.t0 + q.F - now()), down); txt = `앗, ${nm(d.to) === '나' ? '나' : G.P[d.to].name}였는데!`; if (!/[가-힣]$/.test(G.P[d.to].name) || nm(d.to) === '나') txt = `앗, 「${nm(d.to)}」!`; else txt = `앗, ${G.P[d.to].name}${jong(G.P[d.to].name) ? '이었는데' : '였는데'}!`; }
    else { if (d.why === 'drop' && inFly) { b.t0 = Math.min(b.t0, now() - b.F); } down(); txt = d.why === 'time' ? '앗, 시간이 다 됐어요!' : '앗, 공을 놓쳤어요!'; }
    PZ.sfx.bad(); PZ.shake($('#ryCue')); if (who === G.me || d.p === G.me) PZ.vib(120);
    later(d.why === 'wrong' ? 420 : 150, () => { PZ.banner(txt, d.hp > 0 ? `괜찮아요! 하트 ${d.hp}개 남았어요` : '하트를 다 썼어요', 1250); fitBanner(txt); }); hud(); cue();
  }
  const jong = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };

  // ---------- 방장: 진행 · 판정 ----------
  const rnd = () => H.rnd();
  function syncSt() { const { inn, ev, hp, hm, sk, bs, sc, pr, g, away, slow, ring } = G; bcast('st', { inn, ev, hp, hm, sk, bs, sc, pr, g, away, slow, ring, bots: Object.keys(G.P).filter(id => G.P[id].bot) }); }
  function hostStart() {
    H = { rnd: PZ.mkRnd(G.seed ^ 0x5bd1e995), n: 0, b: [], left: 0, done: 0, miss: 0, first: 0, sw: 0, S: {}, st: { ps: 0, nice: 0, qk: 0, rac: 0, fv: 0 }, over: false };
    for (const id of humans()) H.S[id] = { n: 0, ms: 0, nice: 0, ch: 0, rk: 0, miss: 0, idle: 0 };
    const mid = SEQ.slice(1, 7).map(e => e === 'back' && humans().length > 2 ? 'two' : e); if (PZ.get('plays', 0) >= 3) PZ.shuffle(mid, rnd); H.seq = ['base', ...mid, 'mix', 'last'];   // 몇 판 해 본 뒤에는 새 규칙이 나오는 차례를 섞음
    syncSt(); later(G.solo ? 900 : 1700, () => inning(1));
  }
  function inning(i) { H.left = PER; H.done = 0; H.miss = 0; H.first = 1; H.sw = 0; H.ev = EV[H.seq[i - 1]]; H.b = []; G.inn = i; bcast('in', { i, ev: H.seq[i - 1] }); later(i === 1 ? 1700 : 2100, () => deal('')); }
  // 공 나눠 주기 (이닝 처음 · 놓친 뒤)
  function deal(who) {
    H.b = []; const hs = humans().filter(id => !G.away[id]), n = H.ev.two && H.left > 1 ? 2 : 1;
    for (let b = 0; b < n; b++) { const bz = busy(-1); let from = b === 0 && who && G.P[who] ? who : ''; if (!from) { const l = (hs.length ? hs : G.ring).filter(id => !bz.has(id)), m = l.length ? l : G.ring.filter(id => !bz.has(id)); from = m[Math.floor(rnd() * m.length)]; } const t = mkTurn(b, from, '', 800); if (!t) break; bcast('tn', t); hHold(t); }
  }
  const busy = b => { const s = new Set(); H.b.forEach((o, i) => { if (!o || i === b || o.st === 'done') return; if (o.st === 'hold') s.add(o.from); s.add(o.to); if (o.nx) s.add(o.nx.to); }); return s; };
  // 다음 차례 만들기: 사람에게 더 자주, 방금 던진 사람에게는 덜
  function mkTurn(b, from, prev, extra = 0) {
    if (H.left <= 0) return null; H.left--; const e = H.ev, bot = isBot(from), bz = busy(b), i = cl(G.inn, 1, INN) - 1, hit = (p, f) => p && (rnd() < p || (H.first && !bot && f)); let c = '', k = '', r = 0, to = '';
    const cand = G.ring.filter(id => id !== from && !bz.has(id)), w = cand.map(id => (isBot(id) ? 1 : bot ? 6 : 3) * (id === prev ? (G.solo && bot ? 1 : .4) : 1)); let x = rnd() * w.reduce((a, z) => a + z, 0); to = cand[cand.length - 1]; for (let j = 0; j < cand.length; j++) { x -= w[j]; if (x < 0) { to = cand[j]; break; } }
    if (hit(e.back, prev) && prev && cand.includes(prev)) { to = prev; c = 'b'; } else if (e.face && rnd() < e.face) c = 'f';
    if (hit(e.gold, 1)) k = 'gold'; else if (hit(e.hot, 1)) k = 'hot';
    if (!bot && !e.two && hit(e.rac, 1)) r = 3 + (humans().length > 2 ? 2 : humans().length > 1 ? 1 : 0);
    if (!bot) H.first = 0; const T = bot ? BOT[i] + (prev ? 0 : 300) : Math.round(TL[i] * (k === 'hot' ? .72 : 1) * (G.slow[from] ? SLOW : 1) + extra + (r ? 1500 : 0));
    return { n: ++H.n, b, from, to, T, k, c, r };
  }
  function hHold(t) {
    H.b[t.b] = { ...t, st: 'hold', t0: now(), hp: t.r }; const n = t.n;
    if (isBot(t.from)) later(t.T, () => hThrow(n, t.to, 9e9, 1)); else later(t.T + 2600, () => { const B = ball(n, 'hold'); if (B) absent(B.from, () => hThrow(n, B.to, 9e9, 1)); });
  }
  const ball = (n, st) => H && H.b.find(b => b && b.n === n && b.st === st);
  // 폰이 대답이 없음(다른 앱 · 끊김) → 하트를 깎지 않고 로봇이 대신, 다시 화면을 만지면 그 사람 차례. 두 번 이어서 손을 안 대도(자리를 비움) 로봇이 도움
  function absent(id, f) { if (!G.P[id].bot && !G.away[id]) { G.away[id] = 1; syncSt(); } f(); }
  const TOUCH = (k, d) => k === 'rk' || k === 'ch' || (k === 'tw' && d.p) || (k === 'ca' && d.q > 0 && !d.auto);      // 사람이 직접 만진 소식
  function hostKick(id) { H.b.forEach(B => { if (!B) return; if (B.st === 'hold' && B.from === id) { B.hp = 0; const n = B.n; later(500, () => hThrow(n, B.to, 9e9, 1)); } if (B.st === 'fly' && B.to === id) { const n = B.n; later(Math.max(50, B.t0 + B.F - now()), () => hCatch(n, 1)); } }); }
  function hThrow(n, pick, ms, bot) {
    const B = ball(n, 'hold'); if (!B || G.over) return; if (B.hp > 0 && pick === B.to && !bot) return; if (pick !== B.to) return hMiss(B, 'wrong', B.from, pick);
    B.st = 'fly'; B.t0 = now(); B.F = flyMs(); const lim = B.T - (B.r ? 1500 : 0); B.qk = !bot && !G.slow[B.from] && ms < Math.min(1500, lim * .42) ? 1 : 0;
    if (!bot && H.S[B.from]) { const s = H.S[B.from]; s.n++; s.ms += Math.min(ms, 6000); if (B.qk) H.st.qk++; }
    let sw = null; if (H.ev.swap && H.left > 0 && ++H.sw % 2 === 0 && rnd() < H.ev.swap) { const l = G.ring.filter(id => id !== B.from && id !== B.to); PZ.shuffle(l, rnd).sort((a, z) => isBot(z) - isBot(a)); sw = [l[0], l[1]]; }      // 되도록 로봇끼리(사람이 옮기면 그 폰에서는 모두 한 칸씩 도는 것처럼 보임)
    B.nx = mkTurn(B.b, B.to, B.from); bcast('th', { n, b: B.b, from: B.from, to: B.to, F: B.F, k: B.k, qk: B.qk, nx: B.nx, sw });
    if (isBot(B.to)) later(B.F, () => hCatch(n, rnd() < .25 ? 2 : 1)); else later(B.F + 2800, () => { const o = ball(n, 'fly'); if (o) absent(o.to, () => hCatch(n, 1)); });
  }
  function hCatch(n, q) {
    const B = ball(n, 'fly'); if (!B || G.over) return; if (!q) return hMiss(B, 'drop', B.to);
    const f = fever(), hum = !isBot(B.to); if (hum && q === 2 && H.S[B.to]) { H.S[B.to].nice++; H.st.nice++; }
    let ad = 100 + Math.min(200, G.sk * 10) + (B.qk ? 50 : 0) + (hum && q === 2 ? 50 : 0); if (B.k === 'gold') ad *= 3; if (B.k === 'hot') ad *= 2; if (f) ad *= 2;
    G.sk++; H.done++; H.st.ps++; G.sc += ad + (G.sk % 32 === 0 ? 2000 : 0); G.bs = Math.max(G.bs, G.sk); if (!f) G.g = Math.min(100, G.g + (B.qk ? 5 : 0) + (hum && q === 2 ? 5 : 0) + 1.5); B.st = 'done';
    bcast('ok', { n, b: B.b, id: B.to, q: hum ? q : 1, qk: B.qk, k: B.k, ad, sk: G.sk, sc: G.sc, bs: G.bs, pr: H.done, g: Math.round(G.g) }); heat();
    if (B.nx) hHold(B.nx); else if (H.b.every(o => !o || o.st === 'done')) inningEnd();
  }
  function heat() { if (!fever() && G.g >= 100) { H.st.fv++; bcast('fv', { on: 1, ms: FEVER, g: 0 }); const at = G.fv; later(FEVER, () => { if (G.fv === at) bcast('fv', { on: 0, g: 0 }); }); } }
  function hMiss(B, why, who, p) {
    if (H.b.some(o => o && o.st === 'miss')) return; H.miss++; H.done++; if (H.S[who]) { const s = H.S[who]; s.miss++; if (why !== 'wrong' && !G.solo && ++s.idle >= 2) G.away[who] = 1; } if (B.nx) H.left++; H.b.forEach(o => { if (o && o !== B && (o.st === 'hold' || o.st === 'fly')) H.left += o.nx ? 2 : 1; });
    H.b = [{ ...B, st: 'miss' }]; G.hp = Math.max(0, G.hp - 1); G.sk = 0; bcast('ms', { n: B.n, b: B.b, why, who, p: p || '', to: B.to, hp: G.hp, pr: H.done, g: Math.round(G.g) });
    if (G.away[who]) syncSt(); if (G.hp <= 0) return later(2300, hEnd); const nx = why === 'wrong' ? p : who; later(why === 'wrong' ? 2300 : 1900, () => { if (H.left > 0) deal(nx); else inningEnd(); });
  }
  function inningEnd() {
    const i = G.inn, per = H.miss === 0; if (H.ended === i) return; H.ended = i; G.clr = i; if (per) { G.sc += 500; if (G.hp < G.hm) G.hp++; }
    later(500, () => { if (i < INN) { syncSt(); bcast('em', { id: '', c: 0, g: Math.round(G.g) }); } later(i < INN ? 700 : 500, () => { if (i >= INN) hEnd(); else inning(i + 1); }); });
  }
  function hEnd() {
    if (H.over) return; H.over = true; if (G.clr >= INN) G.sc += 1000 * G.hp; bcast('end', { sc: G.sc, clr: G.clr || 0, inn: G.inn, bs: G.bs, hp: G.hp, st: H.st, aw: awards() });
  }
  // 상: 함께한 사람 모두 하나씩 (가장 잘한 것부터 나눠 줌)
  function awards() {
    const ids = humans().filter(id => H.S[id]), out = {}; if (ids.length < 2) return [];
    const C = [['⚡ 번개상', s => s.n > 1 ? 6000 - s.ms / s.n : 0, s => (s.ms / s.n / 1000).toFixed(1) + '초'], ['🧤 나이스 캐치상', s => s.nice * 900, s => s.nice + '번'], ['📣 응원상', s => s.ch * 45, s => s.ch + '번'], ['🦝 너구리 지킴이상', s => s.rk * 420, s => s.rk + '번'], ['🎯 정확한 송구상', s => s.n > 1 && !s.miss ? 2600 + s.n * 40 : 0, s => s.n + '번 성공']];
    const L = []; for (const id of ids) C.forEach((c, i) => { const v = c[1](H.S[id]), top = Math.max(...ids.map(x => c[1](H.S[x]))); if (v > 0) L.push([v / top * 2 + v / 9000, id, i]); }); L.sort((a, z) => z[0] - a[0]); const used = new Set(); for (const [, id, i] of L) if (!out[id] && !used.has(i)) { out[id] = [C[i][0], C[i][2](H.S[id])]; used.add(i); }
    return ids.map(id => ({ id, t: (out[id] || ['💪 든든한 릴레이상', ''])[0], v: (out[id] || ['', H.S[id].n + '번'])[1] }));
  }
  function hostRecv(k, d, id) {
    if (!H || G.over) return; if (TOUCH(k, d)) { if (H.S[id]) H.S[id].idle = 0; if (G.away[id]) { delete G.away[id]; syncSt(); } } else if (G.away[id] && k !== 'aw') return;      // 쉬는 사람 폰이 저절로 보낸 「시간 끝」은 안 셈(로봇이 대신하는 중)
    if (k === 'tw') { const B = ball(d.n, 'hold'); if (!B || B.from !== id) return; if (!d.p) return hMiss(B, 'time', id); if (G.P[d.p] && d.p !== id) hThrow(d.n, String(d.p), Math.max(0, +d.ms || 0)); }
    else if (k === 'ca') { const B = ball(d.n, 'fly'); if (B && B.to === id) hCatch(d.n, cl(d.q | 0, 0, 2)); }
    else if (k === 'rk') { const B = ball(d.n, 'hold'); if (!B || !(B.hp > 0)) return; B.hp = Math.max(0, B.hp - 1); if (H.S[id]) H.S[id].rk++; if (!B.hp) H.st.rac++; bcast('rc', { n: d.n, hp: B.hp, id }); }
    else if (k === 'ch') { const c = cl(d.c | 0, 0, 6), n = humans().length; if (!c) return; if (H.S[id]) H.S[id].ch += c; if (!fever()) G.g = Math.min(100, G.g + c * (n > 1 ? 2.6 / Math.sqrt(n) : 1.6)); bcast('em', { id, c, g: Math.round(G.g) }); heat(); }
    else if (k === 'sl') { if (d.v) G.slow[id] = 1; else delete G.slow[id]; syncSt(); }
    else if (k === 'aw') { if (d.v) { if (!G.away[id]) { G.away[id] = 1; syncSt(); hostKick(id); } } else { if (H.S[id]) H.S[id].idle = 0; if (G.away[id]) { delete G.away[id]; syncSt(); } } }
  }

  // ---------- 그리기 (2D) ----------
  let cv = null, cx = null, ck = 1; const IM = {};
  function img(n, src) { if (!IM[n]) { const i = IM[n] = new Image(); i.onload = () => { i.ok = 1; if (/^f-/.test(n)) mkFace(n); }; i.src = src || `assets/${n}.webp?v=1`; } return IM[n]; }
  function mkFace(n) { const k = n.slice(2), a = AT[n], q = a.f[0], c = document.createElement('canvas'); if (!a) return; c.width = c.height = 96; const g = c.getContext('2d'), s = Math.min(q[2], q[3] * .74); g.drawImage(IM[n], q[0] + (q[2] - s) * (k === 'rabbit' ? .3 : .28), q[1] + (k === 'rabbit' ? q[3] * .2 : k === 'bukang' ? q[3] * .1 : 0), s, s, 2, 4, 92, 92); ST.style.setProperty('--f-' + k, `url(${c.toDataURL('image/png')})`); }   // 얼굴 그림: 부르는 칸 · 상 받는 줄에서 var(--f-dog) 처럼 씀
  const preload = () => { KIND.forEach(k => img('f-' + k)); img('b-bukang'); img('f-raccoon'); img('ball', '../catch/assets/ball.webp'); img('gold', '../catch/assets/gold.webp'); img('fire', '../catch/assets/fire.webp'); };
  const CV = { x: 0, y: 0, w: 360, h: 640 };      // 캐릭터를 그리는 판이 덮는 자리(무대 px)
  function sizeCv() {
    cv = $('#ryCv'); if (!cv) return; const mx = Math.min(WD.hx, 150), my = Math.min(WD.vt, 90); Object.assign(CV, { x: -mx, y: -my, w: 360 + mx * 2, h: 640 + my * 2 }); ck = Math.min(2.6, (window.devicePixelRatio || 1) * PZ.scale, Math.sqrt(4e6 / (CV.w * CV.h)));
    cv.width = Math.round(CV.w * ck); cv.height = Math.round(CV.h * ck); cv.style.cssText = `left:${CV.x}px;top:${CV.y}px;width:${CV.w}px;height:${CV.h}px`; cx = cv.getContext('2d');
  }
  // 창 크기: 길쭉한 폰은 위아래로, 태블릿 가로는 옆으로 구장이 더 보임. 넓으면 옆 친구들을 벌려 세움
  function vars() {
    const sc = PZ.scale || 1, vw = innerWidth / sc, vh = innerHeight / sc, R = document.documentElement; WD.hx = Math.max(0, (vw - 360) / 2); WD.vt = Math.max(0, (vh - 640) / 2); const k = WD.k = cl((vw - 400) / 300, 0, 1);
    SEAT[4].x = .89 + .56 * k; SEAT[1].x = -SEAT[4].x; SEAT[3].x = .55 + .36 * k; SEAT[2].x = -SEAT[3].x; R.classList.toggle('ry-w', WD.hx > 1.5); R.classList.toggle('ry-t', WD.vt > 8);
    const v = { '--vt': WD.vt + 'px', '--hx': WD.hx + 'px', '--ps': sc, '--chx': (WD.hx > 90 ? Math.min(WD.hx - 26, 340) : 0) + 'px' }; for (const n in v) ST.style.setProperty(n, v[n]); FX.size(); sizeCv();
  }
  addEventListener('resize', vars); vars();
  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 3, 32, 32, 31); q.addColorStop(0, 'rgba(8,4,10,.62)'); q.addColorStop(.55, 'rgba(8,4,10,.32)'); q.addColorStop(1, 'rgba(8,4,10,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return c; })();
  const glow = c => { const k = 'g' + c; if (!IM[k]) { const v = IM[k] = document.createElement('canvas'); v.width = v.height = 64; const g = v.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, c + 'ee'); q.addColorStop(.35, c + '77'); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } return IM[k]; };
  function spr(n, i, x, y, u, o) { const m = img(n), c = AT[n].f[i]; if (!m.ok || !c) return; const k = u / AT[n].u, fl = o.m || 1; cx.save(); cx.translate(x, y + (o.dy || 0) * u); if (o.r) cx.rotate(o.r); cx.scale(fl * (o.sx || 1), o.sy || 1); if (o.a != null) cx.globalAlpha = o.a; cx.drawImage(m, c[0], c[1], c[2], c[3], c[4] * u, c[5] * u, c[2] * k, c[3] * k); cx.restore(); }
  function shade(x, z, w, a = 1) { const p = proj(x, 0, z), r = p.s * w; cx.globalAlpha = a; cx.drawImage(blob, p.x - r + r * .1, p.y - r * CAM.E / z * .95, r * 2, r * 2 * CAM.E / z * .95); cx.globalAlpha = 1; }
  function person(id) {
    const s = spot(id), p = proj(s.x, 0, s.z), f = frame2d(id), [n, m] = sheet(id); if (id === G.me && AT[n].f[f.f] === undefined) return;
    if (aim === id || HT.id === id) { const c = colOf(id), r = p.s * .62, k = .75 + Math.sin(now() / 120) * .2; cx.globalAlpha = k * (aim === id ? 1 : .75); cx.drawImage(glow(c), p.x - r, p.y - r * CAM.E / s.z * 1.1, r * 2, r * 2 * CAM.E / s.z * 1.1); cx.globalAlpha = 1; }
    shade(s.x, s.z, .44, 1 + f.dy * 2.2); spr(n, f.f, p.x, p.y, p.s, { m, dy: f.dy, sx: f.sx, sy: f.sy, r: f.r });
  }
  const TR = [[0, '#ffffff'], [5, '#7fe9ff'], [10, '#ffd23f'], [20, '#ff8a1f'], [30, '#ff5ad0']], tier = () => { let c = 0; TR.forEach((t, i) => { if (G.sk >= t[0]) c = i; }); return c; };
  const ballCol = b => b.k === 'gold' ? '#ffd23f' : b.k === 'hot' || fever() ? '#ff7a1f' : TR[tier()][1];
  function drawBall(b) {
    const w = ballAt(b); if (!w) return; const p = proj(w.x, w.y, w.z), r = p.s * R0, t = now(), hot = b.k === 'hot', col = ballCol(b);
    if (b.st !== 'hold') { const h = proj(w.x, 0, w.z); cx.globalAlpha = .5; cx.drawImage(blob, h.x - r * 1.2, h.y - r * .4, r * 2.4, r * .8); cx.globalAlpha = 1; }
    let ang = 0; if (b.st === 'fly') {   // 꼬리: 조금 전까지 지나온 자리를 이어서, 끝으로 갈수록 가늘게 (화면이 초당 몇 장이든 같은 길이)
      const u = cl((t - b.t0) / b.F, 0, 1), h = hand(b.to, 1), L = tier() > 0 || b.k || fever() ? 1 : .8, N = 13; let q = p; cx.save(); cx.globalCompositeOperation = 'lighter'; cx.lineCap = 'round';
      for (let i = 1; i < N; i++) {
        const v = u - i * 15 / b.F; if (v < 0) break; const c = flyAt(b, v, h), z = proj(c.x, c.y, c.z), k = 1 - i / N; if (i === 2) ang = Math.atan2(p.y - z.y, p.x - z.x) + Math.PI / 2; cx.beginPath(); cx.moveTo(q.x, q.y); cx.lineTo(z.x, z.y); cx.strokeStyle = col; cx.globalAlpha = k * k * .55 * L; cx.lineWidth = z.s * R0 * 2.1 * k; cx.stroke(); cx.strokeStyle = '#ffffff'; cx.globalAlpha = k * k * .5 * L; cx.lineWidth *= .4; cx.stroke(); q = z;
      } cx.restore();
    }
    if (b.k || fever() || tier() > 1) { const g = r * (3.1 + Math.sin(t / 90) * .3); cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = .75; cx.drawImage(glow(col), p.x - g, p.y - g, g * 2, g * 2); cx.restore(); }
    if (hot || fever()) { const f = img('fire'); if (f.ok) { const k = r / 74 * (1.05 + Math.sin(t / 40) * .06); cx.save(); cx.translate(p.x, p.y); cx.rotate(ang || Math.PI); cx.drawImage(f, -122 * k, -112 * k, 243 * k, 460 * k); cx.restore(); return; } }
    const m = img(b.k === 'gold' ? 'gold' : 'ball'); if (m.ok) { cx.save(); cx.translate(p.x, p.y); cx.rotate(b.st === 'hold' ? .4 : b.sp + t / 85); cx.drawImage(m, -r, -r, r * 2, r * 2); cx.restore(); }
  }
  // 전광판: 팀 연속 · 점수 · 노래가 얼마나 이어졌는지. 그림이 바뀔 때만 다시 그림. 3D 에서는 구장 전광판이 보이는 자리로 옮겨 놓음
  const BD = { k: '', p: '' };
  function board(g, W, HH) {
    const s = W / 152, sk = G ? G.sk : 0, f = fever(); g.setTransform(s, 0, 0, HH / 63, 0, 0); g.fillStyle = f ? '#260800' : '#03060f'; g.fillRect(0, 0, 152, 63); g.textBaseline = 'middle'; const TF = '"PZTitle","Black Han Sans",sans-serif', NF = '"PZNum",monospace', col = f ? '#ff9a3f' : TR[tier()][1] === '#ffffff' ? '#ffb321' : TR[tier()][1];
    g.textAlign = 'left'; g.font = '10px ' + TF; g.fillStyle = '#9fb0e6'; g.fillText('팀 점수', 7, 10); g.textAlign = 'right'; g.font = '12px ' + NF; g.fillStyle = '#ffffff'; g.fillText(PZ.fmt(G ? G.sc : 0), 145, 10.5); g.fillStyle = '#ffffff22'; g.fillRect(6, 18, 140, 1);
    const n = String(sk); g.font = '35px ' + NF; const w = g.measureText(n).width, tw = 40, x = 76 - (w + tw) / 2; g.textAlign = 'left'; g.shadowColor = col; g.shadowBlur = 9 * s; g.fillStyle = col; g.fillText(n, x, 38); g.font = '18px ' + TF; g.fillText('연속', x + w + 5, 40); g.shadowBlur = 0;
    const q = sk % 32 / 32; g.fillStyle = '#ffffff1c'; g.fillRect(20, 55.5, 126, 3.5); g.fillStyle = f ? '#ff7a1f' : '#38e8ff'; g.fillRect(20, 55.5, 126 * (sk && !(sk % 32) ? 1 : q), 3.5); g.font = '10px ' + TF; g.fillStyle = '#ffffff'; g.fillText('♪', 8, 57);
    g.fillStyle = 'rgba(0,0,0,.26)'; for (let y = 0; y < 63; y += 1.5) g.fillRect(0, y, 152, .5);
  }
  function drawBoard() {
    const c = $('#ryBd'); if (!c) return; const k = [G.sk, G.sc, fever(), fontOk].join(); if (k !== BD.k) { BD.k = k; board(c.getContext('2d'), 456, 189); }
    const q = D3on() && RL.screen ? RL.screen() : null, p = q ? `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) scale(${q.k.toFixed(3)})` : ''; if (p !== BD.p || c.style.transform !== p) { BD.p = p; c.style.transform = p; }
  }
  let fontOk = 0; if (document.fonts) document.fonts.ready.then(() => { fontOk = 1; }); if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('20px PZTitle', '연속'), document.fonts.load('20px PZNum', '0')]).then(() => { fontOk = 2; }).catch(() => {});
  function drawRac() {
    if (!RC) return; const q = racAt(), p = proj(q.x, q.y < 0 ? 0 : 0, q.z), t = now(), hit = t - RC.hit < 150, a = RC.out ? Math.max(0, 1 - q.k * q.k) : 1; let f = RC.out ? 3 + (Math.floor(t / 90) % 2) : hit ? 2 : Math.floor(t / 260) % 2; const dir = RC.out && q.x < 0 ? -1 : 1, hop = RC.out ? Math.abs(Math.sin(t / 70)) * .06 : hit ? 0 : Math.abs(Math.sin(t / 150)) * .05, lt = t - (RC.lt || 0) < 700;
    shade(q.x, q.z, .4, a); const in0 = RC.out ? 1 : q.i; spr('f-raccoon', f, p.x + (hit ? Math.sin(t / 14) * 3 : 0), p.y, p.s * .96, { m: dir, dy: -hop - (lt ? .06 : 0), sy: .2 + .8 * in0 + (hit ? -.1 : 0), sx: hit ? 1.08 : 1, a });
  }
  function draw() {
    if (!cx) return; cx.setTransform(ck, 0, 0, ck, -CV.x * ck, -CV.y * ck); cx.clearRect(CV.x, CV.y, CV.w, CV.h);
    const L = G.ring.map(id => [spot(id).z, () => person(id)]); if (RC) L.push([racAt().z, drawRac]);
    for (const b of BL) { if (!b || b.st === 'none') continue; const w = ballAt(b); if (!w) continue; let z = w.z - .02; if (b.st === 'hold') z = spot(b.from).z + (b.from === G.me ? -.01 : -.01); else if (b.st === 'fly' && b.to === G.me && (now() - b.t0) / b.F > .8) z = SEAT[0].z - .05; L.push([z, () => drawBall(b)]); }
    L.sort((a, z) => z[0] - a[0]); for (const l of L) l[1]();
  }

  // ---------- 매 순간 ----------
  const HT = { id: '' };   // 힌트로 반짝이는 사람
  const RING = { on: '', el: null }, set = (el, x, y) => { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  function ui() {
    const t = now(), m = hold(), c = coming();
    // 던질 시간 · 힌트
    HT.id = ''; if (m) {
      const e = t - m.t0, k = cl(1 - e / m.T, 0, 1), bar = $('#ryBar'), el = $('#ryCue'); if (bar) bar.style.transform = `scaleX(${k})`; el.classList.toggle('low', k < .3 && !G.tut);
      const hint = G.tut ? -1 : G.slowMe ? .05 : G.inn === 1 ? .12 : .5; if (e / m.T > hint && !(RC && RC.hp > 0 && RC.n === m.n)) HT.id = m.to; if (k < .3 && !G.tut && (!m.tk || t - m.tk > 260)) { m.tk = t; PZ.sfx.tick(); }
      if (e >= m.T && !m.sent && !G.tut) { if (PT.on && aim && Math.hypot(PT.x - PT.x0, PT.y - PT.y0) >= 22 && !(RC && RC.hp > 0 && aim === m.to)) throwTo(aim); else { const h = m; toHost('tw', { n: h.n, p: '', ms: Math.round(e) }); if (!G.host) h.sent = 1; } }
    }
    // 받을 공이 도착
    if (c) { const d = t - c.t0 - c.F; if (d >= 0 && c.arm) land(c, c.arm); else if (d > WIN.late) { if (G.tut) G.tut('late', c); else land(c, 0); } }
    if (!G) return;
    // 고리: 잡을 때는 줄어드는 고리, 들고 있을 때는 남은 시간
    const R = $('#ryRing'); if (R) { const c2 = coming(), m2 = hold(), md = c2 ? 'c' : m2 ? 'h' : ''; if (RING.on !== md || RING.el !== R) { RING.on = md; RING.el = R; R.classList.toggle('on', !!md); R.querySelector('.o').style.display = R.querySelector('.g').style.display = md === 'c' ? '' : 'none'; R.querySelector('.t').style.display = R.querySelector('.b').style.display = md === 'h' ? '' : 'none'; }
      if (md === 'c') { const g = RL.glove ? RL.glove() : null, w = hand(G.me, 1), p = g || P(w.x, w.y, w.z), e = (t - c2.t0) / c2.F, k = Math.max(0, 1 - e); set(R, p.x, p.y); const o = R.querySelector('.o'); o.setAttribute('r', (34 * (1 + k * 1.9)).toFixed(1)); R.classList.toggle('ok', !!c2.arm || Math.abs(t - c2.t0 - c2.F) < WIN.early); o.style.opacity = e > 1.2 ? .4 : 1; }
      else if (md === 'h') { const g = RL.hand ? RL.hand() : null, w = hand(G.me), p = g || P(w.x, w.y, w.z), k = cl(1 - (t - m2.t0) / m2.T, 0, 1), o = R.querySelector('.t'); set(R, p.x, p.y); o.setAttribute('stroke-dasharray', `${(213.6 * (G.tut ? 1 : k)).toFixed(1)} 300`); o.style.stroke = k < .3 && !G.tut ? '#ff4a5f' : '#ffd23f'; } }
    // 이름표
    const hint = HT.id; for (const g of TG) { const s = spot(g.id), n = seatNo(g.id), p = P(s.x, 0, s.z), x = Math.round(p.x * 2) / 2, y = Math.round((p.y + (s.z < 6.5 ? -31 : 3)) * 2) / 2, k = 'ry-tag' + (s.z < 6.5 ? ' near' : '') + (aim === g.id ? ' aim' : hint === g.id ? ' hint' : ''); if (g.c !== k || g.n !== n) { g.c = k; g.el.className = k; g.n = n; g.k.textContent = n; g.w = g.el.offsetWidth / 2 + 3; g.x = 1e9; } if (g.x !== x || g.y !== y) { g.x = x; g.y = y; g.el.style.left = cl(x, g.w - WD.hx, 360 - g.w + WD.hx) + 'px'; g.el.style.top = y + 'px'; } }
    const hr = $('#ryHere'); if (hr) { const id = hint && !aim ? hint : ''; hr.classList.toggle('on', !!id); if (id) { const s = spot(id), p = P(s.x, G.P[id].kind === 'rabbit' ? 1.32 : 1.05, s.z); set(hr, p.x, p.y); hr.style.setProperty('--c', colOf(id)); } }
    // 겨누는 점선
    const ap = $('#ryAim'); if (ap) { let d = ''; if (aim && m) { const s = spot(aim), z = P(s.x, .55, s.z), w = hand(G.me), g = RL.hand ? RL.hand() : null, a = g || P(w.x, w.y, w.z); d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${((a.x + z.x) / 2).toFixed(1)} ${((a.y + z.y) / 2 - 34).toFixed(1)} ${z.x.toFixed(1)} ${z.y.toFixed(1)}`; ap.parentNode.style.setProperty('--c', colOf(aim)); } if (ap.d !== d) { ap.d = d; ap.setAttribute('d', d); } }
    // 너구리 누르는 자리
    const rb = $('#ryRac'); if (rb) { const on = !!RC && RC.hp > 0 && !RC.out; rb.classList.toggle('on', on); if (on) { const q = racAt(), p = P(q.x, 0, q.z), u = p.y - P(q.x, 1, q.z).y, w = Math.max(76, u * .86); if (rb.k !== (p.x | 0) + '|' + (p.y | 0)) { rb.k = (p.x | 0) + '|' + (p.y | 0); rb.style.width = w + 'px'; rb.style.height = u * 1.08 + 'px'; rb.style.margin = `${-u * 1.06}px 0 0 ${-w / 2}px`; set(rb, p.x, p.y); } const i = rb.firstElementChild, tx = `톡톡! ${RC.hp}`; if (i.textContent !== tx) i.textContent = tx; } }
    if (!G.solo && !G.host && t - (G.rx || t) > 9000 && !hold()) { say('📡 방장 폰을 기다리고 있어요', 0, 600); }
    if (sayT && t > sayT) { sayT = 0; $('#rySay').classList.remove('on'); }
  }
  let raf = 0; function loop() { raf = 0; if (!G) return; if (!CK.at) { pump(); if (!G) return; if (!G.over && !document.hidden) ui(); if (!G) return; } drawBoard(); if (!D3on()) draw(); raf = requestAnimationFrame(loop); }
  const run = () => { if (!raf) raf = requestAnimationFrame(loop); };

  // ---------- 새 경기 ----------
  function newGame(o) {
    thaw(); Q = []; BL = []; RC = null; aim = ''; PT.on = 0; cueK = ''; for (const k in A) delete A[k];
    G = Object.assign({ inn: 1, ev: 'base', hp: 3, hm: 3, sk: 0, bs: 0, sc: 0, pr: 0, g: 0, fv: 0, clr: 0, over: false, away: {}, slow: {}, slowMe: !!PZ.opt('relay.slow', false) }, o);
    const hs = Object.keys(G.P).filter(id => !G.P[id].bot).length; G.hp = G.hm = G.solo ? 3 : Math.min(5, 2 + hs); if (G.slowMe) G.slow[G.me] = 1; for (const id of G.ring) A[id] = { p: 'ready', t0: now() };
    if (!$('#game')) build(); $('#game').classList.toggle('net', !G.solo); img('b-' + G.P[G.me].kind); G.ring.forEach(id => { if (G.P[id].kind === 'bukang' && id !== G.me) img('r-bukang'); }); tags(); hud(); cue(); say(''); PZ.awake(true); run();
  }
  // 다섯 자리: 사람은 들어온 순서대로 캐릭터를 맡고, 남은 캐릭터가 로봇 친구
  function cast(list, seed) {
    const Pp = {}, ids = []; list.slice(0, 5).forEach((p, i) => { Pp[p.id] = { name: p.name, kind: KIND[i], bot: false }; ids.push(p.id); }); for (let i = ids.length; i < 5; i++) { const id = 'b' + i; Pp[id] = { name: KO[KIND[i]], kind: KIND[i], bot: true }; ids.push(id); }
    const names = new Set(); for (const id of ids) { let n = Pp[id].name; for (let k = 2; names.has(n); k++) n = Pp[id].name + k; names.add(n); Pp[id].name = n; }      // 같은 이름이 둘이면 뒤에 번호
    return { P: Pp, ring: PZ.shuffle(ids, PZ.mkRnd(seed)) };
  }
  function solo() { stopGame(); const seed = PZ.seed(); newGame({ solo: true, host: true, me: 'me', hostId: 'me', seed, ...cast([{ id: 'me', name: '부캉이' }], seed) }); hostStart(); }
  function stopGame() { H = null; G = null; Q = []; BL = []; RC = null; thaw(); if (TTS) try { speechSynthesis.cancel(); } catch (e) {} const g = $('#game'); if (g) g.remove(); TG.length = 0; PZ.close(); PZ.coachOff(); }

  // ---------- 끝 ----------
  function over(d) {
    if (!G || G.over) return; G.over = true; G.sc = d.sc; PZ.awake(false); BL.forEach(b => { if (b && b.st !== 'drop') b.st = 'none'; }); RC = null; ST.querySelectorAll('.ry-ring,.ry-here,.ry-say,.ry-rac').forEach(e => e.classList.remove('on')); $('#ryAim').setAttribute('d', '');
    const win = d.clr >= INN, stars = win ? 3 : d.clr >= 6 ? 2 : d.clr >= 3 ? 1 : 0, s = ses(), hs = humans().length, aw = d.aw || [];
    if (G.host || G.solo) PZ.set('plays', PZ.get('plays', 0) + 1); if (s) s.record(stars >= 2); const nb = PZ.best(d.sc); for (const id of G.ring) pose(id, stars ? 'cheer' : 'sad', 6000); hud(); cue();
    if (stars) { PZ.sfx.win(); FX.confetti(win ? 140 : 80); PZ.cheer(win ? .7 : .4); } else PZ.sfx.lose();
    const done = () => { if (!G || !G.over) return; PZ.modal(`${aw.length ? '' : `<div class="hero" style="background-image:url(../crossing/assets/${stars > 1 ? 'bk-win' : stars ? 'bk-cheer' : 'bk-sad'}.webp);width:104px;height:104px"></div>`}<h2>${win ? '🏆 9회 완주!' : d.clr ? `${d.clr}회까지 이었어요` : '다시 이어 볼까요?'}</h2>
      <div class="ry-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><div class="big">${PZ.fmt(d.sc)}점</div>
      <div class="ry-res"><div><small>최고 연속</small><b>${d.bs}번</b></div><div><small>이어 준 공</small><b>${d.st.ps}개</b></div><div><small>나이스 캐치</small><b>${d.st.nice}번</b></div><div><small>번개 송구</small><b>${d.st.qk}번</b></div></div>
      ${aw.length ? `<div class="ry-aw">${aw.map(a => G.P[a.id] ? `<div style="--c:${colOf(a.id)}"><i style="background-image:var(--f-${G.P[a.id].kind})"></i><span>${PZ.esc(G.P[a.id].name)}${a.id === G.me && G.P[a.id].name !== '나' ? ' (나)' : ''}</span><em>${PZ.esc(a.t)} ${PZ.esc(a.v)}</em></div>` : '').join('')}</div>` : ''}
      <p style="font-size:14px;color:var(--sub);margin:5px 0 0">${nb ? '<b style="color:var(--gold);font-weight:normal">🎉 우리 팀 최고 기록!</b>' : hs > 1 ? `${hs}명이 함께 이었어요` : win ? '가족을 불러 함께 이어 보세요!' : '하트를 아끼면 별이 늘어요 (3회 · 6회 · 9회)'}</p>
      <div class="row">${s ? (s.isHost ? '<button class="pz-btn hot" data-a="netAgain">한 판 더</button>' : '<button class="pz-btn ghost" disabled>방장이 「한 판 더」</button>') + '<button class="pz-btn ghost" data-a="netLeave">나가기</button>' : '<button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button>'}</div>`); PZ.rank.submit(d.sc); };
    if (PZ.demo) done(); else setTimeout(done, 1100);
  }

  // ---------- 👨‍👩‍👧 가족이랑 함께 ----------
  function netOpen(code) {
    PZ.net.open({ title: '릴레이 송구 · 팀 협동', min: 2, max: 5,
      rules: '공을 든 사람 화면에 <b>다음 사람 이름</b>이 떠요. 그쪽으로 밀어서 던지고, 공이 오면 눌러서 잡아요. 빈 자리는 🤖 로봇 친구가 채우고, <b>모두 함께 받는 팀 점수</b>예요! 어린 동생은 첫 화면의 <b>🐣 천천히</b>를 켜 주세요.',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: s => {
        stopGame(); const ps = s.players.filter(p => !p.left), host = ps.find(p => p.host); wire(s);
        newGame({ solo: false, host: s.isHost, me: s.me, hostId: host ? host.id : '', seed: s.setup.seed, ...cast(ps, s.setup.seed) });
        const k = KO[G.P[G.me].kind]; PZ.banner('플레이 볼!', `나는 ${k}${jong(k) ? '이에요' : '예요'}`, 1500); if (G.host) hostStart(); else if (G.slowMe) later(1200, () => { if (!G.slow[G.me]) toHost('sl', { v: 1 }); });
      },
      onLobby: () => stopGame(), onExit: () => home() }, code);
  }
  document.addEventListener('visibilitychange', () => { if (!G || G.solo || G.over || !ses()) return; toHost('aw', { v: document.hidden ? 1 : 0 }); });

  // ---------- 첫 연습: 직접 잡고 던져 보기 ----------
  async function tutorial() {
    stopGame(); newGame({ solo: true, host: true, me: 'me', hostId: 'me', seed: 7, ...cast([{ id: 'me', name: '부캉이' }], 7) }); G.ring = ['me', 'b1', 'b3', 'b2', 'b4']; tags(); const g0 = G, ok = () => G === g0; let hook = null; G.tut = (k, d) => hook && hook(k, d); G.slow = {}; const slow0 = G.slowMe; G.slowMe = false; $('#ryCue').innerHTML = '<small>첫 연습</small>';
    const wait = f => new Promise(r => { hook = (k, d) => { const v = f(k, d); if (v !== undefined) { hook = null; r(v); } }; }), nap = ms => new Promise(r => later(ms, r));
    await PZ.coach('공을 떨어뜨리지 않고 <b>이어 던지는</b> 게임이에요. 먼저 잡기! 고리가 <b>딱 맞을 때</b> 화면을 눌러요.', { y: 130, next: '해 볼게요 ▶' }); if (!ok()) return; PZ.coachOff();
    for (let n = 1; ; n++) {   // 잡기
      BL[0] = { st: 'hold', b: 0, n: n * 2, from: 'b3', to: 'me', T: 900, k: '', c: '', t0: now(), sp: 0 }; pose('b3', 'hold'); cue(); await nap(800); if (!ok()) return; startFly(0, { n: n * 2, b: 0, from: 'b3', to: 'me', F: 1500, nx: null }, now()); say('고리가 딱 맞을 때 <b>꾹!</b>'); cue(); hud();
      const q = await wait((k, d) => k === 'ca' ? d.q : k === 'late' ? 0 : undefined); if (!ok()) return; if (q) { gotFx(BL[0], q, 'me'); say(''); break; } dropBall(BL[0], 'me'); BL[0].land = true; pose('me', 'sad', 900); PZ.sfx.bad(); say('괜찮아요, 한 번 더!', 1, 1000); await nap(1300); if (!ok()) return;
    }
    PZ.toast('잘 잡았어요!', 900); await nap(700); if (!ok()) return;
    BL[0] = { st: 'hold', b: 0, n: 101, from: 'me', to: 'b1', T: 9e8, k: '', c: '', t0: now(), sp: 0 }; pose('me', 'hold'); hud(); cue();
    await PZ.coach('이제 던지기! 위에 뜬 이름을 보고, 화면을 <b>강아지 쪽으로 쭉 밀어요</b>.', { y: 172, next: null });
    for (let first = 1; ;) { const id = await wait((k, d) => k === 'tw' ? d.p : undefined); if (!ok()) return; if (first) { PZ.coachOff(); first = 0; } if (id === 'b1') break; say('이름을 다시 봐요. <b>강아지</b>예요!', 1, 1400); PZ.sfx.bad(); }
    startFly(0, { n: 101, b: 0, from: 'me', to: 'b1', F: 850, nx: null }, now()); hud(); cue(); say(''); later(300, () => pose('b1', 'reach')); await nap(850); if (!ok()) return; gotFx(BL[0], 2, 'b1'); G.sk = 1; bar(0); FX.confetti(50); await nap(900); if (!ok()) return;
    await PZ.coach('잘했어요! 기다릴 때는 <b>👏 📣</b> 를 두드려요. 노란 줄이 꽉 차면 <b>🔥 불꽃 타임</b>, 점수가 두 배!', { el: $('.ry-ch.r'), y: 330, round: 50, pad: 6 }); if (!ok()) return;
    await PZ.coach('놓치면 연속이 0이 되고 하트가 하나 줄어요. <b>9회까지</b> 이어 봐요!', { y: 190, next: '시작! ▶' }); if (!ok()) return; PZ.coachOff(); PZ.set('tut', 1); void slow0; solo();
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['공을 들면 위에 <b>다음 사람 이름</b>이 떠요. 화면을 그 친구 쪽으로 <b>밀면</b> 던져요. 친구를 톡 눌러도 돼요.', '공이 나에게 오면 고리가 작아져요. <b>딱 맞을 때</b> 누르면 나이스 캐치!', '이을 때마다 연속이 올라가고 노래가 한 마디씩 나와요. 놓치면 <b>하트</b>가 줄어요. 한 번도 안 놓친 이닝은 하트가 다시 차요.', '이닝마다 새 규칙! 황금공 · 너구리 · 얼굴로 부르기 · 자리 바꾸기 · 뜨거운 공… 9회까지 가면 <b>★★★</b>', '기다리는 사람은 👏 📣 를 두드려 <b>🔥 불꽃 타임</b>(점수 2배)! 너구리도 함께 쫓아요.', '어린 동생은 <b>🐣 천천히</b>를 켜면 시간이 길어지고 저절로 잡혀요. 같은 와이파이에는 폰 한 대만, 나머지는 5G·LTE가 잘 돼요.'];
  const slowTx = () => PZ.opt('relay.slow', false) ? '🐣 천천히 켜짐' : '🐣 천천히 꺼짐';
  function home() {
    stopGame(); PZ.awake(false); preload(); const b = PZ.get('best', 0);
    PZ.title({ key: 'assets/key.webp', en: 'RELAY CHAIN', ko: '릴레이 송구', desc: '이름이 뜬 친구 쪽으로 <b>밀어서</b> 던져요!<br>떨어뜨리지 않고 9회까지 이어 봐요', best: b ? `우리 팀 최고 <b>${PZ.fmt(b)}</b>점` : '',
      onSolo: () => PZ.get('tut', 0) ? solo() : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
    const t = $('.pz-title'); if (t) { const a = t.querySelector('[data-a="solo"]'), v = t.querySelector('[data-a="vs"]'), o = t.querySelector('.opts'); if (a) a.textContent = '▶ 혼자 연습 (로봇과)'; if (v) v.textContent = '👨‍👩‍👧 가족이랑 함께'; if (o) o.insertAdjacentHTML('beforeend', `<button data-a="slow">${slowTx()}</button>`); }
  }
  PZ.on('slow', b => { PZ.setOpt('relay.slow', !PZ.opt('relay.slow', false)); document.querySelectorAll('[data-a="slow"]').forEach(x => { x.textContent = slowTx(); }); if (G) { G.slowMe = PZ.opt('relay.slow', false); if (G.solo) { if (G.slowMe) G.slow[G.me] = 1; else delete G.slow[G.me]; } else toHost('sl', { v: G.slowMe ? 1 : 0 }); } else PZ.toast(PZ.opt('relay.slow', false) ? '시간이 길어지고 저절로 잡혀요' : '보통 빠르기로 해요', 1300); });
  PZ.on('again', () => solo());
  PZ.on('home', home);
  PZ.on('close', () => { PZ.close(); thaw(); });
  PZ.on('pause', () => {
    if (!G || G.over || PZ.isOpen()) return; const net = !!ses(); if (!net) freeze();
    PZ.modal(`<h2>${net ? '경기 중' : '잠깐 멈춤'}</h2><p>${net ? '함께하는 경기는 멈출 수 없어요.<br>나가면 내 자리는 🤖 로봇이 맡아요.' : `${G.inn}회 · ${G.sk}연속 · ${PZ.fmt(G.sc)}점<br>계속하면 멈춘 곳부터 이어져요.`}</p><p><button class="pz-btn ghost" style="min-height:42px;font-size:16px" data-a="slow">${slowTx()}</button></p>
      <div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '경기 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="close" data-pause>계속하기</button></div>`);
  });
  function onBack() {
    if (PZ.isOpen()) { if (!(G && G.over)) { PZ.close(); thaw(); } return true; }
    if (G && !G.over) { if (G.tut) home(); else PZ.ACT.pause(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 3D(view3d.js)가 보는 것 ----------
  const RL = window.RL = { SEAT, CAM, EV, get G() { return G; }, get H() { return H; }, get BL() { return BL; }, get RC() { return RC; }, A, now, spot, seatNo, isBot, settle, racAt, fever, tier, colOf, ballCol, ballAt, hint: () => HT.id, aim: () => aim, live, frozen: () => !!CK.at, at: null, glove: null, hand: null,
    // 시험용
    t: { recv, solo, throwTo, tryCatch, mine, hold, coming, shoo, cheerTap, later, home, tutorial, freeze, thaw, get Q() { return Q; }, INN, PER, WIN } };

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) {
    preload(); PZ.hideTitle(); const c = { P: { me: { name: '나', kind: 'bukang' }, a: { name: '엄마', kind: 'rabbit' }, b: { name: '아빠', kind: 'dog' }, c: { name: '동생', kind: 'cat' }, b4: { name: '수달', kind: 'otter', bot: true } }, ring: ['me', 'b', 'a', 'c', 'b4'] };
    newGame({ solo: false, host: false, me: 'me', hostId: 'a', seed: 1, ...c }); Object.assign(G, { inn: 3, ev: 'rac', hp: 4, hm: 5, sk: 23, bs: 23, sc: 12350, pr: 5, g: 62, slowMe: false }); tags(); hud();
    if (PZ.demo === '1') beginHold({ n: 9, b: 0, from: 'me', to: 'a', T: 9000 }, now() - 1500);
    else if (PZ.demo === '2') { G.sk = 12; startFly(0, { n: 9, b: 0, from: 'c', to: 'me', F: 5200, nx: null }, now() - 1200); BL[0].k = 'gold'; hud(); cue(); }
    else if (PZ.demo === '3') over({ sc: 31840, clr: 9, inn: 9, bs: 47, hp: 3, st: { ps: 88, nice: 21, qk: 17 }, aw: [{ id: 'me', t: '⚡ 번개상', v: '0.8초' }, { id: 'a', t: '🧤 나이스 캐치상', v: '9번' }, { id: 'b', t: '🎯 정확한 송구상', v: '18번 성공' }, { id: 'c', t: '📣 응원상', v: '124번' }] });
    else if (PZ.demo === '4') { beginHold({ n: 9, b: 0, from: 'me', to: 'b', T: 9000, r: 4 }, now() - 900); }
    else if (PZ.demo === '5') { G.fv = now() + 1e7; G.sk = 31; startFly(0, { n: 9, b: 0, from: 'a', to: 'b4', F: 5200, nx: null }, now() - 2000); hud(); cue(); }
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
})();
