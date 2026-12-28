// ==========================================================
// 🎓 졸업 처리 (v2.241.0 · D44-01 · 대표님 12-19 「6학년 졸업생을 명단에서 숨기고(삭제는 싫음), 번호를 비워 신입에게」 · 서버 v2.81.0)
//   · 새 학년도 넘기기(2월)를 기다리지 않고 6학년을 지금 「졸업생 명단」으로 옮김 → 명단에서 빠지고 배번이 바로 빔
//     (학년 +1 은 그대로 2월 「새 학년도 넘기기」에서 · 지우지 않음 · 「되돌리기」로 다시 명단에)
//   · 경기 기록 · 투수 기록 · 주제곡 원본은 그대로 — 기록 열쇠가 「배번|이름」이라 같은 번호를 받은 신입과 섞이지 않음
//   · 졸업생은 명단 탭 「🎓 졸업생」에서 봄 · 졸업생 보호자는 넘기기 때까지 로그인됨 (같은 번호 신입은 우리 아이로 안 봄)
//   · 다 안 낸 회비는 총무님 목록에 미납으로 남김 (넘기기와 같은 방식)
//   · 슈퍼관리자(대표님 · 개발자) 설정 GRAD_CFG: 졸업 처리하는 분 · 졸업생 목록 보는 분 · 음악 탭 졸업생 곡
//   · 서버: GET famAdmin(.grad) · GET famSave op=grad|ungrad|gcfg (선수 · 가족 관리와 같은 창구)
// ==========================================================
(function () {
    'use strict';
    const VIEW = ['dev', 'super', 'sub', 'general', 'vsuper', 'vgeneral'];
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const note = (st, t, sub, o) => { try { bkNotify(st, t, sub, o); } catch (e) {} };
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const top = () => role() === 'dev' || role() === 'super';
    const nsp = s => String(s || '').replace(/\s+/g, '');
    const staffG = g => /감독|코치|지도자/.test(String(g || ''));
    const gradeNo = g => { const d = String(g || '').replace(/[^0-9]/g, ''); return d.length === 1 ? d : ''; };
    const getJ = params => (typeof apiGetJson === 'function' ? apiGetJson(params) : fetch(apiGetUrl(params), { cache: 'no-store' }).then(r => r.json()));
    const qs = o => Object.keys(o).filter(k => o[k] !== undefined && o[k] !== null).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(o[k])).join('&');
    const keyOf = p => (Number(p.no) || 0) + '|' + p.name;
    const ask = (t, o) => (typeof bkConfirm === 'function' ? bkConfirm(t, o) : Promise.resolve(window.confirm(t)));

    let D = null, loading = false, oldServer = false, busy = false;
    let sel = null;                 // 고른 6학년 (keyOf) — null 이면 처음 불러올 때 모두 고름
    let conf = false;               // 확인 창
    let openYears = {};             // 졸업생 연도 펼침

    const G = () => (D && D.grad) || null;
    const sixth = () => ((D && D.players) || []).filter(p => !staffG(p.grade) && gradeNo(p.grade) === '6').sort((a, b) => (Number(a.no) || 999) - (Number(b.no) || 999));
    const chosen = () => sixth().filter(p => sel && sel.has(keyOf(p)));
    function take(r) {
        D = r;
        const keys = sixth().map(keyOf);
        if (!sel) sel = new Set(keys); else sel = new Set(keys.filter(k => sel.has(k)));
    }
    function fetchAll() {
        if (loading) return Promise.resolve(D);
        loading = true; redraw();
        return getJ('action=famAdmin').then(r => {
            if (r && r.result === 'success' && Array.isArray(r.players)) { if (!r.grad) oldServer = true; else { oldServer = false; take(r); } }
            else if (r && r.result === 'error' && r.message) D = { err: r.message };
            else oldServer = true;
            return D;
        }).catch(e => { if (!D) D = { err: netMsg(e) }; return D; }).finally(() => { loading = false; redraw(); });
    }
    function retry() { D = null; fetchAll(); }

    // ---------- 조각 ----------
    function bodyState() {
        if (oldServer) return '<p class="rl-empty">졸업 처리는 서버 업데이트(v2.81.0) 뒤에 열려요.</p>';
        if (!D) return '<p class="rl-empty">불러오는 중…</p>';
        if (D.err) return netFailHtml('졸업 명단을 못 불러왔캉…', D.err, 'GRAD.retry()');
        return '';
    }
    function pickTile(p) {
        const on = sel && sel.has(keyOf(p));
        return `<button type="button" class="jn-pl gr-pl${on ? ' on' : ''}${p.vis ? '' : ' hid'}" data-gr="tg:${esc(keyOf(p))}" aria-pressed="${on}"><span class="gr-ck">${on ? '✓' : ''}</span><span class="jn-no">${esc(p.no || '-')}</span><span class="nm">${esc(p.name)}<small>6학년${p.pos && p.pos !== '-' ? ' · ' + esc(p.pos) : ''}${p.vis ? '' : ' · 숨김'}</small></span></button>`;
    }
    function whatHtml(n, nos) {
        const g = G() || {};
        return `<ul class="gr-what">
            <li>👥 명단에서 빠지고, 명단 탭 <b>「🎓 졸업생」</b>에서 볼 수 있어요 (${esc(g.year || '')}년 졸업)</li>
            <li>🔢 배번 ${nos.length ? '<b>' + nos.map(esc).join(', ') + '번</b>이' : '이'} 바로 비어서 신입에게 줄 수 있어요</li>
            <li>⚾ 경기 기록 · 투수 기록 · 주제곡은 그대로 남아요 (같은 번호를 받은 신입과 섞이지 않아요)</li>
            <li>📞 보호자는 2월 「새 학년도 넘기기」 때까지 로그인돼요 · 다 안 낸 회비는 미납으로 남아요</li>
            <li>↩️ 지우는 게 아니라서 아래 졸업생 목록에서 언제든 <b>되돌리기</b> 할 수 있어요</li>
        </ul>`;
    }
    function pickCard(opt) {
        opt = opt || {};
        const g = G() || {}, L = sixth(), C = chosen(), can = !!g.can;
        if (!L.length) return `<div class="jn-card gr-card"><div class="jn-h">🎓 6학년 졸업 처리 <small>지금 명단에 6학년이 없어요</small></div><p class="jn-empty">이미 모두 졸업생으로 옮겼거나, 새 학년도를 넘긴 뒤예요.</p></div>`;
        return `<div class="jn-card gr-card${opt.cls ? ' ' + opt.cls : ''}">
            <div class="jn-h">${opt.title || '🎓 6학년 졸업 처리'} <small>${L.length}명 중 ${C.length}명 골랐어요 · ${esc(g.year || '')}년 졸업</small></div>
            ${opt.lead ? `<p class="gr-lead">${opt.lead}</p>` : ''}
            <div class="gr-allrow"><button type="button" class="fa-btn gh" data-gr="all:1">모두 고르기</button><button type="button" class="fa-btn gh" data-gr="all:0">모두 빼기</button></div>
            <div class="jn-list gr-list">${L.map(pickTile).join('')}</div>
            ${opt.noWhat ? '' : whatHtml(C.length, C.filter(p => Number(p.no) > 0).map(p => p.no))}
            ${can ? `<div class="jn-btns"><button type="button" class="pri gr-go" data-gr="go"${C.length && !busy ? '' : ' disabled'}>🎓 ${C.length}명 졸업 처리</button></div>`
                  : `<p class="fa-tip">졸업 처리는 ${g.cfg && g.cfg.who === 'gen' ? '대표님 · 총무님 · 개발자' : '대표님 · 개발자'}만 할 수 있어요.</p>`}
        </div>`;
    }
    function obCard(opt) {
        opt = opt || {};
        const g = G() || {}, list = (g.list || []).slice();
        if (!list.length) return opt.hideEmpty ? '' : `<div class="jn-card"><div class="jn-h">🎓 졸업생 명단 <small>아직 없어요</small></div><p class="jn-empty">졸업 처리한 선수가 여기에 연도별로 모여요.</p></div>`;
        const years = [...new Set(list.map(x => x.gradYear || '연도 미상'))].sort((a, b) => String(b).localeCompare(String(a)));
        if (!Object.keys(openYears).length && years[0]) openYears[years[0]] = 1;
        return `<div class="jn-card"><div class="jn-h">🎓 졸업생 명단 <small>${list.length}명 · 명단 탭 「🎓 졸업생」에도 보여요</small></div>
            ${years.map(y => {
                const gs = list.filter(x => (x.gradYear || '연도 미상') === y).sort((a, b) => (Number(a.no) || 999) - (Number(b.no) || 999));
                const op = !!openYears[y];
                return `<button type="button" class="gr-yr" data-gr="yr:${esc(y)}" aria-expanded="${op}"><b>${esc(/^\d{4}$/.test(y) ? y + '년 졸업' : y)}</b><span>${gs.length}명</span><i>${op ? '▲' : '▼'}</i></button>
                ${op ? `<div class="gr-ob">${gs.map(x => `<div class="gr-obr"><span class="jn-no gr-obno">${esc(x.no || '-')}</span><span class="nm">${esc(x.name)}<small>${x.pos && x.pos !== '-' ? esc(x.pos) : '졸업생'}${x.vis === false ? ' · 숨김' : ''}</small></span>${g.can ? `<button type="button" class="fa-btn gh" data-gr="un:${esc((Number(x.no) || 0) + '|' + x.name + '|' + (x.gradYear || ''))}"${busy ? ' disabled' : ''}>되돌리기</button>` : ''}</div>`).join('')}</div>` : ''}`;
            }).join('')}
        </div>`;
    }
    function cfgCard() {
        if (!top()) return '';
        const c = (G() && G().cfg) || {};
        const seg = (k, opts) => `<div class="jn-seg">${opts.map(([v, t]) => `<button type="button" data-gr="cfg:${k}:${v}" class="${String(c[k]) === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
        return `<div class="jn-card"><div class="jn-h">⚙ 슈퍼관리자 설정 <small>대표님 · 개발자만 보여요</small></div><div class="jn-cfg">
            <div class="jn-cr"><span>졸업 처리 · 되돌리기<small>6학년을 졸업생 명단으로 옮기는 분</small></span>${seg('who', [['top', '대표님 · 개발자'], ['gen', '+ 총무님']])}</div>
            <div class="jn-cr"><span>명단 탭 「🎓 졸업생」 보기<small>사진 · 이름 · 배번 · 포지션</small></span>${seg('ob', [['all', '로그인한 모두'], ['admin', '운영진만']])}</div>
            <div class="jn-cr"><span>음악 탭에 졸업생 주제곡<small>6학년 졸업곡 · 주제곡을 계속 듣기</small></span>${seg('music', [['true', '남기기'], ['false', '빼기']])}</div>
        </div></div>`;
    }
    function confHtml() {
        const C = chosen(), nos = C.filter(p => Number(p.no) > 0).map(p => p.no);
        return `<div class="jn-dim" data-gr="cx"></div><div class="jn-sh gr-sh" role="dialog" aria-label="졸업 처리 확인">
            <div class="hd"><span class="jn-no">🎓</span><div><b>${C.length}명을 졸업 처리할까요?</b><small>${esc((G() || {}).year || '')}년 졸업 · 학년 올리기는 2월에 따로</small></div></div>
            <div class="gr-chips">${C.map(p => `<span class="jn-chip">${p.no ? esc(p.no) + ' ' : ''}${esc(p.name)}</span>`).join('')}</div>
            ${whatHtml(C.length, nos)}
            <div class="jn-btns"><button type="button" data-gr="cx"${busy ? ' disabled' : ''}>취소</button><button type="button" class="pri" data-gr="ok"${busy ? ' disabled' : ''}>${busy ? '옮기는 중…' : '졸업 처리'}</button></div>
        </div>`;
    }

    // ---------- 저장 ----------
    async function save(params, label) {
        busy = true; redraw();
        note('saving', `${label} 저장하는 중이캉`);
        try {
            const r = await getJ('action=famSave&' + qs(params));
            if (!r) throw new Error('서버 답을 받지 못했어요. 네트워크를 확인하고 다시 눌러 주세요.');
            if (r.result !== 'success') throw new Error(r.message || '저장하지 못했어요.');
            take(r); busy = false;
            try { if (window.FAM && FAM.take) FAM.take(r); } catch (e) {}
            try { if (typeof loadGoogleSheetData === 'function') loadGoogleSheetData({ force: true }); } catch (e) {}
            redraw();
            return r;
        } catch (err) { busy = false; redraw(); note('fail', null, err.message); return null; }
    }
    async function doGrad() {
        const C = chosen(); if (!C.length || busy) return;
        const r = await save({ op: 'grad', list: C.map(keyOf).join(';') }, '졸업 처리');
        if (!r) return;
        conf = false;
        const y = (G() || {}).year; if (y) openYears[String(y)] = 1;   // 방금 처리한 해를 펼쳐 둠 → 「되돌리기」가 바로 보이게 (전에는 다시 그린 뒤에 펼쳐서 접혀 보였음)
        redraw();
        note('done', `🎓 ${C.length}명 졸업 처리 ✓`, r.done || '', { ms: 6000 });
    }
    async function doUngrad(k) {
        const [no, name, year] = k.split('|');
        const ok = await ask(`${name} 선수를 다시 명단에 넣을까요?`, { sub: `졸업생 명단에서 빠지고 선수 명단 맨 끝에 다시 들어가요${Number(no) ? ` (${no}번을 다른 선수가 쓰고 있으면 멈춰요)` : ''}.`, ok: '되돌리기' });
        if (!ok) return;
        const r = await save({ op: 'ungrad', no, name, year }, `${name} 되돌리기`);
        if (r) note('done', '되돌렸어요 ✓', r.done || '', { ms: 4500 });
    }
    async function saveCfg(k, v) {
        const c = Object.assign({}, (G() && G().cfg) || {}); c[k] = k === 'music' ? v === 'true' : v;
        const r = await save({ op: 'gcfg', who: c.who, ob: c.ob, music: c.music ? 'true' : 'false' }, '졸업 설정');
        if (r) note('done', '졸업 설정 저장 ✓', null, { ms: 3500 });
    }
    function onClick(e) {
        const b = e.target.closest('[data-gr]'); if (!b || b.disabled) return;
        const a = b.dataset.gr, i = a.indexOf(':'), cmd = i === -1 ? a : a.slice(0, i), v = i === -1 ? '' : a.slice(i + 1);
        if (cmd === 'x') { close(); return; }
        if (cmd === 'tg') { if (!sel) sel = new Set(); sel.has(v) ? sel.delete(v) : sel.add(v); redraw(); return; }
        if (cmd === 'all') { sel = new Set(v === '1' ? sixth().map(keyOf) : []); redraw(); return; }
        if (cmd === 'go') { if (chosen().length) { conf = true; redraw(); } return; }
        if (cmd === 'cx') { if (!busy) { conf = false; redraw(); } return; }
        if (cmd === 'ok') { doGrad(); return; }
        if (cmd === 'un') { doUngrad(v); return; }
        if (cmd === 'yr') { openYears[v] = openYears[v] ? 0 : 1; redraw(); return; }
        if (cmd === 'cfg') { const [k, val] = v.split(':'); saveCfg(k, val); return; }
    }
    document.addEventListener('click', onClick);

    // ---------- 화면 (하코 12-19 A안: 관리 탭 「명단 · 가족」 타일 → 전체 화면) ----------
    const isOpen = () => { const el = document.getElementById('grAdm'); return !!(el && !el.hidden); };
    function open() {
        if (VIEW.indexOf(role()) === -1) return;
        let el = document.getElementById('grAdm');
        if (!el) { el = document.createElement('div'); el.id = 'grAdm'; el.className = 'rl-sheet jn-adm fa-adm gr-adm'; document.body.appendChild(el); }
        conf = false; el.hidden = false; document.body.classList.add('rl-open');
        draw(); fetchAll();
    }
    function close() { const el = document.getElementById('grAdm'); if (el) el.hidden = true; conf = false; document.body.classList.remove('rl-open'); }
    function closeTop() { if (conf) { if (!busy) { conf = false; redraw(); } } else close(); }
    function draw() {
        const el = document.getElementById('grAdm'); if (!el || el.hidden) return;
        const st = bodyState();
        const body = st || `${pickCard()}${obCard()}${cfgCard()}
            <p class="fa-tip">신입은 「👥 선수 · 가족 관리」의 ＋ 신입에서 비어 있는 번호로 넣어 주세요. 학년 올리기는 2월 「🎓 새 학년도 넘기기」에서 해요.</p>`;
        el.innerHTML = `<div class="rl-top"><button type="button" data-gr="x" aria-label="닫기">✕</button><b>🎓 졸업 처리</b><small>${loading && D ? '새로 불러오는 중…' : '6학년 → 졸업생 명단'}</small></div><div class="rl-list">${body}</div>${conf ? confHtml() : ''}`;
    }
    function redraw() {
        draw();
        try { if (window.FAM && FAM.isOpen && FAM.isOpen() && FAM.redraw) FAM.redraw(); } catch (e) {}
    }

    window.GRAD = { open, close, retry, isOpen, closeTop, confOpen: () => conf, reload: fetchAll };
})();
