// 확인용 장면 (dev/view.html)
(function () {
  const D3 = window.D3, T = D3.T, QS = new URLSearchParams(location.search), w = QS.get('w') || 'chars'; D3.sway = 0;
  D3.moodName = QS.get('mood') || 'night'; const list = [];
  let st = null;
  D3.view({
    init() {
      const W = innerWidth, H = innerHeight;
      if (w === 'chars' || w === 'poses') {
        const names = w === 'chars' ? ['bukang', 'raccoon', 'kid', 'dog', 'cat', 'rabbit', 'otter', 'bukang'] : ['idle', 'run', 'cheer', 'wave', 'ready', 'think', 'sad', 'hit', 'jump', 'slide', 'catch', 'reach', 'pitch', 'pitch', 'swing', 'swing'];
        const cols = 4, rows = names.length / cols, S = Math.min(W / cols * .85, H / rows * .72);
        names.forEach((n, i) => { const c = D3.char(w === 'chars' ? n : 'bukang', n === 'kid' ? { back: ['7', '#ffffff', '#15171d'], chest: ['DAEYEON', '#fff', '#15171d'] } : {}); c.scale.setScalar(S); const x = (i % cols + .5) * W / cols, y = (Math.floor(i / cols) + .88) * H / rows; c.position.set(x, -y, 0); if (w === 'chars') c.rotation.y = i === 7 ? 2.6 : i % 2 ? -.35 : .3; else { c.play(n, { p: i % 2 ? .62 : .3 }); c.rotation.y = +QS.get('ry') || .5; if (n === 'swing') { const b = D3.bat(.85); b.rotation.x = 1.6; c.hold(b); } } c.snap(); D3.root.add(c); list.push(c); });
      }
      if (w === "world") { st = D3.stadium(); D3.root.add(st); D3.sceneLight([-22, 40, 20], [0, 0, -8], 22); D3.cam = new T.PerspectiveCamera(55, W / H, .1, 700); const P = (QS.get("p") || "0,4.5,12").split(",").map(Number), Lk = (QS.get("l") || "0,5,-30").split(",").map(Number); D3.cam.position.set(...P); D3.cam.lookAt(...Lk); ["raccoon", "bukang", "kid", "dog"].forEach((n, i) => { const c = D3.char(n); c.scale.setScalar(2); c.position.set([0, 2.2, -12, 13][i], i ? 0 : .34, [-13.4, -.3, -17, -15][i]); c.rotation.y = i === 1 ? Math.PI : 0; D3.root.add(c); list.push(c); }); return; }
      if (w === 'hero') { const n = QS.get('c') || 'bukang', c = D3.char(n, n === 'kid' ? { chest: ['대연초', '#ffffff', '#15171d'], back: ['7', '#ffffff', '#15171d'] } : {}, { lo: +(QS.get('lo') || 0) }); c.scale.setScalar(H * .74); c.position.set(W / 2, -H * .93, 0); c.rotation.y = +(QS.get('ry') || -.35); if (QS.has('rx')) { const p = new T.Group(); p.rotation.x = +QS.get('rx'); p.position.set(W / 2, -H * .52, 0); c.position.set(0, -H * .37, 0); if (QS.has('s')) c.scale.multiplyScalar(+QS.get('s')); p.add(c); D3.root.add(p); c.held = 1; } c.play(QS.get('a') || 'idle', { p: +(QS.get('p') || 0), f: QS.has('f') ? +QS.get('f') : undefined }); if (QS.get('e')) { c.lockFace = 1; c.face(QS.get('e'), QS.get('m') || 'smile'); } if (!c.held) D3.root.add(c); list.push(c); if (QS.has('lens')) { const f = +QS.get('lens') * Math.PI / 180, m = new T.PerspectiveCamera(+QS.get('lens'), W / H, 60, 20000); m.position.set(W / 2, -H / 2, H / 2 / Math.tan(f / 2)); D3.cam = m; } }
      if (w === "props") { const N = D3.ITEMS, c = 5, S = Math.min(W / c, H / Math.ceil(N.length / c)); N.forEach((n, i) => { const o = D3.item(n); o.scale.setScalar(S * .38); o.position.set((i % c + .5) * W / c, -((i / c | 0) + .5) * S, 0); o.rotation.set(.15, -.4, 0); D3.root.add(o); }); }
      if (w === "back") { D3.root.add(D3.backdrop({ blur: +(QS.get("blur") || 1.6) })); return; }
      const bg = D3.mesh(new T.PlaneGeometry(4000, 4000), D3.cloth('#5a6f9a'), W / 2, -H / 2, -140); D3.root.add(bg);
    }, frame(dt) { list.forEach(c => c.tick(dt)); }
  });
})();
