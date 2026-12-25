// ==========================================================
// 📈 우리 아이 성장 리포트 (v2.228.0 · 하코 12-15 선택: 앱 개편 아이디어 3번)
//   · 보호자(우리 아이) · 운영진(대표님 · 개발자 · 코치진 · 총무님)만 — 다른 집 아이 리포트는 안 열림
//   · 서버 변경 없음: 선수 기록(player-stats.js)과 같은 「gameStats」 저장본을 씀 (서버 번호가 같으면 다시 안 물음)
//   · 경기마다 쌓인 타율 · 출루율 · OPS 그래프(팀 전체 점선과 함께) · 달마다 표 · 최근 5경기 흐름
//   · 🏅 기록 이정표: 첫 안타 · 첫 2루타 · 3경기 연속 안타 · 안타 10개 · 수훈 선수 … (따낸 날짜 · 다음 목표까지 남은 수)
//   · 🖼️ 시즌 카드(1080×1350 PNG) 저장 · 공유 — 휴대폰 안에서 그림 (어디에도 올리지 않음)
//   · 🏠 오늘 탭: 최근 14일 안에 새로 딴 이정표가 있으면 「🏅 새 기록」 줄 (리포트를 열면 사라짐)
//   · 여는 곳: 명단 「⭐ 우리 아이」 카드 · 선수 화면(player.html) · 관리 「⚾ 선수 기록」 선수 창
// ==========================================================
(function () {
    'use strict';
    const HIT = { H1: 1, IH: 1, H2: 2, H3: 3, HR: 4, IHR: 4, BH: 1 }, NOAB = { BB: 1, HP: 1, SF: 1, SH: 1 };
    const SY = { H1: '안타', IH: '내야안타', H2: '2루타', H3: '3루타', HR: '홈런', IHR: '그라운드홈런', BB: '볼넷', HP: '사구', K: '삼진', GO: '땅볼', FO: '뜬공', LO: '직선타', E: '실책출루', SF: '희생플라이', SH: '희생번트', FC: '야수선택', FF: '파울플라이', KN: '삼진', KR: '낫아웃 출루', DP: '병살', BH: '번트안타', BO: '번트아웃' };
    const LS_SEEN = 'daeyeon_grow_seen', NEW_DAYS = 14;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const f3 = x => (x >= 1 ? x.toFixed(3) : x.toFixed(3).slice(1));
    const md = d => { const s = String(d || '').slice(5, 10).split('-'); return s.length === 2 ? (+s[0]) + '/' + (+s[1]) : ''; };
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const ns = x => String(x == null ? '' : x).replace(/\s+/g, '');
    const STAFF = ['super', 'dev', 'sub', 'general'];

    // ---------- 누구 · 권한 ----------
    function role() { try { if (typeof currentRole !== 'undefined' && currentRole) return currentRole; } catch (e) {} try { return localStorage.getItem('daeyeon_admin_role') || sessionStorage.getItem('daeyeon_admin_role') || ''; } catch (e) { return ''; } }
    function isStaff() { return STAFF.indexOf(role()) !== -1; }
    function me() {
        try { if (typeof getActiveUser === 'function') return getActiveUser(); } catch (e) {}
        try { return JSON.parse(localStorage.getItem('daeyeon_active_user') || sessionStorage.getItem('daeyeon_active_user') || 'null'); } catch (e) { return null; }
    }
    function same(a, b) {
        if (!a || !b || ns(a.name) !== ns(b.name)) return false;
        return !(Number(a.no) > 0 && Number(b.no) > 0) || Number(a.no) === Number(b.no);
    }
    function isMine(p) { const u = me(); return !!(u && Array.isArray(u.children) && u.children.some(c => same(c, p))); }
    function canSee(p) { try { if (typeof getToken === 'function' && !getToken()) return false; } catch (e) {} return !!p && (isStaff() || isMine(p)); }   // 보호자도 currentRole 은 'guest' — 「우리 아이」 목록(activeUser.children)으로 가림
    function snapData() { try { const s = JSON.parse(localStorage.getItem('daeyeon_snap') || 'null'); return s && s.data ? s.data : {}; } catch (e) { return {}; } }
    function roster() {
        try { if (typeof players !== 'undefined' && Array.isArray(players) && players.length) return players; } catch (e) {}
        try { if (typeof allRosterPlayers !== 'undefined' && Array.isArray(allRosterPlayers) && allRosterPlayers.length) return allRosterPlayers; } catch (e) {}
        return snapData().players || [];
    }
    function events() {
        try { if (typeof schedEvents !== 'undefined' && Array.isArray(schedEvents) && schedEvents.length) return schedEvents; } catch (e) {}
        return snapData().events || [];
    }
    function full(p) { return roster().find(x => same(x, p)) || p; }

    // ---------- 계산 ----------
    function blank() { return { g: 0, pa: 0, ab: 0, h: 0, h2: 0, h3: 0, hr: 0, tb: 0, rbi: 0, r: 0, sb: 0, cs: 0, bb: 0, hp: 0, sf: 0, sh: 0, k: 0 }; }
    function addTo(a, b) { for (const k in b) if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; return a; }
    function rates(s) {
        const den = s.ab + s.bb + s.hp + s.sf;
        s.avg = s.ab ? s.h / s.ab : 0; s.obp = den ? (s.h + s.bb + s.hp) / den : 0; s.slg = s.ab ? s.tb / s.ab : 0; s.ops = s.obp + s.slg;
        return s;
    }
    function sorted(recs) { return (recs || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date))); }
    // 한 경기에서 이 선수 기록 (타석 · 주루 · 투수)
    function gameOf(g, p) {
        const who = (s, i) => { const sl = g.ln && g.ln[s - 1]; return sl && sl.ps ? sl.ps[i] : null; };
        const inLn = (g.ln || []).some(sl => (sl.ps || []).some(q => same(q, p)));
        const G = Object.assign(blank(), { id: g.id, ev: g.ev, date: String(g.date || '').slice(0, 10), opp: g.opp || '', res: [], pit: null });
        (g.log || []).forEach(e => {
            if (e.y === 'pa') {
                if (!same(who(e.s, e.p), p)) return;
                const k = e.k; G.pa++; G.rbi += e.r || 0;
                if (!NOAB[k]) G.ab++;
                if (HIT[k]) { G.h++; G.tb += HIT[k]; if (k === 'H2') G.h2++; if (k === 'H3') G.h3++; if (k === 'HR' || k === 'IHR') G.hr++; }
                if (k === 'BB') G.bb++; if (k === 'HP') G.hp++; if (k === 'SF') G.sf++; if (k === 'SH') G.sh++; if (k === 'K' || k === 'KN' || k === 'KR') G.k++;
                G.res.push({ t: SY[k] || k, h: !!HIT[k] });
            } else if (e.y === 'run' && e.sc) { if (same(who(e.sc.s, e.sc.p), p)) G.r++; }
            else if (e.y === 'sb' || e.y === 'cs') { if (same(who(e.s, e.p), p)) G[e.y]++; }
        });
        (g.pit || []).forEach(q => {
            if (!same(q, p)) return;
            const P = G.pit = G.pit || { outs: 0, k: 0, r: 0, bf: 0 };
            P.outs += q.outs || 0; P.k += q.k || 0; P.r += q.r || 0; P.bf += q.bf || 0;
        });
        G.g = (inLn || G.pa || G.pit) ? 1 : 0;
        return G.g ? G : null;
    }
    function teamOf(g) {
        const T = blank();
        (g.log || []).forEach(e => {
            if (e.y !== 'pa') return;
            const k = e.k; T.pa++;
            if (!NOAB[k]) T.ab++;
            if (HIT[k]) { T.h++; T.tb += HIT[k]; }
            if (k === 'BB') T.bb++; if (k === 'HP') T.hp++; if (k === 'SF') T.sf++;
        });
        return T;
    }
    function mvpsOf(p) {
        const out = [];
        events().forEach(ev => {
            const raw = String((ev && ev.mvp) || '').trim(); if (!raw) return;
            const m = raw.match(/^(\d{1,3})\s*번?\s+(.+)$/);
            if (same({ no: m ? m[1] : '', name: (m ? m[2] : raw).trim() }, p)) out.push({ date: String(ev.date || '').slice(0, 10), note: String(ev.mvpNote || '').trim(), title: ev.opponent || ev.title || '' });
        });
        return out.sort((a, b) => a.date.localeCompare(b.date));
    }

    // 🏅 기록 이정표 — 처음 해낸 날 (기록된 경기 · 수훈 선수 일정 기준)
    const MS = [
        { k: 'g1', i: '⚾', t: '첫 출전', v: s => s.g, n: 1 },
        { k: 'h1', i: '🏏', t: '첫 안타', v: s => s.h, n: 1 },
        { k: 'rbi1', i: '🎯', t: '첫 타점', v: s => s.rbi, n: 1 },
        { k: 'r1', i: '🏠', t: '첫 득점', v: s => s.r, n: 1 },
        { k: 'bb1', i: '👀', t: '첫 볼넷', v: s => s.bb, n: 1 },
        { k: 'sb1', i: '💨', t: '첫 도루', v: s => s.sb, n: 1 },
        { k: 'd1', i: '✌️', t: '첫 2루타', v: s => s.h2, n: 1 },
        { k: 't1', i: '🔥', t: '첫 3루타', v: s => s.h3, n: 1 },
        { k: 'hr1', i: '💥', t: '첫 홈런', v: s => s.hr, n: 1 },
        { k: 'mh', i: '🙌', t: '한 경기 2안타', v: s => s.maxH, n: 2 },
        { k: 'st3', i: '🔗', t: '3경기 연속 안타', v: s => s.maxSt, n: 3 },
        { k: 'mvp', i: '⭐', t: '수훈 선수', v: s => s.mvp, n: 1 },
        { k: 'h10', i: '🔟', t: '안타 10개', v: s => s.h, n: 10 },
        { k: 'rbi10', i: '💪', t: '타점 10개', v: s => s.rbi, n: 10 },
        { k: 'sb5', i: '⚡', t: '도루 5개', v: s => s.sb, n: 5 },
        { k: 'g10', i: '📅', t: '10경기 출전', v: s => s.g, n: 10 },
        { k: 'p1', i: '🧢', t: '첫 등판', v: s => s.pg, n: 1, pit: 1 },
        { k: 'pk1', i: '🌀', t: '투수 첫 삼진', v: s => s.pk, n: 1, pit: 1 },
        { k: 'p0', i: '🔒', t: '1이닝 무실점', v: s => s.p0, n: 1, pit: 1 },
    ];
    function milestones(games, mvps) {
        const s = Object.assign(blank(), { maxH: 0, st: 0, maxSt: 0, mvp: 0, pg: 0, pk: 0, p0: 0 }), got = {};
        const steps = games.map(G => ({ d: G.date, G })).concat(mvps.map(m => ({ d: m.date, m }))).sort((a, b) => a.d.localeCompare(b.d) || (a.m ? 1 : 0) - (b.m ? 1 : 0));
        steps.forEach(x => {
            if (x.G) {
                const G = x.G;
                addTo(s, { g: 1, h: G.h, h2: G.h2, h3: G.h3, hr: G.hr, rbi: G.rbi, r: G.r, sb: G.sb, bb: G.bb });
                s.maxH = Math.max(s.maxH, G.h);
                if (G.ab || G.h) { s.st = G.h ? s.st + 1 : 0; s.maxSt = Math.max(s.maxSt, s.st); }
                if (G.pit) { s.pg++; s.pk += G.pit.k; if (G.pit.outs >= 3 && !G.pit.r) s.p0++; }
            } else s.mvp++;
            MS.forEach(m => { if (!got[m.k] && m.v(s) >= m.n) got[m.k] = x.d; });
        });
        const pitched = games.some(G => G.pit);
        return MS.filter(m => !m.pit || pitched).map(m => ({ k: m.k, i: m.i, t: m.t, n: m.n, at: got[m.k] || '', cur: Math.min(m.n, m.v(s)) }));
    }

    // 리포트에 쓸 모든 숫자
    function build(recs, p, yr) {
        const all = sorted(recs);
        const years = Array.from(new Set(all.map(g => String(g.date || '').slice(0, 4)).filter(y => /^\d{4}$/.test(y)))).sort();
        const mine = all.map(g => gameOf(g, p)).filter(Boolean);
        const myYears = Array.from(new Set(mine.map(G => G.date.slice(0, 4)))).sort();
        const Y = yr && (yr === 'all' || myYears.indexOf(yr) !== -1) ? yr : (myYears[myYears.length - 1] || years[years.length - 1] || String(new Date().getFullYear()));
        const inY = d => Y === 'all' || String(d).slice(0, 4) === Y;
        const games = mine.filter(G => inY(G.date));
        // 경기마다 쌓인 기록 (선수 · 팀)
        const cum = blank(), tcum = blank(), series = [];
        let ti = 0;
        const yrGames = all.filter(g => inY(g.date));
        games.forEach(G => {
            addTo(cum, G);
            while (ti < yrGames.length && String(yrGames[ti].date).slice(0, 10) <= G.date) { addTo(tcum, teamOf(yrGames[ti])); ti++; }
            const a = rates(Object.assign({}, cum)), t = rates(Object.assign({}, tcum));
            series.push({ d: G.date, id: G.id, me: { avg: a.avg, obp: a.obp, ops: a.ops }, tm: { avg: t.avg, obp: t.obp, ops: t.ops }, ab: G.ab });
        });
        const tot = rates(addTo(blank(), {})); games.forEach(G => addTo(tot, G)); rates(tot);
        const team = rates(yrGames.reduce((a, g) => addTo(a, teamOf(g)), blank()));
        // 최근 5경기 · 그 앞 경기 (타석이 있는 경기만)
        const batG = games.filter(G => G.pa);
        let trend = null;
        if (batG.length >= 6) {
            const last = rates(batG.slice(-5).reduce((a, G) => addTo(a, G), blank())), prev = rates(batG.slice(0, -5).reduce((a, G) => addTo(a, G), blank()));
            trend = { last, prev };
        }
        // 달마다
        const months = {};
        games.forEach(G => { const m = G.date.slice(0, 7); months[m] = addTo(months[m] || blank(), G); });
        const mrows = Object.keys(months).sort().map(m => Object.assign(rates(months[m]), { m }));
        // 작년
        let last = null;
        if (Y !== 'all') {
            const py = String(+Y - 1), pg = mine.filter(G => G.date.slice(0, 4) === py);
            if (pg.length) last = Object.assign(rates(pg.reduce((a, G) => addTo(a, G), blank())), { y: py });
        }
        const pit = games.filter(G => G.pit).reduce((a, G) => { a.g++; a.outs += G.pit.outs; a.k += G.pit.k; a.r += G.pit.r; return a; }, { g: 0, outs: 0, k: 0, r: 0 });
        const mvps = mvpsOf(p);
        return { p, Y, years: myYears, games, series, tot, team, trend, mrows, last, pit, ms: milestones(mine, mvps), mvps, first: mine.length ? mine[0].date : '' };
    }

    // ---------- 그리기 ----------
    const METRIC = { avg: '타율', obp: '출루율', ops: 'OPS' };
    function chartSvg(S, key) {
        if (S.length < 2) return `<p class="gr-empty">경기가 2번 넘게 쌓이면 그래프가 그려져요.</p>`;
        const W = 340, H = 176, L = 36, R = 16, T = 18, B = 26;
        const vals = S.map(x => x.me[key]).concat(S.map(x => x.tm[key]));
        const step = key === 'ops' ? 0.25 : 0.1;
        let mx = Math.max(step, ...vals); mx = Math.ceil((mx + 0.0001) / step) * step;
        if (mx / step > 5) { const s2 = step * 2; mx = Math.ceil(mx / s2) * s2; }
        const tick = mx / step > 5 ? step * 2 : step;
        const X = i => L + i * (W - L - R) / (S.length - 1), Yp = v => T + (H - T - B) * (1 - v / mx);
        let g = '';
        for (let v = 0; v <= mx + 1e-9; v += tick) g += `<line x1="${L}" x2="${W - R}" y1="${Yp(v).toFixed(1)}" y2="${Yp(v).toFixed(1)}" class="gl"/><text x="${L - 5}" y="${(Yp(v) + 4).toFixed(1)}" text-anchor="end" class="ax">${v ? f3(v) : '0'}</text>`;
        const pts = arr => arr.map((v, i) => `${X(i).toFixed(1)},${Yp(v).toFixed(1)}`).join(' ');
        const me = S.map(x => x.me[key]), tm = S.map(x => x.tm[key]);
        const n = S.length, idx = n <= 5 ? S.map((x, i) => i) : [0, Math.round((n - 1) / 4), Math.round((n - 1) / 2), Math.round(3 * (n - 1) / 4), n - 1];
        const xl = Array.from(new Set(idx)).map(i => `<text x="${X(i).toFixed(1)}" y="${H - 7}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" class="ax">${esc(md(S[i].d))}</text>`).join('');
        const best = me.indexOf(Math.max(...me)), lastV = me[n - 1];
        const lx = X(n - 1), ly = Yp(lastV);
        return `<svg class="gr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="경기마다 쌓인 ${METRIC[key]}">${g}
            <polyline points="${pts(tm)}" class="tm"/><polyline points="${pts(me)}" class="me"/>
            ${me.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Yp(v).toFixed(1)}" r="${i === n - 1 ? 5 : 3.2}" class="${i === n - 1 ? 'pl' : S[i].ab ? 'pt' : 'pt0'}"/>`).join('')}
            ${best !== n - 1 && me[best] > lastV ? `<text x="${X(best).toFixed(1)}" y="${(Yp(me[best]) - 8).toFixed(1)}" text-anchor="middle" class="bv">최고 ${f3(me[best])}</text>` : ''}
            <text x="${(lx - 2).toFixed(1)}" y="${(ly - 10).toFixed(1)}" text-anchor="end" class="lv">${f3(lastV)}</text>${xl}</svg>
            <div class="gr-leg"><span class="me"></span>${esc(st.R.p.name)} <span class="tm"></span>팀 전체</div>`;
    }
    function arrow(now, prev) {
        const d = now - prev;
        if (Math.abs(d) < 0.0005) return '<em class="eq">그대로</em>';
        return `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${f3(Math.abs(d))}</em>`;
    }
    function tilesHtml(R) {
        const t = R.tot, tr = R.trend;
        const tile = (lbl, key) => `<div><span>${lbl}</span><b>${f3(t[key])}</b>${tr ? `<small>최근 5경기 ${f3(tr.last[key])} ${arrow(tr.last[key], tr.prev[key])}</small>` : `<small>팀 ${f3(R.team[key])}</small>`}</div>`;
        return `<div class="gr-tiles">${tile('타율', 'avg')}${tile('출루율', 'obp')}${tile('OPS', 'ops')}</div>
            <div class="gr-cnt"><div><b>${t.h}</b>안타</div><div><b>${t.h2 + t.h3 + t.hr}</b>장타</div><div><b>${t.rbi}</b>타점</div><div><b>${t.r}</b>득점</div><div><b>${t.sb}</b>도루</div><div><b>${t.bb + t.hp}</b>4사구</div></div>
            ${tr ? `<p class="gr-note">▲▼ = 최근 5경기가 그 앞 경기들(${R.games.filter(G => G.pa).length - 5}경기)보다 얼마나 좋아졌는지</p>` : ''}`;
    }
    function msHtml(R) {
        const got = R.ms.filter(m => m.at).sort((a, b) => a.at.localeCompare(b.at)), todo = R.ms.filter(m => !m.at).sort((a, b) => (b.cur / b.n) - (a.cur / a.n));
        const card = m => `<div class="gr-b${m.at ? ' on' : ''}"><i>${m.i}</i><b>${esc(m.t)}</b>${m.at ? `<small>${m.at.slice(0, 4) !== R.Y && R.Y !== 'all' ? '’' + m.at.slice(2, 4) + ' ' : ''}${esc(md(m.at))}</small>` : m.n > 1 ? `<small>${m.cur} / ${m.n}</small><u style="--w:${Math.round(100 * m.cur / m.n)}%"></u>` : '<small>아직</small>'}</div>`;
        return `<div class="gr-card"><div class="gr-h">🏅 기록 이정표 <small>${got.length} / ${R.ms.length}</small></div>
            <div class="gr-badges">${got.map(card).join('')}${todo.map(card).join('')}</div>
            ${R.first ? `<p class="gr-note">${esc(R.first.slice(0, 4))}년 ${esc(md(R.first))}부터 경기 기록 앱에 쌓인 경기 기준이에요. 수훈 선수는 일정의 「수훈」 칸.</p>` : ''}</div>`;
    }
    function monthHtml(R) {
        if (!R.mrows.length) return '';
        const best = R.mrows.filter(m => m.ab >= 3).sort((a, b) => b.avg - a.avg)[0];
        return `<div class="gr-card"><div class="gr-h">🗓 달마다</div><div class="gr-tw"><table class="gr-tb"><tr><th>달</th><th>경기</th><th>타수-안타</th><th>타율</th><th>타점</th><th>득점</th><th>도루</th></tr>
            ${R.mrows.map(m => `<tr${best && best.m === m.m ? ' class="best"' : ''}><td>${R.Y === 'all' ? esc(m.m.slice(2, 4)) + '.' : ''}${+m.m.slice(5)}월${best && best.m === m.m && R.mrows.length > 1 ? ' 👑' : ''}</td><td>${m.g}</td><td>${m.ab}-${m.h}</td><td><b>${f3(m.avg)}</b></td><td>${m.rbi}</td><td>${m.r}</td><td>${m.sb}</td></tr>`).join('')}</table></div></div>`;
    }
    function recentHtml(R) {
        const L = R.games.slice(-5).reverse(); if (!L.length) return '';
        return `<div class="gr-card"><div class="gr-h">⚾ 최근 경기</div>${L.map(G => `<div class="gr-gm"><em>${esc(md(G.date))}</em><span>${G.opp ? 'vs ' + esc(G.opp) : '경기'}<small>${G.pa ? `${G.ab}타수 ${G.h}안타${G.rbi ? ' · ' + G.rbi + '타점' : ''}${G.r ? ' · ' + G.r + '득점' : ''}${G.sb ? ' · 도루 ' + G.sb : ''}` : '타석 없음'}${G.pit ? ` · 투수 ${Math.floor(G.pit.outs / 3)}${G.pit.outs % 3 ? '.' + (G.pit.outs % 3) : ''}이닝 ${G.pit.k}삼진` : ''}</small></span><i>${G.res.map(r => `<b class="${r.h ? 'h' : ''}">${esc(r.t)}</b>`).join('')}</i></div>`).join('')}</div>`;
    }
    function lastYearHtml(R) {
        if (!R.last) return '';
        const a = R.last, b = R.tot;
        const row = (l, k) => `<div><span>${l}</span><b>${f3(a[k])} → ${f3(b[k])}</b>${arrow(b[k], a[k])}</div>`;
        return `<div class="gr-card"><div class="gr-h">🔁 작년(${esc(a.y)})과 비교</div><div class="gr-cmp">${row('타율', 'avg')}${row('출루율', 'obp')}${row('OPS', 'ops')}<div><span>안타</span><b>${a.h} → ${b.h}</b></div></div></div>`;
    }
    function pitHtml(R) {
        const P = R.pit; if (!P.g) return '';
        return `<div class="gr-pit">🧢 투수로 <b>${P.g}경기</b> · ${Math.floor(P.outs / 3)}${P.outs % 3 ? '.' + (P.outs % 3) : ''}이닝 · 삼진 <b>${P.k}</b> · 실점 ${P.r} <small>자세한 투수 기록은 「📊 자세한 기록」</small></div>`;
    }
    function bodyHtml(R) {
        const p = full(R.p);
        const sub = [p.grade && /^\d$/.test(String(p.grade)) ? p.grade + '학년' : p.grade, p.pos && p.pos !== '-' ? p.pos : '', p.bt && p.bt !== '-' ? p.bt : ''].filter(Boolean).join(' · ');
        const yrs = R.years.length > 1 ? `<div class="gr-yr">${R.years.map(y => `<button type="button" data-gr-y="${y}" class="${R.Y === y ? 'on' : ''}">${y}</button>`).join('')}<button type="button" data-gr-y="all" class="${R.Y === 'all' ? 'on' : ''}">전체</button></div>` : '';
        const head = `<div class="gr-card gr-me"><div class="gr-jsy">${esc(p.no || '-')}</div><div class="gr-who"><b>${esc(p.name)}</b><span>${esc(sub)}${sub ? ' · ' : ''}${R.games.length}경기 · ${R.tot.pa}타석</span></div></div>`;
        if (!R.games.length) return yrs + head + `<div class="gr-card"><p class="gr-empty">아직 이 선수의 경기 기록이 없어요. 대표님이 경기 기록 앱으로 경기를 기록하면 여기에 저절로 쌓여요.</p></div>` + extHtml() + msHtml(R);
        return yrs + head + `<div class="gr-card">${tilesHtml(R)}${pitHtml(R)}</div>${extHtml()}
            <div class="gr-card"><div class="gr-h">📈 경기마다 쌓인 기록</div>
              <div class="gr-mt">${Object.keys(METRIC).map(k => `<button type="button" data-gr-m="${k}" class="${st.m === k ? 'on' : ''}">${METRIC[k]}</button>`).join('')}</div>
              ${chartSvg(R.series, st.m)}</div>
            ${lastYearHtml(R)}${msHtml(R)}${monthHtml(R)}${recentHtml(R)}`;
    }

    // ---------- 다른 기능이 보태는 칸 (📋 출석 등) — fn(p, R) → Promise<html> ----------
    const extras = [];
    function addSection(fn) { if (typeof fn === 'function' && extras.indexOf(fn) === -1) extras.push(fn); }
    const extHtml = () => extras.map((f, i) => `<div class="gr-ext" data-x="${i}"></div>`).join('');

    // ---------- 창 ----------
    const st = { R: null, recs: null, m: 'avg', p: null, opt: {} };
    function el() {
        let o = document.getElementById('grRep');
        if (o) return o;
        o = document.createElement('div'); o.id = 'grRep'; o.className = 'gr-rep'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', '성장 리포트');
        document.body.appendChild(o);
        o.addEventListener('click', ev => {
            const t = ev.target.closest('[data-gr-x],[data-gr-m],[data-gr-y],[data-gr-save],[data-gr-share],[data-gr-detail]'); if (!t) return;
            if (t.dataset.grX) { close(); return; }
            if (t.dataset.grM) { st.m = t.dataset.grM; try { localStorage.setItem('daeyeon_grow_m', st.m); } catch (e) {} draw(); return; }
            if (t.dataset.grY) { st.R = build(st.recs, st.p, t.dataset.grY); draw(); return; }
            if (t.dataset.grSave) { saveCard(); return; }
            if (t.dataset.grShare) { shareCard(); return; }
            if (t.dataset.grDetail && st.opt.detail) { close(); st.opt.detail(); }
        });
        return o;
    }
    function isOpen() { const o = document.getElementById('grRep'); return !!(o && !o.hidden); }
    function hide() { const o = document.getElementById('grRep'); if (o) o.hidden = true; document.body.classList.remove('gr-open'); }
    // 뒤로가기: 앱(index.html)은 closeTopLayer 가 GROW.close() 를 부름 · 선수 화면(player.html)은 opt.hist 로 기록 한 칸
    function close() { const pushed = isOpen() && st.opt.hist && history.state && history.state.gr; hide(); if (pushed) { try { history.back(); } catch (e) {} } }
    function draw() {
        const o = el(), R = st.R;
        o.querySelector('.gr-body').innerHTML = R ? bodyHtml(R) : '<p class="gr-empty">불러오는 중…</p>';
        o.querySelector('.gr-foot').hidden = !(R && R.games.length);
        if (R) extras.forEach((f, i) => { try { Promise.resolve(f(R.p, R)).then(h => { if (st.R !== R) return; const ph = o.querySelector(`.gr-ext[data-x="${i}"]`); if (ph) ph.outerHTML = h || ''; }).catch(() => {}); } catch (e) {} });
    }
    function open(p, opt) {
        if (!p || !canSee(p)) { try { bkNotify('info', '우리 아이 성장 리포트만 볼 수 있캉', '보호자 · 운영진만 열 수 있어요'); } catch (e) {} return false; }
        p = full(p);
        st.p = p; st.opt = opt || {}; st.R = null;
        try { const m = localStorage.getItem('daeyeon_grow_m'); if (METRIC[m]) st.m = m; } catch (e) {}
        const o = el();
        o.innerHTML = `<div class="gr-top"><button type="button" data-gr-x="1" aria-label="닫기">✕</button><b>📈 ${esc(p.name)} 성장 리포트</b><small>${isStaff() && !isMine(p) ? '운영진 보기' : '우리 아이'}</small></div>
            <div class="gr-body"></div>
            <div class="gr-foot" hidden><button type="button" class="pri" data-gr-save="1">🖼️ 시즌 카드 저장</button>${navigator.share ? '<button type="button" data-gr-share="1">📤 공유</button>' : ''}${st.opt.detail ? '<button type="button" data-gr-detail="1">📊 자세한 기록</button>' : ''}${window.S3D ? S3D.go('player', p, '🧊 3D로', '=') : ''}</div>`;
        o.hidden = false; document.body.classList.add('gr-open');
        if (st.opt.hist && !(history.state && history.state.gr)) { try { history.pushState(Object.assign({}, history.state || {}, { gr: 1 }), ''); } catch (e) {} }
        draw();
        if (!window.PS || !PS.load) { o.querySelector('.gr-body').innerHTML = '<p class="gr-empty">기록을 불러오지 못했어요.</p>'; return true; }
        PS.load(false).then(recs => {
            if (st.p !== p) return;
            st.recs = recs; st.R = build(recs, p); draw();
            markSeen(p, st.R);
            try { if (window.TD) TD.render(); } catch (e) {}
        }).catch(() => { if (st.p === p) o.querySelector('.gr-body').innerHTML = '<p class="gr-empty">기록을 못 받았어요. 인터넷을 확인하고 다시 열어 주세요.</p>'; });
        return true;
    }
    window.addEventListener('popstate', () => { if (st.opt.hist && isOpen() && !(history.state && history.state.gr)) hide(); });   // 🧊 v2.246.0: 위에 뜬 3D 화면만 닫힐 때는 그대로

    // ---------- 🖼️ 시즌 카드 (1080×1350) ----------
    const imgP = {};
    function img(src) { return imgP[src] || (imgP[src] = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => { delete imgP[src]; res(null); }; im.src = src; })); }
    function cardBlob(R) {
        return img('icons/logo/emblem-dark.webp').then(em => new Promise((res, rej) => {
            const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
            const x = cv.getContext('2d'), F = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
            const font = (w, s) => { x.font = `${w} ${s}px ${F}`; };
            const text = (t, X, Y, col, al) => { x.fillStyle = col; x.textAlign = al || 'center'; x.fillText(t, X, Y); };
            const fit = (t, w, s, mw) => { font(w, s); while (s > 18 && x.measureText(t).width > mw) { s -= 2; font(w, s); } return s; };
            const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
            const p = full(R.p), t = R.tot;
            let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#13284d'); g.addColorStop(.6, '#0b1a33'); g.addColorStop(1, '#070f1f');
            x.fillStyle = g; x.fillRect(0, 0, W, H);
            const rg = x.createRadialGradient(W / 2, 0, 0, W / 2, 0, 760); rg.addColorStop(0, 'rgba(120,160,255,.35)'); rg.addColorStop(1, 'rgba(120,160,255,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H);
            x.strokeStyle = 'rgba(245,197,66,.55)'; x.lineWidth = 3; x.strokeRect(35, 35, W - 70, H - 70);
            x.textBaseline = 'alphabetic';
            font(800, 30); text(`DAEYEON BASEBALL · ${R.Y === 'all' ? 'ALL SEASONS' : R.Y + ' SEASON'}`, W / 2, 108, '#f5c542');
            font(900, 46); text(R.Y === 'all' ? '성장 카드' : `${R.Y} 시즌 성장 카드`, W / 2, 168, '#ffffff');
            // 선수
            const cy = 300;
            x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 24; x.shadowOffsetY = 10;
            x.beginPath(); x.arc(220, cy, 92, 0, Math.PI * 2); x.fillStyle = '#c8102e'; x.fill(); x.restore();
            x.lineWidth = 8; x.strokeStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.arc(220, cy, 92, 0, Math.PI * 2); x.stroke();
            x.textBaseline = 'middle'; fit(String(p.no || '-'), 900, 92, 140); text(String(p.no || '-'), 220, cy + 4, '#ffffff');
            fit(p.name, 900, 84, 520); text(p.name, 350, cy - 30, '#ffffff', 'left');
            const sub = [p.grade && /^\d$/.test(String(p.grade)) ? p.grade + '학년' : '', p.pos && p.pos !== '-' ? p.pos : ''].filter(Boolean).join(' · ');
            font(700, 34); text(`${sub ? sub + ' · ' : ''}${R.games.length}경기 · ${t.pa}타석`, 352, cy + 46, '#b9c6dc', 'left');
            if (em) { const w = 120, h = w * em.naturalHeight / em.naturalWidth; x.drawImage(em, W - 90 - w, cy - h / 2, w, h); }
            x.textBaseline = 'alphabetic';
            // 큰 기록 3칸
            const by = 440, bw = 300, gap = 30, bx0 = (W - bw * 3 - gap * 2) / 2;
            [['타율', t.avg], ['출루율', t.obp], ['OPS', t.ops]].forEach((b, i) => {
                const bx = bx0 + i * (bw + gap);
                rr(bx, by, bw, 190, 26); x.fillStyle = i === 0 ? 'rgba(200,16,46,.92)' : 'rgba(255,255,255,.08)'; x.fill();
                font(800, 32); text(b[0], bx + bw / 2, by + 56, i === 0 ? '#ffe3e8' : '#b9c6dc');
                font(900, 84); text(f3(b[1]), bx + bw / 2, by + 150, '#ffffff');
            });
            // 작은 기록 6칸
            const cy2 = 700, cells = [['안타', t.h], ['장타', t.h2 + t.h3 + t.hr], ['타점', t.rbi], ['득점', t.r], ['도루', t.sb], ['4사구', t.bb + t.hp]];
            cells.forEach((c, i) => { const cx = 135 + i * 162; font(900, 58); text(String(c[1]), cx, cy2 + 10, '#ffffff'); font(700, 28); text(c[0], cx, cy2 + 52, '#9fb0cc'); });
            // 타율 그래프
            const S = R.series, gx = 110, gy = 800, gw = W - 220, gh = 190;
            rr(gx - 30, gy - 20, gw + 60, gh + 62, 22); x.fillStyle = 'rgba(255,255,255,.05)'; x.fill();
            font(800, 26); text('경기마다 쌓인 타율', gx, gy + 14, '#b9c6dc', 'left');
            if (S.length >= 2) {
                const vals = S.map(s => s.me.avg).concat(S.map(s => s.tm.avg)), mx = Math.max(0.1, Math.ceil((Math.max(...vals) + 1e-4) * 10) / 10);
                const X = i => gx + i * gw / (S.length - 1), Y = v => gy + 40 + (gh - 40) * (1 - v / mx);
                x.lineWidth = 3; x.setLineDash([10, 10]); x.strokeStyle = 'rgba(159,176,204,.6)'; x.beginPath(); S.forEach((s, i) => { i ? x.lineTo(X(i), Y(s.tm.avg)) : x.moveTo(X(i), Y(s.tm.avg)); }); x.stroke(); x.setLineDash([]);
                x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = '#f5c542'; x.beginPath(); S.forEach((s, i) => { i ? x.lineTo(X(i), Y(s.me.avg)) : x.moveTo(X(i), Y(s.me.avg)); }); x.stroke();
                const lx = X(S.length - 1), ly = Y(S[S.length - 1].me.avg);
                x.beginPath(); x.arc(lx, ly, 12, 0, Math.PI * 2); x.fillStyle = '#c8102e'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#fff'; x.stroke();
                font(900, 34); text(f3(S[S.length - 1].me.avg), lx - 4, ly - 26, '#ffffff', 'right');
                font(700, 24); text(md(S[0].d), gx, gy + gh + 34, '#9fb0cc', 'left'); text(md(S[S.length - 1].d), gx + gw, gy + gh + 34, '#9fb0cc', 'right');
                text('━ 우리 아이   - - 팀 전체', W / 2, gy + gh + 34, '#9fb0cc');
            } else { font(700, 28); text('경기가 더 쌓이면 그래프가 그려져요', W / 2, gy + 120, '#9fb0cc'); }
            // 이정표
            const got = R.ms.filter(m => m.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
            font(800, 28); text(`🏅 기록 이정표 ${R.ms.filter(m => m.at).length}개`, W / 2, 1100, '#f5c542');
            got.forEach((m, i) => {
                const n = got.length, cx = W / 2 + (i - (n - 1) / 2) * 160;
                x.beginPath(); x.arc(cx, 1162, 44, 0, Math.PI * 2); x.fillStyle = 'rgba(245,197,66,.16)'; x.fill();
                x.textBaseline = 'middle'; font(400, 46); text(m.i, cx, 1164, '#ffffff'); x.textBaseline = 'alphabetic';
                fit(m.t, 700, 22, 150); text(m.t, cx, 1236, '#d5deec');
            });
            font(800, 30); text('대연초등학교 야구부', W / 2, 1290, '#ffffff');
            cv.toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/png');
        }));
    }
    function fileName(R) { return `daeyeon-growth-${R.Y}-${(R.p.no || '') + R.p.name}.png`.replace(/\s+/g, ''); }
    function saveCard() {
        const R = st.R; if (!R) return;
        cardBlob(R).then(b => {
            const url = URL.createObjectURL(b), a = document.createElement('a');
            a.href = url; a.download = fileName(R); document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 30000);
            try { bkNotify('done', '시즌 카드 저장했캉! 🖼️', '사진첩이나 다운로드 폴더를 열어 보세요', { ms: 5000 }); } catch (e) {}
        }).catch(() => { try { bkNotify('fail', '카드를 못 만들었캉', '잠시 후 다시 해 주세요'); } catch (e) {} });
    }
    async function shareCard() {
        const R = st.R; if (!R) return;
        let b; try { b = await cardBlob(R); } catch (e) { try { bkNotify('fail', '카드를 못 만들었캉', '잠시 후 다시 해 주세요'); } catch (er) {} return; }
        const file = new File([b], fileName(R), { type: 'image/png' });
        if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file], text: `⚾ ${R.p.name} ${R.Y === 'all' ? '' : R.Y + ' 시즌 '}성장 카드 — 타율 ${f3(R.tot.avg)} · 안타 ${R.tot.h}` }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
        }
        saveCard();
    }

    // ---------- 🏠 오늘 탭: 새로 딴 이정표 ----------
    function seenMap() { try { return JSON.parse(localStorage.getItem(LS_SEEN) || '{}') || {}; } catch (e) { return {}; } }
    function pkey(p) { return (Number(p.no) > 0 ? 'n' + Number(p.no) : 'm') + ns(p.name); }
    function markSeen(p, R) {
        const m = seenMap(); m[pkey(p)] = R.ms.filter(x => x.at).map(x => x.k);
        try { localStorage.setItem(LS_SEEN, JSON.stringify(m)); } catch (e) {}
    }
    function cachedRecs() { try { const c = JSON.parse(localStorage.getItem('daeyeon_ps_cache') || 'null'); if (c && Array.isArray(c.recs) && window.PS && PS.canonRecs) c.recs = PS.canonRecs(c.recs); return c && Array.isArray(c.recs) ? c : null; } catch (e) { return null; } }   // 🔢 v2.237.0: 옛 배번 연결
    let bgTried = false;
    function bgLoad() {   // 저장본이 없거나 서버 번호가 바뀌었으면 한 번만 조용히 받아 둠 (새 경기 기록이 올라왔을 때)
        if (bgTried || !window.PS || !PS.load) return;
        const c = cachedRecs(), v = snapData().gameRecVer || '';
        if (c && (!v || c.ver === v)) return;
        bgTried = true;
        setTimeout(() => { PS.load(false).then(() => { try { if (window.TD) TD.render(); } catch (e) {} }).catch(() => {}); }, 4000);
    }
    function todayRows(ctx) {
        if (!ctx || !ctx.kids || !ctx.kids.length) return [];
        const c = cachedRecs(); bgLoad();
        if (!c || !c.recs.length) return [];
        const since = ymd(new Date(Date.now() - NEW_DAYS * 864e5)), seen = seenMap(), out = [];
        ctx.kids.slice(0, 3).forEach(k => {
            const p = full(k); if (!p || !p.name) return;
            const mine = sorted(c.recs).map(g => gameOf(g, p)).filter(Boolean);
            const ms = milestones(mine, mvpsOf(p)), was = seen[pkey(p)] || (Array.isArray(p.prev) ? p.prev.map(n => seen[pkey({ no: n, name: p.name })]).find(Boolean) : null) || [];   // 🔢 v2.240.0 (D43): 배번이 바뀌어도 이미 본 축하는 다시 안 띄움
            const fresh = ms.filter(m => m.at && m.at >= since && was.indexOf(m.k) === -1);
            if (!fresh.length) return;
            out.push({ k: 'grow', p: 45, ico: '🏅', bg: '#fff4cc', t: `${p.name} 새 기록 이정표: ${fresh.slice(0, 2).map(m => m.i + ' ' + m.t).join(', ')}${fresh.length > 2 ? ` 외 ${fresh.length - 2}개` : ''}`, s: '📈 성장 리포트에서 보기', act: '보기', fn: () => open(p) });
        });
        return out;
    }
    function reg() { if (window.TD && TD.addSource) { TD.addSource(todayRows); return true; } return false; }
    if (!reg()) document.addEventListener('DOMContentLoaded', reg);

    window.GROW = { open, close, isOpen, canSee, addSection, build, milestones, cardBlob, todayRows };
})();
