// 라이프 유리 캡슐 (Canvas 2D 그라디언트·그림자만, 이미지 없음)
// 금속 프레임 + 볼트 캡 + 유리관 + 빛나는 액체(출렁이는 수면·기포·발광) + 눈금·위험선 + 디지털 숫자
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * Math.min(1, Math.max(0, k));

// 라이프 → [색상, 채도, 밝기]: 높으면 청록·초록, 중간 호박색, 20 이하 진한 빨강
export function lifeColor(l) {
  if (l <= 20) return [356, 90, 42];
  if (l < 45) return [lerp(18, 38, (l - 20) / 25), 95, 50];
  if (l < 70) return [lerp(38, 130, (l - 45) / 25), 85, 50];
  return [lerp(130, 172, (l - 70) / 30), 85, 50];
}

function makeCracks(tw, top, h) {
  const cy = top + h * (0.3 + Math.random() * 0.4), lines = [];
  for (let i = 0; i < 6; i++) {
    let x = (Math.random() - 0.5) * tw, y = cy;
    const pts = [[x, y]], dir = i % 2 ? 1 : -1;
    for (let j = 0; j < 7; j++) {
      x = Math.max(-tw + 1, Math.min(tw - 1, x + (Math.random() - 0.5) * 8));
      y += dir * (8 + Math.random() * 22);
      pts.push([x, y]);
    }
    lines.push(pts);
  }
  return lines;
}

