// ==========================================================
// 🦉 부캉이 둘러보기 (v2.234.0 · 첫 방문 안내 A안)
//   · 이 기기에서 처음 로그인한 분에게 한 번: 부캉이가 탭 몇 곳을 차례로 짚어 줌 (화면 배치는 그대로, 위에 얹기만)
//   · 「처음」 = 이 스크립트를 읽을 때 저장본(daeyeon_snap)도, 둘러보기 기록(daeyeon_tour_seen)도 없는 기기
//     → 이미 쓰던 분에게는 저절로 안 뜨고, 「👤 내 정보 ▾ → 🦉 앱 둘러보기」로 언제든 다시 봄
//   · 서버 · 시트 호출 없음. 안 보이는 탭(손님 · 권한에 따라 숨은 탭)은 건너뜀
//   · index.html 이 부르는 것: bkWelcome → TOUR.kick() / wnCheck · dpCheck 는 TOUR.pending() 이면 기다림
//     뒤로가기: openLayerCount · closeTopLayer 에 TOUR.isOpen() · TOUR.close()
//   · 끝나면 index.html 의 wnCheck · dpCheck 를 다시 불러 새 곡 알림 · 청소 당번 창이 이어서 뜨게 함
// ==========================================================
(function () {
    'use strict';
    const SEEN_KEY = 'daeyeon_tour_seen', TOUR_ID = 'tour-2026-12';
    const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const seen = () => ls(SEEN_KEY) === TOUR_ID;
    const mark = () => { try { localStorage.setItem(SEEN_KEY, TOUR_ID); } catch (e) {} };
    // 처음 기기인지는 지금(로그인 전) 정해 둠 — 로그인하면 바로 저장본이 생기므로
    let fresh = !seen() && !ls('daeyeon_snap');

    const STEPS = [
        { t: '안녕하세요, 부캉이에요!', d: '대연초 야구부 앱을 30초 만에 같이 둘러봐요. 언제든 「건너뛰기」를 누르면 끝나요.', bk: 'cheer' },
        { sel: '#tabBtnToday', t: '🏠 오늘', d: '다음 일정, 날씨, 우리 집이 할 일을 한 화면에 모았어요. 앱을 열면 여기부터 보여요.' },
        { sel: '#tabBtnSchedule', t: '📅 일정', d: '경기 · 훈련 일정을 달력으로 봐요. 일정을 누르면 집합 시간 · 장소 · 참석 응답이 나오고, 구장 길찾기도 여기서 해요.' },
        { sel: '#tabBtnNotice', t: '📢 공지', d: '새 공지가 오면 빨간 점이 붙어요. 투표 · 설문도 여기서 답해요.' },
        { sel: '.main-tab[data-tab="roster"]', t: '👥 명단', d: '선수 카드를 누르면 주제곡과 기록을 볼 수 있어요. 위쪽 고르기에서 학년별로 나눠 봐요.' },
        { sel: '#tabBtnMusic', t: '🎵 음악', d: '선수 주제곡과 응원가를 모아 듣는 곳이에요.' },
        { sel: '#tabBtnGames', t: '🎮 게임', d: '아이들과 같이 하는 야구 게임 모음이에요.' },
        { sel: '#tabBtnAdmin', t: '⚙️ 관리', d: '운영진에게만 보이는 메뉴예요. 명단 · 일정 · 공지를 여기서 고쳐요.' },
        { sel: 'header .hd-mic', t: '🎙 부캉이에게 묻기', d: '「다음 경기 언제야?」 「구장 길찾기」처럼 말이나 글로 물어보면 부캉이가 찾아 줘요.' },
        { sel: '#adminLoginBtn', t: '👤 내 정보', d: '로그아웃과 앱 버전이 여기 있어요. 이 안내는 여기서 「🦉 앱 둘러보기」로 다시 볼 수 있어요.', bk: 'win', last: true }
    ];

    let blocked = false, dim = null, ov = null, hole = null, card = null, list = [], idx = 0, prevFocus = null, kickT = null, kickUntil = 0, onResize = null;
    const zoom = () => { try { return (typeof getUiZoom === 'function' ? getUiZoom() : 1) || 1; } catch (e) { return 1; } };
    const visible = el => { if (!el || el.hidden) return false; const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden'; };
    const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function ready() {
        const R = document.documentElement;
        if (!R.classList.contains('is-authenticated') || R.classList.contains('dy-intro')) return false;
        const lock = document.getElementById('lockOverlay'); if (lock && lock.style.display === 'flex') return false;
        const tabs = document.getElementById('mainTabs'); if (!visible(tabs)) return false;
        if ([...document.querySelectorAll('.modal')].some(m => m.style.display === 'flex')) return false;   // 공지 팝업 등은 닫힌 뒤에
        if (document.querySelector('.bka-pan:not([hidden]), .cf-layer:not(.out)')) return false;
        return true;
    }

    // 로그인 뒤 index.html 이 부름: 처음 기기면 화면이 갖춰질 때까지 잠깐 기다렸다가 시작 (최대 40초)
    function kick() {
        if (!fresh || seen() || ov) return;
        if (!kickUntil) kickUntil = Date.now() + 40000;
        clearTimeout(kickT);
        kickT = setTimeout(() => {
            if (!fresh || seen() || ov) return;
            if (window.S3D && S3D.isOpen()) { kickUntil = 0; kick(); return; }   // 🧊 v2.246.0: 3D 화면을 보는 중이면 닫을 때까지 기다림
            if (ready()) { start(); return; }
            if (Date.now() < kickUntil) kick(); else { fresh = false; blocked = false; again(); }   // 못 띄웠으면 다른 알림을 막지 않음
        }, 900);
    }

    function again() {   // 기다리던 새 곡 알림 · 청소 당번 창
        try { if (typeof wnCheck === 'function') wnCheck(); } catch (e) {}
        try { if (typeof dpCheck === 'function') dpCheck(); } catch (e) {}
    }

    function build() {
        ov = document.createElement('div'); ov.className = 'tr-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '부캉이 둘러보기');
        ov.innerHTML = '<div class="tr-dim" aria-hidden="true"></div><div class="tr-hole" aria-hidden="true"></div><div class="tr-card" tabindex="-1"></div>';
        dim = ov.querySelector('.tr-dim'); hole = ov.querySelector('.tr-hole'); card = ov.querySelector('.tr-card');
        ov.addEventListener('click', e => {
            const b = e.target.closest('[data-tr]');
            if (!b) return;
            const a = b.dataset.tr;
            if (a === 'next') go(idx + 1); else if (a === 'prev') go(idx - 1); else close();
        });
        ov.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); close(); }
            else if (e.key === 'ArrowRight') go(idx + 1);
            else if (e.key === 'ArrowLeft') go(idx - 1);
        });
        // 화면 뒤쪽이 스크롤되지 않게
        ov.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
        ov.addEventListener('wheel', e => e.preventDefault(), { passive: false });
        document.body.appendChild(ov);
        onResize = () => place();
        window.addEventListener('resize', onResize);
    }

    function start() {
        if (ov) return;
        list = STEPS.filter(s => !s.sel || visible(document.querySelector(s.sel)));
        if (list.length < 2) { const w = fresh || blocked; fresh = false; blocked = false; if (w) again(); return; }
        mark();   // 중간에 앱을 닫아도 다음에 또 뜨지 않게
        const mm = document.getElementById('meMenu'); if (mm) mm.hidden = true;
        prevFocus = document.activeElement;
        build();
        go(0);
        requestAnimationFrame(() => ov && ov.classList.add('on'));
    }

    function go(i) {
        if (!ov) return;
        if (i < 0) i = 0;
        if (i >= list.length) { close(); return; }
        idx = i;
        const s = list[i], n = list.length;
        const dots = list.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
        card.innerHTML = `<div class="tr-top"><span class="tr-bk" style="background-image:var(--bk-${s.bk || 'img'})" aria-hidden="true"></span>
            <div class="tr-tx"><b>${esc(s.t)}</b><p>${esc(s.d)}</p></div></div>
            <div class="tr-ft"><span class="tr-dots" aria-label="${i + 1} / ${n}">${dots}</span>
            ${i === n - 1 ? '' : '<button type="button" class="tr-skip" data-tr="x">건너뛰기</button>'}
            ${i > 0 ? '<button type="button" class="tr-prev" data-tr="prev" aria-label="이전">‹</button>' : ''}
            <button type="button" class="tr-next" data-tr="next">${i === n - 1 ? '시작하기' : (i === 0 ? '둘러보기' : '다음')}</button></div>`;
        const el = s.sel && document.querySelector(s.sel);
        if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {} }
        place();
        const nb = card.querySelector('.tr-next'); if (nb) { try { nb.focus({ preventScroll: true }); } catch (e) {} }
    }

    // 짚는 곳(구멍)과 말풍선 자리 — body 에 CSS zoom 이 걸려 있어 화면 좌표를 배율로 나눔 (openMeMenu 와 같은 방식)
    function place() {
        if (!ov) return;
        const s = list[idx], z = zoom();
        const W = document.documentElement.clientWidth / z, H = window.innerHeight / z;
        const el = s.sel && document.querySelector(s.sel);
        const cw = Math.min(340, W - 24);
        card.style.width = cw + 'px';
        if (!el || !visible(el)) {   // 첫 인사: 가운데
            hole.classList.add('none');
            dim.style.clipPath = '';
            card.style.left = ((W - cw) / 2) + 'px';
            card.style.top = Math.max(12, (H - card.offsetHeight) / 2) + 'px';
            card.classList.remove('up', 'down');
            return;
        }
        hole.classList.remove('none');
        const r = el.getBoundingClientRect(), pad = 6;
        const L = r.left / z - pad, T = r.top / z - pad, w = r.width / z + pad * 2, h = r.height / z + pad * 2;
        Object.assign(hole.style, { left: L + 'px', top: T + 'px', width: w + 'px', height: h + 'px' });
        // 어두운 막에 둥근 구멍 (큰 box-shadow 는 화면 가장자리에 붙은 버튼에서 안 그려지는 휴대폰이 있어 clip-path 로)
        const rr = Math.min(14, w / 2, h / 2), f = n => Math.round(n * 10) / 10;
        dim.style.clipPath = `path(evenodd, "M0 0H${f(W)}V${f(H)}H0Z M${f(L + rr)} ${f(T)}H${f(L + w - rr)}A${rr} ${rr} 0 0 1 ${f(L + w)} ${f(T + rr)}V${f(T + h - rr)}A${rr} ${rr} 0 0 1 ${f(L + w - rr)} ${f(T + h)}H${f(L + rr)}A${rr} ${rr} 0 0 1 ${f(L)} ${f(T + h - rr)}V${f(T + rr)}A${rr} ${rr} 0 0 1 ${f(L + rr)} ${f(T)}Z")`;
        const below = T + h / 2 < H / 2;
        const ch = card.offsetHeight;
        let top = below ? T + h + 14 : T - ch - 14;
        top = Math.max(10, Math.min(top, H - ch - 10));
        let left = L + w / 2 - cw / 2;
        left = Math.max(12, Math.min(left, W - cw - 12));
        card.style.left = left + 'px'; card.style.top = top + 'px';
        card.classList.toggle('down', below); card.classList.toggle('up', !below);
        const ax = Math.max(18, Math.min(cw - 18, L + w / 2 - left));   // 꼬리 위치
        card.style.setProperty('--tr-ax', ax + 'px');
    }

    function close() {
        if (!ov) return;
        const o = ov;
        ov = null; dim = null; hole = null; card = null;
        window.removeEventListener('resize', onResize);
        o.classList.remove('on');
        setTimeout(() => { if (o.parentNode) o.parentNode.removeChild(o); }, 220);
        try { if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true }); } catch (e) {}
        const wait = fresh || blocked;
        fresh = false; blocked = false;
        if (wait) again();   // 둘러보는 동안 미뤄 둔 창이 있으면 이어서
    }

    window.TOUR = {
        kick: kick,
        start: function () { fresh = false; start(); },   // 「🦉 앱 둘러보기」 (다시 보기)
        close: close,
        isOpen: () => !!ov,
        pending: () => { const p = !!ov || (fresh && !seen()); if (p) blocked = true; return p; }   // 둘러보는 중이거나 처음 기기에서 기다리는 중 → 새 곡 알림 · 청소 당번 창은 뒤로
    };
})();
