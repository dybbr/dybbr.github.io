// ==========================================================
// 🧊 3D로 보기 — 시작 파일 (v2.246.0). 이 파일만 처음에 받고, 단추를 누를 때 나머지(three.js · 야구장 · 선수)를 받음 → 앱 첫 화면 속도 그대로
//   S3D.player(선수, {tab}) 선수별 · S3D.team(부문) 시상대 · S3D.staff() 운영진 비교 · S3D.game(일정id) 경기 다시 보기
//   기록은 player-stats.js 가 받아 둔 것(gameStats)만 씀 — 서버에 새로 묻지 않음, 계산은 stat3d/data.js
// ==========================================================
(function () {
    'use strict';
    const me = document.currentScript, BASE = new URL('../', me ? me.src : location.href).href, Q = (me && me.src.split('?')[1]) || 'v=1', G = BASE + 'games/';
    const LIB = [[G + 'vendor/three/three.min.js?v=r187', 40], [G + 'hr3d/phys.js?v=3', 2], [G + 'hr3d/field.js?v=11', 6], [G + 'hr3d/rig.js?v=15', 5]].concat(['data', 'engine', 'stage', 'parts', 'view', 'sc-player', 'sc-team', 'sc-game'].map(n => [BASE + 'stat3d/' + n + '.js?' + Q, 2]));
    const nsp = v => String(v == null ? '' : v).replace(/\s+/g, '');
    let view = null, el = null, libs = null, kit = null, seq = 0, last = null, cur = null;

    // ---------- 파일 받기 ----------
    function script(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('못 받음: ' + src)); }; document.head.appendChild(s); }); }
    function css() { if (document.getElementById('s3css')) return Promise.resolve(); return new Promise(ok => { const l = document.createElement('link'); l.id = 's3css'; l.rel = 'stylesheet'; l.href = BASE + 'stat3d/view.css?' + Q; l.onload = l.onerror = () => ok(); document.head.appendChild(l); }); }
    function need(what) { if (what === 'film') return window.S3F ? Promise.resolve() : script(BASE + 'stat3d/film.js?' + Q); return load(); }
    function load(tick) {
        if (!libs) libs = (async () => { const tot = LIB.reduce((a, l) => a + l[1], 0); let got = 0; await Promise.all(LIB.map(([u, w]) => script(u).then(() => { got += w; if (load.tick) load.tick(got / tot); }))); })().catch(e => { libs = null; throw e; });
        load.tick = tick; return libs;
    }
    function gl() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); const ok = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return ok; } catch (e) { return false; } }

    // ---------- 전체 화면 틀 ----------
    function shell(t, sub) {
        el = document.createElement('div'); el.className = 's3'; el.id = 's3d'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '3D 화면');
        el.innerHTML = `<canvas class="s3-cv" aria-hidden="true"></canvas><div class="s3-fade"></div>
            <div class="s3-tabs" role="tablist" hidden></div><div class="s3-hud"><button type="button" class="s3-grip" aria-label="설명판 접기 · 펴기"></button><div class="s3-body"></div></div><div class="s3-hint" role="status"></div>
            <div class="s3-load"><div class="ball"></div><b>${t || '3D 야구장을 여는 중'}</b><small>처음 한 번만 조금 걸려요</small><div class="bar"><i></i></div></div>
            <div class="s3-top"><button type="button" class="s3-ib" data-s3="close" aria-label="${sub ? '앞 화면으로' : '닫기'}">${sub ? '‹' : '✕'}</button><div class="s3-ti"></div><button type="button" class="s3-ib" data-s3="look" hidden></button><button type="button" class="s3-ib" data-s3="shot" aria-label="이미지로 저장">📷</button><button type="button" class="s3-ib" data-s3="film" aria-label="영상으로 저장">🎬</button></div>
            <div class="s3-dlg" hidden></div><p class="s3-sr" aria-live="polite"></p>`;
        document.documentElement.appendChild(el); document.body.classList.add('s3-open'); last = last || document.activeElement;
        el.addEventListener('click', e => { const b = e.target.closest('[data-s3="close"]'); if (b && !view) close(); }); el.querySelector('[data-s3="close"]').focus({ preventScroll: true });
    }
    function bar(k) { const i = el && el.querySelector('.s3-load .bar i'); if (i) i.style.width = Math.round(4 + k * 96) + '%'; }
    function sorry(t, s) { if (!el) return; const w = el.querySelector('.s3-load'); w.classList.remove('off'); w.innerHTML = `<div style="font-size:46px">🧤</div><b>${t}</b><small>${s || ''}</small><button type="button" data-s3="close">닫기</button>`; }

    // o: { tabs, tab, ctx() → 자료, hist } — 자료(기록)는 화면을 먼저 띄운 뒤 받음
    //   3D 화면 안에서 다른 3D 화면을 열면(시상대 → 선수 카드) 닫을 때 앞 화면으로 돌아감 (o.prev)
    async function open(o, had) {
        if (el) { o.prev = cur; had = el.dataset.h === '1'; close(true); } cur = o; const n = ++seq; await css(); if (n !== seq) return; shell(o.load, !!o.prev);
        if (o.hist) { if (!had) try { history.pushState(Object.assign({}, history.state, { s3d: 1 }), ''); } catch (e) {} el.dataset.h = '1'; }
        if (!gl()) { sorry('이 기기에서는 3D를 볼 수 없어요', '앱이나 브라우저를 최신으로 바꾸면 될 수 있어요.<br>기록은 원래 화면에서 그대로 볼 수 있어요.'); return; }
        try {
            const [, ctx] = await Promise.all([load(k => bar(k * 0.7)), o.ctx()]); if (n !== seq) return; bar(0.75); kit = kit || new S3P.Kit(BASE); await kit.font(); bar(0.85); await new Promise(r => setTimeout(r, 30)); if (n !== seq) return;
            view = new S3V.View(el, Object.assign({}, S3D.test || {}, { tabs: o.tabs, tab: o.tab, S: o.S, ctx, kit, need, onClose: () => close() })); if (!view.list().length) { view.dispose(); view = null; sorry('아직 보여 줄 기록이 없어요', '경기 기록이 쌓이면 여기에 3D로 나타나요.'); return; }
            await view.start(); if (o.done) o.done(view);
        } catch (e) { console.warn('3D', e); if (n === seq) sorry('3D 화면을 못 열었어요', /로그인|권한|인증/.test(e && e.message) ? '로그인한 뒤에 볼 수 있어요.' : '인터넷 연결을 확인하고 다시 눌러 주세요.'); }
    }
    function close(quiet) {
        if (!el) return; seq++; const h = el.dataset.h, e = el, c = cur; if (view) { if (c && view.inst) { const x = view.ctx; c.tab = view.id; c.S = view.state; c.ctx = async () => x; } try { view.dispose(); } catch (x) { console.warn(x); } } view = null; el = null; cur = null; e.remove(); document.body.classList.remove('s3-open');
        if (quiet) return; if (c && c.prev) { const q = c.prev; q.load = '앞 화면으로 돌아가는 중'; open(q, h === '1'); return; }
        if (h && history.state && history.state.s3d) { try { history.back(); } catch (x) {} } if (last && last.focus && document.contains(last)) try { last.focus({ preventScroll: true }); } catch (x) {} last = null;
    }
    // 뒤로 가기 단추: 떠 있는 작은 창이 있으면 그것부터
    function back() { if (view && view.back()) return true; close(); return false; }
    window.addEventListener('popstate', () => { if (!el || !el.dataset.h) return; if (history.state && history.state.s3d) return; if (view && view.back()) { try { history.pushState(Object.assign({}, history.state, { s3d: 1 }), ''); } catch (e) {} return; } delete el.dataset.h; close(); });
    document.addEventListener('keydown', e => { if (el && e.key === 'Escape') { e.stopPropagation(); back(); } }, true);

    // ---------- 자료 모으기 ----------
    const hist = () => typeof closeTopLayer !== 'function';   // player.html 은 브라우저 뒤로 가기로 닫음 (index.html 은 closeTopLayer 가 맡음)
    const recsOf = () => window.PS ? PS.load().catch(e => { if (/로그인|권한|인증/.test(e && e.message)) throw e; return []; }).then(r => Array.isArray(r) ? r : []) : Promise.resolve([]);
    const staff = () => !!(window.PS && PS.isStaff());
    const mine = p => { try { return !!(window.GROW && GROW.canSee && GROW.canSee(p)); } catch (e) { return false; } };
    function snap() { try { const s = JSON.parse(localStorage.getItem('daeyeon_snap') || 'null'); return s && s.data ? s.data : {}; } catch (e) { return {}; } }
    function roster() { let L = []; try { if (typeof players !== 'undefined' && Array.isArray(players)) L = players; } catch (e) {} return L.length ? L : snap().players || []; }
    // 앱이 원래 쓰는 주소 만들기(apiGetUrl)로만 물음 — 로그인 정보는 그 안에서 붙음
    const net = () => typeof apiGetUrl === 'function' ? q => fetch(apiGetUrl(q), { cache: 'no-store' }).then(r => r.json()) : null;
    function base(x) { return Object.assign({ staff: staff(), net: net(), roster: roster(), snap: snap(), find: q => roster().find(p => nsp(p.name) === nsp(q.name) && (!(+q.no > 0) || +p.no === +q.no)) || null }, x); }

    // ---------- 앱 화면에 붙는 단추 ----------
    //   data-s3d="player|team|staff|game" + data-no · data-name · data-tab · data-id — 누르기는 여기서 한꺼번에 받음
    const at = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    function go(kind, o, label, cls, sub) { o = o || {}; return `<button type="button" class="${/^=/.test(cls || '') ? cls.slice(1) : 's3-go ' + (cls || '')}" data-s3d="${kind}"${['no', 'name', 'tab', 'id'].map(k => o[k] != null && o[k] !== '' ? ` data-${k}="${at(o[k])}"` : '').join('')}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`; }
    document.addEventListener('click', e => {
        const b = e.target && e.target.closest && e.target.closest('[data-s3d]'); if (!b || b.closest('#s3d')) return; e.preventDefault(); e.stopPropagation(); const d = b.dataset, k = d.s3d;
        if (k === 'player') S3D.player({ no: d.no, name: d.name }, { tab: d.tab }); else if (k === 'team') S3D.team(d.tab); else if (k === 'staff') S3D.staff(d.tab); else if (k === 'game') S3D.game(d.id);
    }, true);
    { const st = document.createElement('style'); st.textContent = `.s3-go{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:46px;padding:4px 16px;border:0;border-radius:13px;font:inherit;font-weight:800;font-size:15px;color:#fff;cursor:pointer;background:linear-gradient(120deg,#0d1c45,#21459a 55%,#6a35c8);box-shadow:0 4px 14px rgba(24,52,130,.3),inset 0 1px 0 rgba(255,255,255,.25);position:relative;overflow:hidden}.s3-go small{font-weight:600;font-size:12px;opacity:.9}.s3-go::after{content:"";position:absolute;top:-40%;bottom:-40%;width:34px;left:-60px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.4),transparent);transform:rotate(18deg);animation:s3shine 5s ease-in-out infinite}.s3-go.w{width:100%;margin:10px 0;flex-wrap:wrap}.s3-go.sm{min-height:36px;padding:0 12px;font-size:13px;border-radius:11px}.s3-go:active{filter:brightness(1.15)}@keyframes s3shine{0%,72%{left:-60px}100%{left:110%}}@media (prefers-reduced-motion:reduce){.s3-go::after{display:none}}`; document.head.appendChild(st); }

    window.S3D = {
        VER: Q, need, isOpen: () => !!el, close, back, view: () => view,
        layers: () => { if (!el) return 0; let n = 3, c = cur; while (c && c.prev) { n++; c = c.prev; } return n; },   // 뒤로 가기 칸 수 (저장 창 · 고른 것 · 화면 · 앞 화면) — 남으면 앱이 알아서 비움
        open: (tabs, tab, extra) => open({ tabs, tab, hist: hist(), ctx: async () => base(Object.assign({ recs: await recsOf() }, typeof extra === 'function' ? await extra() : extra)) }),
        player(p, o) {
            o = o || {}; const q = { no: p.no, name: p.name, grade: p.grade || '', pos: p.pos || '', bt: p.bt || '' }, no = +q.no > 0 ? q.no + '번 ' : '';
            return open({ tabs: ['card', 'spray', 'season', 'gem', 'pitch', 'trophy', 'attend', 'home'], tab: o.tab, hist: hist(), load: '선수 기록을 3D로 만드는 중', ctx: async () => { const recs = await recsOf(), r = base({ recs }), f = r.find(q); if (f) for (const k of ['grade', 'pos', 'bt']) if (!q[k]) q[k] = f[k] || ''; return Object.assign(r, { p: q, title: no + q.name, sub: [q.grade && (/^\d$/.test(q.grade) ? q.grade + '학년' : q.grade), q.pos].filter(Boolean).join(' · '), file: q.no || '', own: mine(q) || r.staff, y: o.y || null }); } });
        },
        team: cat => S3D.open(staff() ? ['podium', 'tspray', 'sky', 'stars'] : ['podium', 'tspray'], 'podium', { cat, title: '대연초 야구부', file: 'team' }),
        staff: tab => open({ tabs: ['sky', 'stars', 'podium', 'tspray'], tab: tab === 'att' ? 'sky' : tab || 'sky', S: tab === 'att' ? { mode: 'att' } : undefined, hist: hist(), ctx: async () => base({ recs: await recsOf(), title: '선수 기록 비교', file: 'team' }) }),
        game: id => S3D.open(['replay', 'gspray'], 'replay', { ev: id, title: '경기 다시 보기', file: 'game' }),
        // 선수 화면(player.html): 시즌 기록 카드가 보이는 사람에게만 단추 (기록을 받을 수 없는 일반 열람자는 안 보임)
        mount(box, p) { if (!box || !p || !window.PS || !(typeof getToken === 'function' && getToken())) return; box.innerHTML = ''; PS.load(false).then(() => { box.innerHTML = go('player', p, '🧊 3D로 보기', 'w', '선수 카드 · 타구 지도 · 시즌 한 바퀴'); }).catch(() => {}); },
        go,
    };
})();
