// ==========================================================
// 📋 출석부 · 출석률 (v2.229.0 · 하코 12-15 선택: 앱 개편 아이디어 4번 · 서버 v2.71.0)
//   · 일정 상세(오늘 · 지난 일정) 안 「📋 출석부」 카드
//       운영진(대표님 · 개발자 · 코치진 · 총무님): 출석 · 지각 · 결석 · 공결 숫자 + 이름 · 사유 → 「출석 부르기 / 고치기」
//       학부모: 우리 아이 출석만
//   · 출석 부르기 화면: 대상 학년 선수 모두 ✅ 출석으로 시작 → 지각 · 결석 · 공결만 누름 (참석 응답 「불참」 → 공결, 「늦게」 → 지각 미리 넣음)
//   · 관리 탭 「🙋 출석 현황」: 선수마다 출석률 · 달마다 · 선수를 누르면 일정마다 기록
//   · 📈 성장 리포트 안 「🙋 출석」 칸: 출석률 · 팀 평균 · 연속 출석 · 개근한 달
//   · 🏠 오늘 탭(운영진): 지난 7일 중 출석을 안 부른 일정
//   · 출석률 = (출석 + 지각) ÷ (출석 + 지각 + 결석) — 공결(미리 알린 결석)은 빼고 셈
//   · index.html 의 players · schedEvents · postApi · apiGetUrl · escapeHtml · bkNotify · currentRole · getActiveUser · openEventDetail 사용
// ==========================================================
(function () {
    'use strict';
    const ADMIN = ['dev', 'super', 'sub', 'general'];
    const ST = { o: { t: '출석', i: '✅' }, l: { t: '지각', i: '⏰' }, x: { t: '결석', i: '❌' }, e: { t: '공결', i: '📝' } };
    const KS = ['o', 'l', 'x', 'e'];
    const DOW = ['일', '월', '화', '수', '목', '금', '토'];
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const note = (st, t, sub) => { try { bkNotify(st, t, sub); } catch (e) {} };
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const today = () => ymd(new Date());
    const md = ds => { const a = String(ds).split('-').map(Number); if (a.length < 3) return ds; const d = new Date(a[0], a[1] - 1, a[2]); return `${a[1]}/${a[2]}(${DOW[d.getDay()]})`; };
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const isAdmin = () => ADMIN.indexOf(role()) !== -1;
    const key = (no, name) => (Number(no) > 0 ? 'n' + Number(no) : 'm' + name);
    const pl = () => { try { return Array.isArray(players) ? players : []; } catch (e) { return []; } };
    const evs = () => { try { return Array.isArray(schedEvents) ? schedEvents : []; } catch (e) { return []; } };
    const evOf = id => evs().find(x => x.id === id);
    const kids = () => { try { const u = getActiveUser(); return (u && Array.isArray(u.children)) ? u.children.filter(c => c && (c.name || c.no)) : []; } catch (e) { return []; } };
    const staffG = g => { try { return isStaff(g); } catch (e) { return /감독|코치|지도자/.test(String(g || '')); } };
    const rate = x => { const n = x.o + x.l + x.x; return n ? (x.o + x.l) / n : -1; };
    const pct = r => r < 0 ? '-' : Math.round(r * 100) + '%';
    const getJ = params => fetch(apiGetUrl(params), { cache: 'no-store' }).then(r => r.json());

    // ---------- 대상 ----------
    function applies(ev) {
        if (!ev || ev.type === '휴식' || ev.cancel === 'Y') return false;
        if (String(ev.date) > today()) return false;   // 오늘 · 지난 일정만
        try { if (typeof canViewSchedule === 'function' && !canViewSchedule()) return false; } catch (e) {}
        return true;
    }
    function targets(ev) {   // 이 일정 대상 선수 (학년) — 지도자 빼고, 학년 높은 순 · 번호 순
        const g = String(ev.grades || '전체');
        let list = pl().filter(p => p && p.name && p.visible !== false && !staffG(p.grade));
        if (!(g.indexOf('전체') !== -1 || !g.trim())) { const gs = g.split(',').map(s => s.trim()).filter(Boolean); list = list.filter(p => gs.indexOf(String(p.grade).trim()) !== -1); }
        return list.slice().sort((a, b) => (parseInt(b.grade, 10) || 0) - (parseInt(a.grade, 10) || 0) || (Number(a.no) || 999) - (Number(b.no) || 999) || String(a.name).localeCompare(String(b.name)));
    }
    function myKidsIn(ev) {
        const tg = targets(ev);
        return kids().filter(c => !tg.length || tg.some(p => (Number(c.no) > 0 && Number(p.no) > 0) ? Number(p.no) === Number(c.no) : p.name === c.name));
    }

    // ---------- 읽기 (일정 상세) ----------
    const cache = {};   // id → { at, d }
    let oldServer = false;
    async function fetchRoll(ids, force) {
        const need = ids.filter(id => force || !cache[id] || Date.now() - cache[id].at > 60000);
        if (need.length) {
            const rj = await getJ('action=roll&ids=' + encodeURIComponent(need.join(',')));
            if (!rj || rj.result !== 'success' || !rj.ev) { if (!rj || !rj.message) oldServer = true; throw new Error((rj && rj.message) || '출석부를 불러오지 못했어요'); }
            need.forEach(id => { cache[id] = { at: Date.now(), d: rj.ev[id] || { rows: [] } }; });
        }
        const o = {}; ids.forEach(id => { o[id] = cache[id].d; }); return o;
    }
    function detailHtml(ev) {
        if (!applies(ev)) return '';
        if (!isAdmin() && !myKidsIn(ev).length) return '';
        return `<div class="rl-card" id="rlBox" data-ev="${esc(ev.id)}"><div class="rl-h">📋 ${isAdmin() ? '출석부' : '우리 아이 출석'} <span>${esc(md(ev.date))}</span></div><div class="rl-load">불러오는 중…</div></div>`;
    }
    async function load(ev, force) {
        const box = document.getElementById('rlBox'); if (!box || box.dataset.ev !== ev.id) return;
        let d = null, err = '';
        try { d = (await fetchRoll([ev.id], force))[ev.id]; } catch (e) { err = netMsg(e); }
        const b2 = document.getElementById('rlBox'); if (!b2 || b2.dataset.ev !== ev.id) return;
        if (err && !isAdmin()) { b2.remove(); return; }   // 학부모: 서버 업데이트 전 · 오류면 카드 없이
        b2.innerHTML = cardInner(ev, d, err);
    }
    function nameList(rows, s) {
        return rows.filter(r => r.s === s).map(r => esc(r.name) + (r.why ? `<small>(${esc(r.why)})</small>` : '')).join(' · ');
    }
    function cardInner(ev, d, err) {
        const head = `<div class="rl-h">📋 ${isAdmin() ? '출석부' : '우리 아이 출석'} <span>${esc(md(ev.date))}</span></div>`;
        if (err) {
            if (!isAdmin()) return head + `<div class="rl-load">아직 출석 기록을 볼 수 없어요.</div>`;
            return head + `<div class="rl-load">${oldServer ? '출석부는 서버 업데이트(v2.71.0) 뒤에 열려요.' : '⚠ ' + esc(err)} <button type="button" class="rl-link" onclick="RL.reload()">다시</button></div>`;
        }
        const rows = (d && d.rows) || [];
        if (!isAdmin()) {
            const K = myKidsIn(ev);
            return head + K.map(c => {
                const r = rows.find(x => key(x.no, x.name) === key(c.no, c.name));
                return `<div class="rl-kid"><b>${esc(c.name)}</b>${r ? `<span class="rl-st s-${r.s}">${ST[r.s].i} ${ST[r.s].t}</span>${r.why ? `<small>${esc(r.why)}</small>` : ''}` : '<small>아직 출석 기록 전이에요</small>'}</div>`;
            }).join('');
        }
        if (!rows.length) return head + `<p class="rl-empty">아직 출석을 안 불렀어요. 대상 ${targets(ev).length}명</p><button type="button" class="rl-go" onclick="RL.openSheet('${esc(ev.id)}')">📋 출석 부르기</button>`;
        const c = d.cnt || {}, tg = targets(ev), miss = tg.filter(p => !rows.some(r => key(r.no, r.name) === key(p.no, p.name)));
        const lines = ['l', 'x', 'e'].map(s => { const n = nameList(rows, s); return n ? `<div class="rl-ln"><em class="s-${s}">${ST[s].i} ${ST[s].t}</em><span>${n}</span></div>` : ''; }).join('');
        return head.replace('</div>', `${d.by ? `<small class="rl-by">${esc(d.by)} · ${esc(String(d.at).slice(5).replace('-', '/'))}</small>` : ''}</div>`) +
            `<div class="rl-cnt">${KS.map(s => `<div class="s-${s}"><b>${c[s] || 0}</b>${ST[s].i} ${ST[s].t}</div>`).join('')}</div>${lines}
            ${miss.length ? `<div class="rl-ln"><em>❔ 안 부름</em><span>${miss.map(p => esc(p.name)).join(' · ')}</span></div>` : ''}
            <button type="button" class="rl-go sub" onclick="RL.openSheet('${esc(ev.id)}')">✏️ 출석 고치기</button>`;
    }

    // ---------- 출석 부르기 화면 ----------
    let SH = null;   // { ev, list:[{no,name,grade}], m:{key:{s,why}}, pre, busy }
    async function openSheet(id) {
        const ev = evOf(id); if (!ev || !isAdmin()) return;
        if (oldServer) { note('info', '출석부는 서버 업데이트 뒤에 열려캉', '서버 v2.71.0 배포가 필요해요'); return; }
        const list = targets(ev).map(p => ({ no: Number(p.no) || 0, name: p.name, grade: p.grade }));
        SH = { ev, list, m: {}, pre: 0, busy: false };
        let rows = [], attErr = false;
        try { rows = ((await fetchRoll([id]))[id] || {}).rows || []; }
        catch (e) {   // 이미 부른 출석이 있는지 모르는 채로 「모두 출석」으로 열면, 저장할 때 예전 출석을 덮어써 버림
            SH = null;
            if (oldServer) note('info', '출석부는 서버 업데이트 뒤에 열려캉', '서버 v2.71.0 배포가 필요해요');
            else note('fail', '저장된 출석을 못 불러왔캉…', netMsg(e));
            return;
        }
        rows.forEach(r => { if (!list.some(p => key(p.no, p.name) === key(r.no, r.name))) list.push({ no: r.no, name: r.name, grade: '' }); });   // 학년이 바뀐 선수도 그대로
        if (rows.length) rows.forEach(r => { SH.m[key(r.no, r.name)] = { s: r.s, why: r.why || '' }; });
        else {   // 처음 부름: 모두 출석 + 참석 응답(불참 → 공결 · 늦게 → 지각)
            let att = [];
            try { const rj = await getJ('action=attend&ids=' + encodeURIComponent(id)); att = (rj && rj.ev && rj.ev[id] && rj.ev[id].rows) || []; } catch (e) { attErr = true; }
            list.forEach(p => {
                const a = att.find(r => key(r.no, r.name) === key(p.no, p.name));
                const s = a && a.st === 'no' ? 'e' : a && a.st === 'late' ? 'l' : 'o';
                if (s !== 'o') SH.pre++;
                SH.m[key(p.no, p.name)] = { s, why: s !== 'o' && a ? (a.memo || '') : '' };
            });
        }
        SH.attErr = attErr;
        let el = document.getElementById('rlSheet');
        if (!el) {
            el = document.createElement('div'); el.id = 'rlSheet'; el.className = 'rl-sheet'; document.body.appendChild(el);
            el.addEventListener('click', e => {
                const b = e.target.closest('[data-rl-k]'); if (b) { const m = SH.m[b.dataset.rlK]; m.s = b.dataset.s; if (m.s === 'o') m.why = ''; drawSheet(b.dataset.rlK); return; }
                if (e.target.closest('[data-rl-all]')) { Object.keys(SH.m).forEach(k => { SH.m[k] = { s: 'o', why: '' }; }); drawSheet(); return; }
                if (e.target.closest('[data-rl-x]')) { closeSheet(); return; }
                if (e.target.closest('[data-rl-save]')) save();
            });
            el.addEventListener('input', e => { const t = e.target; if (t.dataset.rlWhy && SH.m[t.dataset.rlWhy]) SH.m[t.dataset.rlWhy].why = t.value.slice(0, 40); });
        }
        el.hidden = false; document.body.classList.add('rl-open');
        drawSheet();
    }
    function counts() { const c = { o: 0, l: 0, x: 0, e: 0 }; Object.values(SH.m).forEach(m => { if (c[m.s] != null) c[m.s]++; }); return c; }
    function rowHtml(p) {
        const k = key(p.no, p.name), m = SH.m[k] || { s: 'o', why: '' };
        return `<div class="rl-row s-${m.s}" data-row="${esc(k)}"><div class="rl-who"><i>${esc(p.no || '-')}</i><b>${esc(p.name)}</b></div>
            <div class="rl-seg">${KS.map(s => `<button type="button" data-rl-k="${esc(k)}" data-s="${s}" class="${m.s === s ? 'on s-' + s : ''}" aria-pressed="${m.s === s}">${ST[s].i}<span>${ST[s].t}</span></button>`).join('')}</div>
            ${m.s !== 'o' ? `<input type="text" class="rl-why" data-rl-why="${esc(k)}" maxlength="40" value="${esc(m.why)}" placeholder="사유 (예: 감기 · 학교 행사) — 안 적어도 돼요">` : ''}</div>`;
    }
    function drawSheet(onlyKey) {
        const el = document.getElementById('rlSheet'); if (!el || !SH) return;
        const c = counts(), ev = SH.ev;
        const cntHtml = `<div class="rl-sc">${KS.map(s => `<span class="s-${s}">${ST[s].i} ${ST[s].t} <b>${c[s]}</b></span>`).join('')}</div>`;
        if (onlyKey) {   // 한 줄만 다시 (입력 칸 포커스 · 스크롤 유지)
            const r = el.querySelector(`[data-row="${CSS.escape(onlyKey)}"]`), p = SH.list.find(x => key(x.no, x.name) === onlyKey);
            if (r && p) { r.outerHTML = rowHtml(p); el.querySelector('.rl-sc').outerHTML = cntHtml; const w = el.querySelector(`[data-rl-why="${CSS.escape(onlyKey)}"]`); if (w && !w.value) w.focus(); return; }
        }
        const groups = {};
        SH.list.forEach(p => { const g = /^\d$/.test(String(p.grade)) ? p.grade + '학년' : '그 밖'; (groups[g] = groups[g] || []).push(p); });
        let title = ev.type; try { const h = eventHeadline(ev); title = (h.title || ev.type) + (h.vs ? ' ' + h.vs : ''); } catch (e) {}
        el.innerHTML = `<div class="rl-top"><button type="button" data-rl-x="1" aria-label="닫기">✕</button><b>📋 출석 부르기</b><small>${esc(md(ev.date))} ${esc(title)}</small></div>
            <div class="rl-bar">${cntHtml}<button type="button" class="rl-all" data-rl-all="1">모두 출석</button></div>
            <div class="rl-list">${SH.attErr ? `<p class="rl-tip">⚠️ 참석 응답(불참 · 늦게)을 못 불러와서 모두 ✅ 출석으로 시작해요. 빠진 아이가 있는지 한 번 더 봐 주세요.</p>` : SH.pre ? `<p class="rl-tip">참석 응답을 미리 넣어 두었어요 (불참 → 📝 공결 · 늦게 → ⏰ 지각). 다르면 눌러서 고쳐 주세요.</p>` : `<p class="rl-tip">모두 ✅ 출석으로 시작해요. 늦은 아이 · 빠진 아이만 눌러 주세요. 📝 공결 = 미리 알린 결석(출석률에서 빼고 셈)</p>`}
            ${Object.keys(groups).map(g => `<div class="rl-g">${esc(g)} <small>${groups[g].length}명</small></div>${groups[g].map(rowHtml).join('')}`).join('')}</div>
            <div class="rl-foot"><button type="button" class="rl-save" data-rl-save="1"${SH.busy ? ' disabled' : ''}>${SH.busy ? '저장하는 중…' : `💾 저장 (${SH.list.length}명)`}</button></div>`;
    }
    function closeSheet() { const el = document.getElementById('rlSheet'); if (el) el.hidden = true; document.body.classList.remove('rl-open'); SH = null; }
    function isOpen() { const el = document.getElementById('rlSheet'); return !!(el && !el.hidden); }
    async function save() {
        if (!SH || SH.busy) return;
        const ev = SH.ev, marks = SH.list.map(p => { const m = SH.m[key(p.no, p.name)] || { s: 'o' }; return { no: p.no, name: p.name, s: m.s, why: m.s === 'o' ? '' : (m.why || '').trim() }; });
        SH.busy = true; drawSheet();
        try {
            await postApi({ action: 'saveRoll', ev: ev.id, date: ev.date, type: ev.type, marks });
            await new Promise(r => setTimeout(r, 900));
            const d = (await fetchRoll([ev.id], true))[ev.id];
            const ok = marks.every(m => (d.rows || []).some(r => key(r.no, r.name) === key(m.no, m.name) && r.s === m.s));
            if (!ok) throw new Error('저장이 확인되지 않았어요');
            closeSheet();
            note('done', '출석 저장했캉! 📋', `출석 ${marks.filter(m => m.s === 'o').length} · 지각 ${marks.filter(m => m.s === 'l').length} · 결석 ${marks.filter(m => m.s === 'x').length} · 공결 ${marks.filter(m => m.s === 'e').length}`);
            load(ev);
            tdRefresh(true);
        } catch (e) {
            if (SH) { SH.busy = false; drawSheet(); }
            note('fail', '출석을 저장하지 못했캉', '인터넷을 확인하고 다시 눌러 주세요');
        }
    }

    // ---------- 🙋 출석 현황 (운영진) ----------
    const SS = { y: '', mon: '', sort: 'rate', d: null, open: '', hist: {} };
    async function openStats() {
        if (!isAdmin()) return;
        let el = document.getElementById('rlStats');
        if (!el) {
            el = document.createElement('div'); el.id = 'rlStats'; el.className = 'rl-sheet'; document.body.appendChild(el);
            el.addEventListener('click', e => {
                const t = e.target.closest('[data-rs]'); if (!t) return;
                const [k, v] = t.dataset.rs.split(':');
                if (k === 'x') { el.hidden = true; document.body.classList.remove('rl-open'); return; }
                if (k === 'y') { SS.y = v; SS.mon = ''; loadStats(); return; }
                if (k === 'm') { SS.mon = v; drawStats(); return; }
                if (k === 's') { SS.sort = v; drawStats(); return; }
                if (k === 'p') { SS.open = SS.open === v ? '' : v; drawStats(); if (SS.open) loadHist(v); }
            });
        }
        SS.y = SS.y || String(new Date().getFullYear()); SS.open = '';
        el.hidden = false; document.body.classList.add('rl-open');
        loadStats();
    }
    async function loadStats() {
        const el = document.getElementById('rlStats'); if (!el) return;
        const y = SS.y;
        SS.d = null; SS.hist = {}; drawStats();
        try {
            const rj = await getJ('action=rollStats&y=' + encodeURIComponent(SS.y));
            if (!rj || rj.result !== 'success' || !Array.isArray(rj.players)) throw new Error((rj && rj.message) || (rj && !rj.result ? '출석부는 서버 업데이트(v2.71.0) 뒤에 열려요.' : '불러오지 못했어요'));
            if (SS.y !== y) return;   // 답이 오기 전에 다른 해를 눌렀음
            SS.d = rj;
        } catch (e) { if (SS.y !== y) return; SS.d = { err: netMsg(e) }; }
        drawStats();
    }
    async function loadHist(k) {
        const x = (SS.d && SS.d.players || []).find(p => key(p.no, p.name) === k); if (!x || Array.isArray(SS.hist[k])) return;
        delete SS.hist[k];
        try { const rj = await getJ(`action=rollStats&y=${encodeURIComponent(SS.y)}&no=${x.no || 0}&name=${encodeURIComponent(x.name)}`); SS.hist[k] = (rj && rj.hist) || []; } catch (e) { SS.hist[k] = 'err'; }
        drawStats();
    }
    function sumOf(x, mon) { if (!mon) return x; const a = x.m[mon] || [0, 0, 0, 0]; return { o: a[0], l: a[1], x: a[2], e: a[3] }; }
    function drawStats() {
        const el = document.getElementById('rlStats'); if (!el) return;
        const d = SS.d, yNow = new Date().getFullYear();
        const years = Array.from(new Set([String(yNow), String(yNow - 1)].concat((d && d.years) || []))).sort().reverse().slice(0, 4);
        let body = '';
        if (!d) body = '<p class="rl-empty">불러오는 중…</p>';
        else if (d.err) body = netFailHtml('출석 현황을 못 불러왔캉…', d.err, 'RL.retryStats()');
        else if (!d.players.length) body = `<p class="rl-empty">${esc(SS.y)}년에 부른 출석이 아직 없어요. 일정 상세 → 「📋 출석 부르기」로 시작해요.</p>`;
        else {
            const months = Array.from(new Set([].concat(...d.players.map(p => Object.keys(p.m))))).sort().reverse();
            const roster = pl();
            const L = d.players.map(x => { const s = sumOf(x, SS.mon), p = roster.find(q => key(q.no, q.name) === key(x.no, x.name)); return Object.assign({ k: key(x.no, x.name), no: x.no, name: x.name, g: p ? p.grade : '', r: rate(s), n: s.o + s.l + s.x + s.e }, s); }).filter(x => x.n);
            L.sort(SS.sort === 'no' ? ((a, b) => (Number(a.no) || 999) - (Number(b.no) || 999)) : ((a, b) => a.r - b.r || b.x - a.x || (Number(a.no) || 999) - (Number(b.no) || 999)));
            const rs = L.map(x => x.r).filter(v => v >= 0), avg = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : -1;
            const full = L.filter(x => x.n >= 4 && !x.x).length;
            body = `<div class="rl-chips">${['', ...months].map(m => `<button type="button" data-rs="m:${m}" class="${SS.mon === m ? 'on' : ''}">${m ? +m.slice(5) + '월' : '올해 전체'}</button>`).join('')}</div>
                <div class="rl-sum"><div><b>${pct(avg)}</b>팀 평균 출석률</div><div><b>${SS.mon ? L.reduce((a, x) => Math.max(a, x.n), 0) : d.n}</b>부른 일정</div><div><b>${full}</b>결석 0 (4번 이상)</div></div>
                <div class="rl-chips"><button type="button" data-rs="s:rate" class="${SS.sort === 'rate' ? 'on' : ''}">출석률 낮은 순</button><button type="button" data-rs="s:no" class="${SS.sort === 'no' ? 'on' : ''}">번호 순</button></div>
                <div class="rl-tbl">${L.map(x => `<button type="button" class="rl-pr${SS.open === x.k ? ' open' : ''}" data-rs="p:${esc(x.k)}"><i>${esc(x.no || '-')}</i><b>${esc(x.name)}<small>${/^\d$/.test(String(x.g)) ? x.g + '학년' : ''}</small></b>
                    <span class="rl-barw"><u style="width:${x.r < 0 ? 0 : Math.round(x.r * 100)}%" class="${x.r >= 0.9 ? 'hi' : x.r >= 0.7 ? '' : 'lo'}"></u></span><em>${pct(x.r)}</em>
                    <small class="rl-n">✅${x.o} ⏰${x.l} ❌${x.x} 📝${x.e}</small></button>${SS.open === x.k ? histHtml(SS.hist[x.k], SS.mon) : ''}`).join('')}</div>
                <p class="rl-tip">출석률 = (출석 + 지각) ÷ (출석 + 지각 + 결석). 📝 공결(미리 알린 결석)은 빼고 셈. 출석을 부른 일정만 세요.</p>`;
        }
        el.innerHTML = `<div class="rl-top"><button type="button" data-rs="x" aria-label="닫기">✕</button><b>🙋 출석 현황</b><small>운영진만 보여요</small></div>
            <div class="rl-list">${window.S3D ? S3D.go('staff', { tab: 'att' }, '🧊 3D로 비교하기', 'w', '선수마다 출석률만큼 높은 기둥') : ''}<div class="rl-chips">${years.map(y => `<button type="button" data-rs="y:${y}" class="${SS.y === y ? 'on' : ''}">${y}년</button>`).join('')}</div>${body}</div>`;
    }
    function histHtml(h, mon) {
        if (!h) return '<div class="rl-hist"><small>불러오는 중…</small></div>';
        if (h === 'err') return '<div class="rl-hist"><small>못 불러왔어요. 인터넷을 확인하고 이름을 다시 눌러 주세요.</small></div>';
        const L = h.filter(r => !mon || r.d.slice(0, 7) === mon).slice().reverse();
        if (!L.length) return '<div class="rl-hist"><small>기록이 없어요</small></div>';
        return `<div class="rl-hist">${L.map(r => `<span class="s-${r.s}">${esc(md(r.d).replace(/\(.\)/, ''))} ${ST[r.s].i}${r.why ? `<small>${esc(r.why)}</small>` : ''}</span>`).join('')}</div>`;
    }

    // ---------- 📈 성장 리포트 안 「🙋 출석」 ----------
    const gCache = {};
    function growHtml(p, R) {
        const y = R && R.Y && R.Y !== 'all' ? R.Y : '';
        const k = key(p.no, p.name) + '|' + y;
        const hit = gCache[k];
        const pr = hit && Date.now() - hit.at < 120000 ? Promise.resolve(hit.rj) : getJ(`action=rollStats&y=${encodeURIComponent(y)}&no=${Number(p.no) || 0}&name=${encodeURIComponent(p.name)}`).then(rj => { gCache[k] = { at: Date.now(), rj }; return rj; });
        return pr.then(rj => {
            if (!rj || rj.result !== 'success' || !Array.isArray(rj.hist) || !rj.hist.length) return '';
            const H = rj.hist, c = { o: 0, l: 0, x: 0, e: 0 }, M = {};
            H.forEach(r => { if (c[r.s] == null) return; c[r.s]++; const m = r.d.slice(0, 7); M[m] = M[m] || { o: 0, l: 0, x: 0, e: 0 }; M[m][r.s]++; });
            let st = 0; for (let i = H.length - 1; i >= 0; i--) { if (H[i].s === 'e') continue; if (H[i].s === 'o' || H[i].s === 'l') st++; else break; }
            let best = 0, cur = 0; H.forEach(r => { if (r.s === 'e') return; if (r.s === 'o' || r.s === 'l') { cur++; best = Math.max(best, cur); } else cur = 0; });
            const ms = Object.keys(M).sort(), r0 = rate(c), full = ms.filter(m => { const x = M[m]; return x.o + x.l + x.x >= 4 && !x.x; });
            return `<div class="gr-card rl-gr"><div class="gr-h">🙋 출석 <small>${y ? esc(y) + '년 · ' : ''}출석을 부른 ${H.length}번</small></div>
                <div class="rl-gtop"><div class="rl-ring" style="--p:${r0 < 0 ? 0 : Math.round(r0 * 100)}"><b>${pct(r0)}</b><small>출석률</small></div>
                  <div class="rl-gcnt">${KS.map(s => `<span class="s-${s}">${ST[s].i} ${ST[s].t} <b>${c[s]}</b></span>`).join('')}
                  <p>${rj.team >= 0 ? `팀 평균 ${pct(rj.team)}` : ''}${st ? ` · 🔥 지금 연속 출석 <b>${st}번</b>` : ''}${best > st ? ` · 최고 ${best}번` : ''}</p></div></div>
                ${ms.length ? `<div class="rl-mon">${ms.map(m => { const x = M[m], r = rate(x); return `<div class="${full.indexOf(m) !== -1 ? 'full' : ''}"><u style="height:${r < 0 ? 0 : Math.max(6, Math.round(r * 100))}%"></u><b>${pct(r)}</b><small>${+m.slice(5)}월${full.indexOf(m) !== -1 ? ' 🏅' : ''}</small></div>`; }).join('')}</div>` : ''}
                ${full.length ? `<p class="gr-note">🏅 = 결석 없이 다 나온 달(4번 이상): ${full.map(m => +m.slice(5) + '월').join(' · ')}</p>` : ''}
                <div class="rl-hist">${H.slice(-10).reverse().map(r => `<span class="s-${r.s}">${esc(md(r.d).replace(/\(.\)/, ''))} ${ST[r.s].i}</span>`).join('')}</div></div>`;
        }).catch(() => '');
    }

    // ---------- 🏠 오늘 탭 (운영진): 지난 7일 중 출석 안 부른 일정 ----------
    let td = { at: 0, ids: '', d: null, busy: false };
    function recent() {
        const t = today(), from = ymd(new Date(Date.now() - 6 * 864e5)), now = new Date(), hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        return evs().filter(ev => applies(ev) && ev.date >= from && (ev.date < t || !ev.start || ev.start <= hm)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
    }
    function tdRefresh(force) {
        const L = recent(), ids = L.map(e => e.id).join(',');
        if (!ids || td.busy || oldServer) return;
        if (!force && td.ids === ids && Date.now() - td.at < 5 * 60000) return;
        td.busy = true;
        fetchRoll(L.map(e => e.id), force).then(d => { td = { at: Date.now(), ids, d, busy: false }; try { if (window.TD) TD.render(); } catch (e) {} })
            .catch(() => { td.busy = false; td.at = Date.now(); td.ids = ids; });
    }
    function todayRows(ctx) {
        if (!ctx || !ctx.admin) return [];
        tdRefresh(false);
        if (!td.d) return [];
        const L = recent().filter(ev => td.d[ev.id] && !(td.d[ev.id].rows || []).length);
        if (!L.length) return [];
        const nm = ev => { try { const h = eventHeadline(ev); return h.title || ev.type; } catch (e) { return ev.type; } };
        return [{ k: 'roll', p: 22, ico: '📋', bg: '#e8f1ff', t: `출석 안 부른 일정 ${L.length}건`, s: L.slice(0, 2).map(ev => md(ev.date) + ' ' + nm(ev)).join(' · ') + (L.length > 2 ? ` 외 ${L.length - 2}건` : ''), act: '부르기', fn: () => { try { openEventDetail(L[0].id); } catch (e) {} } }];
    }
    function reg() {
        let ok = true;
        if (window.TD && TD.addSource) TD.addSource(todayRows); else ok = false;
        if (window.GROW && GROW.addSection) GROW.addSection(growHtml); else ok = false;
        return ok;
    }
    if (!reg()) document.addEventListener('DOMContentLoaded', reg);

    function reload() { const box = document.getElementById('rlBox'); const ev = box && evOf(box.dataset.ev); if (ev) load(ev, true); }
    window.RL = { detailHtml, load, reload, openSheet, closeSheet, isOpen, openStats, retryStats: loadStats, statsOpen: () => { const el = document.getElementById('rlStats'); return !!(el && !el.hidden); }, closeStats: () => { const el = document.getElementById('rlStats'); if (el) el.hidden = true; document.body.classList.remove('rl-open'); }, growHtml, todayRows };
})();
