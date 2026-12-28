// ==========================================================
// 📊 선수 기록 (v2.155.0 · 하코 선택 A+B) — 대표님이 보낸 경기 기록으로 타율 · 출루율 · 장타율 · OPS 계산
//   A: 선수 화면(player.html) 안 「시즌 기록」 카드 — 로그인한 사람 모두
//   B: 관리 탭 「📊 선수 기록」 팀 순위표 — 운영진(대표님 · 개발자 · 코치진 · 총무님)만
//   서버 v2.47.0 gameStats 한 번에 받음 → 기기에 저장, 서버 번호(gameRecVer)가 같으면 다시 안 물음
//   서버가 아직 v2.46.0 이면 경기마다 gameRecord 로 받아서 계산 (경기 수만큼 요청 · 처음 한 번)
// ==========================================================
(function () {
    'use strict';
    const LS = 'daeyeon_ps_cache';
    const HIT = { H1: 1, IH: 1, H2: 2, H3: 3, HR: 4, IHR: 4, BH: 1 }, NOAB = { BB: 1, HP: 1, SF: 1, SH: 1 };
    const SY = { H1: '안', IH: '내안', H2: '2', H3: '3', HR: '홈', IHR: 'GH', BB: '볼넷', HP: '사구', K: 'K', GO: '땅', FO: '플', LO: '직', E: '실', SF: '희플', SH: '희번', FC: '야선', FF: '파플', KN: 'K(낫아웃)', KR: 'K(낫아웃 출루)', DP: '병살', BH: '번안', BO: '번아' };
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const f3 = x => x >= 1 ? x.toFixed(3) : x.toFixed(3).slice(1);
    function role() { try { return localStorage.getItem('daeyeon_admin_role') || sessionStorage.getItem('daeyeon_admin_role') || ''; } catch (e) { return ''; } }
    function isStaff() { const r = (typeof currentRole !== 'undefined' && currentRole) || role(); return ['super', 'dev', 'sub', 'general'].indexOf(r) !== -1; }
    function lsGet() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
    function lsSet(v) { try { localStorage.setItem(LS, JSON.stringify(v)); } catch (e) {} }
    function snapData() { try { const s = JSON.parse(localStorage.getItem('daeyeon_snap') || 'null'); return s && s.data ? s.data : {}; } catch (e) { return {}; } }
    function curVer() { const d = snapData(); return { ver: d.gameRecVer || '', ids: Array.isArray(window.SB_REC_IDS) ? window.SB_REC_IDS : (Array.isArray(d.gameRecs) ? d.gameRecs : []) }; }

    // 🔢 v2.237.0 (D40-02 · 하코 A안): 옛 배번 연결 — 배번이 바뀐 선수의 예전 기록을 지금 배번으로 합쳐 셈
    //   ① 명단 「이전배번」 칸(서버 v2.76.0 prev)에 적힌 번호 + 같은 이름 → 지금 배번
    //   ② 한 경기 안에서 투수 · 실책 선수가 그 경기 우리 타순에 없는 배번인데 같은 이름이 타순에 딱 한 명 → 타순의 배번
    //      (기록 앱에서 타순만 고쳐 생긴 어긋남 — 12-19 한 선수의 6/15 경기 투수 기록이 1번으로 남았던 것)
    //   시트 · 기기 저장본은 그대로 두고 계산할 때만 바꿈. 이름만 같은 다른 선수(예: 같은 이름의 8번 · 15번)는 합치지 않음
    const nsp = v => String(v == null ? '' : v).replace(/\s+/g, '');
    function aliasMap() {
        const R = snapData().players || [], m = {}, have = {};
        R.forEach(p => { if (+p.no > 0) have[nsp(p.name) + '|' + (+p.no)] = 1; });
        R.forEach(p => (Array.isArray(p.prev) ? p.prev : []).forEach(o => { o = parseInt(o, 10) || 0; const k = nsp(p.name) + '|' + o; if (o > 0 && +p.no > 0 && o !== +p.no && !have[k]) m[k] = String(p.no); }));
        return m;
    }
    function canonRecs(recs) {
        if (!Array.isArray(recs)) return recs;
        const A = aliasMap();
        const fix = q => { if (!q) return q; const a = A[nsp(q.name) + '|' + (parseInt(q.no, 10) || 0)]; return a ? Object.assign({}, q, { no: a }) : q; };
        return recs.map(g => {
            if (!g) return g;
            const ln = (g.ln || []).map(sl => Object.assign({}, sl, { ps: (sl.ps || []).map(fix) }));
            const inLn = {}, byName = {};
            ln.forEach(sl => sl.ps.forEach(q => { if (!q) return; const n = nsp(q.name); inLn[String(q.no || '') + '|' + n] = 1; if (n) (byName[n] = byName[n] || {})[String(q.no || '')] = 1; }));
            const fit = q => { q = fix(q); if (!q || !q.name) return q; const n = nsp(q.name); if (inLn[String(q.no || '') + '|' + n]) return q; const c = Object.keys(byName[n] || {}); return c.length === 1 ? Object.assign({}, q, { no: c[0] }) : q; };
            return Object.assign({}, g, { ln: ln, pit: (g.pit || []).map(fit), fe: (g.fe || []).map(fit) });
        });
    }

    // 예전 서버: 경기마다 받아서 같은 모양으로
    function slim(id, j) {
        const g = JSON.parse(j);
        return { id: g.id || id, ev: g.ev, date: g.date, title: g.title, opp: (g.tm && g.tm.them && g.tm.them.name) || '', ln: ((g.tm && g.tm.us && g.tm.us.ln) || []).map(sl => ({ ps: (sl.ps || []).map(q => ({ no: q.no, name: q.name })) })), log: (g.log || []).filter(e => e.t === 'us' && e.y !== 'end'), pit: g.pit || [], fe: (g.log || []).filter(e => e.t === 'them' && ((e.y === 'pa' && e.k === 'E' && e.ef) || e.y === 'err')).map(e => e.y === 'err' ? { no: e.no || '', name: e.name || '', pos: e.pos || '' } : e.ef) };
    }
    let loading = null;
    function load(force) { return loadRaw(force).then(canonRecs); }   // 🔢 v2.237.0: 옛 배번 연결한 기록으로
    function loadRaw(force) {
        const v = curVer(), c = lsGet();
        if (!force && c && Array.isArray(c.recs) && (c.pv || !c.recs.length) && (v.ver ? c.ver === v.ver : (c.ids || []).join() === v.ids.join() && c.recs.length)) return Promise.resolve(c.recs);
        if (loading) return loading;
        loading = apiGetJson('action=gameStats').then(r => {
            if (r && r.result === 'success' && Array.isArray(r.recs)) { lsSet({ ver: r.ver || v.ver, ids: v.ids, recs: r.recs, pv: r.recs.some(g => 'pit' in g) ? 2 : 0 }); return r.recs; }   // pv: 투수 기록(서버 v2.48.0)이 들어 있는 저장본
            if (r && r.result === 'error' && /로그인|권한|인증/.test(r.message || '')) throw new Error(r.message);   // 일반 열람자 등
            // 서버 v2.46.0 — 경기마다
            const ids = v.ids.slice(), old = (c && c.recs) || [];
            return Promise.all(ids.map(id => apiGetJson('action=gameRecord&id=' + encodeURIComponent(id)).then(x => (x && x.result === 'success') ? slim(id, x.json) : null).catch(() => old.find(o => o.ev === id) || null)))
                .then(list => { const recs = list.filter(Boolean); lsSet({ ver: v.ver, ids: ids, recs: recs, pv: 2 }); return recs; });
        }).finally(() => { loading = null; });
        return loading;
    }

    // 🗓 v2.258.0: 「시즌」은 한 해 — 일정 탭 시즌 기록 · 성장 리포트 · 3D 와 같게. 새해 첫 경기를 적기 전까지는 지난 시즌을 보여 줌
    //   전에는 저장된 기록을 모두 더해서, 해가 바뀌면 「이번 시즌」에 작년 경기와 규정 타석이 섞임
    const yOf = g => String((g && g.date) || '').slice(0, 4), thisY = () => String(new Date().getFullYear());
    const yearsOf = recs => [...new Set((recs || []).map(yOf).filter(y => /^\d{4}$/.test(y)))].sort();
    const lastY = recs => { const Y = yearsOf(recs); return Y[Y.length - 1] || ''; };
    const inY = (recs, y) => !y || y === 'all' ? recs : recs.filter(g => yOf(g) === y);
    const yName = y => y === 'all' ? '전체' : y + ' 시즌';
    const yChips = (Y, y, attr, all) => Y.length > 1 ? `<div class="ps-flt ps-yr"><span>시즌</span>${Y.slice().reverse().concat(all ? ['all'] : []).map(v => `<button type="button" class="${v === y ? 'on' : ''}" ${attr}="${v}">${v === 'all' ? '전체' : v}</button>`).join('')}</div>` : '';

    function calc(recs) {
        const P = {};
        recs.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((g, gi) => {
            const who = (s, p) => { const sl = g.ln[s - 1]; const q = sl && sl.ps && sl.ps[p]; return q && (q.no || q.name) ? q : null; };   // 누군지 안 정한 타순 칸은 세지 않음 (빈 이름 줄이 생김)
            const get = q => { const key = String(q.no || '') + '|' + String(q.name || ''); return P[key] = P[key] || { no: q.no || '', name: q.name || '', pa: 0, ab: 0, h: 0, h2: 0, h3: 0, hr: 0, ihr: 0, rbi: 0, r: 0, sb: 0, cs: 0, bb: 0, hp: 0, k: 0, sf: 0, sh: 0, tb: 0, dirs: {}, games: [] }; };
            const gm = q => { const x = get(q); let r = x.games.find(y => y.id === g.id); if (!r) { r = { id: g.id, date: g.date, opp: g.opp, ab: 0, h: 0, rbi: 0, r: 0, res: [] }; x.games.push(r); } return r; };
            (g.log || []).forEach(e => {
                if (e.y === 'pa') {
                    const q = who(e.s, e.p); if (!q) return;
                    const x = get(q), G = gm(q), k = e.k;
                    x.pa++; x.rbi += e.r || 0; G.rbi += e.r || 0;
                    if (!NOAB[k]) { x.ab++; G.ab++; }
                    if (HIT[k]) { x.h++; G.h++; x.tb += HIT[k]; if (k === 'H2') x.h2++; if (k === 'H3') x.h3++; if (k === 'HR') x.hr++; if (k === 'IHR') x.ihr++; if (e.d) x.dirs[e.d] = (x.dirs[e.d] || 0) + 1; }
                    if (k === 'BB') x.bb++; if (k === 'HP') x.hp++; if (k === 'K' || k === 'KN' || k === 'KR') x.k++; if (k === 'SF') x.sf++; if (k === 'SH') x.sh++;
                    G.res.push({ t: (SY[k] && ['BB', 'HP', 'K', 'KN', 'KR'].indexOf(k) === -1 ? (e.d || '') + (e.w ? '월' : '') + (e.n ? '선' : '') : '') + (SY[k] || k), h: !!HIT[k] });
                } else if (e.y === 'run' && e.sc) { const q = who(e.sc.s, e.sc.p); if (q) { get(q).r++; gm(q).r++; } }
                else if (e.y === 'sb' || e.y === 'cs') { const q = who(e.s, e.p); if (q) get(q)[e.y]++; }
            });
        });
        recs.forEach(g => (g.fe || []).forEach(f => { if (!f.no && !f.name) return; const key = String(f.no || '') + '|' + String(f.name || ''); const x = P[key] = P[key] || { no: f.no || '', name: f.name || '', pa: 0, ab: 0, h: 0, h2: 0, h3: 0, hr: 0, ihr: 0, rbi: 0, r: 0, sb: 0, cs: 0, bb: 0, hp: 0, k: 0, sf: 0, sh: 0, tb: 0, dirs: {}, games: [] }; x.e = (x.e || 0) + 1; }));   // 🧤 v2.169.0 수비 실책
        Object.values(P).forEach(q => {
            q.e = q.e || 0;
            q.avg = q.ab ? q.h / q.ab : 0;
            const den = q.ab + q.bb + q.hp + q.sf; q.obp = den ? (q.h + q.bb + q.hp) / den : 0;
            q.slg = q.ab ? q.tb / q.ab : 0; q.ops = q.obp + q.slg; q.hrAll = q.hr + q.ihr;
            // v2.168.0 프로 지표 (지금 기록만으로 계산)
            const bip = q.ab - q.k - q.hrAll + q.sf, h1 = q.h - q.h2 - q.h3 - q.hrAll; q.h1 = h1; q.ob = q.h + q.bb + q.hp; const wd = q.ab + q.bb + q.sf + q.hp;
            q.babip = bip > 0 ? (q.h - q.hrAll) / bip : 0; q.iso = q.slg - q.avg; q.xbh = q.h2 + q.h3 + q.hrAll;
            q.kp = q.pa ? q.k / q.pa : 0; q.bbp = q.pa ? (q.bb + q.hp) / q.pa : 0; q.bbk = q.k ? (q.bb + q.hp) / q.k : (q.bb + q.hp);
            q.woba = wd ? (0.69 * q.bb + 0.72 * q.hp + 0.89 * h1 + 1.27 * q.h2 + 1.62 * q.h3 + 2.1 * q.hrAll) / wd : 0;
            q.sbp = q.sb + q.cs ? q.sb / (q.sb + q.cs) : -1;
        });
        return { players: Object.values(P), nGames: recs.length };
    }

    // ---------- A: 선수 카드 ----------
    function field(dirs) {
        const pos = { 좌: [70, 70], 좌중: [120, 40], 중: [170, 30], 우중: [220, 40], 우: [270, 70], 유: [125, 118], 3: [95, 150], 2: [215, 118], 1: [245, 150], 투: [170, 160], 포: [170, 200] };
        const mx = Math.max(1, ...Object.values(dirs));
        let s = '<svg class="ps-fld" viewBox="0 0 340 232" role="img" aria-label="타구 방향"><path d="M170 215 L20 75 Q170 -40 320 75 Z" class="g"/><path d="M170 215 L95 145 L170 75 L245 145 Z" class="d"/>';
        for (const d in pos) { const [x, y] = pos[d], n = dirs[d] || 0, r = n ? 12 + 14 * n / mx : 9; s += `<circle cx="${x}" cy="${y}" r="${r}" class="${n ? 'on' : 'off'}" style="${n ? 'fill-opacity:' + (0.4 + 0.5 * n / mx).toFixed(2) : ''}"/><text x="${x}" y="${y + 5}" text-anchor="middle" class="${n ? 'on' : 'off'}">${n || d}</text>`; }
        return s + '<text x="170" y="230" text-anchor="middle" class="cap">숫자 = 그 방향 안타 수</text></svg>';
    }
    const pc = x => Math.round(x * 100) + '%';
    const ad = (v, t, e) => `<div><b>${v}</b>${t}<i>${e}</i></div>`;
    // v2.168.0 더 깊은 타격 지표 — 같은 카드 모양, 칸 아래 쉬운 설명
    function advHtml(q) {
        return `<div class="ps-sub">더 깊은 기록 <small>프로야구 지표</small></div>
            <div class="ps-cnt ps-adv">${ad(f3(q.babip), 'BABIP', '앞으로 친 공이 안타 된 비율')}${ad(f3(q.iso), '순수장타율', '장타율 − 타율 · 멀리 치는 힘')}${ad(f3(q.woba), 'wOBA', '출루를 값어치대로 매긴 점수')}${ad(q.k ? q.bbk.toFixed(2) : String(q.bbk), '볼넷/삼진', '1 넘으면 눈이 좋은 타자')}
            ${ad(pc(q.kp), '삼진 비율', '타석 100번 중 삼진')}${ad(pc(q.bbp), '4사구 비율', '타석 100번 중 4사구')}${ad(q.xbh, '장타', '2루타 + 3루타 + 홈런')}${ad(q.sbp < 0 ? '-' : pc(q.sbp), '도루 성공률', `도루 ${q.sb} · 실패 ${q.cs}`)}</div>
            <div class="ps-sub">🧤 수비 실책 <b>${q.e || 0}개</b> <small>11월 28일 기록부터 세요</small></div>`;
    }
    function pitCard(x) {
        if (!x) return '';
        const ip = x.outs / 3, era = x.outs ? ((x.er || 0) * 9 / ip).toFixed(2) : '-', hbI = x.hbOuts / 3, kI = x.kOuts / 3;
        const whip = x.hbOuts ? ((x.hS + x.bbS) / hbI).toFixed(2) : '-', k9 = x.kOuts ? (x.kS * 9 / kI).toFixed(1) : '-', bb9 = x.hbOuts ? (x.bbS * 9 / hbI).toFixed(1) : '-';
        const oav = x.bfS - x.bfBB > 0 ? f3(x.bfH / (x.bfS - x.bfBB)) : '-', ppa = x.pcBf ? (x.pcN / x.pcBf).toFixed(1) : '-';
        return `<div class="ps-sub">⚾ 투수 기록 <small>${x.apps.length}경기 · ${ipT(x.outs)} 이닝</small></div>
            <div class="ps-big"><div class="m"><span>평균자책</span><b>${era}</b></div><div><span>WHIP</span><b>${whip}</b></div><div><span>피안타율</span><b>${oav}</b></div><div><span>9이닝 삼진</span><b>${k9}</b></div></div>
            <div class="ps-cnt ps-adv">${ad(ipT(x.outs), '이닝', '1.1 = 1이닝 + 아웃 1개')}${ad(x.pcK ? x.pcK : '-', '투구 수', x.pcK ? '넣은 경기만' : '아직 안 넣음')}${ad(x.bfS || '-', '상대 타자', '마주한 타자 수')}${ad(x.kOuts ? x.kS : '-', '삼진', '잡아낸 삼진')}
            ${ad(x.hbOuts ? x.bbS : '-', '4사구', '볼넷 + 몸에 맞는 공')}${ad(x.hbOuts ? x.hS : '-', '피안타', '맞은 안타')}${ad(x.r + ' / ' + (x.er || 0), '실점 / 자책', '자책 = 투수 책임 점수')}${ad(bb9, '9이닝 4사구', '적을수록 제구 좋음')}</div>
            <p class="ps-note">평균자책 = 9이닝 동안 내줄 자책점(실책 때문에 난 점수는 뺌). 11월 28일 전 경기는 실책 구분이 없어 모든 실점으로 셌어요. WHIP = 이닝마다 내보낸 주자(안타 + 4사구) · 1.30 아래면 좋은 편. 피안타율 = 상대 타자가 친 타율. 9이닝 삼진 = 9이닝 동안 잡을 삼진 수.${ppa !== '-' ? ` 타자 1명에 평균 ${ppa}구.` : ''}</p>`;
    }
    function cardHtml(q, nG, recs, y) {   // y = 보고 있는 시즌 (없으면 해를 적지 않음)
        const ttl = `📊 ${y ? (y === 'all' ? '모든 시즌' : y + ' 시즌') : '시즌'} 기록`;
        const pp = recs ? (q ? pitchers(recs).find(x => String(x.no) === String(q.no) && x.name === q.name) : null) : null;
        if (!q || !q.pa) return `<div class="ps-card"><div class="ps-h">${ttl}</div><p class="ps-empty">아직 기록된 타석이 없어요. 대표님이 경기 기록을 보내면 여기에 저절로 쌓여요.</p>${pitCard(pp)}</div>`;
        const gl = q.games.slice().reverse().map(g => `<tr><td>${esc(String(g.date).slice(5).replace('-', '.'))}</td><td>${esc(g.opp)}</td><td class="n">${g.ab}-${g.h}</td><td class="n">${g.rbi}</td><td class="rs">${g.res.map(r => `<span class="${r.h ? 'h' : ''}">${esc(r.t)}</span>`).join('')}</td></tr>`).join('');
        return `<div class="ps-card"><div class="ps-h">${ttl} <small>${q.games.length}경기 · ${q.pa}타석 · 출루 ${q.ob}</small></div>
            <div class="ps-big"><div class="m"><span>타율</span><b>${f3(q.avg)}</b><em class="ps-abh">${q.ab}타수 ${q.h}안타</em></div><div><span>출루율</span><b>${f3(q.obp)}</b></div><div><span>장타율</span><b>${f3(q.slg)}</b></div><div><span>OPS</span><b>${f3(q.ops)}</b></div></div>
            <div class="ps-cnt"><div><b>${q.h}</b>안타<i>1루타 ${q.h1}</i></div><div><b>${q.h2}</b>2루타</div><div><b>${q.h3}</b>3루타</div><div><b>${q.hrAll}</b>홈런${q.ihr ? `<i>GH ${q.ihr}</i>` : ''}</div><div><b>${q.rbi}</b>타점</div><div><b>${q.r}</b>득점</div><div><b>${q.sb}</b>도루</div><div><b>${q.k}</b>삼진</div><div><b>${q.bb}</b>볼넷</div><div><b>${q.hp}</b>사구<i>몸에 맞는 공</i></div><div><b>${q.sh}</b>희생번트</div><div><b>${q.sf}</b>희생플라이</div></div>
            ${advHtml(q)}${pitCard(pp)}
            <div class="ps-sub">타구 방향</div>${field(q.dirs)}
            <div class="ps-sub">경기별 기록</div><div class="ps-tw"><table class="ps-gl"><tr><th>날짜</th><th>상대</th><th>타수-안타</th><th>타점</th><th>타석 결과</th></tr>${gl}</table></div>
            <p class="ps-note">타율 = 안타 ÷ 타수 · OPS = 출루율 + 장타율. 득점 · 도루는 11월 23일 이후 기록부터 세요. 타석이 적을 땐 비율 지표가 크게 흔들려요.</p></div>`;
    }
    function findP(st, no, name) {
        const L = st.players.filter(q => q.name === name), a = L.find(q => String(q.no) === String(no)); if (a) return a;
        return L.length === 1 && (snapData().players || []).filter(p => nsp(p.name) === nsp(name)).length < 2 ? L[0] : null;   // 배번이 바뀐 선수는 이름으로 — 이름이 같은 선수가 둘이면(8번 · 15번) 남의 기록을 보여 주지 않음 (v2.258.0)
    }
    function mountCard(box, p) {
        if (!box || !p) return;
        if (role() === 'guest' || !(typeof getToken === 'function' && getToken())) return;
        box.innerHTML = '<div class="ps-card"><div class="ps-h">📊 시즌 기록</div><p class="ps-empty">불러오는 중…</p></div>';
        load(false).then(recs => {
            // 이 선수가 뛴 해만 고를 수 있게 (성장 리포트와 같음) — 처음에는 가장 최근 해
            const Y = yearsOf(recs).filter(y => { const st = calc(inY(recs, y)); return findP(st, p.no, p.name) || pitchers(inY(recs, y)).some(x => String(x.no) === String(p.no) && x.name === p.name); });
            const draw = y => { const R = inY(recs, y), st = calc(R), one = Y.length < 2 && (!y || y === thisY()); box.innerHTML = yChips(Y, y, 'data-ps-y', 1) + cardHtml(findP(st, p.no, p.name) || { no: p.no, name: p.name, pa: 0 }, st.nGames, R, one ? '' : y); };
            box.onclick = e => { const b = e.target.closest('[data-ps-y]'); if (b) draw(b.dataset.psY); };
            draw(Y[Y.length - 1] || lastY(recs));
        }).catch(() => { box.innerHTML = ''; });
    }


    // ---------- ⚾ v2.158.0 투수 · 쉬는 날 (투구 수를 넣었으면 그 수로, 안 넣었으면 상대 타자 수 × 4 · 이닝 × 16 으로 짐작) ----------
    //   대한유소년야구연맹 · KBSA 초등부 공식 투구 수 규정이 없어(2026 기준) 기준은 고칠 수 있게 — 처음 값은 리틀야구(9~12세) 표를 참고
    const LSR = 'daeyeon_pit_rule';
    const RULE0 = { b: [20, 35, 50, 65], max: 75, ppa: 4, pin: 16 };
    function rule() { try { const r = JSON.parse(localStorage.getItem(LSR) || 'null'); if (r && Array.isArray(r.b) && r.b.length === 4) return Object.assign({}, RULE0, r); } catch (e) {} return Object.assign({}, RULE0); }
    function restDays(n, R) { for (let i = 0; i < 4; i++) if (n <= R.b[i]) return i; return 4; }
    const ymd = t => t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
    function addDays(d, n) { const t = new Date(String(d).slice(0, 10) + 'T00:00:00'); if (isNaN(t)) return ''; t.setDate(t.getDate() + n); return ymd(t); }
    const today = () => ymd(new Date());
    const md = d => String(d || '').slice(5, 10).replace('-', '.');
    function pitchers(recs) {
        const R = rule(), P = {};
        recs.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(g => (g.pit || []).forEach(p => {
            const key = String(p.no || '') + '|' + String(p.name || '');
            const x = P[key] = P[key] || { no: p.no || '', name: p.name || '', apps: [], days: {}, outs: 0, bf: 0, h: 0, bb: 0, k: 0, r: 0, pcs: 0, bfKnown: true, hbOuts: 0, hS: 0, bbS: 0, kOuts: 0, kS: 0, bfS: 0, bfH: 0, bfBB: 0, pcK: 0, pcN: 0, pcBf: 0 };
            const est = !(p.pc > 0), n = p.pc > 0 ? +p.pc : (p.bf != null ? p.bf * R.ppa : Math.round((p.outs || 0) / 3 * R.pin));
            x.apps.push({ date: String(g.date).slice(0, 10), opp: g.opp, outs: p.outs || 0, bf: p.bf, r: p.r || 0, pc: p.pc || 0, n, est });
            const d = String(g.date).slice(0, 10); x.days[d] = x.days[d] || { n: 0, est: false }; x.days[d].n += n; x.days[d].est = x.days[d].est || est;
            x.outs += p.outs || 0; x.r += p.r || 0; x.er = (x.er || 0) + Math.max(0, (p.r || 0) - (p.ue || 0)); x.pcs += n;
            if (p.bf == null) x.bfKnown = false; else { x.bf += p.bf; x.h += p.h || 0; x.bb += p.bb || 0; x.k += p.k || 0; }
            if (p.h != null && p.bb != null) { x.hbOuts += p.outs || 0; x.hS += p.h; x.bbS += p.bb; }
            if (p.k != null) { x.kOuts += p.outs || 0; x.kS += p.k; }
            if (p.bf != null) { x.bfS += p.bf; x.bfH += p.h || 0; x.bfBB += p.bb || 0; }
            if (p.pc > 0) { x.pcK += +p.pc; if (p.bf != null) { x.pcN += +p.pc; x.pcBf += p.bf; } }
        }));
        const td = today();
        return Object.values(P).map(x => {
            const last = Object.keys(x.days).sort().pop(), dd = x.days[last], rest = restDays(dd.n, R), next = addDays(last, rest + 1);
            return Object.assign(x, { last, lastN: dd.n, lastEst: dd.est, rest, next, wait: next > td, left: Math.max(0, Math.round((new Date(next + 'T00:00:00') - new Date(td + 'T00:00:00')) / 864e5)), over: dd.n > R.max });
        }).sort((a, b) => b.last.localeCompare(a.last) || a.name.localeCompare(b.name));
    }
    // 경기 기록 화면(투수 고르기)에서 바로 씀 — 기기에 저장된 기록만 (서버에 안 물음)
    function pitRest(q, onDate) {
        const c = lsGet(); if (!c || !Array.isArray(c.recs)) return null;
        const x = pitchers(canonRecs(c.recs)).find(p => String(p.no) === String(q.no || '') && p.name === (q.name || ''));
        if (!x) return null;
        const d = String(onDate || today()).slice(0, 10);
        return { last: x.last, n: x.lastN, est: x.lastEst, next: x.next, wait: x.next > d && x.last < d };
    }
    const ipT = o => Math.floor(o / 3) + (o % 3 ? '.' + (o % 3) : '');   // 1.1 = 1이닝 + 아웃 1개
    function pitRows(recs) {   // 투수 표에 쓰는 비율까지 다 구한 목록 (3D 비교 화면도 같이 씀)
        const L0 = pitchers(recs || []);
        L0.forEach(x => { x.g = x.apps.length; x.ip = x.outs; x.era = x.outs ? (x.er || 0) * 27 / x.outs : null; x.whip = x.hbOuts ? (x.hS + x.bbS) * 3 / x.hbOuts : null; x.oav = x.bfS - x.bfBB > 0 ? x.bfH / (x.bfS - x.bfBB) : null; x.k9 = x.kOuts ? x.kS * 27 / x.kOuts : null; x.bb9 = x.hbOuts ? x.bbS * 27 / x.hbOuts : null; x.er = x.er || 0; x.pa = x.outs;
            ['hS', 'bbS', 'kS'].forEach(k => { x['_' + k] = k === 'kS' ? (x.kOuts ? x.kS : null) : (x.hbOuts ? x[k] : null); }); x._bfS = x.bfS || null; });
        return L0;
    }
    function pitHtml() {
        const L0 = pitRows(rk.recs || []);
        const c = PCOLS.find(y => y[0] === rk.ps) || PCOLS[9], low = !!c[3], k = c[0];
        const L = filt(L0, 1); L.forEach(x => { x._v = ['hS', 'bbS', 'kS', 'bfS'].includes(k) ? x['_' + k] : x[k]; });
        const S = ranked(L, k, low, rk.pdir ? low : !low, () => 1);
        const gv = (x, y) => ['hS', 'bbS', 'kS', 'bfS'].includes(y[0]) ? x['_' + y[0]] : x[y[0]];
        const arrow = y => y[0] === k ? (rk.pdir ? (y[3] ? ' ▼' : ' ▲') : (y[3] ? ' ▲' : ' ▼')) : '';
        const rows = S.map(x => `<tr><td class="rn">${medal(x._rk)}</td><td class="st">${esc(x.no)} ${esc(x.name)}${x.rgr ? `<small>${x.rgr}학년</small>` : ''}</td>${PCOLS.map(y => `<td class="${y[0] === k ? 'srt' : ''}">${fmt(gv(x, y), y[2])}${y[0] === 'pcs' && x.apps.some(a => a.est) ? '<i>*</i>' : ''}${y[0] === 'bfS' && x.bfS && !x.bfKnown ? '<i>*</i>' : ''}</td>`).join('')}</tr>`).join('');
        const grs = filtOpts(L0);
        const ctl = rk.ui === 'A' ? `<div class="ps-hint">👆 항목 이름을 누르면 그 항목으로 순위 · 한 번 더 누르면 거꾸로</div>` :
            `<div class="ps-pr ${rk.ui === 'B' ? 'ps-pan' : 'ps-cbar'}"><label><span>정렬 기준</span><select data-ps-sel="ps">${PCOLS.map(y => `<option value="${y[0]}" ${y[0] === k ? 'selected' : ''}>${y[1]}</option>`).join('')}</select></label><button type="button" class="ps-dir" data-ps-pdir="1">${low ? (rk.pdir ? '▼ 많은 순' : '▲ 적은 순') : (rk.pdir ? '▲ 낮은 순' : '▼ 높은 순')}</button></div>`;
        return `${L0.length ? `${ctl}${grs.length ? `<div class="ps-flt"><span>학년</span>${['all'].concat(grs).map(g => `<button type="button" class="${grOf(L0) === g ? 'on' : ''}" data-ps-f="gr:${g}">${g === 'all' ? '전체' : g + '학년'}</button>`).join('')}</div>` : ''}
            <div class="pt-sec">시즌 투수 기록</div>${S.length ? `<div class="ps-tw"><table class="ps-rk pt-rk"><tr><th>순위</th><th class="st">투수</th>${PCOLS.map(y => `<th class="sk ${y[0] === k ? 'srt' : ''}" data-ps-pk="${y[0]}">${y[1]}${arrow(y)}</th>`).join('')}</tr>${rows}</table></div>` : '<p class="ps-empty">고른 조건에 맞는 투수가 없어요.</p>'}` : ''}
            ${L0.length ? '' : '<p class="ps-empty">아직 투수 기록이 없어요. 경기 기록 화면에서 상대 공격 때 「이번 회 투수」를 고르면 여기에 쌓여요.</p>'}
            <p class="ps-note">평균자책 = 9이닝 동안 내줄 자책점 · WHIP = 이닝마다 내보낸 주자 · 피안타율 = 상대 타자 타율 · 상대 타자 * = 숫자만 화면으로 기록한 경기는 빠진 수 · 투구 수 * = 안 넣은 경기는 짐작. 평균자책 · WHIP처럼 낮을수록 좋은 항목은 적은 순이 1위예요.</p>`;
    }

    // ---------- B: 팀 순위표 (운영진) ----------
    // 🏅 v2.184.0 (D20-01): 정렬 · 분류 — 어느 항목이든 높은 순 · 낮은 순, 학년 · 포지션 · 규정 타석으로 거르기, 같은 기록은 같은 등수
    //   하코 선택(12-03): B 정렬 패널 + 항목 이름 누르기 정렬. rk.ui 'C' 순위 보드는 학부모 · 선수용 화면 후보로 코드만 남겨 둠 ('A'는 쓰지 않음)
    const SORTS = [['avg', '타율', 1], ['ops', 'OPS', 1], ['rbi', '타점', 0], ['h', '안타', 0], ['obp', '출루율', 1], ['r', '득점', 0], ['sb', '도루', 0], ['hrAll', '홈런', 0], ['woba', 'wOBA', 1], ['iso', '순수장타율', 1]];
    // [키, 이름, 모양(0 수 · 1 .333 · 2 %), 묶음, 낮을수록 좋음]
    const COLS = [['avg', '타율', 1, 'b'], ['g', '경기', 0, 'b'], ['pa', '타석', 0, 'b'], ['ab', '타수', 0, 'b'], ['h', '안타', 0, 'b'], ['rbi', '타점', 0, 'b'], ['r', '득점', 0, 'b'], ['sb', '도루', 0, 'b'],
        ['h1', '1루타', 0, 'p'], ['h2', '2루타', 0, 'p'], ['h3', '3루타', 0, 'p'], ['hrAll', '홈런', 0, 'bp'], ['xbh', '장타', 0, 'p'], ['slg', '장타율', 1, 'p'], ['iso', '순수장타율', 1, 'p'],
        ['ob', '출루', 0, 'o'], ['bb', '볼넷', 0, 'o'], ['hp', '사구', 0, 'o'], ['obp', '출루율', 1, 'o'], ['bbp', '4사구 비율', 2, 'o'], ['k', '삼진', 0, 'o', 1], ['kp', '삼진 비율', 2, 'o', 1],
        ['sh', '희생번트', 0, 'x'], ['sf', '희생플라이', 0, 'x'], ['ops', 'OPS', 1, 'bx'], ['babip', 'BABIP', 1, 'x'], ['woba', 'wOBA', 1, 'x'], ['sbp', '도루 성공률', 2, 'x'], ['e', '실책', 0, 'x', 1]];
    const GRPS = [['b', '기본'], ['p', '장타'], ['o', '출루'], ['x', '심화'], ['all', '전체']];
    const PCOLS = [['g', '경기', 0], ['ip', '이닝', 3], ['pcs', '투구 수', 0], ['bfS', '상대 타자', 0], ['hS', '안타', 0, 1], ['bbS', '4사구', 0, 1], ['kS', '삼진', 0], ['r', '실점', 0, 1], ['er', '자책', 0, 1], ['era', '평균자책', 4, 1], ['whip', 'WHIP', 4, 1], ['oav', '피안타율', 1, 1], ['k9', '9이닝 삼진', 5], ['bb9', '9이닝 4사구', 5, 1]];
    const LEAD = [['avg', '타율왕', '🏏'], ['hrAll', '홈런왕', '💥'], ['rbi', '타점왕', '🎯'], ['h', '안타왕', '✅'], ['obp', '출루왕', '👀'], ['sb', '도루왕', '🏃'], ['ops', 'OPS 1위', '⭐'], ['r', '득점왕', '🏠']];
    const LSK = 'daeyeon_ps_rk';
    let rk = { sort: 'avg', dir: 0, st: null, open: null, tab: 'bat', recs: null, all: null, yr: '', gr: 'all', pos: 'all', reg: 1, grp: 'b', ps: 'era', pdir: 0, full: 0, ui: 'B' };
    try { const s = JSON.parse(localStorage.getItem(LSK) || 'null'); if (s) ['sort', 'dir', 'gr', 'pos', 'reg', 'grp', 'ps', 'pdir', 'full'].forEach(k => { if (s[k] != null) rk[k] = s[k]; }); } catch (e) {}
    function rkSave() { try { const o = {}; ['sort', 'dir', 'gr', 'pos', 'reg', 'grp', 'ps', 'pdir', 'full'].forEach(k => o[k] = rk[k]); localStorage.setItem(LSK, JSON.stringify(o)); } catch (e) {} }
    // 명단(기기 저장본)에서 학년 · 포지션 — 서버에 안 물음
    function posKind(t) { t = String(t || ''); return t.includes('투수') ? '투수' : t.includes('포수') ? '포수' : /내야|1루|2루|3루|유격/.test(t) ? '내야' : /외야|좌익|중견|우익/.test(t) ? '외야' : ''; }
    function rosterMap() {
        const m = {}; (snapData().players || []).forEach(p => { const v = { gr: /^\d+$/.test(String(p.grade || '').trim()) ? String(p.grade).trim() : '', pos: String(p.pos || ''), bt: String(p.bt || '') }; m[String(p.no || '') + '|' + p.name] = v; if (!m['|' + p.name]) m['|' + p.name] = v; });
        return (no, name) => m[String(no || '') + '|' + name] || m['|' + name] || null;
    }
    const grOf = L => { const R = rosterMap(); return rk.gr !== 'all' && L.some(q => (R(q.no, q.name) || {}).gr === rk.gr) ? rk.gr : 'all'; };   // v2.258.0: 저장해 둔 학년이 이 기록에 없으면 전체 (고르는 칸은 「전체 학년」인데 표만 비던 것)
    function filt(L, noPos) {
        const R = rosterMap(), g0 = grOf(L);
        return L.filter(q => { const r = R(q.no, q.name); q.rgr = r ? r.gr : ''; q.rpos = r ? r.pos : ''; q.rbt = r ? r.bt : '';
            return (g0 === 'all' || q.rgr === g0) && (noPos || rk.pos === 'all' || (q.rpos && (rk.pos === '투수' ? posKind(q.rpos) === '투수' || q.rpos.includes('투수') : q.rpos.split(/[,\/· ]+/).some(s => posKind(s) === rk.pos)))); });
    }
    function filtOpts(L) {
        const R = rosterMap(), grs = [...new Set(L.map(q => (R(q.no, q.name) || {}).gr).filter(Boolean))].sort((a, b) => b - a);
        return grs;
    }
    const bv = (q, k) => k === 'g' ? q.games.length : q[k];
    const fmt = (v, f) => v == null || v < 0 && f === 2 ? '-' : f === 2 ? pc(v) : f === 1 ? f3(v) : f === 4 ? v.toFixed(2) : f === 5 ? v.toFixed(1) : f === 3 ? ipT(v) : v;
    // 정렬 + 등수 (같은 기록 = 같은 등수, 규정 미달 · 값 없음은 아래)
    function ranked(L, key, low, desc, okF) {
        const sgn = desc ? -1 : 1;
        const S = L.slice().sort((a, b) => (okF(b) - okF(a)) || ((a._v == null) - (b._v == null)) || (a._v == null ? 0 : (a._v - b._v) * sgn) || b.pa - a.pa || 0);
        let n = 0, prev = null, rank = 0;
        S.forEach(q => { if (!okF(q) || q._v == null) { q._rk = 0; return; } n++; if (prev === null || Math.abs(q._v - prev) > 1e-9) { rank = n; prev = q._v; } q._rk = rank; });
        return S;
    }
    const medal = r => r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r ? r : '-';
    function batList() {
        const st = rk.st, reg = st.nGames * 2, c = COLS.find(x => x[0] === rk.sort) || COLS[0], rate = c[2] >= 1, low = !!c[4];
        const L = filt(st.players); L.forEach(q => { const v = bv(q, c[0]); q._v = (c[0] === 'sbp' && v < 0) ? null : v; });
        return { L: ranked(L, c[0], low, rk.dir ? low : !low, q => (!rate || !rk.reg || q.pa >= reg) ? 1 : 0), c, rate, reg, low };
    }
    function dirLbl(c) { const good = !rk.dir; return c && c[4] ? (good ? '▲ 적은 순' : '▼ 많은 순') : (good ? '▼ 높은 순' : '▲ 낮은 순'); }
    function chipsHtml(grs) {
        if (!grs.length) return '';
        const ch = (k, v, t) => `<button type="button" class="${rk[k] === v ? 'on' : ''}" data-ps-f="${k}:${v}">${t}</button>`;
        return `<div class="ps-flt"><span>학년</span>${ch('gr', 'all', '전체')}${grs.map(g => ch('gr', g, g + '학년')).join('')}</div>
            <div class="ps-flt"><span>포지션</span>${ch('pos', 'all', '전체')}${['투수', '포수', '내야', '외야'].map(p => ch('pos', p, p)).join('')}</div>`;
    }
    function regHtml(rate, reg) { return `<label class="ps-reg"><input type="checkbox" data-ps-reg="1" ${rk.reg ? 'checked' : ''}> 규정 타석(${reg}타석) 넘은 선수만 순위${rate ? '' : ' <small>· 비율 기록일 때</small>'}</label>`; }
    function tableHtml(B, cols, sortable) {
        const { L, c, rate, reg } = B;
        const th = cols.map(x => `<th class="${x[0] === c[0] ? 'srt' : ''}${sortable ? ' sk' : ''}" ${sortable ? `data-ps-k="${x[0]}"` : ''}>${x[1]}${x[0] === c[0] ? (rk.dir ? (x[4] ? ' ▼' : ' ▲') : (x[4] ? ' ▲' : ' ▼')) : ''}</th>`).join('');
        const rows = L.map(q => `<tr class="${q._rk ? '' : 'low'}" data-ps="${esc(q.no + '|' + q.name)}"><td class="rn">${medal(q._rk)}</td><td class="st">${esc(q.no)} ${esc(q.name)}${q.rgr ? `<small>${q.rgr}학년</small>` : ''}</td>${cols.map(x => `<td class="${x[0] === c[0] ? 'srt' : ''}">${fmt(bv(q, x[0]), x[2])}</td>`).join('')}</tr>`).join('');
        return L.length ? `<div class="ps-tw"><table class="ps-rk${cols.length < 12 ? ' nar' : ''}"><tr><th>순위</th><th class="st">선수</th>${th}</tr>${rows}</table></div>` : '<p class="ps-empty">고른 조건에 맞는 선수가 없어요.</p>';
    }
    function leadHtml() {
        const c = COLS.find(x => x[0] === rk.sort) || COLS[0];
        return LEAD.map(l => { const cc = COLS.find(x => x[0] === l[0]); const sv = { sort: rk.sort, dir: rk.dir }; rk.sort = l[0]; rk.dir = 0; const b = batList(); rk.sort = sv.sort; rk.dir = sv.dir; const top = b.L.filter(q => q._rk === 1);
            return `<button type="button" class="ps-ld ${l[0] === c[0] ? 'on' : ''}" data-ps-s="${l[0]}"><i>${l[2]}</i><span>${l[1]}</span><b>${top.length ? esc(top[0].name) + (top.length > 1 ? ` 외 ${top.length - 1}` : '') : '-'}</b><em>${top.length ? fmt(bv(top[0], l[0]), cc[2]) : ''}</em></button>`; }).join('');
    }
    function batHtml() {
        const st = rk.st; if (!st.players.length) return '<p class="ps-empty">아직 보낸 경기 기록이 없어요.</p>';
        const lead = rk.ui === 'C' ? leadHtml() : '';   // 1위 카드 먼저 (아래 목록 등수를 덮어쓰지 않게)
        const B = batList(), grs = filtOpts(st.players), c = B.c;
        const note = `<p class="ps-note">${B.rate && rk.reg ? `비율 기록은 경기당 2타석 이상(${B.reg}타석)인 선수만 순위를 매기고, 나머지는 흐리게 보여요. ` : ''}같은 기록이면 같은 등수예요. 이름을 누르면 그 선수 카드가 열려요. 학부모님 화면에는 순위표가 없어요.</p>`;
        if (rk.ui === 'A') {
            return `${chipsHtml(grs)}${regHtml(B.rate, B.reg)}<div class="ps-hint">👆 표 맨 윗줄(항목 이름)을 누르면 그 항목으로 순위 · 한 번 더 누르면 거꾸로 · 지금 <b>${c[1]} ${dirLbl(c)}</b></div>${tableHtml(B, COLS, 1)}${note}`;
        }
        if (rk.ui === 'B') {
            const og = GRPS.filter(g => g[0] !== 'all').map(g => `<optgroup label="${g[1]}">${COLS.filter(x => x[3].includes(g[0])).map(x => `<option value="${x[0]}" ${x[0] === c[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</optgroup>`).join('');
            const sel = (k, opts) => `<select data-ps-sel="${k}">${opts.map(o => `<option value="${o[0]}" ${String(rk[k]) === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
            const cols = rk.grp === 'all' ? COLS : COLS.filter(x => x[3].includes(rk.grp) || x[0] === c[0]);
            return `<div class="ps-pan">
                <div class="ps-pr"><label><span>정렬 기준</span><select data-ps-sel="sort">${og}</select></label><button type="button" class="ps-dir" data-ps-dir="1">${dirLbl(c)}</button></div>
                ${grs.length ? `<div class="ps-pr"><label><span>학년</span>${sel('gr', [['all', '전체 학년']].concat(grs.map(g => [g, g + '학년'])))}</label><label><span>포지션</span>${sel('pos', [['all', '전체'], ['투수', '투수'], ['포수', '포수'], ['내야', '내야수'], ['외야', '외야수']])}</label></div>` : ''}
                ${regHtml(B.rate, B.reg)}</div>
                <div class="ps-tabs ps-grp">${GRPS.map(g => `<button type="button" class="${rk.grp === g[0] ? 'on' : ''}" data-ps-g="${g[0]}">${g[1]}</button>`).join('')}</div>
                ${tableHtml(B, cols, 1)}${note}`;
        }
        // C 순위 보드
        const vis = B.L.filter(q => q._rk), mx = Math.max(...vis.map(q => q._v || 0), 0) || 1, mn = Math.min(...vis.map(q => q._v || 0));
        const sub = q => c[0] === 'avg' ? `${q.ab}타수 ${q.h}안타` : c[2] ? `${q.pa}타석` : `${q.games.length}경기 · ${q.pa}타석`;
        const list = B.L.map(q => { const w = q._rk ? (B.low ? (mx === mn ? 100 : 100 - (q._v - mn) / (mx - mn || 1) * 80) : Math.max(4, q._v / mx * 100)) : 0;
            return `<div class="ps-lr ${q._rk ? '' : 'low'} ${q._rk && q._rk <= 3 ? 't' + q._rk : ''}" data-ps="${esc(q.no + '|' + q.name)}"><span class="rn">${medal(q._rk)}</span><div class="nm"><b>${esc(q.no)} ${esc(q.name)}</b><small>${q.rgr ? q.rgr + '학년 · ' : ''}${esc(q.rpos || '')}${q.rpos ? ' · ' : ''}${sub(q)}</small><div class="bar"><i style="width:${w.toFixed(0)}%"></i></div></div><b class="v">${fmt(bv(q, c[0]), c[2])}</b></div>`; }).join('');
        const og = GRPS.filter(g => g[0] !== 'all').map(g => `<optgroup label="${g[1]}">${COLS.filter(x => x[3].includes(g[0])).map(x => `<option value="${x[0]}" ${x[0] === c[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</optgroup>`).join('');
        return `<div class="ps-lds">${lead}</div>
            <div class="ps-pr ps-cbar"><label><span>다른 항목</span><select data-ps-sel="sort">${og}</select></label><button type="button" class="ps-dir" data-ps-dir="1">${dirLbl(c)}</button></div>
            ${chipsHtml(grs)}${regHtml(B.rate, B.reg)}
            <div class="ps-segs"><button type="button" class="${rk.full ? '' : 'on'}" data-ps-full="0">🏅 순위 보기</button><button type="button" class="${rk.full ? 'on' : ''}" data-ps-full="1">📋 전체 표</button></div>
            ${rk.full ? tableHtml(B, COLS, 1) : (B.L.length ? `<div class="ps-lb"><div class="ps-lbh">${c[1]} 순위 <small>${dirLbl(c)}</small></div>${list}</div>` : '<p class="ps-empty">고른 조건에 맞는 선수가 없어요.</p>')}${note}`;
    }
    function rankHtml() {
        const st = rk.st, open = rk.open ? st.players.find(q => q.no + '|' + q.name === rk.open) : null;
        return `<div class="ps-top"><button type="button" data-ps-x="1" aria-label="닫기">✕</button><b>📊 선수 기록</b><small>${rk.yr && rk.yr !== thisY() ? yName(rk.yr) + ' · ' : ''}${st.nGames}경기 · 운영진만 보여요</small></div>
            <div class="ps-body">${window.S3D ? S3D.go('staff', { tab: 'sky' }, '🧊 3D로 비교하기', 'w', '전체 비교 · 별자리 · 시상대 · 팀 타구') : ''}<div class="ps-seg"><button type="button" class="${rk.tab === 'bat' ? 'on' : ''}" data-ps-tab="bat">🏏 타자</button><button type="button" class="${rk.tab === 'pit' ? 'on' : ''}" data-ps-tab="pit">⚾ 투수</button></div>${yChips(yearsOf(rk.all), rk.yr, 'data-ps-y', 1)}${rk.tab === 'pit' ? pitHtml() : batHtml()}
            ${open ? `<div class="ps-pop" data-ps-c="1"><div class="ps-popin"><div class="ps-poph"><b>${esc(open.no)} ${esc(open.name)}</b><span style="display:flex;gap:6px">${window.S3D ? S3D.go('player', open, '🧊 3D', '=') : ''}${window.GROW ? '<button type="button" data-ps-gr="1">📈 성장</button>' : ''}<button type="button" data-ps-c="1">닫기</button></span></div>${cardHtml(open, st.nGames, rk.recs, rk.yr === thisY() && yearsOf(rk.all).length < 2 ? '' : rk.yr)}</div></div>` : ''}</div>`;
    }
    function drawRank() { const el = document.getElementById('psRank'); if (el && rk.st) el.innerHTML = rankHtml(); }
    function rkYear(y) { rk.yr = y || lastY(rk.all); rk.recs = inY(rk.all, rk.yr); rk.st = calc(rk.recs); rk.open = null; }
    function openRank() {
        let el = document.getElementById('psRank');
        if (!el) {
            el = document.createElement('div'); el.id = 'psRank'; el.className = 'ps-rank'; document.body.appendChild(el);
            el.addEventListener('change', ev => {
                const t = ev.target;
                if (t.dataset.psSel) { const k = t.dataset.psSel; rk[k] = t.value; if (k === 'sort') rk.dir = 0; if (k === 'ps') rk.pdir = 0; rkSave(); drawRank(); return; }
                if (t.dataset.psReg) { rk.reg = t.checked ? 1 : 0; rkSave(); drawRank(); }
            });
            el.addEventListener('click', ev => {
                const t = ev.target.closest('[data-ps-y],[data-ps-gr],[data-ps-x],[data-ps-s],[data-ps-k],[data-ps-pk],[data-ps-dir],[data-ps-pdir],[data-ps-f],[data-ps-g],[data-ps-full],[data-ps-c],[data-ps-tab],[data-ps-rule],tr[data-ps],.ps-lr[data-ps]');
                if (!t) return;
                if (t.dataset.psY) { rkYear(t.dataset.psY); drawRank(); return; }   // 🗓 v2.258.0
                if (t.dataset.psGr) { const q = rk.open && rk.st ? rk.st.players.find(x => x.no + '|' + x.name === rk.open) : null; if (q && window.GROW) GROW.open({ no: q.no, name: q.name }); return; }   // 📈 v2.228.0: 성장 리포트
                if (t.dataset.psTab) { rk.tab = t.dataset.psTab; drawRank(); return; }
                if (t.dataset.psRule) {
                    if (t.dataset.psRule === 'reset') { try { localStorage.removeItem(LSR); } catch (e) {} drawRank(); return; }
                    const v = k => parseInt((el.querySelector('[data-pr="' + k + '"]') || {}).value, 10);
                    const b = [0, 1, 2, 3].map(v), R = { b, max: v('max'), ppa: v('ppa') };
                    if (b.some(x => !(x > 0)) || b.some((x, i) => i && x <= b[i - 1]) || !(R.max > 0) || !(R.ppa > 0)) { try { bkNotify('fail', '숫자를 작은 수부터 차례로 넣어 주세요'); } catch (e) {} return; }
                    try { localStorage.setItem(LSR, JSON.stringify(R)); } catch (e) {}
                    drawRank(); return;
                }
                if (t.dataset.psX) { el.remove(); document.body.classList.remove('ps-open'); return; }
                if (t.dataset.psS) { if (rk.sort !== t.dataset.psS) rk.dir = 0; rk.sort = t.dataset.psS; rkSave(); drawRank(); return; }
                if (t.dataset.psK) { if (rk.sort === t.dataset.psK) rk.dir = rk.dir ? 0 : 1; else { rk.sort = t.dataset.psK; rk.dir = 0; } rkSave(); drawRank(); return; }
                if (t.dataset.psPk) { if (rk.ps === t.dataset.psPk) rk.pdir = rk.pdir ? 0 : 1; else { rk.ps = t.dataset.psPk; rk.pdir = 0; } rkSave(); drawRank(); return; }
                if (t.dataset.psDir) { rk.dir = rk.dir ? 0 : 1; rkSave(); drawRank(); return; }
                if (t.dataset.psPdir) { rk.pdir = rk.pdir ? 0 : 1; rkSave(); drawRank(); return; }
                if (t.dataset.psF) { const [k, v] = t.dataset.psF.split(':'); rk[k] = v; rkSave(); drawRank(); return; }
                if (t.dataset.psG) { rk.grp = t.dataset.psG; rkSave(); drawRank(); return; }
                if (t.dataset.psFull) { rk.full = +t.dataset.psFull; rkSave(); drawRank(); return; }
                if (t.dataset.psC) { if (t.classList.contains('ps-pop') && ev.target.closest('.ps-popin') && !ev.target.closest('button')) return; rk.open = null; drawRank(); return; }
                if (t.dataset.ps) { rk.open = t.dataset.ps; drawRank(); }
            });
        }
        document.body.classList.add('ps-open');
        el.innerHTML = '<div class="ps-top"><button type="button" data-ps-x="1">✕</button><b>📊 선수 기록</b></div><div class="ps-body"><p class="ps-empty">불러오는 중…</p></div>';
        load(false).then(recs => { rk.all = recs; rkYear(''); drawRank(); })
            .catch(err => { el.querySelector('.ps-body').innerHTML = '<p class="ps-empty">기록을 못 받았어요. 인터넷을 확인하고 다시 열어 주세요.</p>'; });
    }


    // ---------- 🏅 v2.185.0 (D20-02 · 하코 선택 1안): 명단 탭 맨 위 「이번 시즌 1위」 띠 + TOP N 순위판 (학부모 · 선수) ----------
    //   공개 설정: 서버 RANK_PUB(getSettings · bootstrap rankPub) → 기기 daeyeon_rank_pub. 대표님 · 개발자가 관리 탭에서 켜기 · 끄기 · TOP 1/3/5 · 부문 고르기
    //   낮은 등수는 학부모 화면에 안 보임 (TOP N 까지만) · 규정 타석(경기당 2타석) 넘은 선수만 비율 기록 1위 · 서버 호출 늘지 않음 (선수 카드와 같은 저장본)
    const LPUB = 'daeyeon_rank_pub', LLEAD = 'daeyeon_rk_lead';
    const PUB0 = { on: true, top: 3, cats: LEAD.map(l => l[0]) };
    function pub() { try { const v = JSON.parse(localStorage.getItem(LPUB) || 'null'); if (v && typeof v.on === 'boolean') return { on: v.on, top: [1, 3, 5].includes(v.top) ? v.top : 3, cats: Array.isArray(v.cats) ? v.cats.filter(c => LEAD.some(l => l[0] === c)) : PUB0.cats }; } catch (e) {} return Object.assign({}, PUB0); }
    function setPub(v) { if (!v || typeof v.on !== 'boolean') return; try { localStorage.setItem(LPUB, JSON.stringify(v)); } catch (e) {} bd.sig = ''; band(); try { admDraw(); } catch (e) {} }
    let bd = { el: null, opt: null, st: null, sig: '', cat: null, recs: null, yr: '' };
    function bdYear(y) { bd.yr = y || lastY(bd.recs); bd.st = calc(inY(bd.recs, bd.yr)); }
    // 부문 순위 (규정 타석 · 명단에 있는 선수만 · TOP N 까지)
    function catRank(st, key, top, inRoster) {
        const c = COLS.find(x => x[0] === key), rate = c[2] >= 1, reg = st.nGames * 2;
        const L = st.players.filter(q => inRoster(q) && (!rate || q.pa >= reg) && (key === 'avg' || key === 'obp' || key === 'ops' ? q.pa : bv(q, key) > 0));
        L.forEach(q => { q._v = bv(q, key); });
        return { c, L: ranked(L, key, 0, true, () => 1).filter(q => q._rk && q._rk <= top) };
    }
    function band(el, opt) {
        if (el) bd.el = el; if (opt) bd.opt = opt;
        const box = bd.el; if (!box) return;
        const P = pub(), o = bd.opt || {};
        if (!P.on || !P.cats.length || role() === 'guest' || !(typeof getToken === 'function' && getToken())) { box.innerHTML = ''; box.hidden = true; return; }
        load(false).then(recs => {
            const sig = JSON.stringify([thisY(), recs.length, recs.map(g => g.id).join(), P, (o.roster ? o.roster() : []).length]);
            if (sig === bd.sig && box.innerHTML) return;
            bd.sig = sig; bd.recs = recs; bdYear(''); drawBand();
        }).catch(() => { box.innerHTML = ''; box.hidden = true; });
    }
    function rosterFind(q) { const R = (bd.opt && bd.opt.roster) ? bd.opt.roster() : (snapData().players || []); return R.find(p => String(p.no || '') === String(q.no || '') && p.name === q.name) || R.find(p => p.name === q.name) || null; }
    function drawBand() {
        const box = bd.el, st = bd.st, P = pub(), o = bd.opt || {};
        if (!st || !st.nGames) { box.innerHTML = ''; box.hidden = true; return; }
        const inR = q => { const p = rosterFind(q); return !!p && p.visible !== false; };
        const leads = P.cats.map(k => { const l = LEAD.find(x => x[0] === k), r = catRank(st, k, 1, inR); return { l, c: r.c, top: r.L }; }).filter(x => x.top.length);
        if (!leads.length) { box.innerHTML = ''; box.hidden = true; return; }
        const ph = q => { const p = rosterFind(q); return p && !p.hidePhoto && o.photo ? o.photo(p) : ''; };
        // 부캉이 한 줄 — 지난번 본 1위와 달라진 부문 (처음 볼 땐 안 띄움)
        const now = {}; leads.forEach(x => now[x.l[0]] = x.top.map(q => q.name).sort().join(','));
        let prev = null; try { prev = JSON.parse(localStorage.getItem(LLEAD) || 'null'); } catch (e) {}
        const ch = prev ? leads.find(x => prev[x.l[0]] !== undefined && prev[x.l[0]] !== now[x.l[0]]) : null;
        try { localStorage.setItem(LLEAD, JSON.stringify(now)); } catch (e) {}
        const card = x => { const q = x.top[0], im = ph(q);
            return `<button type="button" class="rkb-c" data-rk-cat="${x.l[0]}"><span class="rkb-ph">${im ? `<img src="${esc(im)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<i>${esc(String(q.name).slice(0, 1))}</i></span><span class="rkb-t">${x.l[2]} ${x.l[1]}</span><b>${esc(q.name)}${x.top.length > 1 ? ` <small>외 ${x.top.length - 1}</small>` : ''}</b><em>${fmt(bv(q, x.l[0]), x.c[2])}</em></button>`; };
        box.hidden = false;
        box.innerHTML = `<div class="rkb-h"><b>🏅 ${bd.yr === thisY() ? '이번 시즌' : yName(bd.yr)} 1위</b><small>${st.nGames}경기</small>${window.S3D ? S3D.go('team', { tab: leads[0].l[0] }, '🧊 3D 시상대', '=rkb-3d') : ''}<button type="button" data-rk-cat="${leads[0].l[0]}">순위 보드 ›</button></div>
            <div class="rkb-s">${leads.map(card).join('')}</div>
            ${ch ? `<div class="rkb-bk"><span aria-hidden="true">🦉</span><span>부캉이: <b>${ch.l[1]}</b>이 바뀌었캉! ${esc(ch.top[0].name)} 선수 · ${ch.c[1]} ${fmt(bv(ch.top[0], ch.l[0]), ch.c[2])} ${ch.l[2]}</span></div>` : ''}`;
        if (!box.dataset.rk) { box.dataset.rk = '1'; box.addEventListener('click', e => { const t = e.target.closest('[data-rk-cat]'); if (t) openBoard(t.dataset.rkCat); }); }
    }
    function openBoard(cat, y) {   // y = 처음 보여 줄 해 (비서 「작년 홈런왕」)
        if (!bd.st) return; const P = pub(), o = bd.opt || {};
        bd.cat = cat || bd.cat || P.cats[0];
        if (y) bdYear(yearsOf(bd.recs).includes(y) ? y : '');
        let el = document.getElementById('rkBoard');
        if (!el) {
            if (!y) bdYear('');   // 새로 열 때는 늘 가장 최근 시즌부터
            el = document.createElement('div'); el.id = 'rkBoard'; el.className = 'ps-pop rkb-pop'; document.body.appendChild(el);
            el.addEventListener('click', e => {
                if (e.target === el || e.target.closest('[data-rk-x]')) { el.remove(); return; }
                const yb = e.target.closest('[data-rk-y]'); if (yb) { bdYear(yb.dataset.rkY); openBoard(bd.cat); return; }   // 🗓 v2.258.0
                const c = e.target.closest('[data-rk-c2]'); if (c) { bd.cat = c.dataset.rkC2; openBoard(bd.cat); return; }
                const r = e.target.closest('[data-rk-go]'); if (r && o.go) o.go(r.dataset.rkGo);
            });
        }
        const inR = q => { const p = rosterFind(q); return !!p && p.visible !== false; };
        const st = bd.st, Y = yearsOf(bd.recs), R = catRank(st, bd.cat, P.top, inR), c = R.c, l = LEAD.find(x => x[0] === bd.cat) || ['', c[1], '🏅'];
        const mx = Math.max(...R.L.map(q => q._v || 0), 0) || 1;
        const rows = R.L.map(q => { const p = rosterFind(q) || {}; const path = p.grade ? `${p.grade}/${p.no || p.name}` : '';
            return `<div class="ps-lr ${q._rk === 1 ? 't1' : ''}" ${path ? `data-rk-go="${esc(path)}"` : ''}><span class="rn">${medal(q._rk)}</span><div class="nm"><b>${esc(q.no)} ${esc(q.name)}</b><small>${p.grade && /^\d+$/.test(p.grade) ? p.grade + '학년' : ''}${p.pos && p.pos !== '-' ? ' · ' + esc(p.pos) : ''}</small><div class="bar"><i style="width:${Math.max(4, (q._v || 0) / mx * 100).toFixed(0)}%"></i></div></div><b class="v">${fmt(bv(q, bd.cat), c[2])}</b></div>`; }).join('');
        el.innerHTML = `<div class="ps-popin rkb-in"><div class="ps-poph"><b>🏅 순위 보드${Y.length > 1 || bd.yr !== thisY() ? ` <small>${yName(bd.yr)}</small>` : ''}</b><span style="display:flex;gap:6px">${window.S3D ? S3D.go('team', { tab: bd.cat }, '🧊 3D 시상대', '=') : ''}<button type="button" data-rk-x="1">닫기</button></span></div>
            <div class="ps-lds rkb-lds">${P.cats.map(k => { const x = LEAD.find(y => y[0] === k); return `<button type="button" class="ps-ld ${k === bd.cat ? 'on' : ''}" data-rk-c2="${k}"><i>${x[2]}</i><span>${x[1]}</span></button>`; }).join('')}</div>${yChips(Y, bd.yr, 'data-rk-y', 0)}
            <div class="ps-lb"><div class="ps-lbh">${l[2]} ${c[1]} 순위 <small>TOP ${P.top}${c[2] >= 1 ? ' · 규정 타석(' + st.nGames * 2 + '타석) 넘은 선수' : ''}</small></div>${rows || '<p class="ps-empty" style="padding:0 12px 12px">아직 순위가 없어요.</p>'}</div>
            <p class="ps-note">대표님이 보낸 ${st.nGames}경기 기록으로 계산해요. 같은 기록이면 같은 등수예요. 이름을 누르면 선수 화면으로 가요.</p></div>`;
    }
    // ⚙️ 관리 탭 (대표님 · 개발자): 학부모 순위 보드 공개 설정
    let admEl = null, admDraft = null;
    function admDraw() {
        if (!admEl) return; const P = admDraft || pub();
        admEl.innerHTML = `<label class="rka-on"><input type="checkbox" data-rka="on" ${P.on ? 'checked' : ''}> <b>학부모 · 선수 화면에 보이기</b> <small>(명단 탭 맨 위 「이번 시즌 1위」 띠)</small></label>
            <div class="rka-row"><span>순위판 공개 범위</span>${[1, 3, 5].map(n => `<button type="button" class="${P.top === n ? 'on' : ''}" data-rka-top="${n}">${n === 1 ? '1위만' : 'TOP ' + n}</button>`).join('')}</div>
            <div class="rka-row rka-cats"><span>보여 줄 부문</span>${LEAD.map(l => `<label><input type="checkbox" data-rka-cat="${l[0]}" ${P.cats.includes(l[0]) ? 'checked' : ''}> ${l[2]} ${l[1]}</label>`).join('')}</div>
            <div class="rka-foot"><small>낮은 등수는 학부모 화면에 안 나와요. 비율 기록(타율 · 출루율 · OPS)은 규정 타석 넘은 선수만.</small><button type="button" data-rka-save="1" ${admDraft ? '' : 'disabled'}>저장</button></div>`;
    }
    function admin(el, save) {
        admEl = el; admDraft = null; if (!el) return; admDraw();
        if (el.dataset.rka) return; el.dataset.rka = '1';
        el.addEventListener('change', e => { const t = e.target, P = admDraft || pub();
            if (t.dataset.rka === 'on') P.on = t.checked;
            if (t.dataset.rkaCat) { const s = new Set(P.cats); t.checked ? s.add(t.dataset.rkaCat) : s.delete(t.dataset.rkaCat); P.cats = LEAD.map(l => l[0]).filter(k => s.has(k)); }
            admDraft = P; admDraw(); });
        el.addEventListener('click', e => { const t = e.target.closest('[data-rka-top],[data-rka-save]'); if (!t) return;
            if (t.dataset.rkaTop) { const P = admDraft || pub(); P.top = +t.dataset.rkaTop; admDraft = P; admDraw(); return; }
            if (t.dataset.rkaSave && admDraft) { const d = admDraft; t.disabled = true;
                Promise.resolve(save(d)).then(r => { admDraft = null; setPub(r || d); }).catch(() => { t.disabled = false; }); } });
    }

    // ⬅️ v2.246.0: 뒤로 가기 (index.html closeTopLayer) — 순위 보드 → 선수 카드 → 선수 기록 화면 순서로 하나씩
    const rkEl = () => [document.getElementById('rkBoard'), document.getElementById('psRank')];
    function layers() { const [b, r] = rkEl(); return (b ? 1 : 0) + (r ? 1 + (rk.open ? 1 : 0) : 0); }
    function closeTop() {
        const [b, r] = rkEl();
        if (b) { b.remove(); return true; }
        if (!r) return false;
        if (rk.open) { rk.open = null; drawRank(); return true; }
        r.remove(); document.body.classList.remove('ps-open'); return true;
    }
    window.PS = { load, layers, closeTop, canonRecs, calc, mountCard, openRank, isStaff, pitRest, pitchers, _cardHtml: cardHtml, band, setPub, admin, openBoard, years: () => yearsOf(bd.recs || rk.all), _k: { COLS, PCOLS, LEAD, GRPS, catRank, pub, bv, ranked, fmt, role, pitRows } };   // _k = 3D 화면(stat3d/)이 같이 쓰는 계산식 · 부문 목록
})();
