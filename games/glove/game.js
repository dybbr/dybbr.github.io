// [D42-01] 글러브 서바이벌 (games/glove/game.js) — 한 판 로그라이크 「매번 다른 시즌」
//   너구리 팀이 사방에서 쇠공을 던져요! 손가락으로 끌어 부캉이를 움직이면, 글러브 · 송구 · 스윙이 저절로 막아요.
//   부서진 공은 ⭐ 별 → 별을 모아 레벨업하면 능력 카드 3장 중 1장. 한 경기 30초를 버티면 승리, 8경기(결승: 너구리 감독)까지.
//   ❤ 를 다 잃으면 시즌 끝. 「오늘의 시즌」은 날짜로 정한 같은 순서(공 · 카드)라 팀 순위가 공정해요.
//   🤝 친구랑 대결: 모두 같은 시즌(같은 씨앗)으로 동시에 시작, 점수 순.
//   그리기: 캔버스 한 장(공 수백 개도 가볍게). 그림은 다른 게임 것을 그대로 불러 씀 — 부캉이(catch · crossing) · 쇠공 · 불꽃공 · 폭탄공 · 황금공(catch) · 너구리(numbase) · 배트(brick)
(function () {
  'use strict';
  const WAVES = 8, WAVE_T = 30;
  const TEAMS = ['너구리즈', '펭귄즈', '다람쥐즈', '고슴도치즈', '수달즈', '부엉이즈', '판다즈', '너구리 감독'];
  const AX0 = 0, AX1 = 360, AY0 = 96, AY1 = 640;   // 경기장 (윗줄 아래)
  // 능력 카드 (lv: 지금 단계 → 다음 단계 설명)
  const AB = {
    orbit: { ic: '🧤', n: '회전 글러브', max: 5, w: 1, d: ['글러브 2개가 부캉이 둘레를 돌며 막아요', '글러브가 3개가 돼요', '글러브 4개 · 더 빨리 돌아요', '글러브 5개 · 더 넓게 돌아요', '글러브 6개 · 힘이 2배!'] },
    throw: { ic: '⚾', n: '자동 송구', max: 5, w: 1, d: ['가까운 공을 향해 저절로 던져요', '더 자주 던지고 공이 1개를 뚫어요', '한 번에 2개씩 던져요', '힘이 2배 · 2개를 뚫어요', '한 번에 3개씩 · 아주 빨리'] },
    swing: { ic: '🏏', n: '풀스윙', max: 5, w: 1, d: ['가끔 크게 휘둘러 둘레의 공을 날려요', '더 자주 휘둘러요', '더 넓게 · 힘이 세져요', '더 자주 · 더 넓게', '아주 넓고 아주 세게!'] },
    feet: { ic: '👟', n: '빠른 발', max: 3, w: .8, d: ['움직이는 속도 +15%', '속도 +15% 더', '속도 +15% 더'] },
    magnet: { ic: '🧲', n: '별 자석', max: 3, w: .8, d: ['별을 끌어오는 거리 +40%', '거리 +40% 더', '거리 +40% 더'] },
    heart: { ic: '❤️', n: '목숨 +1', max: 2, w: .7, d: ['최대 목숨 +1 · 하나 채움', '최대 목숨 +1 · 하나 채움'] },
    helmet: { ic: '⛑️', n: '튼튼 헬멧', max: 2, w: .6, d: ['맞은 뒤 무적 시간이 길어지고 둘레 공을 밀어내요', '무적 시간이 더 길어져요'] },
    star: { ic: '⭐', n: '금빛 별', max: 3, w: .7, d: ['별 경험치 +25%', '+25% 더', '+25% 더'] }
  };
  const EXTRA = { heal: { ic: '💖', n: '회복', d: '목숨을 하나 채워요' }, bonus: { ic: '🪙', n: '보너스', d: '점수 +500' } };
  const ORB = [null, { n: 2, r: 52, sp: 3, dmg: 1 }, { n: 3, r: 54, sp: 3.3, dmg: 1 }, { n: 4, r: 58, sp: 3.6, dmg: 1 }, { n: 5, r: 64, sp: 3.8, dmg: 1 }, { n: 6, r: 68, sp: 4, dmg: 2 }];
  const THR = [null, { cd: 1.1, n: 1, p: 0, dmg: 1 }, { cd: .9, n: 1, p: 1, dmg: 1 }, { cd: .85, n: 2, p: 1, dmg: 1 }, { cd: .75, n: 2, p: 2, dmg: 2 }, { cd: .55, n: 3, p: 2, dmg: 2 }];
  const SWG = [null, { cd: 3, r: 66, dmg: 2 }, { cd: 2.5, r: 70, dmg: 2 }, { cd: 2.3, r: 82, dmg: 3 }, { cd: 1.9, r: 92, dmg: 3 }, { cd: 1.6, r: 104, dmg: 4 }];
  // 공 종류
  const EK = {
    iron: { r: 12, hp: 1, xp: 1, sc: 10, img: 'iron', sz: 28 },
    fire: { r: 10, hp: 1, xp: 2, sc: 15, img: 'fire', sz: 26 },
    big: { r: 21, hp: 6, xp: 5, sc: 50, img: 'bomb', sz: 52 },
    gold: { r: 14, hp: 3, xp: 0, sc: 300, img: 'gold', sz: 32 },
    boss: { r: 30, hp: 110, xp: 0, sc: 3000, img: 'rac', sz: 80 }
  };
  const need = L => Math.round(5 + L * 3 + L * L * .45);
  let S = null;

  PZ.boot({ id: 'glove', unit: '점', bg: { night: '../catch/assets/a-bg-t.jpg' }, onBack, autoPause: false });   // 앱 전환 멈춤은 아래 visibilitychange 가 따로 함
  const ST = PZ.stage, $ = s => ST.querySelector(s);

  // [D53-07] 3D 화면(view3d.js)이 켜지면 2D 는 손 안내(조이스틱)와 폭탄 체력만 그림
  const on3 = () => !!(window.D3 && D3.on);

  // ---------- 그림 ----------
  const SRC = { iron: '../catch/assets/iron.webp', fire: '../catch/assets/fire.webp', bomb: '../catch/assets/bomb.webp', gold: '../catch/assets/gold.webp', rac: '../numbase/assets/rac-idle.webp', racS: '../numbase/assets/rac-shock.webp',
    bk: '../catch/assets/bk-catch.webp', bkOuch: '../crossing/assets/bk-sad.webp', glove: '../crossing/assets/glove.webp', ball: '../catch/assets/ball.webp', bat: '../brick/assets/bat.webp', field: '../catch/assets/a-bg-t.jpg' };
  const IMG = {};
  for (const k in SRC) { const i = new Image(); i.src = SRC[k]; IMG[k] = i; }
  // 작은 크기로 미리 줄여 둔 그림 (매 장면 큰 그림을 줄이지 않게)
  const CACHE = {};
  function spr(k, w, h) {
    const key = k + w + 'x' + h + '@' + dpr, c0 = CACHE[key]; if (c0) return c0;
    const im = IMG[k]; if (!im.complete || !im.naturalWidth) return null;
    const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
    const x = c.getContext('2d'), s = Math.min(c.width / im.naturalWidth, c.height / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    x.drawImage(im, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    return (CACHE[key] = c);
  }

  // ---------- 화면 틀 ----------
  let cv, ctx, dpr = 1, bgC = null;
  function build() {
    const L = document.createElement('div'); L.className = 'pz-layer'; L.id = 'game';
    L.innerHTML = `<canvas id="gv"></canvas>
      <div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small id="gEn">GLOVE SURVIVOR</small><b id="gTeam">1경기</b></div>
        <div class="pz-chip"><small>점수</small><b id="gScore">0</b></div></div>
      <div class="g-hud"><div class="g-lv" id="gLv">Lv 1</div><div class="g-xp"><u id="gXp"></u></div><div class="g-hp" id="gHp"></div></div>
      <div class="g-hud2"><span class="g-t" id="gT">0:30</span><span class="g-ab" id="gAb"></span></div>
      <div class="g-boss" id="gBoss"><b>너구리 감독</b><i><u id="gBossHp"></u></i></div>`;
    ST.insertBefore(L, $('.pz-fx'));
    cv = $('#gv'); ctx = cv.getContext('2d');
    resize(); addEventListener('resize', resize);
    // 끌어서 움직이기 (손가락을 댄 곳이 가운데인 조이스틱)
    const J = { id: null };
    cv.addEventListener('pointerdown', e => { if (!S) return; const p = PZ.local(e, cv); J.id = e.pointerId; S.joy = { ax: p.x, ay: p.y, dx: 0, dy: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener('pointermove', e => { if (!S || !S.joy || e.pointerId !== J.id) return; const p = PZ.local(e, cv); S.joy.dx = p.x - S.joy.ax; S.joy.dy = p.y - S.joy.ay; });
    const up = e => { if (e.pointerId === J.id && S) { S.joy = null; J.id = null; } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  const KEY = {};
  addEventListener('keydown', e => { KEY[e.key.toLowerCase()] = 1; });
  addEventListener('keyup', e => { KEY[e.key.toLowerCase()] = 0; });
  function resize() {
    if (!cv) return; dpr = Math.min(2.5, (window.devicePixelRatio || 1) * (PZ.scale || 1));
    cv.width = Math.round(360 * dpr); cv.height = Math.round(640 * dpr); bgC = null;
  }
  // 바탕: 잔디 (한 번만 그려 둠)
  function bg() {
    if (bgC) return bgC; const im = IMG.field; if (!im.complete || !im.naturalWidth) return null;
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d');
    const sy = im.naturalHeight * .42, sh = im.naturalHeight - sy, s = Math.max(c.width / im.naturalWidth, c.height / sh);
    x.drawImage(im, 0, sy, im.naturalWidth, sh, (c.width - im.naturalWidth * s) / 2, 0, im.naturalWidth * s, sh * s);
    x.scale(dpr, dpr);
    x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 3; x.beginPath(); x.arc(180, 380, 74, 0, 7); x.stroke();
    x.fillStyle = 'rgba(186,120,64,.55)'; x.beginPath(); x.arc(180, 380, 26, 0, 7); x.fill();
    const g = x.createRadialGradient(180, 380, 120, 180, 380, 420); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,6,20,.6)'); x.fillStyle = g; x.fillRect(0, 0, 360, 640);
    return (bgC = c);
  }

  // ---------- 새 시즌 ----------
  function today() { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function newRun(mode, seed) {
    if (!$('#game')) build();
    seed = (seed || +PZ.QS.get('seed') || today()) >>> 0;
    S = { mode, seed, rnd: PZ.mkRnd(seed), crnd: PZ.mkRnd(seed ^ 0x9e3779b9), w: 1, wt: 0, spawnT: .6, evt: {}, en: [], sh: [], st: [], bm: [], fl: [],
      p: { x: 180, y: 400, hp: 3, mh: 3, inv: 0, face: 1, hurt: 0 }, ab: { orbit: 1 }, lv: 1, xp: 0, queue: 0, score: 0, kills: 0, time: 0,
      orbA: 0, thrT: .8, swgT: 2, swgA: 0, paused: false, over: false, brk: 0, joy: null, sfxT: {}, hud: {}, boss: null };
    $('#game').classList.toggle('net', mode === 'race');
    $('#gBoss').classList.remove('on');
    hud(true); PZ.awake(true);
  }
  function play(mode, seed) {
    newRun(mode, seed); waveStart();
    loopOn();
  }
  function waveStart() {
    S.wt = 0; S.spawnT = .8; S.evt = {}; S.brk = 0;
    PZ.banner(S.w === WAVES ? '결승전!' : `${S.w}경기`, `vs ${TEAMS[S.w - 1]}`, 1300);
    $('#gTeam').textContent = `${S.w}경기 · vs ${TEAMS[S.w - 1]}`;
    $('#gEn').textContent = S.w === WAVES ? 'FINAL · 결승' : `SEASON ${S.w} / ${WAVES}`;
    if (S.w === WAVES) PZ.sfx.alarm(); else PZ.sfx.ok();
  }

  // ---------- 나오는 공 ----------
  function edgePos(r) {
    const side = Math.floor(r() * 4), t = r();
    if (side === 0) return { x: AX0 + t * (AX1 - AX0), y: AY0 - 24 };
    if (side === 1) return { x: AX1 + 24, y: AY0 + t * (AY1 - AY0) };
    if (side === 2) return { x: AX0 + t * (AX1 - AX0), y: AY1 + 24 };
    return { x: AX0 - 24, y: AY0 + t * (AY1 - AY0) };
  }
  function add(k, x, y, o) {
    if (S.en.length >= 150 && k !== 'boss') return null;
    const d = EK[k], w = S.w;
    const e = Object.assign({ k, x, y, vx: 0, vy: 0, r: d.r, hp: d.hp + (k === 'big' ? w : 0), mhp: 0, ang: Math.atan2(S.p.y - y, S.p.x - x), hit: 0, oh: 0, warn: 0, life: 0 }, o || {});
    e.mhp = e.hp;
    e.sp = k === 'iron' ? 36 + w * 4.5 : k === 'fire' ? 150 + w * 8 : k === 'big' ? 30 + w * 1.5 : k === 'gold' ? 46 : 22;
    if (k === 'fire') { e.vx = Math.cos(e.ang) * e.sp; e.vy = Math.sin(e.ang) * e.sp; }
    if (k === 'gold') { const a = Math.atan2(380 - y, 180 - x) + (S.rnd() - .5) * .8; e.vx = Math.cos(a) * e.sp; e.vy = Math.sin(a) * e.sp; }
    S.en.push(e); return e;
  }
  function spawn(dt) {
    const w = S.w, r = S.rnd;
    S.spawnT -= dt;
    const gap = w === WAVES ? .55 : w === 1 ? 1.05 : w === 2 ? .85 : Math.max(.2, .92 - w * .09);
    while (S.spawnT <= 0) {
      S.spawnT += gap;
      const n = 1 + (w >= 5 && r() < .35 ? 1 : 0) + (w >= 7 && r() < .3 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const x = r(), p = edgePos(r);
        const wf = w >= 2 ? .12 + w * .025 : 0, wb = w >= 3 ? .05 + w * .012 : 0;
        add(x < wf ? 'fire' : x < wf + wb ? 'big' : 'iron', p.x, p.y, { warn: .6 });
      }
    }
    // 정해진 때 일어나는 일
    const once = (k, t, f) => { if (!S.evt[k] && S.wt >= t) { S.evt[k] = 1; f(); } };
    if (w >= 2) once('gold', 14, () => { const p = edgePos(r); add('gold', p.x, p.y); PZ.toast('✨ 황금공! 3번 맞히면 별이 와르르', 1300); });
    if (w === 4 || w === 6 || w === 7) once('ring', 9, () => {
      const n = 10 + w, R = 230; PZ.toast('⚠️ 너구리들이 둘러쌌어요!', 1300, true); PZ.sfx.alarm();
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; add('iron', S.p.x + Math.cos(a) * R, S.p.y + Math.sin(a) * R); }
    });
    if (w >= 5) once('rain', 20, () => { PZ.toast('🔥 불꽃공 연속!', 1100, true); for (let i = 0; i < 4 + w - 5; i++) { const p = edgePos(r); add('fire', p.x, p.y, { warn: .6 + i * .18 }); } });
    if (w === WAVES) once('boss', 1.5, () => { S.boss = add('boss', 180, AY0 - 40, {}); $('#gBoss').classList.add('on'); PZ.toast('너구리 감독 등장! 불꽃공을 던져요', 1600, true); });
  }

  // ---------- 한 장면 ----------
  function step(dt) {
    if (!S || S.paused || S.over) return;
    S.time += dt;
    const P = S.p, ab = S.ab;
    // 쉬는 시간 (경기와 경기 사이)
    if (S.winT) { S.winT -= dt; if (S.winT <= 0) return end(true); }
    else if (S.brk > 0) { S.brk -= dt; if (S.brk <= 0) { S.w++; waveStart(); } }
    else {
      S.wt += dt; spawn(dt);
      if (S.w < WAVES && S.wt >= WAVE_T) return waveWin();
    }
    // 부캉이 움직임
    let mx = 0, my = 0;
    if (S.joy) { const l = Math.hypot(S.joy.dx, S.joy.dy); if (l > 4) { const k = Math.min(1, l / 34); mx = S.joy.dx / l * k; my = S.joy.dy / l * k; } }
    else { mx = (KEY.arrowright || KEY.d ? 1 : 0) - (KEY.arrowleft || KEY.a ? 1 : 0); my = (KEY.arrowdown || KEY.s ? 1 : 0) - (KEY.arrowup || KEY.w ? 1 : 0); const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } }
    const sp = 128 * (1 + .15 * (ab.feet || 0));
    P.x = Math.max(AX0 + 18, Math.min(AX1 - 18, P.x + mx * sp * dt)); P.y = Math.max(AY0 + 24, Math.min(AY1 - 22, P.y + my * sp * dt));
    if (mx) P.face = mx > 0 ? 1 : -1;
    P.inv = Math.max(0, P.inv - dt); P.hurt = Math.max(0, P.hurt - dt);
    // 공 움직임
    for (const e of S.en) {
      e.life += dt; e.hit = Math.max(0, e.hit - dt);
      if (e.warn > 0) { e.warn -= dt; if (e.k === 'fire') { e.ang = Math.atan2(P.y - e.y, P.x - e.x); e.vx = Math.cos(e.ang) * e.sp; e.vy = Math.sin(e.ang) * e.sp; } if (e.warn > 0 && e.k === 'fire') continue; }
      if (e.k === 'iron' || e.k === 'big' || e.k === 'boss') {
        const want = Math.atan2(P.y - e.y, P.x - e.x); let d = want - e.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
        const turn = (e.k === 'iron' ? 1.5 + .15 * S.w : 1.4) * dt; e.ang += Math.max(-turn, Math.min(turn, d));
        e.vx = Math.cos(e.ang) * e.sp; e.vy = Math.sin(e.ang) * e.sp;
      }
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.kb) { e.x += e.kb.x * dt; e.y += e.kb.y * dt; e.kb.x *= .86; e.kb.y *= .86; if (Math.abs(e.kb.x) + Math.abs(e.kb.y) < 5) e.kb = null; }
      if ((e.k === 'fire' || e.k === 'gold') && e.life > 1.2 && (e.x < -60 || e.x > 420 || e.y < AY0 - 70 || e.y > 700)) e.gone = 1;
      if (e.k === 'boss') { e.y = Math.max(e.y, AY0 + 30); e.shT = (e.shT == null ? 2 : e.shT) - dt; if (e.shT <= 0) { e.shT = Math.max(1.4, 2.6 - (1 - e.hp / e.mhp) * 1.2); bossThrow(e); } }
      // 부캉이와 부딪힘
      if (!e.gone && P.inv <= 0 && (e.x - P.x) ** 2 + (e.y - P.y) ** 2 < (e.r + 14) ** 2) hurt(e);
    }
    weapons(dt);
    // 별
    const mag = 46 * (1 + .4 * (ab.magnet || 0));
    for (const s of S.st) {
      s.t += dt; const dx = P.x - s.x, dy = P.y - s.y, d = Math.hypot(dx, dy);
      if (s.pull || d < mag || S.brk > 0) { s.pull = 1; const v = 260 + s.t * 60; s.x += dx / (d || 1) * v * dt; s.y += dy / (d || 1) * v * dt; }
      if (d < 18) { s.got = 1; gain(s.v); }
      if (s.t > 22) s.got = 1;
    }
    S.en = S.en.filter(e => !e.gone); S.st = S.st.filter(s => !s.got); S.sh = S.sh.filter(s => !s.gone);
    S.bm = S.bm.filter(b => (b.t += dt) < b.life); S.fl = S.fl.filter(f => (f.t += dt) < 1);
    if (S.queue > 0 && !S.picking && !S.over) offer();
    hud();
  }
  function bossThrow(b) {
    const a0 = Math.atan2(S.p.y - b.y, S.p.x - b.x), n = b.hp < b.mhp / 2 ? 7 : 5;
    for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * .26, e = add('fire', b.x, b.y + 10, { warn: 0 }); if (e) { e.ang = a; e.sp = 125; e.vx = Math.cos(a) * 125; e.vy = Math.sin(a) * 125; e.life = 0; } }
    snd('swish');
  }
  function hurt(e) {
    const P = S.p; P.hp--; P.inv = 1.3 + .5 * (S.ab.helmet || 0); P.hurt = .6;
    PZ.vib(90); PZ.sfx.bad(); PZ.shake($('#gv'));
    if (e.k === 'fire' || e.k === 'iron') e.gone = 1;
    // 둘레 공을 밀어냄
    const R = 70 + 30 * (S.ab.helmet || 0);
    for (const o of S.en) { const dx = o.x - P.x, dy = o.y - P.y, d = Math.hypot(dx, dy); if (d < R && o.k !== 'boss') o.kb = { x: dx / (d || 1) * 380, y: dy / (d || 1) * 380 }; }
    S.bm.push({ x: P.x, y: P.y, r: R, t: 0, life: .35, c: '255,80,90' });
    if (P.hp <= 0) end(false);
  }
  // ---------- 무기 ----------
  function weapons(dt) {
    const P = S.p, ab = S.ab, en = S.en;
    // 회전 글러브
    const o = ORB[ab.orbit || 0];
    if (o) {
      S.orbA += o.sp * dt;
      for (let i = 0; i < o.n; i++) {
        const a = S.orbA + i * Math.PI * 2 / o.n, gx = P.x + Math.cos(a) * o.r, gy = P.y + Math.sin(a) * o.r;
        for (const e of en) if (!e.gone && e.oh <= S.time && (e.x - gx) ** 2 + (e.y - gy) ** 2 < (e.r + 15) ** 2 && !(e.warn > 0 && e.k === 'fire')) { e.oh = S.time + .35; dmg(e, o.dmg, gx, gy); }
      }
    }
    // 자동 송구
    const t = THR[ab.throw || 0];
    if (t) {
      S.thrT -= dt;
      if (S.thrT <= 0) {
        const tg = en.filter(e => !e.gone && !(e.k === 'fire' && e.warn > 0)).map(e => ({ e, d: (e.x - P.x) ** 2 + (e.y - P.y) ** 2 })).filter(x => x.d < 300 * 300).sort((a, b) => a.d - b.d);
        if (tg.length) {
          S.thrT = t.cd;
          for (let i = 0; i < t.n; i++) { const e = (tg[i] || tg[0]).e, a = Math.atan2(e.y - P.y, e.x - P.x) + (tg[i] ? 0 : (i - 1) * .2); S.sh.push({ x: P.x, y: P.y - 6, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, p: t.p, dmg: t.dmg, life: 1.1, hit: [] }); }
          snd('throw');
        } else S.thrT = .2;
      }
      for (const s of S.sh) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.life <= 0) { s.gone = 1; continue; }
        for (const e of en) if (!e.gone && !s.hit.includes(e) && (e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (e.r + 7) ** 2 && !(e.warn > 0 && e.k === 'fire')) { s.hit.push(e); dmg(e, s.dmg, s.x, s.y); if (s.p-- <= 0) { s.gone = 1; break; } }
      }
    }
    // 풀스윙
    const g = SWG[ab.swing || 0];
    if (g) {
      S.swgT -= dt; S.swgA = Math.max(0, S.swgA - dt);
      if (S.swgT <= 0 && en.some(e => (e.x - P.x) ** 2 + (e.y - P.y) ** 2 < (g.r + 30) ** 2)) {
        S.swgT = g.cd; S.swgA = .3; snd('swish');
        S.bm.push({ x: P.x, y: P.y, r: g.r, t: 0, life: .3, c: '255,220,120' });
        for (const e of en) { const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy); if (!e.gone && d < g.r + e.r) { dmg(e, g.dmg, e.x, e.y); if (e.k !== 'boss') e.kb = { x: dx / (d || 1) * 300, y: dy / (d || 1) * 300 }; } }
      } else if (S.swgT < 0) S.swgT = 0;
    }
  }
  function dmg(e, n, x, y) {
    if (e.gone) return;
    e.hp -= n; e.hit = .12;
    if (e.hp > 0) { if (e.k === 'boss' || e.k === 'big' || e.k === 'gold') snd('thud'); return; }
    e.gone = 1; S.kills++; S.score += EK[e.k].sc;
    const xp = EK[e.k].xp;
    if (e.k === 'gold') { for (let i = 0; i < 9; i++) drop(e.x + (Math.random() - .5) * 50, e.y + (Math.random() - .5) * 50, 2); PZ.fx.sparks(e.x, e.y, 22); snd('coin'); }
    else if (e.k === 'boss') { bossDown(e); }
    else if (xp) drop(e.x, e.y, xp);
    S.bm.push({ x: e.x, y: e.y, r: e.r + 10, t: 0, life: .25, c: e.k === 'fire' ? '255,140,40' : '255,255,255' });
    if (e.k === 'big') { PZ.fx.sparks(e.x, e.y, 14); snd('pop'); } else snd('pop');
  }
  function drop(x, y, v) { if (S.st.length > 220) { const s = S.st[Math.floor(Math.random() * S.st.length)]; s.v += v; return; } S.st.push({ x, y, v, t: 0 }); }
  function gain(v) {
    S.score += 5 * v; S.xp += v * (1 + .25 * (S.ab.star || 0)); snd('coin');
    while (S.xp >= need(S.lv)) { S.xp -= need(S.lv); S.lv++; S.queue++; }
  }
  // ---------- 능력 고르기 ----------
  function offer() {
    S.picking = true; S.paused = true; S.joy = null;
    const r = S.crnd, pool = [];
    for (const k in AB) { const l = S.ab[k] || 0; if (l < AB[k].max) pool.push({ k, w: AB[k].w * (l === 0 && ['orbit', 'throw', 'swing'].includes(k) ? 1.6 : 1) }); }
    const pick = [];
    while (pick.length < 3 && pool.length) { let t = pool.reduce((a, b) => a + b.w, 0), x = r() * t, i = 0; for (; i < pool.length - 1; i++) { x -= pool[i].w; if (x < 0) break; } pick.push(pool.splice(i, 1)[0].k); }
    while (pick.length < 3) pick.push(pick.includes('heal') ? 'bonus' : 'heal');
    S.cards = pick;
    PZ.sfx.win();
    PZ.modal(`<h2>레벨 업! <span style="color:var(--gold)">Lv ${S.lv - S.queue + 1}</span></h2><p>능력을 <b style="color:var(--cy)">하나</b> 골라요</p>
      <div class="g-cards">${pick.map((k, i) => { const A = AB[k], l = A ? (S.ab[k] || 0) : 0, E = EXTRA[k];
        return `<button class="g-card${A && l === 0 ? ' new' : ''}" data-a="gPick" data-i="${i}"><i>${A ? A.ic : E.ic}</i><div><b>${A ? A.n : E.n}${A ? ` <em>${l === 0 ? 'NEW' : 'Lv ' + (l + 1)}</em>` : ''}</b><span>${A ? A.d[l] : E.d}</span>${A && A.max > 1 ? `<s>${'●'.repeat(l + 1)}${'○'.repeat(A.max - l - 1)}</s>` : ''}</div></button>`; }).join('')}</div>`, 'g-pick');
  }
  PZ.on('gPick', b => {
    if (!S || !S.cards) return; const k = S.cards[+b.dataset.i]; S.cards = null;
    if (AB[k]) { S.ab[k] = (S.ab[k] || 0) + 1; if (k === 'heart') { S.p.mh++; S.p.hp = Math.min(S.p.mh, S.p.hp + 1); } if (k === 'swing' && S.ab.swing === 1) S.swgT = .5; if (k === 'throw' && S.ab.throw === 1) S.thrT = .3; }
    else if (k === 'heal') S.p.hp = Math.min(S.p.mh, S.p.hp + 1);
    else S.score += 500;
    S.queue--; PZ.close(); PZ.sfx.pick(); S.picking = false; S.paused = false; S.last = 0; hud(true);
  });

  // ---------- 경기 승리 · 결승 ----------
  function waveWin() {
    S.brk = 2.6; S.score += 300 * S.w; snd('win', true); PZ.cheer(.35);
    PZ.banner(`${S.w}경기 승리!`, `+${PZ.fmt(300 * S.w)}점 · 남은 공은 별로!`, 1500);
    for (const e of S.en) { if (e.k !== 'boss') { drop(e.x, e.y, 1); e.gone = 1; } }
    if (S.p.hp < S.p.mh) { S.p.hp++; setTimeout(() => PZ.toast('💖 목숨 하나 회복', 1000), 700); }
    prog(true);
  }
  function bossDown(b) {
    $('#gBoss').classList.remove('on'); S.boss = null; S.winT = 1.3; S.p.inv = 9;
    PZ.fx.confetti(140); PZ.burst(b.x, b.y, 200); PZ.sfx.win(); PZ.cheer(.6);
    for (const e of S.en) e.gone = 1;
  }

  // ---------- HUD ----------
  function hud(force) {
    const H = S.hud, set = (id, k, v, html) => { if (force || H[k] !== v) { H[k] = v; const el = $(id); if (html) el.innerHTML = v; else el.textContent = v; } };
    set('#gScore', 'sc', PZ.fmt(S.score));
    set('#gLv', 'lv', 'Lv ' + S.lv);
    const xp = Math.min(100, Math.round(S.xp / need(S.lv) * 100)); if (force || H.xp !== xp) { H.xp = xp; $('#gXp').style.width = xp + '%'; }
    set('#gHp', 'hp', '❤'.repeat(Math.max(0, S.p.hp)) + '<i>' + '♡'.repeat(Math.max(0, S.p.mh - S.p.hp)) + '</i>', true);
    const left = S.w === WAVES ? '결승' : S.brk > 0 ? '승리!' : PZ.clock(Math.max(0, WAVE_T - S.wt) * 1000 + 999);
    set('#gT', 't', (S.w === WAVES ? '👑 ' : '⏱ ') + left);
    set('#gAb', 'ab', Object.keys(S.ab).map(k => `<i>${AB[k].ic}<b>${S.ab[k]}</b></i>`).join(''), true);
    if (S.boss) { const p = Math.max(0, Math.round(S.boss.hp / S.boss.mhp * 100)); if (H.bh !== p) { H.bh = p; $('#gBossHp').style.width = p + '%'; } }
    if (S.mode === 'race' && (!H.pt || S.time - H.pt > .5)) { H.pt = S.time; prog(); }
  }
  // 효과음 (공이 많을 때 소리가 겹쳐 시끄럽지 않게 간격을 둠)
  function snd(k, force) {
    const t = PZ.now(), gap = { pop: 70, coin: 90, throw: 160, swish: 200, thud: 120 }[k] || 0;
    if (!force && t - (S.sfxT[k] || 0) < gap) return; S.sfxT[k] = t;
    if (k === 'throw') PZ.tone(980, .04, 'triangle', .025); else if (k === 'coin') PZ.tone(1320 + Math.random() * 200, .05, 'square', .02); else if (PZ.sfx[k]) PZ.sfx[k]();
  }

  // ---------- 그리기 ----------
  function draw() {
    if (!S) return;
    const c = ctx, P = S.p;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (on3()) { c.clearRect(0, 0, cv.width, cv.height); c.setTransform(dpr, 0, 0, dpr, 0, 0); for (const e of S.en) hpBar(c, e); joy(c); return; }
    const b = bg(); if (b) c.drawImage(b, 0, 0); else { c.fillStyle = '#2f6b2a'; c.fillRect(0, 0, cv.width, cv.height); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 별
    c.fillStyle = '#ffe14a'; c.strokeStyle = '#a86a00'; c.lineWidth = 1.2;
    for (const s of S.st) { const r = s.v >= 5 ? 8 : s.v >= 2 ? 6.5 : 5, tw = 1 + Math.sin(s.t * 8 + s.x) * .12; starPath(c, s.x, s.y, r * tw); c.fill(); c.stroke(); }
    // 불꽃공 예고 선
    c.lineWidth = 3; c.setLineDash([6, 6]);
    for (const e of S.en) if (e.k === 'fire' && e.warn > 0) { c.strokeStyle = `rgba(255,70,40,${.25 + .45 * Math.abs(Math.sin(e.warn * 14))})`; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + Math.cos(e.ang) * 420, e.y + Math.sin(e.ang) * 420); c.stroke(); }
    c.setLineDash([]);
    // 공
    for (const e of S.en) {
      const d = EK[e.k];
      if (e.k === 'boss') { drawBoss(c, e); continue; }
      const im = spr(d.img, d.sz, d.img === 'fire' ? d.sz * 1.9 : d.sz); if (!im) continue;
      c.save(); c.translate(e.x, e.y);
      if (e.k === 'fire') { c.rotate(e.ang - Math.PI / 2); c.drawImage(im, -d.sz / 2, -d.sz * 1.9 + d.sz / 2, d.sz, d.sz * 1.9); }
      else { c.rotate(e.life * (e.k === 'iron' ? 4 : 1.5)); if (e.hit > 0) c.globalAlpha = .55; c.drawImage(im, -d.sz / 2, -d.sz / 2, d.sz, d.sz); }
      c.restore();
      hpBar(c, e);
    }
    // 송구 공
    const bi = spr('ball', 14, 14); if (bi) for (const s of S.sh) c.drawImage(bi, s.x - 7, s.y - 7, 14, 14);
    // 동그라미 효과 (스윙 · 터짐)
    for (const m of S.bm) { const k = m.t / m.life; c.strokeStyle = `rgba(${m.c},${1 - k})`; c.lineWidth = 6 * (1 - k) + 1; c.beginPath(); c.arc(m.x, m.y, m.r * (.5 + .5 * k), 0, 7); c.stroke(); }
    // 부캉이
    const blink = P.inv > 0 && Math.floor(P.inv * 12) % 2;
    if (!blink) {
      const im = spr(P.hurt > 0 ? 'bkOuch' : 'bk', 66, 68);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(P.x, P.y + 28, 22, 7, 0, 0, 7); c.fill();
      if (im) { c.save(); c.translate(P.x, P.y); c.scale(P.face, 1); c.drawImage(im, -33, -38, 66, 68); c.restore(); }
    }
    // 풀스윙 배트
    if (S.swgA > 0) { const g = SWG[S.ab.swing], k = 1 - S.swgA / .3, a = -Math.PI / 2 + k * Math.PI * 2, bt = spr('bat', 60, 60); if (bt) { c.save(); c.translate(P.x, P.y); c.rotate(a); c.drawImage(bt, g.r * .35, -30, 60, 60); c.restore(); } }
    // 회전 글러브
    const o = ORB[S.ab.orbit || 0], gi = spr('glove', 34, 34);
    if (o && gi) for (let i = 0; i < o.n; i++) { const a = S.orbA + i * Math.PI * 2 / o.n; c.save(); c.translate(P.x + Math.cos(a) * o.r, P.y + Math.sin(a) * o.r); c.rotate(a + Math.PI / 2); c.drawImage(gi, -17, -17, 34, 34); c.restore(); }
    // 조이스틱
    joy(c);
  }
  function hpBar(c, e) {
    if (e.k === 'big' && e.hp < e.mhp) { c.fillStyle = '#0009'; c.fillRect(e.x - 18, e.y - 31, 36, 5); c.fillStyle = '#ff5a5a'; c.fillRect(e.x - 18, e.y - 31, 36 * e.hp / e.mhp, 5); }
  }
  function joy(c) {
    if (S.joy) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.beginPath(); c.arc(S.joy.ax, S.joy.ay, 34, 0, 7); c.stroke(); const l = Math.hypot(S.joy.dx, S.joy.dy), k = l > 34 ? 34 / l : 1; c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(S.joy.ax + S.joy.dx * k, S.joy.ay + S.joy.dy * k, 14, 0, 7); c.fill(); }
  }
  function drawBoss(c, e) {
    const im = spr(e.hit > 0 ? 'racS' : 'rac', 64, 104); if (!im) return;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(e.x, e.y + 46, 28, 8, 0, 0, 7); c.fill();
    c.save(); c.translate(e.x, e.y); if (S.p.x < e.x) c.scale(-1, 1); c.drawImage(im, -32, -56, 64, 104); c.restore();
  }
  function starPath(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }

  // ---------- 돌리기 ----------
  let raf = 0;
  function loopOn() { if (!raf) { S.last = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0; if (!S || !$('#game')) return;
    const dt = S.last ? Math.min(1 / 30, (t - S.last) / 1000) : 0; S.last = t;
    if (!document.hidden && !PZ.isOpen()) step(dt);
    draw();
    if (S && !S.stop) raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && S && !S.over && !S.paused && !PZ.net.on() && !S.tut) PZ.ACT.pause(); });

  // ---------- 끝 ----------
  function end(won) {
    if (S.over) return; S.over = true; S.won = won; PZ.awake(false); S.joy = null;
    if (won) S.score += 2000 + S.p.hp * 500;
    hud(true);
    const s0 = S, reach = won ? '시즌 우승' : `${S.w}경기`;
    if (S.mode === 'race') { setTimeout(() => { if (S === s0) PZ.race.finish(-S.score, `${PZ.fmt(S.score)}점 · ${won ? '우승' : S.w + '경기'}`); }, won ? 600 : 900); return; }
    if (!won) { PZ.sfx.lose(); PZ.banner('시즌 끝!', `${S.w}경기에서 멈췄어요`, 1300); }
    setTimeout(() => {
      if (S !== s0) return;
      const nb = PZ.best(S.score); if (nb && !won) { PZ.fx.confetti(); PZ.cheer(.4); }
      const daily = S.seed === today() && !PZ.QS.get('seed');
      PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${won ? 'bk-win' : 'bk-sad'}.webp)"></div><h2>${won ? '🏆 시즌 우승!' : '시즌 끝!'}</h2><div class="big">${PZ.fmt(S.score)}점</div>
        <div class="g-res"><div><small>간 곳</small><b>${reach}</b></div><div><small>레벨</small><b>Lv ${S.lv}</b></div><div><small>부순 공</small><b>${PZ.fmt(S.kills)}</b></div><div><small>시간</small><b>${PZ.clock(S.time * 1000)}</b></div></div>
        <div class="g-abs">${Object.keys(S.ab).map(k => `<span>${AB[k].ic} ${AB[k].n} <b>${S.ab[k]}</b></span>`).join('')}</div>
        ${nb ? '<p><b style="color:var(--gold)">🎉 최고 기록!</b></p>' : ''}<p style="font-size:13.5px;color:var(--sub)">${daily ? '오늘의 시즌은 하루 동안 같은 순서예요. 내일은 새 시즌!' : '연습 시즌이에요.'}</p>
        <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`);
      if (daily) PZ.rank.submit(S.score);
    }, won ? 1500 : 1400);
  }

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; PZ.race.prog(Math.min(.99, (S.w - 1 + Math.min(1, S.wt / WAVE_T)) / WAVES), `${S.w}경기 ${PZ.fmt(S.score)}`, { s: S.score }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '글러브 서바이벌 대결', min: 2, max: 6,
      rules: '모두 <b>같은 시즌</b>(같은 공 · 같은 카드)으로 동시에 시작해요. ❤ 를 다 잃으면 거기서 끝. <b>점수가 높은 사람</b>이 1등!',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }),
      onStart: ses => { stopRun(); play('race', ses.setup.seed); PZ.race.start(ses); prog(true); },
      onLobby: () => { stopRun(); },
      onExit: () => { home(); } }, code);
  }

  // ---------- 첫 연습 ----------
  async function tutorial() {
    newRun('solo'); S.tut = true; S.paused = true; const s0 = S; loopOn();
    S.en = []; add('iron', 60, 200).sp = 0; add('iron', 300, 560).sp = 0; S.en.forEach(e => { e.warn = 0; });
    await PZ.coach('손가락을 화면 <b>아무 데나</b> 대고 끌면 부캉이가 움직여요.', { y: 120 });
    if (S !== s0) return;
    await PZ.coach('너구리 팀이 던진 <b>쇠공</b>에 닿으면 ❤ 하나가 줄어요. 둘레를 도는 <b>글러브</b>가 저절로 막아 줘요!', { y: 120 });
    if (S !== s0) return;
    await PZ.coach('부서진 공은 <b>⭐ 별</b>이 돼요. 별을 모아 <b>레벨 업</b>하면 능력 카드 3장 중 하나를 골라요.', { y: 120 });
    if (S !== s0) return;
    await PZ.coach('<b>30초</b>를 버티면 경기 승리! <b>8경기(결승)</b>까지 가면 시즌 우승이에요.', { y: 120, next: '시작! ▶' });
    if (S !== s0) return;
    PZ.coachOff(); PZ.set('tut', 1); stopRun(); play('solo');
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['손가락을 대고 <b>끌면</b> 부캉이가 움직여요. 막기는 <b>저절로</b>!', '쇠공 · 불꽃공 · 폭탄공에 닿으면 <b>❤ 하나</b>. 빨간 점선은 불꽃공이 날아올 길이에요.', '부서진 공은 <b>⭐ 별</b>. 별을 모아 레벨 업하면 <b>능력 카드 3장 중 1장</b>을 골라요. 같은 카드를 또 고르면 더 세져요.', '<b>30초</b> 버티면 경기 승리, <b>8경기 결승</b>에서 너구리 감독을 이기면 시즌 우승!', '<b>오늘의 시즌</b>은 하루 동안 모두 같은 순서라 팀 순위가 공정해요.'];
  function stopRun() { if (S) S.stop = true; S = null; const g = $('#game'); if (g) g.remove(); cv = null; PZ.close(); PZ.coachOff(); }
  function home() {
    stopRun(); PZ.awake(false); PZ.race.bar();
    const b = PZ.get('best', 0), d = new Date();
    PZ.title({ key: 'assets/key.webp', en: 'GLOVE SURVIVOR', ko: '글러브 서바이벌',
      desc: `사방에서 날아오는 공을 버텨라!<br>끌어서 움직이면 <b>막기는 저절로</b> · 이기면 능력 1장`,
      best: `<b style="color:var(--cy);font:inherit">📅 오늘의 시즌 ${d.getMonth() + 1}월 ${d.getDate()}일</b>${b ? ` · 내 최고 <b>${PZ.fmt(b)}</b>점` : ''}`,
      onSolo: () => PZ.get('tut', 0) ? play('solo') : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  PZ.on('again', () => { stopRun(); play('solo'); });
  PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S || S.over || S.picking) return; const net = PZ.net.on(); S.joy = null;
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '공도 같이 멈췄어요. 나가면 대결이 끝나요.' : '공도 같이 멈췄어요.'}</p>
      <div class="g-abs">${Object.keys(S.ab).map(k => `<span>${AB[k].ic} ${AB[k].n} <b>${S.ab[k]}</b></span>`).join('')}</div>
      <div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '대결 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('resume', () => { PZ.close(); if (S) S.last = 0; });
  function onBack() {
    if (PZ.isOpen()) { if (S && S.picking) return true; if (S && !S.over) PZ.ACT.resume(); else PZ.close(); return true; }
    if (S && !S.over && !S.tut) { PZ.ACT.pause(); return true; }
    if (!PZ.titleOn) { home(); return true; }
    return false;
  }

  // ---------- 시작 ----------
  const room = window.DYNet && DYNet.roomFromUrl();
  if (PZ.demo) {
    PZ.hideTitle(); newRun('solo', 20261214); S.w = 5; S.lv = 11; S.score = 18450; S.kills = 412; S.xp = 30; S.p.hp = 2; S.p.mh = 4; S.ab = { orbit: 3, throw: 2, swing: 1, magnet: 1, heart: 1 }; S.wt = 17; S.evt = { gold: 1, ring: 1 };
    waveStart(); PZ.banner('', '', 1); S.wt = 17; S.p.inv = 99;
    const r = PZ.mkRnd(5);
    for (let i = 0; i < 46; i++) { const a = r() * 7, d = 90 + r() * 220; add(r() < .15 ? 'fire' : r() < .12 ? 'big' : 'iron', 180 + Math.cos(a) * d, 400 + Math.sin(a) * d * 1.3, { warn: 0 }); }
    for (let i = 0; i < 26; i++) drop(30 + r() * 300, 130 + r() * 480, r() < .2 ? 2 : 1);
    S.time = 100; S.orbA = .7; S.swgA = .14;
    S.en.forEach(e => { e.life = r() * 3; });
    S.joy = null; S.paused = true; S.p.inv = 0; hud(true);
    add('fire', 384, 230, { warn: .35 });
    if (PZ.demo === '2') { S.queue = 1; S.paused = false; offer(); }
    else if (PZ.demo === '3') { S.w = 8; S.ab.orbit = 5; S.ab.throw = 4; S.ab.swing = 3; S.ab.feet = 2; S.lv = 24; S.kills = 1203; S.time = 262; S.score = 61250; S.p.hp = 3; S.over = false; S.paused = false; S.en = []; end(true); }
    loopOn();
  } else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  window.__gl = { EK, ORB, SWG, get S() { return S; }, step, add, offer, need, play, end };
})();
