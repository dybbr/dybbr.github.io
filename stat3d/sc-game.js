// ==========================================================
// 🎬 경기 3D 다시 보기 (stat3d/sc-game.js) — 기록표에 적힌 우리 공격을 타석 순서대로
//   투수가 던지고 → 그 타자(자기 등번호 · 학년 색)가 치고 → 기록된 방향으로 날아감 → 결과 · 전광판 점수
//   기록에 없는 것(주자가 서 있던 베이스 · 상대 공격 순서 · 구속)은 그리지 않음
// ==========================================================
(function () {
    'use strict';
    const { T, V, D2R, clamp, lerp, smooth, outCubic, outBack } = S3E;
    const D = S3DATA, P = S3P, C = D.COL;
    const gameOf = ctx => ctx.recs.find(g => g.ev === ctx.ev || g.id === ctx.ev);
    const gsub = g => `${String(g.date).slice(2, 10).replace(/-/g, '.')}${g.opp ? ' vs ' + g.opp : ''}`;

    S3V.def('replay', {
        icon: '🎬', name: '경기 다시 보기', place: 'field', ok: ctx => { const g = gameOf(ctx); return !!g && (g.log || []).some(e => e.y === 'pa'); },
        async build({ s, g, v, ctx, kit, H, S }) {
            const R = D.plays(ctx.recs, ctx.ev), L = R.L, opp = R.opp || '상대', score = R.us != null && R.them != null ? `${R.us} : ${R.them}` : ''; S.f = S.f || 'hi'; if (S.sp == null) S.sp = 1; let i = -1, st = 'wait', t = 0, auto = false, hero = null, sw = null, fl = null, rb = null, mk = null, tag = null, ban = null, gone = -1, seq = 0, nx = null; const heroes = new Map(), old = new T.Group(); g.add(old);
            const good = b => b.hit || b.runs > 0, ok = b => S.f === 'all' || good(b), list = () => L.map((b, k) => k).filter(k => ok(L[k])); if (!list().length) S.f = 'all';
            const pit = await kit.mound({ no: '' }, '#5d6b86'); g.add(pit.root); const tr = new P.Trail('#9fd6ff'); g.add(tr.m); const ball = P.balls(kit, 1), m4 = new T.Matrix4(), bp = V(0, -9, 0), sc = V(1, 1, 1), q4 = new T.Quaternion(); ball.visible = false; g.add(ball);
            const heroOf = b => { const k = b.no + '|' + b.name; if (!heroes.has(k)) { const p = ctx.find(b) || b, gr = String(p.grade || '').replace(/\D/g, ''); heroes.set(k, kit.hero({ no: b.no, hand: /좌타/.test(p.bt || '') ? 'L' : 'R' }, P.jersey({ grade: gr })).then(h => { h.mirror.visible = false; g.add(h.mirror); return h; })); } return heroes.get(k); };
            const board = (b, big) => s.field.board.draw({ title: b ? `${b.inn}회 ${b.no ? b.no + '번 ' : ''}${b.name}` : gsub(R), big: big || `${b ? b.us - (st === 'done' ? 0 : b.runs) : R.us == null ? R.run : R.us}`, sub: b ? '우리 점수' : '대연초 점수', foot: opp + '전' });
            const wide = { t: [-0.35, 1.25, -2.2], th: 0.24, ph: 1.4, w: 5.0, h: 4.0, fov: 38, lim: { ph: [0.12, 1.5], zoom: [0.3, 1.8], pan: 30 } }, bat = b => { const sg = hero && hero.hand === 'L' ? -1 : 1; return { t: [-0.05 * sg, 1.12, -1.2], th: 0.27 * sg, ph: 1.42, w: 3.5, h: 3.0, fov: 34, lim: wide.lim }; };
            const clearBall = () => { if (rb) { if (st === 'done' || gone === i) { rb.m.uniforms.op.value = 0.32; old.add(rb.mesh); if (mk) old.add(mk.mesh); while (old.children.length > 24) S3E.dispose(old.children[0]); } else { S3E.dispose(rb.mesh); if (mk) S3E.dispose(mk.mesh); } rb = mk = null; } if (tag) { s.unlabel(tag); tag = null; } if (ban) { s.unlabel(ban); ban = null; } ball.visible = false; s.cheer = 0.1; };
            const go = async k => {
                const n = ++seq; clearBall(); i = k; st = 'load'; t = 0; fl = null; const b = L[i]; v.hud(); const h = await heroOf(b); if (n !== seq || !v.inst) return; if (hero && hero !== h) hero.mirror.visible = false; hero = h; hero.mirror.visible = true; sw = new P.Swing(hero, tr); sw.slow = 0.4; st = 'pitch'; t = 0; board(b); s.view(bat(b), v.reduced ? 0 : 0.7); if (n > 1 || auto) { const nxt = nextOf(1); if (nxt != null) heroOf(L[nxt]); }
                const fgx = hero.hand === 'L' ? 0.8 : -0.8; tag = s.label({ lines: [{ t: `${b.no ? b.no + '번 ' : ''}${b.name}`, s: 15, w: 800 }, { t: `${b.inn}회 공격`, s: 11.5, c: '#c9d5ee' }], al: 'l' }, V(fgx, 1.72, 0.05), { pri: 20, dy: 6 });
            };
            const nextOf = dir => { const A = list(); if (dir > 0) { const x = A.find(k => k > i); return x == null ? null : x; } const B = A.filter(k => k < i); return B.length ? B[B.length - 1] : null; };
            const inPlay = b => !['bb', 'k'].includes(b.cat) && b.d;
            const result = () => { const b = L[i]; if (gone === i && st === 'done') return; gone = i; st = 'done'; t = 0; board(b); s.cheer = b.cat === 'hr' ? 1 : b.hit || b.runs ? 0.6 : 0.1; if (tag) { s.unlabel(tag); tag = null; } const at = fl && b.d ? fl.land.clone().setY(Math.max(fl.land.y, 0) + 2) : V(0, 2.2, 0); ban = s.label({ lines: [{ t: b.text, s: b.hit ? 19 : 15, w: 800, dot: C[b.cat] }].concat(b.runs ? [{ t: `득점 +${b.runs}${b.rn.length ? ' · ' + b.rn.map(q => q.name).join(', ') : ''}`, s: 12.5, c: '#ffd23f' }] : []), bd: C[b.cat], px: 12, py: 7 }, at, { pri: 99, dy: 10 }); v.hud(); };
            const inst = {
                view: wide, from: { t: [0, 6, -40], th: 1.1, ph: 1.05, w: 90, h: 70, fov: 44 }, dur: 3,
                step(dt0, tm) {
                    const dt = dt0 * S.sp; t += dt; pit.update(dt); if (st === 'wait' || st === 'load') { pit.idle(tm); if (hero) sw.step(dt); return; } const b = L[i];
                    if (st === 'pitch') {
                        if (!inst.w) { inst.w = true; pit.windup(); inst.pt = 0; inst.hit = false; inst.rel = null; } inst.pt += dt; const lead = pit.relT, fly = 0.72;   // 공이 오는 시간은 모두 같게 (구속은 기록에 없음)
                        if (inst.pt >= lead && !inst.rel) { inst.rel = pit.relWorld(); ball.visible = true; }
                        const take = b.cat === 'bb'; if (!take && sw.st === 'idle' && !inst.sw && inst.pt > lead + fly - 0.62 - hero.lag / 0.4) { inst.sw = true; sw.go({ load: 0.62, hold: 0.7, hit: w => { inst.hit = true; if (inPlay(b)) { fl = P.flight(b); fl.pts[0].copy(w); rb = P.ribbons([{ pts: fl.pts, time: fl.time, col: C[b.cat], w: b.hit ? 8 : 5, k: b.hit ? 1.5 : 0.9, t0: 0, T: fl.T }], { near: 0.6, mxw: 0.9 }); rb.res(s.W, s.H); g.add(rb.mesh); mk = P.marks([{ p: fl.land.clone().setY(b.cat === 'hr' && b.k === 'HR' ? fl.land.y : 0.02), col: C[b.cat], n: b.hit ? D.HIT[b.k] : 0, t0: fl.tl, s: 4 }]); g.add(mk.mesh); st = 'fly'; t = 0; const F = fl.land, far = Math.hypot(F.x, F.z); if (!v.reduced) s.view({ t: [F.x * 0.55, Math.min(9, 2 + far * 0.05), F.z * 0.55 - 2], th: Math.atan2(-F.x, -F.z) * 0.55, ph: far > 45 ? 1.18 : 1.25, w: Math.max(16, far * 0.62), h: Math.max(15, far * 0.55), fov: 46, lim: wide.lim }, Math.max(0.9, fl.tl * 0.8 / S.sp)); } } }); }
                        sw.step(dt); if (inst.rel) { const k = (inst.pt - lead) / fly, to = inPlay(b) && !inst.hit ? hero.sweetWorld().lerp(V(0, 0.9, 0), 0.5) : V(take ? 0.42 : 0.05, take ? 0.75 : 0.62, 0.9); if (k < 1.15) { bp.copy(inst.rel).lerp(to, k); bp.y += Math.sin(clamp(k, 0, 1) * Math.PI) * 0.3; } else ball.visible = false; if (k > 1.15 && !inPlay(b)) { st = 'see'; t = 0; } }
                    } else if (st === 'fly') { sw.step(dt); rb.time(t); mk.time(t); P.along(fl, t, bp); if (t > fl.T + 0.25) { result(); } }
                    else if (st === 'see') { sw.step(dt); if (t > 0.35) result(); }
                    else if (st === 'done') { sw.step(dt); if (rb) { rb.time(99); mk.time(tm); } if (auto && t > (b.hit || b.runs ? 2.2 : 1.1)) { const k = nextOf(1); if (k == null) { auto = false; finish(); } else step(k); } }
                    if (ball.visible) { const far = Math.hypot(bp.x, bp.z), z = lerp(1, 9, clamp((far - 6) / 50, 0, 1)); sc.setScalar(st === 'pitch' ? 1.5 : z); q4.setFromAxisAngle(V(1, 0, 0), tm * 20); m4.compose(bp, q4, sc); ball.setMatrixAt(0, m4); ball.instanceMatrix.needsUpdate = true; }
                },
                hud() {
                    const b = L[i], A = list(), inns = Array.from(new Set(L.map(x => x.inn))); let o = `<div class="s3-ops"><button type="button" class="pri" data-a="play">${auto ? '⏸ 멈추기' : i < 0 ? '▶ 처음부터 보기' : '▶ 이어서 보기'}</button><button type="button" data-a="sp">${S.sp === 1 ? '1배속' : S.sp + '배속'}</button></div>`;
                    if (b) o += H.nav(st === 'done' ? b.text : `${b.no ? b.no + '번 ' : ''}${b.name}`, `${b.inn}회 · ${st === 'done' ? (b.no ? b.no + '번 ' : '') + b.name + (b.runs ? ` · 득점 ${b.runs}` : '') : '타석'} · 우리 점수 ${st === 'done' ? b.us : b.us - b.runs}`, nextOf(-1) != null, nextOf(1) != null); else o += H.head(gsub(R), R.title, score ? `최종 ${score}` : '') + H.kp([['타석', L.length], ['안타', L.filter(x => x.hit).length, 1], ['홈런', L.filter(x => x.cat === 'hr').length], ['득점', R.us == null ? R.run : R.us]]);
                    o += H.chips('f', [{ v: 'hi', t: '⭐ 안타 · 득점만', n: L.filter(good).length, on: S.f === 'hi', off: !L.some(good) }, { v: 'all', t: '모든 타석', n: L.length, on: S.f === 'all' }]) + H.chips('inn', inns.map(n => ({ v: n, t: n + '회', on: !!b && b.inn === n, off: !A.some(k => L[k].inn === n) })));
                    if (b) { const same = A.filter(k => L[k].inn === b.inn); o += H.list(same.map(k => { const x = L[k]; return `<li${k === i ? ' class="on"' : ''}><button type="button" data-a="at" data-v="${k}">${H.dot(C[x.cat])}<span>${H.esc((x.no ? x.no + ' ' : '') + x.name)}</span></button><small>${H.esc(x.text)}${x.runs ? ` · 득점 ${x.runs}` : ''}</small></li>`; })); }
                    return o + H.note('기록표에 적힌 순서와 방향 그대로예요. 공의 높이 · 거리 · 빠르기는 재지 않아서 대표 모양으로 그렸고, 주자 위치와 상대 공격은 기록에 없어서 그리지 않아요.');
                },
                act(a, x) { if (a === 'play') { if (auto) auto = false; else { auto = true; if (i < 0 || nextOf(1) == null && st === 'done') step(list()[0]); else if (st === 'done') { const k = nextOf(1); if (k != null) step(k); } } } else if (a === 'sp') S.sp = S.sp === 1 ? 2 : S.sp === 2 ? 0.5 : 1; else if (a === 'f') { S.f = x; } else if (a === 'step') { auto = false; const k = nextOf(+x); if (k != null) step(k); return false; } else if (a === 'at') { auto = false; step(+x); return false; } else if (a === 'inn') { const k = list().find(q => L[q].inn === +x); if (k != null) step(k); return false; } },
                size(w, h) { if (rb) rb.res(w, h); }, say: () => { const b = L[i]; return b ? (st === 'done' ? `${b.name} ${b.text}` : `${b.inn}회 ${b.name} 타석`) : gsub(R); },
                card: () => { const b = L[i]; return { title: '경기 다시 보기', sub: `${gsub(R)}${score ? ` · ${score}` : ''}`, stats: b ? [['회', b.inn + '회'], ['타자', b.name], ['결과', b.text], ['우리 점수', st === 'done' ? b.us : b.us - b.runs]] : [['타석', L.length], ['안타', L.filter(x => x.hit).length], ['홈런', L.filter(x => x.cat === 'hr').length], ['득점', R.us == null ? R.run : R.us]] }; },
                filmStart() { auto = true; S.sp = 1; const A = L.map((b, k) => k).filter(k => L[k].cat === 'hr' || L[k].runs > 0 || L[k].hit).sort((a, b) => (L[b].cat === 'hr') - (L[a].cat === 'hr') || L[b].runs - L[a].runs); step(A[0] != null ? A[0] : list()[0]); }, film() {}, filmEnd() { auto = false; }, filmSec: 9,
                free() { seq++; heroes.forEach(p => p.then(h => S3E.dispose(h.mirror)).catch(() => {})); },
            };
            function step(k) { inst.w = false; inst.sw = false; go(k); } function finish() { board(null); s.view(wide, 1.4); v.hud(); } board(null); s.cheer = 0.1; const f0 = list()[0]; if (f0 != null) { hero = await heroOf(L[f0]); hero.mirror.visible = true; sw = new P.Swing(hero, tr); } return inst;
        },
    });

    S3V.def('gspray', P.spray({
        name: '이 경기 타구', who: true, ok: ctx => D.balls(ctx.recs, { game: ctx.ev }).length > 0, list: ctx => D.balls(ctx.recs, { game: ctx.ev }), top: () => '', title: ctx => gsub(gameOf(ctx)), sub: () => '이 경기 타구 지도',
        board: (s, ctx, L) => { const g = gameOf(ctx); s.field.board.draw({ title: g.opp ? g.opp + '전' : '경기', big: g.us != null && g.them != null ? `${g.us}:${g.them}` : String(L.filter(b => b.hit).length), sub: '대연초 야구부', foot: String(g.date).slice(0, 10) }); },
    }));
})();
