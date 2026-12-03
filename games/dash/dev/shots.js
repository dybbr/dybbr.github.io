// 여러 장면을 이어서 캡처: node shots.js <variant> <w> <h> <outPrefix> <touch 0|1> <scale> <t1,t2,...(ms)> [title]
const { chromium } = require('playwright');
(async () => {
  const [v, w, h, out, touch = '1', scale = '1', times = '4000,6000,8000', extra = ''] = process.argv.slice(2);
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await br.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale, hasTouch: touch === '1', isMobile: touch === '1', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await page.goto(`http://localhost:8791/games/dash/?dev&debug&v=${v}`);
  await page.waitForFunction(() => window.__dash, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  if (extra.includes('title')) await page.screenshot({ path: out + '_title.png' });
  await page.evaluate(() => window.__dash.start());
  await page.evaluate(() => {
    const d = window.__dash;
    window.__auto = setInterval(() => {
      const g = d.game; if (!g || g.state !== 'play') return;
      g.god = true;
      if (g.diveT > 0) return;
      let next = null;
      for (const e of g.ents) { if (e.gone || e.fly) continue; if ((e.type === 'obs' && e.x + e.hw > g.px - 26) || (e.type === 'liner' && e.x > g.px - 30)) { next = e; break; } }
      const b = g.baseEnt;
      if (b && !b.done && b.x - g.px < 200 && b.x - g.px > 60) { g.pressJump(); return; }
      if (!next) return;
      const dd = next.x - g.px;
      if (next.type === 'liner') { if (!next.live) return; const tt = dd / (g.speed - next.vx); if (g.onGround && !g.sliding) { if (g.canSlide) { if (tt < 0.28) g.pressSlide(true); } else if (tt < 0.36) g.pressJump(); } return; }
      if (g.onGround && dd < g.speed * 0.36 + next.hw && dd > 0) g.pressJump();
      else if (!g.onGround && next.h > 150 && g.jumps === 1 && g.vy < 250 && dd < next.hw + 160) g.pressJump();
    }, 8);
  });
  let t0 = Date.now(), i = 0;
  for (const t of times.split(',').map(Number)) {
    const waitMs = t - (Date.now() - t0); if (waitMs > 0) await page.waitForTimeout(waitMs);
    await page.screenshot({ path: `${out}_${++i}.png` });
  }
  if (extra.includes('result')) { await page.evaluate(() => { const g = window.__dash.game; g.score = 21480; g.runs = 3; g.bases = 13; g.perfects = 6; g.balls = 214; g.maxCombo = 87; g.state = 'over'; window.__dash.showResult(); }); await page.waitForTimeout(1500); await page.screenshot({ path: out + '_result.png' }); }
  if (errs.length) console.log('ERRORS:', errs.slice(0, 8).join('\n'));
  console.log('ok', out);
  await br.close();
})();
