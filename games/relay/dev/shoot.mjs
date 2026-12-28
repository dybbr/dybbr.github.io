// [D58-02] 2D 그림 찍기: node shoot.mjs <저장할 폴더> [몫 번호/나눌 수]  (먼저 저장소 폴더에서 python3 -m http.server 8765)
//   사람 5종의 앞모습(왼쪽 자리) · 뒷모습(내 자리) 동작 9가지, 부캉이는 글자가 뒤집히지 않게 오른쪽 자리도 따로, 너구리 5장
//   첫 몫에서는 구장(세로 bg · 넓은 화면 wide)과 첫 화면 그림(key)도 찍음. 몫 자리에 back 이라고 적으면 구장 · 첫 화면 그림만 → pack.py 로 묶음
import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2] || './raw', back = process.argv[3] === 'back', [me, of] = (back ? '0/1' : process.argv[3] || '0/1').split('/').map(Number); fs.mkdirSync(OUT, { recursive: true });
const F = [['ready'], ['reach'], ['hold'], ['throw', .35], ['throw', .55], ['throw', .85], ['cheer', 0, 0], ['cheer', 0, 1], ['sad']], jobs = [];
for (const k of ['bukang', 'dog', 'cat', 'rabbit', 'otter']) F.forEach(([act, p = 0, up], i) => {
  jobs.push([`f-${k}-${i}`, { kind: k, seat: 1, yaw: .35, act, p, up, z: 3 }], [`b-${k}-${i}`, { kind: k, seat: 0, act, p, up, z: 2.4 }]);
  if (k === 'bukang') jobs.push([`r-${k}-${i}`, { kind: k, seat: 4, yaw: -.35, act, p, up, z: 3 }]);
});
[['wave'], ['cheer', 0, 1], ['hit']].forEach(([act, p = 0, up], i) => jobs.push([`f-raccoon-${i}`, { kind: 'raccoon', seat: 1, yaw: .1, act, p, up, z: 3 }]));
[.8, 2.4].forEach((t, i) => jobs.push([`f-raccoon-${3 + i}`, { kind: 'raccoon', seat: 1, yaw: 1.15, act: 'run', t, z: 3 }]));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto('http://127.0.0.1:8765/games/relay/dev/shoot.html?3d=1&3dfreeze&3dq=2&3dlv=0'); await p.waitForFunction(() => window.SHOOT && SHOOT.ready && D3.on, null, { timeout: 100000 }); return p; };
const save = (n, url) => fs.writeFileSync(`${OUT}/${n}.png`, Buffer.from(url.split(',')[1], 'base64'));
const one = async (n, w, h, f, kinds) => { const p = await open(w, h); if (kinds) await p.evaluate(k => SHOOT.load(k), kinds); save(n, await p.evaluate(f)); await p.close(); };
if (me === 0) await Promise.all([one('field', 900, 2050, () => SHOOT.field(180, 320, 2.5)), one('wide', 2542, 1178, () => SHOOT.field(180, 320, 1.55)), one('key', 2560, 1440, () => SHOOT.key(), ['bukang', 'dog', 'cat', 'rabbit', 'otter'])]);
if (back) { await b.close(); process.exit(0); }
const p = await open(820, 900), mine = jobs.filter((_, i) => i % of === me); await p.evaluate(k => SHOOT.load(k), [...new Set(mine.map(j => j[1].kind))]);
const meta = {}; for (const [n, o] of mine) { const r = await p.evaluate(o => SHOOT.shot(o), o); save(n, r.url); delete r.url; meta[n] = r; }
fs.writeFileSync(`${OUT}/meta-${me}.json`, JSON.stringify(meta)); console.log(me, mine.length, '장'); await b.close();
