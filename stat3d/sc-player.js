// ==========================================================
// 🧍 선수별 3D 장면 (stat3d/sc-player.js) — 선수 카드 · 타구 지도 · 시즌 한 바퀴 · 능력 보석 · 투수 · 트로피 방 · 출석 · 숙제
//   숫자는 모두 stat3d/data.js(기록 그대로) — 화면 아래 설명판에 정확한 값을 늘 같이 적음
// ==========================================================
(function () {
    'use strict';
    const { T, V, D2R, clamp, lerp, smooth, outCubic, outBack, polar, canvas, rrect, M, FONT, FONTK, roundBox } = S3E;
    const D = S3DATA, P = S3P, C = D.COL, f3 = D.f3, pc = x => Math.round(x * 100) + '%';
    const left = p => /좌타/.test(p.bt || '');
    const wd = d => String(d || '').slice(2, 10).replace(/-/g, '.');

    // 시즌(연도) 고르기 — 장면끼리 같이 씀
    function season(ctx) { const Y = D.years(ctx.recs.filter(g => (g.ln || []).some(s => (s.ps || []).some(q => D.same(q, ctx.p))) || (g.pit || []).some(q => D.same(q, ctx.p)))); if (ctx.y == null || (ctx.y !== 'all' && !Y.includes(ctx.y))) ctx.y = Y[Y.length - 1] || 'all'; ctx.Y = Y; return D.inYear(ctx.recs, ctx.y); }
    const yearChips = (H, ctx) => ctx.Y && ctx.Y.length > 1 ? H.chips('year', ctx.Y.slice().reverse().map(y => ({ v: y, t: y + '년', on: y === ctx.y })).concat({ v: 'all', t: '전체', on: ctx.y === 'all' })) : '';
    const yName = ctx => ctx.y === 'all' ? '전체 기록' : ctx.y + '년';
    function tile(w, h, draw, k) { k = k || 360; const c = canvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); draw(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

    // ======================================================================
    // ① 선수 카드 — 실사 타자 둘레를 도는 기록판. 「스윙」을 누르면 실제로 친 안타 방향으로 공이 날아감
    // ======================================================================
    S3V.def('card', {
        icon: '⭐', name: '선수 카드', place: 'field',
        async build({ s, g, v, ctx, kit, H }) {
            const p = ctx.p, L = left(p), sg = L ? 1 : -1, cx = 0.8 * sg, col = P.jersey(p); let recs = season(ctx), S = D.season(recs, p), t = S.tot;
            const b = await kit.hero({ no: p.no, hand: L ? 'L' : 'R' }, col); g.add(b.mirror); const tr = new P.Trail('#9fd6ff'), sw = new P.Swing(b, tr); g.add(tr.m);
            const best = () => { const o = { hr: 4, h3: 3, h2: 2, h1: 1 }; return D.balls(recs, { p }).filter(x => x.hit).sort((a, q) => o[q.cat] - o[a.cat] || q.date.localeCompare(a.date))[0] || null; };
            // 뒤에 서는 큰 입체 번호 · 이름
            const th0 = -sg * 0.92, back = (d, side) => [cx - Math.sin(th0) * d + Math.cos(th0) * side, -Math.cos(th0) * d - Math.sin(th0) * side];
            if (+p.no > 0) { const n = new T.Mesh(S3E.textGeo(p.no, { depth: 0.3, bevel: 0.035 }), M.metal('#ffbe2e', { roughness: 0.26, envMapIntensity: 2.6, emissive: '#3a2300' })), [x, z] = back(4.6, sg * 0.2); n.scale.setScalar(2.5); n.position.set(x, 0.02, z); n.rotation.y = th0; n.castShadow = true; g.add(n); }
            const ring = new T.Group(); ring.position.set(cx, 0, 0.02); g.add(ring); ring.add(P.halo('#ffd23f', 1.12, 1.7), P.halo('#3d9bff', 0.98, 1.1)); const bm = P.beam('#ffc94a', 1.1, 2.6, 0.16); ring.add(bm); const du = P.dust('#ffe2a0', 90, [4, 3, 4], 5); du.m.position.set(cx, 0, 0); g.add(du.m);
            // 도는 기록판
            const tiles = [], W = 0.62, HH = 0.4, plate = roundBox(W, HH, 0.03, 0.014, 2), items = () => !t.pa ? [['등번호', +p.no > 0 ? p.no : '', 1], ['학년', /^\d$/.test(p.grade) ? p.grade + '학년' : p.grade], ['포지션', p.pos], ['투 · 타', p.bt]].filter(q => q[1] && q[1] !== '-') : [['타율', f3(t.avg), 1], ['홈런', t.hr], ['OPS', f3(t.ops)], ['타점', t.rbi], ['안타', t.h], ['출루율', f3(t.obp)], ['도루', t.sb], ['장타율', f3(t.slg)]];
            const paint = ([l, val, hi]) => tile(W, HH, (x, w, h) => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = hi ? '#ffd85c' : '#ffffff'; x.font = /[가-힣]/.test(val) ? `800 ${0.15}px ${FONTK}` : `400 ${0.2}px ${FONT}`; x.fillText(val, w / 2, h * 0.43, w * 0.9); x.fillStyle = '#b8cdf5'; x.font = `700 ${0.076}px ${FONTK}`; x.fillText(l, w / 2, h * 0.8); });
            const fresh = () => { const L = items(); tiles.forEach((q, i) => { q.visible = i < L.length; }); L.forEach((it, i) => { let q = tiles[i]; if (!q) { q = tiles[i] = new T.Group(); const gl = new T.Mesh(plate, M.glass(i ? '#2f5bd0' : '#c98a10', { body: 0.42, rim: 1.1, glow: 0.05 })); gl.renderOrder = 5; q.tx = new T.Mesh(new T.PlaneGeometry(W, HH), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, color: new T.Color(1.35, 1.35, 1.35) })); q.tx.position.z = 0.02; q.tx.renderOrder = 6; q.add(gl, q.tx); g.add(q); } if (q.tx.material.map) q.tx.material.map.dispose(); q.tx.material.map = paint(it); q.tx.material.needsUpdate = true; }); };
            fresh(); let a0 = 0.35, grow = v.reduced ? 1 : 0; s.fx.dof = 1; s.fx.foc = 7; s.fx.rng = 30; s.fx.bloom = 0.55;
            const board = () => s.field.board.draw(!t.pa ? { title: '대연초 야구부', big: +p.no > 0 ? p.no : '⚾', sub: p.name, foot: '첫 타석을 기다려요' } : { title: '대연초 야구부', big: f3(t.avg), sub: `${+p.no > 0 ? 'No.' + p.no + ' ' : ''}${p.name}`, foot: `${yName(ctx)} 타율` }); board();
            // 공 하나
            const ball = P.balls(kit, 1), m4 = new T.Matrix4(); ball.visible = false; g.add(ball); let fl = null, ft = 0, rb = null, from = null, info = '';
            const putBall = (q, k) => { m4.makeRotationX(s.t * 20); m4.scale(V(k, k, k)); m4.setPosition(q); ball.setMatrixAt(0, m4); ball.instanceMatrix.needsUpdate = true; };
            const swing = () => {
                if (sw.st !== 'idle') return; const h = best(); s.touched = true; info = h ? `${wd(h.date)} ${h.opp ? 'vs ' + h.opp + ' · ' : ''}${h.inn}회 — <b>${H.esc(h.text)}</b>` : ''; sw.go({ hit: w => {
                    if (rb) { S3E.dispose(rb.mesh); rb = null; } if (!h) return; fl = P.flight(h); fl.pts[0].copy(w); ft = 0; rb = P.ribbons([{ pts: fl.pts, time: fl.time, col: C[h.cat], w: 7, k: 1.3, t0: 0, T: fl.T }]); rb.res(s.W, s.H); g.add(rb.mesh); ball.visible = true; if (h.cat === 'hr') s.cheer = 1; v.hud();
                    const o = s.ob, far = fl.land, base = Object.assign({}, o); s.fly = null; if (!v.reduced) s.view({ t: [far.x * 0.32, 9, far.z * 0.32], th: Math.atan2(-far.x, -far.z) + sg * -0.12, ph: 1.32, w: 26, h: 26, fov: 48, lim: s.lim }, 2.6);
                    setTimeout(() => { if (v.inst === inst) { s.view(inst.view, v.reduced ? 0 : 2.2); s.cheer = 0; } }, 1000 * (fl.T * 0.62 + 1.9)); void base;
                } });
            };
            const inst = {
                view: { t: [cx, 0.98, 0.02], th: th0, ph: 1.4, w: 2.75, h: 2.35, fov: 32, lim: { ph: [0.5, 1.53], zoom: [0.55, 2.6] } }, from: { t: [cx, 3, -6], th: th0 + 1.5, ph: 1.05, w: 16, h: 16, fov: 40 }, dur: 2.8, spin: 0.09,
                step(dt, tm) {
                    grow = Math.min(1, grow + dt * 0.7); a0 += dt * 0.3; sw.step(dt * (sw.st === 'swing' ? 1 : 1)); du.update(tm, s.D); bm.material.uniforms.t.value = tm; const n = tiles.filter(e => e.visible).length, ca = s.ob.th, q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), ca), hide = sw.st !== 'idle';
                    tiles.forEach((e, i) => { const an = a0 + i / n * Math.PI * 2, fx = Math.sin(an), fz = Math.cos(an), k = outBack(clamp(grow * 2.2 - i * 0.12, 0, 1)), R = 1.16; e.position.set(cx + (Math.cos(ca) * fx * R + Math.sin(ca) * fz * 0.8), lerp(1.86, 0.34, (fz + 1) / 2), 0.02 + (-Math.sin(ca) * fx * R + Math.cos(ca) * fz * 0.8)); e.quaternion.copy(q); e.k = lerp(e.k == null ? 1 : e.k, hide ? 0 : 1, Math.min(1, dt * 6)); e.scale.setScalar(Math.max(0.001, k * e.k * (0.86 + 0.14 * fz))); });
                    if (fl) { ft += dt * 1.25; rb.time(ft); P.along(fl, ft, V0); putBall(V0, ft < 0.2 ? 1 : lerp(1, 7, clamp(ft - 0.2, 0, 1))); if (ft > fl.T + 3.5 && sw.st === 'idle') { ball.visible = false; S3E.dispose(rb.mesh); rb = fl = null; } }
                },
                hud: () => !t.pa ? yearChips(H, ctx) + H.head('첫 타석을 기다려요', '', p.bt || '') + H.sel('아직 기록된 타석이 없어요') + '<div class="s3-ops"><button type="button" class="pri" data-a="swing">⚾ 스윙 보기</button></div>' + H.note('경기 기록이 올라오면 타율 · 안타 · 홈런이 선수 둘레에 떠요.') : yearChips(H, ctx) + H.head(yName(ctx), `${t.g}경기 · ${t.pa}타석`, p.bt || '') + H.kp([['타율', f3(t.avg), 1], ['출루율', f3(t.obp)], ['장타율', f3(t.slg)], ['OPS', f3(t.ops)]]) + (info && fl ? H.sel(info) : '') + H.kp([['안타', t.h], ['홈런', t.hr], ['타점', t.rbi], ['득점', t.r]]) + `<div class="s3-ops"><button type="button" class="pri" data-a="swing">⚾ ${best() ? '내 최고 안타 다시 보기' : '스윙 보기'}</button></div>` + H.kp([['도루', t.sb], ['2루타', t.h2], ['3루타', t.h3], ['볼넷 · 사구', t.bb + t.hp]]) + (best() ? H.note('공이 날아가는 방향과 결과는 실제 기록이에요. 높이 · 거리는 결과에 맞춘 대표 모양이에요.') : ''),
                act(a, val) { if (a === 'swing') swing(); if (a === 'year') { ctx.y = val; recs = season(ctx); S = D.season(recs, p); t = S.tot; fresh(); board(); } },
                say: () => !t.pa ? `${p.name} 아직 기록된 타석이 없어요` : `${p.name} ${yName(ctx)} 타율 ${f3(t.avg)}, 안타 ${t.h}, 홈런 ${t.hr}, 타점 ${t.rbi}`,
                size(w, h) { if (rb) rb.res(w, h); },
                card: () => !t.pa ? { sub: `선수 카드 · ${ctx.sub || ''}`, stats: [] } : ({ sub: `${yName(ctx)} 선수 카드 · ${t.g}경기 ${t.pa}타석`, stats: [['타율', f3(t.avg)], ['OPS', f3(t.ops)], ['안타', t.h], ['홈런', t.hr], ['타점', t.rbi]] }), filmSec: 8,
            }; return inst;
        },
    });
    const V0 = V(0, 0, 0);

    // ======================================================================
    // ② 타구 지도 — 친 공 하나하나가 야구장 위로 날아가 떨어진 자리에 남음 / 방향별 유리 기둥
    //   같은 장면을 선수 · 팀 전체 · 한 경기에 씀 (who = 자료 고르는 법)
    // ======================================================================
    const ZONE = { 투: [0, 0, 9], 포: [0, 0, 0], 3: [-45, -27, 20, 41], 유: [-27, -1, 20, 41], 2: [1, 27, 20, 41], 1: [27, 45, 20, 41], 좌: [-45, -25, 46, 92], 좌중: [-25, -9, 46, 98], 중: [-9, 9, 46, 101], 우중: [9, 25, 46, 98], 우: [25, 45, 46, 92] };
    function wedge(z, h) {   // 부채꼴 기둥 (아래 0 ~ 위 h)
        const s = new T.Shape(); if (z.length === 3) s.absarc(0, 0, z[2] || 4, 0, Math.PI * 2); else { const g = 0.9, [a, b, r0, r1] = z, pt = (r, p) => [r * Math.sin(p * D2R), r * Math.cos(p * D2R)], n = 14; for (let i = 0; i <= n; i++) { const [x, y] = pt(r1, lerp(a + g * 0.6, b - g * 0.6, i / n)); s[i ? 'lineTo' : 'moveTo'](x, y); } for (let i = n; i >= 0; i--) { const [x, y] = pt(r0, lerp(a + g, b - g, i / n)); s.lineTo(x, y); } s.closePath(); }
        const e = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 40 }); e.rotateX(-Math.PI / 2); e.scale(1, h || 1, 1); return e;
    }
    const edge = (g, col, k) => { const l = new T.LineSegments(new T.EdgesGeometry(g, 40), new T.LineBasicMaterial({ color: new T.Color(col).multiplyScalar(k), transparent: true, opacity: 0.75, depthWrite: false, fog: false })); l.renderOrder = 6; return l; };
    const mid = d => { const z = ZONE[d]; if (d === '투') return V(0, 0, -17.98); if (d === '포') return V(0, 0, 0); const [x, y] = polar((z[2] + z[3]) / 2, (z[0] + z[1]) / 2); return V(x, 0, y); };
    function spray(who) {
        return {
            icon: '🎯', name: who.name, place: 'field', ok: who.ok,
            async build({ s, g, v, ctx, kit, H, look, S }) {
                S.mode = S.mode || 'fly'; S.f = S.f || who.first || 'all'; const G1 = new T.Group(), G2 = new T.Group(); g.add(G1, G2); let list, R, K, sh, rb, mk, bl, t0, den = 1, sel = -1, dur, replay = null, intro = true;
                const ok = b => S.f === 'all' ? true : S.f === 'hit' ? b.hit : S.f === 'o' ? !b.hit : b.cat === S.f;
                const make = () => {
                    [G1, G2].forEach(q => { while (q.children.length) { const c = q.children[0]; q.remove(c); S3E.dispose(c); } }); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; sel = -1; list = who.list(ctx); const n = list.length; den = clamp(Math.sqrt(70 / Math.max(1, n)), 0.5, 1); const gap = Math.min(0.16, 3.2 / Math.max(1, n));
                    const ord = list.map((b, i) => i); t0 = s.t; dur = 0; const F = list.map(b => P.flight(b)); list.fl = F;
                    R = list.map((b, i) => { const T0 = i * gap; dur = Math.max(dur, T0 + F[i].T / 1.5); return { pts: F[i].pts, time: F[i].time, col: C[b.cat], w: (b.hit ? 6 : 3.6) * den, k: (b.hit ? 1.25 : 0.62) * den * (look === 'day' ? 0.62 : 1), t0: T0, T: F[i].T / 1.5 }; }); void ord;
                    K = list.map((b, i) => ({ p: F[i].land.clone().setY(b.cat === 'hr' && b.k === 'HR' ? F[i].land.y : 0.02), col: C[b.cat], n: b.hit ? D.HIT[b.k] : 0, t0: i * gap + F[i].tl / 1.5, s: b.hit ? 3.1 + D.HIT[b.k] * 0.45 : 1.9 }));
                    if (n) { sh = P.ribbons(R.map(r => Object.assign({}, r, { col: '#000000', w: 5, k: 1 })), { add: false, flat: true, soft: 0.6, order: 3 }); sh.m.uniforms.op.value = 0.3; rb = P.ribbons(R, { add: look !== 'day' }); mk = P.marks(K); bl = P.balls(kit, n, 0.42); bl.castShadow = false; G1.add(sh.mesh, rb.mesh, mk.mesh, bl); [sh, rb].forEach(q => q.res(s.W, s.H)); s.picks = list.map((b, i) => ({ p: K[i].p, r: 26, d: i, off: () => S.mode !== 'fly' || !ok(b) })); }
                    // 방향별
                    const by = {}; list.forEach(b => { const e = by[b.d] = by[b.d] || { h: 0, o: 0, L: [] }; e[b.hit ? 'h' : 'o']++; e.L.push(b); }); const mx = Math.max(1, ...Object.values(by).map(e => e.h + e.o)), u = Math.min(2.6, 22 / mx); list.by = by;
                    for (const d in ZONE) { const e = by[d]; if (!e) continue; const c = mid(d), grp = new T.Group(); if (d === '투' || d === '포') { grp.position.set(c.x, 0.05, c.z); } else grp.position.y = 0.05; grp.d = d; const z = d === '투' ? [0, 0, 4.2] : d === '포' ? [0, 0, 3.4] : ZONE[d];
                        if (e.h) { const q = new T.Mesh(wedge(z, e.h * u), M.glass('#ffb300', { body: 0.7, rim: 0.7, glow: 0.12, rough: 0.2, depthWrite: true })); grp.add(q, edge(q.geometry, '#ffd96a', 0.9)); } if (e.o) { const q = new T.Mesh(wedge(z, e.o * u), M.glass('#7f96d0', { body: 0.16, rim: 0.7, glow: 0.04, depthWrite: false })); q.position.y = e.h * u + 0.05; q.renderOrder = 5; const ed = edge(q.geometry, '#a9bdf0', 0.5); ed.position.y = q.position.y; grp.add(q, ed); } G2.add(grp); e.top = (e.h + e.o) * u;
                        s.label({ lines: [{ t: D.DIRNAME[d], s: 10.5, c: '#c5d1ea' }, { t: String(e.h + e.o), s: 18, f: 1, c: '#fff' }], gap: 0, px: 7, py: 4, r: 8 }, V(c.x, e.top + 0.4, c.z), { when: () => S.mode === 'dir', pri: e.h + e.o, tidy: true, dy: 2 }); s.picks.push({ p: V(c.x, e.top / 2, c.z), r: 34, d: 'd:' + d, off: () => S.mode !== 'dir' }); }
                    grow = 0; tagSel(); apply();
                };
                let grow = 0, tag = null;
                const apply = () => { if (list.length) list.forEach((b, i) => { const on = ok(b) && S.mode === 'fly', dim = sel >= 0 && sel !== i; rb.on(i, on ? (dim ? 0.16 : 1) : 0, sel === i ? 2 : (b.hit ? 1.25 : 0.62) * den, sel === i ? 9 : (b.hit ? 6 : 3.6) * den); sh.on(i, on ? (dim ? 0.2 : 1) : 0); mk.on(i, on ? (dim ? 0.35 : 1) : 0); }); if (mk) mk.pick(sel); G2.visible = S.mode === 'dir'; };
                const tagSel = () => { if (tag) { s.unlabel(tag); tag = null; } if (sel >= 0) { const b = list[sel]; tag = s.label({ lines: [{ t: `${who.who ? (b.no ? b.no + ' ' : '') + b.name + ' · ' : ''}${b.text}`, s: 14, dot: C[b.cat] }, { t: `${wd(b.date)} · ${b.inn}회`, s: 11.5, c: '#b9c5de' }], bd: C[b.cat] }, K[sel].p.clone().setY(K[sel].p.y + 1), { pri: 99, dy: 12 }); } };
                make(); s.fx.bloom = 0.5; if (who.board) who.board(s, ctx, list);
                const m4 = new T.Matrix4(), z = V(0, 0, 0), q4 = new T.Quaternion();
                const cnt = c => list.filter(b => b.cat === c).length, hits = () => list.filter(b => b.hit).length;
                const inst = {
                    view: { t: [0, 5, -49], th: 0, ph: 0.98, w: 128, h: 104, fov: 42, lim: { ph: [0.08, 1.42], zoom: [0.3, 1.5], pan: 45 } }, from: { t: [0, 2, -18], th: -0.7, ph: 1.4, w: 40, h: 40, fov: 46 }, dur: 3.2,
                    step(dt, tm) {
                        const t = tm - t0; if (!list.length) return; if (intro && t > dur + 0.6) intro = false; rb.time(t); sh.time(t); mk.time(t); mk.m.uniforms.pul.value = Math.sin(tm * 5);
                        for (let i = 0; i < list.length; i++) { let lt = (t - R[i].t0) * 1.5, k = 0; const f = list.fl[i]; if (replay && replay.i === i) lt = (tm - replay.t) * 1.2; if (lt > 0 && lt < f.T + 0.25 && ok(list[i]) && S.mode === 'fly') { P.along(f, lt, z); k = 1; } else z.set(0, -50, 0); q4.setFromAxisAngle(V(1, 0, 0), tm * 14 + i); m4.compose(z, q4, V(k, k, k)); bl.setMatrixAt(i, m4); } bl.instanceMatrix.needsUpdate = true;
                        grow = Math.min(1, grow + dt * (S.mode === 'dir' ? 1.1 : 0)); G2.children.forEach((c, i) => { c.scale.y = Math.max(0.001, outBack(clamp(grow * 1.8 - i * 0.06, 0, 1))); });
                    },
                    hud() {
                        if (!list.length) return who.top(H, ctx, S) + H.head('아직 방향이 적힌 타구가 없어요') + H.note('경기 기록 화면에서 타구 방향을 고르면 여기에 나타나요.');
                        const n = list.length, h = hits(); let o = who.top(H, ctx, S) + H.chips('mode', [{ v: 'fly', t: '☄️ 타구 길', on: S.mode === 'fly' }, { v: 'dir', t: '🧊 방향별 기둥', on: S.mode === 'dir' }]);
                        if (S.mode === 'fly') {
                            o += H.head(`타구 ${n}개`, `안타 ${h}개 · 아웃 등 ${n - h}개`) + H.chips('f', [{ v: 'all', t: '전체', n, on: S.f === 'all' }, { v: 'hit', t: '안타 전부', n: h, on: S.f === 'hit', off: !h }].concat(['h1', 'h2', 'h3', 'hr'].map(c => ({ v: c, t: D.CATNAME[c], n: cnt(c), c: C[c], on: S.f === c, off: !cnt(c) })), { v: 'o', t: '아웃 등', n: n - h, c: C.o, on: S.f === 'o', off: n === h }));
                            if (sel >= 0) { const b = list[sel]; o += `<div class="s3-nav"><button type="button" data-a="step" data-v="-1" aria-label="이전 타구">◀</button><div role="status"><b>${H.dot(C[b.cat])} ${H.esc(b.text)}${b.r ? ` · 타점 ${b.r}` : ''}</b><small>${H.esc(`${wd(b.date)}${b.opp ? ' vs ' + b.opp : ''} · ${b.inn}회${who.who ? ' · ' + (b.no ? b.no + ' ' : '') + b.name : ''}`)}</small></div><button type="button" data-a="step" data-v="1" aria-label="다음 타구">▶</button></div>`; } else o += H.sel('떨어진 자리를 <b>톡</b> 누르면 언제 친 공인지 나와요');
                            o += H.note('방향과 결과는 기록 그대로예요. 높이 · 거리는 재지 않아서 결과마다 정한 대표 모양으로 그렸어요. 고리 수 = 루타 수');
                        } else {
                            const L = Object.keys(ZONE).filter(d => list.by[d]).sort((a, b) => (list.by[b].h + list.by[b].o) - (list.by[a].h + list.by[a].o)); o += H.head('어느 쪽으로 많이 쳤을까', `타구 ${n}개`) + H.chips('', [{ t: '안타', c: '#ffc21f', sq: 1, off: 0, n: h, v: '' }, { t: '아웃 등', c: '#93a7d6', sq: 1, n: n - h, v: '' }]) + H.list(L.map(d => `<li><span>${H.esc(D.DIRNAME[d])} 쪽</span><small>안타 ${list.by[d].h} · 아웃 등 ${list.by[d].o}</small><b>${list.by[d].h + list.by[d].o}개</b></li>`));
                        }
                        return o;
                    },
                    act(a, val) {
                        if (a === 'mode') { S.mode = val; sel = -1; tagSel(); grow = 0; apply(); s.view(val === 'dir' ? { t: [0, 4, -46], th: s.ob.th || 0.35, ph: 0.92, w: 118, h: 96, fov: 42, lim: inst.view.lim } : inst.view, 1.4); }
                        else if (a === 'f') { S.f = val; sel = -1; tagSel(); apply(); }
                        else if (a === 'step') { const L = list.map((b, i) => i).filter(i => ok(list[i])), j = L.indexOf(sel); inst.pick(L[(j + +val + L.length) % L.length]); }
                        else if (who.act && who.act(a, val, ctx, S)) { make(); if (who.board) who.board(s, ctx, list); }
                    },
                    pick(d) { if (typeof d === 'string') return; sel = d == null ? -1 : d; if (sel >= 0) { replay = { i: sel, t: s.t }; } tagSel(); apply(); },
                    back() { if (sel >= 0) { inst.pick(null); return true; } return false; },
                    say: () => `타구 ${list.length}개, 안타 ${hits()}개`, size(w, h) { if (rb) { rb.res(w, h); sh.res(w, h); } },
                    card: () => ({ title: who.title && who.title(ctx), sub: `${who.sub(ctx)} · 타구 ${list.length}개`, stats: [['안타', hits()], ['2루타', cnt('h2')], ['3루타', cnt('h3')], ['홈런', cnt('hr')], ['아웃 등', list.length - hits()]], legend: ['h1', 'h2', 'h3', 'hr', 'o'].map(c => [C[c], D.CATNAME[c]]), note: '방향 · 결과는 실제 기록, 높이 · 거리는 결과에 맞춘 대표 모양' }),
                    filmStart() { t0 = s.t; s.view(inst.view); }, film(t, T0) { s.ob.th = -0.45 + 0.9 * smooth(t / T0); }, filmSec: 9,
                }; return inst;
            },
        };
    }
    S3P.spray = spray;
    S3V.def('spray', spray({ name: '타구 지도', list: ctx => D.balls(season(ctx), { p: ctx.p }), top: (H, ctx) => yearChips(H, ctx), act: (a, v, ctx) => a === 'year' && ((ctx.y = v), true), sub: ctx => `${yName(ctx)} 타구 지도`, board: (s, ctx, L) => s.field.board.draw({ title: '타구 지도', big: String(L.filter(b => b.hit).length), sub: ctx.p.name, foot: '방향이 적힌 안타 수' }) }));

    // ======================================================================
    // ③ 시즌 한 바퀴 — 경기 하나 = 베이스 길 옆 기둥 하나, 블록 하나 = 타석 하나. 안쪽 빛 벽의 높이 = 그날까지 쌓인 타율
    // ======================================================================
    const SQ = 27.43 / Math.SQRT2, BASES = [V(0, 0, 0), V(SQ, 0, -SQ), V(0, 0, -2 * SQ), V(-SQ, 0, -SQ), V(0, 0, 0)], MIDP = V(0, 0, -SQ);
    // 베이스 길 위 u(0~1) 자리. out 만큼 바깥쪽으로(모서리는 비스듬히), yaw = 달리는 방향
    function lap(u, out) {
        u = clamp(u, 0, 0.99999) * 4; const i = Math.floor(u), k = u - i, a = BASES[i], b = BASES[i + 1], p = a.clone().lerp(b, k), d = b.clone().sub(a).normalize(), n = V(-d.z, 0, d.x); if (n.dot(p.clone().sub(MIDP)) < 0) n.negate();
        const c = Math.min(k, 1 - k) * 27.43; if (out < 0 && c < -out) p.addScaledVector(d, (k < 0.5 ? 1 : -1) * (-out - c)); return { p: p.addScaledVector(n, out || 0), yaw: Math.atan2(d.x, d.z), n };
    }
    S3P.lap = lap;
    S3V.def('season', {
        icon: '🏃', name: '시즌 한 바퀴', place: 'field', ok: ctx => D.season(ctx.recs, ctx.p).games.some(q => q.pas.length),
        async build({ s, g, v, ctx, kit, H }) {
            const p = ctx.p, col = P.jersey(p), K = 20, run = await kit.stander({ no: p.no }, col); run.root.scale.setScalar(2.7); g.add(run.root); let S, n, st, bk, rb, ct, G, sel = -1, tg = null, ru = 0, tu = 1, sp = 0.13, intro = true, shown = 0;
            const make = () => {
                if (G) S3E.dispose(G); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; tg = null; G = new T.Group(); g.add(G); S = D.season(season(ctx), p); n = S.games.length; const w = Math.min(2.5, 109 / (n + 1) * 0.66), h = 1.22, L = []; st = S.games.map((q, i) => { const u = (i + 1) / (n + 1), o = lap(u, 3.6), e = { q, u, i, at: o.p, yaw: o.yaw, n: o.n, b: [] }; (q.pas.length ? q.pas : [null]).forEach((a, j) => { e.b.push(L.length); L.push({ x: o.p.x, y: 0.12 + j * (h + 0.1), z: o.p.z, yaw: o.yaw, sx: w * 0.92, sy: a ? h : 0.18, sz: w, col: a ? C[a.cat] : '#4a5470', glow: a && ['h1', 'h2', 'h3', 'hr'].includes(a.cat) ? 0.62 : 0.1, i }); }); e.top = 0.12 + Math.max(0.3, q.pas.length * (h + 0.1)); return e; });
                bk = P.blocks(L, { r: 0.1 }); L.forEach((e, i) => bk.place(i, 0)); G.add(bk.mesh); const pt = st.map(e => { const o = lap(e.u, -2.4); return o.p.setY(Math.max(0.15, e.q.avg * K)); }); pt.forEach((q, i) => { st[i].av = q; }); const a0 = lap(0.002, -2.4).p.setY(pt[0].y); const pts = [a0].concat(pt), time = [0].concat(st.map(e => e.u)), T1 = time[n];
                // 모서리(베이스)를 돌 때 가로지르지 않게 사이 점을 넣음
                const P2 = [], T2 = []; for (let i = 0; i < pts.length; i++) { if (i) for (let c = 1; c < 4; c++) if (time[i - 1] < c / 4 && time[i] > c / 4) { const k = (c / 4 - time[i - 1]) / (time[i] - time[i - 1]); P2.push(lap(c / 4, -2.4).p.setY(lerp(pts[i - 1].y, pts[i].y, k))); T2.push(c / 4); } P2.push(pts[i]); T2.push(time[i]); }
                ct = P.curtain(P2, '#ffc94a', 0.3); T2.forEach((t, i) => { const u = ct.geometry.attributes.uv.array; u[i * 4] = u[i * 4 + 2] = t; }); rb = P.ribbons([{ pts: P2, time: T2, col: '#ffd23f', w: 7, k: 1.5, t0: 0, T: T1 }], { near: 1 }); rb.res(s.W, s.H); G.add(ct, rb.mesh);
                // 3할 높이 기준선
                const R3 = []; for (let i = 0; i <= 4; i++) R3.push(lap(Math.min(0.998, Math.max(0.002, i / 4)), -2.4).p.setY(0.3 * K)); const dl = new T.Line(new T.BufferGeometry().setFromPoints(R3), new T.LineDashedMaterial({ color: 0xffffff, dashSize: 0.8, gapSize: 0.6, transparent: true, opacity: 0.55, fog: false })); dl.computeLineDistances(); G.add(dl); s.label({ lines: [{ t: '3할 높이', s: 11, c: '#dfe7f8' }], px: 7, py: 3, r: 7 }, lap(0.75, -2.4).p.setY(0.3 * K), { pri: 2, tidy: true, dy: 3 });
                s.label({ lines: [{ t: '지금 타율', s: 11, c: '#ffe9a8' }, { t: f3(S.tot.avg), s: 20, f: 1, c: '#ffd23f' }], gap: 0, px: 9, py: 5 }, pt[n - 1], { pri: 5, dy: 8, when: () => sel < 0 && !intro });
                // 달 이름표
                let m0 = ''; st.forEach(e => { const m = e.q.date.slice(5, 7); if (m !== m0) { m0 = m; s.label({ lines: [{ t: +m + '월', s: 11.5, c: '#dfe7f8' }], px: 7, py: 3, r: 7, bg: 'rgba(8,13,28,.66)' }, e.at.clone().addScaledVector(e.n, 2.6).setY(0.3), { pri: 1, tidy: true, when: () => sel < 0, dy: -8 }); } });
                s.picks = st.map((e, i) => ({ p: [e.at.clone().setY(0.4), e.at.clone().setY(e.top)], seg: true, r: 20, d: i })); ru = 0; tu = st[n - 1].u; sp = v.reduced ? 99 : Math.max(0.1, tu / 7.5); intro = true; shown = 0; sel = -1; run.pos.copy(lap(0, 0).p);
            };
            const pop = {}, bm = P.beam('#ffd23f', 2.3, 9, 0.5); bm.visible = false; g.add(bm); make();
            const pick = i => { if (i == null || i < 0) { sel = -1; if (tg) { s.unlabel(tg); tg = null; } s.view(inst.view, 1.4); return; } sel = i; intro = false; const e = st[i], q = e.q, t = q.s; tu = e.u; sp = Math.max(0.12, Math.abs(tu - ru) / 1.4); if (tg) s.unlabel(tg); tg = s.label({ lines: [{ t: `${D.md(q.date)}${q.opp ? ' vs ' + q.opp : ''}`, s: 12, c: '#c9d5ee' }, { t: `${t.ab}타수 ${t.h}안타`, s: 16, w: 800, c: '#fff' }, { t: `이날까지 타율 ${f3(q.avg)}`, s: 11.5, c: '#ffd23f' }], bd: '#ffd23f', gap: 2 }, V(e.at.x, e.top, e.at.z), { pri: 99, dy: 10 });
                const th = Math.atan2(e.n.x, e.n.z) * 0.55; s.view({ t: [e.at.x * 0.93, 3.3, e.at.z * 0.93 - 1], th, ph: 1.14, w: 17, h: 13.5, fov: 40, lim: inst.view.lim }, 1.5); };
            const inst = {
                view: { t: [0, 2.5, -SQ - 1], th: 0.28, ph: 0.93, w: 53, h: 47, fov: 40, lim: { ph: [0.2, 1.46], zoom: [0.3, 1.6], pan: 25 } }, from: { t: [0, 2, -4], th: -0.5, ph: 1.36, w: 16, h: 16, fov: 42 }, dur: 3,
                step(dt, tm) {
                    const d = tu - ru, mv = Math.abs(d) > 1e-4; if (mv) ru += clamp(d, -sp * dt, sp * dt); shown = Math.max(shown, ru); const o = lap(ru, 0.6), back = d < 0; run.pos.copy(o.p); const w = mv ? o.yaw + (back ? Math.PI : 0) : Math.atan2(s.cam.position.x - o.p.x, s.cam.position.z - o.p.z), e = Math.atan2(Math.sin(w - run.yaw), Math.cos(w - run.yaw)); run.yaw += e * Math.min(1, dt * 9); run.place();
                    if (mv) { run.run(clamp(sp * 9, 0.9, 1.9)); run.update(dt); } else run.stand(tm, sel >= 0 ? (st[sel].q.s.h ? 1 : 0) : 1); rb.time(shown); ct.material.uniforms.to.value = shown; if (intro && !mv) intro = false;
                    st.forEach((e, i) => { const k = pop[i] = shown >= e.u - 0.004 ? Math.min(1, (pop.n === n ? pop[i] || 0 : 0) + dt * 2.4) : 0; e.b.forEach((b, j) => { const z = clamp(k * (1 + e.b.length * 0.22) - j * 0.22, 0, 1); if (e['k' + j] !== z) { e['k' + j] = z; bk.place(b, outBack(z)); } }); }); pop.n = n;
                    bm.visible = sel >= 0; if (sel >= 0) { bm.position.set(st[sel].at.x, bm.position.y, st[sel].at.z); bm.material.uniforms.t.value = tm; }
                },
                hud() {
                    const T0 = S.tot, cnt = {}; S.games.forEach(q => q.pas.forEach(a => { cnt[a.cat] = (cnt[a.cat] || 0) + 1; })); let o = yearChips(H, ctx);
                    if (sel < 0) o += H.head(`${yName(ctx)} ${n}경기 한 바퀴`, `${T0.pa}타석`, `타율 ${f3(T0.avg)}`) + H.leg(['h1', 'h2', 'h3', 'hr', 'bb', 'e', 's', 'k', 'o'].filter(c => cnt[c]).map(c => [C[c], D.CATNAME[c], cnt[c]])) + H.nav('기둥을 누르거나 ▶ 를 눌러 보세요', '기둥 하나 = 경기 하나 · 블록 하나 = 타석 하나', false, true) + H.note('홈에서 출발해 1루 → 2루 → 3루 → 홈으로, 날짜 순서대로 서 있어요. 노란 빛 벽의 높이가 그날까지 쌓인 타율이에요.');
                    else { const q = S.games[sel], t = q.s; o += H.nav(`${D.md(q.date)}${q.opp ? ' vs ' + q.opp : ''}`, `${sel + 1}번째 경기 / ${n}경기`, sel > 0, sel < n - 1) + H.kp([['타수-안타', `${t.ab}-${t.h}`, 1], ['타점', t.rbi], ['득점', t.r], ['이날까지 타율', f3(q.avg)]]) + (q.pas.length ? H.leg(q.pas.map(a => [C[a.cat], `${a.inn}회 ${a.t}${a.r ? ` (타점 ${a.r})` : ''}`])) : H.note('이 경기는 타석이 없었어요.')) + `<div class="s3-ops"><button type="button" data-a="all">🏟️ 전체 보기</button></div>`; }
                    return o;
                },
                act(a, x) { if (a === 'year') { ctx.y = x; make(); s.view(inst.view, 1); } else if (a === 'step') pick(sel < 0 ? 0 : clamp(sel + +x, 0, n - 1)); else if (a === 'all') pick(-1); },
                pick(d) { if (d != null) pick(d); else if (sel >= 0) pick(-1); }, back() { if (sel >= 0) { pick(-1); return true; } return false; }, size(w, h) { rb.res(w, h); }, say: () => sel < 0 ? `${n}경기 타율 ${f3(S.tot.avg)}` : `${S.games[sel].date} ${S.games[sel].s.ab}타수 ${S.games[sel].s.h}안타`,
                card() { const t = S.tot; if (sel >= 0) { const q = S.games[sel]; return { sub: `${wd(q.date)}${q.opp ? ' vs ' + q.opp : ''}`, stats: [['타수', q.s.ab], ['안타', q.s.h], ['타점', q.s.rbi], ['득점', q.s.r], ['이날까지 타율', f3(q.avg)]] }; } return { sub: `${yName(ctx)} 시즌 한 바퀴 · ${n}경기`, stats: [['타율', f3(t.avg)], ['안타', t.h], ['홈런', t.hr], ['타점', t.rbi], ['득점', t.r]], legend: [['h1'], ['h2'], ['h3'], ['hr'], ['bb'], ['o']].map(([c]) => [C[c], D.CATNAME[c]]), note: '기둥 하나 = 경기 하나, 블록 하나 = 타석 하나, 빛 벽 높이 = 쌓인 타율' }; },
                filmStart() { ru = 0; shown = 0; intro = true; sel = -1; if (tg) { s.unlabel(tg); tg = null; } for (const k in pop) delete pop[k]; tu = st[n - 1].u; sp = tu / 7; s.view(inst.view); }, film(t, T0) { s.ob.th = 0.28 - 0.5 + 1.0 * smooth(t / T0); }, filmSec: 10,
            }; return inst;
        },
    });

    // ======================================================================
    // ④ 능력 보석 — 꼭짓점 6개 = 능력 6가지. 팀 평균(금색 고리)보다 뾰족하면 강점
    // ======================================================================
    S3V.def('gem', {
        icon: '💎', name: '능력 보석', place: 'hall', hall: { top: '#070b1c', mid: '#141f4a', floor: '#05070f' }, ok: ctx => ctx.own && D.gem(ctx.recs, ctx.p).axes.length > 0,
        async build({ s, g, v, ctx, H }) {
            const p = ctx.p, R0 = 1.3, FY = -2.1, gem = P.gem(1.35); let Q, sel = -1; season(ctx); g.add(gem.g); const G2 = new T.Group(); g.add(G2); const du = P.dust('#9fc0ff', 160, [9, 6, 9], 4); du.m.position.y = FY; g.add(du.m);
            const col = r => { const a = new T.Color('#2f6bff'), b = new T.Color('#b9cdfa'), c = new T.Color('#ffb81c'); return '#' + (r < 1 ? a.lerp(b, Math.pow(clamp(r, 0, 1), 2)) : b.lerp(c, clamp((r - 1) / 0.45, 0, 1))).getHexString(); };
            const hexa = (r, y, c, k, w) => { const pt = []; for (let i = 0; i <= 6; i++) { const [x, z] = gem.dir(i); pt.push(V(x * r, y, z * r)); } const grp = new T.Group(); for (let i = 0; i < 6; i++) { const a = pt[i], b = pt[i + 1], L = a.distanceTo(b), q = new T.Mesh(new T.CylinderGeometry(w, w, L, 8), M.add(c, k)); q.position.copy(a).lerp(b, 0.5); q.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); grp.add(q); } return grp; };
            // 받침: 어두운 유리판 + 눈금 고리
            const disk = new T.Mesh(new T.CylinderGeometry(3.35, 3.5, 0.16, 96), M.std('#0c1430', 0.3, 0.6, { envMapIntensity: 0.7 })); disk.position.y = FY - 0.1; disk.receiveShadow = true; g.add(disk, P.halo('#3d7bff', 3.42, 1.6, 0.045)); g.children[g.children.length - 1].position.y = FY - 0.01;
            [0.5, 1.5, 2].forEach(r => g.add(hexa(r * R0, FY + 0.01, '#5f7fd0', 0.35, 0.007))); g.add(hexa(R0, FY + 0.02, '#ffd23f', 1.5, 0.016)); const avgRing = hexa(R0, 0, '#ffd23f', 1.7, 0.013); avgRing.traverse(m => { if (m.material) { m.material.depthTest = false; m.material.opacity = 0.8; m.renderOrder = 7; } }); g.add(avgRing); for (let i = 0; i < 6; i++) { const [x, z] = gem.dir(i), l = new T.Mesh(new T.BoxGeometry(0.012, 0.012, 2 * R0), M.add('#5f7fd0', 0.35)); l.position.set(x * R0, FY + 0.01, z * R0); l.rotation.y = Math.atan2(x, z); g.add(l); }
            const make = () => {
                G2.children.slice().forEach(c => S3E.dispose(c)); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; Q = D.gem(season(ctx), p); if (!Q.axes.length) return; const R = Q.axes.map(a => Math.max(0.12, a.r) * R0), cs = Q.axes.map(a => col(a.r));
                s.tween(1.1, k => gem.set(R.map(r => lerp(0.25, r, k)), cs), { ease: outBack });
                // 바닥에 비친 모양 + 꼭짓점에서 내린 선
                const sh = new T.Shape(); R.forEach((r, i) => { const [x, z] = gem.dir(i); sh[i ? 'lineTo' : 'moveTo'](x * r, -z * r); }); sh.closePath(); const f = new T.Mesh(new T.ShapeGeometry(sh), M.add('#7fa6ff', 0.55, { opacity: 0.35, side: T.DoubleSide })); f.rotation.x = -Math.PI / 2; f.position.y = FY + 0.015; G2.add(f);
                Q.axes.forEach((a, i) => { const [x, z] = gem.dir(i), r = R[i], c = cs[i], l = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, -FY, 6), M.add(c, 0.8)); l.position.set(x * r, FY / 2, z * r); const o = new T.Mesh(new T.SphereGeometry(0.055, 16, 12), M.glow(c, 1.9)); o.position.set(x * r, 0, z * r); const o2 = o.clone(); o2.position.y = FY + 0.02; o2.scale.setScalar(0.7); G2.add(l, o, o2); a.p = V(x * 2.72, FY + 0.1, z * 2.72); a.l = s.label({ lines: [{ t: a.n, s: 12.5, w: 800, c: '#d5dff5' }, { t: a.me, s: 17, f: 1, c: '#fff' }], gap: 0, px: 9, py: 4, bd: c }, a.p, { pri: 5 + i, dy: 3 }); s.picks.push({ p: a.p, r: 40, d: i }, { p: V(x * r, 0, z * r), r: 26, d: i }); });
                s.label({ lines: [{ t: '팀 평균', s: 11, c: '#ffe08a' }], bg: 'rgba(30,24,4,.7)', px: 7, py: 3, r: 7 }, V(gem.dir(0)[0] * R0 * 0.5 + gem.dir(1)[0] * R0 * 0.5, FY + 0.05, gem.dir(0)[1] * R0 * 0.5 + gem.dir(1)[1] * R0 * 0.5), { pri: 1, dy: 2 });
            };
            make(); const times = a => a.r > 1.05 ? `팀 평균의 ${a.r >= 2 ? '2배 넘게' : a.r.toFixed(1) + '배'}` : a.r < 0.95 ? `팀 평균의 ${Math.round(a.r * 100)}%` : '팀 평균과 비슷해요';
            const pick = i => { sel = i == null ? -1 : i; Q.axes.forEach((a, j) => { a.l.op = sel < 0 || sel === j ? 1 : 0.4; }); if (sel >= 0) { const [x, z] = gem.dir(sel); s.touched = true; s.view(Object.assign({}, inst.view, { th: Math.atan2(x, z) + 0.35 }), 1.1); } else s.touched = false; };
            const inst = {
                view: { t: [0, -0.78, 0], th: 0.5, ph: 1.14, w: 6.5, h: 5.1, fov: 34, lim: { ph: [0.35, 1.5], zoom: [0.5, 1.6] } }, from: { t: [0, 0, 0], th: 2.4, ph: 0.7, w: 14, h: 14, fov: 34 }, dur: 2.4, spin: 0.24,
                step(dt, t) { gem.U.core.value = 0.25 + 0.12 * Math.sin(t * 2); gem.g.position.y = Math.sin(t * 1.1) * 0.03; du.update(t, s.D); },
                hud() { let o = yearChips(H, ctx); if (!Q.axes.length) return o + H.head('타석 기록이 아직 없어요'); o += H.head(`${yName(ctx)} 능력 보석`, `${Q.s.pa}타석`) + H.kp(Q.axes.map((a, i) => [a.n, a.me, a.r >= 1.05, ['ax', i, sel === i]]), 3); if (sel >= 0) { const a = Q.axes[sel]; o += H.sel(`<b>${H.esc(a.n)}</b> <span>(${H.esc(a.tip)})</span> ${H.esc(a.me)} · 팀 평균 ${H.esc(a.tm)} → <b>${times(a)}</b>`); } else o += H.sel('칸을 누르면 <b>팀 평균</b>과 견줘 보여 줘요'); return o + H.note('노란 고리가 팀 평균이에요. 고리 밖으로 뾰족할수록 강점! 타석이 적을 때는 조금만 쳐도 모양이 크게 바뀌어요.'); },
                act(a, x) { if (a === 'ax') pick(sel === +x ? null : +x); if (a === 'year') { ctx.y = x; sel = -1; make(); } }, pick(d) { pick(d == null || d === sel ? null : d); }, back() { if (sel >= 0) { pick(null); return true; } return false; },
                say: () => Q.axes.map(a => `${a.n} ${a.me}`).join(', '), card: () => ({ sub: `${yName(ctx)} 능력 보석 · ${Q.s.pa}타석`, stats: Q.axes.slice(0, 5).map(a => [a.tip, a.me]), legend: [['#ffb81c', '팀 평균보다 높음'], ['#b9cdfa', '비슷'], ['#2f6bff', '낮음']], note: '금색 고리 = 팀 평균' }),
            }; return inst;
        },
    });

    // ======================================================================
    // ⑤ 투수 — 마운드의 투수 뒤로 등판마다 두 벽: 왼쪽 = 잡은 아웃(한 줄 = 1이닝), 오른쪽 = 내보낸 타자
    // ======================================================================
    S3V.def('pitch', {
        icon: '🌀', name: '투수', place: 'field', ok: ctx => D.pitching(ctx.recs, ctx.p).length > 0,
        async build({ s, g, v, ctx, kit, H }) {
            const p = ctx.p, lefty = /좌투/.test(p.bt || ''), b = await kit.mound({ no: p.no }, P.jersey(p)); g.add(b.root); let G, L, st, bk, sel = -1, tg = null, grow = 0, wt = -1; const ball = P.balls(kit, 1, 0.045), m4 = new T.Matrix4(); ball.visible = false; g.add(ball); let fb = null;
            const KC = '#ffd23f', OC = C.h1, HC = '#ff7a3d', BC = C.bb, tot = () => L.reduce((a, q) => { for (const k of ['outs', 'k', 'h', 'bb', 'r', 'er', 'pc']) a[k] += q[k]; return a; }, { outs: 0, k: 0, h: 0, bb: 0, r: 0, er: 0, pc: 0 });
            const make = () => {
                if (G) S3E.dispose(G); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; tg = null; sel = -1; grow = 0; G = new T.Group(); g.add(G); L = D.pitching(season(ctx), p); const n = L.length; if (!n) { st = []; bk = null; return; }
                const PR = n <= 5 ? n : n <= 14 ? Math.ceil(n / 2) : n <= 27 ? Math.ceil(n / 3) : Math.ceil(n / 4), z = n <= 5 ? 0.52 : PR <= 6 ? 0.44 : 0.36, hh = z * 0.86, B = [], RW = Math.ceil(n / PR); const lv = []; { let y = 0; for (let r = 0; r < RW; r++) { lv.push(y); y += Math.max(1, ...L.slice(r * PR, r * PR + PR).map(q => Math.ceil(Math.max(q.outs, q.h + q.bb) / 3))) * hh * 0.62 + 0.5; } } st = L.map((q, i) => { const r = Math.floor(i / PR), m = Math.min(PR, n - r * PR), R = 6.4 + r * 2.7, da = z * 8.4 / R, a = (i % PR - (m - 1) / 2) * da, c = V(Math.sin(a) * R, lv[r], -18.44 - Math.cos(a) * R), yaw = -a, rt = V(Math.cos(yaw), 0, -Math.sin(yaw)), e = { q, c, yaw, b: [] }; const put = (j, side, col, glow) => { const x = side * (z * 2.05) + (j % 3 - 1) * z * 1.06, y = c.y + 0.1 + Math.floor(j / 3) * hh * 1.08; e.b.push(B.length); B.push({ x: c.x + rt.x * x, y, z: c.z + rt.z * x, yaw, sx: z * 0.94, sy: hh, sz: z * 0.94, col, glow }); e.top = Math.max(e.top || 0, y + hh); };
                    for (let j = 0; j < q.outs; j++) put(j, -1, j < q.k ? KC : OC, j < q.k ? 0.7 : 0.4); for (let j = 0; j < q.h + q.bb; j++) put(j, 1, j < q.h ? HC : BC, 0.4); e.top = e.top || c.y + 0.5; const ph = c.y + 0.09, pl = new T.Mesh(S3E.roundBox(z * 7.6, ph, z * 2.4, 0.03), M.std('#141d3c', 0.35, 0.4)); pl.position.set(c.x, ph / 2, c.z); pl.castShadow = true; pl.rotation.y = yaw; pl.receiveShadow = true; G.add(pl); s.label({ lines: [{ t: D.md(q.date), s: 11, c: '#d5dff5' }], px: 6, py: 2.5, r: 7 }, V(c.x, e.top + 0.15, c.z), { pri: 3 + i, tidy: true, dy: 3, when: () => sel < 0 }); s.picks.push({ p: [V(c.x, c.y + 0.2, c.z), V(c.x, e.top, c.z)], seg: true, r: 24, d: i }); return e; }); inst && fit();
                bk = P.blocks(B, { r: 0.09 }); B.forEach((e, i) => bk.place(i, 0)); G.add(bk.mesh); const t = tot(); s.field.board.draw({ title: '투수 기록', big: D.ip(t.outs) + '이닝', sub: p.name, foot: `삼진 ${t.k}개` });
            };
            let inst = null; make(); const du = P.dust('#ffe2a0', 80, [8, 5, 8], 5); du.m.position.set(0, 0, -18.4); g.add(du.m);
            const era = (r, o) => o ? (r * 27 / o).toFixed(2) : '-', T0 = () => tot();
            const pick = i => { if (i == null || i < 0) { sel = -1; if (tg) { s.unlabel(tg); tg = null; } s.view(inst.view, 1.3); return; } sel = i; const e = st[i], q = e.q; if (tg) s.unlabel(tg); tg = s.label({ lines: [{ t: `${D.md(q.date)}${q.opp ? ' vs ' + q.opp : ''}`, s: 12, c: '#c9d5ee' }, { t: `${D.ip(q.outs)}이닝 ${q.r}실점`, s: 16, w: 800 }], bd: KC }, V(e.c.x, e.top + 0.1, e.c.z), { pri: 99, dy: 8 }); const h = Math.max(2.6, e.top - e.c.y + 1.7); s.view({ t: [e.c.x, e.c.y + h * 0.4, e.c.z], th: e.yaw * 0.9 + 0.12, ph: 1.28, w: 4.4, h, fov: 36, lim: inst.view.lim }, 1.3); };
            const fit = () => { const top = Math.max(2.4, ...st.map(e => e.top)), wide = Math.max(4.6, ...st.map(e => Math.abs(e.c.x) * 2 + 2.6)); Object.assign(inst.view, { t: [0, top * 0.44, -21.5], w: wide * 0.94, h: top + 2.6 }); };
            const toss = () => { if (wt >= 0) return; sel = -1; if (tg) { s.unlabel(tg); tg = null; } wt = 0; fb = null; b.windup(); s.view({ t: [0, 1.15, -18.2], th: 0.5, ph: 1.42, w: 3.6, h: 3.2, fov: 34, lim: inst.view.lim }, 0.7); };
            inst = {
                view: { t: [0, 1.75, -20.2], th: 0.0, ph: 1.27, w: 14.5, h: 7.4, fov: 38, lim: { ph: [0.35, 1.5], zoom: [0.35, 1.6], pan: 8, th: [-1.4, 1.4] } }, from: { t: [0, 1.6, -18.4], th: -0.9, ph: 1.45, w: 4, h: 4, fov: 38 }, dur: 2.6,
                step(dt, t) {
                    grow = Math.min(1, grow + dt * 0.55); if (bk && grow <= 1 && !inst.set) { let all = grow >= 1; st.forEach((e, i) => e.b.forEach((x, j) => { const k = clamp((grow * 1.9 - i / st.length * 0.6 - j * 0.02) * 2.2, 0, 1); bk.place(x, outBack(k)); if (k < 1) all = false; })); inst.set = all; } du.update(t, s.D);
                    if (wt >= 0) { wt += dt; b.update(dt); if (!fb && wt >= b.relT - 0.08) { fb = { p: b.relWorld(), t: 0 }; ball.visible = true; } if (fb) { fb.t += dt; const k = fb.t / 0.62; V0.copy(fb.p).lerp(V(0, 0.8, 0.2), k); V0.y += Math.sin(Math.min(1, k) * Math.PI) * 0.35; m4.makeRotationX(-fb.t * 40); m4.setPosition(V0); ball.setMatrixAt(0, m4); ball.instanceMatrix.needsUpdate = true; if (k >= 1) ball.visible = false; } if (wt > 3) { wt = -1; if (v.inst === inst) s.view(inst.view, 1.2); } } else b.idle(t);
                },
                hud() {
                    let o = yearChips(H, ctx); if (!L.length) return o + H.head('이 해에는 등판 기록이 없어요'); const n = L.length;
                    if (sel < 0) { const t = T0(), part = L.some(q => q.part); o += H.head(`${yName(ctx)} 투수 기록`, `${n}경기 등판`) + H.kp([['이닝', D.ip(t.outs), 1], ['삼진', t.k], ['실점(자책)', `${t.r}(${t.er})`], ['평균자책점', era(t.er, t.outs)]]) + H.leg([[KC, '삼진', t.k], [OC, '그 밖의 아웃', t.outs - t.k], [HC, '맞은 안타', t.h], [BC, '볼넷 · 사구', t.bb]]) + H.nav('벽을 누르거나 ▶ 를 눌러 보세요', '왼쪽 벽 = 잡은 아웃(한 줄 = 1이닝), 오른쪽 벽 = 내보낸 타자', false, true) + `<div class="s3-ops"><button type="button" class="pri" data-a="toss">⚾ 던지는 모습 보기</button></div>` + H.note(`평균자책점은 9이닝 기준이에요. 구속은 재지 않아서 표시하지 않아요.${part ? ' 안타 · 볼넷 · 삼진을 적지 않은 경기는 이닝과 실점만 나와요.' : ''}`); }
                    else { const q = L[sel]; o += H.nav(`${D.md(q.date)}${q.opp ? ' vs ' + q.opp : ''}`, `${sel + 1}번째 등판 / ${n}번`, sel > 0, sel < n - 1) + H.kp([['이닝', D.ip(q.outs), 1], ['삼진', q.part ? '-' : q.k], ['실점(자책)', `${q.r}(${q.er})`], ['투구 수', q.pc || '-']]) + H.leg([[KC, '삼진', q.k], [OC, '그 밖의 아웃', q.outs - q.k], [HC, '맞은 안타', q.part ? '안 적음' : q.h], [BC, '볼넷 · 사구', q.part ? '안 적음' : q.bb]]) + `<div class="s3-ops"><button type="button" data-a="all">🏟️ 전체 보기</button></div>`; }
                    return o;
                },
                act(a, x) { if (a === 'year') { ctx.y = x; inst.set = false; make(); s.view(inst.view, 1); } else if (a === 'step') pick(sel < 0 ? 0 : clamp(sel + +x, 0, L.length - 1)); else if (a === 'all') pick(-1); else if (a === 'toss') toss(); },
                pick(d) { if (d != null) pick(d); else if (sel >= 0) pick(-1); }, back() { if (sel >= 0) { pick(-1); return true; } return false; }, say: () => { const t = T0(); return `${L.length}경기 등판 ${D.ip(t.outs)}이닝 삼진 ${t.k}`; },
                card() { const t = sel < 0 ? T0() : L[sel]; return { sub: sel < 0 ? `${yName(ctx)} 투수 기록 · ${L.length}경기 등판` : `${wd(t.date)}${t.opp ? ' vs ' + t.opp : ''} 등판`, stats: [['이닝', D.ip(t.outs)], ['삼진', t.k], ['실점', t.r], ['맞은 안타', t.h], ['볼넷 · 사구', t.bb]], legend: [[KC, '삼진'], [OC, '그 밖의 아웃'], [HC, '맞은 안타'], [BC, '볼넷 · 사구']], note: '왼쪽 벽 = 잡은 아웃(한 줄 = 1이닝) · 오른쪽 벽 = 내보낸 타자' }; },
                film(t, T1) { s.ob.th = -0.7 + 1.4 * smooth(t / T1); }, filmStart() { inst.set = false; grow = 0; s.view(inst.view); },
            }; void lefty; if (st.length) fit(); return inst;
        },
    });

    // ======================================================================
    // ⑥ 트로피 방 — 처음 해낸 것 19가지. 해낸 것은 금빛, 아직은 유리 (우리 아이 · 운영진만)
    // ======================================================================
    const EMB = { h1: 'H', rbi1: 'RBI', r1: 'R', bb1: 'BB', sb1: 'SB', d1: '2B', t1: '3B', mh: '2H', h10: '10', rbi10: '10', sb5: '5', g10: '10', pk1: 'K', p0: '0' };
    S3V.def('trophy', {
        icon: '🏆', name: '트로피 방', place: 'hall', hall: { top: '#0b0a14', mid: '#1d1526', floor: '#07060c' }, ok: ctx => ctx.own && !!(window.GROW && GROW.build && GROW.build(ctx.recs, ctx.p, 'all').ms.some(m => m.at)),
        async build({ s, g, v, ctx, H }) {
            const p = ctx.p, ms = GROW.build(ctx.recs, p, 'all').ms, cols = 5, rows = Math.ceil(ms.length / cols), CW = 1.18, CH = 1.32, W = cols * CW, HT = rows * CH, wood = M.std('#3a2217', 0.42, 0.05, { envMapIntensity: 0.9 }), gold = M.metal('#ffcf5e', { roughness: 0.17, envMapIntensity: 3.4, emissive: '#331c00' }), dark = M.std('#1a1210', 0.3, 0.3), ghost = M.glass('#7487b8', { body: 0.09, rim: 0.5, glow: 0.02 }), tr = []; let sel = -1, tg = null;
            const box = (w, h, d, x, y, z, m) => { const b = new T.Mesh(S3E.roundBox(w, h, d, 0.02), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
            box(W + 0.5, HT + 0.5, 0.12, 0, HT / 2, -0.55, M.std('#160f18', 0.75)); for (const x of [-1, 1]) box(0.16, HT + 0.5, 1.05, x * (W / 2 + 0.17), HT / 2, -0.05, wood); box(W + 0.5, 0.18, 1.12, 0, HT + 0.17, -0.05, wood);
            for (let r = 0; r <= rows; r++) { if (r < rows) box(W + 0.2, 0.07, 1.0, 0, r * CH - 0.02, -0.05, wood); if (r) { const l = new T.Mesh(new T.BoxGeometry(W + 0.1, 0.02, 0.03), M.glow('#ffd9a0', 1.7)); l.position.set(0, r * CH - 0.075, 0.34); g.add(l); const w = new T.Mesh(new T.PlaneGeometry(W + 0.1, CH), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor = vec4(1.0, 0.72, 0.42, 1.0) * vec4(vec3(1.0), pow(u.y, 2.4) * 0.34 * (0.75 + 0.25 * cos(u.x * 31.4159))); }' })); w.position.set(0, r * CH - CH / 2, -0.48); g.add(w); } }
            const fl = new T.Mesh(new T.CircleGeometry(12, 64), M.std('#120d14', 0.32, 0.35, { envMapIntensity: 0.8 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.28; fl.receiveShadow = true; g.add(fl);
            const base = P.lathe([[0, 0], [0.24, 0], [0.25, 0.03], [0.25, 0.09], [0.2, 0.12], [0.19, 0.15], [0, 0.15]], 40), stem = P.lathe([[0, 0.15], [0.09, 0.15], [0.05, 0.2], [0.032, 0.28], [0.06, 0.33], [0, 0.34]], 28), sph = new T.SphereGeometry(0.2, 40, 28);
            ms.forEach((m, i) => {
                const e = new T.Group(), on = !!m.at, mt = on ? gold : ghost, x = (i % cols - (cols - 1) / 2) * CW, y = (rows - 1 - Math.floor(i / cols)) * CH + 0.02; e.position.set(x, y, 0.02); e.add(new T.Mesh(base, on ? dark : ghost), new T.Mesh(stem, mt)); let top;
                if (m.k === 'hr1') { top = P.cup(mt, on ? dark : ghost); top.scale.setScalar(0.72); top.position.y = 0.12; e.children.slice().forEach(c => e.remove(c)); } else if (m.k === 'mvp') { top = new T.Mesh(P.star(0.27, 0.1), mt); top.position.y = 0.62; } else if (m.k === 'g1' || m.k === 'p1') { top = new T.Mesh(sph, on ? M.std('#fffdf6', 0.45) : ghost); top.position.y = 0.54; if (on) for (const a of [0, 1]) { const c = new T.Mesh(new T.TorusGeometry(0.165, 0.007, 8, 48), M.std('#d21f33', 0.5)); c.position.set(a ? 0.105 : -0.105, 0, 0.045); c.rotation.y = a ? -0.95 : 0.95; top.add(c); } }
                else if (m.k === 'st3') { top = new T.Group(); [-0.15, 0, 0.15].forEach((q, j) => { const r = new T.Mesh(new T.TorusGeometry(0.115, 0.03, 14, 36), mt); r.position.set(q, 0.52 + (j === 1 ? 0.07 : 0), 0); r.rotation.y = j === 1 ? 0.5 : -0.35; top.add(r); }); } else { const t = EMB[m.k] || '★', geo = S3E.textGeo(t, { depth: 0.3, bevel: 0.05 }); top = new T.Mesh(geo, mt); const k = Math.min(0.4, 0.62 / geo.userData.w); top.scale.setScalar(k); top.position.y = 0.36; }
                top.traverse(c => { c.castShadow = true; }); e.add(top); e.top = top; g.add(e); tr.push(e); if (on) { const h = new T.Mesh(new T.CircleGeometry(0.4, 40), M.add('#ffb84a', 0.5, { opacity: 0.4 })); h.rotation.x = -Math.PI / 2; h.position.y = 0.012; h.renderOrder = 3; e.add(h); }
                s.label({ lines: [{ t: m.t, s: 10.5, c: on ? '#ffe9b8' : '#8c99b8' }], bg: 'none' }, V(x, y - 0.03, 0.55), { pri: on ? 3 : 1, tidy: true, dy: -10 }); s.picks.push({ p: V(x, y + 0.45, 0), r: 34, d: i });
            });
            const got = ms.filter(m => m.at), du = P.dust('#ffd9a0', 90, [W, HT + 1, 3], 4); du.m.position.set(0, 0, 0.8); g.add(du.m); s.hkey.position.set(3, 9, 9); let first = v.reduced ? 9 : 0;
            const next = ms.filter(m => !m.at && m.cur > 0).sort((a, b) => b.cur / b.n - a.cur / a.n)[0];
            const pick = i => { if (tg) { s.unlabel(tg); tg = null; } sel = i == null ? -1 : i; if (sel < 0) { s.view(inst.view, 1.1); return; } const m = ms[sel], q = tr[sel].position; tg = s.label({ lines: [{ t: `${m.i} ${m.t}`, s: 15, w: 800 }, { t: m.at ? wd(m.at) + ' 해냈어요' : `지금 ${m.cur} / ${m.n}`, s: 12, c: m.at ? '#ffd23f' : '#c9d5ee' }], bd: m.at ? '#ffd23f' : '#6f80aa' }, V(q.x, q.y + 1.0, 0.1), { pri: 99, dy: 4 }); s.view({ t: [q.x, q.y + 0.56, 0], th: q.x > 0 ? -0.35 : 0.35, ph: 1.42, w: 1.9, h: 1.75, fov: 32, lim: inst.view.lim }, 1.1); };
            const inst = {
                view: { t: [0, HT / 2 - 0.05, 0], th: 0.0, ph: 1.47, w: W + 0.5, h: HT + 0.75, fov: 32, lim: { ph: [1.0, 1.56], zoom: [0.35, 1.4], th: [-1.05, 1.05] } }, from: { t: [0, HT / 2, 0], th: -0.9, ph: 1.3, w: 13, h: 12, fov: 34 }, dur: 2.2,
                step(dt, t) { first += dt; tr.forEach((e, i) => { const m = ms[i]; const a = clamp((first - 0.5 - i * 0.07) * 2, 0, 1); e.scale.setScalar(Math.max(0.001, outBack(a))); if (m.at || sel === i) e.top.rotation.y = sel === i ? t * 1.3 : Math.sin(t * 0.8 + i) * 0.45; }); du.update(t, s.D); if (!s.touched && sel < 0) { s.ob.th = Math.sin(t * 0.35) * 0.22; s.place(); } },
                hud() { let o = H.head(`해낸 것 ${got.length}개`, `${ms.length}가지 가운데`); if (sel >= 0) { const m = ms[sel]; o += H.sel(`${m.i} <b>${H.esc(m.t)}</b> <span>${m.at ? wd(m.at) + ' 처음 해냈어요' : `아직이에요 · 지금 ${m.cur} / ${m.n}`}</span>`); } else o += H.sel(next ? `다음 목표 ${next.i} <b>${H.esc(next.t)}</b> <span>지금 ${next.cur} / ${next.n}</span>` : '트로피를 <b>톡</b> 누르면 언제 해냈는지 나와요'); return o + H.list(got.slice().sort((a, b) => b.at.localeCompare(a.at)).map(m => `<li><button type="button" data-a="go" data-v="${ms.indexOf(m)}">${m.i} <span>${H.esc(m.t)}</span></button><small>${wd(m.at)}</small></li>`)) + H.note('앱에 적힌 경기 기록과 수훈 선수로 찾은 「처음 해낸 날」이에요.'); },
                act(a, x) { if (a === 'go') pick(+x); }, pick(d) { pick(d === sel ? null : d); }, back() { if (sel >= 0) { pick(null); return true; } return false; }, say: () => `해낸 것 ${got.length}개`,
                card: () => ({ sub: `트로피 방 · 해낸 것 ${got.length}개`, stats: got.slice(-4).map(m => [m.t, wd(m.at).slice(0, 8)]) }), film(t, T1) { s.ob.th = -0.6 + 1.2 * smooth(t / T1); }, filmStart() { first = 0; pick(null); s.view(inst.view); },
            }; return inst;
        },
    });

    // ======================================================================
    // ⑦ 출석 — 하늘로 오르는 나선 계단: 출석을 부른 날마다 한 칸 (서버 rollStats, 우리 아이 · 운영진만)
    // ======================================================================
    const AT = { o: ['출석', '#19c9a6'], l: ['지각', '#ffd23f'], e: ['공결', '#8fa3d8'], x: ['결석', '#4a3a48'] };
    S3V.def('attend', {
        icon: '🙋', name: '출석 계단', place: 'field', ok: ctx => ctx.own && ctx.net,
        async build({ s, g, v, ctx, kit, H }) {
            const p = ctx.p, load = async () => { const y = ctx.ay || ''; const r = await ctx.net('action=rollStats&y=' + encodeURIComponent(y) + '&no=' + (Number(p.no) || 0) + '&name=' + encodeURIComponent(p.name)).catch(() => null); return r && r.result === 'success' && Array.isArray(r.hist) ? r : { hist: [] }; };
            const raw = await load(), team = raw.team; let all = raw.hist.filter(h => AT[h.s]).sort((a, b) => a.d.localeCompare(b.d)); const Y = Array.from(new Set(all.map(h => h.d.slice(0, 4)))).sort(); let y = Y[Y.length - 1] || '', L = [], st = [], bk = null, G = null, sel = -1, tg = null, u = 0, tu = 0, sp = 8, top = 5; const CZ = -22, R = 3.5, PT = 20, RI = 0.27;
            const run = await kit.stander({ no: p.no }, P.jersey(p)); run.root.scale.setScalar(1.5); g.add(run.root); const du = P.dust('#bfe8ff', 160, [12, 26, 12], 7); du.m.position.set(0, 0, CZ); g.add(du.m);
            const at = i => { const a = i / PT * Math.PI * 2; return { x: Math.sin(a) * R, y: 0.5 + i * RI, z: CZ + Math.cos(a) * R, a }; };
            const make = () => {
                if (G) S3E.dispose(G); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; tg = null; sel = -1; G = new T.Group(); g.add(G); L = y === 'all' ? all : all.filter(h => h.d.slice(0, 4) === y); const n = L.length; if (!n) { run.root.visible = false; top = 5; return; } run.root.visible = true; top = 0.5 + n * RI;
                st = L.map((h, i) => { const q = at(i); return { x: q.x, y: q.y - 0.17, z: q.z, yaw: q.a, sx: 1.02, sy: h.s === 'x' ? 0.05 : 0.17, sz: 2.1, col: AT[h.s][1], glow: h.s === 'x' ? 0.05 : h.s === 'e' ? 0.18 : 0.5 }; }); bk = P.blocks(st, { r: 0.12, rough: 0.2 }); st.forEach((e, i) => bk.place(i, 0)); G.add(bk.mesh);
                const pole = new T.Mesh(new T.CylinderGeometry(0.34, 0.5, top + 1.2, 40), M.metal('#5b6ea8', { roughness: 0.3 })); pole.position.set(0, (top + 1.2) / 2, CZ); pole.castShadow = true; G.add(pole); const cap = new T.Mesh(new T.SphereGeometry(0.62, 32, 20), M.glow('#ffe08a', 2)); cap.position.set(0, top + 1.6, CZ); G.add(cap);
                const M0 = {}; L.forEach((h, i) => { const m = h.d.slice(0, 7), q = M0[m] = M0[m] || { i, n: 0, on: 0, x: 0 }; if (h.s !== 'e') q.n++; if (h.s === 'o' || h.s === 'l') q.on++; if (h.s === 'x') q.x++; q.j = i; });
                Object.keys(M0).forEach(m => { const q = M0[m], full = q.n >= 4 && !q.x, a = at(q.i), rt = q.n ? Math.round(q.on / q.n * 100) + '%' : '-'; const rg = new T.Mesh(new T.TorusGeometry(0.6, full ? 0.07 : 0.035, 12, 48), full ? M.glow('#ffcf3a', 1.5) : M.std('#8fa3d8', 0.4, 0.5)); rg.rotation.x = Math.PI / 2; rg.position.set(0, a.y, CZ); G.add(rg); s.label({ lines: [{ t: `${+m.slice(5)}월 ${rt}${full ? ' 🏅' : ''}`, s: 11.5, c: full ? '#ffe08a' : '#dfe7f8' }], px: 7, py: 3, r: 7 }, V(a.x * 1.42, a.y + 0.2, CZ + (a.z - CZ) * 1.42), { pri: 3, tidy: true, dy: 0, when: () => sel < 0 }); });
                s.picks = L.map((h, i) => { const q = at(i); return { p: V(q.x, q.y, q.z), r: 20, d: i }; }); u = 0; tu = n - 1; sp = Math.max(6, n / 6); s.field.board.draw({ title: '출석', big: pct(), sub: p.name, foot: `출석을 부른 ${n}번` });
            };
            const cnt = k => L.filter(h => h.s === k).length, rate = () => { const n = L.length - cnt('e'); return n ? (cnt('o') + cnt('l')) / n : -1; }, pct = () => rate() < 0 ? '-' : pc(rate()), streak = () => { let k = 0; for (let i = L.length - 1; i >= 0; i--) { if (L[i].s === 'e') continue; if (L[i].s === 'x') break; k++; } return k; };
            make(); const pop = [];
            const pick = i => { if (tg) { s.unlabel(tg); tg = null; } sel = i == null ? -1 : i; if (sel < 0) { tu = L.length - 1; sp = Math.max(6, L.length / 4); s.view(inst.view, 1.3); return; } const h = L[sel], q = at(sel); tu = sel; sp = Math.max(10, Math.abs(tu - u) / 1.2); tg = s.label({ lines: [{ t: wd(h.d), s: 12, c: '#c9d5ee' }, { t: AT[h.s][0], s: 16, w: 800, dot: AT[h.s][1] }], bd: AT[h.s][1] }, V(q.x, q.y + 2.3, q.z), { pri: 99, dy: 4 }); s.view({ t: [q.x * 0.6, q.y + 0.7, CZ + (q.z - CZ) * 0.6], th: q.a + 0.25, ph: 1.2, w: 7, h: 6.4, fov: 38, lim: inst.view.lim }, 1.3); };
            const inst = {
                view: { t: [0, top * 0.47, CZ], th: 0.5, ph: 1.3, w: 11, h: top * 1.02 + 4, fov: 38, lim: { ph: [0.35, 1.5], zoom: [0.25, 1.5], pan: 8 } }, from: { t: [0, 1, CZ], th: -1.6, ph: 1.42, w: 8, h: 8, fov: 40 }, dur: 3.4, spin: 0.12,
                step(dt, t) { du.update(t, s.D); if (!L.length) return; const d = tu - u; if (Math.abs(d) > 1e-3) u += clamp(d, -sp * dt, sp * dt); const q = at(u), w = Math.abs(d) > 0.02 ? q.a + (d > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(s.cam.position.x - q.x, s.cam.position.z - q.z), e = Math.atan2(Math.sin(w - run.yaw), Math.cos(w - run.yaw)); run.yaw += e * Math.min(1, dt * 10); run.pos.set(q.x, q.y, q.z); run.place(); if (Math.abs(d) > 0.02) { run.run(1.6); run.update(dt); } else run.stand(t, sel < 0 ? 1 : L[sel].s === 'o' ? 1 : 0); inst.mx = Math.max(inst.mx || 0, u); st.forEach((b, i) => { const k = pop[i] = i <= inst.mx + 0.6 ? Math.min(1, (pop[i] || 0) + dt * 3) : (inst.mx < 0.01 ? 0 : pop[i] || 0); if (b.k !== k) { b.k = k; bk.place(i, outBack(k)); } }); },
                hud() {
                    const ch = Y.length > 1 ? H.chips('yr', Y.slice().reverse().map(q => ({ v: q, t: q + '년', on: q === y })).concat({ v: 'all', t: '전체', on: y === 'all' })) : ''; if (!L.length) return ch + H.head('아직 출석 기록이 없어요') + H.note('출석을 부르면 계단이 한 칸씩 생겨요.');
                    let o = ch + H.head(`${y === 'all' ? '전체' : y + '년'} 출석`, `출석을 부른 ${L.length}번`, team >= 0 ? `팀 평균 ${pc(team)}` : '') + H.kp([['출석률', pct(), 1], ['연속 출석', streak() + '번'], ['출석 · 지각', `${cnt('o')} · ${cnt('l')}`], ['공결 · 결석', `${cnt('e')} · ${cnt('x')}`]]); if (sel >= 0) o += H.nav(wd(L[sel].d), AT[L[sel].s][0], sel > 0, sel < L.length - 1) + `<div class="s3-ops"><button type="button" data-a="all">🏟️ 전체 보기</button></div>`; else o += H.leg(['o', 'l', 'e', 'x'].filter(cnt).map(k => [AT[k][1], AT[k][0], cnt(k)])) + H.sel('계단을 <b>톡</b> 누르면 그날 기록이 나와요');
                    return o + H.note('출석을 부른 날마다 한 칸씩 올라가요. 출석률은 공결(미리 알린 결석)을 빼고 셈해요. 🏅 = 결석 없이 다 나온 달');
                },
                act(a, x) { if (a === 'yr') { y = x; pop.length = 0; inst.mx = 0; make(); Object.assign(inst.view, { t: [0, top * 0.47, CZ], h: top * 1.02 + 4 }); s.view(inst.view, 1.2); } else if (a === 'step') pick(clamp(sel + +x, 0, L.length - 1)); else if (a === 'all') pick(null); }, pick(d) { if (d != null) pick(d); else if (sel >= 0) pick(null); }, back() { if (sel >= 0) { pick(null); return true; } return false; },
                say: () => `출석률 ${pct()}`, card: () => ({ sub: `${y === 'all' ? '전체' : y + '년'} 출석 계단 · ${L.length}번`, stats: [['출석률', pct()], ['출석', cnt('o')], ['지각', cnt('l')], ['연속 출석', streak() + '번']], legend: ['o', 'l', 'e', 'x'].map(k => [AT[k][1], AT[k][0]]) }), filmStart() { u = 0; inst.mx = 0; pop.length = 0; pick(null); sp = L.length / 6; s.view(inst.view); }, film(t, T1) { s.ob.th = 0.5 + t / T1 * Math.PI * 1.6; }, filmSec: 9,
            }; return inst;
        },
    });

    // ======================================================================
    // ⑧ 집 숙제 — 달마다 야구공 진열장: 숙제를 다 한 날은 공이 채워짐 (서버 hw, 우리 아이 · 운영진만)
    // ======================================================================
    S3V.def('home', {
        icon: '🏠', name: '숙제 공 모으기', place: 'hall', hall: { top: '#0a0d18', mid: '#152038', floor: '#06080f' }, ok: ctx => ctx.own && ctx.net,
        async build({ s, g, v, ctx, kit, H }) {
            const p = ctx.p, r = await ctx.net('action=hw&all=1&no=' + (Number(p.no) || 0) + '&name=' + encodeURIComponent(p.name)).catch(() => null), ok = r && r.result === 'success' && Array.isArray(r.hist), PL = {}, day = {}; ((ok && r.plans) || []).forEach(x => { PL[x.id] = x; });
            const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); (ok ? r.hist : []).forEach(h => { const x = PL[h.id]; if (!x) return; const n = String(h.v).split(',').filter(String).length, k = Math.min(1, n / Math.max(1, x.items.length)); day[h.d] = Math.max(day[h.d] || 0, k); });
            const plan = d => Object.values(PL).some(x => x.start <= d && x.end >= d), done = Object.keys(day).filter(d => day[d] >= 1).sort(), ms = Array.from(new Set(Object.keys(day).concat(iso(new Date())).map(d => d.slice(0, 7)))).sort(); let mi = ms.length - 1, G = null, sel = null, cells = [], grow = 0, balls = null;
            let best = 0, cur = 0, prev = ''; done.forEach(d => { const q = prev && new Date(prev + 'T12:00:00'); if (q) q.setDate(q.getDate() + 1); cur = q && iso(q) === d ? cur + 1 : 1; best = Math.max(best, cur); prev = d; });
            const CW = 0.92, W = CW * 7, wood = M.std('#6b3f22', 0.38, 0.05), back = M.std('#1c1410', 0.8), DOW = ['일', '월', '화', '수', '목', '금', '토'], glow = M.add('#ffc866', 0.9, { opacity: 0.5 }), m4 = new T.Matrix4(), q4 = new T.Quaternion(), fl = new T.Mesh(new T.CircleGeometry(14, 64), M.std('#0b1122', 0.55, 0.2, { envMapIntensity: 0.5 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl); const du = P.dust('#ffe2a0', 80, [8, 6, 3], 4); du.m.position.z = 1.2; g.add(du.m);
            const make = () => {
                if (G) S3E.dispose(G); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; sel = null; grow = 0; G = new T.Group(); g.add(G); const [y, m] = ms[mi].split('-').map(Number), f = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate(), rows = Math.ceil((f + n) / 7), HT = rows * CW, y0 = 0.35; cells = []; const box = (w, h, d, x, yy, z, mt) => { const b = new T.Mesh(S3E.roundBox(w, h, d, 0.025), mt); b.position.set(x, yy, z); b.castShadow = b.receiveShadow = true; G.add(b); };
                box(W + 0.3, HT + 0.75, 0.1, 0, y0 + HT / 2 + 0.25, -0.42, back.clone()); for (const x of [-1, 1]) box(0.16, HT + 0.9, 0.9, x * (W / 2 + 0.1), y0 + HT / 2 + 0.25, 0, wood.clone()); box(W + 0.36, 0.16, 0.95, 0, y0 + HT + 0.62, 0, wood.clone()); for (let r = 0; r <= rows; r++) box(W + 0.1, 0.055, 0.82, 0, y0 + r * CW - 0.02, 0, wood.clone()); for (let c = 1; c < 7; c++) box(0.03, HT, 0.8, -W / 2 + c * CW, y0 + HT / 2, 0, wood.clone());
                DOW.forEach((d, i) => s.label({ lines: [{ t: d, s: 12, c: i ? i === 6 ? '#9cc3ff' : '#dfe7f8' : '#ff9c9c' }], bg: 'none' }, V((i - 3) * CW, y0 + HT + 0.3, 0.4), { pri: 2, dy: -8 })); for (let d = 1; d <= n; d++) { const k = f + d - 1, x = (k % 7 - 3) * CW, yy = y0 + (rows - 1 - Math.floor(k / 7)) * CW + 0.02, ds = `${ms[mi]}-${String(d).padStart(2, '0')}`; cells.push({ d, ds, x, y: yy, v: day[ds] || 0, pl: plan(ds) }); s.label({ lines: [{ t: String(d), s: 10.5, c: day[ds] >= 1 ? '#ffe08a' : '#9aa8c8' }], bg: 'none' }, V(x - CW * 0.33, yy + CW * 0.74, 0.42), { pri: 1, dy: -7 }); s.picks.push({ p: V(x, yy + 0.4, 0.1), r: 26, d: cells.length - 1 }); }
                const on = cells.filter(c => c.v > 0); balls = P.balls(kit, Math.max(1, on.length), 0.32); balls.count = on.length; balls.on = on; G.add(balls); on.forEach(c => { if (c.v < 1) return; const h = new T.Mesh(new T.PlaneGeometry(CW * 1.05, CW * 1.05), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor = vec4(1.0, 0.74, 0.34, pow(max(0.0, 1.0 - length(u - 0.5) * 2.0), 1.6) * 0.75); }' })); h.position.set(c.x, c.y + 0.4, -0.35); G.add(h); }); const l = new T.Mesh(new T.BoxGeometry(W, 0.02, 0.04), M.glow('#ffd9a0', 1.8)); l.position.set(0, y0 + HT + 0.52, 0.42); G.add(l); Object.assign(inst.view, { t: [0, y0 + HT / 2 + 0.28, 0], w: W + 0.7, h: HT + 1.35 });
            };
            void glow; const inst = {
                view: { t: [0, 3, 0], th: 0.0, ph: 1.44, w: W, h: 6, fov: 32, lim: { ph: [1.0, 1.56], zoom: [0.4, 1.4], th: [-1, 1] } }, from: { t: [0, 3, 0], th: 0.9, ph: 1.3, w: 14, h: 12, fov: 34 }, dur: 2.2,
                step(dt, t) { grow += dt; du.update(t, s.D); if (balls) { balls.on.forEach((c, i) => { const k = clamp((grow - 0.4 - i * 0.05) * 2.2, 0, 1), fall = (1 - outCubic(k)) * 0.9, sz = c.v >= 1 ? 1 : 0.7; q4.setFromEuler(new T.Euler(0.4 + (1 - k) * 6, i * 1.7 + (sel === c.d ? t * 2 : 0), 0.2)); m4.compose(V(c.x, c.y + 0.02 + 0.32 * sz + Math.abs(Math.sin(k * 7)) * (1 - k) * 0.4, 0.1 + fall * 2.4), q4, V(sz * Math.min(1, k * 4), sz * Math.min(1, k * 4), sz * Math.min(1, k * 4))); balls.setMatrixAt(i, m4); }); balls.instanceMatrix.needsUpdate = true; } if (!s.touched) { s.ob.th = Math.sin(t * 0.35) * 0.2; s.place(); } },
                hud() {
                    if (!ok || !Object.keys(day).length) return H.head('아직 채운 공이 없어요') + H.note('집 숙제를 다 하면 그날 칸에 야구공이 채워져요.'); const m = cells.filter(c => c.v >= 1).length, pl = cells.filter(c => c.pl).length, c = sel != null ? cells.find(q => q.d === sel) : null;
                    return H.nav(`${ms[mi].slice(0, 4)}년 ${+ms[mi].slice(5)}월`, `숙제를 다 한 날 ${m}일`, mi > 0, mi < ms.length - 1) + H.kp([['이달 다 한 날', m, 1], ['숙제 있던 날', pl], ['지금까지', done.length], ['가장 긴 연속', best + '일']]) + H.sel(c ? `<b>${+c.ds.slice(5, 7)}월 ${c.d}일</b> <span>${c.v >= 1 ? '숙제를 다 했어요 ⚾' : c.v > 0 ? `${Math.round(c.v * 100)}% 했어요` : c.pl ? '숙제가 있던 날' : '숙제가 없던 날'}</span>` : '날짜 칸을 <b>톡</b> 눌러 보세요') + H.note('숙제를 다 한 날은 큰 공, 조금만 한 날은 작은 공이에요.');
                },
                act(a, x) { if (a === 'step') { mi = clamp(mi + +x, 0, ms.length - 1); make(); s.view(inst.view, 0.6); } }, pick(d) { sel = d == null ? null : cells[d].d; }, card: () => ({ sub: `${+ms[mi].slice(5)}월 집 숙제`, stats: [['이달 다 한 날', cells.filter(c => c.v >= 1).length + '일'], ['지금까지', done.length + '일'], ['가장 긴 연속', best + '일']] }), filmStart() { grow = 0; }, film(t, T1) { s.ob.th = -0.6 + 1.2 * smooth(t / T1); },
            }; make(); return inst;
        },
    });

    S3P.pl = { season, yearChips, yName, tile, left, wd };
})();