export function createCapsule() {
  const st = { dl: null, prev: 0, upAt: -1e9, upAmt: 0, downAt: -1e9, sweepAt: -1e9, lastCombo: 0, shards: [], cracks: null,
    bubbles: Array.from({ length: 9 }, () => ({ x: Math.random() * 2 - 1, y: Math.random(), v: 0.15 + Math.random() * 0.35, r: 0.8 + Math.random() * 1.4 })) };

  // o: { x, top, bot, life, combo, t(ms), beat(0~1 박자 위치), pulse(위기 맥박 0~1), crisis, deadAt }
  return function draw(g, o) {
    const { x, top, bot, life, combo, t, beat, pulse, crisis, deadAt } = o, rm = RM.matches;
    if (st.dl === null) st.dl = st.prev = life;
    const d = life - st.prev;
    if (d > 0.01) { st.upAt = t; st.upAmt = Math.min(1, 0.35 + d / 5); }
    if (d <= -4) { // 큰 감소(OUT): 흔들림 + 빨간 파편
      st.downAt = t;
      if (!rm) for (let i = 0; i < 6; i++) st.shards.push({ vx: (Math.random() - 0.5) * 2.6, vy: -1 - Math.random() * 2, at: t });
    }
    if (Math.floor(combo / 50) > Math.floor(st.lastCombo / 50)) st.sweepAt = t; // 콤보 50 보너스
    st.lastCombo = combo; st.prev = life;
    st.dl += (life - st.dl) * (rm ? 1 : deadAt ? 0.035 : 0.18);

    const fw = 13, tw = 7, h = bot - top, sk = t - st.downAt;
    const shake = !rm && sk < 300 ? Math.sin(sk / 16) * 3 * (1 - sk / 300) : 0;
    g.save();
    g.translate(x + shake, 0);

    // 금속 프레임 (측면 은색 그라디언트 + 어두운 테두리)
    const mg = g.createLinearGradient(-fw, 0, fw, 0);
    [[0, '#2c313b'], [0.22, '#9aa3b3'], [0.42, '#f4f7fb'], [0.6, '#b9c1cf'], [0.85, '#5d6574'], [1, '#22262e']].forEach(([k, c]) => mg.addColorStop(k, c));
    g.fillStyle = mg; g.strokeStyle = '#07080c'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(-fw, top - 10, fw * 2, h + 20, 6); g.fill(); g.stroke();
    // 위아래 볼트 캡
    for (const cy of [top - 16, bot + 10]) {
      const cg = g.createLinearGradient(0, cy, 0, cy + 12);
      cg.addColorStop(0, '#e9edf3'); cg.addColorStop(0.5, '#7b8494'); cg.addColorStop(1, '#2a2f38');
      g.fillStyle = cg; g.beginPath(); g.roundRect(-fw - 3, cy, fw * 2 + 6, 12, 3); g.fill(); g.stroke();
      for (const bx of [-fw + 3, fw - 3]) {
        const bg = g.createRadialGradient(bx - 1, cy + 5, 0, bx, cy + 6, 3.5);
        bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#4a515e');
        g.fillStyle = bg; g.beginPath(); g.arc(bx, cy + 6, 3, 0, TAU); g.fill();
        g.strokeStyle = '#1a1d24'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx - 2, cy + 6); g.lineTo(bx + 2, cy + 6); g.stroke();
        g.strokeStyle = '#07080c'; g.lineWidth = 2;
      }
    }
    // 10단위 눈금
    g.lineWidth = 1;
    for (let v = 0; v <= 100; v += 10) {
      const y = bot - h * v / 100;
      g.strokeStyle = 'rgba(10,12,20,.8)'; g.beginPath(); g.moveTo(-fw + 2, y + 0.5); g.lineTo(-tw - 1, y + 0.5); g.stroke();
    }

    // 유리관 안
    g.fillStyle = 'rgba(6,12,22,.9)'; g.fillRect(-tw, top, tw * 2, h);
    const lv = bot - h * st.dl / 100, [hu, sa, li0] = lifeColor(st.dl), li = crisis ? li0 + 18 * pulse : li0;
    g.save();
    g.beginPath(); g.rect(-tw, top, tw * 2, h); g.clip();
    if (st.dl > 0.2) {
      // 액체: 수면이 박자에 맞춰 출렁
      g.beginPath(); g.moveTo(-tw, bot + 2);
      for (let xx = -tw; xx <= tw; xx++) g.lineTo(xx, lv + (rm ? 0 : Math.sin(xx * 0.8 + beat * TAU) * 1.3 + Math.sin(xx * 0.35 - t / 280) * 0.7));
      g.lineTo(tw, bot + 2); g.closePath();
      const lg = g.createLinearGradient(0, lv, 0, bot);
      lg.addColorStop(0, `hsl(${hu},${sa}%,${li + 22}%)`); lg.addColorStop(0.25, `hsl(${hu},${sa}%,${li}%)`); lg.addColorStop(1, `hsl(${hu},${sa}%,${li - 18}%)`);
      g.fillStyle = lg; g.shadowColor = `hsl(${hu},100%,55%)`; g.shadowBlur = 16; g.fill(); g.shadowBlur = 0;
      // 안쪽 발광
      g.globalCompositeOperation = 'lighter';
      const ig = g.createLinearGradient(-tw, 0, tw, 0);
      ig.addColorStop(0, 'rgba(0,0,0,0)'); ig.addColorStop(0.5, `hsla(${hu},100%,70%,.35)`); ig.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = ig; g.fillRect(-tw, lv, tw * 2, bot - lv);
      // 기포
      if (!rm) for (const b of st.bubbles) {
        b.y -= b.v / h * 4;
        let by = bot - (bot - lv) * (1 - b.y);
        if (b.y <= 0 || by < lv + 3) { b.y = 1; b.x = Math.random() * 2 - 1; by = bot; }
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.8;
        g.beginPath(); g.arc(b.x * (tw - 2.5), by, b.r, 0, TAU); g.stroke();
      }
      // 회복: 수면이 번쩍
      const uk = (t - st.upAt) / 380;
      if (uk < 1) {
        const fl = g.createRadialGradient(0, lv, 0, 0, lv, 16);
        fl.addColorStop(0, `rgba(255,255,255,${0.9 * st.upAmt * (1 - uk)})`); fl.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = fl; g.fillRect(-tw, lv - 16, tw * 2, 32);
      }
      // 콤보 50 보너스: 아래에서 위로 빛이 훑음
      const sw = (t - st.sweepAt) / 650;
      if (sw < 1) {
        const sy = bot - (bot - top) * sw, sg = g.createLinearGradient(0, sy - 24, 0, sy + 24);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,230,.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sg; g.fillRect(-tw, sy - 24, tw * 2, 48);
      }
      g.globalCompositeOperation = 'source-over';
    }
    // 위험선 20
    const dy = bot - h * 0.2;
    g.fillStyle = '#ff2040'; g.shadowColor = '#ff0030'; g.shadowBlur = 6; g.fillRect(-tw, dy - 0.75, tw * 2, 1.5); g.shadowBlur = 0;
    g.restore();
    // 유리: 왼쪽 세로 하이라이트, 오른쪽 어두운 반사, 가장자리
    g.fillStyle = 'rgba(255,255,255,.42)'; g.fillRect(-tw + 1.5, top + 4, 1.6, h - 8);
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(-tw + 4.5, top + 4, 1, h - 8);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(tw - 2.5, top, 2.5, h);
    g.strokeStyle = 'rgba(190,210,240,.45)'; g.lineWidth = 1; g.strokeRect(-tw - 0.5, top - 0.5, tw * 2 + 1, h + 1);
    // 빨간 파편
    st.shards = st.shards.filter(s => t - s.at < 520);
    for (const s of st.shards) {
      const k = (t - s.at) / 520, sx = s.vx * k * 34, sy = lv + s.vy * k * 34 + 50 * k * k;
      g.fillStyle = `rgba(255,${60 + 120 * (1 - k)},80,${1 - k})`;
      g.save(); g.translate(sx, sy); g.rotate(k * 6 + s.vx); g.fillRect(-1.5, -1.5, 3, 3); g.restore();
    }
    // 탈락: 유리에 금이 퍼짐
    if (deadAt) {
      st.cracks ||= makeCracks(tw, top, h);
      const k = rm ? 1 : Math.min(1, (t - deadAt) / 450);
      g.strokeStyle = 'rgba(235,245,255,.9)'; g.lineWidth = 1; g.shadowColor = '#fff'; g.shadowBlur = 4;
      for (const pts of st.cracks) {
        const n = Math.max(1, Math.round((pts.length - 1) * k));
        g.beginPath(); g.moveTo(...pts[0]);
        for (let i = 1; i <= n; i++) g.lineTo(...pts[i]);
        g.stroke();
      }
      g.shadowBlur = 0;
    }
    g.restore();

    // 캡슐 아래 디지털 숫자
    g.textAlign = 'center'; g.font = '700 17px Consolas,"Courier New",monospace';
    const ny = bot + 44, num = String(Math.ceil(life));
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillText('8'.repeat(num.length), x, ny);
    g.fillStyle = `hsl(${hu},100%,${Math.max(55, li + 15)}%)`; g.shadowColor = g.fillStyle; g.shadowBlur = 8;
    g.fillText(num, x, ny); g.shadowBlur = 0;
  };
}
