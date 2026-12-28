// ==========================================================
// 💰 회비 · 지출 장부 (v2.232.0 · 하코 12-15 선택: 앱 개편 아이디어 8번 · 서버 v2.74.0)
//   · 돈 권한(총무님 · 대표님 · 개발자 — 코치진은 안 됨): 관리 탭 「💰 회비 · 장부」
//     💰 회비: 걷기(항목 · 금액 · 기한 · 학년) · 아이마다 「✓ 냈어요」 한 번 · 일부 · 면제 · 형제 할인(낼 금액) · 미납 명단 / 입금 안내 글 복사
//     📒 장부: 수입 · 지출 적기(분류 · 학부모 공개) · 달마다 · 분류별 지출 · 잔액 = 장부 수입 + 회비 낸 돈 − 지출 · 결산 글 복사
//     🏦 계좌: 입금 계좌 · 안내 한 줄 · 학부모에게 잔액 보이기
//   · 보호자: 🏠 오늘 탭 「💰 우리 집 회비」 카드(낼 돈 · 기한 · 계좌 복사) → 「우리 집 회비 · 팀 살림」(공개로 적은 수입 · 지출만)
//   · 서버: GET fee(읽기) · GET feePay(납부 표시 한 번 = 요청 한 번, 잠금) · POST saveFee(회비 · 장부 · 계좌)
//   · index.html 의 apiGetUrl · postApi · escapeHtml · bkNotify · bkConfirm · copyText · currentRole · getActiveUser · showMainTab 사용
// ==========================================================
(function () {
    'use strict';
    const MONEY = ['general', 'super', 'dev'];
    const DOW = ['일', '월', '화', '수', '목', '금', '토'];
    const CAT_OUT = [['장비', '🧤'], ['공', '⚾'], ['대회', '🏆'], ['차량', '🚌'], ['간식', '🍙'], ['행사', '🎉'], ['유니폼', '👕'], ['기타', '📎']];
    const CAT_IN = [['이월', '📦'], ['후원', '🎁'], ['환급', '↩️'], ['기타', '📎']];
    const HOW = ['계좌', '현금', '기타'];
    const ST = { ok: ['완납', '✓'], ex: ['면제', '·'], part: ['일부', '…'], no: ['미납', '!'] };
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const note = (st, t, sub, o) => { try { bkNotify(st, t, sub, o); } catch (e) {} };
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const dOf = s => { const a = String(s).split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
    const md = s => { if (!s) return ''; const d = dOf(s); return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]})`; };
    const won = n => (Number(n) || 0).toLocaleString('ko-KR') + '원';
    const digits = v => { const n = parseInt(String(v == null ? '' : v).replace(/[^0-9]/g, ''), 10); return isNaN(n) ? 0 : n; };
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const isMoney = () => MONEY.indexOf(role()) !== -1;
    const key = (no, name) => (Number(no) > 0 ? 'n' + Number(no) : 'm' + name);
    const kidsOf = () => { try { const u = getActiveUser(); return (u && Array.isArray(u.children)) ? u.children.filter(c => c && (c.name || c.no)) : []; } catch (e) { return []; } };
    const getJ = params => fetch(apiGetUrl(params), { cache: 'no-store' }).then(r => r.json());
    const catIco = (io, c) => ((io === 'in' ? CAT_IN : CAT_OUT).find(x => x[0] === c) || ['', io === 'in' ? '➕' : '➖'])[1];
    const gradesText = g => { if (!g || g === '전체') return '전체 학년'; const a = String(g).split(',').sort(), y = a.filter(x => x !== '7'); return (y.length ? y.join('·') + '학년' : '') + (y.length < a.length ? (y.length ? ' · ' : '') + '졸업생' : ''); };   // v2.236.5: 「7」= 새 학년도로 넘긴 뒤의 졸업생
    function today() { return (D && D.today) || ymd(new Date()); }
    function dueText(due) {
        if (!due) return '';
        const dd = Math.round((dOf(due) - dOf(today())) / 864e5);
        return dd < 0 ? `기한 ${md(due)} 지남` : dd === 0 ? '오늘까지' : `${md(due)}까지 · D-${dd}`;
    }

    // ---------- 데이터 ----------
    let D = null, at = 0, busy = null, oldServer = false, bad = '';   // bad = 못 불러온 까닭 (불러왔으면 빈칸)
    function canUse() { try { return canViewSchedule() && (isMoney() || kidsOf().length > 0); } catch (e) { return false; } }
    function fetchFee(force) {
        if (oldServer || !canUse()) return Promise.resolve(D);
        if (busy) return busy;
        if (!force && D && Date.now() - at < 120000) return Promise.resolve(D);
        busy = getJ('action=fee').then(rj => {
            busy = null; at = Date.now(); bad = '';
            if (!rj || rj.result !== 'success' || !Array.isArray(rj.charges)) { if (!rj || !rj.message) oldServer = true; else bad = rj.message; if (!D) redraw(); return D; }
            D = rj; rerender(); return D;
        }).catch(e => { busy = null; at = Date.now(); bad = netMsg(e); if (!D) redraw(); return D; });
        return busy;
    }
    async function reload() { if (busy) await busy; at = 0; await fetchFee(true); return !bad; }   // 저장한 뒤: 저장 전에 떠난 요청의 답이 아니라 새 답으로 확인
    function retry() { bad = ''; redraw(); fetchFee(true); }
    function redraw() { if (admOpen()) drawAdm(); if (mineOpen()) drawMine(); }
    // 뒤늦게 온 답으로 다시 그리기 — 금액 · 항목을 적는 중이면 그대로 둠 (쓰던 칸 · 키보드가 사라지지 않게)
    function rerender() { try { if (window.TD) TD.render(); } catch (e) {} if (admOpen() && !ED && !EE && !typingIn('feAdm')) drawAdm(); if (mineOpen()) drawMine(); }
    const chById = id => ((D && D.charges) || []).find(x => x.id === id) || null;
    function chStat(c) {
        const ks = c.kids || [], ok = ks.filter(k => k.st === 'ok' || k.st === 'ex').length, no = ks.filter(k => k.st === 'no' || k.st === 'part').length;
        const got = ks.reduce((s, k) => s + (k.amt || 0), 0), all = ks.filter(k => !k.ex).reduce((s, k) => s + (k.owe || 0), 0);
        return { n: ks.length, ok, no, got, all };
    }
    let reT = 0;
    function softRefresh() { clearTimeout(reT); reT = setTimeout(() => { at = 0; fetchFee(true); }, 1500); }   // 잔액 · 합계는 잠시 뒤 서버 값으로

    // ---------- 🏠 오늘 탭 (보호자 카드 · 할 일 줄) ----------
    function unpaidMine() {
        const out = [];
        ((D && D.charges) || []).forEach(c => (c.kids || []).forEach(k => { if (k.st === 'no' || k.st === 'part') out.push({ c, k, left: Math.max(0, (k.owe || 0) - (k.amt || 0)) }); }));
        return out.sort((a, b) => (a.c.due || '9') < (b.c.due || '9') ? -1 : 1);
    }
    function acctHtml(cfg, big) {
        if (!cfg || !cfg.acct) return '<p class="fe-tip">입금 계좌는 총무님께 물어봐 주세요.</p>';
        return `<div class="fe-acct${big ? ' big' : ''}"><div><small>입금 계좌</small><b>${esc(cfg.bank)} ${esc(cfg.acct)}</b>${cfg.holder ? `<span>예금주 ${esc(cfg.holder)}</span>` : ''}</div><button type="button" data-fe-a="cpacct">📋 계좌 복사</button></div>${cfg.note ? `<p class="fe-tip">💡 ${esc(cfg.note)}</p>` : ''}`;
    }
    function cardHtml() {
        if (isMoney() || !kidsOf().length) return '';
        fetchFee(false);
        if (!D || D.full) return '';
        if (!(D.charges || []).length) return '';
        const U = unpaidMine();
        const rows = U.slice(0, 4).map(x => { const over = x.c.due && x.c.due < today(); return `<div class="fe-un${over ? ' over' : ''}"><div><b>${esc(x.c.title)}</b><small>${esc(x.k.name)}${x.k.st === 'part' ? ` · ${won(x.k.amt)} 냄` : ''}${x.c.due ? ' · ' + esc(dueText(x.c.due)) : ''}</small></div><em>${won(x.left)}</em></div>`; }).join('');
        const tot = U.reduce((s, x) => s + x.left, 0);
        return `<div class="td-card fe-card"><div class="td-lbl">💰 우리 집 회비${U.length ? ` <span class="fe-sum">낼 돈 ${won(tot)}</span>` : ''}</div>
            ${U.length ? rows + acctHtml(D.cfg) + '<p class="fe-tip">입금하면 총무님이 확인하고 ✓ 표시를 해요.</p>' : '<div class="fe-done">✓ 낼 회비를 모두 냈어요. 고맙습니다!</div>'}
            <button type="button" class="td-all" data-fe-a="mine">📒 우리 집 회비 · 팀 살림 보기 ›</button></div>`;
    }
    function todayRows(ctx) {
        if (!canUse()) return [];
        fetchFee(false);
        if (!D) return [];
        const t = today(), soon = d => d && Math.round((dOf(d) - dOf(t)) / 864e5) <= 7;
        if (D.full) {
            const L = (D.charges || []).filter(c => soon(c.due) && chStat(c).no);
            if (!L.length) return [];
            const c = L[0], s = chStat(c);
            return [{ k: 'feeAdm', p: 28, ico: '💰', bg: '#fff5dc', t: `회비 미납 ${s.no}명 · ${c.title}`, s: `${dueText(c.due)} · 모인 돈 ${won(s.got)} / ${won(s.all)}` + (L.length > 1 ? ` · 외 ${L.length - 1}건` : ''), act: '보기', fn: () => openAdm(c.id) }];
        }
        const U = unpaidMine().filter(x => soon(x.c.due));
        if (!U.length) return [];
        const over = U.filter(x => x.c.due < t).length, ttl = !over ? '회비 낼 날이 다가와요' : over === U.length ? '회비 낼 날이 지났어요' : '아직 안 낸 회비가 있어요';   // v2.258.0: 기한이 두 달 지나도 「다가와요」라던 것
        return [{ k: 'fee', p: 18, ico: '💰', bg: '#fff5dc', t: `${ttl} · ${won(U.reduce((s, x) => s + x.left, 0))}`, s: U.slice(0, 2).map(x => `${x.c.title} ${dueText(x.c.due)}`).join(' / '), act: '보기', fn: () => { const c = document.querySelector('.fe-card'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); else openMine(); } }];
    }
    function cardClick(e) {
        const b = e.target.closest('[data-fe-a]'); if (!b) return;
        const a = b.dataset.feA;
        if (a === 'mine') openMine();
        if (a === 'cpacct') copyAcct();
    }
    function copyAcct() {
        const c = D && D.cfg; if (!c || !c.acct) return;
        try { copyText(`${c.bank} ${c.acct}${c.holder ? ' ' + c.holder : ''}`, '계좌 복사했캉! 📋', '은행 앱에 붙여넣기 하세요'); } catch (e) {}
    }

    // ---------- 보호자: 우리 집 회비 · 팀 살림 (전체 화면) ----------
    const mineOpen = () => { const el = document.getElementById('feMine'); return !!(el && !el.hidden); };
    function openMine() {
        let el = document.getElementById('feMine');
        if (!el) { el = document.createElement('div'); el.id = 'feMine'; el.className = 'rl-sheet fe-sheet'; document.body.appendChild(el); el.addEventListener('click', e => { const b = e.target.closest('[data-fe-a]'); if (!b) return; if (b.dataset.feA === 'x') closeMine(); else if (b.dataset.feA === 'cpacct') copyAcct(); }); }
        el.hidden = false; document.body.classList.add('rl-open'); drawMine(); fetchFee(true);
    }
    function closeMine() { const el = document.getElementById('feMine'); if (el) el.hidden = true; if (!admOpen()) document.body.classList.remove('rl-open'); }
    function bookList(rows, withLock) {
        const by = {}; rows.forEach(r => { const m = r.d.slice(0, 7); (by[m] = by[m] || []).push(r); });
        return Object.keys(by).sort().reverse().map(m => {
            const L = by[m], i = L.filter(r => r.io === 'in').reduce((s, r) => s + r.amt, 0), o = L.filter(r => r.io === 'out').reduce((s, r) => s + r.amt, 0);
            return `<div class="fe-mh"><b>${+m.slice(0, 4)}년 ${+m.slice(5)}월</b><span>${i ? `<em class="in">+${won(i)}</em>` : ''}${o ? `<em class="out">−${won(o)}</em>` : ''}</span></div>` +
                L.map(r => `<${r.act ? `button type="button" data-fe-a="${esc(r.act)}"` : 'div'} class="fe-br ${r.io}${r.auto ? ' auto' : ''}"><i>${esc(r.ico || catIco(r.io, r.cat))}</i><span><b>${esc(r.text || r.cat)}</b><small>${esc(md(r.d))}${r.cat && r.text ? ' · ' + esc(r.cat) : ''}${withLock && r.pub === false ? ' · 🔒 운영진만' : ''}</small></span><em>${r.io === 'in' ? '+' : '−'}${won(r.amt)}</em></${r.act ? 'button' : 'div'}>`).join('');
        }).join('');
    }
    function sumHtml(s, small) {
        return `<div class="fe-sumc${small ? ' small' : ''}"><div class="bal"><small>지금 잔액</small><b>${won(s.bal)}</b></div><div><small>올해 들어온 돈</small><b class="in">${won(s.yIn)}</b>${s.duesY ? `<span>회비 ${won(s.duesY)} 포함</span>` : ''}</div><div><small>올해 쓴 돈</small><b class="out">${won(s.yOut)}</b></div></div>`;
    }
    function drawMine() {
        const el = document.getElementById('feMine'); if (!el) return;
        let body;
        if (!D) body = bad ? netFailHtml('회비를 못 불러왔캉…', bad, 'FEE.retry()') : '<p class="rl-empty">불러오는 중…</p>';
        else {
            const t = today();
            const dues = (D.charges || []).map(c => `<div class="fe-mc"><div class="fe-mct"><b>${esc(c.title)}</b><span>${won(c.amt)}${c.due ? ' · ' + esc(dueText(c.due)) : ''}</span></div>${c.memo ? `<p class="fe-tip">${esc(c.memo)}</p>` : ''}${(c.kids || []).map(k => `<div class="fe-mk st-${k.st}"><span>${esc(k.name)}</span><b>${ST[k.st][1]} ${ST[k.st][0]}</b><small>${k.st === 'ok' ? esc(md(k.d)) + ' · ' + won(k.amt) : k.st === 'part' ? `${won(k.amt)} 냄 · 남은 ${won(k.owe - k.amt)}` : k.st === 'ex' ? '' : won(k.owe)}</small></div>`).join('')}</div>`).join('') || '<p class="rl-empty">아직 걷는 회비가 없어요.</p>';
            const U = unpaidMine();
            const pubOut = (D.book || []).filter(r => r.io === 'out' && r.d.slice(0, 4) === t.slice(0, 4)).reduce((s, r) => s + r.amt, 0);
            body = `<div class="rl-g">💰 우리 집 회비</div>${dues}${U.length ? acctHtml(D.cfg, 1) : ''}
                <div class="rl-g">📒 팀 살림 <small>총무님이 공개로 적은 것만 보여요</small></div>
                ${D.sum ? sumHtml(D.sum, 1) : (pubOut ? `<div class="fe-sumc small one"><div><small>올해 공개된 지출</small><b class="out">${won(pubOut)}</b></div></div>` : '')}
                ${(D.book || []).length ? `<div class="fe-bl">${bookList(D.book.map(r => Object.assign({}, r)), false)}</div>` : '<p class="rl-empty">공개된 장부가 아직 없어요.</p>'}`;
        }
        el.innerHTML = `<div class="rl-top"><button type="button" data-fe-a="x" aria-label="닫기">✕</button><b>💰 우리 집 회비 · 팀 살림</b><small>우리 아이 것만 보여요</small></div><div class="rl-list">${body}</div>`;
    }

    // ---------- 돈 권한: 관리 탭 「💰 회비 · 장부」 ----------
    let TAB = 'dues', CH = '', ED = null, EE = null, KE = null, FIL = 'all', BM = '', CF = null;
    const admOpen = () => { const el = document.getElementById('feAdm'); return !!(el && !el.hidden); };
    function openAdm(cid) {
        if (!isMoney()) return;
        let el = document.getElementById('feAdm');
        if (!el) {
            el = document.createElement('div'); el.id = 'feAdm'; el.className = 'rl-sheet fe-sheet fe-adm'; document.body.appendChild(el);
            el.addEventListener('click', admClick);
            el.addEventListener('input', admInput);
            el.addEventListener('change', admInput);
        }
        TAB = 'dues'; CH = cid || ''; ED = EE = KE = CF = null; FIL = 'all'; BM = '';
        el.hidden = false; document.body.classList.add('rl-open');
        drawAdm(); fetchFee(true);
    }
    function closeAdm() { const el = document.getElementById('feAdm'); if (el) el.hidden = true; if (!mineOpen()) document.body.classList.remove('rl-open'); ED = EE = KE = CF = null; CH = ''; }
    function closeTop() {   // 뒤로 가기: 열린 칸 → 편집 → 회비 자세히 → 닫기 순서
        if (mineOpen()) { closeMine(); return; }
        if (KE) { KE = null; drawAdm(); return; }
        if (ED || EE) { ED = EE = null; drawAdm(); return; }
        if (CH) { CH = ''; drawAdm(); return; }
        closeAdm();
    }
    const ok = v => v ? ' on' : '';
    function edCharge(c) {
        const t = today(), d = dOf(t); d.setDate(d.getDate() + 7);
        ED = c ? { id: c.id, title: c.title, amt: String(c.amt), due: c.due, grades: c.grades === '전체' ? [] : c.grades.split(','), memo: c.memo || '' }
            : { id: '', title: '', amt: '', due: ymd(d), grades: [], memo: '' };
    }
    function chargeEditor() {
        const mo = +today().slice(5, 7), G = ['전체', '6', '5', '4', '3', '2', '1'], on = g => g === '전체' ? !ED.grades.length : ED.grades.indexOf(g) !== -1;
        const TPL = [`${mo}월 회비`, '대회 참가비', '유니폼비', '간식비', '차량비', '동계 훈련비'];
        return `<div class="hw-ed"><div class="hw-ph"><b>${ED.id ? '✏️ 회비 고치기' : '＋ 회비 걷기'}</b></div>
            ${ED.id ? '' : `<div class="hw-sub">빨리 고르기</div><div class="hw-ideas">${TPL.map((x, i) => `<button type="button" data-fe-a="ctpl:${i}">${esc(x)}</button>`).join('')}</div>`}
            <label class="fe-lb">항목<input type="text" maxlength="40" data-fe-f="title" value="${esc(ED.title)}" placeholder="예: 12월 회비"></label>
            <label class="fe-lb">아이 한 명 금액<input type="text" inputmode="numeric" maxlength="10" data-fe-f="amt" value="${esc(ED.amt)}" placeholder="예: 30000"><small data-fe-hint="amt">${digits(ED.amt) ? '= ' + won(digits(ED.amt)) : ''}</small></label>
            <div class="hw-ideas">${[10000, 20000, 30000, 50000, 100000].map(n => `<button type="button" data-fe-a="camt:${n}">${won(n)}</button>`).join('')}</div>
            <label class="fe-lb">기한 <small>(비워도 돼요)</small><input type="date" data-fe-f="due" value="${esc(ED.due)}"></label>
            <div class="hw-sub">낼 아이</div><div class="hw-g">${G.map(g => `<button type="button" data-fe-a="cg:${g}" class="${on(g) ? 'on' : ''}">${g === '전체' ? '전체' : g + '학년'}</button>`).join('')}</div>
            <label class="fe-lb">메모 <small>(학부모에게도 보여요)</small><input type="text" maxlength="100" data-fe-f="memo" value="${esc(ED.memo)}" placeholder="예: 형제는 둘째부터 반값"></label>
            <p class="rl-tip" style="margin-top:12px">형제 할인 · 면제는 저장한 뒤 아이 줄의 「⋯」에서 바꿔요.</p>
            <div class="hw-btns"><button type="button" data-fe-a="edx">취소</button><button type="button" class="pri" data-fe-a="csave"${ED.busy ? ' disabled' : ''}>${ED.busy ? '저장하는 중…' : '💾 저장'}</button></div></div>`;
    }
    function chargeCard(c) {
        const s = chStat(c), pct = s.n ? Math.round(100 * s.ok / s.n) : 0, over = c.due && c.due < today() && s.no;
        return `<button type="button" class="fe-ch${over ? ' over' : ''}" data-fe-a="ch:${esc(c.id)}"><div class="fe-cht"><b>${esc(c.title)}</b><span>${won(c.amt)}</span></div>
            <small>${c.due ? esc(dueText(c.due)) + ' · ' : ''}${esc(gradesText(c.grades))}${c.by ? ' · ' + esc(c.by) : ''}</small>
            <div class="fe-pg"><u style="width:${pct}%"></u></div>
            <div class="fe-chs"><span>낸 아이 <b>${s.ok}</b>/${s.n}</span>${s.no ? `<span class="no">미납 <b>${s.no}</b></span>` : '<span class="all">모두 냄 🎉</span>'}<span class="r">${won(s.got)} / ${won(s.all)}</span></div></button>`;
    }
    function kidEditor(k) {
        return `<div class="fe-ke"><div class="fe-kr2"><label class="fe-lb">낸 금액<input type="text" inputmode="numeric" maxlength="10" data-fe-k="amt" value="${esc(KE.amt)}"></label><label class="fe-lb">낸 날<input type="date" data-fe-k="d" value="${esc(KE.d)}"></label></div>
            <div class="hw-g">${HOW.map(h => `<button type="button" data-fe-a="khow:${h}" class="${KE.how === h ? 'on' : ''}">${h}</button>`).join('')}<button type="button" data-fe-a="kex" class="${KE.ex ? 'on' : ''}">면제</button></div>
            <div class="fe-kr2"><label class="fe-lb">낼 금액 <small>형제 할인 등</small><input type="text" inputmode="numeric" maxlength="10" data-fe-k="owe" value="${esc(KE.owe)}" placeholder="${esc(String(chById(KE.cid).amt))}"></label><label class="fe-lb">메모<input type="text" maxlength="60" data-fe-k="memo" value="${esc(KE.memo)}"></label></div>
            <div class="hw-btns">${k.st !== 'no' ? '<button type="button" class="del" data-fe-a="kclr">미납으로</button>' : ''}<button type="button" data-fe-a="kx">취소</button><button type="button" class="pri" data-fe-a="ksave">저장</button></div></div>`;
    }
    const kbusy = {};
    function chargeDetail(c) {
        const s = chStat(c), ks = (c.kids || []).filter(k => FIL === 'all' || (FIL === 'no' ? (k.st === 'no' || k.st === 'part') : (k.st === 'ok' || k.st === 'ex')));
        const rows = ks.map(k => {
            const kk = key(k.no, k.name), open = KE && KE.cid === c.id && KE.k === kk, b = kbusy[c.id + '|' + kk];
            const sub = k.st === 'ok' ? `${md(k.d)} · ${esc(k.how || '')}${k.owe !== c.amt ? ' · ' + won(k.owe) : ''}` : k.st === 'part' ? `${won(k.amt)} 냄 · 남은 ${won(k.owe - k.amt)}` : k.st === 'ex' ? (k.d ? md(k.d) + ' 면제 처리' : '') : (k.owe !== c.amt ? won(k.owe) : '');
            return `<div class="fe-kid st-${k.st}${open ? ' open' : ''}"><i>${esc(k.no || '-')}</i><span><b>${esc(k.name)}</b><small>${sub}${k.memo ? ' · ' + esc(k.memo) : ''}</small></span>
                ${k.st === 'ok' || k.st === 'ex' ? `<em>${ST[k.st][1]} ${ST[k.st][0]}</em>` : `<button type="button" class="fe-pay" data-fe-a="pay:${esc(kk)}"${b ? ' disabled' : ''}>${b ? '…' : '✓ 냈어요'}</button>`}
                <button type="button" class="fe-more" data-fe-a="kopen:${esc(kk)}" aria-label="자세히">⋯</button>${open ? kidEditor(k) : ''}</div>`;
        }).join('') || '<p class="rl-empty">해당하는 아이가 없어요.</p>';
        return `<button type="button" class="fe-back" data-fe-a="chx">‹ 회비 목록</button>
            <div class="hw-pc fe-chd"><div class="fe-cht"><b>${esc(c.title)}</b><span>${won(c.amt)}</span></div>
            <small>${c.due ? esc(dueText(c.due)) + ' · ' : ''}${esc(gradesText(c.grades))}${c.memo ? ' · ' + esc(c.memo) : ''}</small>
            <div class="fe-pg"><u style="width:${s.n ? Math.round(100 * s.ok / s.n) : 0}%"></u></div>
            <div class="fe-chs"><span>낸 아이 <b>${s.ok}</b>/${s.n}</span><span class="r">모인 돈 <b>${won(s.got)}</b> / ${won(s.all)}</span></div></div>
            <div class="rl-chips">${[['all', `전체 ${s.n}`], ['no', `미납 ${s.no}`], ['ok', `냈어요 ${s.ok}`]].map(x => `<button type="button" data-fe-a="fil:${x[0]}" class="${FIL === x[0] ? 'on' : ''}">${x[1]}</button>`).join('')}</div>
            <div class="fe-kids">${rows}</div>
            <div class="hw-btns">${s.no ? `<button type="button" data-fe-a="cpmiss:${esc(c.id)}">📋 미납 명단 복사</button>` : ''}<button type="button" data-fe-a="cpask:${esc(c.id)}">📋 입금 안내 글 복사</button></div>
            <div class="hw-btns"><button type="button" data-fe-a="ced:${esc(c.id)}">✏️ 고치기</button><button type="button" class="del" data-fe-a="cdel:${esc(c.id)}">🗑 지우기</button></div>`;
    }
    function duesTab() {
        if (ED) return chargeEditor();
        if (CH) { const c = chById(CH); if (c) return chargeDetail(c); CH = ''; }
        return `${D.sum ? sumHtml(D.sum) : ''}<button type="button" class="rl-go" data-fe-a="cnew">＋ 회비 걷기</button>${window.S3D && (D.charges || []).length ? S3D.go('menu', { tab: 'fee' }, '🧊 3D로 보기', 'w', '아이마다 동전 하나') : ''}
            ${(D.charges || []).map(chargeCard).join('') || '<p class="rl-empty" style="margin-top:12px">아직 걷는 회비가 없어요.</p>'}
            <p class="rl-tip" style="margin-top:10px">학부모는 🏠 오늘 탭에서 우리 아이 낼 돈 · 기한 · 입금 계좌만 봐요. 다른 집 납부는 안 보여요.</p>`;
    }
    function allRows() {   // 장부 + 회비로 들어온 돈(회비 · 달마다 한 줄)
        const R = (D.book || []).map(r => Object.assign({}, r, { act: 'een:' + r.id }));
        (D.dues || []).forEach(x => R.push({ d: x.last || x.m + '-01', io: 'in', cat: '회비', text: `회비 · ${x.title} (${x.n}명)`, amt: x.amt, ico: '💰', auto: 1, pub: true, act: 'ch:' + x.id }));
        return R.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
    }
    function entryEditor() {
        const C = EE.io === 'in' ? CAT_IN : CAT_OUT;
        return `<div class="hw-ed"><div class="hw-ph"><b>${EE.id ? '✏️ 장부 고치기' : EE.io === 'in' ? '＋ 수입 적기' : '＋ 지출 적기'}</b></div>
            <div class="hw-g"><button type="button" data-fe-a="eio:out" class="${EE.io === 'out' ? 'on' : ''}">➖ 지출</button><button type="button" data-fe-a="eio:in" class="${EE.io === 'in' ? 'on' : ''}">➕ 수입</button></div>
            <div class="hw-sub">분류</div><div class="hw-g">${C.map(x => `<button type="button" data-fe-a="ecat:${x[0]}" class="${EE.cat === x[0] ? 'on' : ''}">${x[1]} ${x[0]}</button>`).join('')}</div>
            <div class="fe-kr2"><label class="fe-lb">날짜<input type="date" data-fe-f="d" value="${esc(EE.d)}"></label><label class="fe-lb">금액<input type="text" inputmode="numeric" maxlength="10" data-fe-f="amt" value="${esc(EE.amt)}" placeholder="예: 120000"><small data-fe-hint="amt">${digits(EE.amt) ? '= ' + won(digits(EE.amt)) : ''}</small></label></div>
            <label class="fe-lb">내용<input type="text" maxlength="60" data-fe-f="text" value="${esc(EE.text)}" placeholder="${EE.io === 'in' ? '예: 지난해 남은 돈' : '예: 연습공 2박스'}"></label>
            <div class="hw-sub">학부모에게</div><div class="hw-g"><button type="button" data-fe-a="epub:1" class="${EE.pub ? 'on' : ''}">👀 공개</button><button type="button" data-fe-a="epub:0" class="${EE.pub ? '' : 'on'}">🔒 운영진만</button></div>
            <div class="hw-btns"><button type="button" data-fe-a="edx">취소</button><button type="button" class="pri" data-fe-a="esave"${EE.busy ? ' disabled' : ''}>${EE.busy ? '저장하는 중…' : '💾 저장'}</button></div>
            ${EE.id ? `<div class="hw-btns"><button type="button" class="del" data-fe-a="edel:${esc(EE.id)}">🗑 이 줄 지우기</button></div>` : ''}</div>`;
    }
    function bookTab() {
        if (EE) return entryEditor();
        const R = allRows(), y = today().slice(0, 4);
        const months = Array.from(new Set(R.map(r => r.d.slice(0, 7)))).sort().reverse();
        if (BM && months.indexOf(BM) === -1) BM = '';
        const L = BM ? R.filter(r => r.d.slice(0, 7) === BM) : R;
        const cats = {}; R.filter(r => r.io === 'out' && r.d.slice(0, 4) === y).forEach(r => { cats[r.cat || '기타'] = (cats[r.cat || '기타'] || 0) + r.amt; });
        const ck = Object.keys(cats).sort((a, b) => cats[b] - cats[a]), mx = Math.max(1, ...ck.map(k => cats[k]));
        return `${D.sum ? sumHtml(D.sum) : ''}
            <div class="hw-btns" style="margin-top:0"><button type="button" class="pri" data-fe-a="enew:out">＋ 지출 적기</button><button type="button" data-fe-a="enew:in">＋ 수입 적기</button></div>
            ${ck.length ? `<div class="hw-sub">${y}년 어디에 썼나</div><div class="fe-cats">${ck.map(k => `<div><span>${catIco('out', k)} ${esc(k)}</span><u><i style="width:${Math.round(100 * cats[k] / mx)}%"></i></u><b>${won(cats[k])}</b></div>`).join('')}</div>` : ''}
            ${months.length ? `<div class="rl-chips" style="margin-top:12px"><button type="button" data-fe-a="bm:" class="${BM ? '' : 'on'}">전체</button>${months.map(m => `<button type="button" data-fe-a="bm:${m}" class="${BM === m ? 'on' : ''}">${m.slice(0, 4) === y ? '' : m.slice(2, 4) + '년 '}${+m.slice(5)}월</button>`).join('')}</div>` : ''}
            <div class="fe-bl">${L.length ? bookList(L, true) : '<p class="rl-empty">아직 적은 게 없어요. 지난해 남은 돈은 「＋ 수입 적기 → 📦 이월」로 적어 주세요.</p>'}</div>
            ${L.length ? `<div class="hw-btns"><button type="button" data-fe-a="cpbook">📋 ${BM ? +BM.slice(5) + '월' : '이번 달'} 결산 글 복사</button></div>` : ''}
            <p class="rl-tip" style="margin-top:10px">🔒 운영진만으로 적은 줄은 학부모 화면에 안 나와요. 잔액은 ${D.cfg && D.cfg.showBal ? '학부모에게도 보여요' : '운영진만 봐요'} (🏦 계좌 탭에서 바꿈).</p>`;
    }
    function cfgTab() {
        if (!CF) { const c = D.cfg || {}; CF = { bank: c.bank || '', acct: c.acct || '', holder: c.holder || '', note: c.note || '', showBal: !!c.showBal }; }
        return `<div class="hw-ed"><div class="hw-ph"><b>🏦 입금 계좌 · 공개</b></div>
            <div class="fe-kr2"><label class="fe-lb">은행<input type="text" maxlength="20" data-fe-c="bank" value="${esc(CF.bank)}" placeholder="예: 부산은행"></label><label class="fe-lb">예금주<input type="text" maxlength="20" data-fe-c="holder" value="${esc(CF.holder)}" placeholder="예: 대연초야구부"></label></div>
            <label class="fe-lb">계좌번호<input type="text" inputmode="numeric" maxlength="30" data-fe-c="acct" value="${esc(CF.acct)}" placeholder="숫자와 - 만"></label>
            <label class="fe-lb">안내 한 줄 <small>(안 적어도 돼요)</small><input type="text" maxlength="80" data-fe-c="note" value="${esc(CF.note)}" placeholder="예: 입금자명은 아이 이름으로 해 주세요"></label>
            <div class="hw-sub">학부모 「팀 살림」에 잔액 · 올해 합계 보이기</div>
            <div class="hw-g"><button type="button" data-fe-a="cfbal:1" class="${CF.showBal ? 'on' : ''}">보이기</button><button type="button" data-fe-a="cfbal:0" class="${CF.showBal ? '' : 'on'}">운영진만</button></div>
            <p class="rl-tip" style="margin-top:12px">계좌는 로그인한 학부모에게만 보여요(손님 코드는 안 보임). 공개 저장소에는 올라가지 않아요.</p>
            <div class="hw-btns"><button type="button" class="pri" data-fe-a="cfsave"${CF.busy ? ' disabled' : ''}>${CF.busy ? '저장하는 중…' : '💾 저장'}</button></div></div>`;
    }
    function drawAdm() {
        const el = document.getElementById('feAdm'); if (!el) return;
        let body;
        if (oldServer) body = '<p class="rl-empty">회비 · 장부는 서버 업데이트(v2.74.0) 뒤에 열려요.</p>';
        else if (!D) body = bad ? netFailHtml('회비 · 장부를 못 불러왔캉…', bad, 'FEE.retry()') : '<p class="rl-empty">불러오는 중…</p>';
        else if (!D.full) body = '<p class="rl-empty">회비 · 장부는 총무님 · 대표님 · 개발자만 볼 수 있어요.</p>';
        else body = TAB === 'book' ? bookTab() : TAB === 'cfg' ? cfgTab() : duesTab();
        const sy = el.querySelector('.rl-list') ? el.querySelector('.rl-list').scrollTop : 0;
        el.innerHTML = `<div class="rl-top"><button type="button" data-fe-a="x" aria-label="닫기">✕</button><b>💰 회비 · 장부</b><small>총무님 · 대표님 · 개발자만</small></div>
            <div class="rl-bar fe-tabs">${[['dues', '💰 회비'], ['book', '📒 장부'], ['cfg', '🏦 계좌']].map(x => `<button type="button" data-fe-a="tab:${x[0]}" class="${TAB === x[0] ? 'on' : ''}">${x[1]}</button>`).join('')}</div>
            <div class="rl-list">${body}</div>`;
        if (sy && (KE || CH)) el.querySelector('.rl-list').scrollTop = sy;
    }
    function admInput(e) {
        const t = e.target; if (!t.dataset) return;
        if (t.dataset.feF) { const o = ED || EE; if (!o) return; o[t.dataset.feF] = t.value; const h = t.parentNode && t.parentNode.querySelector('[data-fe-hint]'); if (h) h.textContent = digits(t.value) ? '= ' + won(digits(t.value)) : ''; }
        else if (t.dataset.feK && KE) KE[t.dataset.feK] = t.value;
        else if (t.dataset.feC && CF) CF[t.dataset.feC] = t.value;
    }
    function kidOf(cid, kk) { const c = chById(cid); return c ? (c.kids || []).find(k => key(k.no, k.name) === kk) || null : null; }
    function sendPay(cid, k, q) {
        const kk = key(k.no, k.name), bk = cid + '|' + kk;
        if (kbusy[bk]) return; kbusy[bk] = 1; drawAdm();
        const qs = Object.keys(q).map(x => `&${x}=${encodeURIComponent(q[x])}`).join('');
        getJ(`action=feePay&cid=${encodeURIComponent(cid)}&no=${Number(k.no) || 0}&name=${encodeURIComponent(k.name)}${qs}`).then(rj => {
            delete kbusy[bk];
            if (!rj || rj.result !== 'success') throw new Error((rj && rj.message) || '저장하지 못했어요');
            const c = chById(cid);
            if (c && rj.kid) { const i = c.kids.findIndex(x => key(x.no, x.name) === kk); if (i !== -1) c.kids[i] = rj.kid; }
            if (KE && KE.k === kk) KE = null;
            drawAdm(); softRefresh();
        }).catch(e => { delete kbusy[bk]; drawAdm(); note('fail', '저장하지 못했캉', netMsg(e)); at = 0; fetchFee(true); });
    }
    let lastHow = '계좌';
    function missText(c) {
        const L = (c.kids || []).filter(k => k.st === 'no' || k.st === 'part');
        return `💰 ${c.title} (${won(c.amt)})\n아직 확인 안 된 가정이 있어요 (${L.length}명)\n${L.map(k => (k.no ? k.no + ' ' : '') + k.name + (k.st === 'part' ? ` (남은 ${won(k.owe - k.amt)})` : '')).join(', ')}\n${c.due ? dueText(c.due).replace(/ · D-\d+/, '') + ' ' : ''}입금 부탁드려요 🙏${D.cfg && D.cfg.acct ? `\n${D.cfg.bank} ${D.cfg.acct}${D.cfg.holder ? ' ' + D.cfg.holder : ''}` : ''}`;
    }
    function askText(c) {
        return `💰 [회비 안내] ${c.title}\n· 아이 한 명 ${won(c.amt)} · ${gradesText(c.grades)}${c.due ? `\n· ${md(c.due)}까지` : ''}${c.memo ? `\n· ${c.memo}` : ''}${D.cfg && D.cfg.acct ? `\n· ${D.cfg.bank} ${D.cfg.acct}${D.cfg.holder ? ' (' + D.cfg.holder + ')' : ''}` : ''}${D.cfg && D.cfg.note ? `\n· ${D.cfg.note}` : ''}\n부캉이앱 🏠 오늘 탭에서 우리 집 낼 돈을 볼 수 있어요.`;
    }
    function bookText() {
        const m = BM || today().slice(0, 7), L = allRows().filter(r => r.d.slice(0, 7) === m && r.pub !== false);
        const i = L.filter(r => r.io === 'in'), o = L.filter(r => r.io === 'out');
        const si = i.reduce((s, r) => s + r.amt, 0), so = o.reduce((s, r) => s + r.amt, 0);
        return `📒 대연초 야구부 ${+m.slice(5)}월 살림\n[들어온 돈] ${won(si)}\n${i.map(r => `· ${md(r.d)} ${r.text || r.cat} ${won(r.amt)}`).join('\n') || '· 없음'}\n[쓴 돈] ${won(so)}\n${o.map(r => `· ${md(r.d)} ${r.text || r.cat} ${won(r.amt)}`).join('\n') || '· 없음'}${D.sum ? `\n지금 잔액 ${won(D.sum.bal)}` : ''}`;
    }
    async function admClick(e) {
        const b = e.target.closest('[data-fe-a]'); if (!b) return;
        const s = b.dataset.feA, ix = s.indexOf(':'), a = ix === -1 ? s : s.slice(0, ix), v = ix === -1 ? '' : s.slice(ix + 1);
        if (a === 'x') { closeAdm(); return; }
        if (a === 'tab') { TAB = v; ED = EE = KE = null; CF = null; drawAdm(); return; }
        if (a === 'cnew') { edCharge(null); drawAdm(); return; }
        if (a === 'ch') { TAB = 'dues'; CH = v; ED = EE = KE = null; FIL = 'all'; drawAdm(); return; }
        if (a === 'chx') { CH = ''; KE = null; drawAdm(); return; }
        if (a === 'edx') { ED = EE = null; drawAdm(); return; }
        if (a === 'fil') { FIL = v; KE = null; drawAdm(); return; }
        if (a === 'bm') { BM = v; drawAdm(); return; }
        if (a === 'cpmiss' || a === 'cpask') { const c = chById(v); if (!c) return; try { copyText(a === 'cpmiss' ? missText(c) : askText(c), a === 'cpmiss' ? '미납 명단 복사했캉! 📋' : '입금 안내 글 복사했캉! 📋', '단톡방에 붙여넣기 하세요'); } catch (er) {} return; }
        if (a === 'cpbook') { try { copyText(bookText(), '결산 글 복사했캉! 📋', '🔒 운영진만 줄은 빠져요'); } catch (er) {} return; }
        // 아이 줄
        if (a === 'pay') { const k = kidOf(CH, v); if (!k) return; sendPay(CH, k, { amt: k.owe, d: today(), how: lastHow, owe: k.owe !== chById(CH).amt ? k.owe : '', memo: k.memo || '' }); return; }
        if (a === 'kopen') { const k = kidOf(CH, v); if (!k) return; if (KE && KE.k === v) { KE = null; drawAdm(); return; } KE = { cid: CH, k: v, amt: String(k.amt || (k.st === 'no' ? k.owe : 0) || ''), d: k.d || today(), how: k.how || lastHow, ex: k.ex, owe: k.owe !== chById(CH).amt ? String(k.owe) : '', memo: k.memo || '' }; drawAdm(); return; }
        if (a === 'kx') { KE = null; drawAdm(); return; }
        if (a === 'khow') { if (KE) { KE.how = v; lastHow = v; } drawAdm(); return; }
        if (a === 'kex') { if (KE) KE.ex = !KE.ex; drawAdm(); return; }
        if (a === 'kclr' || a === 'ksave') {
            if (!KE) return; const k = kidOf(KE.cid, KE.k); if (!k) return;
            if (a === 'kclr') { sendPay(KE.cid, k, { clear: 1 }); return; }
            if (!KE.ex && !digits(KE.amt) && !digits(KE.owe)) { note('info', '낸 금액을 적어 주캉', '안 냈으면 「미납으로」를 눌러요'); return; }
            sendPay(KE.cid, k, { amt: digits(KE.amt), d: KE.d || today(), how: KE.how, ex: KE.ex ? 1 : 0, owe: digits(KE.owe) || '', memo: KE.memo || '' }); return;
        }
        // 회비 만들기 · 고치기 · 지우기
        if (a === 'ced') { const c = chById(v); if (c) { edCharge(c); drawAdm(); } return; }
        if (a === 'cdel') {
            const c = chById(v); if (!c) return;
            if ((c.kids || []).some(k => k.amt > 0)) { note('info', '낸 돈이 있어서 못 지우캉', '잘못 만든 거면 아이 줄 「⋯ → 미납으로」를 먼저 해 주세요'); return; }
            let yes = true; try { yes = await bkConfirm('이 회비를 지울까캉?', { sub: `「${c.title}」 · 학부모 화면에서도 사라져요`, ok: '지우기', danger: true }); } catch (er) {}
            if (!yes) return;
            const why = await saveThenRead({ action: 'saveFee', delCharge: v }, reload);
            if (why) { saveWhyNote(why); return; }
            if (chById(v)) note('fail', '지우지 못했캉', '잠시 후 다시 해 주세요'); else { note('done', '회비를 지웠캉'); CH = ''; }
            drawAdm(); return;
        }
        if (ED) {
            if (a === 'ctpl') { const mo = +today().slice(5, 7); ED.title = [`${mo}월 회비`, '대회 참가비', '유니폼비', '간식비', '차량비', '동계 훈련비'][+v]; drawAdm(); return; }
            if (a === 'camt') { ED.amt = v; drawAdm(); return; }
            if (a === 'cg') { if (v === '전체') ED.grades = []; else { const i = ED.grades.indexOf(v); if (i === -1) ED.grades.push(v); else ED.grades.splice(i, 1); } drawAdm(); return; }
            if (a === 'csave') {
                const title = String(ED.title || '').trim(), amt = digits(ED.amt);
                if (!title) { note('info', '항목 이름을 적어 주캉'); return; }
                if (!amt) { note('info', '금액을 적어 주캉'); return; }
                const charge = { id: ED.id, title, amt, due: ED.due || '', grades: ED.grades.length ? ED.grades.slice().sort().reverse().join(',') : '전체', memo: String(ED.memo || '').trim() };
                ED.busy = true; drawAdm();
                const why = await saveThenRead({ action: 'saveFee', charge }, reload);
                if (why) { if (ED) ED.busy = false; saveWhyNote(why); drawAdm(); return; }
                const hit = ((D && D.charges) || []).find(x => (charge.id ? x.id === charge.id : true) && x.title === srvText(title, 40) && x.amt === amt);
                if (!hit) { if (ED) ED.busy = false; note('fail', '저장하지 못했캉', '인터넷을 확인하고 다시 눌러 주세요'); drawAdm(); return; }
                ED = null; CH = hit.id; FIL = 'all';
                note('done', charge.id ? '회비를 고쳤캉' : '회비를 걷기 시작했캉! 💰', charge.id ? '' : '「입금 안내 글 복사」로 단톡방에도 알려 주세요', { ms: 3200 });
                drawAdm(); return;
            }
        }
        // 장부
        if (a === 'enew') { EE = { id: '', io: v, d: today(), cat: v === 'in' ? '이월' : '장비', text: '', amt: '', pub: true }; drawAdm(); return; }
        if (a === 'een') { const r = (D.book || []).find(x => x.id === v); if (r) { EE = { id: r.id, io: r.io, d: r.d, cat: r.cat, text: r.text, amt: String(r.amt), pub: r.pub }; drawAdm(); } return; }
        if (EE) {
            if (a === 'eio') { EE.io = v; EE.cat = v === 'in' ? '이월' : '장비'; drawAdm(); return; }
            if (a === 'ecat') { EE.cat = v; drawAdm(); return; }
            if (a === 'epub') { EE.pub = v === '1'; drawAdm(); return; }
            if (a === 'edel') {
                let yes = true; try { yes = await bkConfirm('이 줄을 지울까캉?', { sub: `${md(EE.d)} ${EE.text || EE.cat} ${won(digits(EE.amt))}`, ok: '지우기', danger: true }); } catch (er) {}
                if (!yes) return;
                const why = await saveThenRead({ action: 'saveFee', delEntry: v }, reload);
                if (why) { saveWhyNote(why); return; }
                if ((D.book || []).some(x => x.id === v)) note('fail', '지우지 못했캉', '잠시 후 다시 해 주세요'); else { note('done', '장부 줄을 지웠캉'); EE = null; }
                drawAdm(); return;
            }
            if (a === 'esave') {
                const amt = digits(EE.amt), text = String(EE.text || '').trim();
                if (!EE.d) { note('info', '날짜를 골라 주캉'); return; }
                if (!amt) { note('info', '금액을 적어 주캉'); return; }
                const entry = { id: EE.id, d: EE.d, io: EE.io, cat: EE.cat, text, amt, pub: !!EE.pub };
                EE.busy = true; drawAdm();
                const why = await saveThenRead({ action: 'saveFee', entry }, reload);
                if (why) { if (EE) EE.busy = false; saveWhyNote(why); drawAdm(); return; }
                const hit = ((D && D.book) || []).find(x => (entry.id ? x.id === entry.id : true) && x.d === entry.d && x.amt === amt && x.text === srvText(text, 60) && x.io === entry.io);
                if (!hit) { if (EE) EE.busy = false; note('fail', '저장하지 못했캉', '인터넷을 확인하고 다시 눌러 주세요'); drawAdm(); return; }
                const io = entry.io; EE = null; BM = '';
                note('done', io === 'in' ? '수입을 적었캉 ➕' : '지출을 적었캉 ➖', `${won(amt)}${entry.pub ? '' : ' · 🔒 운영진만'}`);
                drawAdm(); return;
            }
        }
        // 계좌
        if (a === 'cfbal') { if (CF) CF.showBal = v === '1'; drawAdm(); return; }
        if (a === 'cfsave' && CF) {
            const cfg = { bank: String(CF.bank || '').trim(), acct: String(CF.acct || '').replace(/[^0-9\- ]/g, '').trim(), holder: String(CF.holder || '').trim(), note: String(CF.note || '').trim(), showBal: !!CF.showBal };
            CF.busy = true; drawAdm();
            const why = await saveThenRead({ action: 'saveFee', cfg }, reload);
            if (why) { if (CF) CF.busy = false; saveWhyNote(why); drawAdm(); return; }
            const c = (D && D.cfg) || {};
            if (c.acct !== cfg.acct || c.bank !== cfg.bank || !!c.showBal !== cfg.showBal) { if (CF) CF.busy = false; note('fail', '저장하지 못했캉', '인터넷을 확인하고 다시 눌러 주세요'); drawAdm(); return; }
            CF = null; note('done', '계좌를 저장했캉 🏦', cfg.showBal ? '학부모도 잔액을 봐요' : '잔액은 운영진만 봐요'); drawAdm();
        }
    }

    function reg() {
        let ok = true;
        if (window.TD && TD.addSource && TD.addCard) { TD.addSource(todayRows); TD.addCard(cardHtml); } else ok = false;
        return ok;
    }
    if (!reg()) document.addEventListener('DOMContentLoaded', reg);
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#todaySection .fe-card')) cardClick(e); });
    window.FEE = { retry, openAdm, closeAdm, admOpen, openMine, closeMine, mineOpen, isOpen: () => admOpen() || mineOpen(), closeTop, refresh: () => { at = 0; return fetchFee(true); }, todayRows, _d: () => D };
})();
