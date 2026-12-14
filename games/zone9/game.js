// [D41-03] 스윙 존 9 (games/zone9/game.js)
//   배트 스윙형 리듬게임. 스트라이크 존 3×3 칸 중 한 곳으로 박자 맞춰 공이 날아와요.
//   칸 둘레의 고리가 조여들어 공에 딱 맞는 순간 그 칸을 톡 = 스윙! (진짜 타자처럼 「어디로 오나」 보고 치기)
//   흰 공 = 한 번 톡 · 금색 공 = 두 칸이 같이 (동시에) · 파란 공 = 꼬리가 끝날 때까지 꾹 (밀어치기)
//   악보: 응원 리듬왕의 4키 악보를 칸 자리로 바꿔 씀 — 레인 0 → 왼쪽 줄, 1 · 2 → 가운데 줄, 3 → 오른쪽 줄,
//   높이(위 · 가운데 · 아래)는 2박마다 정해진 순서로 바뀜 (같은 2박 안의 같은 레인은 같은 칸이라 읽기 쉬움)
//   조작: 폰은 칸을 톡 · PC는 숫자 패드 7 8 9 / 4 5 6 / 1 2 3 또는 Q W E / A S D / Z X C
(function () {
  'use strict';
  const GX = 24, GY = 134, CW = 104;
  const ROWSEQ = [1, 0, 2, 1, 2, 0, 1, 1];
  const cellXY = c => ({ x: GX + (c % 3) * CW + CW / 2, y: GY + Math.floor(c / 3) * CW + CW / 2 });
  let bk = null, swT = 0;

  function build(notes, info) {
    const beat = 60000 / (info.bpm || 120), out = [];
    for (const n of notes) {
      const col = n.lane === 0 ? 0 : n.lane === 3 ? 2 : 1;
      const seg = Math.floor(n.t / (beat * 2));
      const row = (ROWSEQ[seg % ROWSEQ.length] + (n.lane === 2 ? 1 : 0)) % 3;
      out.push(n.len ? { t: n.t, lane: row * 3 + col, len: n.len } : { t: n.t, lane: row * 3 + col });
    }
    const tidy = BK.tidy(out, 110), cnt = {};
    tidy.forEach(n => { cnt[n.t] = (cnt[n.t] || 0) + 1; });
    tidy.forEach(n => { if (cnt[n.t] > 1) n.gold = 1; });
    return { notes: tidy, keys: 9 };
  }

  BK.boot({
    id: 'zone9', en: 'ZONE NINE', ko: '스윙 존 9', cls: 'z9',
    desc: '스트라이크 존 9칸 중 <b>공이 오는 칸</b>을 박자 맞춰 톡!<br>고리가 공에 딱 조여질 때가 타이밍',
    key: 'assets/key.webp', bg: '../brick/assets/bg-night.jpg',
    how: ['응원곡 박자에 맞춰 스트라이크 존 <b>9칸</b> 중 한 곳으로 공이 와요.', '칸 둘레의 <b>고리가 조여들어 공에 딱 맞을 때</b> 그 칸을 톡! = 스윙', '<b>금색 공</b>은 두 칸에 같이 와요 · 두 손가락으로 동시에!', '<b>파란 공</b>은 꼬리가 끝날 때까지 꾹 누르고 있기', 'PC는 숫자 패드 <b>7 8 9 / 4 5 6 / 1 2 3</b> 또는 <b>Q W E / A S D / Z X C</b>'],
    keys: { Numpad7: 0, Numpad8: 1, Numpad9: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad1: 6, Numpad2: 7, Numpad3: 8, KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5, KeyZ: 6, KeyX: 7, KeyC: 8 },
    hitHz: l => 300 + (2 - Math.floor(l / 3)) * 90 + (l % 3) * 30,
    build,
    mount(G, el) {
      el.innerHTML = '<div class="z9-grid">' + Array.from({ length: 9 }, (_, i) => `<div class="z9-cell" data-l="${i}"></div>`).join('') + '</div><div class="z9-bk"></div>' +
        '<div class="z9-tip">고리가 공에 <b>딱 조여질 때</b><br>그 칸을 톡!</div>' +
        '<div class="z9-leg"><span style="--c:#fff"><i></i>톡</span><span style="--c:#ffd23f"><i></i>두 칸 같이</span><span style="--c:#38e8ff"><i></i>꾹 누르기</span></div>';
      el.querySelectorAll('.z9-cell').forEach(d => BK.bindPad(d, +d.dataset.l));
      bk = el.querySelector('.z9-bk'); swT = 0;
    },
    judgeAt: l => { const p = cellXY(l); return { x: p.x, y: p.y - 34 }; },
    onJudge(e) { if (e.judgment !== 'out' && bk) { bk.classList.add('sw'); swT = performance.now(); } },
    draw(g, now, G) {
      const A = 1000 / G.speed, P = G.P;
      if (bk && swT && performance.now() - swT > 200) { bk.classList.remove('sw'); swT = 0; }
      // 존 (칸 · 테두리)
      g.save();
      for (let i = 0; i < 9; i++) {
        const x = GX + (i % 3) * CW, y = GY + Math.floor(i / 3) * CW, on = !!G.held[i] || now - (G.flash[i] || -1e9) < 110;
        g.fillStyle = on ? 'rgba(255,210,63,.22)' : 'rgba(255,255,255,.045)'; g.fillRect(x, y, CW, CW);
        g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, CW - 2, CW - 2);
      }
      const beat = 60000 / G.bpm, bp = ((now % beat) + beat) % beat / beat, pulse = now > 0 ? Math.max(0, 1 - bp * 3) : 0;
      g.lineWidth = 4; g.strokeStyle = '#fff'; g.shadowColor = '#38e8ff'; g.shadowBlur = 10 + pulse * 14;
      g.beginPath(); g.roundRect(GX, GY, CW * 3, CW * 3, 6); g.stroke(); g.shadowBlur = 0;
      // 맞힌 칸: 배트가 지나간 자국
      G.hits = G.hits.filter(h => now - h.at < 260);
      for (const h of G.hits) {
        const p = cellXY(h.lane), k = (now - h.at) / 260;
        g.save(); g.translate(p.x, p.y); g.rotate(-.25); g.globalAlpha = 1 - k;
        const gr = g.createLinearGradient(-60, 0, 60, 0); gr.addColorStop(0, 'rgba(255,210,63,0)'); gr.addColorStop(1, h.j === 'homerun' ? 'rgba(255,230,120,.95)' : 'rgba(150,230,255,.9)');
        g.fillStyle = gr; g.beginPath(); g.roundRect(-60 + k * 30, -7, 120, 14, 7); g.fill();
        g.restore();
      }
      // 공
      for (const n of P.notes) {
        if (n.t - now > A) break;
        const hold = P.holding[n.lane] === n;
        if (n.result && !hold) continue;
        if (n.t + (n.len || 0) < now - 200 && !hold) continue;
        const c = cellXY(n.lane), p = hold ? 1 : 1 - (n.t - now) / A;
        const col = n.len ? '#38e8ff' : n.gold ? '#ffd23f' : '#ffffff';
        const br = 8 + 24 * Math.min(1, p), late = Math.max(0, p - 1);
        g.globalAlpha = Math.min(1, p * 4) * (late ? Math.max(0, 1 - late * 5) : 1);
        // 조여드는 고리
        if (!hold) { const rr = br + 40 * Math.max(0, 1 - p); g.beginPath(); g.arc(c.x, c.y, rr, 0, 7); g.lineWidth = 3; g.strokeStyle = col; g.stroke(); }
        // 꾹: 남은 시간 고리
        if (n.len) { const left = Math.max(0, Math.min(1, (n.t + n.len - now) / n.len)); g.beginPath(); g.arc(c.x, c.y, br + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (hold ? left : 1)); g.lineWidth = 6; g.strokeStyle = 'rgba(56,232,255,.8)'; g.stroke(); }
        const gr = g.createRadialGradient(c.x - br * .3, c.y - br * .35, 1, c.x, c.y, br);
        gr.addColorStop(0, '#fff'); gr.addColorStop(.7, n.len ? '#9cefff' : n.gold ? '#ffe27a' : '#e4e8f0'); gr.addColorStop(1, n.len ? '#1aa6d0' : n.gold ? '#e08a00' : '#aeb6c6');
        g.shadowColor = col; g.shadowBlur = 12; g.beginPath(); g.arc(c.x, c.y, br, 0, 7); g.fillStyle = gr; g.fill(); g.shadowBlur = 0;
        if (br > 16) { g.strokeStyle = '#d0283c'; g.lineWidth = 1.6; g.beginPath(); g.arc(c.x - br * .95, c.y, br * .75, -.75, .75); g.stroke(); g.beginPath(); g.arc(c.x + br * .95, c.y, br * .75, Math.PI - .75, Math.PI + .75); g.stroke(); }
        g.globalAlpha = 1;
      }
      g.restore();
    },
    unmount() { bk = null; }
  });
})();
