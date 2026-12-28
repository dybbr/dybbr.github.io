// ==========================================================
// v2.239.1 D42-01: 바꾸기 창 「빈 번호」 글자를 span 으로 (칸 맞춤)
// 🔢 배번 관리 (v2.238.0 · D40-03 · 하코 12-19 A안 「관리 탭 배번 관리 화면」 · 서버 v2.78.0)
//   · 관리 탭 「🔢 배번 관리」 → 전체 화면: 최근 배번 변경 기록 · 학년별 선수 명단 (예전 배번 표시)
//   · 선수를 누르면 바꾸기 창: 지금 → 새 배번 · 빈 번호 바로 고르기 · 다른 선수가 쓰는 번호면 알려 줌 · 메모
//   · 바꾸면 서버가 선수정보 배번 + 「이전배번」 + 비상연락망 배번을 같이 고치고 「배번변경기록」 탭에 남김
//     → 경기 기록 · 출석 · 숙제 · 회비 · 주제곡은 옛 배번으로 남은 것도 새 배번 선수로 이어짐 (v2.237.0 옛 배번 연결)
//   · 슈퍼관리자(대표님 · 개발자) 설정 NOCHG_CFG: 바꿀 수 있는 사람 · 기록 보는 사람 · 겹치는 번호 허용
//   · 서버: GET jerseyLog · POST changeJerseyNo · POST setNoChgCfg (no-cors 라 응답을 못 읽음 → 기록을 다시 받아 확인)
//   · index.html 의 players · apiGetUrl · apiGetJson · postApi · escapeHtml · bkNotify · currentRole · loadGoogleSheetData 사용
// ==========================================================
(function () {
    'use strict';
    const ADMIN = ['dev', 'super', 'sub', 'general'];
    const TOP = ['dev', 'super'];
    const CFG_KEY = 'daeyeon_nochg_cfg';
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const note = (st, t, sub, o) => { try { bkNotify(st, t, sub, o); } catch (e) {} };
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const pl = () => { try { return Array.isArray(players) ? players : []; } catch (e) { return []; } };
    const nsp = s => String(s || '').replace(/\s+/g, '');
    const staffG = g => /감독|코치|지도자/.test(String(g || ''));
    const gradeTxt = g => { g = String(g || '').trim(); return /^\d+$/.test(g) ? g + '학년' : g; };
    const getJ = params => (typeof apiGetJson === 'function' ? apiGetJson(params) : fetch(apiGetUrl(params), { cache: 'no-store' }).then(r => r.json()));
    const wait = ms => new Promise(r => setTimeout(r, ms));

    function cfgNow() {
        let c = null; try { c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch (e) {}
        return { who: c && c.who === 'admin' ? 'admin' : 'top', view: c && c.view === 'top' ? 'top' : 'admin', dup: !!(c && c.dup === true) };
    }
    function setCfg(c) { if (c && typeof c === 'object') { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) {} } }
    const canView = () => TOP.indexOf(role()) !== -1 || (cfgNow().view === 'admin' && ADMIN.indexOf(role()) !== -1);
    const canChange = () => TOP.indexOf(role()) !== -1 || (cfgNow().who === 'admin' && ADMIN.indexOf(role()) !== -1);
    const whoTxt = c => (c.who === 'admin' ? '운영진 모두' : '대표님 · 개발자');

    // ---------- 데이터 ----------
    let D = null;          // { rows:[{at,name,grade,from,to,by,memo,cn}], cfg, can }
    let oldServer = false, loading = false, bad = '', F = '전체', allLog = false, S = null;   // bad = 못 불러온 까닭 · S = 바꾸기 창 { p, val, memo, busy }
    function fetchLog() {
        if (loading) return Promise.resolve(D);
        loading = true;
        return getJ('action=jerseyLog').then(r => {
            bad = '';
            if (r && r.result === 'success' && Array.isArray(r.rows)) { D = r; oldServer = false; if (r.cfg) setCfg(r.cfg); }
            else if (r && r.result === 'error') { D = { rows: [], cfg: cfgNow(), can: false, err: r.message || '' }; }
            else oldServer = true;   // 서버가 아직 이 기능을 모름 (v2.78.0 전)
            return D;
        }).catch(e => { bad = netMsg(e); return D; }).finally(() => { loading = false; if (!typingIn('jnAdm')) draw(); });   // 새 번호를 적는 중에 답이 오면 그대로 둠 (키보드가 사라지지 않게)
    }
    function retry() { bad = ''; draw(); fetchLog(); }

    // ---------- 화면 ----------
    const isOpen = () => { const el = document.getElementById('jnAdm'); return !!(el && !el.hidden); };
    const sheetOpen = () => !!S;
    function open() {
        if (ADMIN.indexOf(role()) === -1) return;
        let el = document.getElementById('jnAdm');
        if (!el) {
            el = document.createElement('div'); el.id = 'jnAdm'; el.className = 'rl-sheet jn-adm'; document.body.appendChild(el);
            el.addEventListener('click', onClick);
            el.addEventListener('input', onInput);
            el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'jnNew') { e.preventDefault(); save(); } });
        }
        S = null; allLog = false; el.hidden = false; document.body.classList.add('rl-open');
        draw();
        fetchLog();
    }
    function close() { const el = document.getElementById('jnAdm'); if (el) el.hidden = true; S = null; document.body.classList.remove('rl-open'); }
    function closeSheet() { S = null; draw(); }
    function closeTop() { if (S) { if (!S.busy) closeSheet(); } else close(); }

    function roster() {
        return pl().filter(p => p && p.name).slice().sort((a, b) => (staffG(a.grade) - staffG(b.grade)) || ((Number(a.no) || 999) - (Number(b.no) || 999)) || String(a.name).localeCompare(String(b.name), 'ko'));
    }
    function filters(R) {
        const g = {}; R.forEach(p => { const k = staffG(p.grade) ? '지도자' : String(p.grade || '').trim(); if (k) g[k] = 1; });
        const ks = Object.keys(g).filter(k => k !== '지도자').sort((a, b) => (Number(b) || 0) - (Number(a) || 0));
        return ['전체'].concat(ks, g['지도자'] ? ['지도자'] : []);
    }
    const inF = p => F === '전체' || (F === '지도자' ? staffG(p.grade) : !staffG(p.grade) && String(p.grade || '').trim() === F);
    function logRow(r) {
        const d = String(r.at || '').slice(5, 10);
        const sub = [r.memo, r.cn ? `연락망 ${r.cn}줄` : ''].filter(Boolean).join(' · ');
        return `<div class="jn-lg"><span class="d">${esc(d)}</span><span class="w">${esc(r.name)}${r.grade ? `<small style="display:inline;margin-left:4px">${esc(gradeTxt(r.grade))}</small>` : ''} ${esc(r.from)} <i>→</i> ${esc(r.to)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="by">${esc(r.by)}</span></div>`;
    }
    function draw() {
        const el = document.getElementById('jnAdm'); if (!el || el.hidden) return;
        const c = (D && D.cfg) || cfgNow(), top = TOP.indexOf(role()) !== -1;
        let body;
        if (oldServer) body = '<p class="rl-empty">배번 관리는 서버 업데이트(v2.78.0) 뒤에 열려요.</p>';
        else if (!D) body = bad ? netFailHtml('배번 기록을 못 불러왔캉…', bad, 'JN.retry()') : '<p class="rl-empty">불러오는 중…</p>';
        else if (D.err) body = `<p class="rl-empty">${esc(D.err)}</p>`;
        else {
            const rows = D.rows || [], show = allLog ? rows : rows.slice(0, 5);
            const R = roster(), FS = filters(R); if (FS.indexOf(F) === -1) F = '전체';
            body = `<p class="rl-tip">배번을 바꿔도 예전 경기 기록 · 출석 · 숙제 · 회비 · 주제곡이 새 번호로 그대로 이어져요. 보호자 연락망 배번도 같이 바뀌어요.</p>
            <div class="jn-card"><div class="jn-h">최근 배번 변경 <small>누가 언제 바꿨는지</small></div>
                ${rows.length ? `<div class="jn-log">${show.map(logRow).join('')}</div>${rows.length > 5 ? `<button type="button" class="jn-more" data-jn="more">${allLog ? '▲ 접기' : `▼ 전체 ${rows.length}건 보기`}</button>` : ''}` : '<p class="jn-empty">아직 앱에서 바꾼 기록이 없어요.</p>'}
            </div>
            <div class="jn-card"><div class="jn-h">선수 명단 <small>${D.can ? '바꿀 선수를 누르세요' : `배번은 ${esc(whoTxt(c))}만 바꿀 수 있어요 · 누르면 이력을 봐요`}</small></div>
                <div class="jn-flt">${FS.map(k => `<button type="button" data-jn="f:${esc(k)}" class="${k === F ? 'on' : ''}">${esc(k === '전체' || k === '지도자' ? k : gradeTxt(k))}</button>`).join('')}</div>
                <div class="jn-list">${R.filter(inF).map(p => tileHtml(p, R.indexOf(p))).join('') || '<p class="jn-empty">선수가 없어요.</p>'}</div>
            </div>
            ${top ? `<div class="jn-card"><div class="jn-h">⚙ 슈퍼관리자 설정 <small>대표님 · 개발자만 보여요</small></div><div class="jn-cfg">
                <div class="jn-cr"><span>배번 바꿀 수 있는 사람</span><div class="jn-seg"><button type="button" data-jn="cfg:who:top" class="${c.who === 'top' ? 'on' : ''}">대표님 · 개발자</button><button type="button" data-jn="cfg:who:admin" class="${c.who === 'admin' ? 'on' : ''}">운영진 모두</button></div></div>
                <div class="jn-cr"><span>변경 기록 보는 사람</span><div class="jn-seg"><button type="button" data-jn="cfg:view:admin" class="${c.view === 'admin' ? 'on' : ''}">운영진 모두</button><button type="button" data-jn="cfg:view:top" class="${c.view === 'top' ? 'on' : ''}">대표님 · 개발자</button></div></div>
                <div class="jn-cr"><span>다른 선수가 쓰는 번호<small>허용하면 두 선수가 같은 번호를 달 수 있어요</small></span><div class="jn-seg"><button type="button" data-jn="cfg:dup:0" class="${!c.dup ? 'on' : ''}">막기</button><button type="button" data-jn="cfg:dup:1" class="${c.dup ? 'on' : ''}">허용</button></div></div>
            </div></div>` : ''}`;
        }
        el.innerHTML = `<div class="rl-top"><button type="button" data-jn="x" aria-label="닫기">✕</button><b>🔢 배번 관리</b><small>바꾸기: ${esc(whoTxt(c))}</small></div><div class="rl-list">${body}</div>${S ? sheetHtml() : ''}`;
        if (S && S.focus) { S.focus = false; const i = document.getElementById('jnNew'); if (i) try { i.focus({ preventScroll: true }); } catch (e) {} }
    }

    // ---------- 다른 기능이 선수 줄 · 선수 창에 칸을 덧붙이는 자리 (D41 명단 고치기 · 보호자 등) ----------
    //   JN.addPart({ id, chip(p) → 줄 오른쪽 작은 글자(없으면 ''), html(p, ctx) → 선수 창 아래 칸 HTML, click(rest, p, ctx) })
    //   칸 안 버튼은 data-jn="part:<id>:<rest>" 로 달면 click(rest) 로 옴 · ctx = { role, can, redraw, closeSheet, reload, esc }
    const PARTS = [];
    function addPart(pt) { if (pt && pt.id && !PARTS.some(x => x.id === pt.id)) { PARTS.push(pt); draw(); } }
    const ctxOf = () => ({ role: role(), can: !!(D && D.can), redraw: draw, closeSheet, reload: fetchLog, esc });
    const safe = (f, d) => { try { return f(); } catch (e) { console.warn('JN part', e); return d; } };
    function tileHtml(p, i) {
        const chips = [(p.prev || []).length ? `예전 ${p.prev.join(', ')}` : ''].concat(PARTS.map(pt => pt.chip ? safe(() => pt.chip(p), '') : '')).filter(Boolean);
        return `<button type="button" class="jn-pl${p.visible === false ? ' hid' : ''}" data-jn="p:${i}"><span class="jn-no">${esc(p.no || '-')}</span><span class="nm">${esc(p.name)}<small>${esc(gradeTxt(p.grade))}${p.visible === false ? ' · 숨김' : ''}</small></span>${chips.map(c => `<span class="jn-chip">${esc(c)}</span>`).join('')}</button>`;
    }

    // ---------- 바꾸기 창 ----------
    function usedBy(n, me) {   // 그 번호를 지금 쓰는 다른 선수
        n = Number(n) || 0; if (!(n > 0)) return null;
        return pl().find(p => p && p.name && Number(p.no) === n && !(Number(p.no) === Number(me.no) && nsp(p.name) === nsp(me.name))) || null;
    }
    function freeNos(me) {
        const used = {}; pl().forEach(p => { if (Number(p.no) > 0) used[Number(p.no)] = 1; });
        const out = []; for (let n = 1; n <= 99 && out.length < 8; n++) if (!used[n] && n !== Number(me.no)) out.push(n);
        return out;
    }
    function check() {
        const p = S.p, v = String(S.val || '').trim(), n = parseInt(v, 10) || 0, c = (D && D.cfg) || cfgNow();
        if (!v) return { ok: false, cls: '', msg: '' };
        if (!/^\d{1,3}$/.test(v) || !(n > 0)) return { ok: false, cls: 'jn-bad', msg: '배번은 1~999 숫자로 넣어 주세요.' };
        if (n === Number(p.no)) return { ok: false, cls: 'jn-warn', msg: '지금과 같은 번호예요.' };
        const u = usedBy(n, p);
        if (u) return c.dup ? { ok: true, cls: 'jn-warn', msg: `${n}번은 ${u.name}(${gradeTxt(u.grade)}) 선수도 쓰고 있어요. 설정에서 겹침을 허용해서 바꿀 수는 있어요.` }
                            : { ok: false, cls: 'jn-bad', msg: `${n}번은 ${u.name}(${gradeTxt(u.grade)}) 선수가 쓰고 있어요. 다른 번호를 고르거나 그 선수 배번을 먼저 바꿔 주세요.` };
        const back = (p.prev || []).map(Number).indexOf(n) !== -1;
        return { ok: true, cls: 'jn-ok', msg: back ? `✓ 예전에 쓰던 ${n}번으로 돌아가요. 기록은 그대로 이어져요.` : `✓ ${n}번은 지금 아무도 안 써요. 예전 기록은 ${n}번 ${p.name}(으)로 이어져요.` };
    }
    function histHtml(p) {
        const mine = ((D && D.rows) || []).filter(r => nsp(r.name) === nsp(p.name) && ((r.to === Number(p.no)) || (p.prev || []).map(Number).indexOf(r.to) !== -1 || (p.prev || []).map(Number).indexOf(r.from) !== -1));
        const prev = (p.prev || []).length ? `예전 배번 <b>${esc(p.prev.join(', '))}</b>` : '앱에서 바꾼 적 없음';
        return `<div class="jn-hist">이 선수 배번 이력 · ${prev}${mine.length ? '<br>' + mine.map(r => `${esc(String(r.at).slice(0, 10))} ${esc(r.from)} → <b>${esc(r.to)}</b> (${esc(r.by)})`).join('<br>') : ''}</div>`;
    }
    function sheetHtml() {
        const p = S.p, noNo = !(Number(p.no) > 0), can = !!(D && D.can) && !noNo, k = check(), n = parseInt(S.val, 10) || 0;
        const fr = can ? freeNos(p) : [];
        return `<div class="jn-dim" data-jn="shx"></div><div class="jn-sh" role="dialog" aria-label="배번 바꾸기">
            <div class="hd"><span class="jn-no">${esc(p.no || '-')}</span><div><b>${esc(p.name)} ${can ? '배번 바꾸기' : '배번 이력'}</b><small>${esc(gradeTxt(p.grade))}${p.pos && p.pos !== '-' ? ' · ' + esc(p.pos) : ''}</small></div></div>
            ${can ? `<div class="jn-in"><label>지금</label><span class="jn-big cur">${esc(p.no || '-')}</span><span class="jn-arr">→</span><input id="jnNew" class="jn-big" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="새 번호" value="${esc(S.val || '')}" aria-label="새 배번"${S.busy ? ' disabled' : ''}></div>
            ${fr.length ? `<div class="jn-free"><span>빈 번호</span>${fr.map(x => `<button type="button" data-jn="pick:${x}">${x}</button>`).join('')}</div>` : ''}
            <div id="jnChk">${k.msg ? `<div class="${k.cls}">${esc(k.msg)}</div>` : ''}</div>
            <input id="jnMemo" class="jn-memo" type="text" maxlength="60" placeholder="메모 (예: 새 학년 배번 변경)" value="${esc(S.memo || '')}"${S.busy ? ' disabled' : ''}>` : `<div class="jn-warn">${noNo && D && D.can ? '배번이 없는 분은 여기서 바꿀 수 없어요. 선수정보 탭에 배번을 먼저 넣어 주세요.' : `배번은 ${esc(whoTxt((D && D.cfg) || cfgNow()))}만 바꿀 수 있어요.`}</div>`}
            ${histHtml(p)}
            ${PARTS.map(pt => pt.html ? safe(() => pt.html(p, ctxOf()), '') : '').join('')}
            <div class="jn-btns"><button type="button" data-jn="shx"${S.busy ? ' disabled' : ''}>${can ? '취소' : '닫기'}</button>${can ? `<button type="button" class="pri" id="jnGo" data-jn="go"${(!k.ok || S.busy) ? ' disabled' : ''}>${S.busy ? '바꾸는 중…' : n > 0 && k.ok ? `${n}번으로 바꾸기` : '바꾸기'}</button>` : ''}</div>
        </div>`;
    }
    function refreshCheck() {   // 글자를 칠 때마다 창 전체를 다시 그리지 않고 안내 · 버튼만
        const k = check(), n = parseInt(S.val, 10) || 0, box = document.getElementById('jnChk'), go = document.getElementById('jnGo');
        if (box) box.innerHTML = k.msg ? `<div class="${k.cls}">${esc(k.msg)}</div>` : '';
        if (go) { go.disabled = !k.ok || S.busy; go.textContent = n > 0 && k.ok ? `${n}번으로 바꾸기` : '바꾸기'; }
    }
    function onInput(e) {
        if (!S) return;
        if (e.target.id === 'jnNew') { const v = e.target.value.replace(/[^0-9]/g, '').slice(0, 3); if (v !== e.target.value) e.target.value = v; S.val = v; refreshCheck(); }
        else if (e.target.id === 'jnMemo') S.memo = e.target.value;
    }

    async function save() {
        if (!S || S.busy || !(D && D.can) || !(Number(S.p.no) > 0)) return;
        const k = check(); if (!k.ok) return;
        const p = S.p, from = Number(p.no) || 0, to = parseInt(S.val, 10), name = p.name, memo = String(S.memo || '').trim();
        S.busy = true; draw();
        note('saving', `${name} ${from} → ${to}번 바꾸는 중이캉`);
        try {
            const before = ((D.rows || [])[0] || {}).at || '';
            await postApi({ action: 'changeJerseyNo', playerNo: from, playerName: name, newNo: to, memo });
            // no-cors 라 답을 못 읽음 → 기록을 다시 받아 맨 위 줄이 방금 것인지 확인 (서버가 늦으면 한 번 더)
            let hit = null;
            for (let t = 0; t < 3 && !hit; t++) {
                if (t) await wait(1500);
                const r = await getJ('action=jerseyLog').catch(() => null);
                if (r && r.result === 'success' && Array.isArray(r.rows)) {
                    D = r; if (r.cfg) setCfg(r.cfg);
                    hit = r.rows.slice(0, 5).find(x => nsp(x.name) === nsp(name) && x.from === from && x.to === to && x.at >= before) || null;
                }
            }
            if (!hit) throw new Error('서버에 반영되지 않았어요. 권한 · 네트워크를 확인하고 다시 눌러 주세요 (같은 번호가 이미 쓰이고 있을 수도 있어요)');
            S = null;
            try { if (typeof loadGoogleSheetData === 'function') await loadGoogleSheetData({ force: true }); } catch (e) {}
            draw();
            note('done', `${name} ${from} → ${to}번으로 바꿨어요 ✓`, hit.cn ? `보호자 연락망 ${hit.cn}줄도 같이 바꿨어요 · 예전 기록은 그대로 이어져요` : '예전 기록은 그대로 이어져요', { ms: 5000 });
        } catch (err) {
            if (S) S.busy = false; draw();
            note('fail', null, err.message);
        }
    }

    async function saveCfg(k, v) {
        const c = Object.assign({}, (D && D.cfg) || cfgNow());
        c[k] = k === 'dup' ? v === '1' : v;
        if (JSON.stringify(c) === JSON.stringify((D && D.cfg) || cfgNow())) return;
        note('saving', '배번 관리 설정 저장하는 중이캉');
        try {
            await postApi({ action: 'setNoChgCfg', cfg: c });
            const r = await getJ('action=jerseyLog');
            if (!r || !r.cfg) throw new Error('서버에서 저장 결과를 확인하지 못했어요 (네트워크 확인 후 다시 눌러 주세요)');
            if (r.cfg.who !== c.who || r.cfg.view !== c.view || !!r.cfg.dup !== !!c.dup) throw new Error('서버에 반영되지 않았어요 (권한 또는 네트워크)');
            D = r; setCfg(r.cfg); draw();
            try { if (typeof updateAdminUI === 'function') updateAdminUI(); } catch (e) {}
            note('done', `배번 관리 설정 저장 ✓`, `바꾸기: ${whoTxt(r.cfg)} · 기록 보기: ${r.cfg.view === 'admin' ? '운영진 모두' : '대표님 · 개발자'} · 겹치는 번호 ${r.cfg.dup ? '허용' : '막기'}`);
        } catch (err) { note('fail', null, err.message); }
    }

    function onClick(e) {
        const b = e.target.closest('[data-jn]'); if (!b) return;
        const a = b.dataset.jn, i = a.indexOf(':'), cmd = i === -1 ? a : a.slice(0, i), v = i === -1 ? '' : a.slice(i + 1);
        if (cmd === 'x') { close(); return; }
        if (cmd === 'more') { allLog = !allLog; draw(); return; }
        if (cmd === 'f') { F = v; draw(); return; }
        if (cmd === 'p') { const p = roster()[+v]; if (!p) return; S = { p, val: '', memo: '', busy: false, focus: !!(D && D.can) && !matchMedia('(pointer: coarse)').matches }; draw(); return; }
        if (cmd === 'shx') { if (S && !S.busy) closeSheet(); return; }
        if (cmd === 'pick') { if (!S || S.busy) return; S.val = v; const inp = document.getElementById('jnNew'); if (inp) inp.value = v; refreshCheck(); return; }
        if (cmd === 'go') { save(); return; }
        if (cmd === 'cfg') { const [k, val] = v.split(':'); saveCfg(k, val); return; }
        if (cmd === 'part') { const k = v.indexOf(':'), id = k === -1 ? v : v.slice(0, k), pt = PARTS.find(x => x.id === id); if (pt && pt.click && S) safe(() => pt.click(k === -1 ? '' : v.slice(k + 1), S.p, ctxOf())); return; }
    }

    // 👥 v2.239.0 (D41-01): 선수 · 가족 관리에서 「배번 관리에서 바꾸기」 → 그 선수 바꾸기 창을 바로 엶
    function openFor(no, name) {
        open();
        const p = roster().find(x => Number(x.no) === Number(no) && nsp(x.name) === nsp(name));
        if (p) { S = { p, val: '', memo: '', busy: false, focus: canChange() && !matchMedia('(pointer: coarse)').matches }; draw(); }
    }

    window.JN = { open, openFor, retry, close, isOpen, sheetOpen, closeTop, canView, canChange, cfg: cfgNow, setCfg, addPart, _d: () => D };
})();
