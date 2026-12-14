// [D41-05] 리듬게임 3종 대표 그림: art.html 을 찍어서 games/<게임>/assets/key.png · thumb.png → webp 로 바꾸기 (python PIL)
// 쓰는 법: (저장소 맨 위) python3 -m http.server 8765 & node games/beatkit/dev/make_art.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const g of ['dstep', 'zone9', 'stepswing']) for (const [n, w, h] of [['key', 1280, 720], ['thumb', 960, 600]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(`http://localhost:8765/games/beatkit/dev/art.html?g=${g}&w=${w}&h=${h}`); await p.waitForTimeout(900);
    await p.screenshot({ path: `games/${g}/assets/${n}.png` }); await p.close();
  }
  await b.close();
})();
