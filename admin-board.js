// ==========================================================
// 🗂 관리 탭 메뉴판 (v2.239.0 · D41-01 · 하코 12-19 A안 「메뉴판 + 전체 화면」)
//   · 관리 탭 첫 화면 = 묶음별 타일 (자주 쓰는 일 · 명단 · 가족 · 팀 운영 · 화면 · 기능 설정 · 시스템)
//   · 타일을 누르면: 버튼형 기능은 그 기능을 그대로 열고, 접는 칸이던 설정(집행부 · 순위 보드 · 청소 당번 …)은 전체 화면으로 열림
//     → 예전 칸(DOM)을 전체 화면 안으로 옮겨 그대로 씀 · 닫으면 제자리로 (기능 · 저장 방식은 하나도 안 바뀜)
//   · 타일이 보이는지는 예전 버튼 · 칸이 보이는지(역할 · 슈퍼관리자 설정)를 그대로 따름 · 작은 글씨는 예전 칸의 요약 글
//   · 새 관리 기능을 만들면 DEFS 에 한 줄 더하기 (하코 원칙: 시트를 직접 고칠 일이 없게, 모든 기능은 관리 탭에서)
// ==========================================================
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const role = () => { try { return currentRole || ''; } catch (e) { return ''; } };
    const shown = id => { const el = $(id); return !!el && el.style.display !== 'none'; };
    const txt = id => { const el = $(id); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };
    const stOf = id => { const el = $(id); const s = el && el.querySelector('.uni-st'); return s ? s.textContent.trim() : ''; };
    const press = id => { const el = $(id); if (el) el.click(); };
    const FAMV = ['dev', 'super', 'sub', 'general', 'vsuper', 'vgeneral'];

    // 묶음마다 [아이콘, 이름, 보이기(), 작은 글씨(), 누르기 — 'g:칸id' 면 전체 화면 · 함수면 실행, 새 기능 표시]
    const DEFS = [
        ['⭐ 자주 쓰는 일', [
            ['🚨', '비상 연락', () => shown('btnEmergencyContacts'), () => '보호자 연락망', () => press('btnEmergencyContacts')],
            ['📅', '일정 추가', () => shown('adminGroupContent'), () => '한 줄씩 넣기', () => { showMainTab('schedule'); openEventEditor(null); }],
            ['📋', '글로 일정 넣기', () => shown('adminGroupContent'), () => '카톡 글 붙여 넣기', () => { showMainTab('schedule'); openEventImport(); }],
            ['✏️', '새 공지', () => shown('adminGroupContent'), () => '팝업 공지도', () => { showMainTab('notice'); openNoticeEditor(null); }],
            ['🧾', '유니폼 주문 집계', () => shown('btnViewOrders'), () => '주문 · 발주', () => press('btnViewOrders')],
        ]],
        ['👥 명단 · 가족', [
            ['👥', '선수 · 가족 관리', () => FAMV.indexOf(role()) !== -1 && !!window.FAM, () => {
                const n = window.FAM && FAM.pend() != null ? FAM.pend() : (window.FAM_PEND || 0);
                return n ? `<span class="ab-badge">${n}</span> 새 보호자 확인` : '정보 고치기 · 신입 · 보호자';
            }, () => FAM.open(), true],
            ['🔢', '배번 관리', () => shown('btnJerseyNo'), () => '배번 바꾸기 · 기록', () => press('btnJerseyNo')],
            ['🎓', '졸업 처리', () => FAMV.indexOf(role()) !== -1 && !!window.GRAD, () => '6학년 → 졸업생 · 배번 비우기', () => GRAD.open(), true],   // 🎓 v2.241.0 (D44-01)
            ['🎓', '새 학년도', () => shown('adminGroupSeason'), () => txt('seasonStat') || '졸업 · 학년 올리기', 'g:adminGroupSeason'],
            ['📞', '집행부 버튼', () => shown('adminGroupOfc'), () => txt('ofaSum') || '맡는 분 고르기', 'g:adminGroupOfc'],
        ]],
        ['🗓 팀 운영', [
            ['🧹', '청소 당번', () => shown('adminGroupDuty'), () => txt('dtySum') || '순서 · 가족', 'g:adminGroupDuty'],
            ['💰', '회비 · 장부', () => shown('btnFee'), () => '회비 · 지출', () => press('btnFee')],
            ['🙋', '출석 현황', () => shown('btnRollStats'), () => '출석률 · 선수별', () => press('btnRollStats')],
            ['🏠', '집 숙제', () => shown('btnHomework'), () => '숙제 내기 · 확인', () => press('btnHomework')],
            ['⚾', '선수 기록', () => shown('btnPlayerStats'), () => '타율 · 투수 순위', () => press('btnPlayerStats')],
            ['🧊', '3D 기록실', () => shown('btnPlayerStats') && !!window.S3D, () => '돌려 보는 기록 비교', () => S3D.staff('sky'), true],   // 🧊 v2.246.0 (D54)
        ]],
        ['🎛 화면 · 기능 설정', [
            ['👕', '유니폼 접수', () => shown('btnToggleUniform'), () => onOff(stOf('btnToggleUniform')), () => press('btnToggleUniform')],
            ['🎮', '게임 탭', () => shown('btnToggleGames'), () => onOff(stOf('btnToggleGames')), () => press('btnToggleGames')],
            ['🏅', '학부모 순위 보드', () => shown('adminGroupRank'), () => '공개 범위', 'g:adminGroupRank'],
            ['🔥', '주제곡 인기 순위', () => shown('adminGroupPop'), () => '점수 기간 · 곡 수', 'g:adminGroupPop'],
            ['🤝', '게임 친구랑 대결', () => shown('adminGroupVs'), () => '게임별 켜기 · 끄기', 'g:adminGroupVs'],
            ['🎽', '유니폼 색', () => shown('adminGroupJersey'), () => '학년별 · 코치진 유니폼 색', 'g:adminGroupJersey'],
            ['🌐', '모집 페이지', () => shown('adminGroupJoin'), () => txt('jstSum') || '연락처 · 연도', 'g:adminGroupJoin'],
        ]],
        ['🛠 시스템', [
            ['🔑', '비번 관리', () => shown('btnManagePw'), () => (role() === 'dev' || role() === 'super') ? '역할별 비밀번호' : '내 비밀번호', () => press('btnManagePw')],
            ['📊', '시트 열기', () => shown('btnSheetLink'), () => '문제 확인용 (직접 고치지 않기)', () => press('btnSheetLink')],
            ['🛠', '개발 도구', () => shown('adminGroupDev'), () => '업데이트 기록 · 음악 코드', 'g:adminGroupDev'],
            ['🏟️', '앱 메뉴 3D', () => role() === 'dev' && !!window.S3D, () => '다듬는 중 · 개발자만 보임', () => S3D.menu('park'), true],   // 🧊 v2.251.0 (D55-02): 메뉴 3D 10화면은 여기서만
        ]],
    ];
    function onOff(s) { s = String(s || '').toUpperCase(); return s === 'ON' ? '<span class="ab-on">ON</span> 켜져 있어요' : s === 'OFF' ? '<span class="ab-off">OFF</span> 꺼져 있어요' : '켜기 · 끄기'; }

    let flat = [];
    function render() {
        const box = $('admBoard'); if (!box) return;
        const sec = $('adminSection'); if (sec) sec.classList.add('adm-a');
        flat = [];
        const famN = window.FAM && FAM.pend() != null ? FAM.pend() : (window.FAM_PEND || 0);
        let html = '';
        if (famN && FAMV.indexOf(role()) !== -1 && window.FAM) html += `<button type="button" class="ab-todo" data-ab="fam">🟨 <span><b>새 보호자 확인 ${famN}명</b> · 앱에서 처음 등록한 번호예요</span><i>선수 · 가족 관리 ›</i></button>`;
        DEFS.forEach(([title, items]) => {
            const vis = items.filter(it => { try { return it[2](); } catch (e) { return false; } });
            if (!vis.length) return;
            html += `<div class="ab-sec"><div class="ab-t">${esc(title)}</div><div class="ab-tiles">${vis.map(it => {
                const i = flat.push(it) - 1; let sub = ''; try { sub = it[3](); } catch (e) {}
                return `<button type="button" class="ab-tile${it[5] ? ' new' : ''}" data-ab="${i}"><span class="ic">${it[0]}</span><b>${esc(it[1])}</b><small>${String(sub || '').indexOf('<span') === 0 ? sub : esc(sub)}</small></button>`;
            }).join('')}</div></div>`;
        });
        box.innerHTML = html || '<p class="ab-empty">이 등급에서 쓸 수 있는 관리 기능이 없어요.</p>';
    }
    let rq = 0;
    const later = () => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; if (!isOpen()) render(); }); };

    // ---------- 전체 화면 (예전 칸을 옮겨 와서 씀) ----------
    let cur = null;   // { id, ph(자리표), title }
    const isOpen = () => !!cur;
    function openGroup(id, title, icon) {
        const g = $(id); if (!g) return;
        let el = $('admFull');
        if (!el) {
            el = document.createElement('div'); el.id = 'admFull'; el.className = 'rl-sheet ab-full'; document.body.appendChild(el);
            el.addEventListener('click', e => { if (e.target.closest('[data-abx]')) close(); });
        }
        if (cur) close();
        const ph = document.createComment('admFull-' + id);
        g.parentNode.insertBefore(ph, g);
        el.innerHTML = `<div class="rl-top"><button type="button" data-abx aria-label="닫기">✕</button><b>${icon} ${esc(title)}</b></div><div class="rl-list ab-body"></div>`;
        el.querySelector('.ab-body').appendChild(g);
        cur = { id, ph };
        el.hidden = false; document.body.classList.add('rl-open');
        const fold = g.querySelector('.admin-fold[aria-expanded="false"]');   // 접혀 있던 칸은 펼쳐서 (펼칠 때 서버에 묻는 칸도 그대로)
        if (fold) try { fold.click(); } catch (e) {}
        try { el.querySelector('.rl-list').scrollTop = 0; } catch (e) {}
    }
    function close() {
        const el = $('admFull');
        if (cur) { const g = $(cur.id); if (g && cur.ph.parentNode) cur.ph.parentNode.insertBefore(g, cur.ph); if (cur.ph.parentNode) cur.ph.parentNode.removeChild(cur.ph); cur = null; }
        if (el) el.hidden = true;
        if (!document.querySelector('.rl-sheet:not([hidden]):not(#admFull)')) document.body.classList.remove('rl-open');
        render();
    }

    function onBoard(e) {
        const b = e.target.closest('[data-ab]'); if (!b) return;
        if (b.dataset.ab === 'fam') { if (window.FAM) FAM.open(); return; }
        const it = flat[+b.dataset.ab]; if (!it) return;
        const act = it[4];
        if (typeof act === 'string' && act.indexOf('g:') === 0) openGroup(act.slice(2), it[1], it[0]);
        else if (typeof act === 'function') { try { act(); } catch (err) { console.warn('관리 메뉴', err); } }
    }

    function init() {
        const box = $('admBoard'); if (!box) return;
        box.addEventListener('click', onBoard);
        // 예전 버튼 · 칸이 보이고 숨는 것 · 요약 글이 바뀌는 것을 따라 타일을 다시 그림 (보드 자신은 안 봄)
        const mo = new MutationObserver(later);
        const ids = ['btnEmergencyContacts', 'btnToggleUniform', 'btnToggleGames', 'btnViewOrders', 'btnManagePw', 'btnSheetLink', 'btnPlayerStats', 'btnJerseyNo', 'btnRollStats', 'btnHomework', 'btnFee',
            'adminGroupOfc', 'adminGroupRank', 'adminGroupPop', 'adminGroupVs', 'adminGroupJoin', 'adminGroupSeason', 'adminGroupJersey', 'adminGroupDuty', 'adminGroupContent', 'adminGroupDev'];
        ids.forEach(id => { const el = $(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['style'] }); });
        ['ofaSum', 'jstSum', 'seasonStat', 'jsySum', 'dtySum'].forEach(id => { const el = $(id); if (el) mo.observe(el, { childList: true, characterData: true, subtree: true }); });
        ['btnToggleUniform', 'btnToggleGames'].forEach(id => { const el = $(id); if (el) mo.observe(el, { childList: true, characterData: true, subtree: true }); });
        render();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

    window.ADM = { render, badge: later, isOpen, close, closeTop: close, open: openGroup };
})();
