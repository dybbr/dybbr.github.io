// ==========================================================
// 🧊 3D 기록실 — 계산 (stat3d/data.js) · 화면 없이 숫자만 (node 로도 시험)
//   · 재료: player-stats.js 가 받은 「gameStats」 저장본(recs) — 서버에 더 묻지 않음
//   · 기록에 있는 것만 씀: 방향 11곳 · 결과 · 월(외야수 키 넘김) · 선(라인 선상) · 타점 · 득점 · 도루 · 투수(아웃 · 안타 · 4사구 · 삼진 · 실점)
//   · 재지 않는 것(타구 거리 · 높이 · 속도 · 구속)은 결과별로 정해 둔 모양으로만 그림 → 화면에 꼭 그렇게 적음
// ==========================================================
(function (root) {
    'use strict';
    const HIT = { H1: 1, IH: 1, BH: 1, H2: 2, H3: 3, HR: 4, IHR: 4 }, NOAB = { BB: 1, HP: 1, SF: 1, SH: 1 };
    const NAME = { H1: '안타', IH: '내야안타', BH: '번트 안타', H2: '2루타', H3: '3루타', HR: '홈런', IHR: '그라운드 홈런', BB: '볼넷', HP: '몸에 맞는 공', K: '삼진', KN: '낫아웃 삼진', KR: '낫아웃 출루', GO: '땅볼 아웃', FO: '뜬공 아웃', LO: '직선타 아웃', FF: '파울뜬공 아웃', BO: '번트 아웃', DP: '병살타', E: '상대 실책 출루', SF: '희생플라이', SH: '희생번트', FC: '야수선택' };
    const DIRNAME = { 투: '투수', 포: '포수', 1: '1루', 2: '2루', 3: '3루', 유: '유격수', 좌: '좌익수', 좌중: '좌중간', 중: '중견수', 우중: '우중간', 우: '우익수' };
    // 결과 묶음 → 색 (h1 단타 · h2 · h3 · hr · bb 4사구 · e 실책 · 야선 출루 · s 희생 · k 삼진 · o 아웃)
    const CAT = { H1: 'h1', IH: 'h1', BH: 'h1', H2: 'h2', H3: 'h3', HR: 'hr', IHR: 'hr', BB: 'bb', HP: 'bb', E: 'e', FC: 'e', SF: 's', SH: 's', K: 'k', KN: 'k', KR: 'k' };
    const COL = { h1: '#3d9bff', h2: '#19c9a6', h3: '#ff7a3d', hr: '#ffd23f', bb: '#e8eef8', e: '#c3cbe0', s: '#d6cdb8', k: '#5a6276', o: '#8a94ab' };   // 안타 4색은 색약 검사를 통과한 묶음 (모양 · 글자로도 구분)
    const CATNAME = { h1: '1루타', h2: '2루타', h3: '3루타', hr: '홈런', bb: '볼넷 · 사구', e: '실책 · 야선 출루', s: '희생타', k: '삼진', o: '아웃' };
    const cat = k => CAT[k] || 'o';
    const ns = x => String(x == null ? '' : x).replace(/\s+/g, '');
    const same = (a, b) => !!a && !!b && ns(a.name) === ns(b.name) && (!(+a.no > 0 && +b.no > 0) || +a.no === +b.no);
    const f3 = x => (x >= 1 ? x.toFixed(3) : x.toFixed(3).slice(1));
    const md = d => { const s = String(d || '').slice(5, 10).split('-'); return s.length === 2 ? (+s[0]) + '/' + (+s[1]) : ''; };
    const sorted = recs => (recs || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const who = (g, s, i) => { const sl = g.ln && g.ln[s - 1]; return sl && sl.ps ? sl.ps[i] || null : null; };
    const years = recs => Array.from(new Set((recs || []).map(g => String(g.date || '').slice(0, 4)).filter(y => /^\d{4}$/.test(y)))).sort();
    const inYear = (recs, y) => !y || y === 'all' ? recs : (recs || []).filter(g => String(g.date || '').slice(0, 4) === y);

    function dirText(e) { return e.d ? (DIRNAME[e.d] || e.d) + (e.w ? ' 키 넘김' : e.n ? ' 선상' : '') : ''; }
    function resText(e) { const d = dirText(e), n = NAME[e.k] || e.k || ''; return d ? d + ' ' + n : n; }

    // 방향이 적힌 타구 전부 — who(q) 로 거름
    function balls(recs, o) {
        o = o || {}; const out = [];
        sorted(recs).forEach(g => {
            if (o.game && g.id !== o.game && g.ev !== o.game) return;
            (g.log || []).forEach((e, i) => {
                if (e.y !== 'pa' || !e.d || !DIRNAME[e.d]) return;
                const q = who(g, e.s, e.p); if (!q || (o.p && !same(q, o.p))) return;
                out.push({ g: g.id, i, date: String(g.date || '').slice(0, 10), opp: g.opp || '', inn: e.i, k: e.k, d: e.d, w: !!e.w, n: !!e.n, r: e.r || 0, no: q.no, name: q.name, cat: cat(e.k), hit: !!HIT[e.k], text: resText(e) });
            });
        });
        // 같은 자리 · 같은 결과가 겹치지 않게 순번
        const seen = {}; out.forEach(b => { const k = b.d + '|' + (b.w ? 'w' : b.n ? 'n' : '') + '|' + b.cat; b.dup = seen[k] = (seen[k] || 0) + 1; });
        return out;
    }
    // 방향별 수
    function byDir(list) { const m = {}; list.forEach(b => { m[b.d] = (m[b.d] || 0) + 1; }); return m; }
    function byCat(list) { const m = {}; list.forEach(b => { m[b.cat] = (m[b.cat] || 0) + 1; }); return m; }

    function blank() { return { g: 0, pa: 0, ab: 0, h: 0, h2: 0, h3: 0, hr: 0, tb: 0, rbi: 0, r: 0, sb: 0, cs: 0, bb: 0, hp: 0, sf: 0, sh: 0, k: 0 }; }
    function add(a, b) { for (const k in b) if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; return a; }
    function rates(s) {
        const den = s.ab + s.bb + s.hp + s.sf;
        s.avg = s.ab ? s.h / s.ab : 0; s.obp = den ? (s.h + s.bb + s.hp) / den : 0; s.slg = s.ab ? s.tb / s.ab : 0; s.ops = s.obp + s.slg; s.kp = s.pa ? s.k / s.pa : 0;
        return s;
    }
    function paInto(T, e) {
        const k = e.k; T.pa++; T.rbi += e.r || 0; if (!NOAB[k]) T.ab++;
        if (HIT[k]) { T.h++; T.tb += HIT[k]; if (k === 'H2') T.h2++; if (k === 'H3') T.h3++; if (HIT[k] === 4) T.hr++; }
        if (k === 'BB') T.bb++; if (k === 'HP') T.hp++; if (k === 'SF') T.sf++; if (k === 'SH') T.sh++; if (cat(k) === 'k') T.k++;
    }
    // 한 선수의 경기들: 타석 하나 = 블록 하나 + 그 경기까지 쌓인 타율
    function season(recs, p) {
        const cum = blank(), out = [];
        sorted(recs).forEach(g => {
            const G = blank(), pas = [];
            const on = (g.ln || []).some(sl => (sl.ps || []).some(q => same(q, p)));
            (g.log || []).forEach(e => {
                if (e.y === 'pa') { if (same(who(g, e.s, e.p), p)) { paInto(G, e); pas.push({ cat: cat(e.k), t: resText(e), r: e.r || 0, inn: e.i }); } }
                else if (e.y === 'run' && e.sc) { if (same(who(g, e.sc.s, e.sc.p), p)) G.r++; }
                else if ((e.y === 'sb' || e.y === 'cs') && same(who(g, e.s, e.p), p)) G[e.y]++;
            });
            if (!on && !pas.length) return;
            G.g = 1; add(cum, G); const c = rates(Object.assign({}, cum));
            out.push({ id: g.id, date: String(g.date || '').slice(0, 10), opp: g.opp || '', s: G, pas, avg: c.avg, cab: c.ab });
        });
        return { games: out, tot: rates(cum) };
    }
    function team(recs) {
        const T = blank(); let n = 0;
        (recs || []).forEach(g => { n++; (g.log || []).forEach(e => { if (e.y === 'pa') paInto(T, e); else if (e.y === 'run') T.r++; else if (e.y === 'sb' || e.y === 'cs') T[e.y]++; }); });
        T.g = n; return rates(T);
    }
    // 능력 보석: 6가지 · 팀 평균 = 1.0 (모두 높을수록 좋음). 값이 없으면 v = null
    function gem(recs, p) {
        const S = season(recs, p).tot, T = team(recs);
        const ax = (k, n, a, b, me, tm, tip) => ({ k, n, r: b > 0 ? Math.max(0, Math.min(2, a / b)) : (a > 0 ? 2 : 1), me, tm, tip });
        const per = (x, s) => s.pa ? x / s.pa : 0, pc = x => Math.round(x * 100) + '%';
        return { s: S, t: T, axes: S.pa ? [
            ax('avg', '정확', S.avg, T.avg, f3(S.avg), f3(T.avg), '타율'),
            ax('slg', '힘', S.slg, T.slg, f3(S.slg), f3(T.slg), '장타율'),
            ax('rbi', '해결사', per(S.rbi, S), per(T.rbi, T), pc(per(S.rbi, S)), pc(per(T.rbi, T)), '타석당 타점'),
            ax('kp', '끈기', 1 - S.kp, 1 - T.kp, pc(1 - S.kp), pc(1 - T.kp), '삼진 안 당한 비율'),
            ax('sb', '발', per(S.sb, S), per(T.sb, T), pc(per(S.sb, S)), pc(per(T.sb, T)), '타석당 도루'),
            ax('obp', '출루', S.obp, T.obp, f3(S.obp), f3(T.obp), '출루율'),
        ] : [] };
    }
    // 투수: 경기마다 아웃(삼진 · 그 밖) / 내보낸 타자(안타 · 4사구). 안 적힌 칸(null)은 「안 적음」
    function pitching(recs, p) {
        const out = [];
        sorted(recs).forEach(g => {
            const L = (g.pit || []).filter(q => same(q, p)); if (!L.length) return;
            const x = { id: g.id, date: String(g.date || '').slice(0, 10), opp: g.opp || '', outs: 0, k: 0, h: 0, bb: 0, r: 0, er: 0, pc: 0, part: false };
            L.forEach(q => { x.outs += q.outs || 0; x.r += q.r || 0; x.er += Math.max(0, (q.r || 0) - (q.ue || 0)); x.pc += q.pc > 0 ? +q.pc : 0; ['k', 'h', 'bb'].forEach(k => { if (q[k] == null) x.part = true; else x[k] += q[k]; }); });
            out.push(x);
        });
        return out;
    }
    const ip = o => Math.floor(o / 3) + (o % 3 ? '.' + (o % 3) : '');
    // 한 경기 우리 공격 순서대로 (방향 없는 타석 · 득점 포함)
    function plays(recs, id) {
        const g = (recs || []).find(x => x.id === id || x.ev === id); if (!g) return null;
        const L = [], order = {}; let run = 0;
        (g.log || []).forEach((e, i) => {
            if (e.y === 'pa') {
                const q = who(g, e.s, e.p) || {}; const k = e.i + '|' + e.s; order[k] = (order[k] || 0) + 1;
                L.push({ g: g.id, i, inn: e.i, slot: e.s, no: q.no, name: q.name || '', k: e.k, d: DIRNAME[e.d] ? e.d : '', w: !!e.w, n: !!e.n, r: e.r || 0, cat: cat(e.k), hit: !!HIT[e.k], text: resText(e), runs: 0, rn: [], us: 0, dup: 1 });
            } else if (e.y === 'run') { run++; if (L.length) { const x = L[L.length - 1], q = e.sc && who(g, e.sc.s, e.sc.p); x.runs++; if (q) x.rn.push(q); } }
        });
        let sum = 0; L.forEach(b => { sum += b.runs; b.us = sum; });
        const seen = {}; L.forEach(b => { if (!b.d) return; const k = b.d + '|' + (b.w ? 'w' : b.n ? 'n' : '') + '|' + b.cat; b.dup = seen[k] = (seen[k] || 0) + 1; });
        return { id: g.id, date: String(g.date || '').slice(0, 10), opp: g.opp || '', title: g.title || '', us: g.us, them: g.them, L, run };
    }

    root.S3DATA = { HIT, NAME, DIRNAME, COL, CATNAME, cat, same, f3, md, ip, sorted, years, inYear, balls, byDir, byCat, season, team, gem, pitching, plays, resText, rates };
})(typeof window !== 'undefined' ? window : globalThis);
