// D15-01 캡처: node dev/shots.js <a|b|c> <w> <h> <outPrefix> <touch 0|1> <scale> <json 단계>
// 단계 예: '[["title"],["start",{"duo":true}],["auto",9],["wait",2500],["shot","run"]]'
const { chromium } = require('playwright');
(async () => {
  const [v, w, h, out, touch = '1', scale = '1', stepsJ = '[]'] = process.argv.slice(2);
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await br.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale, hasTouch: touch === '1', isMobile: touch === '1', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await page.goto(`http://localhost:${process.env.PORT || 8795}/games/steal/?dev&debug&v=${v}`);
  await page.waitForFunction(() => window.__steal, null, { timeout: 15000 });
  await page.waitForTimeout(900);
  for (const [op, arg, arg2] of JSON.parse(stepsJ)) {
    if (op === 'title') await page.screenshot({ path: `${out}_title.png` });
    else if (op === 'start') await page.evaluate(o => window.__steal.start(o), arg || null);
    else if (op === 'auto') await page.evaluate(([r, o]) => window.__steal.auto(r, o || {}), [arg, arg2]);
    else if (op === 'stop') await page.evaluate(() => window.__steal.stop());
    else if (op === 'wait') await page.waitForTimeout(arg);
    else if (op === 'until') await page.waitForFunction(new Function('return (' + arg + ')'), null, { timeout: arg2 || 30000, polling: 16 });
    else if (op === 'eval') await page.evaluate(new Function(arg));
    else if (op === 'shot') await page.screenshot({ path: `${out}_${arg}.png` });
    else if (op === 'log') console.log(arg, JSON.stringify(await page.evaluate(new Function('return (' + arg + ')'))));
  }
  if (errs.length) console.log('ERRORS:', errs.slice(0, 8).join('\n'));
  console.log('ok', out);
  await br.close();
})();
