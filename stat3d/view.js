// ==========================================================
// 🧊 3D 기록 화면 (stat3d/view.js) — 위 막대 · 탭 · 설명판 · 이미지/영상 저장. 장면은 sc-*.js 가 S3V.def() 로 등록
//   장면: { icon, name, place:'field'|'hall', ok(ctx), build(e) → { view, from, hud(), act(), pick(), step(), card(), film(), free() } }
// ==========================================================
(function () {
    'use strict';
    const { T, V, clamp, smooth, canvas, rrect, dispose, FONT, FONTK } = S3E;
    const SC = {}, esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const LOOK = [['night', '🌙', '밤'], ['dusk', '🌇', '노을'], ['day', '☀️', '낮']];
    const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };

    // 글자 폭 어림(em) — 큰 금액처럼 긴 숫자를 칸에 맞춰 줄일 때 씀 (view.css 의 .s3-kp b)
    const wide = v => Math.max(1, [...String(v == null ? '' : v)].reduce((a, c) => a + (/[ -~]/.test(c) ? (/[.,:;'|! ]/.test(c) ? .32 : /[%mwMW@]/.test(c) ? .95 : .64) : 1), 0)).toFixed(2);
    // 설명판 조각
    const H = {
        esc,
        head: (t, s, r) => `<div class="s3-h"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}${r ? `<em>${esc(r)}</em>` : ''}</div>`,
        kp: (L, c) => `<div class="s3-kp${c ? ' c' + c : ''}">${L.map(([l, v, hi, a]) => a ? `<button type="button" data-a="${a[0]}" data-v="${esc(a[1])}" class="${a[2] ? 'on' : ''}${hi ? ' hi' : ''}"><b style="--w:${wide(v)}">${esc(v)}</b><small>${esc(l)}</small></button>` : `<div${hi ? ' class="hi"' : ''}><b style="--w:${wide(v)}">${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>`,
        chips: (a, L, wrap) => `<div class="s3-ch${wrap ? ' wrap' : ''}">${L.map(q => `<button type="button" data-a="${q.a || a}" data-v="${esc(q.v)}"${q.on ? ' class="on" aria-pressed="true"' : q.go ? ' class="go"' : ''}${q.off ? ' disabled' : ''}>${q.c ? `<i style="background:${q.c}"${q.sq ? ' class="sq"' : ''}></i>` : ''}${esc(q.t)}${q.n != null ? ` <em>${esc(q.n)}</em>` : ''}</button>`).join('')}</div>`,
        sel: h => `<div class="s3-sel" role="status">${h}</div>`,
        nav: (t, s, a, b) => `<div class="s3-nav"><button type="button" data-a="step" data-v="-1" aria-label="이전"${a ? '' : ' disabled'}>◀</button><div role="status"><b>${esc(t)}</b><small>${esc(s)}</small></div><button type="button" data-a="step" data-v="1" aria-label="다음"${b ? '' : ' disabled'}>▶</button></div>`,
        note: t => `<p class="s3-note">${esc(t)}</p>`,
        list: L => `<ul class="s3-list">${L.join('')}</ul>`,
        leg: L => `<div class="s3-leg">${L.filter(Boolean).map(([c, t, n]) => `<span><i style="background:${c}"></i>${esc(t)}${n != null ? ` <b>${esc(n)}</b>` : ''}</span>`).join('')}</div>`,
        dot: c => `<i class="s3-dot" style="background:${c}"></i>`,
    };

    class View {
        constructor(el, o) {
            this.el = el; this.o = o; this.ctx = o.ctx; this.kit = o.kit; this.look = LOOK.some(l => l[0] === ls('daeyeon_s3_look')) ? ls('daeyeon_s3_look') : 'night'; if (o.look) this.look = o.look; this.q = s => el.querySelector(s); this.no = 0;
            this.reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
            this.s = new S3E.Stage(this.q('.s3-cv'), { hr: this.kit.hr, reduced: this.reduced, level: o.level, keep: o.keep, onLost: () => this.dead || this.fail('3D 화면이 멈췄어요', '휴대폰 메모리가 모자라면 생길 수 있어요. 닫았다가 다시 열어 주세요.') });
            this.s.onTap = d => { this.hint(); if (this.inst && this.inst.pick) { this.inst.pick(d); this.hud(); } }; this.s.onStep = (dt, t) => { if (this.inst && this.inst.step) this.inst.step(dt, t); };
            this.evs = []; const on = (t, n, f, c) => { t.addEventListener(n, f, c); this.evs.push(() => t.removeEventListener(n, f, c)); };
            on(el, 'click', e => this.click(e)); on(window, 'resize', () => this.size()); on(document, 'visibilitychange', () => { this.s.lt = 0; });
            if (window.ResizeObserver) { this.ro = new ResizeObserver(() => { if (!this.sizing) this.size(true); }); this.ro.observe(this.q('.s3-hud')); }
        }
        async start() { this.tabs(); this.size(); await this.show(this.o.tab && this.list().includes(this.o.tab) ? this.o.tab : this.list()[0], this.o.S); if (!this.dead && !this.o.still) this.s.start(); }
        list() { return this.o.tabs.filter(id => SC[id] && (!SC[id].ok || SC[id].ok(this.ctx))); }
        tabs() { const L = this.list(), b = this.q('.s3-tabs'); b.hidden = L.length < 2; b.innerHTML = L.map(id => `<button type="button" role="tab" data-tab="${id}" aria-selected="${id === this.id}"${id === this.id ? ' class="on"' : ''}>${SC[id].icon} ${esc(SC[id].name)}</button>`).join(''); const on = b.querySelector('.on'); if (on && on.scrollIntoView) { const r = on.offsetLeft - (b.clientWidth - on.offsetWidth) / 2; b.scrollTo({ left: Math.max(0, r), behavior: this.reduced ? 'auto' : 'smooth' }); } }
        // 화면 크기 · 설명판이 가리는 만큼 가운데 옮기기
        size(soft) {
            const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h || this.saving) return; const hud = this.q('.s3-hud'), tabs = this.q('.s3-tabs'), side = getComputedStyle(this.q('.s3-grip')).display === 'none';
            const top = (tabs.hidden ? this.q('.s3-top').offsetHeight : tabs.offsetTop + tabs.offsetHeight) - 4; this.sizing = true;
            this.s.setInset(side ? { t: top, b: 10, l: 0, r: hud.offsetWidth + 20 } : { t: top, b: this.el.classList.contains('min') ? 40 : hud.offsetHeight + 4, l: 0, r: 0 }); if (!soft || w !== this.s.W || h !== this.s.H) this.s.resize(w, h); this.sizing = false;
            const hint = this.q('.s3-hint'); hint.style.bottom = (side ? 22 : this.s.inset.b + 14) + 'px'; if (this.inst && this.inst.size) this.inst.size(w, h);
        }
        fade(on) { this.q('.s3-fade').classList.toggle('off', !on); return new Promise(r => setTimeout(r, this.reduced || this.o.still ? 0 : on ? 240 : 0)); }
        async show(id, keep) {
            const d = SC[id]; if (!d) return; const n = ++this.no; const first = !this.inst; if (!first) await this.fade(true); if (n !== this.no || this.dead) return; this.clear(); this.id = id; this.tabs(); this.title();
            const s = this.s, g = new T.Group(), e = { s, g, v: this, ctx: this.ctx, kit: this.kit, H, look: this.look, S: keep || {} }; this.grp = g; let inst;
            this.wait(first ? null : d.name); await new Promise(r => setTimeout(r, 30));
            try {
                if (d.place === 'hall') s.gallery(d.hall); else s.stadium(this.look); s.touched = false; s.spin = 0; s.lim = { ph: [0.12, 1.52], zoom: [0.35, 2.2], pan: 0 }; s.roll = 0; s.cheer = 0; s.onHover = null; s.onDrag = null; s.locked = false; s.under = false;
                inst = await d.build(e);
            } catch (er) { console.warn('3D 장면', id, er); if (n === this.no && !this.dead) this.fail('화면을 못 만들었어요', '인터넷 연결을 확인하고 다시 눌러 주세요.', () => this.show(id, keep)); return; }
            if (n !== this.no || this.dead) { dispose(g); if (inst && inst.free) inst.free(); return; }
            s.scene.add(g); this.inst = inst; this.state = e.S; this.lookBtn(d.place === 'hall'); this.hud(); this.size(); if (inst.from && !this.reduced && !this.o.still) { s.view(inst.from); s.view(inst.view, inst.dur || 2.2, S3E.outCubic); } else s.view(inst.view);
            if (inst.spin) s.spin = inst.spin; this.wait(false); this.fade(false); if (!ls('daeyeon_s3_hint') && !this.o.still) { ls('daeyeon_s3_hint', '1'); this.hint('👆 밀어서 돌리고 · 🤏 벌려서 확대 · 톡 눌러 보기', 5200); }
        }
        clear() { const s = this.s; if (this.inst && this.inst.free) try { this.inst.free(); } catch (e) {} this.inst = null; s.clearTw(); s.fly = null; s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; if (this.grp) { this.grp.traverse(o => { if (o.userData.free) o.userData.free(); }); dispose(this.grp); this.grp = null; } }
        title() { const c = this.ctx, d = SC[this.id]; this.q('.s3-ti').innerHTML = `<b>${esc(c.title || d.name)}</b><small>${esc((c.sub ? c.sub + ' · ' : '') + d.name)}</small>`; }
        lookBtn(off) { const b = this.q('[data-s3="look"]'), i = LOOK.findIndex(l => l[0] === this.look); b.hidden = !!off; b.textContent = LOOK[i][1]; b.setAttribute('aria-label', `분위기 바꾸기 (지금 ${LOOK[i][2]})`); }
        hud() { if (!this.inst) return; const b = this.q('.s3-body'), y = b.scrollTop; b.innerHTML = this.inst.hud(); b.scrollTop = y; b.querySelectorAll('.s3-ch').forEach(c => { const on = c.querySelector('.on'); if (on && c.scrollWidth > c.clientWidth) c.scrollLeft = Math.max(0, on.offsetLeft - c.clientWidth / 2 + on.offsetWidth / 2); }); const a = this.q('.s3-sr'); if (this.inst.say) a.textContent = this.inst.say(); }
        hint(t, ms) { const h = this.q('.s3-hint'); clearTimeout(this.ht); if (!t) { h.classList.remove('on'); return; } h.textContent = t; h.classList.add('on'); this.ht = setTimeout(() => h.classList.remove('on'), ms || 2600); }
        wait(t) { const w = this.q('.s3-load'); if (t === false) { w.classList.add('off'); return; } if (t) { w.classList.remove('off'); w.innerHTML = `<div class="ball"></div><b>${esc(t)}</b><small>잠깐만요…</small>`; } }
        fail(t, s, again) { const w = this.q('.s3-load'); w.classList.remove('off'); w.innerHTML = `<div style="font-size:46px">🧤</div><b>${esc(t)}</b><small>${esc(s || '')}</small><button type="button" data-s3="${again ? 'again' : 'close'}">${again ? '다시 해 보기' : '닫기'}</button>`; this.again = again; }
        click(e) {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.tab) { if (b.dataset.tab !== this.id) this.show(b.dataset.tab); return; }
            if (b.classList.contains('s3-grip')) { this.el.classList.toggle('min'); setTimeout(() => this.size(true), 20); return; }
            switch (b.dataset.s3) {
                case 'close': if (this.o.onClose) this.o.onClose(); return;
                case 'again': this.wait('다시 여는 중'); if (this.again) this.again(); return;
                case 'look': { const i = (LOOK.findIndex(l => l[0] === this.look) + 1) % 3; this.look = LOOK[i][0]; ls('daeyeon_s3_look', this.look); this.show(this.id, this.state); this.hint(`${LOOK[i][1]} ${LOOK[i][2]} 야구장`); return; }
                case 'shot': this.shot(); return;
                case 'film': this.film(); return;
                case 'dlgx': this.dlg(null); return;
                case 'save': this.save(); return;
                case 'share': this.share(); return;
            }
            if (b.dataset.a && this.inst && this.inst.act) { const r = this.inst.act(b.dataset.a, b.dataset.v, b); if (r !== false) this.hud(); }
        }

        // ---------- 이미지 · 영상 저장 ----------
        // 저장용 그림: 3D 화면을 저장 크기로 다시 그리고 제목 · 숫자 · 색 설명을 덧붙임
        frame(cx, W, H0, o) {
            const c = this.inst.card ? this.inst.card() : {}, k = W / 1080, d = SC[this.id], foot = o.foot, x = cx; x.drawImage(this.s.cv, 0, 0, W, H0); x.save(); x.scale(k, k); const w = 1080, h = H0 / k;
            let g = x.createLinearGradient(0, 0, 0, 230); g.addColorStop(0, 'rgba(4,7,15,.9)'); g.addColorStop(1, 'rgba(4,7,15,0)'); x.fillStyle = g; x.fillRect(0, 0, w, 230);
            const fit = (t, wt, s, max, f) => { do { x.font = `${wt} ${s}px ${f || FONTK}`; s -= 2; } while (s > 18 && x.measureText(t).width > max); };
            x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#fff'; fit(c.title || this.ctx.title || d.name, 800, 62, 820); x.fillText(c.title || this.ctx.title || d.name, 48, 92); x.fillStyle = '#ffd23f'; fit(`${d.icon} ${c.sub || d.name}`, 700, 34, 900); x.fillText(`${d.icon} ${c.sub || d.name}`, 48, 146);
            g = x.createLinearGradient(0, h - foot - 70, 0, h); g.addColorStop(0, 'rgba(5,9,20,0)'); g.addColorStop(70 / (foot + 70), 'rgba(5,9,20,.86)'); g.addColorStop(1, 'rgba(5,9,20,.97)'); x.fillStyle = g; x.fillRect(0, h - foot - 70, w, foot + 70);
            const L = (c.stats || []).slice(0, 5), cw = (w - 96 - (L.length - 1) * 16) / Math.max(1, L.length); let y = h - foot + 4;
            L.forEach(([l, v], i) => { const X = 48 + i * (cw + 16); x.fillStyle = 'rgba(255,255,255,.09)'; rrect(x, X, y, cw, 118, 20); x.fill(); x.textAlign = 'center'; x.fillStyle = i ? '#fff' : '#ffd23f'; fit(String(v), 800, 50, cw - 18); x.fillText(v, X + cw / 2, y + 60); x.fillStyle = '#b9c5de'; fit(String(l), 600, 27, cw - 14); x.fillText(l, X + cw / 2, y + 99); }); if (L.length) y += 118;
            if (c.legend && c.legend.length) { x.font = `600 25px ${FONTK}`; x.textAlign = 'left'; const tw = c.legend.reduce((a, q) => a + x.measureText(q[1]).width + 52, -18); let X = Math.max(40, (w - tw) / 2); const z = Math.min(1, (w - 80) / tw); x.save(); x.translate(X, y + 44); x.scale(z, z); let q0 = 0; for (const [col, t] of c.legend) { x.fillStyle = col; x.beginPath(); x.arc(q0 + 11, -9, 10, 0, 7); x.fill(); x.fillStyle = '#dbe3f4'; x.fillText(t, q0 + 30, 0); q0 += x.measureText(t).width + 52; } x.restore(); y += 46; }
            if (c.note) { x.textAlign = 'center'; x.fillStyle = '#9fadc9'; fit(c.note, 500, 23, w - 90); x.fillText(c.note, w / 2, y + 40); }
            x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `800 28px ${FONTK}`; x.fillText('대연초등학교 야구부', w / 2, h - 28); x.restore();
        }
        async stagedSave(W, H0, fn) {   // 저장하는 동안만 화면 크기를 바꿔 그리고 되돌림
            const s = this.s, c = this.inst.card ? this.inst.card() : {}, foot = 86 + ((c.stats || []).length ? 118 : 0) + ((c.legend || []).length ? 46 : 0) + (c.note ? 40 : 0), k = W / 415, old = Object.assign({}, s.inset), zoom = s.ob.zoom; this.saving = true; s.busy = true;
            try { s.setInset({ t: 160 / 1080 * 415, b: foot / 1080 * 415, l: 0, r: 0 }); s.resize(415, 415 * H0 / W, k); if (this.inst.size) this.inst.size(415, 415 * H0 / W); return await fn(foot); }
            finally { this.saving = false; s.busy = false; s.inset = old; s.ob.zoom = zoom; s.resize(this.el.clientWidth, this.el.clientHeight); this.size(); }
        }
        async shot() {
            if (!this.inst || this.saving) return; this.dlg('<b>📷 이미지를 만드는 중…</b>'); await new Promise(r => setTimeout(r, 60)); const W = 1080, H0 = 1350;
            try { const c = canvas(W, H0), x = c.getContext('2d'); await this.stagedSave(W, H0, async foot => { this.s.draw(true); this.frame(x, W, H0, { foot }); }); const b = await new Promise((r, n) => c.toBlob(q => q ? r(q) : n(new Error('toBlob')), 'image/png')); this.out(b, 'png'); }
            catch (e) { console.warn(e); this.dlg('<b>이미지를 못 만들었어요</b><small>잠시 뒤 다시 눌러 주세요.</small><div class="row"><button type="button" data-s3="dlgx">닫기</button></div>'); }
        }
        async film() {
            if (!this.inst || this.saving) return; this.dlg('<b>🎬 영상을 만드는 중…</b><small>화면을 켜 둔 채로 잠깐 기다려 주세요</small><div class="bar"><i></i></div><div class="row"><button type="button" data-s3="dlgx">그만두기</button></div>'); this.stopFilm = false; await new Promise(r => setTimeout(r, 60));
            try { await this.o.need('film'); const W = 720, H0 = 1280, c = canvas(W, H0), x = c.getContext('2d', { alpha: false }), s = this.s, I = this.inst, sec = I.filmSec || 8, fps = 30, N = Math.round(sec * fps), bar = this.q('.s3-dlg .bar i'); let out;
                await this.stagedSave(W, H0, async foot => { const o0 = Object.assign({}, s.ob), tc = s.touched; s.fly = null; if (I.filmStart) I.filmStart(); s.touched = true; let pi = -1;
                    out = await S3F.record(c, { fps, frames: N, bitrate: 9e6, stop: () => this.stopFilm || this.dead, draw: i => { const t = i / fps; if (I.film) I.film(t, sec); else s.ob.th = o0.th + smooth(i / N) * Math.PI * 2; s.place(); for (s._dt = 1 / fps; pi < i; pi++) s.step(1 / fps); s.draw(i === 0); this.frame(x, W, H0, { foot }); if (bar) bar.style.width = (i / N * 100).toFixed(1) + '%'; } }); if (I.filmEnd) I.filmEnd(); Object.assign(s.ob, o0); s.touched = tc; });
                if (this.stopFilm || !out) { this.dlg(null); return; } this.out(out.blob, out.ext); }
            catch (e) { console.warn(e); this.dlg('<b>이 기기에서는 영상을 만들 수 없어요</b><small>이미지 저장(📷)은 쓸 수 있어요.</small><div class="row"><button type="button" data-s3="dlgx">닫기</button></div>'); }
        }
        out(b, ext) { const u = URL.createObjectURL(b), v = ext !== 'png', c = this.ctx; this.file = { b, u, n: `daeyeon-3d-${this.id}${c.file ? '-' + c.file : ''}.${ext}`.replace(/\s+/g, '') }; let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [new File([b], this.file.n, { type: b.type })] })); } catch (e) {} this.dlg((v ? `<video src="${u}" autoplay loop muted playsinline></video>` : `<img src="${u}" alt="저장할 이미지 미리 보기">`) + `<div class="row"><button type="button" class="pri" data-s3="save">⬇️ ${v ? '영상' : '이미지'} 저장</button>${can ? '<button type="button" data-s3="share">📤 공유</button>' : ''}<button type="button" data-s3="dlgx">닫기</button></div><small>누르면 사진첩이나 다운로드 폴더에 저장돼요</small>`); }
        save() { const f = this.file; if (!f) return; const a = document.createElement('a'); a.href = f.u; a.download = f.n; document.body.appendChild(a); a.click(); a.remove(); this.hint('⬇️ 저장했어요 — 다운로드 폴더를 열어 보세요', 3600); }
        async share() { const f = this.file; if (!f) return; try { await navigator.share({ files: [new File([f.b], f.n, { type: f.b.type })] }); } catch (e) { if (e && e.name !== 'AbortError') this.save(); } }
        dlg(h) { const d = this.q('.s3-dlg'); if (h == null) { this.stopFilm = true; d.hidden = true; d.innerHTML = ''; if (this.file) { const u = this.file.u; setTimeout(() => URL.revokeObjectURL(u), 30000); this.file = null; } return; } d.hidden = false; d.innerHTML = h; const b = d.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
        // 뒤로 가기 한 번 = 맨 위에 뜬 것부터 닫기
        back() { if (!this.q('.s3-dlg').hidden) { this.dlg(null); return true; } if (this.inst && this.inst.back && this.inst.back()) { this.hud(); return true; } return false; }
        dispose() { this.dead = true; this.no++; this.stopFilm = true; clearTimeout(this.ht); if (this.ro) this.ro.disconnect(); this.evs.forEach(f => f()); this.clear(); this.s.dispose(); }
    }
    window.S3V = { def(id, d) { d.id = id; SC[id] = d; }, SC, View, H, LOOK };
})();
