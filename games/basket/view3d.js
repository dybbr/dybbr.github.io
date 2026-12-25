// [D53-02] 공 바구니 정리 3D 화면 (games/basket/view3d.js) — 규칙 · 누르는 자리는 game.js 그대로
//   바구니 = 철망 바구니(금속 테 + 유리통), 공 = 실밥 야구공. 옮길 때 앞으로 튀어나와 굴러 들어감
(function () {
  const D3 = window.D3, T = D3.T, C = ['red', 'blue', 'yellow', 'green', 'white', 'orange', 'purple'];
  const nameOf = el => { const m = /balls\/(\w+)\.webp/.exec(el.style.backgroundImage); return m ? m[1] : 'white'; };
  function tub(w, h) {                 // 폭 w · 높이 h, 위 가운데가 원점이 아니라 상자 가운데가 원점
    const g = new T.Group(), r = w / 2, ex = .62, top = h / 2, prof = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; prof.push(new T.Vector2(Math.sin(a) * r, -top + 18 - Math.cos(a) * 18)); } prof.push(new T.Vector2(r, top));
    const glass = new T.Mesh(D3.geo(`bkG${w}_${h}`, () => new T.LatheGeometry(prof, 36)), D3.mat('bkGl', { color: '#9fc4ff', transparent: true, opacity: .16, roughness: .08, metalness: .1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 2.2 })); glass.scale.z = ex; glass.renderOrder = 5; g.add(glass);
    const wire = D3.metal('#c6d2e6'), parts = D3.geo(`bkW${w}_${h}`, () => { const L = [], tor = (R, t, y) => L.push([new T.TorusGeometry(R, t, 8, 44), D3.mtx(0, y, 0, 1, 1, 1, Math.PI / 2), '#fff']); for (let y = -top + 20; y < top - 8; y += 24) tor(r + .4, .75, y); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; L.push([new T.CylinderGeometry(.75, .75, h - 20, 6), D3.mtx(Math.cos(a) * r, 9, Math.sin(a) * r), '#fff']); } return D3.merge(L); });
    const wm = new T.Mesh(parts, wire); wm.scale.z = ex; wm.castShadow = true; g.add(wm);
    const lip = new T.Mesh(D3.geo('bkL' + w, () => new T.TorusGeometry(r + 2.5, 4, 14, 52)), D3.mat('bkLip', { color: '#eef3fb', metalness: .75, roughness: .22, envMapIntensity: 1.4 }).clone()); lip.rotation.x = Math.PI / 2; lip.scale.y = ex; lip.position.y = top; lip.castShadow = true; g.add(lip); g.lip = lip;
    const hl = D3.halo(w * .95, '#ffd23f', 0); hl.scale.y *= 1.9; hl.position.z = -20; g.add(hl); g.hl = hl; const ck = D3.star(9, '#3fe07a'); ck.position.set(0, top + 24, 6); ck.visible = false; g.add(ck); g.ck = ck; return g;
  }
  D3.pz({
    css: `& .bs .bk .tub, & .bs .bk .b, & .bs .fly2 { opacity:0; } & .bs .bk.done::after { display:none; }`,
    back: { mid: .22 },
    build() {
      const roll = {};
      D3.mirror('.bk', {
        key: el => 't' + el.style.width + el.querySelector('.tub').style.height, reuse: 4000,
        make: (k, el) => tub(parseFloat(el.style.width), parseFloat(el.querySelector('.tub').style.height)),
        place: (o, r, el, dt, first) => {
          const h = parseFloat(el.querySelector('.tub').style.height), sel = el.classList.contains('sel'), dn = el.classList.contains('done'), hint = el.classList.contains('hint');
          D3.follow(o, r.cx, r.y + r.h - h / 2, sel ? 14 : 0, dt, first, 18); o.rotation.x = .1; const c = hint ? '#ffffff' : dn ? '#3fe07a' : sel ? '#ffd23f' : null, a = c ? (hint ? .5 + .4 * Math.sin(D3.t * 14) : .5) : 0;
          o.hl.material.opacity = D3.damp(o.hl.material.opacity, a, 10, dt); if (c) o.hl.material.color.set(c); o.lip.material.color.set(c || '#eef3fb'); o.lip.material.emissive.set(c || '#000'); o.lip.material.emissiveIntensity = c ? .5 : 0;
          if (dn && !o.ck.visible) { o.ck.visible = true; o.ck.scale.setScalar(.1); D3.tween(.5, k => o.ck.scale.setScalar(9 * D3.ease.back(k))); } if (!dn) o.ck.visible = false; if (dn) o.ck.rotation.y += dt * 2.4; if (hint) D3.wake(.2);
        }
      });
      D3.mirror('.bk .b, .fly2', {
        key: nameOf, reuse: 170, make: k => { const b = D3.ball(k, 20); b.vx = 0; return b; },
        place: (o, r, el, dt, first) => {
          const fly = el.classList.contains('fly2'), up = el.classList.contains('up'), x0 = o.position.x, y0 = o.position.y; o.scale.setScalar(r.w * .475);
          D3.follow(o, r.cx, r.cy, fly ? 46 : up ? 30 : 0, dt, first, fly ? 40 : 22); if (!first) { const dx = o.position.x - x0, dy = o.position.y - y0; o.rotation.z -= dx / 18; o.rotation.x -= dy / 26; if (Math.abs(dx) + Math.abs(dy) > .2) D3.wake(.3); }
          if (up) o.position.y += Math.sin(D3.t * 6 + r.cx) * .35;
        }
      });
    },
    title(P) {
      [[8, ['white', 'red', 'yellow', 'blue']], [74, ['green', 'green', 'green']], [140, ['purple', 'orange']]].forEach(([x, L], i) => { const g = new T.Group(), t = tub(58, 150); g.add(t); L.forEach((c, k) => { const b = D3.ball(c, 19); b.position.set(0, -75 + 22 + k * 38, 0); b.rotation.set(i + k, k, i); g.add(b); }); g.position.set(x, -20, i === 1 ? 26 : 0); P.add(g); });
      const f = D3.ball('green', 20); f.position.set(74, 100, 40); f.tickT = (dt, t) => { f.position.y = 100 + Math.sin(t * 2.4) * 9; f.rotation.y += dt; }; P.add(f);
    }
  });
})();
