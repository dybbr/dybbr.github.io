// ==========================================================
// 🗳 간단 투표 · 설문 (v2.231.0 · 하코 12-15 선택: 앱 개편 아이디어 7번 · 서버 v2.73.0)
//   · 운영진(대표님 · 개발자 · 코치진 · 총무님): 공지 탭 「＋ 투표 만들기」 — 제목 · 설명 · 보기(2~8개) · 한 개/여러 개 · 마감 · 학년 · 결과 공개
//     투표마다 「자세히」: 보기마다 고른 가정 · 한마디 · 아직 안 한 아이 · 미응답 명단 복사 · 안내 글 복사 · 마감 / 다시 열기 · 고치기 · 지우기
//   · 보호자: 공지 탭 맨 위 투표 카드 — 가정마다 한 표(엄마 · 아빠 중 나중 것이 바꿈) · 마감 전에는 바꾸기 · 결과 공개면 투표한 뒤 숫자만
//   · 🏠 오늘 탭: 보호자 「투표 N건 아직 안 했어요」 · 운영진 「투표 진행 중 · 응답 N가정」
//   · 서버: GET polls(읽기) · GET pollVote(한 표, 잠금) · POST savePoll(운영진)
//   · index.html 의 players · apiGetUrl · postApi · escapeHtml · bkNotify · bkConfirm · copyText · currentRole · getActiveUser · showMainTab 사용
// ==========================================================
(function () {
    'use strict';
    const ADMIN = ['dev', 'super', 'sub', 'general'];
    const DOW = ['일', '월', '화', '수', '목', '금', '토'];
    const MAX_OPTS = 8;
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const note = (st, t, sub, o) => { try { bkNotify(st, t, sub, o); } catch (e) {} };
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const dOf = s => { const a = String(s).split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
    const md = s => { const d = dOf(s); return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]})`; };
    const tOf = s => new Date(String(s).replace(' ', 'T') + ':00+09:00').getTime();   // 서버 시각은 한국 시간 「yyyy-MM-dd HH:mm」
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const isAdmin = () => ADMIN.indexOf(role()) !== -1;
    const key = (no, name) => (Number(no) > 0 ? 'n' + Number(no) : 'm' + name);
    const pl = () => { try { return Array.isArray(players) ? players : []; } catch (e) { return []; } };
    const kidsOf = () => { try { const u = getActiveUser(); return (u && Array.isArray(u.children)) ? u.children.filter(c => c && (c.name || c.no)) : []; } catch (e) { return []; } };
    const staffG = g => /감독|코치|지도자/.test(String(g || ''));
    const gradeOf = g => String(g || '').replace(/[^0-9]/g, '').slice(0, 1);
    const getJ = params => fetch(apiGetUrl(params), { cache: 'no-store' }).then(r => r.json());
    const canUse = () => { try { return canViewNotice() && (isAdmin() || kidsOf().length > 0); } catch (e) { return false; } };
    function untilText(p) {
        if (!p.until) return '마감 없음';
        const [d, t] = p.until.split(' ');
        return `${md(d)} ${t}까지`;
    }
    function leftText(p) {
        if (!p.open) return '마감';
        if (!p.until) return '';
        const ms = tOf(p.until) - Date.now();
        if (ms <= 0) return '마감';
        if (ms < 3600e3) return `${Math.max(1, Math.round(ms / 60e3))}분 남음`;
        if (ms < 24 * 3600e3) return `${Math.round(ms / 3600e3)}시간 남음`;
        return `D-${Math.max(1, Math.round((dOf(p.until.split(' ')[0]) - dOf(ymd(new Date()))) / 864e5))}`;   // 달력 날짜로 셈 (내일 밤 9시 마감인데 「D-2」로 나오던 것)
    }
    const gradesText = g => { if (!g || g === '전체') return '전체 학년'; const a = String(g).split(',').sort(), y = a.filter(x => x !== '7'); return (y.length ? y.join('·') + '학년' : '') + (y.length < a.length ? (y.length ? ' · ' : '') + '졸업생' : ''); };   // v2.236.5: 「7」= 새 학년도로 넘긴 뒤의 졸업생
    const vArr = s => String(s == null ? '' : s).split(',').filter(String).map(Number);

    // ---------- 데이터 ----------
    let D = null, at = 0, busy = null, oldServer = false, bad = '';   // bad = 못 불러온 까닭 (불러왔으면 빈칸)
    function fetchPolls(force) {
        if (oldServer || !canUse()) return Promise.resolve(D);
        if (busy) return busy;
        if (!force && D && Date.now() - at < 120000) return Promise.resolve(D);
        busy = getJ('action=polls').then(rj => {
            busy = null; at = Date.now(); bad = '';
            if (!rj || rj.result !== 'success' || !Array.isArray(rj.polls)) { if (!rj || !rj.message) oldServer = true; else bad = rj.message; if (!D && admOpen()) drawAdm(); return D; }
            D = rj; rerender(); return D;
        }).catch(e => { busy = null; at = Date.now(); bad = netMsg(e); if (!D && admOpen()) drawAdm(); return D; });
        return busy;
    }
    async function reload() { if (busy) await busy; at = 0; await fetchPolls(true); return !bad; }   // 저장한 뒤: 저장 전에 떠난 요청의 답이 아니라 새 답으로 확인
    function retry() { bad = ''; drawAdm(); fetchPolls(true); }
    // 뒤늦게 온 답으로 다시 그리기 — 고치는 중이거나 한마디를 쓰는 중이면 그 자리는 그대로 둠 (쓰던 칸 · 키보드가 사라지지 않게)
    function rerender() { if (!typingIn('pollBox')) render(); try { if (window.TD) TD.render(); } catch (e) {} if (admOpen() && !ED) drawAdm(); }
    const byId = id => ((D && D.polls) || []).find(x => x.id === id) || null;
    function putPoll(p) { if (!D || !p) return; const i = D.polls.findIndex(x => x.id === p.id); if (i === -1) D.polls.unshift(p); else D.polls[i] = p; }
    function targetsOf(p) {   // 대상 학년 선수 (코치 · 숨김 빼고)
        const gs = (!p.grades || p.grades === '전체') ? null : p.grades.split(',');
        return pl().filter(x => x && x.name && x.visible !== false && !staffG(x.grade) && (!gs || gs.indexOf(gradeOf(x.grade)) !== -1));
    }
    function missingOf(p) {
        const done = {}; (p.ans || []).forEach(a => String(a.k || '').split(',').forEach(k => { done[k] = 1; }));
        return targetsOf(p).filter(x => !done[key(x.no, x.name)]).sort((a, b) => (Number(a.no) || 999) - (Number(b.no) || 999));
    }

    // ---------- 공지 탭 투표 카드 ----------
    const SEL = {};   // 투표 → { v:[...], memo, edit }
    let showOld = false;
    function barsHtml(p, mineV) {
        const c = p.cnt || [], tot = c.reduce((s, x) => s + x, 0), mx = Math.max(1, ...c);
        return `${window.S3D && tot ? S3D.go('menu', { tab: 'vote', id: p.id }, '🧊 3D로 보기', 'sm') : ''}<div class="vt-bars">${p.opts.map((o, i) => {
            const n = c[i] || 0, me = mineV.indexOf(i) !== -1, top = n && n === mx;
            return `<div class="vt-bar${me ? ' me' : ''}${top ? ' top' : ''}"><span class="vt-bl">${me ? '✓ ' : ''}${esc(o)}</span><span class="vt-bt"><u style="width:${Math.round(100 * n / mx)}%"></u></span><b>${n}<small>${tot ? Math.round(100 * n / (p.multi ? p.n || tot : tot)) + '%' : ''}</small></b></div>`;
        }).join('')}</div>`;
    }
    function cardHtml(p) {
        const adm = !!(D && D.admin), my = p.my ? vArr(p.my.v) : [], s = SEL[p.id];
        const head = `<div class="vt-h"><span class="vt-tag${p.open ? '' : ' off'}">${p.open ? '🗳 투표 중' : '마감'}</span><b>${esc(p.title)}</b></div>
            <div class="vt-meta">${esc(untilText(p))}${p.open && leftText(p) ? ` · <em>${esc(leftText(p))}</em>` : ''} · ${esc(gradesText(p.grades))}${p.multi ? ' · 여러 개 골라도 돼요' : ''}</div>
            ${p.desc ? `<p class="vt-desc">${esc(p.desc)}</p>` : ''}`;
        let body = '';
        if (adm) {
            const miss = missingOf(p).length;
            body = barsHtml(p, []) + `<div class="vt-foot"><span>응답 <b>${p.n}</b>가정${miss ? ` · 아직 <b>${miss}</b>명` : ' · 모두 응답'}</span><button type="button" data-vt-a="det:${esc(p.id)}">📋 자세히</button></div>`;
        } else if (p.open && (!p.my || (s && s.edit))) {
            const v = s ? s.v : my;
            body = `<div class="vt-opts">${p.opts.map((o, i) => `<button type="button" class="vt-opt${v.indexOf(i) !== -1 ? ' on' : ''}${p.multi ? ' multi' : ''}" data-vt-o="${esc(p.id)}|${i}" aria-pressed="${v.indexOf(i) !== -1}"><i>${v.indexOf(i) !== -1 ? (p.multi ? '✓' : '●') : ''}</i><span>${esc(o)}</span></button>`).join('')}</div>
                <input type="text" class="vt-memo" maxlength="80" data-vt-m="${esc(p.id)}" value="${esc(s ? s.memo : (p.my && p.my.memo) || '')}" placeholder="한마디 (안 적어도 돼요)">
                <div class="vt-act">${p.my ? `<button type="button" data-vt-a="cancel:${esc(p.id)}">그대로 두기</button>` : ''}<button type="button" class="pri" data-vt-a="send:${esc(p.id)}"${(s && s.busy) || !v.length ? ' disabled' : ''}>${s && s.busy ? '보내는 중…' : p.my ? '✅ 바꿔서 보내기' : '🗳 투표하기'}</button></div>`;
        } else {
            const mine = p.my ? `<div class="vt-my">✅ 우리 집 응답: <b>${esc(my.map(i => p.opts[i]).filter(Boolean).join(', ') || '-')}</b>${p.my.memo ? `<small>“${esc(p.my.memo)}”</small>` : ''}</div>` : (!p.open ? '<div class="vt-my none">응답하지 않았어요</div>' : '');
            const res = p.cnt ? barsHtml(p, my) + `<div class="vt-n">응답 ${p.n}가정</div>` : (p.my ? `<div class="vt-n">${p.pub ? '' : '결과는 운영진만 봐요 · '}응답 ${p.n}가정</div>` : '');
            body = mine + res + (p.open && p.my ? `<div class="vt-act"><button type="button" data-vt-a="edit:${esc(p.id)}">✏️ 바꾸기</button></div>` : '');
        }
        return `<div class="vt-card${p.open ? '' : ' closed'}${!adm && p.open && !p.my ? ' todo' : ''}" id="vtc-${esc(p.id)}">${head}${body}</div>`;
    }
    function render() {
        const el = document.getElementById('pollBox'); if (!el) return;
        let tab = ''; try { tab = currentMainTab; } catch (e) {}
        if (!canUse()) { el.innerHTML = ''; el.hidden = true; return; }
        if (tab === 'notice') fetchPolls(false);
        const adm = isAdmin();
        if (oldServer || !D) { el.hidden = !adm; el.innerHTML = adm ? `<div class="vt-top"><b>🗳 투표 · 설문</b><button type="button" class="vt-new" data-vt-a="new">＋ 투표 만들기</button></div>` : ''; return; }
        const P = D.polls || [], open = P.filter(p => p.open), old = P.filter(p => !p.open), todo = adm ? open.length : open.filter(p => !p.my).length;   // 학부모는 아직 안 한 것만 셈
        if (!P.length && !adm) { el.innerHTML = ''; el.hidden = true; return; }
        el.hidden = false;
        el.innerHTML = `<div class="vt-top"><b>🗳 투표 · 설문</b>${todo ? ` <span class="vt-cnt">${todo}</span>` : ''}${adm ? '<button type="button" class="vt-new" data-vt-a="new">＋ 투표 만들기</button>' : ''}</div>
            ${open.map(cardHtml).join('') || (adm ? '<p class="vt-empty">진행 중인 투표가 없어요. 날짜 정하기 · 참가 조사 · 사이즈 조사에 써 보세요.</p>' : '')}
            ${old.length ? `<button type="button" class="vt-old" data-vt-a="old">${showOld ? '▴ 지난 투표 접기' : `▾ 지난 투표 ${old.length}개`}</button>${showOld ? old.map(cardHtml).join('') : ''}` : ''}`;
    }
    function send(id) {
        const p = byId(id), s = SEL[id]; if (!p || !s || s.busy) return;
        if (!s.v.length) { note('info', '하나 이상 골라 주캉'); return; }
        s.busy = true; render();
        getJ(`action=pollVote&id=${encodeURIComponent(id)}&v=${s.v.join(',')}&memo=${encodeURIComponent(s.memo || '')}`).then(rj => {
            s.busy = false;
            if (!rj || rj.result !== 'success' || !rj.poll) throw new Error((rj && rj.message) || '보내지 못했어요');
            const again = !!p.my;
            putPoll(rj.poll); delete SEL[id];
            note('done', again ? '응답을 바꿨캉! 🗳' : '투표했캉! 🗳', rj.poll.cnt ? '결과도 바로 볼 수 있어요' : '마감 전에는 언제든 바꿀 수 있어요', { ms: 2600 });
            rerender();
        }).catch(e => { s.busy = false; render(); note('fail', '투표를 보내지 못했캉', netMsg(e)); at = 0; fetchPolls(true); });
    }
    function boxClick(e) {
        const o = e.target.closest('[data-vt-o]');
        if (o) {
            const [id, i] = o.dataset.vtO.split('|'), p = byId(id); if (!p) return;
            const s = SEL[id] = SEL[id] || { v: p.my ? vArr(p.my.v) : [], memo: (p.my && p.my.memo) || '', edit: true };
            const n = Number(i), j = s.v.indexOf(n);
            if (p.multi) { if (j === -1) s.v.push(n); else s.v.splice(j, 1); s.v.sort((a, b) => a - b); } else s.v = [n];
            render(); return;
        }
        const b = e.target.closest('[data-vt-a]'); if (!b) return;
        const [a, id] = b.dataset.vtA.split(':');
        if (a === 'new') { openAdm(); edNew(); return; }
        if (a === 'det') { openAdm(id); return; }
        if (a === 'old') { showOld = !showOld; render(); return; }
        if (a === 'edit') { const p = byId(id); if (p) SEL[id] = { v: vArr(p.my && p.my.v), memo: (p.my && p.my.memo) || '', edit: true }; render(); return; }
        if (a === 'cancel') { delete SEL[id]; render(); return; }
        if (a === 'send') send(id);
    }
    function boxInput(e) {
        const t = e.target; if (!t.dataset || !t.dataset.vtM) return;
        const id = t.dataset.vtM, p = byId(id); if (!p) return;
        const s = SEL[id] = SEL[id] || { v: p.my ? vArr(p.my.v) : [], memo: '', edit: true };
        s.memo = t.value;
    }
    function bindBox() {
        let el = document.getElementById('pollBox');
        if (!el) {
            const sec = document.getElementById('noticeSection'), cats = document.getElementById('noticeCats');
            if (!sec) return;
            el = document.createElement('div'); el.id = 'pollBox';
            if (cats) sec.insertBefore(el, cats); else sec.appendChild(el);
        }
        if (el.dataset.bound) return;
        el.dataset.bound = '1'; el.className = 'vt-box';
        el.addEventListener('click', boxClick);
        el.addEventListener('input', boxInput);
    }

    // ---------- 🏠 오늘 탭 줄 ----------
    function goPoll(id) {
        try { showMainTab('notice'); } catch (e) {}
        setTimeout(() => { const c = document.getElementById('vtc-' + id) || document.getElementById('pollBox'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 120);
    }
    function todayRows(ctx) {
        if (!canUse()) return [];
        fetchPolls(false);
        if (!D) return [];
        const open = (D.polls || []).filter(p => p.open);
        if (!open.length) return [];
        if (D.admin) {
            const p = open[0];
            return [{ k: 'pollAdm', p: 45, ico: '🗳', bg: '#f3e8ff', t: `투표 진행 중 · ${p.title}`, s: `응답 ${p.n}가정${missingOf(p).length ? ` · 아직 ${missingOf(p).length}명` : ' · 모두 응답'} · ${untilText(p)}` + (open.length > 1 ? ` · 외 ${open.length - 1}개` : ''), act: '보기', info: 1, fn: () => openAdm(p.id) }];
        }
        const todo = open.filter(p => !p.my);
        if (!todo.length) return [];
        return [{ k: 'poll', p: 15, ico: '🗳', bg: '#f3e8ff', t: `투표 ${todo.length}건 아직 안 했어요`, s: todo.slice(0, 2).map(p => p.title + (p.until ? ' · ' + leftText(p) : '')).join(' / '), act: '투표', fn: () => goPoll(todo[0].id) }];
    }

    // ---------- 운영진: 만들기 · 자세히 (전체 화면) ----------
    let ED = null, DET = '';
    const admOpen = () => { const el = document.getElementById('vtAdm'); return !!(el && !el.hidden); };
    function openAdm(id) {
        if (!isAdmin()) return;
        let el = document.getElementById('vtAdm');
        if (!el) {
            el = document.createElement('div'); el.id = 'vtAdm'; el.className = 'rl-sheet vt-adm'; document.body.appendChild(el);
            el.addEventListener('click', admClick);
            el.addEventListener('input', admInput);
            el.addEventListener('change', admInput);
        }
        ED = null; DET = id || ''; el.hidden = false; document.body.classList.add('rl-open');
        drawAdm(); fetchPolls(true);
    }
    function closeAdm() { const el = document.getElementById('vtAdm'); if (el) el.hidden = true; document.body.classList.remove('rl-open'); ED = null; DET = ''; }
    function closeTop() {   // 뒤로 가기: 고치는 중이면 자세히로, 아니면 닫기
        if (ED && ED.from) { ED = null; drawAdm(); return; }
        closeAdm();
    }
    function nextSats(n) {
        const out = [], d = new Date(); d.setDate(d.getDate() + 1);
        while (out.length < n) { if (d.getDay() === 6 || d.getDay() === 0) out.push(`${d.getMonth() + 1}/${d.getDate()} (${DOW[d.getDay()]})`); d.setDate(d.getDate() + 1); }
        return out;
    }
    const TPL = [
        ['🙋 참가 조사', () => ({ opts: ['참가', '불참', '아직 모름'], multi: false })],
        ['📅 날짜 고르기', () => ({ opts: nextSats(4), multi: true, desc: '되는 날을 모두 골라 주세요' })],
        ['👍 찬성 · 반대', () => ({ opts: ['찬성', '반대'], multi: false })],
        ['👕 사이즈 조사', () => ({ opts: ['130', '140', '150', '160', '170'], multi: false })],
        ['🍱 메뉴 고르기', () => ({ opts: ['치킨', '피자', '김밥 · 떡볶이'], multi: false })],
    ];
    function edNew() {
        const d = new Date(Date.now() + 3 * 864e5);
        ED = { id: '', title: '', desc: '', opts: ['', ''], multi: false, date: ymd(d), time: '21:00', grades: [], pub: true, lock: 0 };
        drawAdm();
    }
    function edFrom(p) {
        const [d, t] = (p.until || ' ').split(' ');
        ED = { id: p.id, from: p.id, title: p.title, desc: p.desc || '', opts: p.opts.slice(), multi: p.multi, date: d || '', time: t || '21:00', grades: (!p.grades || p.grades === '전체') ? [] : p.grades.split(','), pub: p.pub, lock: p.n ? p.opts.length : 0 };
        drawAdm();
    }
    function editorHtml() {
        const G = ['전체', '6', '5', '4', '3', '2', '1'], on = g => g === '전체' ? !ED.grades.length : ED.grades.indexOf(g) !== -1;
        const T = ['07:00', '09:00', '12:00', '18:00', '20:00', '21:00', '22:00', '23:59'];
        if (ED.time && T.indexOf(ED.time) === -1) T.push(ED.time);
        return `<div class="hw-ed vt-ed"><div class="hw-ph"><b>${ED.id ? '✏️ 투표 고치기' : '＋ 새 투표'}</b></div>
            ${ED.id ? '' : `<div class="hw-sub">빨리 만들기</div><div class="hw-ideas">${TPL.map((x, i) => `<button type="button" data-vt-a="tpl:${i}">${esc(x[0])}</button>`).join('')}</div>`}
            <label class="vt-lb">제목<input type="text" maxlength="60" data-vt-f="title" value="${esc(ED.title)}" placeholder="예: 송년회 날짜 정하기"></label>
            <label class="vt-lb">설명 <small>(안 적어도 돼요)</small><textarea maxlength="200" rows="2" data-vt-f="desc" placeholder="예: 되는 날을 모두 골라 주세요">${esc(ED.desc)}</textarea></label>
            <div class="hw-sub">보기 <small>${ED.lock ? `이미 응답이 있어서 있던 ${ED.lock}개는 못 고쳐요 · 새 보기만 더할 수 있어요` : '2~8개'}</small></div>
            <div class="vt-eo">${ED.opts.map((o, i) => `<div class="vt-eor"><em>${i + 1}</em><input type="text" maxlength="40" data-vt-f="o:${i}" value="${esc(o)}" placeholder="보기 ${i + 1}"${i < ED.lock ? ' disabled' : ''}>${i < ED.lock ? '<span></span>' : `<button type="button" data-vt-a="rm:${i}" aria-label="빼기">✕</button>`}</div>`).join('')}</div>
            ${ED.opts.length < MAX_OPTS ? '<button type="button" class="hw-add" data-vt-a="add">＋ 보기 더</button>' : ''}
            <div class="hw-sub">고르는 수</div>
            <div class="hw-g"><button type="button" data-vt-a="multi:0" class="${ED.multi ? '' : 'on'}">한 개만</button><button type="button" data-vt-a="multi:1" class="${ED.multi ? 'on' : ''}">여러 개</button></div>
            <div class="hw-sub">마감 <small>날짜를 비우면 「지금 마감」을 누를 때까지</small></div>
            <div class="hw-row vt-dt"><label>날짜<input type="date" data-vt-f="date" value="${esc(ED.date)}"></label><label>시각<select data-vt-f="time">${T.map(t => `<option value="${t}"${t === ED.time ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
            <div class="hw-sub">대상 학년</div>
            <div class="hw-g">${G.map(g => `<button type="button" data-vt-a="g:${g}" class="${on(g) ? 'on' : ''}">${g === '전체' ? '전체' : g + '학년'}</button>`).join('')}</div>
            <div class="hw-sub">결과 보기</div>
            <div class="hw-g"><button type="button" data-vt-a="pub:1" class="${ED.pub ? 'on' : ''}">학부모도 (투표한 뒤 숫자만)</button><button type="button" data-vt-a="pub:0" class="${ED.pub ? '' : 'on'}">운영진만</button></div>
            <p class="rl-tip" style="margin-top:12px">한 가정에 한 표예요(엄마 · 아빠가 따로 눌러도 나중 것으로 바뀜). 누가 무엇을 골랐는지는 운영진만 봐요.</p>
            <div class="hw-btns"><button type="button" data-vt-a="edx">취소</button><button type="button" class="pri" data-vt-a="save"${ED.busy ? ' disabled' : ''}>${ED.busy ? '저장하는 중…' : ED.id ? '💾 저장' : '🗳 투표 올리기'}</button></div></div>`;
    }
    function shareText(p) {
        return `🗳 [투표] ${p.title}\n${p.desc ? p.desc + '\n' : ''}· 보기: ${p.opts.join(' / ')}\n· ${untilText(p)} · ${gradesText(p.grades)}\n부캉이앱 → 📢 공지 탭 맨 위에서 눌러 주세요 🙏`;
    }
    function missText(p, miss) {
        return `🗳 ${p.title}\n아직 응답 안 한 가정이 있어요 (${miss.length}명)\n${miss.map(x => (x.no ? x.no + ' ' : '') + x.name).join(', ')}\n${p.until ? untilText(p) + ' ' : ''}부캉이앱 공지 탭에서 눌러 주세요 🙏`;
    }
    function resultText(p) {
        const c = p.cnt || [];
        return `🗳 ${p.title} — 결과 (응답 ${p.n}가정)\n${p.opts.map((o, i) => `· ${o}: ${c[i] || 0}`).join('\n')}`;
    }
    function detailHtml(p) {
        const c = p.cnt || [], miss = missingOf(p), ans = (p.ans || []).slice().sort((a, b) => a.who < b.who ? -1 : 1);
        const who = i => ans.filter(a => vArr(a.v).indexOf(i) !== -1).map(a => `<span>${esc(a.who || '?')}</span>`).join('');
        const memos = ans.filter(a => a.memo);
        return `<div class="hw-pc vt-det${p.open ? ' live' : ''}"><div class="hw-ph"><b>${p.open ? '🟢 투표 중' : '⏹ 마감'}</b><span>${esc(untilText(p))}${p.open && leftText(p) ? ' · ' + esc(leftText(p)) : ''} · ${esc(gradesText(p.grades))} · ${p.multi ? '여러 개' : '한 개'} · 결과 ${p.pub ? '학부모도' : '운영진만'}${p.by ? ' · ' + esc(p.by) : ''}</span></div>
            <h3 class="vt-dt-t">${esc(p.title)}</h3>${p.desc ? `<p class="vt-desc">${esc(p.desc)}</p>` : ''}
            ${barsHtml(p, [])}
            <div class="hw-sub">응답 <b>${p.n}</b>가정 · 대상 ${targetsOf(p).length}명 중 아직 ${miss.length}명</div>
            ${p.opts.map((o, i) => `<div class="vt-who"><b>${esc(o)} <small>${c[i] || 0}</small></b><div>${who(i) || '<em>없음</em>'}</div></div>`).join('')}
            ${memos.length ? `<div class="hw-sub">한마디 ${memos.length}개</div><div class="vt-memos">${memos.map(a => `<p><b>${esc(a.who)}</b> ${esc(a.memo)}</p>`).join('')}</div>` : ''}
            ${miss.length ? `<div class="hw-sub">아직 안 한 아이 <small>${miss.length}명</small></div><div class="hw-kids">${miss.map(x => `<span class="zero"><i>${esc(x.no || '-')}</i>${esc(x.name)}</span>`).join('')}</div>` : '<div class="hw-sub">🎉 대상 가정이 모두 응답했어요</div>'}
            <div class="hw-btns">${miss.length && p.open ? `<button type="button" data-vt-a="cmiss:${esc(p.id)}">📋 미응답 명단 복사</button>` : ''}<button type="button" data-vt-a="cshare:${esc(p.id)}">📋 안내 글 복사</button><button type="button" data-vt-a="cres:${esc(p.id)}">📋 결과 복사</button></div>
            <div class="hw-btns"><button type="button" data-vt-a="ed:${esc(p.id)}">✏️ 고치기</button><button type="button" data-vt-a="${p.closed ? 'reopen' : 'close'}:${esc(p.id)}">${p.closed ? '▶ 다시 열기' : p.open ? '⏹ 지금 마감' : '▶ 다시 열기'}</button><button type="button" class="del" data-vt-a="del:${esc(p.id)}">🗑 지우기</button></div></div>`;
    }
    function drawAdm() {
        const el = document.getElementById('vtAdm'); if (!el) return;
        let body, sub = '운영진만 만들 수 있어요';
        if (oldServer) body = '<p class="rl-empty">투표는 서버 업데이트(v2.73.0) 뒤에 열려요.</p>';
        else if (ED) body = editorHtml();
        else if (!D) body = bad ? netFailHtml('투표를 못 불러왔캉…', bad, 'VT.retry()') : '<p class="rl-empty">불러오는 중…</p>';
        else if (DET) { const p = byId(DET); body = p ? detailHtml(p) : '<p class="rl-empty">투표를 찾지 못했어요.</p>'; sub = '누가 무엇을 골랐는지는 운영진만 봐요'; }
        else body = `<p class="rl-tip">투표를 올리면 대상 학년 학부모의 📢 공지 탭 맨 위와 🏠 오늘 탭에 떠요. 한 가정에 한 표예요.</p>
            ${(D.polls || []).map(p => `<button type="button" class="vt-li${p.open ? ' live' : ''}" data-vt-a="det:${esc(p.id)}"><b>${esc(p.title)}</b><span>${p.open ? '🟢 ' + esc(leftText(p) || '투표 중') : '⏹ 마감'} · 응답 ${p.n}가정 · ${esc(gradesText(p.grades))}</span></button>`).join('') || '<p class="rl-empty">아직 만든 투표가 없어요.</p>'}
            <button type="button" class="rl-go" data-vt-a="new">＋ 새 투표 만들기</button>`;
        el.innerHTML = `<div class="rl-top"><button type="button" data-vt-a="x" aria-label="닫기">✕</button><b>🗳 투표 · 설문</b><small>${esc(sub)}</small></div><div class="rl-list">${body}</div>`;
    }
    function admInput(e) {
        const t = e.target; if (!ED || !t.dataset || !t.dataset.vtF) return;
        const [f, i] = t.dataset.vtF.split(':');
        if (f === 'o') ED.opts[+i] = t.value; else ED[f] = t.value;
    }
    async function admClick(e) {
        const b = e.target.closest('[data-vt-a]'); if (!b) return;
        const s = b.dataset.vtA, ix = s.indexOf(':'), a = ix === -1 ? s : s.slice(0, ix), v = ix === -1 ? '' : s.slice(ix + 1);
        if (a === 'x') { closeAdm(); return; }
        if (a === 'new') { edNew(); return; }
        if (a === 'det') { ED = null; DET = v; drawAdm(); return; }
        if (a === 'ed') { const p = byId(v); if (p) edFrom(p); return; }
        if (a === 'edx') { ED = null; drawAdm(); return; }
        if (a === 'cmiss' || a === 'cshare' || a === 'cres') {
            const p = byId(v); if (!p) return;
            const txt = a === 'cmiss' ? missText(p, missingOf(p)) : a === 'cshare' ? shareText(p) : resultText(p);
            try { copyText(txt, a === 'cmiss' ? '미응답 명단 복사했캉! 📋' : a === 'cshare' ? '안내 글 복사했캉! 📋' : '결과 복사했캉! 📋', '단톡방에 붙여넣기 하세요'); } catch (er) {}
            return;
        }
        if (a === 'close' || a === 'reopen' || a === 'del') {
            const p = byId(v); if (!p) return;
            if (a === 'del') {
                let ok = true; try { ok = await bkConfirm('이 투표를 지울까캉?', { sub: `「${p.title}」 · 학부모 화면에서 사라져요 (응답은 시트에 남아요)`, ok: '지우기', danger: true }); } catch (er) {}
                if (!ok) return;
            }
            if (a === 'close') {
                let ok = true; try { ok = await bkConfirm('지금 마감할까캉?', { sub: '더는 투표하거나 바꿀 수 없어요 (「다시 열기」로 되돌릴 수 있어요)', ok: '마감' }); } catch (er) {}
                if (!ok) return;
            }
            const body = { action: 'savePoll' }; body[a] = v;
            const why = await saveThenRead(body, reload);
            if (why) { saveWhyNote(why); return; }
            const q = byId(v);
            const ok = a === 'del' ? !q : q && (a === 'close' ? q.closed : !q.closed);
            if (!ok) note('fail', '바꾸지 못했캉', '잠시 후 다시 해 주세요');
            else { note('done', a === 'del' ? '투표를 지웠캉' : a === 'close' ? '투표를 마감했캉 ⏹' : '투표를 다시 열었캉 ▶'); if (a === 'del') DET = ''; }
            drawAdm(); render(); return;
        }
        if (!ED) return;
        if (a === 'tpl') { const x = TPL[+v][1](); ED.opts = x.opts; ED.multi = x.multi; if (x.desc && !ED.desc) ED.desc = x.desc; if (!ED.title) ED.title = TPL[+v][0].replace(/^\S+\s/, ''); drawAdm(); return; }
        if (a === 'add') { if (ED.opts.length < MAX_OPTS) ED.opts.push(''); drawAdm(); const ins = document.querySelectorAll('#vtAdm [data-vt-f^="o:"]'); if (ins.length) ins[ins.length - 1].focus(); return; }
        if (a === 'rm') { if (+v < ED.lock) return; ED.opts.splice(+v, 1); while (ED.opts.length < 2) ED.opts.push(''); drawAdm(); return; }
        if (a === 'multi') { ED.multi = v === '1'; drawAdm(); return; }
        if (a === 'pub') { ED.pub = v === '1'; drawAdm(); return; }
        if (a === 'g') { if (v === '전체') ED.grades = []; else { const i = ED.grades.indexOf(v); if (i === -1) ED.grades.push(v); else ED.grades.splice(i, 1); } drawAdm(); return; }
        if (a === 'save') {
            const title = String(ED.title || '').trim(), opts = ED.opts.map(o => String(o || '').trim()).filter((o, i) => o || i < ED.lock);
            if (!title) { note('info', '제목을 적어 주캉'); return; }
            if (opts.length < 2) { note('info', '보기를 두 개 이상 적어 주캉'); return; }
            if (new Set(opts).size !== opts.length) { note('info', '같은 보기가 두 번 있캉', '하나를 고쳐 주세요'); return; }
            const until = ED.date ? `${ED.date} ${ED.time || '21:00'}` : '';
            if (until && tOf(until) <= Date.now() && !ED.id) { note('info', '마감 시각이 이미 지났캉', '날짜를 확인해 주세요'); return; }
            const poll = { id: ED.id, title, desc: String(ED.desc || '').trim(), opts, multi: !!ED.multi, until, grades: ED.grades.length ? ED.grades.slice().sort().reverse().join(',') : '전체', pub: !!ED.pub };
            ED.busy = true; drawAdm();
            const why = await saveThenRead({ action: 'savePoll', poll }, reload);
            if (why) { if (ED) ED.busy = false; saveWhyNote(why); drawAdm(); return; }
            const nOpt = opts.filter(o => srvText(o, 40)).length;
            const hit = (D && D.polls || []).find(x => (poll.id ? x.id === poll.id : true) && x.title === srvText(title, 60) && x.opts.length === nOpt);
            if (!hit) { if (ED) ED.busy = false; note('fail', '투표를 저장하지 못했캉', '인터넷을 확인하고 다시 눌러 주세요'); drawAdm(); return; }
            ED = null; DET = hit.id;
            note('done', poll.id ? '투표를 고쳤캉' : '투표를 올렸캉! 🗳', poll.id ? '' : '「안내 글 복사」로 단톡방에도 알려 주세요', { ms: 3200 });
            drawAdm(); render();
        }
    }

    function reg() {
        let ok = true;
        if (window.TD && TD.addSource) TD.addSource(todayRows); else ok = false;
        bindBox();
        return ok;
    }
    if (!reg()) document.addEventListener('DOMContentLoaded', reg);
    window.VT = { render, retry, refresh: () => { at = 0; return fetchPolls(true); }, openAdm, closeAdm, closeTop, admOpen, todayRows, _d: () => D };
})();
