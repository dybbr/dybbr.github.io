// [D41-02] 다이아몬드 스텝 (games/dstep/game.js)
//   발판 스텝형 리듬게임. 방향 = 베이스: ← 3루 · ↓ 홈 · ↑ 2루 · → 1루
//   투수판(가운데)에서 화살표가 네 베이스 쪽으로 퍼져 나가고, 베이스 판에 닿는 순간 그 방향을 밟아요(톡).
//   두 방향이 같이 오면 금색 줄로 이어 줌 = 「도루 점프」(동시에 두 개), 꼬리가 길면 「주루」(꾹 누르고 있기)
//   악보는 응원 리듬왕의 4키 악보를 그대로 씀 (레인 0~3 = 3루 · 홈 · 2루 · 1루)
//   조작: 폰은 아래 네 칸 또는 베이스 판을 직접 톡 · PC는 방향키(또는 D F J K) · USB 춤 매트도 방향키로 잡히면 그대로
(function () {
  'use strict';
  const CX = 180, CY = 296, R = 112, R0 = 24;
  const L = [
    { n: '3루', dx: -1, dy: 0, rot: -90, c: '#ffd23f' },
    { n: '홈', dx: 0, dy: 1, rot: 180, c: '#3fe07a' },
    { n: '2루', dx: 0, dy: -1, rot: 0, c: '#38e8ff' },
    { n: '1루', dx: 1, dy: 0, rot: 90, c: '#ff5a7a' }
  ];
  const AP = s => `M0 ${-s} L${s} 0 L${s * .42} 0 L${s * .42} ${s} L${-s * .42} ${s} L${-s * .42} 0 L${-s} 0 Z`;
  const arrowP = new Path2D(AP(1));
  let pads = [], bk = null, beatI = -1;

  function arrow(g, x, y, rot, s, fill, stroke, lw) {
    g.save(); g.translate(x, y); g.rotate(rot * Math.PI / 180); g.scale(s, s);
    if (fill) { g.fillStyle = fill; g.fill(arrowP); }
    if (stroke) { g.lineWidth = lw / s; g.strokeStyle = stroke; g.lineJoin = 'round'; g.stroke(arrowP); }
    g.restore();
  }
  const pos = (l, d) => ({ x: CX + L[l].dx * d, y: CY + L[l].dy * d });

  BK.boot({
    id: 'dstep', en: 'DIAMOND STEP', ko: '다이아몬드 스텝', cls: 'ds',
    desc: '화살표가 <b>베이스에 닿을 때</b> 그 방향을 톡!<br>← 3루 · ↓ 홈 · ↑ 2루 · → 1루',
    key: 'assets/key.webp', bg: '../homerun/assets/diamond_t.webp',
    how: ['응원곡에 맞춰 <b>투수판</b>에서 화살표가 네 베이스로 퍼져 나가요.', '화살표가 <b>베이스 판에 겹칠 때</b> 아래 같은 색 칸을 톡! (베이스 판을 직접 눌러도 돼요)', '<b>금색 줄</b>로 이어진 두 화살표는 「도루 점프」 · 두 칸을 같이!', '꼬리가 긴 화살표는 「주루」 · 꼬리가 끝날 때까지 꾹!', 'PC는 <b>방향키</b>(또는 D F J K)로 해요. 처음이면 「입문」부터!'],
    keys: { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, Numpad4: 0, Numpad2: 1, Numpad8: 2, Numpad6: 3 },
    hitHz: l => [392, 330, 523, 440][l],
    build: notes => ({ notes, keys: 4 }),
    mount(G, el) {
      el.innerHTML = '<div class="ds-bk"></div><div class="ds-tip">화살표가 <b>베이스</b>에 닿을 때<br>같은 색 칸을 <b>톡!</b></div>' +
        L.map((l, i) => { const p = pos(i, R); return `<div class="ds-hit" data-l="${i}" style="left:${p.x}px;top:${p.y}px"></div>`; }).join('') +
        '<div class="ds-pads">' + [0, 1, 2, 3].map(i => `<div class="ds-pad" data-l="${i}" style="--c:${L[i].c}"><svg viewBox="-20 -20 40 40"><path d="${AP(15)}" transform="rotate(${L[i].rot})"/></svg><b>${L[i].n}</b></div>`).join('') + '</div>';
      pads = [...el.querySelectorAll('.ds-pad')]; bk = el.querySelector('.ds-bk'); beatI = -1;
      el.querySelectorAll('[data-l]').forEach(d => BK.bindPad(d, +d.dataset.l));
      el.querySelector('.ds-tip').style.display = G.diff === 'intro' || G.diff === 'easy' ? '' : 'none';
    },
    judgeAt: () => ({ x: 270, y: 404 }),   // 판정 글자는 1루와 홈 사이 빈 잔디에 (화살표 길을 가리지 않게)
    onPress(l) { if (bk) { bk.classList.remove('hop'); void bk.offsetWidth; bk.classList.add('hop'); } },
    draw(g, now, G) {
      const A = 1150 / G.speed, P = G.P;
      // 베이스 사이 흙길과 베이스 줄
      g.save();
      g.beginPath(); g.moveTo(CX, CY - R); g.lineTo(CX + R, CY); g.lineTo(CX, CY + R); g.lineTo(CX - R, CY); g.closePath();
      g.fillStyle = 'rgba(120,70,30,.26)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.32)'; g.stroke();
      g.lineCap = 'round';
      L.forEach((l, i) => { const p = pos(i, R); g.beginPath(); g.moveTo(CX, CY); g.lineTo(p.x, p.y); g.lineWidth = 24; g.strokeStyle = 'rgba(255,255,255,.07)'; g.stroke(); });
      // 투수판 (박자마다 쿵)
      const beat = 60000 / G.bpm, bp = ((now % beat) + beat) % beat / beat, pulse = now > 0 ? Math.max(0, 1 - bp * 3) : 0;
      g.beginPath(); g.arc(CX, CY, 20 + pulse * 3, 0, 7); g.fillStyle = 'rgba(160,100,50,.9)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = '#fff'; g.fillRect(CX - 8, CY - 2.5, 16, 5);
      const bi = Math.floor(now / beat); if (bk && bi !== beatI && now > 0) { beatI = bi; bk.classList.toggle('b', bi % 2 === 1); }
      // 베이스 판 (판정 자리)
      L.forEach((l, i) => {
        const p = pos(i, R), on = !!G.held[i] || now - (G.flash[i] || -1e9) < 110;
        g.save(); g.translate(p.x, p.y);
        if (on) { g.beginPath(); g.arc(0, 0, 38, 0, 7); g.fillStyle = l.c + '55'; g.fill(); }
        g.rotate(Math.PI / 4);
        g.fillStyle = on ? l.c + '88' : 'rgba(255,255,255,.1)'; g.strokeStyle = l.c; g.lineWidth = 3;
        g.beginPath(); g.roundRect(-25, -25, 50, 50, 8); g.fill(); g.stroke();
        g.restore();
        arrow(g, p.x, p.y, l.rot, 13, null, on ? '#fff' : 'rgba(255,255,255,.75)', 2.2);
        g.font = '12px PZTitle, "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff';
        g.fillText(l.n, p.x + l.dx * 2 + (l.dy ? 0 : 0), p.y + (i === 2 ? -40 : i === 1 ? 50 : 46));
      });
      // 맞힌 자리 퍼지는 고리
      G.hits = G.hits.filter(h => now - h.at < 320);
      for (const h of G.hits) { const p = pos(h.lane, R), k = (now - h.at) / 320; g.beginPath(); g.arc(p.x, p.y, 30 + k * 26, 0, 7); g.lineWidth = 5 * (1 - k); g.strokeStyle = h.j === 'homerun' ? '#ffd23f' : L[h.lane].c; g.globalAlpha = 1 - k; g.stroke(); g.globalAlpha = 1; }
      // 노트 (먼저 동시치기 금색 줄)
      const vis = [];
      for (const n of P.notes) {
        if (n.t - now > A) break;
        const hold = P.holding[n.lane] === n;
        if (n.result && !hold) continue;
        if (n.t + (n.len || 0) < now - 200 && !hold) continue;
        vis.push(n);
      }
      const dOf = t => R0 + (R - R0) * (1 - (t - now) / A);
      const byT = {};
      vis.forEach(n => { if (!n.result) (byT[n.t] = byT[n.t] || []).push(n); });
      for (const t in byT) { const a = byT[t]; if (a.length < 2) continue; const d = Math.min(R + 12, dOf(+t)); if (d < R0 + 6) continue; g.beginPath(); a.forEach((n, i) => { const p = pos(n.lane, d); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.setLineDash([5, 4]); g.lineWidth = 4; g.strokeStyle = '#ffd23f'; g.stroke(); g.setLineDash([]); }
      for (const n of vis) {
        const l = L[n.lane], hold = P.holding[n.lane] === n;
        const head = hold ? R : dOf(n.t), fade = Math.max(0, Math.min(1, (head - R0) / 16));
        if (head > R + 30) continue;
        if (n.len) {
          const tail = Math.max(R0, Math.min(R, dOf(n.t + n.len))), h0 = Math.min(head, R);
          if (tail < h0) { const a = pos(n.lane, tail), b = pos(n.lane, h0); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineCap = 'round'; g.lineWidth = 18; g.strokeStyle = l.c; g.globalAlpha = (hold ? .85 : .5) * fade; g.stroke(); g.globalAlpha = 1; }
        }
        const p = pos(n.lane, Math.max(R0, head)), chord = byT[n.t] && byT[n.t].length > 1;
        const s = 8 + 6 * Math.min(1, (head - R0) / (R - R0));
        g.globalAlpha = fade * (head > R + 6 && !hold ? Math.max(0, 1 - (head - R - 6) / 24) : 1);
        g.beginPath(); g.arc(p.x, p.y, s * 1.5, 0, 7); g.fillStyle = (chord ? '#ffd23f' : l.c) + '44'; g.fill();
        arrow(g, p.x, p.y, l.rot, s, l.c, chord ? '#ffd23f' : '#fff', 2.2);
        g.globalAlpha = 1;
      }
      g.restore();
      pads.forEach((p, i) => p.classList.toggle('on', !!G.held[i] || now - (G.flash[i] || -1e9) < 90));
    },
    unmount() { pads = []; bk = null; }
  });
})();
