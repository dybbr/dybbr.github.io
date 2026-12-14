// [D41-04] 스텝 & 스윙 (games/stepswing/game.js)
//   발판 + 배트 합체 리듬게임. 노트가 오른쪽에서 왼쪽 타자 쪽으로 흘러와요.
//   파란 줄 👟 = 발 내딛기 (왼쪽 큰 버튼 · 왼손 엄지), 빨간 줄 ⚾ = 배트 스윙 (오른쪽 큰 버튼 · 오른손 엄지)
//   진짜 타격처럼 「발 내딛고 → 친다」 순서를 박자 안에 맞추면(0.7초 안) 「장타!」 · 결과에 장타 수
//   길게 이어진 노트 = 꾹 (빨간 줄이면 풀스윙)
//   악보: 응원 리듬왕 4키 악보의 왼손 두 레인(0 · 1) → 발, 오른손 두 레인(2 · 3) → 스윙. 합치며 너무 붙은 노트(0.11초 안)는 뺌
//   조작: 폰은 화면 왼쪽 반 · 오른쪽 반 어디든 톡 · PC는 F(또는 D · ←) 발, J(또는 K · → · 스페이스) 스윙
(function () {
  'use strict';
  const HX = 112, Y = [304, 232], PAIR = 700;
  let bk = null, pads = [], swT = 0;
  const shoe = new Path2D('M-11 3 C-11 -3 -7 -7 -2 -7 L1 -7 C2 -3 6 -2 9 -1 C12 0 13 3 12 6 L-11 6 Z');

  BK.boot({
    id: 'stepswing', en: 'STEP & SWING', ko: '스텝 & 스윙', cls: 'ss',
    desc: '<b>👟 발 내딛고 → ⚾ 스윙!</b> 두 손 엄지로 박자를 맞춰요.<br>발 → 배트 순서가 맞으면 <b>장타</b>',
    key: 'assets/key.webp', bg: '../homerun/assets/arena_t.webp',
    how: ['노트가 오른쪽에서 <b>타자 쪽(왼쪽 동그라미)</b>으로 흘러와요.', '<b>파란 줄 👟</b>이 동그라미에 닿으면 왼쪽 버튼(왼손 엄지) = 발 내딛기', '<b>빨간 줄 ⚾</b>이 닿으면 오른쪽 버튼(오른손 엄지) = 스윙!', '발을 내딛고 바로 스윙하면 <b>장타!</b> · 길게 이어진 노트는 끝까지 꾹', 'PC는 <b>F</b>(발) · <b>J</b>(스윙), 또는 ← → 방향키 · 스페이스'],
    keys: { KeyF: 0, KeyD: 0, ArrowLeft: 0, KeyJ: 1, KeyK: 1, ArrowRight: 1, Space: 1 },
    hitHz: l => l ? 520 : 260,
    build(notes) {
      const out = notes.map(n => (n.len ? { t: n.t, lane: n.lane < 2 ? 0 : 1, len: n.len } : { t: n.t, lane: n.lane < 2 ? 0 : 1 }));
      return { notes: BK.tidy(out, 110), keys: 2 };
    },
    mount(G, el) {
      el.innerHTML = '<div class="ss-bk"></div><div class="ss-tip"><b>파란 줄 👟</b>은 왼쪽 · <b>빨간 줄 ⚾</b>은 오른쪽<br>발 → 배트 순서로 치면 <b>장타!</b></div>' +
        '<div class="ss-pads"><div class="ss-pad st"><i>👟</i><b>스텝</b><small>왼손 엄지 · F</small></div><div class="ss-pad sw"><i>⚾</i><b>스윙</b><small>오른손 엄지 · J</small></div></div>' +
        '<div class="ss-touch"><div data-l="0"></div><div data-l="1"></div></div>';
      el.querySelectorAll('.ss-touch div').forEach(d => BK.bindPad(d, +d.dataset.l));
      bk = el.querySelector('.ss-bk'); pads = [...el.querySelectorAll('.ss-pad')]; swT = 0;
      G.pairs = 0; G.lastStep = -1e9; G.lastSwing = -1e9; G.pairAt = -1e9;
    },
    judgeAt: () => ({ x: HX + 110, y: Y[1] - 54 }),
    onPress(l) {
      if (!bk) return;
      if (l) { bk.classList.add('sw'); swT = performance.now(); }
      else { bk.classList.remove('hop'); void bk.offsetWidth; bk.classList.add('hop'); }
    },
    onJudge(e, G) {
      if (e.judgment === 'out') return;
      if (e.lane === 0) G.lastStep = e.t;
      else {
        if (e.t - G.lastStep <= PAIR && G.lastStep > G.lastSwing) { G.pairs++; G.pairAt = BK.now(); PZ.pop(HX + 96, (Y[0] + Y[1]) / 2, '장타!', '#ffd23f'); }
        G.lastSwing = e.t;
      }
    },
    extra: G => `<div class="bk-ex">👟 → ⚾ 발 내딛고 친 <b>장타 ${G.pairs}번</b></div>`,
    draw(g, now, G) {
      const A = 1500 / G.speed, P = G.P, sp = (380 - HX) / A, X = t => HX + (t - now) * sp;
      if (bk && swT && performance.now() - swT > 210) { bk.classList.remove('sw'); swT = 0; }
      g.save();
      // 두 줄
      [[1, 'rgba(224,51,63,.26)', '#ff9aa2', '스윙'], [0, 'rgba(42,99,230,.26)', '#9cc8ff', '스텝']].forEach(([l, f, c, n]) => {
        const y = Y[l]; g.fillStyle = f; g.fillRect(HX - 30, y - 28, 400, 56);
        g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(HX - 30, y - 28); g.lineTo(360, y - 28); g.moveTo(HX - 30, y + 28); g.lineTo(360, y + 28); g.stroke();
        g.font = '12px PZTitle, "Black Han Sans", sans-serif'; g.fillStyle = c; g.textAlign = 'right'; g.fillText(n, 352, l ? y - 33 : y + 43);
      });
      // 박자 줄 (한 박마다 옅은 세로줄)
      const beat = 60000 / G.bpm, b0 = Math.ceil(now / beat);
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2;
      for (let b = b0; ; b++) { const x = X(b * beat); if (x > 370) break; g.beginPath(); g.moveTo(x, Y[1] - 28); g.lineTo(x, Y[0] + 28); g.stroke(); }
      // 판정 동그라미
      [[1, '#ff9aa2'], [0, '#6fb2ff']].forEach(([l, c]) => {
        const on = !!G.held[l] || now - (G.flash[l] || -1e9) < 110;
        g.beginPath(); g.arc(HX, Y[l], 24, 0, 7); g.fillStyle = on ? c + '66' : 'rgba(255,255,255,.08)'; g.fill(); g.lineWidth = 4; g.strokeStyle = c; g.stroke();
        if (on) { g.beginPath(); g.arc(HX, Y[l], 31, 0, 7); g.lineWidth = 3; g.strokeStyle = '#ffd23f'; g.stroke(); }
      });
      G.hits = G.hits.filter(h => now - h.at < 300);
      for (const h of G.hits) { const k = (now - h.at) / 300; g.beginPath(); g.arc(HX, Y[h.lane], 28 + k * 22, 0, 7); g.lineWidth = 5 * (1 - k); g.strokeStyle = h.j === 'homerun' ? '#ffd23f' : '#fff'; g.globalAlpha = 1 - k; g.stroke(); g.globalAlpha = 1; }
      // 노트
      const vis = [];
      for (const n of P.notes) { if (X(n.t) > 400) break; const hold = P.holding[n.lane] === n; if (n.result && !hold) continue; if (X(n.t + (n.len || 0)) < HX - 60 && !hold) continue; vis.push(n); }
      // 발 → 스윙 짝: 점선으로 이어 줌
      g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,210,63,.7)'; g.lineWidth = 2.5;
      for (let i = 0; i < vis.length; i++) { const a = vis[i]; if (a.lane !== 0 || a.result) continue; const b = vis.find(x => x.lane === 1 && !x.result && x.t > a.t && x.t - a.t <= PAIR); if (!b) continue; if (vis.some(x => x.lane === 0 && x.t > a.t && x.t < b.t)) continue; g.beginPath(); g.moveTo(X(a.t), Y[0] - 16); g.lineTo(X(b.t), Y[1] + 16); g.stroke(); }
      g.setLineDash([]);
      for (const n of vis) {
        const hold = P.holding[n.lane] === n, x = hold ? HX : X(n.t), y = Y[n.lane];
        g.globalAlpha = x < HX - 10 && !hold ? Math.max(0, 1 - (HX - 10 - x) / 40) : 1;
        if (n.len) { const x2 = Math.min(400, X(n.t + n.len)); if (x2 > x) { g.fillStyle = n.lane ? 'rgba(255,201,40,.8)' : 'rgba(111,178,255,.75)'; g.beginPath(); g.roundRect(x, y - 12, x2 - x, 24, 12); g.fill(); if (n.lane && x2 - x > 56) { g.font = '11px PZTitle, sans-serif'; g.fillStyle = '#3a2600'; g.textAlign = 'center'; g.fillText('풀스윙', Math.min(x2 - 28, x + 44), y + 4); } } }
        if (n.lane) {
          g.beginPath(); g.arc(x, y, 20, 0, 7); g.fillStyle = 'rgba(255,90,106,.3)'; g.fill();
          g.beginPath(); g.arc(x, y, 15, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#e0333f'; g.stroke();
          g.lineWidth = 1.6; g.strokeStyle = '#d0283c'; g.beginPath(); g.arc(x - 13, y, 10, -.8, .8); g.stroke(); g.beginPath(); g.arc(x + 13, y, 10, Math.PI - .8, Math.PI + .8); g.stroke();
        } else {
          g.beginPath(); g.arc(x, y, 18, 0, 7); g.fillStyle = '#2c6bff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#cfe2ff'; g.stroke();
          g.save(); g.translate(x, y + 1); g.fillStyle = '#fff'; g.fill(shoe); g.restore();
        }
        g.globalAlpha = 1;
      }
      g.restore();
      pads.forEach((p, i) => p.classList.toggle('on', !!G.held[i] || now - (G.flash[i] || -1e9) < 90));
    },
    unmount() { bk = null; pads = []; }
  });
})();
