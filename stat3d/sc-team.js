// ==========================================================
// 🏆 팀 3D 장면 (stat3d/sc-team.js) — 부문별 시상대 · 팀 타구 지도 · (운영진) 전체 비교 기둥 · 선수 별자리
//   순위 계산은 player-stats.js 것을 그대로 씀(PS._k) → 표와 숫자가 같음. 학부모 · 선수는 대표님이 정한 공개 범위(TOP N · 부문)까지만
// ==========================================================
(function () {
    'use strict';
    const { T, V, D2R, clamp, lerp, smooth, outCubic, outBack, M, roundBox } = S3E;
    const D = S3DATA, P = S3P, C = D.COL, MEDAL = ['', '#ffc93c', '#c9d2e0', '#d58a4e'], K = () => PS._k;
    const inR = ctx => q => { const p = ctx.find(q); return !!p && p.visible !== false; };
    const gr = p => { const g = String((p && p.grade) || ''); return /^\d$/.test(g) ? g + '학년' : g; };
    // 시즌(연도) 고르기 — 순위 보드와 같게 처음에는 기록이 있는 가장 최근 해 (v2.258.0: 전에는 저장된 기록 전부)
    const yearsOf = ctx => { ctx.TY = ctx.TY || D.years(ctx.recs); if (ctx.ty == null) ctx.ty = ctx.TY[ctx.TY.length - 1] || 'all'; return D.inYear(ctx.recs, ctx.ty); };
    const chipsY = (H, ctx) => ctx.TY && ctx.TY.length > 1 ? H.chips('ty', [{ v: 'all', t: '전체', on: ctx.ty === 'all' }].concat(ctx.TY.slice().reverse().map(y => ({ v: y, t: y + '년', on: y === ctx.ty })))) : '';
    const nameY = ctx => ctx.ty === 'all' ? '전체 기록' : ctx.ty + '년';
    const fresh = p => { try { const g = String(p.grade || ''); return Object.assign({}, p, { grade: /^\d$/.test(g) ? g : g.replace(/\D/g, '') }); } catch (e) { return p; } };

    // ======================================================================
    // ① 부문 시상대 — 1 · 2 · 3위 실사 선수가 단 위에
    // ======================================================================
    S3V.def('podium', {
        icon: '🏆', name: '시상대', place: 'field', ok: ctx => !!K() && ctx.recs.length > 0 && (ctx.staff || (K().pub().on && K().pub().cats.length && K().role() !== 'guest')),
        async build({ s, g, v, ctx, kit, H }) {
            const pb = K().pub(), cats = ctx.staff ? K().LEAD : K().LEAD.filter(l => pb.cats.includes(l[0])), top = ctx.staff ? 10 : pb.top, Z = -12.5; let cat = cats.some(l => l[0] === ctx.cat) ? ctx.cat : cats[0][0], st, R, on = [], G = null, seq = 0, age = 0, sel = -1; const cache = new Map(), made = [];
            const who = async q => { const k = q.no + '|' + q.name; if (!cache.has(k)) { const p = ctx.find(q) || q; cache.set(k, kit.stander({ no: q.no }, P.jersey(fresh(p))).then(f => { made.push(f); return f; })); } return cache.get(k); };
            // 둥근 무대 + 조명
            const disc = new T.Mesh(new T.CylinderGeometry(4.3, 4.5, 0.14, 96), M.std('#0b1126', 0.26, 0.5, { envMapIntensity: 1.1 })); disc.position.set(0, 0.07, Z); disc.receiveShadow = true; const h1 = P.halo('#ffd23f', 4.34, 1.7, 0.05); h1.position.set(0, 0.155, Z); const h2 = P.halo('#3d7bff', 3.5, 0.9, 0.03); h2.position.set(0, 0.155, Z); g.add(disc, h1, h2);
            const sh = P.shafts('#ffe6b0', [[[-9, 15, Z - 9], [-1.6, 0, Z], 2.4], [[9, 15, Z - 9], [1.6, 0, Z], 2.4], [[0, 17, Z - 12], [0, 0, Z], 2.6]], 0.1); g.add(sh); const cf = P.confetti(220, [9, 6], 8); cf.m.position.set(0, 0, Z); g.add(cf.m); const du = P.dust('#ffe2a0', 90, [9, 6, 6], 5); du.m.position.set(0, 0, Z); g.add(du.m);
            const gold = [null, M.metal('#ffcf52', { roughness: 0.2, envMapIntensity: 5.5, emissive: '#3a2400' }), M.metal('#e8eef8', { roughness: 0.22, envMapIntensity: 4.6, emissive: '#1a1e26' }), M.metal('#ec9c60', { roughness: 0.24, envMapIntensity: 5, emissive: '#2c1400' })], SX = [0, -1.72, 1.72], HT = { 1: 1.35, 2: 0.95, 3: 0.65 };
            const make = async () => {
                const n = ++seq; st = PS.calc(yearsOf(ctx)); R = K().catRank(st, cat, top, inR(ctx)); const L = R.L.slice(0, 3), fs = await Promise.all(L.map(who)); if (n !== seq) return; made.forEach(f => { if (f.root.parent) f.root.parent.remove(f.root); }); if (G) S3E.dispose(G); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; sel = -1; age = 0; G = new T.Group(); g.add(G); on = [];
                const c = R.c, f = q => K().fmt(K().bv(q, cat), c[2]);
                L.forEach((q, i) => {
                    const r = Math.min(3, q._rk), h = HT[r], x = SX[i], o = new T.Group(); o.position.set(x, 0.14, Z + (i ? 0.15 : 0)); G.add(o); const b = new T.Mesh(roundBox(1.62, h, 1.35, 0.05), M.std('#16203f', 0.24, 0.55, { envMapIntensity: 1.3 })); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; o.add(b); const cap = new T.Mesh(roundBox(1.66, 0.05, 1.39, 0.02), gold[r].clone()); cap.position.y = h; cap.castShadow = true; o.add(cap); const led = new T.Mesh(new T.BoxGeometry(1.5, 0.025, 0.02), M.glow(MEDAL[r], 2.2)); led.position.set(0, 0.09, 0.69); o.add(led);
                    const tg = S3E.textGeo(String(f(q)), { depth: 0.16, bevel: 0.03 }), t = new T.Mesh(tg, gold[r].clone()), k = Math.min(h * 0.5, 0.42, 1.36 / tg.userData.w); t.scale.setScalar(k); t.position.set(0, h * 0.5 - k * 0.5, 0.69); t.castShadow = true; o.add(t);
                    const m = fs[i]; o.add(m.root); m.pos.set(0, h + 0.025, 0); m.yaw = x * -0.12; m.place(); if (r === 1) { const cr = P.crown(gold[1].clone(), 0.13); cr.position.set(0, h + 1.72, 0); o.add(cr); o.cr = cr; }
                    s.label({ lines: [{ t: `${['', '🥇', '🥈', '🥉'][r]} ${q.no ? q.no + ' ' : ''}${q.name}`, s: 13.5, w: 800 }, { t: `${c[1]} ${f(q)}`, s: 12, c: MEDAL[r] }], gap: 1, px: 9, py: 5, bd: MEDAL[r] }, V(x, 0.14 + h + (r === 1 ? 2.0 : 1.78), o.position.z), { pri: 20 - i, dy: 0 }); s.picks.push({ p: [V(x, 0.3, o.position.z), V(x, h + 1.5, o.position.z)], seg: true, r: 40, d: i }); on.push({ o, m, r, q });
                });
                // 4위부터는 뒤쪽에 작은 선수로
                const rest = R.L.slice(3, 10); if (rest.length) { const fig = await kit.figure(); if (n !== seq) return; const tm = P.team(fig, rest.map((q, i) => { const a = (i - (rest.length - 1) / 2) * 0.32, x = Math.sin(a) * 6.4, z = Z - 0.2 - Math.cos(a) * 3.6; return { x, y: 0, z, yaw: -a * 0.6, pose: i % 2 ? 'stand' : 'hips', no: q.no, col: P.jersey(fresh(ctx.find(q) || q)) }; })); G.add(tm.g); G.tm = tm; }
                s.field.board.draw({ title: c[1] + ' 1위', big: L.length ? String(f(L[0])) : '-', sub: L.length ? L.filter(q => q._rk === 1).map(q => q.name).join(' · ') : '', foot: `${nameY(ctx)} ${st.nGames}경기` }); if (v.inst) v.hud();
            };
            await make(); s.fx.bloom = 0.6; s.cheer = 0.25;
            const inst = {
                view: { t: [0, 1.62, Z], th: 0.0, ph: 1.4, w: 5.7, h: 4.1, fov: 34, lim: { ph: [0.7, 1.53], zoom: [0.45, 2] } }, from: { t: [0, 2, Z], th: -1.1, ph: 1.2, w: 16, h: 13, fov: 38 }, dur: 2.8,
                step(dt, t) { age += dt; cf.update(t); cf.k(clamp(1.4 - (age - 5) * 0.4, 0, 1)); du.update(t, s.D); if (G && G.tm) G.tm.update(t); on.forEach((e, i) => { const k = clamp((age - 0.25 - (e.r === 1 ? 0.5 : e.r === 2 ? 0.25 : 0)) / 0.7, 0, 1), y = v.reduced ? 1 : outBack(k); e.o.position.y = 0.14 - (1 - y) * 2.2; e.m.stand(t + i, e.r === 1 ? 0.75 + 0.25 * Math.sin(t * 3) : clamp(1.6 - Math.abs(age - 2.2), 0, 1)); if (e.o.cr) { e.o.cr.rotation.y = t * 0.8; e.o.cr.position.y = HT[1] + 1.72 + Math.sin(t * 2) * 0.02; } }); if (!s.touched && !v.reduced) { s.ob.th = Math.sin(t * 0.3) * 0.32; if (!s.fly) s.place(); } },
                hud() {
                    const c = R.c, reg = c[2] >= 1; let o = H.chips('cat', cats.map(l => ({ v: l[0], t: `${l[2]} ${K().COLS.find(x => x[0] === l[0])[1]}`, on: l[0] === cat }))) + H.head(`${c[1]} 순위`, `${nameY(ctx)} ${st.nGames}경기${reg ? ` · 규정 타석 ${st.nGames * 2}` : ''}`) + chipsY(H, ctx);
                    if (!R.L.length) return o + H.note('아직 순위가 없어요.'); o += H.list(R.L.map((q, i) => { const p = ctx.find(q); return `<li${sel === i ? ' class="on"' : ''}><button type="button" data-a="go" data-v="${i}"><b>${['', '🥇', '🥈', '🥉'][q._rk] || q._rk}</b><span>${H.esc((q.no ? q.no + ' ' : '') + q.name)}</span></button><small>${H.esc([gr(p), p && p.pos !== '-' ? p && p.pos : ''].filter(Boolean).join(' · '))}</small><b>${H.esc(K().fmt(K().bv(q, cat), c[2]))}</b></li>`; }));
                    return o + H.note(`같은 기록이면 같은 등수예요.${reg ? ' 비율 기록은 규정 타석(경기당 2타석)을 넘은 선수만 나와요.' : ''} 이름을 누르면 그 선수의 3D 카드가 열려요.`);
                },
                act(a, x) { if (a === 'cat') { cat = ctx.cat = x; make(); return false; } if (a === 'ty') { ctx.ty = x; make(); return false; } if (a === 'go') { const q = R.L[+x], p = ctx.find(q) || q; S3D.player(p, { from: { cat } }); return false; } },
                pick(d) { sel = d == null || d === sel ? -1 : d; if (sel >= 0) { const e = on[sel].o.position; s.view({ t: [e.x, 1.4, e.z], th: e.x * 0.12, ph: 1.44, w: 2.3, h: 2.9, fov: 32, lim: inst.view.lim }, 1); s.touched = true; } else { s.view(inst.view, 1); s.touched = false; } }, back() { if (sel >= 0) { inst.pick(null); return true; } return false; },
                say: () => R.L.slice(0, 3).map(q => `${q._rk}위 ${q.name}`).join(', '), card: () => ({ title: `${R.c[1]} 시상대`, sub: `${nameY(ctx)} ${st.nGames}경기`, stats: R.L.slice(0, 3).map(q => [`${q._rk}위 ${q.name}`, K().fmt(K().bv(q, cat), R.c[2])]) }), filmStart() { age = 0; s.view(inst.view); }, film(t, T1) { s.ob.th = -0.75 + 1.5 * smooth(t / T1); s.ob.zoom = 1.15 - 0.2 * smooth(t / T1); },
                free() { seq++; made.forEach(f => S3E.dispose(f.root)); },
            }; return inst;
        },
    });

    // ② 팀 타구 지도 — 선수 타구 지도와 같은 장면. 학부모 · 선수 화면에는 안타만
    S3V.def('tspray', P.spray({
        name: '팀 타구 지도', who: true, ok: ctx => ctx.recs.length > 0 && (ctx.staff || (window.PS && K() && K().role() !== 'guest')),
        list: ctx => D.balls(yearsOf(ctx), {}).filter(b => ctx.staff || b.hit), top: (H, ctx) => chipsY(H, ctx), act: (a, v, ctx) => a === 'ty' && ((ctx.ty = v), true), title: () => '대연초 야구부', sub: ctx => `${nameY(ctx)} 팀 타구 지도`,
        board: (s, ctx, L) => s.field.board.draw({ title: '우리 팀 안타', big: String(L.filter(b => b.hit).length), sub: '대연초 야구부', foot: '방향이 적힌 안타 수' }), first: 'hit',
    }));

    // ======================================================================
    // ③ 전체 비교 (운영진) — 선수마다 자기 기록만큼 높은 기둥 위에. 부문 29 + 14가지 · 출석률까지
    // ======================================================================
    S3V.def('sky', {
        icon: '📊', name: '전체 비교', place: 'field', ok: ctx => ctx.staff && !!K() && ctx.recs.length > 0,
        async build({ s, g, v, ctx, kit, H, S }) {
            const fig = await kit.figure(), Z0 = -13, HM = 8.2; S.mode = S.mode || 'bat'; S.key = S.key || { bat: 'avg', pit: 'era', att: 'rate' }; S.gr = S.gr || 'all'; if (S.reg == null) S.reg = true; let L = [], c, st, tm = null, bk = null, G = null, sel = -1, tg = null, age = 0, att = null, wide = 14, deep = 8;
            const COL = { bat: K().COLS, pit: K().PCOLS, att: [['rate', '출석률', 2], ['o', '출석', 0], ['l', '지각', 0, 'a', 1], ['x', '결석', 0, 'a', 1], ['e', '공결', 0, 'a', 1]] };
            const lowOf = q => S.mode === 'pit' ? !!q[3] : !!q[4], keyOf = () => S.key[S.mode], gradeOf = q => { const p = ctx.find(q); return String((p && p.grade) || q.grade || '').replace(/\D/g, ''); };
            const rowsOf = async () => {
                const recs = yearsOf(ctx), k = keyOf(); c = COL[S.mode].find(x => x[0] === k) || COL[S.mode][0]; let A;
                if (S.mode === 'bat') { st = PS.calc(recs); A = st.players.map(q => Object.assign({}, q, { _v: K().bv(q, k), n: q.pa })); if (c[2] >= 1 && S.reg) A = A.filter(q => q.pa >= st.nGames * 2); A = A.filter(q => q.pa && !(c[2] === 2 && q._v < 0)); }
                else if (S.mode === 'pit') { A = K().pitRows(recs).map(q => Object.assign({}, q, { _v: ['hS', 'bbS', 'kS', 'bfS'].includes(k) ? q['_' + k] : q[k], n: q.outs, pa: q.outs })).filter(q => q._v != null); }
                else { if (!att && ctx.net) { const y = ctx.ty === 'all' ? '' : ctx.ty; const r = await ctx.net('action=rollStats&y=' + encodeURIComponent(y)).catch(() => null); att = r && Array.isArray(r.players) ? r.players : []; } A = (att || []).map(q => { const n = q.o + q.l + q.x; return Object.assign({}, q, { _v: k === 'rate' ? (n ? (q.o + q.l) / n : null) : q[k], n, pa: n }); }).filter(q => q._v != null); }
                A = A.filter(q => ctx.find(q)); if (S.gr !== 'all') A = A.filter(q => gradeOf(q) === S.gr); const low = lowOf(c); return K().ranked(A, k, low, !low, () => 1);
            };
            const fmt = q => K().fmt(q._v, c[2]);
            const make = async soft => {
                const old = {}; if (soft && tm) L.forEach((q, i) => { old[q.no + '|' + q.name] = tm.list[i].y; }); const A = await rowsOf(); if (G) S3E.dispose(G); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; tg = null; sel = -1; G = new T.Group(); g.add(G); age = 0;
                // 큰 값이 뒤 · 가운데로 (앞사람이 안 가리게)
                L = A.slice().sort((a, b) => b._v - a._v || a._rk - b._rk).slice(0, 40); const n = L.length; if (!n) { tm = bk = null; return; } const per = n <= 5 ? n : n <= 12 ? Math.ceil(n / 2) : n <= 21 ? Math.ceil(n / 3) : n <= 32 ? Math.ceil(n / 4) : 8, rows = Math.ceil(n / per), mx = Math.max(1e-6, ...L.map(q => Math.abs(q._v))), SX = 1.75, SZ = 2.5, col = new T.Color('#1b3fb0'), hi = new T.Color('#2fb4ff'), B = [];
                L.forEach((q, i) => { const r = Math.floor(i / per), m = Math.min(per, n - r * per), j = i % per, off = (j % 2 ? 1 : -1) * Math.ceil(j / 2) + (m % 2 ? 0 : 0.5), x = off * SX, z = Z0 - (rows - 1 - r) * SZ - Math.abs(off) * 0.12, h = Math.max(0.12, Math.abs(q._v) / mx * HM); Object.assign(q, { x, z, h }); B.push({ x, y: 0.03, z, yaw: 0, sx: 1.22, sy: h, sz: 1.22, col: '#' + col.clone().lerp(hi, Math.pow(h / HM, 1.6)).getHexString(), glow: 0.22 }); });
                wide = per * SX + 1.2; deep = rows * SZ; bk = P.blocks(B, { r: 0.06, rough: 0.18, metal: 0.2, grow: 'y' }); G.add(bk.mesh); tm = P.team(fig, L.map((q, i) => ({ x: q.x, y: old[q.no + '|' + q.name] || 0, z: q.z, yaw: 0, pose: q._rk <= 3 ? (q._rk === 1 ? 'cheer' : 'fist') : i % 3 ? 'stand' : 'hips', no: q.no, col: P.jersey({ grade: gradeOf(q) }) }))); G.add(tm.g); L.forEach((q, i) => { q.y0 = old[q.no + '|' + q.name] || 0; });
                L.forEach((q, i) => { q.l = s.label({ lines: [{ t: fmt(q), s: 15, f: 1, c: q._rk === 1 ? '#ffd23f' : '#fff' }, { t: `${q._rk <= 3 ? ['', '🥇', '🥈', '🥉'][q._rk] + ' ' : ''}${q.name}`, s: 10.5, c: '#d5dff5' }], gap: 0, px: 6, py: 3, r: 7, bd: q._rk === 1 ? '#ffd23f' : null }, V(q.x, 1, q.z), { pri: 60 - q._rk, tidy: true, dy: 2, when: () => sel < 0 || sel === i }); q.pk = { p: [V(q.x, 0.2, q.z), V(q.x, 1, q.z)], seg: true, r: 26, d: i }; s.picks.push(q.pk); }); const ph = 1.05; Object.assign(inst.view, { t: [0, HM * 0.56, Z0 - deep / 2 + SZ / 2], ph, w: wide * 1.02, h: HM * 1.02 + deep * 0.62 + 3 }); s.field.board.draw({ title: c[1], big: fmt(A[0]), sub: A[0].name, foot: '1위' });
            };
            const pick = i => { sel = i == null ? -1 : i; if (sel < 0) { s.view(inst.view, 1.1); return; } const q = L[sel]; s.view({ t: [q.x, q.h + 0.2, q.z], th: 0.3, ph: 1.28, w: 5, h: 4.6, fov: 36, lim: inst.view.lim }, 1.1); };
            const inst = {
                view: { t: [0, 4, Z0], th: 0.0, ph: 1.05, w: 14, h: 12, fov: 36, lim: { ph: [0.2, 1.5], zoom: [0.3, 1.8], pan: 14 } }, from: { t: [0, 1, Z0], th: -1.2, ph: 1.4, w: 24, h: 20, fov: 38 }, dur: 2.6,
                step(dt, t) { age += dt; if (!tm) return; tm.update(t); L.forEach((q, i) => { const k = v.reduced ? 1 : outCubic((age - i * 0.03) / 1.2), y = lerp(q.y0, q.h + 0.03, k); if (q.y !== y) { q.y = y; bk.list[i].sy = Math.max(0.05, y); bk.place(i); tm.list[i].y = y; tm.place(i); q.l.pos.set(q.x, y + 1.62, q.z); q.pk.p[1].set(q.x, y + 1.3, q.z); } }); },
                hud() {
                    const low = lowOf(c), top = L.slice().sort((a, b) => a._rk - b._rk); let o = H.chips('mode', [{ v: 'bat', t: '🏏 타자', on: S.mode === 'bat' }, { v: 'pit', t: '🌀 투수', on: S.mode === 'pit' }].concat(ctx.net ? [{ v: 'att', t: '🙋 출석', on: S.mode === 'att' }] : [])) + H.chips('key', COL[S.mode].map(x => ({ v: x[0], t: x[1], on: x[0] === c[0] }))) + H.chips('gr', [{ v: 'all', t: '모든 학년', on: S.gr === 'all' }].concat(['6', '5', '4', '3', '2', '1'].filter(x => ctx.roster.some(p => String(p.grade).replace(/\D/g, '') === x)).map(x => ({ v: x, t: x + '학년', on: S.gr === x })), S.mode === 'bat' && c[2] >= 1 ? [{ a: 'reg', v: 1, t: S.reg ? '✓ 규정 타석만' : '규정 타석만', on: S.reg }] : [], ctx.TY.length > 1 ? [{ a: 'ty', v: 'all', t: '전체 해', on: ctx.ty === 'all' }].concat(ctx.TY.slice().reverse().map(y => ({ a: 'ty', v: y, t: y + '년', on: y === ctx.ty }))) : []));
                    o += H.head(`${c[1]}`, `${L.length}명 · ${S.mode === 'att' && ctx.ty === 'all' ? '전체 기간' : nameY(ctx)}`, low ? '낮을수록 좋아요' : ''); if (!L.length) return o + H.note(S.mode === 'att' ? '아직 출석 기록이 없어요.' : '이 조건에 맞는 선수가 없어요.');
                    if (sel >= 0) { const q = L[sel], p = ctx.find(q); o += H.sel(`<b>${H.esc((q.no ? q.no + ' ' : '') + q.name)}</b> <span>${H.esc([gr(p), p && p.pos].filter(Boolean).join(' · '))}</span> — ${H.esc(c[1])} <b>${H.esc(fmt(q))}</b> <span>(${q._rk}위)</span>`) + `<div class="s3-ops"><button type="button" class="pri" data-a="open">⭐ 이 선수 3D로 보기</button><button type="button" data-a="all">전체 보기</button></div>`; }
                    return o + H.list(top.map(q => `<li${sel >= 0 && L[sel] === q ? ' class="on"' : ''}><button type="button" data-a="sel" data-v="${L.indexOf(q)}"><b>${['', '🥇', '🥈', '🥉'][q._rk] || q._rk}</b><span>${H.esc((q.no ? q.no + ' ' : '') + q.name)}</span></button><b>${H.esc(fmt(q))}</b></li>`)) + H.note('기둥 높이가 기록 그대로예요(0부터). 운영진 화면에만 나와요.');
                },
                act(a, x) { if (a === 'sel') { pick(+x); return; } if (a === 'all') { pick(null); return; } if (a === 'open') { S3D.player(ctx.find(L[sel]) || L[sel], { tab: S.mode === 'pit' ? 'pitch' : S.mode === 'att' ? 'attend' : 'card' }); return false; } if (a === 'mode') { S.mode = x; } else if (a === 'key') S.key[S.mode] = x; else if (a === 'gr') S.gr = x; else if (a === 'reg') S.reg = !S.reg; else if (a === 'ty') { ctx.ty = x; att = null; } else return; make(true).then(() => { v.hud(); s.view(inst.view, 0.9); }); return false; },
                pick(d) { pick(d == null || d === sel ? null : d); }, back() { if (sel >= 0) { pick(null); return true; } return false; }, say: () => `${c[1]} ${L.length}명`,
                card: () => ({ title: `${c[1]} 전체 비교`, sub: `${nameY(ctx)} · ${L.length}명`, stats: L.slice().sort((a, b) => a._rk - b._rk).slice(0, 4).map(q => [`${q._rk}위 ${q.name}`, fmt(q)]) }), filmStart() { age = 0; L.forEach(q => { q.y0 = 0; }); s.view(inst.view); }, film(t, T1) { s.ob.th = -0.55 + 1.1 * smooth(t / T1); },
            }; await make(); return inst;
        },
    });

    // ======================================================================
    // ④ 선수 별자리 (운영진) — 출루율 × 장타율 × 도루(타석당). 가까이 모인 별 = 비슷한 유형
    // ======================================================================
    S3V.def('stars', {
        icon: '🌌', name: '선수 별자리', place: 'hall', hall: { top: '#03050f', mid: '#0a1030', floor: '#020309' }, ok: ctx => ctx.staff && !!K() && ctx.recs.length > 0,
        async build({ s, g, v, ctx, H }) {
            const W = 5, dust = P.dust('#9fb8ff', 420, [26, 22, 26], 3, 3); dust.m.position.y = -9; g.add(dust.m); const far = P.dust('#ffffff', 500, [120, 90, 120], 26, 8); far.m.position.y = -40; g.add(far.m); let st, L, G = null, sel = -1, tm, mx, age = 0;
            const GC = { 6: '#ff5564', 5: '#3fb4ff', 4: '#ffd23f', 3: '#19c9a6', 2: '#c79bff', 1: '#ff9d5c' }, AX = [['obp', '출루율', '출루'], ['slg', '장타율', '힘'], ['spd', '타석당 도루', '발']], fv = (k, x) => k === 'spd' ? Math.round(x * 100) + '%' : D.f3(x);
            const axis = (a, b, c, k) => { const l = new T.Line(new T.BufferGeometry().setFromPoints([a, b]), new T.LineBasicMaterial({ color: new T.Color(c).multiplyScalar(k || 1), transparent: true, opacity: 0.75, fog: false })); return l; };
            const make = () => {
                if (G) S3E.dispose(G); s.labels.slice().forEach(l => s.unlabel(l)); s.picks = []; sel = -1; age = 0; G = new T.Group(); g.add(G); const recs = yearsOf(ctx); st = PS.calc(recs); L = st.players.filter(q => q.pa >= Math.max(3, st.nGames) && ctx.find(q)).map(q => Object.assign({}, q, { spd: q.sb / q.pa, gr: String((ctx.find(q) || {}).grade || '').replace(/\D/g, '') })); const t = D.team(recs); tm = { obp: t.obp, slg: t.slg, spd: t.pa ? t.sb / t.pa : 0 }; mx = { obp: Math.max(0.6, ...L.map(q => q.obp)) * 1.04, slg: Math.max(0.8, ...L.map(q => q.slg)) * 1.04, spd: Math.max(0.12, ...L.map(q => q.spd)) * 1.04 };
                const at = q => V((q.obp / mx.obp - 0.5) * W, (q.slg / mx.slg - 0.5) * W, (0.5 - q.spd / mx.spd) * W), o = -W / 2, e = W / 2;
                for (let i = 0; i <= 4; i++) { const p = o + W * i / 4, c = '#4b67b8'; G.add(axis(V(p, o, o), V(p, o, e), c, 0.6), axis(V(o, o, p), V(e, o, p), c, 0.6), axis(V(p, o, o), V(p, e, o), c, 0.3), axis(V(o, p, o), V(e, p, o), c, 0.3)); }
                // 팀 평균: 옅은 유리벽 3장
                const tp = at({ obp: tm.obp, slg: tm.slg, spd: tm.spd }), wall = (w, h, c, set) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.03, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); set(m); G.add(m); }; wall(W, W, '#ffd23f', m => { m.position.x = tp.x; m.rotation.y = Math.PI / 2; }); wall(W, W, '#ffd23f', m => { m.position.y = tp.y; m.rotation.x = Math.PI / 2; }); G.add(axis(V(tp.x, o, tp.z), V(tp.x, e, tp.z), '#ffd23f', 1.1)); s.label({ lines: [{ t: '팀 평균', s: 10.5, c: '#ffe08a' }], px: 6, py: 2.5, r: 7 }, V(tp.x, e, tp.z), { pri: 1, tidy: true, dy: 2 });
                [[V(e + 0.35, o, e), '출루율 →'], [V(o - 0.1, e + 0.1, o), '장타율 ↑'], [V(o, o, o - 0.3), '도루 ↗']].forEach(([p, t2]) => s.label({ lines: [{ t: t2, s: 12, w: 800, c: '#a9c1ff' }], bg: 'none' }, p, { pri: 30, dy: 0 }));
                // 별: 몸통 + 반짝이는 빛
                const n = L.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), cc = new T.Color(), mxp = Math.max(1, ...L.map(q => q.pa)); L.forEach((q, i) => { q.p = at(q); q.p.toArray(pos, i * 3); cc.set(GC[q.gr] || '#ffffff').toArray(col, i * 3); sz[i] = 0.10 + 0.14 * Math.sqrt(q.pa / mxp); const b = new T.Mesh(new T.SphereGeometry(sz[i] * 0.62, 24, 16), M.glow(GC[q.gr] || '#fff', 1.7)); b.position.copy(q.p); G.add(b); G.add(axis(q.p, V(q.p.x, o, q.p.z), GC[q.gr] || '#fff', 0.35)); const d = new T.Mesh(new T.CircleGeometry(0.05, 20), M.add(GC[q.gr] || '#fff', 0.7)); d.rotation.x = -Math.PI / 2; d.position.set(q.p.x, o + 0.01, q.p.z); G.add(d); q.l = s.label({ lines: [{ t: q.name, s: 11.5, dot: GC[q.gr] || '#fff' }], px: 6, py: 2.5, r: 7, bg: 'rgba(6,10,26,.66)' }, q.p, { pri: 10 + q.ops * 10, tidy: true, dy: 9, when: () => sel < 0 || sel === i }); s.picks.push({ p: q.p, r: 26, d: i }); });
                const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(pos, 3)); ge.setAttribute('color', new T.BufferAttribute(col, 3)); ge.setAttribute('sz', new T.BufferAttribute(sz, 1)); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, h: { value: 600 } }, vertexShader: 'attribute float sz; attribute vec3 color; uniform float h; varying vec3 c; varying float i; void main(){ c = color; i = float(gl_VertexID); vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = sz * 9.0 * h * projectionMatrix[1][1] * 0.5 / max(-v.z, 0.1); }', fragmentShader: 'uniform float t; varying vec3 c; varying float i; void main(){ vec2 q = (gl_PointCoord - 0.5) * 2.0; float r = length(q), g = exp(-r * r * 9.0) * 0.5, s = (exp(-abs(q.x) * 22.0) * exp(-abs(q.y) * 3.4) + exp(-abs(q.y) * 22.0) * exp(-abs(q.x) * 3.4)) * 0.65 * (0.8 + 0.2 * sin(t * 2.0 + i * 1.7)); gl_FragColor = vec4(mix(c, vec3(1.0), 0.25) * (g + s) * (1.0 - smoothstep(0.7, 1.0, r)), 1.0); }' }); const pt = new T.Points(ge, m); pt.frustumCulled = false; pt.renderOrder = 6; G.add(pt); G.m = m;
            };
            make(); const best = k => L.slice().sort((a, b) => b[k] - a[k])[0];
            const pick = i => { sel = i == null ? -1 : i; if (sel < 0) { s.view(inst.view, 1.1); s.touched = false; return; } const p = L[sel].p; s.touched = true; s.view(Object.assign({}, inst.view, { t: [p.x * 0.6, p.y * 0.6 - 0.2, p.z * 0.6], w: 4.6, h: 4.2, th: s.ob.th, ph: s.ob.ph }), 1.1); };
            const inst = {
                view: { t: [0, -0.1, 0], th: 0.62, ph: 1.18, w: 8.4, h: 7.2, fov: 34, lim: { ph: [0.1, 1.6], zoom: [0.3, 1.8] } }, from: { t: [0, 0, 0], th: -1.8, ph: 0.6, w: 30, h: 30, fov: 34 }, dur: 3, spin: 0.09,
                step(dt, t) { age += dt; dust.update(t, s.D); far.update(t, s.D); if (G.m) { G.m.uniforms.t.value = t; G.m.uniforms.h.value = s.r.domElement.height; } },
                hud() { let o = H.head('어떤 유형일까', `${L.length}명 · ${nameY(ctx)}`) + chipsY(H, ctx) + H.leg(['6', '5', '4', '3', '2', '1'].filter(x => L.some(q => q.gr === x)).map(x => [GC[x], x + '학년'])); if (!L.length) return o + H.note('타석이 더 쌓이면 별이 나타나요.'); if (sel >= 0) { const q = L[sel]; o += H.sel(`<b>${H.esc((q.no ? q.no + ' ' : '') + q.name)}</b>`) + H.kp([['출루율', D.f3(q.obp), q.obp > tm.obp], ['장타율', D.f3(q.slg), q.slg > tm.slg], ['도루', q.sb, q.spd > tm.spd], ['타석', q.pa]]) + `<div class="s3-ops"><button type="button" class="pri" data-a="open">⭐ 이 선수 3D로 보기</button><button type="button" data-a="all">전체 보기</button></div>`; } else o += H.kp(AX.map(([k, n]) => { const q = best(k); return [`${n} 1위 ${q.name}`, fv(k, q[k]), 1]; }), 3) + H.sel('별을 <b>톡</b> 누르면 선수 기록이 나와요'); return o + H.note('오른쪽일수록 출루율, 위일수록 장타율이 높고, 안쪽일수록 타석당 도루가 많아요. 별이 클수록 타석이 많아요. 노란 벽 = 팀 평균. 운영진 화면에만 나와요.'); },
                act(a, x) { if (a === 'ty') { ctx.ty = x; make(); } else if (a === 'all') pick(null); else if (a === 'open') { S3D.player(ctx.find(L[sel]) || L[sel], { tab: 'gem' }); return false; } }, pick(d) { pick(d == null || d === sel ? null : d); }, back() { if (sel >= 0) { pick(null); return true; } return false; },
                card: () => ({ title: '선수 별자리', sub: `${nameY(ctx)} · ${L.length}명`, stats: AX.map(([k, n]) => { const q = best(k); return [`${n} ${q.name}`, fv(k, q[k])]; }), legend: ['6', '5', '4', '3', '2', '1'].filter(x => L.some(q => q.gr === x)).map(x => [GC[x], x + '학년']), note: '오른쪽 = 출루율, 위 = 장타율, 안쪽 = 타석당 도루' }),
            }; return inst;
        },
    });
    S3P.tm = { inR, gr, fresh, yearsOf, chipsY, nameY };
})();
