// [D53-20] 다이아몬드 스텝 3D 화면 (games/dstep/view3d.js) — 악보 · 판정 · 누르는 자리는 game.js · beatkit 그대로
//   진짜 구장 위 투수판에서 도톰한 화살표가 떠올라 네 베이스로 날아감. 베이스 · 발판 단추는 누르면 눌림
(function () {
  const D3 = window.D3, T = D3.T, PI = Math.PI, CX = 180, CY = 296, R = 112, R0 = 24, C = ['#ffd23f', '#3fe07a', '#38e8ff', '#ff5a7a'], DX = [-1, 0, 0, 1], DY = [0, 1, -1, 0], ROT = [PI / 2, PI, 0, -PI / 2];
  let P = null, notes, bars, base, rings, rub, bk, kids, bi = -1, lp = [0, 0, 0, 0], lk = ''; const lanes = [];
  const pos = (l, d) => [CX + DX[l] * d, CY + DY[l] * d];
  const arrG = (s, d, b) => D3.geo('ds_a' + s, () => D3.extrude(D3.shape([[0, 1], [1, 0], [.42, 0], [.42, -1], [-.42, -1], [-.42, 0], [-1, 0]].map(p => [p[0] * s, p[1] * s])), d, b, { bs: b * .8 }));
  const mk = (c, em = .55) => D3.mat('ds_m' + c + em, { color: c, roughness: .28, metalness: .1, emissive: c, emissiveIntensity: em, clearcoat: .8, clearcoatRoughness: .2 }, true);
  // 화살표: 색 몸통 + 흰(또는 금색) 테
  const arrow = (l, gold) => { const g = new T.Group(), a = D3.mesh(arrG(1, .5, .12), mk(C[l])), b = D3.mesh(arrG(1.26, .3, .08), mk(gold ? '#ffd23f' : '#ffffff', gold ? .8 : .35), 0, 0, -.12); g.add(b, a); return g; };
  const pool = () => { const all = {}, use = {}; return { begin() { for (const k in use) use[k] = 0; }, get(k, f) { const A = all[k] || (all[k] = []), i = use[k] = use[k] || 0; use[k]++; let o = A[i]; if (!o) { o = A[i] = f(); P.g.add(o); } o.visible = true; return o; }, end() { for (const k in all) for (let i = use[k] || 0; i < all[k].length; i++) all[k][i].visible = false; } }; };
  // 바닥 위 두 점을 잇는 띠
  const boxG = () => D3.geo('ds_bx', () => D3.rbox(1, 1, 1, .2, 2));
  const link = (o, x1, y1, x2, y2, w, h, y) => { const a = P.at(x1, y1, y), b = P.at(x2, y2, y), dx = b.x - a.x, dz = b.z - a.z; o.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2); o.rotation.y = Math.atan2(dx, dz); o.scale.set(w, h, Math.max(.1, Math.hypot(dx, dz))); };
  function make() {
    P = D3.park({ home: [CX, CY + R], b1: [CX + R, CY], b2: [CX, CY - R], b3: [CX - R, CY], mood: 'night' }); notes = pool(); bars = pool(); rings = pool(); const g = P.g;
    base = C.map((c, l) => { const o = new T.Group(), pad = D3.mesh(D3.geo('ds_b', () => D3.rbox(1, .24, 1, .1, 4)), D3.mat('ds_bw', { color: '#fffdf6', roughness: .5 })), rim = D3.mesh(D3.geo('ds_r', () => D3.rbox(1.26, .16, 1.26, .08, 3)), D3.mat('ds_rm' + l, { color: c, emissive: c, emissiveIntensity: .7, roughness: .4 }), 0, -.02, 0), ar = D3.mesh(arrG(1, .5, .12), mk(c, .25), 0, 0, 0, false), h = D3.halo(1, c, .8); o.add(rim, pad); g.add(o); ar.scale.setScalar(1); g.add(ar); g.add(h); return { o, pad, rim, ar, h, m: rim.material }; });
    rub = new T.Group(); const md = D3.mesh(D3.geo('ds_md', () => new T.CylinderGeometry(1, 1.25, .22, 48)), new T.MeshStandardMaterial({ map: D3.dirtTex('night', [2, 2]), roughness: 1 })), pl = D3.mesh(D3.rbox(.8, .1, .26, .04), D3.mat('ds_pl', { color: '#ffffff', roughness: .5 }), 0, .15, 0), rg = D3.mesh(D3.geo('ds_tg', () => new T.TorusGeometry(1.12, .05, 8, 60).rotateX(PI / 2)), D3.glow('#ffffff', 1.2), 0, .1, 0, false); rub.add(md, pl, rg); g.add(rub);
    C.forEach((c, l) => { const a = pos(l, 20), b = pos(l, R - 6), o = D3.mesh(boxG(), D3.mat('ds_ln', { color: '#0a1030', roughness: .5, transparent: true, opacity: .72, polygonOffset: true, polygonOffsetFactor: -4 }), 0, 0, 0, false), e = D3.mesh(boxG(), new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .6, transparent: true, opacity: .55 }), 0, 0, 0, false); o.receiveShadow = true; g.add(e, o); lanes.push(() => { link(o, ...a, ...b, 30, 1.6, 1.4); link(e, ...a, ...b, 34, 1, .8); }); });
    kids = [['kid', { hat: 'cap', hatC: '#15171d', brimC: '#d01d2c', jersey: '#d01d2c', sleeve: '#d01d2c', logo: null }, 66, 200], ['rabbit', null, 294, 200], ['dog', null, 34, 214], ['cat', null, 326, 214]].map(([k, o, x, y]) => { const c = D3.char(k, o || {}, { lo: 1 }); c.X = x; c.Y = y; g.add(c); return c; });
  }
  D3.pz({
    mood: 'night', noBack: true, game: '.bk-play:not([style*="none"])',
    css: `& .ds-bk { background:none; filter:none; } & .ds-pad { background:none !important; border-color:transparent; box-shadow:none !important; transform:none !important; } & .ds-pad svg { visibility:hidden; } & .ds-pad b { position:absolute; bottom:9px; text-shadow:0 1px 3px #000; }`,
    build(G) {
      if (!P) make(); G.add(P.g); P.use(true); bi = -1;
      D3.mirror('.ds-pad', { reuse: 0, key: e => e.dataset.l, make: k => { const l = +k, g = new T.Group(), b = D3.mesh(D3.geo('ds_pd', () => D3.rbox(78, 92, 26, 15, 4)), D3.mat('ds_pd' + l, { color: '#16204e', roughness: .32, metalness: .15, clearcoat: .7 }, true)), f = D3.mesh(D3.geo('ds_pf', () => { const s = D3.rrect(82, 96, 17); s.holes.push(D3.rrect(73, 87, 13)); return D3.extrude(s, 29, 1.4); }), D3.mat('ds_pf' + l, { color: C[l], emissive: C[l], emissiveIntensity: .5, roughness: .35 })), a = D3.mesh(arrG(1, .5, .12), mk(C[l], .4)); a.scale.setScalar(19); a.position.set(0, 9, 20); a.rotation.z = ROT[l]; a.rotation.order = 'XYZ'; g.add(b, f, a); g.a = a; g.f = f; g.b = b; g.p = 0; return g; },
        place(o, r, e, dt) { const on = e.classList.contains('on'); o.p = D3.damp(o.p, on ? 1 : 0, on ? 60 : 16, dt); o.position.set(r.cx, -r.cy - o.p * 2, -6 - o.p * 16); o.scale.set(r.w / 82, r.h / 96, 1); o.f.material.emissiveIntensity = .45 + o.p * 1.5; o.a.scale.setScalar(19 + o.p * 4); o.b.material.color.set('#16204e').lerp(o.tc || (o.tc = new T.Color(C[+e.dataset.l])), o.p * .7); } });
      D3.mirror('.ds-bk', { reuse: 0, make: () => D3.char('bukang'), place(o, r, e, dt) { bk = o; const b = e.classList.contains('b'); if (o.b0 !== b) { o.b0 = b; o.play(b ? 'cheer' : 'wave'); } o.tick(dt); o.scale.setScalar(94); o.position.set(r.cx + 2, -(r.y + r.h - 3) + Math.abs(Math.sin(Math.min(1, o.hp == null ? 1 : o.hp) * PI)) * 9, 20); o.rotation.y = .35; if (o.hp != null && o.hp < 1) o.hp += dt * 5; } });
    },
    close() { P.use(false); }, fit() { if (P) P.fit(); }, busy: () => { const G = BK.G(); return !!(G && G.P && !G.paused); },
    title(Q) { ROT.forEach((r, l) => { const a = arrow(l, 0), x = 62 + DX[l] * 44, y = 34 - DY[l] * 44; a.scale.setScalar(19); a.position.set(x, y, 20); a.rotation.z = r; a.tickT = (dt, t) => { const k = Math.max(0, 1 - ((t * 2 - l) % 4 + 4) % 4 * 1.6); a.scale.setScalar(19 + k * 7); a.position.z = 20 + k * 26; a.rotation.y = Math.sin(t * 1.4 + l) * .35; }; Q.add(a); }); const b = D3.base(44); b.position.set(62, 34, 2); b.rotation.x = PI / 2; b.rotation.y = 0; b.children[0].rotation.y = PI / 4; Q.add(b); },
    frame(dt) {
      const G = BK.G(); if (!G || !G.P) return; P.fit(); if (G.paused) dt = 0; P.st.tick(dt); const now = BK.now(), A = 1150 / G.speed, Pl = G.P, beat = 60000 / G.bpm, bp = ((now % beat) + beat) % beat / beat, pu = now > 0 ? Math.max(0, 1 - bp * 3) : 0;
      const c = P.at(CX, CY), k0 = P.g.position.y + '_' + D3.L.cx; if (lk !== k0) { lk = k0; lanes.forEach(f => f()); } const n = Math.floor(now / beat); if (n !== bi && now > 0) { bi = n; kids.forEach((k, i) => k.play((n + i) % 2 ? 'cheer' : 'wave')); } if (Pl.combo > 0 && Pl.combo % 25 === 0 && P.st.ch < .3) P.st.cheer(.9);
      rub.position.set(c.x, 0, c.z); rub.scale.setScalar((22 + pu * 3) * c.k); kids.forEach((k, i) => { k.tick(dt); P.stand(k, k.X, k.Y, 38, k.X < CX ? .4 : -.4, { up: .3, y: Math.abs(Math.sin((bp + i * .25) * PI)) * 3 }); });
      base.forEach((b, l) => { const on = !!G.held[l] || now - (G.flash[l] || -1e9) < 110; if (on && lp[l] < .1 && bk) bk.hp = 0; lp[l] = D3.damp(lp[l], on ? 1 : 0, on ? 70 : 14, dt); const p = lp[l], [x, y] = pos(l, R), a = P.at(x, y); b.o.position.set(a.x, 3 - p * 4, a.z); b.o.rotation.y = PI / 4; b.o.scale.set(44 * a.k, 44 * a.k, 44 * a.k / Math.sin(.95) * .92); b.m.emissiveIntensity = .55 + p * 2 + pu * .25; P.g.stand(b.ar, x, y, 12.5 + p * 2, 0, { y: 14 - p * 4, up: .95, rz: ROT[l] }); b.h.position.set(a.x, 16, a.z); b.h.scale.setScalar(40 + p * 80); b.h.material.opacity = p * .8; });
      // 맞힌 자리 퍼지는 고리
      rings.begin(); for (const h of G.hits) { const k = (now - h.at) / 320; if (k < 0 || k > 1) continue; const col = h.j === 'homerun' ? '#ffd23f' : C[h.lane], o = rings.get(col, () => D3.mesh(D3.geo('ds_rg', () => new T.TorusGeometry(1, .07, 8, 48).rotateX(PI / 2)), new T.MeshBasicMaterial({ color: col, transparent: true, toneMapped: false, depthWrite: false }), 0, 0, 0, false)), [x, y] = pos(h.lane, R), a = P.at(x, y, 8); o.position.set(a.x, 8 + k * 14, a.z); o.scale.setScalar((26 + k * 34) * a.k); o.material.opacity = 1 - k; } rings.end();
      // 화살표
      const vis = [], dOf = t => R0 + (R - R0) * (1 - (t - now) / A), by = {}; for (const q of Pl.notes) { if (q.t - now > A) break; const hd = Pl.holding[q.lane] === q; if (q.result && !hd) continue; if (q.t + (q.len || 0) < now - 200 && !hd) continue; vis.push(q); if (!q.result) (by[q.t] = by[q.t] || []).push(q); }
      notes.begin(); bars.begin();
      for (const t in by) { const a = by[t]; if (a.length < 2) continue; const d = Math.min(R + 12, dOf(+t)); if (d < R0 + 6) continue; for (let i = 1; i < a.length; i++) { const o = bars.get('gold', () => D3.mesh(boxG(), D3.glow('#ffd23f', 1.3), 0, 0, 0, false)); link(o, ...pos(a[i - 1].lane, d), ...pos(a[i].lane, d), 5, 4, 14); } }
      for (const q of vis) {
        const l = q.lane, hd = Pl.holding[l] === q, head = hd ? R : dOf(q.t), fade = D3.clamp((head - R0) / 16, 0, 1), late = head > R + 6 && !hd ? Math.max(0, 1 - (head - R - 6) / 24) : 1; if (head > R + 30) continue;
        if (q.len) { const tl = D3.clamp(dOf(q.t + q.len), R0, R), h0 = Math.min(head, R); if (tl < h0) { const o = bars.get('t' + l, () => D3.mesh(boxG(), new T.MeshStandardMaterial({ color: C[l], emissive: C[l], emissiveIntensity: .5, roughness: .3, transparent: true, opacity: .8 }), 0, 0, 0, true)); o.material.emissiveIntensity = hd ? 1.5 : .45; link(o, ...pos(l, tl), ...pos(l, h0), 17, 7, 8); } }
        const gold = by[q.t] && by[q.t].length > 1, o = notes.get(l + (gold ? 'g' : ''), () => arrow(l, gold)), s = (10.5 + 7.5 * Math.min(1, (head - R0) / (R - R0))) * fade * (hd ? 1.1 : 1) * (.4 + late * .6), [x, y] = pos(l, Math.max(R0, head)), up = 24 * (1 - Math.min(1, (head - R0) / (R - R0))); P.g.stand(o, x, y, Math.max(.01, s), 0, { y: 20 + up * .5, up: .72, rz: ROT[l] });
      }
      notes.end(); bars.end();
    }
  });
})();
