// ==========================================================
// 👥 선수 · 가족 관리 (v2.239.0 · D41-01 · 하코 12-19 「구글 시트는 DB, 모든 기능은 관리 탭에서」 · 서버 v2.79.0)
//   · 관리 탭 「👥 선수 · 가족」 → 전체 화면: 확인 기다리는 새 보호자 · 선수 찾기 · 학년 칸 · 선수 명단(숨긴 선수 포함) · 최근 변경 기록
//   · 선수를 누르면 아래 창: 정보(이름 · 학년 · 포지션 · 투타 · 생년월일 · 명단에 보이기 · 사진 공개 · 배번이 빈 선수의 첫 배번)
//                           보호자(아버님 · 어머님 · 기타 · 학생 번호 확인 · 고치기 · 지우기 + 통학 같은 연락망 다른 칸) · 배번(🔢 배번 관리로)
//   · ＋ 신입: 이름 · 학년 · 생년월일(보호자 최초 등록 본인 확인용) · 배번(없어도 됨) · 포지션 · 투타
//   · 그만둔 선수는 지우지 않고 「명단에 보이기」를 끔 (되돌릴 수 있게) · 바꾼 것은 시트 「명단변경기록」 탭에 남음
//   · 슈퍼관리자(대표님 · 개발자) 설정 FAM_CFG: 정보 고치는 분 · 보호자 번호 고치는 분 · 신입 추가 켜기/끄기
//   · 서버: GET famAdmin · GET famSave (잠금 안에서 쓰고 새 내용을 답에 실어 보냄 → 다시 받을 필요 없음)
//   · index.html 의 apiGetUrl · apiGetJson · escapeHtml · bkNotify · currentRole · loadGoogleSheetData · JN(배번 관리) 사용
// ==========================================================
(function () {
    'use strict';
    const VIEW = ['dev', 'super', 'sub', 'general', 'vsuper', 'vgeneral'];
    const TOP = ['dev', 'super'];
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const note = (st, t, sub, o) => { try { bkNotify(st, t, sub, o); } catch (e) {} };
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const nsp = s => String(s || '').replace(/\s+/g, '');
    const staffG = g => /감독|코치|지도자/.test(String(g || ''));
    const gradeTxt = g => { g = String(g || '').trim(); return /^\d+$/.test(g) ? g + '학년' : g; };
    const gradeNo = g => { const d = String(g || '').replace(/[^0-9]/g, ''); return d.length === 1 ? d : ''; };
    const getJ = params => (typeof apiGetJson === 'function' ? apiGetJson(params) : fetch(apiGetUrl(params), { cache: 'no-store' }).then(r => r.json()));
    const qs = o => Object.keys(o).filter(k => o[k] !== undefined && o[k] !== null).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(o[k])).join('&');
    const fmtPhone = v => { const d = String(v || '').replace(/[^0-9]/g, ''); return d.length === 11 ? d.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3') : d.length === 10 ? d.replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3') : String(v || ''); };
    const LV = { top: '대표님 · 개발자', gen: '+ 총무님', admin: '+ 총무님 · 코치진' };
    const POS = ['투수', '포수', '1루수', '2루수', '3루수', '유격수', '내야수', '외야수'];
    const BT = ['우투우타', '우투좌타', '좌투좌타', '좌투우타', '우투양타'];

    // ---------- 데이터 ----------
    let D = null;               // famAdmin 답 { can, cfg, dup, players, cols, fam:{slots,has,extra,rows}, log }
    let oldServer = false, loading = false;
    let F = '전체', Q = '', allLog = false;
    let S = null;               // 아래 창 { kind:'p'|'add', p, tab, f:{...}, edit:{slot→값}, busy }
    function fetchAll() {
        if (loading) return Promise.resolve(D);
        loading = true; draw();
        return getJ('action=famAdmin').then(r => {
            if (r && r.result === 'success' && Array.isArray(r.players)) { D = r; oldServer = false; setPend(); }
            else if (r && r.result === 'error' && r.message) D = { err: r.message };
            else oldServer = true;   // 서버가 아직 이 기능을 모름 (v2.79.0 전)
            return D;
        }).catch(e => { if (!D) D = { err: netMsg(e) }; return D; }).finally(() => { loading = false; if (!typingIn('faAdm')) draw(); });   // 이름을 찾거나 고치는 중에 답이 오면 그대로 둠 (키보드가 사라지지 않게)
    }
    function retry() { D = null; fetchAll(); }
    // 선수 ↔ 연락망 줄 (서버 famContactRow 와 같은 규칙: 배번이 둘 다 있으면 배번 + 이름, 한쪽이 비었으면 이름)
    function famOf(p) {
        const rows = (D && D.fam && D.fam.rows) || [], nm = nsp(p.name), no = Number(p.no) || 0;
        let loose = null;
        for (const r of rows) {
            if (nsp(r.name) !== nm) continue;
            const cNo = Number(r.no) || 0;
            if (no > 0 && cNo > 0) { if (cNo === no) return r; continue; }
            if (!loose) loose = r;
        }
        return loose;
    }
    const famCount = r => (r && r.s ? r.s.filter(x => x && x[0]).length : 0);
    const famPendList = () => {
        const out = []; if (!(D && D.fam)) return out;
        (D.fam.rows || []).forEach(r => (r.s || []).forEach((x, i) => { if (x && x[0] && x[1]) out.push({ r, i, v: x[0] }); }));
        return out;
    };
    function setPend() {   // 관리 탭 「한눈에 보기」 · 메뉴 배지에 쓰는 수 (bootstrap famPend 보다 새것)
        if (!(D && D.fam)) return;
        try { window.FAM_PEND = famPendList().length; if (typeof renderAdmTodo === 'function') renderAdmTodo(); if (window.ADM && ADM.badge) ADM.badge(); } catch (e) {}
    }

    // ---------- 화면 ----------
    const isOpen = () => { const el = document.getElementById('faAdm'); return !!(el && !el.hidden); };
    const sheetOpen = () => !!S;
    function open(opt) {
        if (VIEW.indexOf(role()) === -1) return;
        let el = document.getElementById('faAdm');
        if (!el) {
            el = document.createElement('div'); el.id = 'faAdm'; el.className = 'rl-sheet jn-adm fa-adm'; document.body.appendChild(el);
            el.addEventListener('click', onClick);
            el.addEventListener('input', onInput);
            el.addEventListener('change', onInput);
        }
        S = null; allLog = false; Q = ''; if (opt && opt.filter) F = opt.filter;
        el.hidden = false; document.body.classList.add('rl-open');
        draw();
        fetchAll();
    }
    function close() { const el = document.getElementById('faAdm'); if (el) el.hidden = true; S = null; document.body.classList.remove('rl-open'); }
    function closeSheet() { S = null; draw(); }
    function closeTop() { if (S) { if (!S.busy) closeSheet(); } else close(); }

    function roster() {
        const P = (D && D.players) || [];
        return P.slice().sort((a, b) => (staffG(a.grade) - staffG(b.grade)) || ((Number(gradeNo(b.grade)) || 0) - (Number(gradeNo(a.grade)) || 0)) || ((Number(a.no) || 999) - (Number(b.no) || 999)) || String(a.name).localeCompare(String(b.name), 'ko'));
    }
    function filters(R) {
        const g = {}; R.forEach(p => { const k = staffG(p.grade) ? '지도자' : gradeNo(p.grade); if (k) g[k] = 1; });
        const ks = Object.keys(g).filter(k => k !== '지도자').sort((a, b) => b - a);
        const out = ['전체'].concat(ks, g['지도자'] ? ['지도자'] : []);
        if (R.some(p => !p.vis)) out.push('숨김');
        if (D && D.fam && R.some(p => !staffG(p.grade) && !famCount(famOf(p)))) out.push('번호 없음');
        return out;
    }
    function inF(p) {
        if (Q) { const q = nsp(Q), qd = Q.replace(/[^0-9]/g, ''); const r = famOf(p);
            const hit = nsp(p.name).indexOf(q) !== -1 || String(p.no) === Q.trim() || (qd.length >= 4 && r && (r.s || []).some(x => x && String(x[0]).replace(/[^0-9]/g, '').indexOf(qd) !== -1));
            if (!hit) return false; }
        if (F === '전체') return true;
        if (F === '숨김') return !p.vis;
        if (F === '번호 없음') return !staffG(p.grade) && !famCount(famOf(p));
        if (F === '지도자') return staffG(p.grade);
        return !staffG(p.grade) && gradeNo(p.grade) === F;
    }
    function tileHtml(p, i) {
        const r = D.fam ? famOf(p) : null, n = famCount(r), pend = r && (r.s || []).some(x => x && x[0] && x[1]);
        const chips = [];
        if (!p.vis) chips.push('<span class="fa-tag g">숨김</span>');
        if (pend) chips.push('<span class="fa-tag y">확인 대기</span>');
        if (D.fam && !staffG(p.grade)) chips.push(n ? `<span class="fa-tag">보호자 ${n}</span>` : '<span class="fa-tag r">번호 없음</span>');
        if (!(Number(p.no) > 0) && !staffG(p.grade)) chips.push('<span class="fa-tag r">배번 없음</span>');
        return `<button type="button" class="jn-pl fa-pl${p.vis ? '' : ' hid'}" data-fa="p:${i}"><span class="jn-no">${esc(p.no || '-')}</span><span class="nm">${esc(p.name)}<small>${esc(gradeTxt(p.grade))}${p.pos && p.pos !== '-' ? ' · ' + esc(p.pos) : ''}</small></span><span class="fa-tags">${chips.join('')}</span></button>`;
    }
    function logHtml() {
        const rows = (D && D.log) || []; if (!rows.length) return '<p class="jn-empty">아직 앱에서 바꾼 기록이 없어요.</p>';
        const show = allLog ? rows : rows.slice(0, 5);
        return `<div class="jn-log">${show.map(x => `<div class="jn-lg"><span class="d">${esc(String(x.at || '').slice(5, 10))}</span><span class="w">${esc(x.op)} · ${esc(x.name || '설정')}${x.no ? ' ' + esc(x.no) + '번' : ''}<small>${esc(x.what)}</small></span><span class="by">${esc(x.by)}</span></div>`).join('')}</div>${rows.length > 5 ? `<button type="button" class="jn-more" data-fa="more">${allLog ? '▲ 접기' : `▼ 최근 ${rows.length}건 보기`}</button>` : ''}`;
    }
    function pendHtml() {
        const L = famPendList(); if (!L.length) return '';
        const can = D.can && D.can.fam, slots = D.fam.slots || [];
        return `<div class="jn-card fa-pend"><div class="jn-h">🟨 확인 기다리는 새 보호자 <span class="fa-badge">${L.length}</span><small>보호자가 앱에서 처음 등록한 번호예요</small></div>
            ${L.map(x => { const k = `${x.r.no}|${x.r.name}|${slots[x.i]}`; return `<div class="fa-pr"><div class="w"><b>${esc(x.r.name)} ${esc(slots[x.i])}</b><span>${esc(fmtPhone(x.v))} · ${esc(gradeTxt(x.r.grade))}${x.r.no ? ' · ' + esc(x.r.no) + '번' : ''}</span></div>${can ? `<button type="button" class="fa-btn ok" data-fa="cf:${esc(k)}">확인</button><button type="button" class="fa-btn gh" data-fa="rj:${esc(k)}">지우기</button>` : ''}</div>`; }).join('')}
            <p class="fa-tip">「확인」을 누르면 시트의 노란 칸이 저절로 풀리고, 그 보호자도 사진 · 정보를 고칠 수 있어요. 모르는 번호면 「지우기」.${can ? '' : ' (확인은 ' + esc(LV[D.cfg.fam] ? (D.cfg.fam === 'top' ? '대표님 · 개발자' : '대표님 · 총무님 · 개발자') : '') + '만 할 수 있어요)'}</p></div>`;
    }
    function cfgHtml() {
        if (!(D.can && D.can.cfg)) return '';
        const c = D.cfg || {};
        const seg = (k, opts) => `<div class="jn-seg">${opts.map(([v, t]) => `<button type="button" data-fa="cfg:${k}:${v}" class="${String(c[k]) === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
        return `<div class="jn-card"><div class="jn-h">⚙ 슈퍼관리자 설정 <small>대표님 · 개발자만 보여요</small></div><div class="jn-cfg">
            <div class="jn-cr"><span>선수 정보 고치기 · 신입 추가<small>이름 · 학년 · 포지션 · 숨기기 · 첫 배번</small></span>${seg('edit', [['top', '대표님 · 개발자'], ['gen', '+ 총무님'], ['admin', '+ 코치진']])}</div>
            <div class="jn-cr"><span>보호자 번호 확인 · 고치기<small>비상연락망을 볼 수 있는 분 중에서</small></span>${seg('fam', [['top', '대표님 · 개발자'], ['gen', '+ 총무님']])}</div>
            <div class="jn-cr"><span>신입 추가<small>끄면 명단에 새 선수를 넣을 수 없어요</small></span>${seg('add', [['true', '켜기'], ['false', '끄기']])}</div>
        </div></div>`;
    }
    function draw() {
        const el = document.getElementById('faAdm'); if (!el || el.hidden) return;
        let body;
        if (oldServer) body = '<p class="rl-empty">선수 · 가족 관리는 서버 업데이트(v2.79.0) 뒤에 열려요.</p>';
        else if (!D) body = '<p class="rl-empty">불러오는 중…</p>';
        else if (D.err) body = netFailHtml('선수 · 가족 정보를 못 불러왔캉…', D.err, 'FAM.retry()');
        else {
            const R = roster(), FS = filters(R); if (FS.indexOf(F) === -1) F = '전체';
            const L = R.filter(inF), can = D.can || {};
            body = `${pendHtml()}
            <div class="jn-card"><div class="jn-h">선수 명단 <small>${R.length}명${R.some(p => !p.vis) ? ` · 숨김 ${R.filter(p => !p.vis).length}` : ''} · ${can.edit ? '고칠 선수를 누르세요' : '누르면 정보를 봐요'}</small></div>
                <div class="fa-tools"><input id="faQ" type="search" placeholder="🔍 이름 · 배번${D.fam ? ' · 보호자 번호 4자리' : ''}" value="${esc(Q)}" autocomplete="off">${can.add ? '<button type="button" class="fa-btn red" data-fa="add">＋ 신입</button>' : ''}</div>
                <div class="jn-flt">${FS.map(k => `<button type="button" data-fa="f:${esc(k)}" class="${k === F ? 'on' : ''}">${esc(/^\d$/.test(k) ? k + '학년' : k)}</button>`).join('')}</div>
                <div class="jn-list" id="faList">${L.map(p => tileHtml(p, R.indexOf(p))).join('') || '<p class="jn-empty">맞는 선수가 없어요.</p>'}</div>
            </div>
            <div class="jn-card"><div class="jn-h">최근 바꾼 것 <small>시트 「명단변경기록」 탭에도 남아요</small></div>${logHtml()}</div>
            ${cfgHtml()}
            <p class="fa-tip">시트를 직접 고치지 않아도 돼요. 시트는 기록 창고라서, 문제가 생겼을 때 확인할 때만 열어 보세요.</p>`;
        }
        const c = (D && D.cfg) || {};
        el.innerHTML = `<div class="rl-top"><button type="button" data-fa="x" aria-label="닫기">✕</button><b>👥 선수 · 가족 관리</b><small>${loading && D ? '새로 불러오는 중…' : (c.edit ? '고치기: ' + esc(c.edit === 'top' ? '대표님 · 개발자' : c.edit === 'gen' ? '대표님 · 총무님' : '운영진') : '')}</small></div><div class="rl-list">${body}</div>${S ? sheetHtml() : ''}`;
    }
    function redrawList() {   // 찾기 글자를 칠 때는 목록만 (입력 칸이 다시 그려지면 자판이 닫힘)
        const box = document.getElementById('faList'); if (!box || !D || !D.players) return;
        const R = roster(), L = R.filter(inF);
        box.innerHTML = L.map(p => tileHtml(p, R.indexOf(p))).join('') || '<p class="jn-empty">맞는 선수가 없어요.</p>';
    }

    // ---------- 아래 창 ----------
    function openPlayer(p, tab) {
        S = { kind: 'p', p, tab: tab || 'info', f: { name: p.name, grade: p.grade, pos: p.pos === '-' ? '' : p.pos, bt: p.bt === '-' ? '' : p.bt, birth: p.birth || '', vis: p.vis, photo: p.photo, newNo: '' }, edit: {}, busy: false };
        draw();
    }
    function fieldsHtml(f, isAdd, can) {
        const dis = (!can || S.busy) ? ' disabled' : '';
        const cols = (D && D.cols) || {};
        const gradeOpts = ['1', '2', '3', '4', '5', '6'].map(g => `<button type="button" data-fa="g:${g}" class="${gradeNo(f.grade) === g && !staffG(f.grade) ? 'on' : ''}"${dis}>${g}학년</button>`).join('') + ['감독', '코치'].map(g => `<button type="button" data-fa="g:${g}" class="${f.grade === g ? 'on' : ''}"${dis}>${g}</button>`).join('');
        return `<div class="fa-form">
            <label>이름<input data-ff="name" type="text" maxlength="30" value="${esc(f.name)}"${dis}></label>
            ${!isAdd && nsp(f.name) !== nsp(S.p.name) ? '<div class="jn-warn">이름을 바꾸면 예전 경기 기록 · 출석은 옛 이름으로 남아요. 오타를 고칠 때만 바꿔 주세요.</div>' : ''}
            <label>학년 · 구분</label><div class="jn-seg fa-wrap">${gradeOpts}</div>
            ${cols.pos !== false ? `<label>포지션<input data-ff="pos" type="text" maxlength="20" list="faPosL" value="${esc(f.pos)}" placeholder="예: 투수, 내야수"${dis}></label><datalist id="faPosL">${POS.map(x => `<option value="${x}">`).join('')}</datalist>` : ''}
            ${cols.bt !== false ? `<label>투타<input data-ff="bt" type="text" maxlength="10" list="faBtL" value="${esc(f.bt)}" placeholder="예: 우투우타"${dis}></label><datalist id="faBtL">${BT.map(x => `<option value="${x}">`).join('')}</datalist>` : ''}
            ${cols.birth !== false ? `<label>생년월일${isAdd ? ' <em>보호자가 처음 등록할 때 본인 확인에 써요</em>' : ''}<input data-ff="birth" type="text" inputmode="numeric" maxlength="10" value="${esc(f.birth)}" placeholder="예: 2016-03-04"${dis}></label>` : ''}
            ${isAdd || !(Number(S.p.no) > 0) ? `<label>${isAdd ? '배번 <em>없으면 비워 두세요</em>' : '첫 배번 <em>배번이 아직 없는 선수예요</em>'}<input data-ff="newNo" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="${esc(f.newNo)}" placeholder="1~999"${dis}></label><div id="faNoChk">${noCheck(f.newNo)}</div>` : ''}
            ${!isAdd && cols.vis !== false ? `<div class="fa-tg"><div>명단에 보이기<small>끄면 학부모 화면에서 숨겨요 (그만둔 선수 · 지우지 않음)</small></div><button type="button" class="fa-sw${f.vis ? ' on' : ''}" data-fa="tg:vis" role="switch" aria-checked="${f.vis}"${dis}></button></div>` : ''}
            ${cols.photo !== false ? `<div class="fa-tg"><div>사진 공개<small>끄면 운영진만 사진을 봐요</small></div><button type="button" class="fa-sw${f.photo ? ' on' : ''}" data-fa="tg:photo" role="switch" aria-checked="${f.photo}"${dis}></button></div>` : ''}
        </div>`;
    }
    function noCheck(v) {
        v = String(v || '').trim(); if (!v) return '';
        const n = parseInt(v, 10) || 0;
        if (!/^\d{1,3}$/.test(v) || !(n > 0)) return '<div class="jn-bad">배번은 1~999 숫자로 넣어 주세요.</div>';
        const me = S && S.p, u = ((D && D.players) || []).find(p => Number(p.no) === n && !(me && nsp(p.name) === nsp(me.name) && Number(p.no) === Number(me.no)));
        if (u) return D.dup ? `<div class="jn-warn">${n}번은 ${esc(u.name)}(${esc(gradeTxt(u.grade))}) 선수도 쓰고 있어요. 겹침을 허용해서 넣을 수는 있어요.</div>` : `<div class="jn-bad">${n}번은 ${esc(u.name)}(${esc(gradeTxt(u.grade))}) 선수가 쓰고 있어요.</div>`;
        return `<div class="jn-ok">✓ ${n}번은 지금 아무도 안 써요.</div>`;
    }
    function famTabHtml(p) {
        if (!D.fam) return '<p class="jn-empty">보호자 번호는 대표님 · 총무님 · 부대표님 · 부총무님 · 개발자만 볼 수 있어요.</p>';
        const r = famOf(p), F2 = D.fam, can = D.can && D.can.fam && !S.busy;
        const rows = F2.slots.map((nm, i) => {
            if (!F2.has[i]) return '';
            const x = r && r.s && r.s[i], v = x ? x[0] : '', pend = x && x[1], k = 's' + i, ed = Object.prototype.hasOwnProperty.call(S.edit, k);
            if (ed) return `<div class="fa-fr ed"><b>${esc(nm)}</b><input data-fe="${k}" type="tel" inputmode="tel" maxlength="13" value="${esc(S.edit[k])}" placeholder="010-0000-0000"><button type="button" class="fa-btn pri" data-fa="ps:${i}">저장</button><button type="button" class="fa-btn gh" data-fa="pc:${k}">취소</button></div>`;
            return `<div class="fa-fr${pend ? ' pend' : ''}"><b>${esc(nm)}</b><span class="v">${v ? esc(fmtPhone(v)) : '<i>없음</i>'}${pend ? ' <em>확인 대기</em>' : ''}</span>${can ? `${pend ? `<button type="button" class="fa-btn ok" data-fa="cf1:${i}">확인</button>` : ''}<button type="button" class="fa-btn gh" data-fa="pe:${i}">${v ? '고치기' : '넣기'}</button>${v ? `<button type="button" class="fa-btn gh" data-fa="pd:${i}">지우기</button>` : ''}` : ''}</div>`;
        }).join('');
        const ex = (F2.extra || []).map((h, j) => {
            const v = r && r.x ? r.x[j] : '', k = 'x' + j, ed = Object.prototype.hasOwnProperty.call(S.edit, k);
            if (ed) return `<div class="fa-fr ed"><b>${esc(h)}</b><input data-fe="${k}" type="text" maxlength="60" value="${esc(S.edit[k])}"><button type="button" class="fa-btn pri" data-fa="xs:${j}">저장</button><button type="button" class="fa-btn gh" data-fa="pc:${k}">취소</button></div>`;
            return `<div class="fa-fr"><b>${esc(h)}</b><span class="v">${v ? esc(v) : '<i>없음</i>'}</span>${can ? `<button type="button" class="fa-btn gh" data-fa="xe:${j}">고치기</button>` : ''}</div>`;
        }).join('');
        return `${r ? '' : '<div class="jn-warn">비상연락망에 아직 이 선수 줄이 없어요. 번호를 넣으면 줄이 새로 생겨요.</div>'}<div class="fa-fam">${rows}${ex}</div>
            <p class="fa-tip">여기서 넣거나 고친 번호는 바로 확인된 번호예요 (노란 칸 아님). 번호를 바꾸면 그 보호자는 새 번호로 다시 로그인해요.${D.can && D.can.fam ? '' : ' 고치기는 ' + (D.cfg && D.cfg.fam === 'top' ? '대표님 · 개발자' : '대표님 · 총무님 · 개발자') + '만 할 수 있어요.'}</p>`;
    }
    function sheetHtml() {
        if (S.kind === 'add') {
            return `<div class="jn-dim" data-fa="shx"></div><div class="jn-sh fa-sh" role="dialog" aria-label="신입 추가">
                <div class="hd"><span class="jn-no">＋</span><div><b>신입 추가</b><small>명단 맨 끝에 들어가요 · 보호자는 앱에서 직접 등록하거나 여기서 번호를 넣어요</small></div></div>
                ${fieldsHtml(S.f, true, true)}
                <div class="jn-btns"><button type="button" data-fa="shx"${S.busy ? ' disabled' : ''}>취소</button><button type="button" class="pri" data-fa="addgo"${S.busy ? ' disabled' : ''}>${S.busy ? '넣는 중…' : '명단에 넣기'}</button></div>
            </div>`;
        }
        const p = S.p, can = !!(D.can && D.can.edit), tabs = [['info', '정보'], ['fam', '보호자'], ['no', '배번']];
        let inner = '';
        if (S.tab === 'info') inner = fieldsHtml(S.f, false, can) + `<div class="jn-btns"><button type="button" data-fa="shx"${S.busy ? ' disabled' : ''}>${can ? '취소' : '닫기'}</button>${can ? `<button type="button" class="pri" data-fa="go"${S.busy ? ' disabled' : ''}>${S.busy ? '저장하는 중…' : '저장'}</button>` : ''}</div>`;
        else if (S.tab === 'fam') inner = famTabHtml(p) + `<div class="jn-btns"><button type="button" data-fa="shx"${S.busy ? ' disabled' : ''}>닫기</button></div>`;
        else inner = `<div class="fa-noBox"><span class="jn-big cur">${esc(p.no || '-')}</span><div>${(p.prev || []).length ? `예전 배번 <b>${esc(p.prev.join(', '))}</b>` : '앱에서 배번을 바꾼 적 없어요'}</div></div>
            ${Number(p.no) > 0 ? `<p class="fa-tip">배번을 바꾸면 예전 경기 기록 · 출석 · 주제곡이 새 번호로 이어지도록 「🔢 배번 관리」에서 바꿔요.</p><div class="jn-btns"><button type="button" data-fa="shx">닫기</button><button type="button" class="pri" data-fa="jn">🔢 배번 관리에서 바꾸기</button></div>`
                               : `<p class="fa-tip">배번이 아직 없는 선수예요. 「정보」 칸의 첫 배번에 넣어 주세요.</p><div class="jn-btns"><button type="button" data-fa="shx">닫기</button><button type="button" class="pri" data-fa="t:info">정보 칸으로</button></div>`}`;
        return `<div class="jn-dim" data-fa="shx"></div><div class="jn-sh fa-sh" role="dialog" aria-label="${esc(p.name)} 선수 정보">
            <div class="hd"><span class="jn-no">${esc(p.no || '-')}</span><div><b>${esc(p.name)}</b><small>${esc(gradeTxt(p.grade))}${p.pos && p.pos !== '-' ? ' · ' + esc(p.pos) : ''}${p.vis ? '' : ' · 숨김'}</small></div></div>
            <div class="fa-tabs">${tabs.map(([k, t]) => `<button type="button" data-fa="t:${k}" class="${S.tab === k ? 'on' : ''}">${t}${k === 'fam' && D.fam ? (() => { const r = famOf(p); const pd = r && (r.s || []).some(x => x && x[0] && x[1]); return pd ? ' <i class="dot"></i>' : ''; })() : ''}</button>`).join('')}</div>
            ${inner}
        </div>`;
    }

    // ---------- 저장 ----------
    async function famSave(params, label) {
        if (S) S.busy = true; draw();
        note('saving', `${label} 저장하는 중이캉`);
        try {
            const r = await getJ('action=famSave&' + qs(params));
            if (!r) throw new Error('서버 답을 받지 못했어요. 네트워크를 확인하고 다시 눌러 주세요.');
            if (r.result !== 'success') { if (!r.message && !r.auth && r.error) oldServer = true; throw new Error(r.message || '저장하지 못했어요.'); }
            D = r; setPend();
            return r;
        } catch (err) {
            if (S) S.busy = false; draw();
            note('fail', null, err.message);
            return null;
        }
    }
    const refreshMain = () => { try { if (typeof loadGoogleSheetData === 'function') loadGoogleSheetData({ force: true }); } catch (e) {} };
    async function saveInfo() {
        if (!S || S.busy) return;
        const p = S.p, f = S.f, o = { op: 'edit', no: Number(p.no) || 0, name: p.name };
        if (nsp(f.name) !== nsp(p.name) || f.name.trim() !== p.name) o.nname = f.name.trim();
        if (f.grade !== p.grade) o.grade = f.grade;
        if ((f.pos || '') !== (p.pos === '-' ? '' : (p.pos || ''))) o.pos = f.pos;
        if ((f.bt || '') !== (p.bt === '-' ? '' : (p.bt || ''))) o.bt = f.bt;
        if (D.cols && D.cols.birth !== false && (f.birth || '') !== (p.birth || '')) o.birth = f.birth;
        if (f.vis !== p.vis) o.vis = f.vis ? '1' : '0';
        if (f.photo !== p.photo) o.photo = f.photo ? '1' : '0';
        if (String(f.newNo || '').trim()) o.newNo = String(f.newNo).trim();
        if (Object.keys(o).length <= 3) { note('fail', null, '바뀐 것이 없어요.'); return; }
        const r = await famSave(o, `${p.name} 정보`);
        if (!r) return;
        S = null; draw(); refreshMain();
        note('done', r.done || '저장했어요 ✓', null, { ms: 4000 });
    }
    async function saveAdd() {
        if (!S || S.busy) return;
        const f = S.f;
        if (!f.name.trim()) { note('fail', null, '이름을 넣어 주세요.'); return; }
        if (!f.grade) { note('fail', null, '학년(또는 감독 · 코치)을 골라 주세요.'); return; }
        if (gradeNo(f.grade) && !String(f.birth || '').trim()) { note('fail', null, '생년월일을 넣어 주세요. 보호자가 처음 등록할 때 본인 확인에 써요.'); return; }
        const r = await famSave({ op: 'add', nname: f.name.trim(), grade: f.grade, birth: f.birth, newNo: String(f.newNo || '').trim(), pos: f.pos, bt: f.bt, photo: f.photo ? '1' : '0' }, `${f.name.trim()} 신입`);
        if (!r) return;
        S = null; F = '전체'; Q = ''; draw(); refreshMain();
        note('done', r.done || '명단에 넣었어요 ✓', '보호자 번호는 선수를 눌러 「보호자」 칸에서 넣을 수 있어요', { ms: 5000 });
    }
    async function famOp(op, p, slotIdx, extra) {
        const slots = (D.fam && D.fam.slots) || [], o = Object.assign({ op, no: Number(p.no) || 0, name: p.name }, extra || {});
        if (slotIdx != null) o.slot = slots[slotIdx];
        const keepTab = S && S.kind === 'p' ? S.tab : null, keepP = S && S.p;
        const r = await famSave(o, `${p.name} ${o.slot || o.col || ''}`);
        if (!r) return;
        if (keepTab && keepP) { const np = (D.players || []).find(x => nsp(x.name) === nsp(keepP.name) && Number(x.no) === Number(keepP.no)) || keepP; openPlayer(np, keepTab); }
        else draw();
        note('done', r.done || '저장했어요 ✓', null, { ms: 3500 });
    }
    function findByKey(k) {   // "배번|이름|관계" → 선수 (명단에 없으면 연락망 줄 이름으로)
        const [no, name, slot] = k.split('|');
        const p = ((D && D.players) || []).find(x => nsp(x.name) === nsp(name) && (Number(x.no) || 0) === (Number(no) || 0)) || ((D && D.players) || []).find(x => nsp(x.name) === nsp(name)) || { no: Number(no) || 0, name };
        return { p, si: ((D.fam && D.fam.slots) || []).indexOf(slot) };
    }
    async function saveCfg(k, v) {
        const c = Object.assign({}, D.cfg || {}); c[k] = k === 'add' ? v === 'true' : v;
        if (JSON.stringify(c) === JSON.stringify(D.cfg)) return;
        const r = await famSave({ op: 'cfg', edit: c.edit, fam: c.fam, add: c.add ? 'true' : 'false' }, '선수 · 가족 관리 설정');
        if (!r) return;
        draw();
        note('done', '설정 저장 ✓', `정보 고치기 ${LV[r.cfg.edit]} · 보호자 번호 ${LV[r.cfg.fam]} · 신입 추가 ${r.cfg.add ? '켬' : '끔'}`, { ms: 4500 });
    }

    // ---------- 입력 · 누르기 ----------
    function onInput(e) {
        const t = e.target;
        if (t.id === 'faQ') { if (e.type === 'input' && Q !== t.value) { Q = t.value; redrawList(); } return; }   // change(칸을 떠날 때)로 다시 그리면 누른 선수 칸이 사라져 안 열림
        if (!S) return;
        if (t.dataset.ff) {
            let v = t.value;
            if (t.dataset.ff === 'newNo') { v = v.replace(/[^0-9]/g, '').slice(0, 3); if (v !== t.value) t.value = v; S.f.newNo = v; const b = document.getElementById('faNoChk'); if (b) b.innerHTML = noCheck(v); return; }
            const was = S.f[t.dataset.ff]; S.f[t.dataset.ff] = v;
            if (t.dataset.ff === 'name' && S.kind === 'p' && e.type === 'change' && (nsp(was) !== nsp(S.p.name)) !== (nsp(v) !== nsp(S.p.name))) draw();
            return;
        }
        if (t.dataset.fe) S.edit[t.dataset.fe] = t.value;
    }
    function onClick(e) {
        const b = e.target.closest('[data-fa]'); if (!b || b.disabled) return;
        const a = b.dataset.fa, i = a.indexOf(':'), cmd = i === -1 ? a : a.slice(0, i), v = i === -1 ? '' : a.slice(i + 1);
        if (cmd === 'x') { close(); return; }
        if (cmd === 'more') { allLog = !allLog; draw(); return; }
        if (cmd === 'f') { F = v; draw(); return; }
        if (cmd === 'p') { const p = roster()[+v]; if (p) openPlayer(p); return; }
        if (cmd === 'add') { S = { kind: 'add', p: { no: 0, name: '' }, f: { name: '', grade: '', pos: '', bt: '', birth: '', vis: true, photo: true, newNo: '' }, edit: {}, busy: false }; draw(); return; }
        if (cmd === 'shx') { if (S && !S.busy) closeSheet(); return; }
        if (cmd === 't') { if (S && !S.busy) { S.tab = v; S.edit = {}; draw(); } return; }
        if (cmd === 'g') { if (S && !S.busy) { S.f.grade = /^\d$/.test(v) ? v + '학년' : v; draw(); } return; }
        if (cmd === 'tg') { if (S && !S.busy) { S.f[v] = !S.f[v]; draw(); } return; }
        if (cmd === 'go') { saveInfo(); return; }
        if (cmd === 'addgo') { saveAdd(); return; }
        if (cmd === 'jn') { const p = S && S.p; close(); if (window.JN) { if (JN.openFor && p) JN.openFor(p.no, p.name); else JN.open(); } return; }
        if (cmd === 'cfg') { const [k, val] = v.split(':'); saveCfg(k, val); return; }
        if (cmd === 'cf' || cmd === 'rj') {
            const { p, si } = findByKey(v); if (si < 0) return;
            if (cmd === 'rj' && !confirm(`${p.name} ${D.fam.slots[si]} 번호를 지울까요? (모르는 번호일 때만)`)) return;
            famOp(cmd === 'cf' ? 'confirm' : 'reject', p, si); return;
        }
        if (!S || S.kind !== 'p') return;
        const p = S.p, r = famOf(p);
        if (cmd === 'cf1') { famOp('confirm', p, +v); return; }
        if (cmd === 'pe') { const x = r && r.s && r.s[+v]; S.edit = {}; S.edit['s' + v] = x ? fmtPhone(x[0]) : ''; draw(); const inp = document.querySelector(`[data-fe="s${v}"]`); if (inp) try { inp.focus(); } catch (er) {} return; }
        if (cmd === 'xe') { S.edit = {}; S.edit['x' + v] = r && r.x ? r.x[+v] : ''; draw(); const inp = document.querySelector(`[data-fe="x${v}"]`); if (inp) try { inp.focus(); } catch (er) {} return; }
        if (cmd === 'pc') { delete S.edit[v]; draw(); return; }
        if (cmd === 'ps') { const val = String(S.edit['s' + v] || '').replace(/[^0-9]/g, ''); if (val && val.length !== 10 && val.length !== 11) { note('fail', null, '휴대폰 번호는 숫자 10~11자리로 넣어 주세요.'); return; } famOp('phone', p, +v, { phone: val }); return; }
        if (cmd === 'pd') { if (!confirm(`${p.name} ${D.fam.slots[+v]} 번호를 지울까요? 그 번호로는 로그인할 수 없게 돼요.`)) return; famOp('phone', p, +v, { phone: '' }); return; }
        if (cmd === 'xs') { famOp('ctext', p, null, { col: D.fam.extra[+v], val: S.edit['x' + v] || '' }); return; }
    }

    function take(r) { if (r && r.result === 'success' && Array.isArray(r.players)) { D = r; setPend(); draw(); } }   // 🎓 v2.241.0: 졸업 처리가 받은 새 내용
    window.FAM = { open, close, retry, isOpen, sheetOpen, closeTop, reload: fetchAll, take, redraw: draw, pend: () => (D && D.fam ? famPendList().length : null), _d: () => D };
})();
