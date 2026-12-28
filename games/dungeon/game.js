// [D58-03] 주루 던전 (games/dungeon/game.js) — 한 칸씩 움직이는 턴제 로그라이크
//   화면을 밀면 부캉이가 한 칸, 그다음 수비수도 한 번. 수비수가 다음에 갈 곳은 늘 빨간 칸으로 보임. 턴이 끝날 때 빨간 칸이면 아웃, 베이스 위는 언제나 세이프.
//   홈 → 1루 → 2루 → 3루 → 홈 = 1점 = 경기 승리. 이길 때마다 능력 카드 3장 중 1장. 한 경기에서 3아웃이면 시즌 끝, 8경기(결승: 너구리 감독)까지.
//   📅 오늘의 시즌은 날짜로 정한 같은 판 · 같은 카드라 팀 순위가 공정해요. 🎲 아무 시즌은 연습. 🤝 대결은 4경기.
//   규칙(판 만들기 · 수비수 · 도구)은 logic.js. 여기는 화면 · 손 · 점수. 3D 는 view3d.js 가 V(보이는 것)를 그대로 읽어 그림
(function () {
  'use strict';
  const L = window.DGL, AT = window.DG_ATLAS, { W, H, N, NB, X, Y, WALL, WET, DOOR, BASE } = L, C = 54;
  const SEASON = [1, 2, 3, 4, 5, 6, 7, 8], RACE = [2, 4, 6, 8], THEME = ['', 'grass', 'grass', 'rain', 'rain', 'brick', 'brick', 'dome', 'dome'];
  const TEAM = ['', '강아지즈', '너구리즈', '고양이즈', '비구름즈', '토끼즈', '포수즈', '올스타즈', '너구리 감독'], BN = ['홈', '1루', '2루', '3루'];
  // 수비수: 이름 · 움직이는 법 · 그림 · 키(px)
  const FOE = {
    dog: { n: '왔다 갔다 강아지', d: '한 줄을 왔다 갔다 해요. 막히면 돌아서요.', pic: 'field', h: 60 },
    rac: { n: '쫓아오는 너구리', d: '나를 쫓아와요. 두 번 움직이면 한 번 쉬어요.', pic: 'rac', h: 68 },
    cat: { n: '덮치는 고양이', d: '같은 줄에 서면 세 칸을 훌쩍 덮쳐요.', pic: 'cat0', h: 64 },
    rab: { n: '깡충 토끼', d: '두 턴에 한 번, 벽도 넘어 두 칸을 뛰어요.', pic: 'rabbit0', h: 70 },
    pit: { n: '송구하는 포수', d: '세 턴에 한 번 앞으로 공을 던져요. 숫자를 보고 비켜요.', pic: 'catcher', h: 66 },
    boss: { n: '너구리 감독', d: '세 번 쫓아온 다음, 네 방향으로 두 칸씩 호통을 쳐요.', pic: 'bosL', h: 88 }
  };
  // 능력 카드 (lv: 지금 단계 → 다음 단계 설명)
  const AB = {
    slide: { ic: 'glove', n: '슬라이딩 장갑', max: 3, w: 1, d: ['경기마다 슬라이딩을 한 번 더 써요', '경기마다 슬라이딩 한 번 더!', '경기마다 슬라이딩 한 번 더!'] },
    dash: { ic: 'shoe', n: '번개 신발', max: 3, w: 1, d: ['경기마다 2칸을 한 번 더 써요', '경기마다 2칸 한 번 더!', '경기마다 2칸 한 번 더!'] },
    ice: { ic: 'ice', n: '얼음 주머니', max: 3, w: 1, d: ['경기마다 얼음을 한 번 더 써요', '얼음이 한 턴 더 오래가요', '경기마다 얼음 한 번 더!'] },
    helm: { ic: 'helm', n: '튼튼 헬멧', max: 2, w: 1, d: ['경기마다 태그를 한 번 막아 줘요', '경기마다 두 번까지 막아 줘요'] },
    lead: { ic: 'clock', n: '빠른 스타트', max: 2, w: .9, d: ['베이스에서 출발하면 수비수가 한 턴 멈칫해요', '두 턴 동안 멈칫해요'] },
    vault: { ic: 'vault', n: '담장 넘기', max: 2, w: .9, d: ['경기마다 벽을 한 번 뛰어넘어요', '경기마다 두 번 뛰어넘어요'] },
    mag: { ic: 'mag', n: '자석 글러브', max: 2, w: .8, d: ['바로 옆 칸 아이템을 끌어와요', '두 칸 떨어진 아이템까지 끌어와요'] },
    gold: { ic: 'gbat', n: '황금 배트', max: 2, w: .8, d: ['금공 점수가 2배', '금공 점수가 3배'] },
    brave: { ic: 'fire', n: '승부사', max: 2, w: .8, d: ['아슬아슬 점수 3배 · 세 번마다 도구 하나', '아슬아슬 점수 5배'] },
    eye: { ic: 'bino', n: '작전 망원경', max: 1, w: .8, d: ['수비수가 그다음에 갈 칸도 노랗게 보여요'] },
    nap: { ic: 'moon', n: '자장가', max: 2, w: .6, d: ['수비수 한 명이 경기 내내 쿨쿨 자요', '두 명이 쿨쿨 자요'] },
    guts: { ic: 'heart', n: '연장전', max: 1, w: .6, d: ['아웃을 하나 더 버텨요 (4아웃까지)'] }
  };
  const TOOL = { slide: { ic: 'glove', n: '슬라이딩' }, ice: { ic: 'ice', n: '얼음' }, dash: { ic: 'shoe', n: '2칸' } };
  const PT = { gold: 100, near: 30, ko: 50, base: 40, win: w => 200 + 100 * w, step: 10, clean: 150, hot: 1.5, cup: 2000 };
  let S = null, V = null, B0 = { x: 18, y: 118, z: 1 };

  PZ.boot({ id: 'dungeon', unit: '점', bg: { night: '../brick/assets/bg-night.jpg' }, onBack });
  const ST = PZ.stage, $ = s => ST.querySelector(s), on3 = () => !!(window.D3 && D3.on && V3.at), V3 = {}, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 그림 ----------
  const IMG = {}, img = (k, src) => { const i = new Image(); i.src = src; return (IMG[k] = i); }, ok = k => { const i = IMG[k]; return i && i.complete && i.naturalWidth ? i : null; };
  img('ch', 'assets/chars.webp?v=2'); img('ti', 'assets/tiles.webp'); img('ic', 'assets/icons.webp');
  const plate = t => IMG['p_' + t] || img('p_' + t, `assets/plate-${t}.webp`);
  const icon = (k, cls = '') => { const [x, y] = AT.ic[k]; return `<i class="ic ${cls}" style="background-position:${x / 7 * 100}% ${y * 100}%"></i>`; };
  const pic = (k, h) => { const a = AT.ch[k], s = h / a[3]; return `<i class="sp" style="width:${a[2] * s}px;height:${h}px;background-size:${1240 * s}px auto;background-position:${-a[0] * s}px ${-a[1] * s}px"></i>`; };

  // ---------- 움직임 (멈춤 창이 뜨면 같이 멈추도록 시계는 하나만 씀: setTimeout 안 씀) ----------
  const TW = [], EZ = { out: k => 1 - (1 - k) ** 3, in: k => k * k, io: k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, lin: k => k, back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
  const tw = (ms, f, ez = EZ.out) => new Promise(r => { TW.push({ t: 0, d: Math.max(.001, ms / 1000), f, ez, r }); }), wait = ms => tw(ms, () => {});
  const lerp = (a, b, k) => a + (b - a) * k;

  // ---------- 화면 틀 ----------
  let cv, ctx, dpr = 1, bgC = null, vig = null;
  function build() {
    const el = document.createElement('div'); el.className = 'pz-layer'; el.id = 'game';
    el.innerHTML = `<canvas id="gv"></canvas>
      <div class="pz-top"><button class="pz-ib" data-a="pause" aria-label="멈춤">‖</button><div class="tt"><small id="gEn">BASE DUNGEON</small><b id="gTeam">1경기</b></div><div class="pz-chip"><small>점수</small><b id="gScore">0</b></div></div>
      <div class="d-info"><div class="d-road" id="gRoad"></div><div class="d-outs" id="gOuts"></div><div class="d-step" id="gStep"></div></div>
      <div class="d-tip" id="gTip"></div><div class="d-who" id="gWho"></div>
      <div class="d-tools"><button class="d-tool wt" data-a="tWait">${icon('hour')}기다리기</button>${Object.keys(TOOL).map(k => `<button class="d-tool" data-a="tUse" data-k="${k}">${icon(TOOL[k].ic)}${TOOL[k].n}<em>0</em></button>`).join('')}</div>
      <div class="d-veil"></div><div class="d-stamp"></div>`;
    ST.insertBefore(el, $('.pz-fx')); cv = $('#gv'); ctx = cv.getContext('2d'); resize();
  }
  addEventListener('resize', () => resize());
  function resize() { if (!cv) return; dpr = Math.min(2.6, Math.max(1, (window.devicePixelRatio || 1) * (PZ.scale || 1))); cv.width = Math.round(360 * dpr); cv.height = Math.round(640 * dpr); bgC = vig = null; }
  // 칸 자리 → 무대 px (h = 바닥에서 몇 칸 위). 3D 가 켜져 있으면 그 카메라로 본 자리
  function at(x, y, h = 0) { return on3() ? V3.at(x, y, h) : { x: B0.x + (x + .5) * C * B0.z, y: B0.y + (y + .5) * C * B0.z - h * 30 * B0.z, s: B0.z }; }
  const atI = (i, h) => at(X(i), Y(i), h);

  // ---------- 손: 밀기 · 톡 · 꾹 누른 채 계속 달리기 · 방향키 ----------
  const J = { id: null };
  // 화면 어디를 밀어도 됨 (태블릿 가로에서는 양옆 빈 자리도). 단추 · 창 위에서 시작한 것만 빼고
  const mine0 = t => t === document.body || t === document.documentElement || !!(t.closest && (t.id === 'd3cv' || (t.closest('#pzStage') && !t.closest('button, .pz-ov, .pz-title, a, input'))));
  addEventListener('pointerdown', e => { if (!S || !cv || J.id != null || PZ.isOpen() || PZ.titleOn || !mine0(e.target)) return; const p = PZ.local(e, cv); Object.assign(J, { id: e.pointerId, x: p.x, y: p.y, d: -1, t: performance.now(), run: 0 }); });
  addEventListener('pointermove', e => {
    if (!S || !cv || e.pointerId !== J.id) return; const p = PZ.local(e, cv), dx = p.x - J.x, dy = p.y - J.y, far = J.d < 0 ? 17 : 26; if (Math.max(Math.abs(dx), Math.abs(dy)) < far) return;
    const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); J.x = p.x; J.y = p.y; if (d === J.d) return; J.d = d; J.run = performance.now() + 330; go(d);      // 손을 떼지 않아도 바로 움직임. 다른 쪽으로 꺾으면 또 움직임
  });
  const lift = e => { if (e.pointerId !== J.id) return; J.id = null; if (S && cv && e.type === 'pointerup' && J.d < 0 && performance.now() - J.t < 600 && !PZ.isOpen()) { const p = PZ.local(e, cv); tap(p.x, p.y); } J.d = -1; };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  const cellAt = (x, y) => { if (on3() && V3.pick) return V3.pick(x, y); const cx = Math.floor((x - B0.x) / C / B0.z), cy = Math.floor((y - B0.y) / C / B0.z); return cx < 0 || cy < 0 || cx >= W || cy >= H ? -1 : L.at(cx, cy); };
  function tap(px, py) {
    const i = cellAt(px, py), G = S.G; if (i < 0 || !G) return; const f = L.foeAt(G, i), dx = X(i) - X(G.p), dy = Y(i) - Y(G.p);
    if (f && !S.arm) return who(G.f.indexOf(f)); if (!dx && !dy) return S.arm ? 0 : turn({ t: 'wait' });
    if (Math.abs(dx) + Math.abs(dy) === 1 || S.arm || !dx || !dy) go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  }
  const KEYS = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 };
  addEventListener('keydown', e => {
    if (!S || !S.G || PZ.isOpen() || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase();
    if (k in KEYS) { e.preventDefault(); go(KEYS[k]); } else if (k === ' ') { e.preventDefault(); if (!e.repeat) turn({ t: 'wait' }); } else if (k === '1' || k === '2' || k === '3') use(['slide', 'ice', 'dash'][k - 1]);
  });
  function go(d) { if (!S || S.over) return; whoOff(); if (S.arm === 'slide') return turn({ t: 'slide', d }); turn({ t: 'go', d }); }
  function use(k) {
    if (!S || !S.G || S.busy || S.over || S.lock === 'tool') return; const G = S.G; whoOff();
    if (S.arm === k) { S.arm = ''; PZ.sfx.undo(); return hud(); }
    if (G.tools[k] < 1) { PZ.sfx.bad(); return PZ.toast('이 도구는 다 썼어요', 900, true); }
    if (k === 'ice') { S.arm = ''; if (G.frz) return PZ.toast('이미 얼어 있어요', 900); return turn({ t: 'ice' }); }
    if (k === 'dash' && G.dbl) return; S.arm = k; PZ.sfx.pick(); hud();
  }
  PZ.on('tWait', () => { whoOff(); if (S) { S.arm = ''; turn({ t: 'wait' }); } }); PZ.on('tUse', b => use(b.dataset.k));
  // 수비수를 누르면 움직이는 법을 알려 줌
  let whoT = 0;
  function who(k) { const f = S.G.f[k], F = FOE[f.k], p = atI(f.i, 0), el = $('#gWho'); el.innerHTML = `<b>${F.n}</b>${f.z ? '쿨쿨 자고 있어요. 이번 경기에는 안 움직여요.' : F.d}`; el.style.left = Math.max(112, Math.min(248, p.x)) + 'px'; el.style.top = Math.max(150, p.y - 48 * p.s) + 'px'; el.classList.add('on'); whoT = 3.2; PZ.sfx.tap(); }
  function whoOff() { const el = $('#gWho'); if (el) el.classList.remove('on'); whoT = 0; }

  // ---------- 시즌 ----------
  function today() { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  const rk = k => (S.R[k] || 0), lvl = () => S.list[S.k];
  function newRun(mode, seed, from) {
    stopRun(); build(); S = { mode, seed: seed >>> 0, list: mode === 'race' ? RACE : SEASON, k: 0, score: 0, R: {}, st: { gold: 0, near: 0, ko: 0, steps: 0, par: 0, outs: 0, star: 0, hot: 0 }, t: 0, G: null, arm: '', busy: false, over: false };
    if (from) Object.assign(S, from); V = null; $('#game').classList.toggle('net', mode === 'race'); B0 = mode === 'race' ? { x: 34.4, y: 157, z: .9 } : { x: 18, y: 118, z: 1 }; if (mode === 'race') ST.querySelector('.d-tools').style.top = '585px'; PZ.awake(true); loop();
  }
  // 이어하기: 경기를 시작할 때 · 아웃될 때 · 이겼을 때 적어 둠 (아웃 수도 같이 → 껐다 켜도 아웃은 그대로)
  function save(phase) { if (!S || S.mode === 'race' || S.tut || PZ.demo || S.over) return; PZ.set('save', { v: 1, mode: S.mode, seed: S.seed, k: S.k, score: S.score, R: S.R, st: S.st, t: Math.round(S.t), hot: S.hot || 0, outs: S.G && phase === 'play' ? S.G.outs : 0, phase, picks: S.picks || 0, tally: S.tally || null }); }
  const drop = () => { if (S && S.mode !== 'race' && !S.tut && !PZ.demo) PZ.set('save', null); };
  const gear = () => ({ tools: { slide: 2 + rk('slide'), ice: 1 + (rk('ice') > 0) + (rk('ice') > 2), dash: 1 + rk('dash') }, iceT: 2 + (rk('ice') > 1), sh: rk('helm'), mag: rk('mag'), lead: rk('lead'), vault: rk('vault'), max: 3 + rk('guts'), nap: rk('nap'), brave: rk('brave') });

  // 오늘의 상대: 나오는 수비수와 움직이는 법
  function vs() {
    const w = lvl(), n = S.k + 1, fin = S.k === S.list.length - 1; S.arm = ''; S.over1 = 0; S.busy = S.show = true; S.BN = S.B = L.gen(S.seed, w); S.hot = 0; S.BH = w > 1 && S.mode !== 'race' ? L.gen(S.seed, w, 1) : null; plate(THEME[w]); S.G = L.start(S.B, gear()); sync(); V.redA = 0; hud(true);
    const seen = PZ.get('seen', {}), cnt = {}; S.BN.f.forEach(f => { cnt[f.k] = (cnt[f.k] || 0) + 1; }); const ks = Object.keys(cnt).sort((a, b) => (seen[a] ? 1 : 0) - (seen[b] ? 1 : 0)); bgC = null;
    PZ.modal(`<h2><small>${fin ? 'FINAL' : `GAME ${n} / ${S.list.length}`}</small>${fin ? '결승전!' : `${n}경기`} · ${TEAM[w]}</h2><div class="d-foes">${ks.map(k => `<div class="d-foe"><span class="pic">${pic(FOE[k].pic, k === 'boss' ? 54 : 48)}</span><div><b>${FOE[k].n}${seen[k] ? '' : ' <em>NEW</em>'}</b><span>${FOE[k].d}</span></div>${cnt[k] > 1 ? `<i class="n">×${cnt[k]}</i>` : ''}</div>`).join('')}</div>
      <div class="row"><button class="pz-btn hot" data-a="gGo">${fin ? '결승 시작!' : '경기 시작'}</button></div>
      ${S.BH ? `<button class="d-hot" data-a="gHot">${icon('fire')}<div><b>도전 경기</b><span>수비수 ${S.BH.f.length}명 · 점수 1.5배 · 이기면 카드 2장</span></div></button>` : ''}`, 'd-m d-vs');
    ks.forEach(k => { seen[k] = 1; }); S.newSeen = seen;
  }
  PZ.on('gGo', () => S && startGame(0)); PZ.on('gHot', () => S && startGame(1));
  function startGame(hot, outs) {
    PZ.close(); S.show = false; if (S.newSeen && !PZ.demo) { PZ.set('seen', S.newSeen); S.newSeen = null; } S.hot = hot ? 1 : 0; S.B = hot ? S.BH : S.BN; S.G = L.start(S.B, gear()); S.G.outs = Math.min(outs || 0, S.G.max - 1); S.pts = 0; S.busy = true; S.next = null; S.arm = '';
    bgC = null; sync(); hud(true); save('play'); prog(true); enter();
  }
  // 경기 시작: 수비수가 하나씩 내려오고 부캉이가 타석에서 나옴
  async function enter() {
    const me = S, w = lvl(), fin = S.k === S.list.length - 1; V.redA = 0; V.p.a = 0; V.f.forEach(f => { f.h = 5; f.a = 0; }); PZ.banner(fin ? '결승전!' : `${S.k + 1}경기`, S.hot ? `도전 경기 · vs ${TEAM[w]}` : `vs ${TEAM[w]}`, 1150); if (fin || S.hot) PZ.sfx.alarm(); else PZ.sfx.ok();
    V.f.forEach((f, k) => { wait(260 + k * 90).then(() => { tw(330, q => { f.h = 5 * (1 - q) ** 2; f.a = Math.min(1, q * 3); }, EZ.lin).then(() => { squash(f); PZ.sfx.thud(); dustAt(f.x, f.y, 5); }); }); });
    await wait(300 + V.f.length * 90); tw(260, k => { V.p.a = Math.min(1, k * 2); V.p.h = Math.sin(k * Math.PI) * .7; }, EZ.lin).then(() => { squash(V.p); dustAt(V.p.x, V.p.y, 6); }); await wait(420); if (S !== me) return; await tw(180, k => { V.redA = k; }); if (S !== me) return; S.busy = false; hud(); again();
  }

  // ---------- 한 턴 ----------
  async function turn(a) {
    if (!S || !S.G || S.over || S.lock) return; if (S.busy) { S.next = a; return; } const G = S.G, me = S;
    if (S.arm === 'dash' && a.t === 'go' && !L.peek(G, a.d).block) L.act(G, { t: 'dash' });
    const p0 = G.p, ev = L.act(G, a); if (!ev.length) return; if (ev[0].e === 'no') return nope(ev[0]);
    S.arm = ''; S.busy = true; hud(); await show(ev, p0); if (S !== me) return; S.busy = false; if (S.onTurn) S.onTurn(a, ev); hud(); again();
  }
  // 밀어 둔 다음 움직임 · 꾹 누르고 있으면 계속 달리기 (다음 칸이 빨갛거나 무슨 일이 생기면 저절로 멈춤)
  function again() { if (!S || S.busy || S.over) return; if (S.next) { const n = S.next; S.next = null; turn(n); } }
  function autorun() { if (!S || S.busy || S.over || !S.G || S.lock || S.arm || J.id == null || J.d < 0 || performance.now() < J.run) return; const m = L.peek(S.G, J.d); if (m.block || m.door || m.vault || S.stopRun || L.danger(S.G, m.to).length) return; J.run = 0; go(J.d); }
  function nope(e) {
    const D = [[0, -1], [1, 0], [0, 1], [-1, 0]][e.d] || [0, 0], p = V.p, x = X(S.G.p), y = Y(S.G.p); if (e.why === 'tool') return PZ.sfx.bad(); PZ.sfx.undo(); if (!on3()) p.face = D[0] || p.face; p.yaw = e.d; tw(150, k => { const q = Math.sin(k * Math.PI) * .16; p.x = x + D[0] * q; p.y = y + D[1] * q; }, EZ.lin);
    if (e.why === 'foe') tip('수비수가 막고 있어요', 1.4);
  }
  function add(n, i, txt, c) { if (!n) return; n = Math.round(n); S.score += n; S.pts += n; if (i != null) { const p = typeof i === 'number' ? atI(i, 1.5) : i; PZ.pop(p.x, p.y, (txt ? txt + ' ' : '') + '+' + n, c); } }
  const squash = o => tw(190, k => { const q = Math.sin(k * Math.PI) * (1 - k * .4); o.sx = 1 + q * .16; o.sy = 1 - q * .16; }, EZ.lin).then(() => { o.sx = o.sy = 1; });
  const dustAt = (x, y, n) => { const p = at(x, y, 0); PZ.fx.dust(p.x, p.y + 12 * p.s, n || 6, lvl() > 6 ? 'rgba(170,190,255,.4)' : 'rgba(224,176,122,.5)'); };

  async function show(ev, p0) {
    const G = S.G, p = V.p, one = k => ev.find(e => e.e === k), mv = one('foes'), out = one('out'), g = one('go'), sl = one('slide'), door = one('door'), sh = one('shield'), me = S; V.pre = 1;
    if (one('ice')) return freeze();
    let ms = 0, mine = Promise.resolve(); p.t0 = V.t;
    if (g) {
      const n = g.path.length, x0 = X(p0), y0 = Y(p0), D = g.d; p.yaw = D; if (D === 1) p.face = 1; if (D === 3) p.face = -1; p.stepN = (p.stepN || 0) + 1; p.pose = D === 0 ? 'back' : 'run';
      if (g.vault) { ms = 330; p.pose = 'jump'; PZ.sfx.swish(); mine = tw(ms, k => { p.x = lerp(x0, X(g.path[0]), k); p.y = lerp(y0, Y(g.path[0]), k); p.h = Math.sin(k * Math.PI) * 1.7; p.r = calm ? 0 : k * Math.PI * 2 * (D === 3 ? -1 : 1); }, EZ.lin).then(() => { p.r = 0; p.h = 0; squash(p); dustAt(p.x, p.y, 10); PZ.sfx.thud(); }); }
      else {
        S.combo = one('safe') || mv ? (S.combo || 0) + 1 : 0; PZ.sfx.step(Math.min(9, S.combo)); ms = 135 + (n - 1) * 85; dustAt(p.x, p.y, 3); const tilt = D === 1 ? .12 : D === 3 ? -.12 : 0;
        mine = (async () => {
          let a = p0; for (let i = 0; i < n; i++) { const b = g.path[i], x1 = X(a), y1 = Y(a), wet = i > 0; if (i === 1) { p.pose = 'slide'; p.h = 0; PZ.noise(.25, .05, 1800); } await tw(wet ? 85 : 135, k => { p.x = lerp(x1, X(b), k); p.y = lerp(y1, Y(b), k); if (!wet) { p.h = Math.sin(k * Math.PI) * .34; p.r = Math.sin(k * Math.PI) * tilt; } }, wet ? EZ.lin : EZ.io); if (wet) splash(b); a = b; }
          p.h = 0; p.r = 0; squash(p); dustAt(p.x, p.y, n > 1 ? 9 : 4);
        })();
      }
    }
    if (sl) {
      const D = sl.d, n = sl.path.length, x0 = X(p0), y0 = Y(p0), to = n ? sl.path[n - 1] : p0; p.yaw = D; if (D === 1) p.face = 1; if (D === 3) p.face = -1; p.pose = 'dive'; ms = 90 + Math.max(1, n) * 62; PZ.noise(.4, .09, 900); PZ.tone(300, .3, 'sawtooth', .03, 500); V.lines = { d: D, a: 1, x0, y0 }; let hitN = 0; const left = sl.hit.slice();
      mine = tw(ms, k => {
        p.x = lerp(x0, X(to), k); p.y = lerp(y0, Y(to), k); if (!calm) V.shake = 2.4; if (Math.random() < .6) dustAt(p.x, p.y, 2);
        for (const h of left.slice()) { const f = V.f[h]; if (Math.abs(f.x - p.x) + Math.abs(f.y - p.y) < .75 || k >= 1) { left.splice(left.indexOf(h), 1); hitN++; smack(h, D, hitN); } }
      }, EZ.io).then(async () => { p.pose = 'ready'; squash(p); tw(260, k => { V.lines && (V.lines.a = 1 - k); }).then(() => { V.lines = null; }); if (hitN > 1) { add(hitN === 2 ? 100 : 250, to, hitN === 2 ? '더블!' : '볼링!', '#ffe14a'); PZ.cheer(.3); } });
    }
    if (one('wait')) { p.pose = G.c[G.p] === BASE ? 'idle' : 'ready'; squash(p); ms = 60; }
    // 수비수는 내가 거의 도착할 때 움직이기 시작 (차례가 보이면서도 답답하지 않게)
    const theirs = mv ? wait(Math.max(40, ms - 60) + (door ? 230 : 0)).then(() => foes(mv, out)) : null;
    await mine; if (S !== me) return;
    if (door) await through(door); if (S !== me) return;
    for (const e of ev) {
      if (e.e === 'item') { const gold = e.k === 'gold'; V.items[e.i] = ''; if (gold) { S.st.gold++; add(PT.gold * (1 + rk('gold')), e.i, '', '#ffe14a'); PZ.sfx.coin(); } else { const q = atI(e.i, 1.3); PZ.pop(q.x, q.y, TOOL[e.k].n + ' +1', '#8df0ff'); PZ.sfx.pick(); } const q = atI(e.i, .4); PZ.fx.sparks(q.x, q.y, gold ? 14 : 10, gold ? ['#ffe14a', '#ffb21f', '#fff'] : ['#8df0ff', '#fff', '#38e8ff']); }
      if (e.e === 'near') { S.st.near += e.n; add(PT.near * e.n * [1, 3, 5][rk('brave')], G.p, '아슬아슬', '#ff9ad5'); PZ.sfx.swish(); PZ.tone(1200, .1, 'triangle', .05, 500); PZ.vib(12); V.near = 1; tw(420, k => { V.near = 1 - k; }); }
      if (e.e === 'gift') { const q = atI(G.p, 2.1); PZ.pop(q.x, q.y, `${TOOL[e.k].n} +1`, '#ffb21f'); PZ.sfx.coin(); }
      if (e.e === 'safe') await safe(e.n);
      if (e.e === 'base') { p.pose = 'idle'; PZ.sfx.ball(); }
      if (e.e === 'free') { sync(1); tip('한 칸 더!', 1.6); }
      if (e.e === 'lead') tip('수비수들이 멈칫!', 1.5);
      if (S !== me) return;
    }
    if (one('home')) return home1();
    if (sh) await guard(sh); if (theirs) await theirs; if (S !== me) return;
    if (out) return outed(out); const wasF = V.frz; sync(1); if (wasF && !G.frz) { PZ.sfx.pop(); V.f.forEach(f => { const q = at(f.x, f.y, .6); f.off || PZ.fx.sparks(q.x, q.y, 6, ['#d8f6ff', '#8df0ff', '#fff']); }); }
    const b = one('back'); if (b) { const f = V.f[b.k]; f.h = 5; f.a = 0; tw(300, k => { f.h = 5 * (1 - k) ** 2; f.a = 1; }, EZ.lin).then(() => { squash(f); dustAt(f.x, f.y, 6); PZ.sfx.thud(); }); }
    V.redA = 0; tw(130, k => { V.redA = k; }); if (p.pose === 'run' || p.pose === 'back' || p.pose === 'slide') p.pose = G.c[G.p] === BASE ? 'idle' : 'ready'; S.stopRun = 0;
  }
  // 수비수들이 한꺼번에 움직임
  function foes(e, out) {
    tw(110, k => { V.redA = 1 - k * .75; }); let snd = 0;
    return Promise.all(e.mv.map(m => {
      const f = V.f[m.k], x0 = f.x, y0 = f.y, x1 = X(m.to), y1 = Y(m.to), tag = e.tag === m.k; if (x1 > x0) f.face = 1; if (x1 < x0) f.face = -1; f.yaw = m.d; f.t0 = V.t;
      if (m.t === 'ball') { PZ.sfx.swish(); f.pose = 'throw'; const a = m.cells[0], z = m.cells[m.cells.length - 1], b = { x: X(a), y: Y(a), h: .6, d: m.d }; V.balls.push(b); if (a == null) return 0; return tw(70 + m.cells.length * 38, k => { b.x = lerp(x0, X(z), k); b.y = lerp(y0, Y(z), k); }, EZ.lin).then(() => { V.balls.splice(V.balls.indexOf(b), 1); f.pose = ''; dustAt(X(z), Y(z), 5); }); }
      if (m.t === 'roar') { f.pose = 'roar'; V.roar = { x: x0, y: y0, k: 0 }; PZ.tone(170, .4, 'sawtooth', .08, -60); PZ.noise(.3, .05, 300); if (!calm) V.shake = 5; return tw(300, k => { V.roar.k = k; f.sx = 1 + Math.sin(k * 9) * .06; }, EZ.out).then(() => { V.roar = null; f.sx = 1; f.pose = ''; }); }
      const leap = m.t === 'leap', hop = m.t === 'hop', far = Math.abs(x1 - x0) + Math.abs(y1 - y0); if (!snd++) (leap ? PZ.sfx.swish : hop ? () => PZ.tone(520, .09, 'triangle', .05, 260) : () => PZ.tone(150, .05, 'sine', .07, -30))(); f.pose = leap ? 'leap' : hop ? 'hop' : 'go';
      return tw(leap ? 190 : hop ? 250 : 165, k => { f.x = lerp(x0, x1, k); f.y = lerp(y0, y1, k); f.h = Math.sin(k * Math.PI) * (hop ? 1.25 : leap ? .45 : .3); }, leap ? EZ.io : EZ.lin).then(() => { f.h = 0; f.pose = tag ? 'tag' : ''; squash(f); if (hop || leap) dustAt(f.x, f.y, 6); });
    }));
  }
  function splash(i) { const q = atI(i, 0); PZ.fx.sparks(q.x, q.y + 8, 5, ['#bfe8ff', '#fff', '#5ab8ff']); }
  async function through(e) { const p = V.p; PZ.tone(700, .22, 'sine', .07, -450); await tw(130, k => { p.sx = p.sy = 1 - k; p.h = -k * .4; }, EZ.in); p.x = X(e.to); p.y = Y(e.to); const q = atI(e.to, .3); PZ.fx.ring(q.x, q.y, '#38e8ff'); PZ.tone(300, .22, 'sine', .07, 450); await tw(190, k => { p.sx = p.sy = k; p.h = Math.sin(k * Math.PI) * .9; }, EZ.lin); p.sx = p.sy = 1; p.h = 0; squash(p); }
  // 슬라이딩에 부딪힌 수비수: 텅! 하고 밖으로 날아감 (감독은 그 자리에서 멍)
  function smack(h, D, n) {
    const f = V.f[h], q = at(f.x, f.y, .6); PZ.burst(q.x, q.y, 84 * q.s); PZ.sfx.pop(); PZ.tone(220 + n * 90, .16, 'square', .06, 300); PZ.vib(30); S.st.ko++; add(PT.ko, { x: q.x, y: q.y - 26 }, '텅!', '#fff'); if (!calm) V.shake = 7;
    if (f.k === 'boss') { f.s = 2; f.pose = 'shock'; return squash(f); } const dx = [(Math.random() - .5) * 3, 5.5, (Math.random() - .5) * 3, -5.5][D], dy = [-5, -1.5, 4, -1.5][D], x0 = f.x, y0 = f.y; f.pose = 'shock'; f.fly = 1; tw(620, k => { f.x = x0 + dx * k; f.y = y0 + dy * k; f.h = Math.sin(Math.min(1, k * 1.15) * Math.PI) * 3.4 + k * 1.2; f.r = k * 15 * (dx < 0 ? -1 : 1); f.a = k > .75 ? (1 - k) * 4 : 1; }, EZ.lin).then(() => { f.off = 1; f.fly = 0; f.r = 0; f.a = 0; });
  }
  async function guard(e) { const p = V.p, q = at(p.x, p.y, .6); PZ.fx.ring(q.x, q.y, '#ffd23f'); PZ.toast('헬멧이 막았어요!', 1000); await wait(150); e.by.forEach((h, i) => smack(h, Math.abs(V.f[h].x - p.x) > .5 ? (V.f[h].x > p.x ? 1 : 3) : (V.f[h].y > p.y ? 2 : 0), i)); await wait(320); }
  async function freeze() { const p = V.p, q = at(p.x, p.y, .6); PZ.sfx.pick(); [1568, 2093, 2637, 3136].forEach((f, i) => PZ.tone(f, .16, 'triangle', .04, 0, i * .05)); p.pose = 'cheer'; PZ.fx.ring(q.x, q.y, '#8df0ff'); V.frost = 0; tw(420, k => { V.frost = Math.sin(k * Math.PI); }, EZ.lin); await tw(160, k => { V.redA = 1 - k; }); sync(1); V.f.forEach(f => { if (!f.off) { squash(f); const c = at(f.x, f.y, .7); PZ.fx.sparks(c.x, c.y, 7, ['#d8f6ff', '#8df0ff', '#fff']); } }); await wait(160); p.pose = S.G.c[S.G.p] === BASE ? 'idle' : 'ready'; }
  // 도장: 세이프! · 아웃! · 홈인!
  function stamp(t, cls) { const el = $('.d-stamp'); el.textContent = t; el.className = 'd-stamp ' + cls; void el.offsetWidth; el.classList.add('on'); }
  async function safe(n) {
    const p = V.p, i = S.G.b[n], q = atI(i, .1); p.pose = 'safe'; V.next = S.G.next; stamp('세이프!', 'safe'); PZ.sfx.ok(); PZ.sfx.chain(n); PZ.cheer(.22); PZ.vib(20); PZ.fx.ring(q.x, q.y, '#ffd23f'); PZ.fx.sparks(q.x, q.y, 16, ['#ffd23f', '#fff', '#5dffa0']); dustAt(p.x, p.y, 10); add(PT.base + 10 * lvl(), i, BN[n], '#5dffa0'); hud(); prog(true); S.stopRun = 1; J.run = 1e12;
    V.f.forEach(f => { if (f.k === 'boss' && !f.off) { f.pose = 'shock'; squash(f); } }); await wait(330);
  }
  async function home1() {
    const p = V.p, me = S, G = S.G, q = at(p.x, p.y, .4); S.over1 = 1; p.pose = 'slide'; V.next = 5; V.redA = 0; stamp('홈인!', 'home'); PZ.sfx.win(); PZ.cheer(.5); PZ.vib([30, 40, 60]); dustAt(p.x, p.y, 14); PZ.fx.confetti(120); PZ.fx.ring(q.x, q.y, '#ffd23f'); PZ.fx.sparks(q.x, q.y, 30, ['#ffd23f', '#fff', '#ff9a3c']); hud(); V.f.forEach(f => { f.pose = 'shock'; });
    await wait(480); p.pose = 'cheer'; for (let i = 0; i < 2; i++) { V.f.forEach(f => f.off || f.z || tw(260, k => { f.h = Math.sin(k * Math.PI) * .35; }, EZ.lin)); await tw(260, k => { p.h = Math.sin(k * Math.PI) * .8; }, EZ.lin); if (S !== me) return; } await wait(200); if (S === me) clear(G);
  }
  async function outed(e) {
    const p = V.p, me = S, G = S.G, f = V.f[e.by]; S.st.outs++; S.combo = 0; if (e.last) { drop(); tip(''); } else save('play'); f.pose = 'tag'; if (f.x < p.x) f.face = 1; else if (f.x > p.x) f.face = -1; p.pose = 'out'; stamp('아웃!', 'out'); PZ.sfx.out(); PZ.vib(120); if (!calm) V.shake = 11; V.flash = 1; tw(380, k => { V.flash = 1 - k; }); squash(p); const q = at(p.x, p.y, .6); PZ.burst(q.x, q.y, 130); hud(); V.redA = 0; await wait(e.last ? 1050 : 820); if (S !== me) return;
    if (e.last) return end(false);
    const x0 = p.x, y0 = p.y, x1 = X(e.to), y1 = Y(e.to), P = V.f.map(o => [o.x, o.y, o.off]); PZ.sfx.swish(); G.f.forEach((o, k) => { const v = V.f[k]; v.pose = ''; if (v.off) { v.off = 0; v.a = 0; v.x = X(o.i); v.y = Y(o.i); P[k] = [v.x, v.y, 1]; } });
    await tw(480, k => { p.x = lerp(x0, x1, k); p.y = lerp(y0, y1, k); p.h = Math.sin(k * Math.PI) * 1.5; G.f.forEach((o, j) => { const v = V.f[j]; v.x = lerp(P[j][0], X(o.i), k); v.y = lerp(P[j][1], Y(o.i), k); v.h = Math.sin(k * Math.PI) * .5; if (P[j][2]) v.a = k; }); }, EZ.io); p.h = 0; p.pose = 'idle'; squash(p); sync(1); V.redA = 0; tw(160, k => { V.redA = k; }); tip(`${G.max - G.outs}번 더 아웃되면 시즌이 끝나요`, 2.2); S.stopRun = 0; J.run = 1e12;
  }

  // ---------- 보이는 것(V)을 판(G)에 맞춤 ----------
  function sync(keep) {
    const G = S.G; if (!V || !keep) V = { t: V ? V.t : 0, p: { face: 1, yaw: 0, sx: 1, sy: 1, a: 1, h: 0, r: 0, pose: 'idle' }, f: G.f.map(f => ({ k: f.k, face: X(f.i) > 2 ? -1 : 1, yaw: f.d, sx: 1, sy: 1, a: 1, h: 0, r: 0, pose: '' })), balls: [], redA: 1, shake: 0, near: 0, flash: 0, frost: 0 };
    V.p.x = X(G.p); V.p.y = Y(G.p); V.next = G.next; V.items = G.items.slice(); V.frz = G.frz; V.sh = G.sh; V.theme = THEME[lvl()];
    G.f.forEach((f, k) => { const v = V.f[k]; if (!v.fly) { v.x = X(f.i); v.y = Y(f.i); v.off = f.off; if (!f.off) v.a = 1; } v.z = f.z; v.s = f.s; v.it = f.it && !f.off && !G.frz ? f.it : null; if (v.it && v.it.t !== 'roar') { v.yaw = v.it.d; if (v.it.d === 1) v.face = 1; if (v.it.d === 3) v.face = -1; } if (f.k === 'pit') { v.yaw = f.d; v.face = f.d === 3 ? -1 : f.d === 1 ? 1 : v.face; v.n = f.off || f.z ? 0 : 2 - f.c; } v.rest = f.k === 'rac' && !f.it && !f.z && !f.off && !G.frz && f.c === 0 && G.c[G.p] !== BASE; if (v.pose !== 'shock' || !f.s) v.pose = f.s ? 'shock' : ''; });
    V.red = []; for (const v of V.f) if (v.it) v.it.cells.forEach((i, n) => V.red.push({ i, d: v.it.d, t: v.it.t, n, last: n === v.it.cells.length - 1 })); V.eye = rk('eye') ? L.foresee(G).filter(i => !V.red.some(r => r.i === i)) : [];
    V.can = [0, 1, 2, 3].map(d => { const m = L.peek(G, d); return m.block ? null : { i: m.to, d, bad: L.danger(G, m.to).length > 0, vault: m.vault }; }).filter(Boolean); V.on = L.danger(G, G.p).length > 0; V.stuck = V.on && V.can.every(c => c.bad);
  }

  // ---------- HUD ----------
  let hc = {};
  function hudTitle() { const w = lvl(), fin = S.k === S.list.length - 1; $('#gTeam').textContent = `${fin ? '결승' : S.k + 1 + '경기'} · ${TEAM[w]}`; $('#gEn').textContent = fin ? 'FINAL' : `SEASON ${S.k + 1} / ${S.list.length}`; $('#gScore').textContent = PZ.fmt(S.score); }
  function hud(force) {
    if (!S || !cv) return; if (force) hc = {}; const G = S.G, put = (id, k, v) => { if (hc[k] === v) return; hc[k] = v; $(id).innerHTML = v; }; if (force) hudTitle(); put('#gScore', 'sc', PZ.fmt(S.score)); if (!G) return;
    const nx = V ? V.next : G.next; put('#gRoad', 'rd', [0, 1, 2, 3, 4].map(k => `${k ? '<u></u>' : ''}<i class="${k < nx ? 'on' : k === nx ? 'now' : ''}"></i>`).join('') + `<b>${nx > 4 ? '홈인!' : (nx === 4 ? '홈' : nx + '루') + '로'}</b>`);
    put('#gOuts', 'ou', Array.from({ length: G.max }, (_, k) => `<i class="${k < G.outs ? 'on' : ''}"></i>`).join('')); put('#gStep', 'st', `걸음<b>${G.steps}</b><small>/${G.par}</small>`); $('#gStep').classList.toggle('over', G.steps > G.par);
    ST.querySelectorAll('.d-tool[data-k]').forEach(b => { const k = b.dataset.k, n = G.tools[k]; if (hc['t' + k] !== n) { hc['t' + k] = n; b.querySelector('em').textContent = n; b.classList.toggle('no', !n); } b.classList.toggle('on', S.arm === k || (k === 'dash' && G.dbl > 0)); });
    if (!tipT) tipNow();
  }
  // 아래 한 줄 도움말: 지금 알아야 할 것 하나만
  let tipT = 0;
  function tip(t, sec) { const el = $('#gTip'); if (!el) return; if (el.innerHTML !== t) el.innerHTML = t; el.classList.toggle('on', !!t); tipT = sec || 0; }
  function tipNow() {
    const G = S.G; if (!G || S.busy || S.over) return; const w = lvl();
    tip(S.arm === 'slide' ? '어느 쪽으로 미끄러질까요? <b>화면을 밀어요</b>' : S.arm === 'dash' ? '<b>두 칸</b> 움직이는 동안 수비수는 한 번만!' : G.dbl === 2 ? '<b>한 칸 더!</b>' : G.frz ? `얼음! 수비수가 <b>${G.frz}턴</b> 동안 못 움직여요` : V.stuck ? '갈 곳이 없어요! <b>도구</b>를 써 봐요' : V.on && G.c[G.p] !== BASE ? '여기는 <b>빨간 칸</b>! 비켜야 해요' : G.c[G.p] === BASE && G.steps ? '베이스 위는 <b>언제나 세이프</b>' : w < 3 ? '밀어서 한 칸씩 · <b>빨간 칸</b>은 다음에 수비수가 와요' : '');
  }

  // ---------- 그리기 (2D) ----------
  const ti = (c, k, x, y, s = C / 135) => { const a = AT.ti[k], im = ok('ti'); if (im) c.drawImage(im, a[0], a[1], a[2], a[3], x - a[4] * s, y - a[5] * s, a[2] * s, a[3] * s); };
  function sprite(c, k, x, y, s, o) { const a = AT.ch[k], im = ok('ch'); if (!im || !a) return; c.save(); c.translate(x, y); if (o) { if (o.a != null && o.a < 1) c.globalAlpha *= Math.max(0, o.a); if (o.r) { c.translate(0, -a[3] * s * .5); c.rotate(o.r); c.translate(0, a[3] * s * .5); } c.scale((o.face || 1) * (o.sx || 1), o.sy || 1); } c.drawImage(im, a[0], a[1], a[2], a[3], -a[4] * s, -a[5] * s, a[2] * s, a[3] * s); c.restore(); }
  const wallK = (i, w) => (i * 7 + w * 5) % 11 < 6 ? 0 : (i * 5 + w) % 2 ? 1 : 2, rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
  // 안 바뀌는 것(판 · 그늘 · 젖은 바닥 · 문 · 베이스)은 한 번만 그려 둠
  function base2() {
    const t = THEME[lvl()], im = plate(t) && ok('p_' + t), B = S.B || S.BN; if (!im || !ok('ti') || !B) return null; if (bgC && bgC.b === B && bgC.z === B0.z) return bgC;
    const cn = document.createElement('canvas'); cn.width = cv.width; cn.height = cv.height; const c = cn.getContext('2d'), z = B0.z, D = 360 * z; c.scale(dpr, dpr); c.imageSmoothingQuality = 'high'; c.drawImage(im, B0.x - 18 * z, B0.y - 36 * z, D, D * im.naturalHeight / im.naturalWidth); c.translate(B0.x, B0.y); c.scale(z, z);
    if (S.k === S.list.length - 1) { const g = c.createLinearGradient(0, -25, 0, -4); g.addColorStop(0, '#7a1434'); g.addColorStop(1, '#470a1f'); c.fillStyle = g; c.fillRect(56.7, -25.3, 210.6, 21.3); c.font = '16px PZTitle'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe14a'; c.fillText('FINAL 결승전', 162, -14); }   // 결승: 담장 글자판도 3D 와 같게
    for (let i = 0; i < N; i++) { const x = X(i) * C, y = Y(i) * C; if (B.c[i] === WET) ti(c, t === 'dome' ? 'ice' : 'wet', x, y); if (B.c[i] === DOOR) ti(c, 'door', x, y); }
    c.save(); c.beginPath(); c.rect(0, 0, W * C, H * C); c.clip(); c.shadowColor = 'rgba(10,4,0,.62)'; c.shadowBlur = 9 * dpr * z; c.shadowOffsetX = 8 * dpr * z; c.shadowOffsetY = 3 * dpr * z; c.fillStyle = '#2a160a'; for (let i = 0; i < N; i++) if (B.c[i] === WALL) c.fillRect(X(i) * C + 3, Y(i) * C + 1, C - 6, C - 4); c.restore();
    B.b.forEach((i, n) => { c.save(); c.shadowColor = 'rgba(10,4,0,.6)'; c.shadowBlur = 5 * dpr; c.shadowOffsetX = 2 * dpr; c.shadowOffsetY = 2 * dpr; ti(c, n ? 'base' : 'home', X(i) * C, Y(i) * C); c.restore(); }); cn.b = B; cn.z = z; return (bgC = cn);
  }
  const R3 = '#ff3048';
  function draw() {
    if (!S || !ctx) return; const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); if (on3()) { c.setTransform(dpr, 0, 0, dpr, 0, 0); if (V && S.G) marks(c); return; }
    const sh = V && V.shake > .1 ? V.shake * .5 : 0, ox = sh ? (Math.random() - .5) * sh : 0, oy = sh ? (Math.random() - .5) * sh : 0, bg = base2(); if (!bg) return; c.drawImage(bg, ox * dpr, oy * dpr); if (!S.G || !V) return;
    const t = V.t, z = B0.z, B = S.B, pu = .5 + .5 * Math.sin(t * 5); c.setTransform(dpr * z, 0, 0, dpr * z, (B0.x + ox) * dpr, (B0.y + oy) * dpr);
    // 다음 베이스: 금빛 칸
    const nb = V.next < 5 ? B.b[V.next % 4] : -1; if (nb >= 0) { const x = X(nb) * C, y = Y(nb) * C, g = c.createRadialGradient(x + 27, y + 27, 4, x + 27, y + 27, 40); g.addColorStop(0, `rgba(255,225,90,${.75 + pu * .2})`); g.addColorStop(1, 'rgba(255,190,30,.12)'); c.fillStyle = g; rr(c, x + 2, y + 2, 50, 50, 10); c.fill(); c.strokeStyle = `rgba(255,240,160,${.7 + pu * .3})`; c.lineWidth = 3; c.stroke(); ti(c, nb === B.b[0] ? 'home' : 'base', x, y); }
    // 다다음 칸 (망원경)
    if (V.eye.length && V.redA > 0) { c.save(); c.globalAlpha = V.redA * .85; c.setLineDash([6, 5]); c.lineWidth = 2.5; c.strokeStyle = '#ffe14a'; c.fillStyle = 'rgba(255,225,74,.16)'; for (const i of V.eye) { rr(c, X(i) * C + 5, Y(i) * C + 5, 44, 44, 9); c.fill(); c.stroke(); } c.restore(); }
    // 빨간 칸
    if (V.redA > .01) for (const r of V.red) redCell(c, r, pu, t);
    // 갈 수 있는 칸 · 슬라이딩 길
    if (!S.busy) { if (S.arm === 'slide') for (let d = 0; d < 4; d++) { const m = L.glide(S.G, d); if (!m.path || !m.path.length) continue; c.save(); c.globalAlpha = .55 + pu * .35; c.fillStyle = c.strokeStyle = '#8df0ff'; c.lineWidth = 5; c.lineCap = 'round'; const a = S.G.p, b = m.to; c.setLineDash([2, 11]); c.lineDashOffset = -t * 40; c.beginPath(); c.moveTo(X(a) * C + 27, Y(a) * C + 27); c.lineTo(X(b) * C + 27, Y(b) * C + 27); c.stroke(); c.setLineDash([]); c.lineWidth = 3; rr(c, X(b) * C + 6, Y(b) * C + 6, 42, 42, 10); c.stroke(); c.restore(); }
      else for (const q of V.can) if (!q.bad) { const x = X(q.i) * C + 27, y = Y(q.i) * C + 27; c.fillStyle = `rgba(255,255,255,${.28 + pu * .2})`; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 9 + pu * 2, 0, 7); c.stroke(); } }
    // 내 자리 고리
    if (V.p.a > .5) { c.strokeStyle = V.on && !S.busy ? `rgba(255,60,80,${.6 + pu * .4})` : 'rgba(110,240,255,.75)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(V.p.x * C + 27, V.p.y * C + 41, 19, 9, 0, 0, 7); c.stroke(); }
    if (V.roar) for (let k = 0; k < 3; k++) { const q = Math.max(0, V.roar.k - k * .16); c.strokeStyle = `rgba(255,90,70,${(1 - q) * .9})`; c.lineWidth = 6 * (1 - q) + 1; c.beginPath(); c.arc(V.roar.x * C + 27, V.roar.y * C + 27, 20 + q * 120, 0, 7); c.stroke(); }
    // 뒤에서 앞으로: 벽 · 아이템 · 수비수 · 부캉이
    const act = V.f.map((f, k) => ({ y: f.fly ? 99 : f.y, f, k })).concat({ y: V.p.y + .01, p: 1 }).sort((a, b) => a.y - b.y); let q = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) { const i = L.at(x, y); if (B.c[i] === WALL) ti(c, V.theme + wallK(i, B.w), x * C, y * C); else if (V.items[i]) item(c, V.items[i], x * C + 27, y * C + 25 + Math.sin(t * 3 + i) * 2.4, i, t); }
      while (q < act.length && act[q].y < y + .5) { const a = act[q++]; a.p ? me(c, t) : foe(c, a.f, t); }
    }
    while (q < act.length) { const a = act[q++]; a.p ? me(c, t) : foe(c, a.f, t); }
    for (const b of V.balls) { const x = b.x * C + 27, y = b.y * C + 27 - b.h * 26; c.save(); c.globalAlpha = .5; c.strokeStyle = '#fff'; c.lineWidth = 8; c.lineCap = 'round'; const D = [[0, 1], [-1, 0], [0, -1], [1, 0]][b.d]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + D[0] * 34, y + D[1] * 34); c.stroke(); c.restore(); sprite(c, 'ball', x, y, .3, { r: t * 30 }); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); marks(c);
    // 어두운 가장자리 · 번쩍
    if (!vig) { vig = document.createElement('canvas'); vig.width = 180; vig.height = 320; const v = vig.getContext('2d'), g = v.createRadialGradient(90, 160, 90, 90, 160, 200); g.addColorStop(0, 'rgba(4,6,30,0)'); g.addColorStop(1, 'rgba(4,6,30,.62)'); v.fillStyle = g; v.fillRect(0, 0, 180, 320); } c.drawImage(vig, 0, 0, 360, 640);
    flash(c);
  }
  function flash(c) { if (V.flash > .01) { c.fillStyle = `rgba(255,30,60,${V.flash * .38})`; c.fillRect(0, 0, 360, 640); } if (V.frost > .01) { c.fillStyle = `rgba(170,235,255,${V.frost * .42})`; c.fillRect(0, 0, 360, 640); } if (V.near > .01) { const g = c.createLinearGradient(0, 0, 360, 0); g.addColorStop(0, `rgba(255,120,210,${V.near * .4})`); g.addColorStop(.2, 'rgba(255,120,210,0)'); g.addColorStop(.8, 'rgba(255,120,210,0)'); g.addColorStop(1, `rgba(255,120,210,${V.near * .4})`); c.fillStyle = g; c.fillRect(0, 0, 360, 640); } }
  function redCell(c, r, pu, t) {
    const x = X(r.i) * C, y = Y(r.i) * C; c.save(); c.globalAlpha = V.redA; rr(c, x + 2.5, y + 2.5, C - 5, C - 5, 9); c.fillStyle = `rgba(255,30,50,${.42 + pu * .16})`; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(255,190,190,.20)'; c.lineWidth = 6; for (let k = -2; k < 5; k++) { const q = k * 18 + (t * 14) % 18; c.beginPath(); c.moveTo(x + q, y + C); c.lineTo(x + q + C, y); c.stroke(); } c.restore(); rr(c, x + 2.5, y + 2.5, C - 5, C - 5, 9); c.strokeStyle = `rgba(255,90,100,${.75 + pu * .25})`; c.lineWidth = 2.5; c.stroke();
    c.translate(x + 27, y + 27); if (r.t === 'hop') { c.strokeStyle = '#fff'; c.lineWidth = 2.5; for (const q of [15 - pu * 3, 7]) { c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); } } else if (r.t === 'roar') { c.font = '22px PZTitle'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('!', 0, 1); }
    else { c.rotate([-.5, 0, .5, 1][r.d] * Math.PI); const m = (r.t === 'go' ? Math.sin(t * 7) * 2.5 : ((t * 34 + r.n * 9) % 18) - 9); c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.shadowColor = 'rgba(120,0,10,.8)'; c.shadowBlur = 3 * dpr; c.beginPath(); c.moveTo(-5 + m, -8); c.lineTo(4 + m, 0); c.lineTo(-5 + m, 8); if (r.t !== 'go') { c.moveTo(-14 + m, -8); c.lineTo(-5 + m, 0); c.lineTo(-14 + m, 8); } c.stroke(); }
    c.restore();
  }
  function item(c, k, x, y, i, t) {
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x, Y(i) * C + 44, 14, 5, 0, 0, 7); c.fill();
    if (k === 'gold') { sprite(c, 'gold', x, y, .33 + Math.sin(t * 4 + i) * .008); return; } const g = c.createRadialGradient(x, y, 3, x, y, 27); g.addColorStop(0, 'rgba(120,235,255,.65)'); g.addColorStop(1, 'rgba(120,235,255,0)'); c.fillStyle = g; c.fillRect(x - 27, y - 27, 54, 54); const [a, b] = AT.ic[TOOL[k].ic], im = ok('ic'); if (im) c.drawImage(im, a * 128, b * 128, 128, 128, x - 20, y - 20, 40, 40);
  }
  const shadow = (c, x, y, r, h) => { const k = Math.max(.35, 1 - h * .22); c.fillStyle = `rgba(0,0,0,${.36 * k})`; c.beginPath(); c.ellipse(x, y, r * k, r * .42 * k, 0, 0, 7); c.fill(); };
  function me(c, t) {
    const p = V.p, x = p.x * C + 27, y = p.y * C + 42, o = { face: p.face, a: p.a, r: p.r, sx: p.sx, sy: p.sy }, s = .372; if (p.a <= 0) return; shadow(c, x, y, 18, p.h); if (V.lines) speed(c, x, y - 20);
    let k = 'b_idle', yy = y - p.h * 32; const br = Math.sin(t * 3.4) * .012; if (p.pose === 'run') k = 'b_run' + (Math.floor((t - (p.t0 || 0)) * 22) + (p.stepN % 2) * 3) % 6; else if (p.pose === 'back') { k = 'b_back'; o.face = p.stepN % 2 ? 1 : -1; } else if (p.pose === 'ready') { k = 'b_ready'; o.sy *= 1 + br * 1.4; } else if (p.pose === 'jump') k = 'b_run0'; else if (p.pose === 'idle') { o.sy *= 1 + br; o.face = 1; } else k = 'b_' + p.pose;
    if (p.pose === 'dive') { if (p.yaw === 0) { o.r = -Math.PI / 2 * o.face; yy += 4; } if (p.yaw === 2) { o.r = Math.PI / 2 * o.face; yy += 4; } }
    if (p.pose === 'safe' || p.pose === 'cheer') o.face = 1; sprite(c, k, x, yy, s, o);
    if (V.sh > 0 && p.pose !== 'out') { c.strokeStyle = `rgba(255,225,120,${.35 + Math.sin(t * 4) * .15})`; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y - 26 - p.h * 32, 27, 32, 0, 0, 7); c.stroke(); }
  }
  function speed(c, x, y) { const D = [[0, 1], [-1, 0], [0, -1], [1, 0]][V.lines.d], a = V.lines.a; c.save(); c.lineCap = 'round'; for (let k = 0; k < 7; k++) { const o = (k - 3) * 6.5, l = 40 + (k * 37 % 50); c.strokeStyle = `rgba(190,245,255,${a * (.75 - Math.abs(k - 3) * .13)})`; c.lineWidth = 3.4 - Math.abs(k - 3) * .5; c.beginPath(); c.moveTo(x + D[1] * o + D[0] * 12, y + D[0] * o + D[1] * 12); c.lineTo(x + D[1] * o + D[0] * (12 + l), y + D[0] * o + D[1] * (12 + l)); c.stroke(); } c.restore(); }
  const PIC = { dog: { '': 'field', go: 'field', tag: 'tag', shock: 'tag' }, rac: { '': 'rac', tag: 'racL', shock: 'racS' }, boss: { '': 'bos', tag: 'bosL', roar: 'bosL', shock: 'bosS' }, cat: { '': 'cat1', go: 'cat0', leap: 'cat3', tag: 'cat0', shock: 'cat2' }, rab: { '': 'rabbit1', hop: 'rabbit0', tag: 'rabbit0', shock: 'rabbit2' }, pit: { '': 'catcher' } };
  function foe(c, f, t) {
    if (f.off && !f.fly) return; const F = FOE[f.k], x = f.x * C + 27, y = f.y * C + 42, P = PIC[f.k], k = P[f.pose] || P[''], s = F.h / AT.ch[F.pic][3], o = { face: f.k === 'dog' || f.k === 'pit' ? (k === 'catcher' ? f.face : -f.face) : f.face, a: f.a, r: f.r, sx: f.sx, sy: f.sy }; if (f.a <= 0) return;
    if (!f.fly) shadow(c, x, y, f.k === 'boss' ? 24 : 17, f.h); o.sy *= 1 + Math.sin(t * (f.z ? 2 : 4) + f.x * 3 + f.y) * (f.z ? .03 : .014); if (f.k === 'pit' && f.n === 0 && !f.z) o.sx *= 1 + Math.sin(t * 26) * .02; if (f.k === 'rab' && f.it) o.sy *= .92 + Math.sin(t * 14) * .02; if (V.frz) { o.sy = f.sy; } sprite(c, k, x, y - f.h * 32, s, o);
    if (V.frz && !f.fly) { const w = f.k === 'boss' ? 28 : 23, h = F.h + 4; c.save(); const g = c.createLinearGradient(x - w, y - h, x + w, y); g.addColorStop(0, 'rgba(225,250,255,.72)'); g.addColorStop(.5, 'rgba(120,215,255,.38)'); g.addColorStop(1, 'rgba(190,240,255,.62)'); c.fillStyle = g; rr(c, x - w, y - h + 4, w * 2, h, 9); c.fill(); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - w + 8, y - h + 15); c.lineTo(x - w + 8, y - h + 32); c.stroke(); c.restore(); }
  }
  // 글자 표시: 다음 베이스 이름 · 자는 중 · 남은 턴 · 느낌표 (3D 에서도 여기서 그림 → 늘 또렷함)
  function marks(c) {
    if (S.over1) return flash(c);
    const t = V.t, B = S.B, bub = (q, y, w, bg) => { c.fillStyle = bg; rr(c, q.x - w / 2, y - 11, w, 22, 11); c.fill(); }; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (V.next < 5) { const nb = B.b[V.next % 4], low = !Y(nb), q = atI(nb, low ? 0 : 1.05), y = low ? q.y + (on3() ? 37 : 34) + Math.sin(t * 5) * 3 : q.y - (on3() ? 26 : 14) + Math.sin(t * 5) * 3, s = `${V.next === 4 ? '홈' : V.next + '루'} ${low ? '▲' : '▼'}`; if (!(Math.abs(V.p.x - X(nb)) < .6 && V.p.y - Y(nb) < .6 && V.p.y - Y(nb) > (low ? -.6 : -1.4))) { c.font = '17px PZTitle'; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = 'rgba(30,14,0,.85)'; c.strokeText(s, q.x, y); c.fillStyle = '#ffe14a'; c.fillText(s, q.x, y); } }
    for (const f of V.f) {
      if (f.off || f.fly || f.a < .5) continue; const q = on3() ? V3.top(f) : at(f.x, f.y, 0), top = on3() ? q.y - 5 : q.y - (FOE[f.k].h - 18 + (f.h || 0) * 30) * q.s;
      if (f.z) { c.font = '17px PZTitle'; for (let k = 0; k < 3; k++) { const a = (t * .55 + k / 3) % 1; c.globalAlpha = Math.sin(a * Math.PI); c.fillStyle = '#bfe6ff'; c.fillText('Z', q.x + 10 + a * 13 + Math.sin(a * 6) * 3, top + 6 - a * 22); } c.globalAlpha = 1; continue; } if (V.frz) continue;
      if (f.s) { c.fillStyle = '#ffe14a'; for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.09; star(c, q.x + Math.cos(a) * 17, top + 3 + Math.sin(a) * 5, 5); } continue; }
      if (f.k === 'pit') { const n = f.n; bub(q, top - 4, 24, n === 0 ? '#ff3048' : '#101736dd'); c.font = '15px ' + (n === 0 ? 'PZTitle' : 'PZNum'); c.fillStyle = '#fff'; c.fillText(n === 0 ? '!' : n, q.x, top - 3); }
      else if (f.it && (f.it.t === 'leap' || f.it.t === 'roar')) { bub(q, top - 4 - Math.abs(Math.sin(t * 9)) * 3, 24, '#ff3048'); c.font = '16px PZTitle'; c.fillStyle = '#fff'; c.fillText('!', q.x, top - 3 - Math.abs(Math.sin(t * 9)) * 3); }
      else if (f.rest) { bub(q, top - 4, 36, '#101736dd'); c.font = '12.5px PZText'; c.fillStyle = '#9fe4ff'; c.fillText('쉼', q.x, top - 3); }
    }
    if (on3()) flash(c);
  }
  function star(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }

  // ---------- 돌리기 ----------
  let raf = 0, last = 0, odd = 0;
  function loop() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function step(dt) { S.t += dt; if (V) { V.t += dt; V.shake *= Math.pow(.0008, dt); } for (const w of TW.slice()) { w.t = Math.min(w.d, w.t + dt); w.f(w.ez(w.t / w.d)); if (w.t >= w.d) { const i = TW.indexOf(w); if (i >= 0) TW.splice(i, 1); w.r(); } } if (tipT && (tipT -= dt) <= 0) { tipT = 0; tipNow(); } if (whoT && (whoT -= dt) <= 0) whoOff(); autorun(); }
  function frame(t) {
    raf = 0; if (!S || !cv) return; const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; const open = PZ.isOpen(); if (!document.hidden && !open) step(dt);
    if (S && cv && !(open && (odd = (odd + 1) % 6))) draw(); if (S && !raf) raf = requestAnimationFrame(frame);
  }

  // ---------- 경기 승리 → 점수 계산 → 능력 카드 ----------
  function clear(G) {
    const w = lvl(), bonus = Math.max(0, G.par * 2 - G.steps) * PT.step, star = G.steps <= G.par ? 3 : G.steps <= G.par * 1.5 ? 2 : 1, clean = G.outs ? 0 : PT.clean, was = S.pts; S.pts += PT.win(w) + bonus + clean; S.score += PT.win(w) + bonus + clean;
    let hot = 0; if (S.hot) { hot = Math.round(S.pts * (PT.hot - 1)); S.score += hot; S.pts += hot; S.st.hot++; } S.st.steps += G.steps; S.st.par += G.par; S.st.star += star; S.tally = { n: S.k + 1, star, win: PT.win(w), bonus, clean, was, hot, sum: S.pts, steps: G.steps, par: G.par }; S.G = null; hud(); $('#gScore').textContent = PZ.fmt(S.score);
    if (S.k === S.list.length - 1) return end(true); S.k++; S.picks = S.hot ? 2 : 1; S.pickN = 0; save('card'); prog(true); offer();
  }
  function offer() {
    const T = S.tally, r = L.mk(L.mix(S.seed, 40000 + S.k * 16 + (S.pickN || 0))), pool = Object.keys(AB).filter(k => rk(k) < AB[k].max).map(k => ({ k, w: AB[k].w * (rk(k) ? 1.15 : 1) })), pick = [];
    while (pick.length < 3 && pool.length) { let x = r() * pool.reduce((a, b) => a + b.w, 0), i = 0; for (; i < pool.length - 1; i++) { x -= pool[i].w; if (x < 0) break; } pick.push(pool.splice(i, 1)[0].k); }
    S.cards = pick; if (!S.pickN) PZ.sfx.win();
    PZ.modal(`<h2>${S.pickN ? '카드 한 장 더!' : `${T.n}경기 승리!`}</h2>${S.pickN ? '' : `<div class="d-stars">${[1, 2, 3].map(k => icon('star', k <= T.star ? '' : 'off')).join('')}</div><div class="d-tally"><div><small>홈인</small><b>+${T.win}</b></div><div><small>걸음 ${T.steps}/${T.par}</small><b>+${T.bonus}</b></div><div><small>${T.clean ? '무아웃' : '아웃 있음'}</small><b>+${T.clean}</b></div><div><small>${T.hot ? '도전 1.5배' : '이번 경기'}</small><b class="g">${T.hot ? '+' + PZ.fmt(T.hot) : PZ.fmt(T.sum)}</b></div></div>`}
      <p style="margin:7px 0 0">능력 카드를 <b style="color:var(--cy);font-weight:normal">한 장</b> 골라요${S.picks > 1 && !S.pickN ? ' (모두 2장)' : ''}</p>
      <div class="d-cards">${pick.map((k, i) => { const A = AB[k], l = rk(k); return `<button class="d-card${l ? ' up' : ''}" data-a="gPick" data-i="${i}">${icon(A.ic)}<div><b>${A.n} <em>${l ? 'Lv ' + (l + 1) : 'NEW'}</em></b><span>${A.d[l]}</span>${A.max > 1 ? `<s>${'●'.repeat(l + 1)}${'○'.repeat(A.max - l - 1)}</s>` : ''}</div></button>`; }).join('')}</div>`, 'd-m');
  }
  PZ.on('gPick', b => { if (!S || !S.cards) return; const k = S.cards[+b.dataset.i]; S.cards = null; S.R[k] = rk(k) + 1; PZ.sfx.pick(); if (++S.pickN < S.picks) { save('card'); return offer(); } S.picks = 0; S.pickN = 0; save('vs'); vs(); });

  // ---------- 시즌 끝 ----------
  function end(won) {
    if (S.over) return; S.over = true; PZ.awake(false); const s0 = S, st = S.st, n = S.k + (won ? 1 : 0); drop(); if (won) S.score += PT.cup; hud(); $('#gScore').textContent = PZ.fmt(S.score);
    if (S.mode === 'race') return PZ.race.finish(-S.score, `${PZ.fmt(S.score)}점 · ${won ? '우승' : S.k + 1 + '경기'}`);
    // 자정을 넘겨 끝내거나 어제 하던 시즌을 이어서 끝내도 팀 순위에 올라감
    const daily = S.mode === 'day' && S.seed <= today() && !PZ.QS.get('seed'), nb = !S.tut && PZ.best(S.score); if (won) { PZ.sfx.win(); PZ.cheer(.6); PZ.fx.confetti(160); } else { PZ.sfx.lose(); if (nb) PZ.fx.confetti(80); }
    PZ.modal(`<div class="hero" style="background-image:url(../crossing/assets/${won ? 'bk-win' : 'bk-sad'}.webp)"></div><h2>${won ? '시즌 우승!' : '시즌 끝!'}</h2><div class="big">${PZ.fmt(S.score)}점</div>
      <div class="d-tally"><div><small>이긴 경기</small><b>${n} / ${S.list.length}</b></div><div><small>별</small><b>${st.star}개</b></div><div><small>아슬아슬</small><b>${st.near}번</b></div><div><small>날린 수비수</small><b>${st.ko}명</b></div></div>
      ${mine()}${nb ? '<p><b style="color:var(--gold);font-weight:normal">최고 기록!</b></p>' : ''}<p style="font-size:13.5px;color:var(--sub)">${!daily ? '연습 시즌은 팀 순위에 안 올라가요.' : S.seed === today() ? '모두 같은 판이에요. 내일은 새 던전이 열려요!' : '오늘은 새 던전이 열렸어요. 이어서 도전!'}</p>
      <div class="row"><button class="pz-btn ghost" data-a="home">처음 화면</button><button class="pz-btn hot" data-a="again">한 판 더</button></div>`, 'd-m'); if (daily) PZ.rank.submit(s0.score);
  }
  const mine = () => { const k = Object.keys(S.R); return k.length ? `<div class="d-abs">${k.map(q => `<span>${icon(AB[q].ic)}${AB[q].n} <b>${S.R[q]}</b></span>`).join('')}</div>` : ''; };

  // ---------- 🤝 친구랑 대결 ----------
  function prog(force) { if (!S || S.mode !== 'race') return; const nx = S.G ? (V ? V.next : S.G.next) - 1 : 0; PZ.race.prog(Math.min(.99, (S.k + nx / 4) / S.list.length), `${S.k + 1}경기 ${PZ.fmt(S.score)}`, { s: S.score }, force); }
  function netOpen(code) {
    PZ.net.open({ title: '주루 던전 대결', min: 2, max: 6, rules: '모두 <b>같은 판</b>으로 4경기(결승은 너구리 감독)를 동시에 시작해요. 한 경기에서 3아웃이면 거기서 끝. <b>점수가 높은 사람</b>이 1등!',
      setup: () => ({ seed: (Math.random() * 4294967295) >>> 0 }), onStart: ses => { newRun('race', ses.setup.seed); PZ.race.start(ses); prog(true); vs(); }, onLobby: () => stopRun(), onExit: () => home() }, code);
  }

  // ---------- 첫 연습 ----------
  //   손으로 만든 작은 판: 강아지 한 마리. 밀기 → 빨간 칸 → 베이스는 세이프 → 슬라이딩
  function lesson() {
    const m = ['......', '.#..#.', '......', '....1.', '.#..#.', '......', '..#...', '..0...'], c = new Uint8Array(N), b = [0, 0, L.at(2, 0), L.at(0, 3)]; m.forEach((r, y) => [...r].forEach((q, x) => { const i = L.at(x, y); if (q === '#') c[i] = WALL; if (q === '0' || q === '1') { c[i] = BASE; b[+q] = i; } })); c[b[2]] = c[b[3]] = BASE;
    return L.rig({ w: 1, c, b, f: [{ k: 'dog', i: L.at(1, 5), d: 1, c: 0 }], items: new Array(N).fill(''), door: null, par: 24, nap0: 0 });
  }
  async function tutorial() {
    newRun('free', 1); S.tut = true; const me = S; S.BN = S.B = lesson(); S.k = 0; S.G = L.start(S.B, { tools: { slide: 1, ice: 1, dash: 1 } }); S.pts = 0; bgC = null; sync(); hud(true); hudTitle(); $('#gTeam').textContent = '첫 연습'; $('#gEn').textContent = 'TUTORIAL';
    const alive = () => S === me, acted = f => new Promise(r => { S.onTurn = (a, ev) => { if (f(a, ev)) { S.onTurn = null; r(); } }; });
    S.lock = 'all'; await PZ.coach('안녕! 나는 부캉이야. 이 던전에서 <b>1루 → 2루 → 3루 → 홈</b>을 차례로 밟으면 1점, 경기에서 이겨요!', { y: 345 }); if (!alive()) return;
    S.lock = ''; PZ.coach('화면을 <b>오른쪽으로 밀어</b> 보세요. 한 번 밀면 <b>한 칸</b> 움직여요.', { y: 345, next: null }); await acted(a => a.t === 'go'); if (!alive()) return;
    S.lock = 'all'; await PZ.coach('내가 움직이면 <b>수비수도 한 번</b> 움직여요. <b>빨간 칸</b>은 수비수가 다음에 올 자리! 거기 서 있으면 아웃이에요.', { y: 122 }); if (!alive()) return;
    S.lock = ''; PZ.coach('빨간 칸을 피해서 <b>노란 1루</b>까지 가 보세요. 위험하면 <b>기다리기</b>도 돼요.', { y: 100, next: null });
    for (;;) { let hit = null; await acted((a, ev) => { if (ev.some(e => e.e === 'safe')) hit = 'safe'; if (ev.some(e => e.e === 'out')) hit = 'out'; return !!hit; }); if (!alive()) return; if (hit === 'safe') break; S.G.outs = 0; hud(); PZ.coach('괜찮아요! 처음부터 다시. <b>빨간 칸</b>만 안 밟으면 돼요.', { y: 100, next: null }); }
    S.lock = 'all'; await PZ.coach('세이프! <b>베이스 위는 언제나 안전</b>해요. 여기서 수비수가 멀어지기를 기다려도 돼요.', { y: 330 }); if (!alive()) return;
    S.lock = ''; PZ.coach('이번엔 <b>슬라이딩</b>! 아래 단추를 누르고, 가고 싶은 쪽으로 밀어요. 벽까지 쭉 미끄러지고, 부딪힌 수비수는 날아가요!', { y: 300, next: null, el: ST.querySelector('.d-tool[data-k="slide"]') });
    const un = () => { if (S === me && S.arm === 'slide') PZ.coach('좋아요. 이제 <b>화면을 밀어요!</b>', { y: 100, next: null }); }; const old = PZ.ACT.tUse; PZ.on('tUse', b => { old(b); un(); }); await acted(a => a.t === 'slide'); PZ.on('tUse', old); if (!alive()) return;
    S.lock = 'all'; await PZ.coach('잘했어요! 이제 진짜 시즌이에요. 이길 때마다 <b>능력 카드</b>를 한 장씩 얻어요.', { y: 330, next: '시작! ▶' }); if (!alive()) return; PZ.coachOff(); PZ.set('tut', 1); newRun('day', today()); vs();
  }

  // ---------- 처음 화면 · 멈춤 ----------
  const HOW = ['화면을 밀면 <b>한 칸</b> 움직여요. 내가 움직이면 수비수도 한 번 움직여요.', '<b>빨간 칸</b>은 수비수가 다음에 올 자리. 턴이 끝날 때 거기 서 있으면 아웃! 3아웃이면 시즌 끝.', '<b>베이스 위는 언제나 세이프.</b> 1루 → 2루 → 3루 → 홈을 밟으면 경기 승리예요.', '막히면 도구! <b>슬라이딩</b>(벽까지 쭉, 수비수를 날림) · <b>얼음</b>(수비수가 멈춤) · <b>2칸</b>(한 턴에 두 번).', '이길 때마다 <b>능력 카드</b> 3장 중 1장. <b>8경기 결승</b>에서 너구리 감독을 이기면 시즌 우승!', '수비수를 톡 누르면 <b>어떻게 움직이는지</b> 알려 줘요.'];
  function stopRun() { TW.length = 0; S = null; V = null; const g = $('#game'); if (g) g.remove(); cv = ctx = null; if (raf) cancelAnimationFrame(raf); raf = 0; J.id = null; tipT = whoT = 0; PZ.close(); PZ.coachOff(); }
  function home() {
    stopRun(); PZ.awake(false); PZ.race.bar(); const b = PZ.get('best', 0), d = new Date();
    PZ.title({ key: 'assets/key.webp', en: 'BASE DUNGEON', ko: '주루 던전', desc: '한 칸씩 움직이는 두뇌 주루 게임!<br><b>빨간 칸</b>을 피해 베이스 4개를 밟으면 1점', best: `<b style="color:var(--cy);font:inherit">오늘의 시즌 ${d.getMonth() + 1}월 ${d.getDate()}일</b>${b ? ` · 내 최고 <b>${PZ.fmt(b)}</b>점` : ''}`,
      onSolo: () => PZ.get('tut', 0) ? choose() : tutorial(), onVs: () => netOpen(''), onHow: () => PZ.how(HOW, () => { PZ.hideTitle(); tutorial(); }) });
  }
  // 혼자 하기: 이어서 · 오늘의 시즌 · 아무 시즌
  function choose() {
    home(); const s = PZ.get('save', null), d = new Date(); PZ.modal(`<h2>어떤 시즌을 할까요?</h2><div class="d-pick">${s && s.v === 1 ? `<button class="re" data-a="gRe"><b>이어서 하기</b><span>${s.mode === 'day' ? (s.seed === today() ? '오늘의 시즌' : '지난 시즌') : '연습 시즌'} · ${s.k + 1}경기 · ${PZ.fmt(s.score)}점</span></button>` : ''}
      <button class="go" data-a="gDay"><b>오늘의 시즌 · ${d.getMonth() + 1}월 ${d.getDate()}일</b><span>하루 동안 모두 같은 판 · 팀 순위에 올라가요</span></button><button data-a="gFree"><b>아무 시즌</b><span>할 때마다 새로운 판 · 연습이라 순위는 없어요</span></button></div><div class="row"><button class="pz-btn ghost" data-a="close">닫기</button></div>`, 'd-m');
  }
  const begin = (mode, seed) => { PZ.hideTitle(); newRun(mode, seed); vs(); };
  PZ.on('gDay', () => begin('day', +PZ.QS.get('seed') || today())); PZ.on('gFree', () => begin('free', PZ.seed()));
  PZ.on('gRe', () => { const s = PZ.get('save', null); if (!s) return choose(); PZ.hideTitle(); newRun(s.mode, s.seed, { k: s.k, score: s.score, R: s.R, st: s.st, t: s.t, tally: s.tally }); if (s.phase === 'card') { S.picks = s.picks; S.pickN = 0; return offer(); } vs(); if (s.phase === 'play') { startGame(s.hot, s.outs); } });
  PZ.on('again', () => { const m = S ? S.mode : 'day'; begin(m, m === 'free' ? PZ.seed() : +PZ.QS.get('seed') || today()); }); PZ.on('home', home);
  PZ.on('pause', () => {
    if (!S || S.over || S.cards || S.show) return; const net = PZ.net.on(); J.id = null; whoOff();
    PZ.modal(`<h2>잠깐 멈춤</h2><p>${net ? '나가면 대결이 끝나요.' : S.tut ? '연습은 언제든 다시 할 수 있어요.' : '나가도 이 경기부터 이어서 할 수 있어요.'}</p>${mine()}<div class="row"><button class="pz-btn ghost" data-a="${net ? 'netLeave' : 'home'}">${net ? '대결 나가기' : '처음 화면'}</button><button class="pz-btn hot" data-a="resume">계속하기</button></div>`);
  });
  PZ.on('resume', () => { PZ.close(); if (S && S.show && !S.over) vs(); });
  function onBack() {
    if (PZ.isOpen()) { if (S && (S.cards || S.show) && !S.over) return true; if (S && !S.over) PZ.ACT.resume(); else PZ.close(); return true; }
    if (S && !S.over) { PZ.ACT.pause(); return true; } if (!PZ.titleOn) { home(); return true; } return false;
  }

  // ---------- 시작 ----------
  try { for (const f of ['17px PZTitle', '15px PZText', '15px PZNum']) document.fonts.load(f, '루홈쉼0!Z'); } catch (e) {}
  const room = window.DYNet && DYNet.roomFromUrl();
  window.__dg = { L, C, AB, FOE, IMG, V3, at, get S() { return S; }, get V() { return V; }, get B0() { return B0; }, THEME, wallK, turn, use, go, step, draw, vs, startGame, offer, end, newRun, sync, TW, tutorial, choose };
  if (PZ.demo) demo(PZ.demo); else { home(); if (room) setTimeout(() => netOpen(room), 300); }
  // ?demo=1 한창 하는 중 · 2 능력 카드 · 3 시즌 우승 · 4 오늘의 상대 (&w=경기)
  function demo(d) {
    PZ.hideTitle(); newRun('day', 20261227); const w = Math.max(1, Math.min(8, +PZ.QS.get('w') || 4)); S.k = w - 1; S.score = 1480 * (w - 1); S.R = { slide: 1, helm: 1, eye: PZ.QS.get('eye') ? 1 : 0 }; if (!S.R.eye) delete S.R.eye; S.st = { gold: 9, near: 12, ko: 7, steps: 80, par: 76, outs: 2, star: 11, hot: 1 };
    if (d === '4') return vs(); S.BN = L.gen(S.seed, w); S.BH = L.gen(S.seed, Math.max(2, w), 1);
    if (d === '1') { S.B = S.BN; S.G = L.start(S.B, gear()); sync(); hud(true); const k = +PZ.QS.get('n') || 9; for (const a of S.B.sol.slice(0, k)) L.act(S.G, a); sync(); V.p.pose = S.G.c[S.G.p] === BASE ? 'idle' : 'ready'; hud(true); return; }
    S.G = null; S.tally = { n: w, star: 3, win: 600, bonus: 260, clean: 150, was: 320, hot: 665, sum: 1995, steps: 21, par: 23 }; if (d === '2') { S.B = S.BN; S.k = w; S.picks = 2; S.pickN = 0; return offer(); } S.B = S.BN; S.k = 7; S.score = 16240; S.R = { slide: 2, helm: 1, ice: 2, lead: 1, brave: 1 }; end(true);
  }
})();
