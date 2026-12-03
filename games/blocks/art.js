// [D9-01] 블록 그림 — 실사풍 아이콘(assets/items) + 코드로 그린 반짝 타일을 합쳐 크기별로 미리 만들어 둠
window.BlockArt = (() => {
  'use strict';
  const CFG = window.BLOCKS_CONFIG || {};
  // 블록 종류 (번호 = 단계). 색은 서로 뚜렷하게 다르게: 그림 + 색 두 가지로 구분
  const TILE = [null,
    { key: 'ball', ko: '야구공', c: '#ff4d5e' },
    { key: 'glove', ko: '글러브', c: '#1fbf68' },
    { key: 'bat', ko: '배트', c: '#8f63ff' },
    { key: 'helmet', ko: '헬멧', c: '#2ea8ff' },
    { key: 'plate', ko: '홈플레이트', c: '#ff8f2a' },
    { key: 'megaphone', ko: '응원 나팔', c: '#ffd23f' },
    { key: 'medal', ko: '메달', c: '#3a44c9', rim: '#cfd8ff' },
    { key: 'trophy', ko: '트로피', c: '#1b1f52', rim: '#ffd23f' },
    { key: 'goldball', ko: '황금공', c: '#fff3b0', rim: '#ffffff' },
  ];
  const imgs = {};
  const cache = new Map();
  const mix = (hex, to, k) => {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const a = p(hex), b = p(to);
    return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',') + ')';
  };
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function make(t, S) {
    const d = TILE[t], cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d');
    const m = S * 0.035, w = S - m * 2, r = S * 0.2;
    // 바탕 타일
    const gr = g.createLinearGradient(0, m, 0, m + w);
    gr.addColorStop(0, mix(d.c, '#ffffff', 0.34)); gr.addColorStop(0.45, d.c); gr.addColorStop(1, mix(d.c, '#000000', 0.42));
    rr(g, m, m, w, w, r); g.fillStyle = gr; g.fill();
    // 아래쪽 두께감
    g.save(); rr(g, m, m, w, w, r); g.clip();
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(m, m + w * 0.9, w, w * 0.1);
    // 위쪽 광택
    const gl = g.createLinearGradient(0, m, 0, m + w * 0.55);
    gl.addColorStop(0, 'rgba(255,255,255,.42)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl; g.beginPath(); g.ellipse(S / 2, m + w * 0.08, w * 0.62, w * 0.42, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    // 테두리
    rr(g, m + S * 0.012, m + S * 0.012, w - S * 0.024, w - S * 0.024, r * 0.92);
    g.lineWidth = Math.max(1, S * 0.03); g.strokeStyle = d.rim ? d.rim : 'rgba(255,255,255,.5)'; g.stroke();
    // 아이콘
    const im = imgs[d.key];
    if (im && im.complete && im.naturalWidth) {
      const k = S * 0.8, o = (S - k) / 2;
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = S * 0.07; g.shadowOffsetY = S * 0.035;
      g.drawImage(im, o, o - S * 0.01, k, k); g.restore();
    }
    return cv;
  }
  return {
    TILE,
    load() {
      return Promise.all(TILE.filter(Boolean).map(d => new Promise(res => {
        const im = new Image(); im.onload = im.onerror = () => res(); im.src = (CFG.icons || 'assets/items/') + d.key + '.webp'; imgs[d.key] = im;
      }))).then(() => cache.clear());
    },
    sprite(t, size) {
      const S = Math.max(8, Math.round(size)), k = t + ':' + S;
      let s = cache.get(k); if (!s) { s = make(t, S); cache.set(k, s); if (cache.size > 80) cache.delete(cache.keys().next().value); }
      return s;
    },
    icon(t) { return imgs[TILE[t].key]; },
    color(t) { return TILE[t].c; },
    name(t) { return TILE[t].ko; },
  };
})();
