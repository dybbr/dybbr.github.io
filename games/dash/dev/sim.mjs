// 코스가 통과 가능한지 자동 플레이로 확인: node sim.mjs
import { Game, K } from '/home/user/dybbr.github.io/games/dash/src/game.js';

function ai(g) {
  if (g.diveT > 0) return;
  let next = null;
  for (const e of g.ents) { if (e.gone || e.fly) continue; if ((e.type === 'obs' && e.x + e.hw > g.px - 26) || (e.type === 'liner' && e.x > g.px - 30)) { next = e; break; } }
  const b = g.baseEnt;
  if (b && !b.done && b.x - g.px < 200 && b.x - g.px > 60) { g.pressJump(); return; }
  if (!next) return;
  const d = next.x - g.px;
  if (next.type === 'liner') {
    // 같은 자리에 두 줄이면 슬라이딩, 아니면 점프도 가능
    const closing = g.speed - next.vx; if (!next.live) return;
    const tt = d / closing;
    if (g.onGround && !g.sliding) { if (g.canSlide) { if (tt < 0.28) g.pressSlide(true); } else if (tt < 0.36) g.pressJump(); }
    return;
  }
  const lead = g.speed * 0.36 + next.hw;
  if (g.onGround && d < lead && d > 0) g.pressJump();
  else if (!g.onGround && next.h > 150 && g.jumps === 1 && g.vy < 250 && d < next.hw + 160) g.pressJump();
}

for (const canSlide of [true, false]) {
  let hitsBy = {}, legs = 0, games = 40;
  for (let n = 0; n < games; n++) {
    const g = new Game({ canSlide });
    g.state = 'play';
    let t = 0;
    const seen = new Set();
    while (t < 240 && g.legIndex < 24) {
      ai(g); g.update(1 / 60); t += 1 / 60;
      for (const e of g.events) if (e.type === 'out') { g.outs = 0; g.state = 'play'; let near = null; for (const o of g.ents) { if ((o.type === 'obs' || o.type === 'liner') && Math.abs(o.x - g.px) < 200) { near = o; break; } } const k = (near ? (near.name || near.type) : '?') + '@' + Math.min(6, (g.legIndex / 4) | 0); hitsBy[k] = (hitsBy[k] || 0) + 1; }
      g.events.length = 0;
    }
    legs += g.legIndex;
  }
  console.log('canSlide', canSlide, 'legs', legs, 'hits', JSON.stringify(hitsBy));
}
