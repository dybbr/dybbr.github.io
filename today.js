// ==========================================================
// 🏠 오늘 탭 (v2.226.0 · 하코 12-15 선택: 아이디어 1번 「오늘 탭 — 할 일 한 화면」)
//   · 로그인하면 이 탭부터 — 다음 일정(D-day · 집합 · 장소 · 복장 · 날씨) + 「우리 집이 할 일」 + 부캉이 한마디
//   · 할 일: 참석 응답 안 한 일정 · 카풀 배정 · 청소 당번 · 급식당번 신청 · 안 읽은 공지 · 오늘 생일
//            (운영진: 다음 일정 참석 응답 현황 · 차량 배정 확정 전 · 청소 당번)
//   · 다른 기능(출석부 · 집 숙제 · 투표 · 회비)은 TD.addSource(fn) 로 할 일 줄을 보탬
//   · 서버 호출: 참석 응답은 일정 상세와 같은 「attend」 한 번(앞으로 14일 · 최대 7일정 · 2분 저장) — 나머지는 이미 받은 데이터
//   · 날씨: Open-Meteo 일별 예보(무료 · 키 없음) — 구장 위치가 있으면 그 자리, 없으면 대연동 · 1시간 저장 · 7일 안 일정만
//   · index.html 의 schedEvents · visibleEvents · typeMeta · eventHeadline · fmtMD · ddayLabel · dayDiff · findVenue · openEventDetail
//     dutyMineNext · dutyUp · MEAL_CFG_EARLY · noticeList · players · getActiveUser · currentRole · apiGetUrl · escapeHtml 사용
// ==========================================================
(function () {
    'use strict';
    const ADMIN = ['dev', 'super', 'sub', 'general'];
    const DOW = ['일', '월', '화', '수', '목', '금', '토'];
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const today = () => ymd(new Date());
    const plusDays = n => ymd(new Date(Date.now() + n * 864e5));
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const isAdmin = () => ADMIN.indexOf(role()) !== -1;
    const evs = () => { try { return (typeof schedEvents !== 'undefined' && Array.isArray(schedEvents)) ? schedEvents : []; } catch (e) { return []; } };
    const kidsOf = () => { try { const u = getActiveUser(); return (u && Array.isArray(u.children)) ? u.children.filter(c => c && (c.name || c.no)) : []; } catch (e) { return []; } };
    const pl = () => { try { return Array.isArray(players) ? players : []; } catch (e) { return []; } };
    const kkey = (no, name) => (Number(no) > 0 ? 'n' + Number(no) : 'm' + name);
    const isGame = ev => { try { return isGameEvent(ev); } catch (e) { return ev && (ev.type === '대회' || ev.type === '연습시합'); } };
    const cancelled = ev => !!(ev && (ev.cancel === 'Y' || ev.cancel === true));   // 🔔 v2.227.0 바뀐 일정 · 취소 (서버 v2.70.0 「취소」 칸)
    const over = ev => { try { return evDone(ev); } catch (e) { return false; } };   // v2.258.0: 결과가 적혔거나 끝나고 1시간이 지난 오늘 일정 (밤에도 끝난 훈련을 「다음 일정」이라 하고 참석 응답을 하라던 것)

    // ---------- 다른 기능이 보태는 할 일 줄 ----------
    const sources = [];
    function addSource(fn) { if (typeof fn === 'function' && sources.indexOf(fn) === -1) sources.push(fn); }
    // 🏠 v2.230.0: 할 일 아래에 들어가는 카드 (집 숙제 체크 등) — fn() → html 문자열 (클릭은 그 기능이 직접 받음)
    const cards = [];
    function addCard(fn) { if (typeof fn === 'function' && cards.indexOf(fn) === -1) cards.push(fn); }
    function cardsHtml() { return cards.map(f => { try { return f() || ''; } catch (e) { console.warn('오늘 탭 카드:', e); return ''; } }).join(''); }

    // ---------- 🌤 날씨 예보 (WX) ----------
    const WX_KEY = 'daeyeon_wxd', WX_TTL = 60 * 60 * 1000;
    const wxMem = {};   // key → { t, days:{ymd:{mx,mn,pp,wc,ws}} }
    let wxReq = {};
    function wxSpot(place) {   // 구장 위치(소수 1자리로 묶음) — 부산 안은 거의 같은 예보라 요청이 늘지 않게
        let lat = 35.135, lng = 129.09;
        try { const v = place ? findVenue(place) : null; if (v && isFinite(parseFloat(v.lat)) && isFinite(parseFloat(v.lng))) { lat = parseFloat(v.lat); lng = parseFloat(v.lng); } } catch (e) {}
        return { lat: Math.round(lat * 10) / 10, lng: Math.round(lng * 10) / 10 };
    }
    function wxLoadStore() { try { const o = JSON.parse(localStorage.getItem(WX_KEY) || '{}'); Object.keys(o).forEach(k => { if (!wxMem[k] && o[k] && Date.now() - o[k].t < WX_TTL) wxMem[k] = o[k]; }); } catch (e) {} }
    function wxSaveStore() { try { const o = {}; Object.keys(wxMem).forEach(k => { if (Date.now() - wxMem[k].t < WX_TTL) o[k] = wxMem[k]; }); localStorage.setItem(WX_KEY, JSON.stringify(o)); } catch (e) {} }
    function wxFetch(sp) {
        const k = sp.lat + ',' + sp.lng;
        if (wxMem[k] && Date.now() - wxMem[k].t < WX_TTL) return Promise.resolve(wxMem[k]);
        if (wxReq[k]) return wxReq[k];
        const ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        if (ctl) setTimeout(() => ctl.abort(), 7000);
        const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + sp.lat + '&longitude=' + sp.lng
            + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=Asia%2FSeoul&forecast_days=10';
        wxReq[k] = fetch(url, ctl ? { signal: ctl.signal } : {}).then(r => r.json()).then(j => {
            const d = (j && j.daily) || {}, days = {};
            (d.time || []).forEach((t, i) => { days[t] = { mx: num(d.temperature_2m_max, i), mn: num(d.temperature_2m_min, i), pp: num(d.precipitation_probability_max, i), wc: num(d.weather_code, i), ws: num(d.wind_speed_10m_max, i) }; });
            wxMem[k] = { t: Date.now(), days };
            wxSaveStore();
            return wxMem[k];
        }).catch(() => null).finally(() => { delete wxReq[k]; });
        return wxReq[k];
    }
    function num(a, i) { const v = a && a[i]; return (v == null || !isFinite(Number(v))) ? null : Number(v); }
    function wxLabel(c) {
        if (c == null) return ['🌡', ''];
        if (c === 0) return ['☀️', '맑음'];
        if (c <= 2) return ['🌤', '구름 조금'];
        if (c === 3) return ['☁️', '흐림'];
        if (c === 45 || c === 48) return ['🌫', '안개'];
        if (c >= 51 && c <= 57) return ['🌦', '이슬비'];
        if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ['🌧', '비'];
        if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['🌨', '눈'];
        if (c >= 95) return ['⛈', '천둥 · 비'];
        return ['🌡', ''];
    }
    // 그 날 · 그 장소 예보 (7일 안만) — 이미 받은 것만 바로 돌려주고, 없으면 받으러 가고 null (받으면 onWx 로 다시 그림)
    const wxWait = [];
    function wxFor(date, place) {
        const n = dayDiffSafe(date);
        if (n < 0 || n > 7) return null;
        wxLoadStore();
        const sp = wxSpot(place), k = sp.lat + ',' + sp.lng, m = wxMem[k];
        if (m && Date.now() - m.t < WX_TTL) return m.days[date] || null;
        wxFetch(sp).then(r => { if (r) wxWait.forEach(f => { try { f(); } catch (e) {} }); });
        return null;
    }
    function onWx(f) { if (wxWait.indexOf(f) === -1) wxWait.push(f); }
    function wxChips(w) {   // [아이콘 기온, 비, 바람]
        if (!w) return [];
        const L = wxLabel(w.wc), out = [];
        out.push(`${L[0]} ${w.mn != null ? Math.round(w.mn) + '°' : ''}${w.mn != null && w.mx != null ? ' / ' : ''}${w.mx != null ? Math.round(w.mx) + '°' : ''}`);
        if (w.pp != null) out.push(`☔ ${Math.round(w.pp)}%`);
        if (w.ws != null) { const ms = w.ws / 3.6; out.push(`💨 ${ms >= 9 ? '강함' : ms >= 5 ? '조금 셈' : '약함'}`); }
        return out;
    }
    function wxTip(w) {
        if (!w) return '';
        if (w.pp != null && w.pp >= 60) return '비 소식이 있어요 ☔ 취소 · 변경 공지를 꼭 확인해 주세요';
        if (w.mn != null && w.mn <= 0) return '많이 추워요! 겉옷 · 장갑 · 핫팩 꼭 챙겨 주세요 🧤';
        if (w.mn != null && w.mn <= 5) return '아침은 쌀쌀해요. 겉옷 챙겨 주세요 🧥';
        if (w.mx != null && w.mx >= 30) return '더운 날이에요! 물 넉넉히 · 모자 꼭 챙겨 주세요 💧';
        if (w.ws != null && w.ws / 3.6 >= 9) return '바람이 세요. 뜬공 조심하고 모자 꽉! 🧢';
        return '';
    }
    function dayDiffSafe(ds) { try { return dayDiff(ds); } catch (e) { return 99; } }

    // ---------- 참석 응답 (attend · 2분 저장) ----------
    let att = { at: 0, ids: '', ev: null, admin: false, err: '' }, attReq = null;
    function attTargets(ev) {   // attend.js 와 같은 대상 (학년)
        const g = String(ev.grades || '전체');
        const list = pl().filter(p => p && p.name && p.visible !== false && !/감독|코치|지도자/.test(String(p.grade || '')));   // 감독 · 코치는 응답 대상이 아님
        if (g.indexOf('전체') !== -1 || !g.trim()) return list;
        const gs = g.split(',').map(s => s.trim()).filter(Boolean);
        return list.filter(p => gs.indexOf(String(p.grade).trim()) !== -1);
    }
    function myKidsIn(ev) {
        const tg = attTargets(ev);
        return kidsOf().filter(c => !tg.length || tg.some(p => (Number(c.no) > 0 && Number(p.no) > 0) ? Number(p.no) === Number(c.no) : p.name === c.name));
    }
    function attEvents() {   // 앞으로 14일 · 휴식/취소 빼고 · 우리 아이 대상(운영진은 전부) · 최대 7개
        const t = today(), lim = plusDays(14);
        return evs().filter(e => e && e.date >= t && e.date <= lim && e.type !== '휴식' && !cancelled(e) && !over(e) && (isAdmin() || myKidsIn(e).length)).sort(sortEv).slice(0, 7);
    }
    function sortEv(a, b) { return a.date !== b.date ? (a.date < b.date ? -1 : 1) : String(a.start || '99') < String(b.start || '99') ? -1 : 1; }
    function attLoad(force) {
        const list = attEvents(), ids = list.map(e => e.id).join(',');
        if (!ids) { att = { at: Date.now(), ids: '', ev: {}, admin: isAdmin(), err: '' }; return Promise.resolve(); }
        if (!force && att.ids === ids && Date.now() - att.at < 2 * 60 * 1000) return Promise.resolve();
        if (attReq) return attReq;
        attReq = fetch(apiGetUrl('action=attend&ids=' + encodeURIComponent(ids)), { cache: 'no-store' }).then(r => r.json()).then(j => {
            if (j && j.result === 'success' && j.ev) att = { at: Date.now(), ids, ev: j.ev, admin: !!j.admin, err: '' };
            else att = { at: Date.now(), ids, ev: null, admin: false, err: (j && j.message) || '' };
        }).catch(() => { att = { at: Date.now() - 90 * 1000, ids, ev: null, admin: false, err: 'net' }; }).finally(() => { attReq = null; render(); });
        return attReq;
    }
    function attRows(id) { return (att.ev && att.ev[id] && att.ev[id].rows) || []; }

    // ---------- 할 일 모으기 ----------
    function todoItems() {
        const T = [], kids = kidsOf(), adm = isAdmin();
        const add = o => T.push(o);
        // 🙋 참석 응답 (학부모: 우리 아이가 아직 안 누른 일정)
        if (att.ev) {
            const list = attEvents();
            if (kids.length) {
                const need = list.filter(e => { const rows = attRows(e.id); return myKidsIn(e).some(c => !rows.some(r => kkey(r.no, r.name) === kkey(c.no, c.name) && r.st)); });
                if (need.length) add({ k: 'att', p: 10, ico: '🙋', bg: '#ffe9eb', t: '참석 응답을 아직 안 했어요', s: need.slice(0, 2).map(e => fmtMD(e.date) + ' ' + short(e)).join(' · ') + (need.length > 2 ? ` 외 ${need.length - 2}건` : ''), act: '응답', fn: () => openEv(need[0].id) });
                // 🚗 카풀 확정된 우리 아이 차
                list.forEach(e => {
                    let plan = null; try { plan = JSON.parse((att.ev[e.id] || {}).plan || 'null'); } catch (er) {}
                    if (!plan || !plan.done) return;
                    const mine = [];
                    ['go', 'back'].forEach(dir => (plan[dir] || []).forEach(c => { if ((c.kids || []).some(kd => kids.some(x => kkey(x.no, x.name) === kkey(kd.no, kd.name)))) mine.push((dir === 'go' ? '갈 때 ' : '올 때 ') + c.dn + '네 차'); }));
                    if (mine.length) add({ k: 'car' + e.id, p: 30, ico: '🚗', bg: '#e8f1ff', t: `카풀 배정됐어요 · ${fmtMD(e.date)}`, s: mine.join(' · '), act: '보기', fn: () => openEv(e.id) });
                });
            }
            if (adm) {
                const nx = list.find(e => dayDiffSafe(e.date) <= 7);
                if (nx) {
                    const rows = attRows(nx.id), tg = attTargets(nx), ans = rows.filter(r => r.st).length;
                    const q = Math.max(0, tg.length - ans);
                    add({ k: 'attAdm', p: 12, ico: '👥', bg: '#eef2f8', t: `참석 응답 ${ans} / ${tg.length}명${q ? ` · 미응답 ${q}` : ' · 모두 응답'}`, s: fmtMD(nx.date) + ' ' + short(nx), act: q ? '확인' : '보기', fn: () => openEv(nx.id), done: !q });
                    let plan = null; try { plan = JSON.parse((att.ev[nx.id] || {}).plan || 'null'); } catch (er) {}
                    if (isGame(nx) && !(plan && plan.done) && rows.some(r => r.mv === 'car' || r.mv === 'ride')) add({ k: 'carAdm', p: 14, ico: '🚗', bg: '#e8f1ff', t: '차량 배정을 아직 확정 안 했어요', s: fmtMD(nx.date) + ' ' + short(nx), act: '배정', fn: () => openEv(nx.id) });
                }
            }
        }
        // 🧹 청소 당번
        try {
            const u = kids.length ? dutyMineNext() : null;
            if (u && dayDiffSafe(u.d) <= 14) add({ k: 'duty', p: 20, ico: '🧹', bg: '#eaf7ef', t: `부실 청소 당번 · ${dutyDdU(u)}`, s: dutyFmtU(u) + ' · 우리 가족 차례예요', act: '보기', fn: () => openDutyModal() });
            else if (adm && (role() === 'general' || role() === 'super' || role() === 'dev')) {
                const n = dutyUp().find(x => !x.s);
                if (n && dayDiffSafe(n.d) <= 7) add({ k: 'dutyAdm', p: 40, ico: '🧹', bg: '#eaf7ef', t: `이번 청소 당번 · ${dutyDdU(n)}`, s: dutyWhoText(n.p), act: '보기', fn: () => openDutyModal() });
            }
        } catch (e) {}
        // 🍱 급식당번 신청 받는 중
        try {
            const c = window.MEAL_CFG_EARLY;
            if (c && c.on) {
                const tt = s => s ? new Date(String(s).replace(' ', 'T') + ':00+09:00').getTime() : NaN, now = Date.now(), op = tt(c.open), cl = tt(c.close);
                const has = x => x < Infinity;   // v2.236.3: 시작 · 마감 칸이 비면(마감 없음) NaN → 예전엔 할 일에 안 떴음
                if (!(has(op) && now < op) && !(has(cl) && now >= cl) && !(c.end && ymd(new Date()) > c.end)) add({ k: 'meal', p: 25, ico: '🍱', bg: '#fff5dc', t: '동계훈련 급식당번 신청 받는 중', s: has(cl) ? `${fmtMD(ymd(new Date(cl)))}까지` : '마감 없음 · 미리 골라 두세요', act: '신청', fn: () => { try { MEAL.open(); } catch (e) {} } });
            }
        } catch (e) {}
        // 📢 안 읽은 공지
        try {
            let seen = ''; try { seen = localStorage.getItem('daeyeon_notice_seen') || ''; } catch (e) {}
            const stamp = n => String(n.updated || n.created || '');
            const un = (typeof noticeList !== 'undefined' ? noticeList : []).filter(n => stamp(n) > seen).sort((a, b) => stamp(b) > stamp(a) ? 1 : -1);
            if (un.length) add({ k: 'notice', p: 35, ico: '📢', bg: '#fff5dc', t: `안 읽은 공지 ${un.length}건`, s: un[0].title || '', act: '읽기', fn: () => showMainTab('notice') });
        } catch (e) {}
        // 🎂 오늘 생일 (팀)
        try {
            const md = ymd(new Date()).slice(5).replace('-', '');
            const bd = pl().filter(p => { const d = String(p.birth || '').replace(/[^0-9]/g, ''); return d.length >= 8 && d.slice(4, 8) === md; });
            if (bd.length) add({ k: 'bday', p: 50, ico: '🎂', bg: '#fdeaf3', t: `오늘은 ${bd.map(p => p.name).join(', ')} 선수 생일!`, s: '축하해 주세요 🎉', info: 1 });
        } catch (e) {}
        // 다른 기능 (출석 · 숙제 · 투표 · 회비)
        sources.forEach(f => { try { (f({ kids, admin: adm, role: role() }) || []).forEach(add); } catch (e) { console.warn('오늘 탭 할 일:', e); } });
        return T.sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.p || 50) - (b.p || 50));
    }
    function short(e) { let h = {}; try { h = eventHeadline(e); } catch (er) {} return (h.title || e.type || '') + (e.opponent ? ' vs ' + e.opponent : ''); }
    function openEv(id) { try { openEventDetail(id); } catch (e) {} }

    // ---------- 그리기 ----------
    function nextEvent() {
        const t = today();
        let L = [];
        try { L = visibleEvents(); } catch (e) { L = evs().slice().sort(sortEv); }
        return L.filter(ev => ev.date >= t && ev.type !== '휴식' && !over(ev));
    }
    function dressShort(s) {
        return String(s || '').split('|').map(x => x.replace(/^[^:]*:/, '').trim()).filter(Boolean).join(' · ');
    }
    function nextHtml() {
        const L = nextEvent();
        if (!L.length) return `<div class="td-card"><div class="td-lbl">📅 다음 일정</div><div class="td-empty">다가오는 일정이 없어요.</div></div>`;
        const mi = Math.max(0, L.findIndex(x => !cancelled(x)));
        const ev = L[mi], dd = dayDiffSafe(ev.date), c = cancelled(ev);
        let m = { i: '📅', c: '#0b3d91' }; try { m = typeMeta(ev.type); } catch (e) {}
        const v = (() => { try { return ev.place ? findVenue(ev.place) : null; } catch (e) { return null; } })();
        const w = wxFor(ev.date, ev.place), chips = wxChips(w);
        const facts = [];
        facts.push(['🕘 시간', ev.start ? ev.start + (ev.end ? '~' + ev.end : '') : '종일']);
        if (ev.meet) facts.push(['⏰ 집합 · 출발', ev.meet]);
        if (ev.place) facts.push(['📍 장소', ev.place + (v ? ' 🗺' : ''), 'place']);
        if (ev.dress) facts.push(['👕 복장', dressShort(ev.dress)]);
        if (chips.length) facts.push(['🌤 날씨', chips.join(' · ')]);
        else if (dd >= 0 && dd <= 7) facts.push(['🌤 날씨', '예보 받는 중…']);
        const chg = (window.TDX && TDX.bandHtml) ? TDX.bandHtml(ev) : '';
        const rows = L.filter((x, i) => i !== mi).slice(0, 3).map(x => `<button type="button" class="td-row" data-ev="${esc(x.id)}"><em>${esc(fmtMD(x.date))}${x.start ? ' ' + esc(x.start) : ''}</em><span>${esc((() => { try { return typeMeta(x.type).i; } catch (e) { return ''; } })())} ${esc(short(x))}${badges(x)}</span><i>${esc(ddayLabelSafe(x.date))}</i></button>`).join('');
        return `<div class="td-card td-next${c ? ' td-cancel' : ''}" style="--ev:${esc(m.c || '#0b3d91')}">
            <div class="td-lbl">📅 다음 일정</div>
            <div class="td-dd"><div class="td-d${dd === 0 ? ' now' : ''}">${dd === 0 ? '<span>오늘</span>' : `<small>D-</small><span>${dd}</span>`}</div>
              <div class="td-dt"><h3>${esc(m.i || '')} ${esc(short(ev))}${c ? ' <b class="td-cx">취소</b>' : ''}</h3><p>${esc(fmtKDateSafe(ev.date))} · ${esc(targetTextSafe(ev))}</p></div></div>
            ${chg}
            <div class="td-facts">${facts.map(f => `<div${f[2] ? ` data-act="${f[2]}" role="button" tabindex="0"` : ''}><small>${esc(f[0])}</small><b>${esc(f[1])}</b></div>`).join('')}</div>
            <div class="td-btns">${v ? '<button type="button" class="pri" data-act="map">🗺 길찾기</button>' : ''}<button type="button" data-act="more"${v ? '' : ' class="pri"'}>📋 자세히 · 참석 응답</button></div>
            ${rows ? `<div class="td-rows">${rows}</div>` : ''}
            <button type="button" class="td-all" data-act="sched">📅 일정 전체 보기 ›</button>
        </div>`;
    }
    function ddayLabelSafe(ds) { try { return ddayLabel(ds); } catch (e) { return ''; } }
    function fmtKDateSafe(ds) { try { return fmtKDate(ds); } catch (e) { return ds; } }
    function targetTextSafe(ev) { try { return targetText(ev); } catch (e) { return ''; } }
    function todoHtml() {
        const kids = kidsOf(), adm = isAdmin();
        if (!kids.length && !adm) return '';
        const T = todoItems(), loading = !att.ev && !att.err && attEvents().length;
        const head = kids.length ? '✅ 우리 집이 할 일' : '✅ 운영진 할 일';
        const n = T.filter(x => !x.info && !x.done).length;
        let body = T.map((x, i) => `<button type="button" class="td-todo${x.info ? ' info' : ''}${x.done ? ' done' : ''}" data-i="${i}"${x.info ? ' tabindex="-1"' : ''}><span class="ic" style="background:${esc(x.bg || '#eef2f8')}">${esc(x.ico)}</span><span class="tx">${esc(x.t)}${x.s ? `<small>${esc(x.s)}</small>` : ''}</span>${x.act ? `<span class="act">${esc(x.act)} ›</span>` : ''}</button>`).join('');
        if (loading) body += `<div class="td-load">🙋 참석 응답 확인 중…</div>`;
        if (!T.length && !loading) body = `<div class="td-done"><span class="bk-img bk-v-cheer" aria-hidden="true"></span><div><b>할 일을 다 했어요! 👏</b><small>새 일정 · 공지가 오면 여기에 모여요</small></div></div>`;
        todoCache = T;
        return `<div class="td-card"><div class="td-lbl">${head}${n ? ` <span class="td-n">${n}</span>` : ''}</div>${body}</div>`;
    }
    let todoCache = [];
    function sayHtml() {
        const L = nextEvent(), ev = L.find(x => !cancelled(x));
        let tip = '';
        if (ev) {
            const w = wxFor(ev.date, ev.place), dd = dayDiffSafe(ev.date);
            const t = wxTip(w);
            if (t && dd <= 3) tip = (dd === 0 ? '오늘은 ' : dd === 1 ? '내일은 ' : fmtMD(ev.date) + '은 ') + t;
        }
        if (!tip) {
            const kids = kidsOf();
            const k = kids[0] && kids[0].name ? kids[0].name : '';
            const pool = k ? [`${k} 선수, 오늘도 파이팅! ⚾`, `${k} 선수, 물 많이 마시고 스트레칭 잊지 마! 💧`, `${k} 선수, 오늘 연습한 만큼 실력이 늘어요! 💪`] : ['오늘도 대연초 야구부 파이팅! ⚾', '운영진 여러분, 늘 고맙습니다 🙏', '오늘도 안전하게 즐겁게! ⚾'];
            tip = pool[new Date().getDate() % pool.length];
        }
        return `<div class="td-say"><span class="bk-img bk-v-cheer" aria-hidden="true"></span><div class="bb">${esc(tip)}</div></div>`;
    }
    let lastHtml = '';
    function render() {
        const el = document.getElementById('todaySection'); if (!el) return;
        let tab = ''; try { tab = currentMainTab; } catch (e) {}
        if (tab !== 'today') return;
        let ok = false; try { ok = canViewSchedule(); } catch (e) {}
        if (!ok) { el.innerHTML = ''; lastHtml = ''; return; }
        let loaded = true; try { loaded = schedLoaded; } catch (e) {}
        const h = (loaded ? nextHtml() : `<div class="td-card"><div class="bk-state loading"><span class="bk-img" aria-hidden="true"></span><div class="bk-msg">일정을 불러오는 중...</div></div></div>`) + todoHtml() + cardsHtml() + sayHtml();
        if (h !== lastHtml) { el.innerHTML = h; lastHtml = h; }
        if (loaded) attLoad(false);
    }
    onWx(render);   // 받으러 간 예보가 오면 다시 그림 (같은 내용이면 그리지 않음)
    function onClick(e) {
        const el = document.getElementById('todaySection'); if (!el || !el.contains(e.target)) return;
        const r = e.target.closest('[data-ev]'); if (r) { openEv(r.dataset.ev); return; }
        const t = e.target.closest('.td-todo'); if (t) { const x = todoCache[Number(t.dataset.i)]; if (x && x.fn) x.fn(); return; }
        const b = e.target.closest('[data-act]'); if (!b) return;
        const ev = nextEvent().find(x => !cancelled(x));
        const a = b.dataset.act;
        if (a === 'sched') { showMainTab('schedule'); return; }
        if (!ev) return;
        openEv(ev.id);
        if (a === 'map' || a === 'place') setTimeout(() => { try { plToggleRoute(); } catch (err) {} }, 350);
    }
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.closest && e.target.closest('#todaySection [data-act]')) onClick(e); });

    // ==========================================================
    // 🔔 v2.227.0 [D48-02] 바뀐 일정 표시 (서버 v2.70.0 「변경」 · 「취소」 · 「등록일시」 칸)
    //   · 날짜 · 시간 · 장소 · 집합이 바뀌거나 취소되면 7일 동안 주황(취소는 빨강) 띠 · 달력 칩에 표시
    //   · 오늘 탭 「할 일」: 아직 상세를 안 열어 본 바뀐 일정 · 새 일정 (이 기기 기준 · 일정을 고치는 운영진에게는 안 띄움)
    // ==========================================================
    const CHG_DAYS = 7, NEW_DAYS = 3, SEEN_KEY = 'daeyeon_chg_seen';
    const FLD = { date: '📅 날짜', start: '🕘 시작', end: '🕘 끝', place: '📍 장소', meet: '⏰ 집합' };
    const kstMs = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5]) : 0; };
    function chgOf(ev) {
        if (!ev || !ev.chg) return null;
        let o = null; try { o = JSON.parse(ev.chg); } catch (e) { return null; }
        if (!o || !o.at || Date.now() - kstMs(o.at) > CHG_DAYS * 864e5) return null;
        const f = o.f || {}; if (!Object.keys(f).length && !o.x) return null;
        return o;
    }
    function isNew(ev) { return !!(ev && ev.created && Date.now() - kstMs(ev.created) < NEW_DAYS * 864e5 && ev.date >= today()); }
    function vtxt(k, v) { if (!v) return '없음'; if (k === 'date') { try { return fmtMD(v); } catch (e) { return v; } } return v; }
    function chgParts(o) { return Object.keys(o.f || {}).filter(k => FLD[k]).map(k => `${FLD[k]} <s>${esc(vtxt(k, o.f[k][0]))}</s> → <b>${esc(vtxt(k, o.f[k][1]))}</b>`); }
    function bandHtml(ev) {
        if (!ev || ev.date < today()) return '';
        const o = chgOf(ev), who = o ? ` <small>· ${esc(String(o.at).slice(5).replace('-', '/'))}${o.by ? ' ' + esc(o.by) : ''}</small>` : '';
        if (cancelled(ev)) return `<div class="td-chg cx">☔ 취소됐어요${ev.cancelWhy ? ' · ' + esc(ev.cancelWhy) : ''}${who}</div>`;
        if (!o) return '';
        const parts = chgParts(o);
        if (o.x === -1) parts.unshift('✅ 취소됐던 일정이 다시 열렸어요');
        return parts.length ? `<div class="td-chg">${parts.join('<br>')}${who}</div>` : '';
    }
    function chgText(ev) {   // v2.258.0: 비서가 읽어 줄 글 「시작 10:00 → 13:00」 (지난 일정 · 바뀐 것이 없으면 빈 글)
        const o = ev && ev.date >= today() ? chgOf(ev) : null; if (!o) return '';
        const L = Object.keys(o.f || {}).filter(k => FLD[k]).map(k => `${FLD[k].replace(/^\S+\s/, '')} ${vtxt(k, o.f[k][0])} → ${vtxt(k, o.f[k][1])}`);
        return (o.x === -1 && !cancelled(ev) ? ['취소됐다가 다시 열렸어요'] : []).concat(L).join(' · ');
    }
    function badges(ev) {
        if (!ev) return '';
        if (cancelled(ev)) return ' <span class="chg-b cx">취소</span>';
        if (ev.date >= today() && chgOf(ev)) return ' <span class="chg-b">바뀜</span>';
        if (isNew(ev)) return ' <span class="chg-b nw">NEW</span>';
        return '';
    }
    function chipCls(ev) { return cancelled(ev) ? ' cx' : (ev && ev.date >= today() && chgOf(ev)) ? ' chg' : ''; }
    function seenMap() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch (e) { return {}; } }
    function stampOf(ev) { const o = chgOf(ev); return (o && o.at) || (isNew(ev) ? 'N' + ev.created : ''); }
    function markSeen(ev) {
        const st = stampOf(ev); if (!st) return;
        const m = seenMap(); if (m[ev.id] === st) return;
        m[ev.id] = st;
        const keep = {}; evs().forEach(e => { if (m[e.id]) keep[e.id] = m[e.id]; });   // 지워진 일정은 정리
        try { localStorage.setItem(SEEN_KEY, JSON.stringify(keep)); } catch (e) {}
        render();
    }
    function wxLine(ev) {   // 상세 · 목록 카드용 「🌤 -1° / 7° · ☔ 20% · 💨 약함」
        if (!ev || cancelled(ev)) return '';
        const w = wxFor(ev.date, ev.place); return w ? wxChips(w).join(' · ') : '';
    }
    function unseenChanges() {
        let ed = false; try { ed = canEditSchedule(); } catch (e) {}
        if (ed) return { chg: [], nw: [] };   // 일정을 고치는 운영진은 이미 앎
        const m = seenMap(), t = today(), mine = e => { try { return eventMatchesFilter(e); } catch (er) { return true; } };
        const up = evs().filter(e => e && e.date >= t && mine(e)).sort(sortEv);
        return {
            chg: up.filter(e => chgOf(e) && m[e.id] !== stampOf(e)),
            nw: up.filter(e => !chgOf(e) && !cancelled(e) && isNew(e) && m[e.id] !== stampOf(e)),
        };
    }
    addSource(() => {
        const u = unseenChanges(), T = [];
        u.chg.slice(0, 3).forEach(e => {
            const o = chgOf(e) || {}, c = cancelled(e);
            const what = c ? '취소됐어요' : o.x === -1 ? '다시 열렸어요' : (Object.keys(o.f || {}).map(k => (FLD[k] || '').replace(/^\S+\s/, '')).filter(Boolean).join(' · ') + ' 바뀜');
            const sub = c ? (e.cancelWhy || '') : Object.keys(o.f || {}).filter(k => FLD[k]).map(k => `${vtxt(k, o.f[k][0])} → ${vtxt(k, o.f[k][1])}`).join(' · ');
            T.push({ k: 'chg' + e.id, p: 5, ico: c ? '☔' : '🔔', bg: c ? '#ffe9eb' : '#fff1dc', t: `${fmtMD(e.date)} ${short(e)} ${what}`, s: [sub, o.by].filter(Boolean).join(' · '), act: '보기', fn: () => openEv(e.id) });
        });
        if (u.nw.length) T.push({ k: 'new', p: 8, ico: '🆕', bg: '#e8f1ff', t: `새 일정 ${u.nw.length}건`, s: u.nw.slice(0, 2).map(e => fmtMD(e.date) + ' ' + short(e)).join(' · '), act: '보기', fn: () => { u.nw.forEach(markSeen); if (u.nw.length === 1) openEv(u.nw[0].id); else showMainTab('schedule'); } });
        return T;
    });
    window.TDX = { chgOf, chgText, isNew, bandHtml, badges, chipCls, markSeen, wxLine, unseenChanges };

    window.TD = { render, refresh: () => { att.at = 0; render(); }, addSource, addCard, wxFor, wxChips, wxLabel, onWx, cancelled, todoItems: () => todoItems() };
})();
