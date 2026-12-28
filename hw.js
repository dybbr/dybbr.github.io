// ==========================================================
// 🏠 집 숙제 훈련 체크 (v2.230.0 · 하코 12-15 선택: 앱 개편 아이디어 6번 · 서버 v2.72.0)
//   · 운영진(대표님 · 개발자 · 코치진 · 총무님): 관리 탭 「🏠 집 숙제」 — 기간 · 학년 · 항목(최대 6개) 내기 · 고치기 · 지우기
//     날짜마다 다 한 아이 수 · 선수마다 다 한 날
//   · 보호자: 🏠 오늘 탭 「오늘 집 숙제」 카드 — 이번 주 달력(✓) · 항목 체크(오늘 · 어제 · 그제) · 🔥 연속 · 팀에서 다 한 아이 수
//   · 📈 성장 리포트 안 「🏠 집 숙제」 — 다 한 날 · 가장 긴 연속
//   · 서버: GET hw(읽기) · GET hwCheck(체크 한 번 = 요청 한 번, 잠금) · POST saveHw(운영진)
//   · index.html 의 players · apiGetUrl · postApi · escapeHtml · bkNotify · bkConfirm · currentRole · getActiveUser 사용
// ==========================================================
(function () {
    'use strict';
    const ADMIN = ['dev', 'super', 'sub', 'general'];
    const DOW = ['일', '월', '화', '수', '목', '금', '토'];
    const STREAK_GOAL = 7;
    const IDEAS = [['빈 스윙 50번', '거울 보고 천천히'], ['벽 공 받기 30번', '테니스공 · 한 손'], ['스트레칭 5분', '자기 전에'], ['섀도 피칭 30번', '수건 들고'], ['줄넘기 100번', '쉬지 않고'], ['악력기 50번', '양손 번갈아'], ['토스 배팅 30번', '어른과 함께'], ['플랭크 30초 × 3', '배에 힘']];
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const note = (st, t, sub, o) => { try { bkNotify(st, t, sub, o); } catch (e) {} };
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const dOf = s => { const a = String(s).split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
    const shift = (s, n) => { const d = dOf(s); d.setDate(d.getDate() + n); return ymd(d); };
    const md = s => { const d = dOf(s); return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]})`; };
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const isAdmin = () => ADMIN.indexOf(role()) !== -1;
    const key = (no, name) => (Number(no) > 0 ? 'n' + Number(no) : 'm' + name);
    const pl = () => { try { return Array.isArray(players) ? players : []; } catch (e) { return []; } };
    const kidsOf = () => { try { const u = getActiveUser(); return (u && Array.isArray(u.children)) ? u.children.filter(c => c && (c.name || c.no)) : []; } catch (e) { return []; } };
    const findP = k => pl().find(p => (Number(k.no) > 0 && Number(p.no) > 0) ? Number(p.no) === Number(k.no) : p.name === k.name) || null;
    const staffG = g => /감독|코치|지도자/.test(String(g || ''));
    const getJ = params => fetch(apiGetUrl(params), { cache: 'no-store' }).then(r => r.json());
    const gradesText = g => { if (!g || g === '전체') return '전체 학년'; const a = String(g).split(',').sort(), y = a.filter(x => x !== '7'); return (y.length ? y.join('·') + '학년' : '') + (y.length < a.length ? (y.length ? ' · ' : '') + '졸업생' : ''); };   // v2.236.5: 「7」= 새 학년도로 넘긴 뒤의 졸업생
    const inGrades = (pln, g) => !pln || pln.grades === '전체' || !g || String(pln.grades).split(',').indexOf(String(g).trim()) !== -1;

    // ---------- 데이터 ----------
    let D = null, at = 0, busy = null, oldServer = false, bad = '';   // bad = 못 불러온 까닭 (불러왔으면 빈칸)
    const doneKey = (id, d, no, name) => id + '|' + d + '|' + key(no, name);
    let was = {};   // 서버가 「다 했음」으로 센 우리 아이 날 — 팀 인원을 두 번 세지 않게
    function today() { return (D && D.today) || ymd(new Date()); }
    function fetchHw(force) {
        if (oldServer) return Promise.resolve(D);
        if (busy) return busy;
        if (!force && D && Date.now() - at < 180000) return Promise.resolve(D);
        busy = getJ('action=hw').then(rj => {
            busy = null; at = Date.now(); bad = '';
            if (!rj || rj.result !== 'success' || !Array.isArray(rj.plans)) { if (!rj || !rj.message) oldServer = true; else bad = rj.message; if (!D && admOpen()) drawAdm(); return D; }
            D = rj; was = {};
            (rj.mine || []).forEach(m => { const p = planById(m.id); if (p && p.items.length && String(m.v).split(',').filter(String).length >= p.items.length) was[doneKey(m.id, m.d, m.no, m.name)] = 1; });
            rerender(); return D;
        }).catch(e => { busy = null; at = Date.now(); bad = netMsg(e); if (!D && admOpen()) drawAdm(); return D; });
        return busy;
    }
    async function reload() { if (busy) await busy; at = 0; await fetchHw(true); return !bad; }   // 저장한 뒤: 저장 전에 떠난 요청의 답이 아니라 새 답으로 확인
    function retry() { bad = ''; drawAdm(); fetchHw(true); }
    function rerender() { try { if (window.TD) TD.render(); } catch (e) {} if (admOpen() && !ED) drawAdm(); }   // 고치는 중이면 그대로 둠 (쓰던 칸 · 키보드가 사라지지 않게)
    const planById = id => ((D && D.plans) || []).find(x => x.id === id) || null;
    function planFor(kid, d) {   // 그날 이 아이 학년에 맞는 숙제
        const p = findP(kid), g = p ? p.grade : '';
        return ((D && D.plans) || []).find(x => x.start <= d && x.end >= d && inGrades(x, g)) || null;
    }
    function vOf(kid, id, d) {
        const r = ((D && D.mine) || []).find(x => x.id === id && x.d === d && key(x.no, x.name) === key(kid.no, kid.name));
        return r ? String(r.v).split(',').filter(String).map(Number) : [];
    }
    function setV(kid, id, d, arr) {
        D.mine = D.mine || [];
        const v = arr.slice().sort((a, b) => a - b).join(',');
        const r = D.mine.find(x => x.id === id && x.d === d && key(x.no, x.name) === key(kid.no, kid.name));
        if (r) r.v = v; else D.mine.push({ d, id, no: Number(kid.no) || 0, name: kid.name, v });
    }
    function doneOn(kid, d) { const p = planFor(kid, d); return !!(p && p.items.length && vOf(kid, p.id, d).length >= p.items.length); }
    function streakOf(kid) {
        let d = today(), n = 0;
        if (!doneOn(kid, d)) d = shift(d, -1);   // 오늘 아직이면 어제까지 이어진 것
        for (let i = 0; i < 70 && doneOn(kid, d); i++) { n++; d = shift(d, -1); }
        return n;
    }

    // ---------- 🏠 오늘 탭 카드 (보호자) ----------
    const sel = {};   // 아이 → 고른 날짜 (오늘 · 어제 · 그제)
    function cardHtml() {
        const K = kidsOf().slice(0, 3);
        if (!K.length) return '';
        fetchHw(false);
        if (!D) return '';
        const t = today();
        let h = K.map(kid => {
            const kk = key(kid.no, kid.name);
            let d = sel[kk] || t; if (d < shift(t, -2) || d > t) d = t;
            const pln = planFor(kid, d) || planFor(kid, t); if (!pln) return '';
            if (!planFor(kid, d)) d = t;
            const v = vOf(kid, pln.id, d), all = v.length >= pln.items.length, st = streakOf(kid);
            // 이번 주 (월 ~ 일) — 월 · 화요일이면 그제 · 어제가 지난주라 달력에 없어서 못 누르던 것: 숙제가 있던 날이면 그날부터 7일
            const td0 = dOf(t), mon = shift(t, -((td0.getDay() + 6) % 7));
            const from = [shift(t, -2), shift(t, -1)].find(x => x < mon && planFor(kid, x)) || mon;
            const week = Array.from({ length: 7 }, (x, i) => shift(from, i)).map(x => {
                const q = planFor(kid, x), inP = !!q, ok = inP && doneOn(kid, x), part = inP && !ok && vOf(kid, q.id, x).length;
                const can = inP && x <= t && x >= shift(t, -2);
                return `<button type="button" class="hw-day${ok ? ' ok' : part ? ' part' : ''}${x === d ? ' sel' : ''}${x === t ? ' now' : ''}${inP ? '' : ' off'}"${can ? ` data-hw-day="${esc(kk)}|${x}"` : ' disabled'}><small>${DOW[dOf(x).getDay()]}</small><b>${ok ? '✓' : x > t || !inP ? '·' : part ? '…' : x === t ? '?' : '✕'}</b></button>`;
            }).join('');
            const items = pln.items.map((it, i) => `<button type="button" class="hw-it${v.indexOf(i) !== -1 ? ' on' : ''}" data-hw-t="${esc(kk)}|${esc(pln.id)}|${d}|${i}" aria-pressed="${v.indexOf(i) !== -1}"><i>${v.indexOf(i) !== -1 ? '✓' : ''}</i><span>${esc(it.t)}${it.d ? `<small>${esc(it.d)}</small>` : ''}</span></button>`).join('');
            const cnt = ((D.cnt || {})[pln.id] || {})[t] || 0;
            const msg = all && d === t ? `🎉 오늘 숙제 끝!${st >= 2 ? ` 🔥 ${st}일 연속` : ''}${st >= STREAK_GOAL ? ' · 🏅 부캉이 배지!' : st ? ` · ${STREAK_GOAL}일이면 🏅` : ''}`
                : st ? `🔥 ${st}일 연속 했어요! ${st >= STREAK_GOAL ? '🏅 부캉이 배지 받았어요' : `${STREAK_GOAL}일이면 🏅 부캉이 배지`}` : '오늘 숙제를 하고 하나씩 눌러 주세요';
            return `<div class="td-card hw-card"><div class="td-lbl">🏠 ${d === t ? '오늘' : esc(md(d))} 집 숙제 · ${esc(kid.name)} <span class="hw-per">${esc(md(pln.start))}~${esc(md(pln.end))}</span></div>
                <div class="hw-week">${week}</div>
                ${d !== t ? `<p class="hw-back">✏️ ${esc(md(d))} 것을 고치는 중 · <button type="button" class="hw-link" data-hw-day="${esc(kk)}|${t}">오늘로</button></p>` : ''}
                <div class="hw-items">${items}</div>
                <div class="hw-msg${st >= STREAK_GOAL ? ' gold' : ''}">${msg}${cnt ? `<small>오늘 팀에서 ${cnt}명이 다 했어요</small>` : ''}</div></div>`;
        }).join('');
        return h;
    }
    const inflight = {};   // 아이 · 숙제 · 날짜 → { busy, again }
    function send(kid, id, d) {
        const k = key(kid.no, kid.name) + '|' + id + '|' + d, f = inflight[k] = inflight[k] || { busy: false, again: false };
        if (f.busy) { f.again = true; return; }
        f.busy = true; f.again = false;
        const v = vOf(kid, id, d), pln = planById(id);
        getJ(`action=hwCheck&id=${encodeURIComponent(id)}&d=${d}&no=${Number(kid.no) || 0}&name=${encodeURIComponent(kid.name)}&v=${v.join(',')}`).then(rj => {
            f.busy = false;
            if (!rj || rj.result !== 'success') throw new Error((rj && rj.message) || '저장하지 못했어요');
            if (f.again) { send(kid, id, d); return; }
            setV(kid, id, d, String(rj.v).split(',').filter(String).map(Number));
            const dk = doneKey(id, d, kid.no, kid.name), up = !!rj.done && !was[dk];
            if (!!rj.done !== !!was[dk]) { const c = D.cnt = D.cnt || {}; c[id] = c[id] || {}; c[id][d] = Math.max(0, (c[id][d] || 0) + (rj.done ? 1 : -1)); if (rj.done) was[dk] = 1; else delete was[dk]; }
            if (up && pln && d === today()) { const st = streakOf(kid); note('done', `${kid.name} 오늘 숙제 끝! 🎉`, st >= STREAK_GOAL ? `🔥 ${st}일 연속 · 🏅 부캉이 배지!` : st >= 2 ? `🔥 ${st}일 연속이에요` : '내일도 같이 해요', { ms: 3500 }); }
            rerender();
        }).catch(e => {
            f.busy = false;
            at = 0; fetchHw(true);   // 서버 값으로 되돌림
            note('fail', '체크를 저장하지 못했캉', netMsg(e));
        });
    }
    function onClick(e) {
        const t = e.target.closest('[data-hw-t],[data-hw-day]'); if (!t || !D) return;
        if (t.dataset.hwDay) { const [kk, d] = t.dataset.hwDay.split('|'); sel[kk] = d; rerender(); return; }
        const [kk, id, d, i] = t.dataset.hwT.split('|'), kid = kidsOf().find(k => key(k.no, k.name) === kk);
        if (!kid) return;
        const v = vOf(kid, id, d), n = Number(i), j = v.indexOf(n);
        if (j === -1) v.push(n); else v.splice(j, 1);
        setV(kid, id, d, v); rerender();
        send(kid, id, d);
    }
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#todaySection')) onClick(e); });

    // ---------- 운영진: 관리 탭 「🏠 집 숙제」 ----------
    let ED = null;   // 고치는 중인 숙제 { id, start, end, grades:[...], items:[{t,d}] }
    const admOpen = () => { const el = document.getElementById('hwAdm'); return !!(el && !el.hidden); };
    function openAdm() {
        if (!isAdmin()) return;
        let el = document.getElementById('hwAdm');
        if (!el) {
            el = document.createElement('div'); el.id = 'hwAdm'; el.className = 'rl-sheet hw-adm'; document.body.appendChild(el);
            el.addEventListener('click', admClick);
            el.addEventListener('input', e => { const t = e.target; if (!ED) return; if (t.dataset.hwF) { const [f, i] = t.dataset.hwF.split(':'); if (i != null && i !== '') ED.items[+i][f] = t.value; else ED[f] = t.value; } });
        }
        ED = null; el.hidden = false; document.body.classList.add('rl-open');
        drawAdm();
        fetchHw(true);
    }
    function closeAdm() { const el = document.getElementById('hwAdm'); if (el) el.hidden = true; document.body.classList.remove('rl-open'); ED = null; }
    function targetsOf(pln) { return pl().filter(p => p && p.name && p.visible !== false && !staffG(p.grade) && inGrades(pln, p.grade)); }
    function planCard(pln) {
        const t = today(), days = [];
        for (let d = pln.start; d <= pln.end && d <= t && days.length < 62; d = shift(d, 1)) days.push(d);
        const tg = targetsOf(pln), n = tg.length || 1, cnt = (D.cnt || {})[pln.id] || {};
        const kids = ((D.kids) || []).filter(k => k.id === pln.id);
        const rows = tg.map(p => { const k = kids.find(x => key(x.no, x.name) === key(p.no, p.name)); return { p, days: k ? k.days : 0, any: k ? k.any : 0 }; }).sort((a, b) => b.days - a.days || (Number(a.p.no) || 999) - (Number(b.p.no) || 999));
        const live = pln.start <= t && pln.end >= t;
        return `<div class="hw-pc${live ? ' live' : ''}"><div class="hw-ph"><b>${live ? '🟢 지금 숙제' : pln.start > t ? '🕒 예정' : '지난 숙제'}</b><span>${esc(md(pln.start))} ~ ${esc(md(pln.end))} · ${esc(gradesText(pln.grades))}${pln.by ? ' · ' + esc(pln.by) : ''}</span></div>
            <ol class="hw-ol">${pln.items.map(it => `<li><b>${esc(it.t)}</b>${it.d ? ` <small>${esc(it.d)}</small>` : ''}</li>`).join('')}</ol>
            ${days.length ? `<div class="hw-sub">날짜마다 다 한 아이 <small>대상 ${tg.length}명</small></div><div class="hw-bars">${days.slice(-14).map(d => { const c = cnt[d] || 0; return `<div><u style="height:${Math.max(4, Math.round(100 * c / n))}%"></u><b>${c}</b><small>${dOf(d).getDate()}일</small></div>`; }).join('')}</div>
            <div class="hw-sub">선수마다 다 한 날 <small>${days.length}일 중</small></div><div class="hw-kids">${rows.map(r => `<span class="${r.days ? (r.days >= days.length ? 'all' : '') : 'zero'}"><i>${esc(r.p.no || '-')}</i>${esc(r.p.name)} <b>${r.days}</b></span>`).join('')}</div>` : '<p class="rl-tip">시작일이 되면 학부모 오늘 탭에 숙제 카드가 떠요.</p>'}
            <div class="hw-btns"><button type="button" data-hw-a="edit:${esc(pln.id)}">✏️ 고치기</button><button type="button" data-hw-a="copy:${esc(pln.id)}">📄 같은 숙제 다음 주로</button><button type="button" class="del" data-hw-a="del:${esc(pln.id)}">🗑 지우기</button></div></div>`;
    }
    function editorHtml() {
        const G = ['전체', '6', '5', '4', '3', '2', '1'], on = g => g === '전체' ? !ED.grades.length : ED.grades.indexOf(g) !== -1;
        return `<div class="hw-ed"><div class="hw-ph"><b>${ED.id ? '✏️ 숙제 고치기' : '＋ 새 숙제 내기'}</b></div>
            <div class="hw-row"><label>시작<input type="date" data-hw-f="start" value="${esc(ED.start)}"></label><label>끝<input type="date" data-hw-f="end" value="${esc(ED.end)}"></label></div>
            <div class="hw-g">${G.map(g => `<button type="button" data-hw-a="g:${g}" class="${on(g) ? 'on' : ''}">${g === '전체' ? '전체' : g + '학년'}</button>`).join('')}</div>
            <div class="hw-its">${ED.items.map((it, i) => `<div class="hw-irow"><em>${i + 1}</em><input type="text" maxlength="30" data-hw-f="t:${i}" value="${esc(it.t)}" placeholder="예: 빈 스윙 50번"><input type="text" maxlength="60" data-hw-f="d:${i}" value="${esc(it.d)}" placeholder="설명 (안 적어도 돼요)"><button type="button" data-hw-a="rm:${i}" aria-label="빼기">✕</button></div>`).join('')}</div>
            ${ED.items.length < 6 ? '<button type="button" class="hw-add" data-hw-a="add">＋ 항목 더</button>' : ''}
            <div class="hw-sub">예시를 누르면 빈 칸에 들어가요</div><div class="hw-ideas">${IDEAS.map((x, i) => `<button type="button" data-hw-a="idea:${i}">${esc(x[0])}</button>`).join('')}</div>
            <div class="hw-btns"><button type="button" data-hw-a="cancel">취소</button><button type="button" class="pri" data-hw-a="save"${ED.busy ? ' disabled' : ''}>${ED.busy ? '저장하는 중…' : '💾 저장 · 학부모에게 보이기'}</button></div></div>`;
    }
    function drawAdm() {
        const el = document.getElementById('hwAdm'); if (!el) return;
        let body;
        if (oldServer) body = '<p class="rl-empty">집 숙제는 서버 업데이트(v2.72.0) 뒤에 열려요.</p>';
        else if (!D) body = bad ? netFailHtml('집 숙제를 못 불러왔캉…', bad, 'HW.retry()') : '<p class="rl-empty">불러오는 중…</p>';
        else if (ED) body = editorHtml();
        else body = `<p class="rl-tip">숙제를 내면 그 기간 동안 학부모 🏠 오늘 탭에 체크 카드가 떠요. 아이가 하면 학부모가 하나씩 눌러요(오늘 · 어제 · 그제까지).</p>
            ${(D.plans || []).map(planCard).join('') || '<p class="rl-empty">아직 낸 숙제가 없어요.</p>'}
            <button type="button" class="rl-go" data-hw-a="new">＋ 새 숙제 내기</button>`;
        el.innerHTML = `<div class="rl-top"><button type="button" data-hw-a="x" aria-label="닫기">✕</button><b>🏠 집 숙제</b><small>운영진만 낼 수 있어요</small></div><div class="rl-list">${body}</div>`;
    }
    function edFrom(pln, copy) {
        if (!pln) { const t = today(); return { id: '', start: t, end: shift(t, 6), grades: [], items: [{ t: '', d: '' }, { t: '', d: '' }, { t: '', d: '' }] }; }
        const len = Math.round((dOf(pln.end) - dOf(pln.start)) / 864e5);
        const st = copy ? (pln.end >= today() ? shift(pln.end, 1) : today()) : pln.start;
        return { id: copy ? '' : pln.id, start: st, end: copy ? shift(st, len) : pln.end, grades: pln.grades === '전체' ? [] : pln.grades.split(','), items: pln.items.map(x => ({ t: x.t, d: x.d || '' })) };
    }
    async function admClick(e) {
        const b = e.target.closest('[data-hw-a]'); if (!b) return;
        const [a, v] = b.dataset.hwA.split(':');
        if (a === 'x') { closeAdm(); return; }
        if (a === 'new') { ED = edFrom(null); drawAdm(); return; }
        if (a === 'edit' || a === 'copy') { ED = edFrom(planById(v), a === 'copy'); drawAdm(); return; }
        if (a === 'cancel') { ED = null; drawAdm(); return; }
        if (a === 'del') {
            const pln = planById(v); if (!pln) return;
            let ok = true; try { ok = await bkConfirm('이 숙제를 지울까캉?', { sub: `${md(pln.start)} ~ ${md(pln.end)} · 학부모 화면에서 사라져요 (체크 기록은 시트에 남아요)`, ok: '지우기', danger: true }); } catch (er) {}
            if (!ok) return;
            const why = await saveThenRead({ action: 'saveHw', del: v }, reload);
            if (why) { saveWhyNote(why); drawAdm(); return; }
            if (planById(v)) note('fail', '숙제를 지우지 못했캉', '잠시 후 다시 해 주세요'); else note('done', '숙제를 지웠캉');
            drawAdm(); return;
        }
        if (!ED) return;
        if (a === 'g') { if (v === '전체') ED.grades = []; else { const i = ED.grades.indexOf(v); if (i === -1) ED.grades.push(v); else ED.grades.splice(i, 1); } drawAdm(); return; }
        if (a === 'add') { if (ED.items.length < 6) ED.items.push({ t: '', d: '' }); drawAdm(); return; }
        if (a === 'rm') { ED.items.splice(+v, 1); if (!ED.items.length) ED.items.push({ t: '', d: '' }); drawAdm(); return; }
        if (a === 'idea') { const x = IDEAS[+v]; let i = ED.items.findIndex(it => !it.t.trim()); if (i === -1 && ED.items.length < 6) { ED.items.push({ t: '', d: '' }); i = ED.items.length - 1; } if (i !== -1) ED.items[i] = { t: x[0], d: x[1] }; drawAdm(); return; }
        if (a === 'save') {
            const items = ED.items.map(it => ({ t: it.t.trim(), d: it.d.trim() })).filter(it => it.t);
            if (!items.length) { note('info', '숙제 항목을 하나 이상 적어 주캉'); return; }
            if (!ED.start || !ED.end || ED.end < ED.start) { note('info', '기간을 확인해 주캉', '끝 날짜가 시작보다 앞이에요'); return; }
            ED.busy = true; drawAdm();
            const plan = { id: ED.id, start: ED.start, end: ED.end, grades: ED.grades.length ? ED.grades.sort().reverse().join(',') : '전체', items };
            const why = await saveThenRead({ action: 'saveHw', plan }, reload);
            if (why) { if (ED) ED.busy = false; saveWhyNote(why); drawAdm(); return; }
            const hit = (D && D.plans || []).find(x => x.start === plan.start && x.end === plan.end && x.items.length === items.length && x.items[0].t === srvText(items[0].t, 30));
            if (!hit) { if (ED) { ED.busy = false; } note('fail', '숙제를 저장하지 못했캉', '인터넷을 확인하고 다시 눌러 주세요'); drawAdm(); return; }
            ED = null; note('done', '집 숙제를 냈캉! 🏠', `${md(plan.start)} ~ ${md(plan.end)} · 학부모 오늘 탭에 떠요`); drawAdm();
        }
    }

    // ---------- 📈 성장 리포트 안 「🏠 집 숙제」 ----------
    const gC = {};
    function growHtml(p, R) {
        const k = key(p.no, p.name), hit = gC[k];
        const pr = hit && Date.now() - hit.at < 120000 ? Promise.resolve(hit.rj) : getJ(`action=hw&all=1&no=${Number(p.no) || 0}&name=${encodeURIComponent(p.name)}`).then(rj => { gC[k] = { at: Date.now(), rj }; return rj; });
        return pr.then(rj => {
            if (!rj || rj.result !== 'success' || !Array.isArray(rj.hist)) return '';
            const P = {}; (rj.plans || []).forEach(x => { P[x.id] = x; });
            const y = R && R.Y && R.Y !== 'all' ? R.Y : '';
            const done = Array.from(new Set(rj.hist.filter(h => P[h.id] && String(h.v).split(',').filter(String).length >= P[h.id].items.length && (!y || h.d.slice(0, 4) === y)).map(h => h.d))).sort();
            if (!done.length) return '';
            let best = 1, cur = 1; for (let i = 1; i < done.length; i++) { if (shift(done[i - 1], 1) === done[i]) { cur++; best = Math.max(best, cur); } else cur = 1; }
            const months = {}; done.forEach(d => { const m = d.slice(0, 7); months[m] = (months[m] || 0) + 1; });
            return `<div class="gr-card"><div class="gr-h">🏠 집 숙제 <small>${y ? esc(y) + '년 · ' : ''}숙제를 다 한 날</small></div>
                <div class="gr-cnt" style="grid-template-columns:repeat(3,1fr)"><div><b>${done.length}</b>다 한 날</div><div><b>${best}</b>가장 긴 연속</div><div><b>${best >= STREAK_GOAL ? '🏅' : '-'}</b>부캉이 배지</div></div>
                <p class="gr-note">${Object.keys(months).sort().map(m => `${+m.slice(5)}월 ${months[m]}일`).join(' · ')}</p></div>`;
        }).catch(() => '');
    }

    function reg() {
        let ok = true;
        if (window.TD && TD.addCard) TD.addCard(cardHtml); else ok = false;
        if (window.GROW && GROW.addSection) GROW.addSection(growHtml); else ok = false;
        return ok;
    }
    if (!reg()) document.addEventListener('DOMContentLoaded', reg);
    window.HW = { openAdm, closeAdm, admOpen, retry, refresh: () => fetchHw(true), _d: () => D };
})();
