// 관중 그림 만들기: node games/homerun/dev/make_crowd.js [주소]  → assets/crowd.webp (사이트를 먼저 로컬로 띄워 둘 것)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), url = (process.argv[2] || 'http://localhost:8123') + '/games/homerun/dev/crowd.html';
  const rows = await Promise.all([0, 1, 2, 3, 4].map(async r => { const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(url); return p.evaluate(r => { for (let i = 0; i < 16; i++) bake(i, r); return document.querySelectorAll('canvas')[0].toDataURL(); }, r); }));
  const p = await b.newPage(); const u = await p.evaluate(async rows => { let c, x; for (const u of rows) { const i = new Image(); i.src = u; await i.decode(); if (!c) { c = document.createElement('canvas'); c.width = i.width; c.height = i.height; x = c.getContext('2d'); } x.drawImage(i, 0, 0); } return c.toDataURL('image/webp', .9); }, rows);
  fs.writeFileSync(path.join(__dirname, '../assets/crowd.webp'), Buffer.from(u.split(',')[1], 'base64')); await b.close();
})();
