// 로컬에서 게임을 띄워 캡처. node shot.js <variant> <w> <h> <out.png> [mode] [touch]
// mode: title | play | result  ·  touch: 1 이면 손가락 화면 흉내
const { chromium } = require('playwright');
(async () => {
  const [v, w, h, out, mode = 'play', touch = '1', wait = '5200', scale = '1'] = process.argv.slice(2);
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await br.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale, hasTouch: touch === '1', isMobile: touch === '1', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await page.goto(`http://localhost:8791/games/dash/?dev&debug&v=${v}`);
  await page.waitForFunction(() => window.__dash, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  if (mode !== 'title') {
    await page.evaluate(() => window.__dash.start());
    // 자동으로 장애물을 넘게 해서 장면을 만든다
    await page.evaluate(() => {
      const d = window.__dash;
      window.__auto = setInterval(() => {
        const g = d.game; if (!g || g.state !== 'play') return;
        g.invT = Math.max(g.invT, 0.2);
        let next = null;
        for (const e of g.ents) { if (e.gone || e.x < g.px - 20) continue; if (e.type === 'obs' || e.type === 'liner') { next = e; break; } }
        const b = g.baseEnt;
        if (b && !b.done && b.x - g.px < 200 && b.x - g.px > 60) { g.pressJump(); return; }
        if (!next) return;
        const dd = next.x - g.px;
        if (next.type === 'liner') { if (dd < g.speed * 0.5 && g.onGround) { if (g.canSlide) g.pressSlide(true); else g.pressJump(); } return; }
        if (g.onGround && dd < g.speed * 0.36 + next.hw && dd > 0) g.pressJump();
        else if (!g.onGround && next.h > 150 && g.jumps === 1 && g.vy < 250 && dd < next.hw + 160) g.pressJump();
      }, 16);
    });
    await page.waitForTimeout(+wait);
    if (mode === 'result') { await page.evaluate(() => { const g = window.__dash.game; g.score = 21480; g.runs = 3; g.bases = 13; g.perfects = 6; g.balls = 214; g.maxCombo = 87; g.state = 'over'; window.__dash.showResult(); }); await page.waitForTimeout(1400); }
  }
  await page.screenshot({ path: out });
  if (errs.length) console.log('ERRORS:', errs.slice(0, 8).join('\n'));
  console.log('ok', out);
  await br.close();
})();
