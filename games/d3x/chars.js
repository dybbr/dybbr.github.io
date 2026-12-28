// [D56-01] 3D 캐릭터 (games/d3x/chars.js) — 부캉이 · 너구리 · 강아지 · 고양이 · 토끼 · 수달 · 어린이 선수
//   모양은 dev/sculpt 에서 조각하듯 빚어 뽑은 파일(assets/char/*.bin.gz: 자리 · 법선 · 그늘 · 뼈 무게 · 색 나눔). 여기서는 색을 입히고 움직임
//   쓰는 법은 예전 games/d3 와 같음: const b = D3.char('bukang'); b.scale.setScalar(90); b.play('run'); 매 장 b.tick(dt)
//   키 1 = 발바닥 ~ 모자 꼭대기, 앞은 +z, 발이 원점. 팔꿈치 · 무릎 · 손목까지 굽음
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, PI = Math.PI;
  // ---------- 모양 합치기 (자리 · 법선 · 색) ----------
  const TMP = new T.Vector3(), NM = new T.Matrix3();
  function merge(list) {
    let n = 0, ni = 0; for (const [g] of list) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, oi = 0;
    for (const [g, m, col] of list) {
      const p = g.attributes.position, q = g.attributes.normal, cc = col == null ? g.attributes.color : null, c = new T.Color(col || '#fff'); NM.getNormalMatrix(m); const flip = m.determinant() < 0;
      for (let i = 0; i < p.count; i++) { TMP.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, (o + i) * 3); TMP.fromBufferAttribute(q, i).applyMatrix3(NM).normalize().toArray(N, (o + i) * 3); if (cc) c.fromBufferAttribute(cc, i); C[(o + i) * 3] = c.r; C[(o + i) * 3 + 1] = c.g; C[(o + i) * 3 + 2] = c.b; }
      const cnt = g.index ? g.index.count : p.count; for (let i = 0; i < cnt; i += 3) { const a = g.index ? g.index.getX(i) : i, b = g.index ? g.index.getX(i + 1) : i + 1, d = g.index ? g.index.getX(i + 2) : i + 2; I[oi++] = o + a; I[oi++] = o + (flip ? d : b); I[oi++] = o + (flip ? b : d); }
      o += p.count;
    }
    const r = new T.BufferGeometry(); r.setAttribute('position', new T.BufferAttribute(P, 3)); r.setAttribute('normal', new T.BufferAttribute(N, 3)); r.setAttribute('color', new T.BufferAttribute(C, 3)); r.setIndex(new T.BufferAttribute(I, 1)); r.computeBoundingSphere(); return r;
  }
  D3.merge = merge;
  // 안 움직이는 부품들을 재질별로 한 덩어리로 (그리기 횟수 줄이기). 그림(map)이 붙은 것 · 비치는 것 · keep 은 그대로 둠
  D3.fuse = (ob, keep = []) => {
    ob.updateMatrixWorld(true); const inv = new T.Matrix4().copy(ob.matrixWorld).invert(), by = new Map(), k = new Set(); for (const o of keep) if (o) o.traverse(q => k.add(q));
    ob.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || q.isInstancedMesh || k.has(q) || q.material.map || q.material.transparent || q.material.vertexColors || !q.visible) return; const id = q.material.uuid + q.castShadow; if (!by.has(id)) by.set(id, []); by.get(id).push(q); });
    for (const [, l] of by) if (l.length > 1) { const g = merge(l.map(q => [q.geometry, new T.Matrix4().multiplyMatrices(inv, q.matrixWorld), '#fff'])), m = new T.Mesh(g, l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = l[0].receiveShadow; for (const q of l) q.removeFromParent(); ob.add(m); }
    return ob;
  };
  const mtx = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  D3.mtx = mtx;
  const G = D3.geo;
  // 굵기가 변하는 관 (꼬리 · 귀)
  function sweep(pts, rad, seg = 14, n = 18, flat = 1) {
    const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), F = cv.computeFrenetFrames(n), P = [], N = [], I = [], v = new T.Vector3(), nn = new T.Vector3();
    const R = k => { const x = k * (rad.length - 1), i = Math.min(rad.length - 2, Math.floor(x)); return rad[i] + (rad[i + 1] - rad[i]) * (x - i); };
    for (let i = 0; i <= n; i++) { const c = cv.getPointAt(i / n), r = R(i / n); for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2; nn.copy(F.normals[i]).multiplyScalar(Math.cos(a) * flat).addScaledVector(F.binormals[i], Math.sin(a)).normalize(); v.copy(c).addScaledVector(F.normals[i], Math.cos(a) * r * flat).addScaledVector(F.binormals[i], Math.sin(a) * r); P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
  }
  D3.sweep = sweep;


  // ---------- 모양 파일 읽기 ----------
  const PACK = {}, WAIT = [];
  const pk = D3.pack = name => PACK[name] || (PACK[name] = (async () => {
    const r = await fetch(D3.DIR + 'assets/char/' + name + '.bin.gz?v=' + D3.AV); if (!r.ok) throw new Error('char ' + name + ' ' + r.status);
    let b = await r.arrayBuffer(); const u = new Uint8Array(b); if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), O = { meta: H }; let base = 4 + n;
    for (const p of H.parts) {
      let o = base + p.o; const V = p.v, q = new Int16Array(b, o, V * 4), P = new Float32Array(V * 3); for (let i = 0; i < V; i++) { P[i * 3] = q[i * 4] / 16384; P[i * 3 + 1] = q[i * 4 + 1] / 16384; P[i * 3 + 2] = q[i * 4 + 2] / 16384; } o += V * 8;
      const e = { P, N: new Int8Array(b, o, V * 4), id: p.p, v: V }; o += V * 4; e.si = new Uint8Array(b, o, V * 4); o += V * 4; e.sw = new Uint8Array(b, o, V * 4); o += V * 4;
      if (p.uv) e.uv = new Uint16Array(b, o, V * 2); else e.pt = new Int8Array(b, o, V * 4); o += V * 4; e.I = V < 65535 ? new Uint16Array(b, o, p.i) : new Uint32Array(b, o, p.i); O[p.n] = e;
    }
    O.ok = 1; PACK[name].v = O; return O;
  })());
  D3.packs = names => Promise.all(names.map(pk));
  const got = n => PACK[n] && PACK[n].v;

  // ---------- 얼굴 그림 (한쪽 512, 볼록한 눈알에 붙음) ----------
  const ell = (g, x, y, a, b, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  const TQ = () => D3.Q > 1 ? 1 : .5;
  const mip = t => { t.anisotropy = D3.Q > 1 ? 2 : 1; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  // 눈: k = open · happy · sad · angry · wink · x · sleep · half
  //   부캉이: 흰자가 바깥쪽에 초승달처럼 남고, 검푸른 눈동자가 안쪽 아래로 모인 원래 그림의 눈. 단위 = 키의 1/1000
  function bkEyes(K, k) {
    const q = D3.Q > 1 ? 1.5 : D3.Q ? 1 : .5; return D3.geo(`eye_bk_${k}_${K.skin}_${q}`, () => mip(D3.ctex(1024 * q, 640 * q, g => {
      const X = 512 / 184 * q, Y = 640 / 224 * q, dark = '#0a1430', navy = '#10295a', RX = 67, RY = 73, EY = 142; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const s of [-1, 1]) {
        g.save(); g.setTransform(X * s, 0, 0, Y, (s < 0 ? 256 : 768) * q, EY * Y); g.beginPath(); g.rect(-92, -EY, 184, 224); g.clip();      // 여기서 +x = 바깥쪽
        const shut = k === 'happy' || k === 'sleep' || (k === 'wink' && s > 0), arc = (w, f) => { g.lineWidth = w; g.strokeStyle = dark; g.beginPath(); f(); g.stroke(); };
        if (k === 'x') arc(19, () => { g.moveTo(42, -40); g.lineTo(-40, 2); g.lineTo(42, 42); });
        else if (k === 'sleep') arc(15, () => g.ellipse(0, -8, 56, 34, 0, .22, PI - .22));
        else if (shut) arc(16, () => g.ellipse(0, 26, 55, 52, 0, PI + .16, -.16));
        else {
          let r = g.createLinearGradient(0, -RY, 0, RY); r.addColorStop(0, '#c3d3ea'); r.addColorStop(.3, '#f3f7ff'); r.addColorStop(1, '#ffffff'); ell(g, 0, 0, RX, RY, r); g.save(); g.beginPath(); g.ellipse(0, 0, RX, RY, 0, 0, 7); g.clip();
          const ix = -12, iy = 3, ax = 54, ay = 67; r = g.createLinearGradient(0, iy - ay, 0, iy + ay); r.addColorStop(0, '#060d1f'); r.addColorStop(.42, '#0c1b3a'); r.addColorStop(.72, '#173462'); r.addColorStop(1, '#2a5a98'); ell(g, ix, iy, ax, ay, r);      // 눈동자: 위는 거의 까맣고 아래로 갈수록 남색
          r = g.createRadialGradient(ix, iy - 4, 8, ix, iy - 4, 44); r.addColorStop(0, '#040a18'); r.addColorStop(.6, 'rgba(5,11,26,.92)'); r.addColorStop(1, 'rgba(8,18,42,0)'); ell(g, ix, iy - 4, 44, 50, r);
          r = g.createLinearGradient(0, iy + 18, 0, iy + ay); r.addColorStop(0, 'rgba(120,190,255,0)'); r.addColorStop(1, 'rgba(120,190,255,.3)'); g.strokeStyle = r; g.lineWidth = 8; g.beginPath(); g.ellipse(ix, iy, ax - 11, ay - 11, 0, .35, PI - .35); g.stroke();
          ell(g, ix - 14, iy - 32, 16.5, 18.5, '#ffffff', -.3); ell(g, ix - 20, iy - 6, 6, 6.6, '#ffffff'); ell(g, ix + 22, iy + 30, 8, 8.8, 'rgba(255,255,255,.95)');
          if (k === 'angry' || k === 'sad' || k === 'half') { const a = k === 'angry' ? 22 : k === 'sad' ? -20 : 0, y = k === 'half' ? -14 : -40; g.fillStyle = D3.mix(K.skin, '#0a2a66', .16); g.beginPath(); g.moveTo(-95, -160); g.lineTo(95, -160); g.lineTo(95, y - a); g.lineTo(-95, y + a); g.fill(); g.strokeStyle = dark; g.lineWidth = 9; g.beginPath(); g.moveTo(-95, y + a); g.lineTo(95, y - a); g.stroke(); }
          g.restore(); arc(4.2, () => g.ellipse(0, 0, RX, RY, 0, 0, 7)); if (k === 'open' || k === 'wink') arc(8.5, () => g.ellipse(0, 1.5, RX, RY, 0, PI * 1.05, PI * 1.95));
        }
        // 눈썹: 짧고 도톰하게 휘어진 붓 자국
        g.strokeStyle = navy; g.fillStyle = navy; const d = k === 'angry' ? 17 : k === 'sad' ? -13 : 3, by = k === 'angry' ? -99 : -114; g.lineWidth = 10.5; g.beginPath(); g.moveTo(-29, by + d); g.quadraticCurveTo(-2, by - 17, 28, by - d + 3); g.stroke(); g.restore();
      }
    })));
  }
  function eyesTex(K, k) {
    if (K.kind === 'bukang') return bkEyes(K, k); const q = TQ(); return D3.geo(`eye_${K.kind}_${k}_${K.iris || ''}_${K.skin}`, () => mip(D3.ctex(1024 * q, 512 * q, g => {
      g.scale(q, q); g.lineCap = 'round'; g.lineJoin = 'round'; const dark = '#081026', iris = K.iris || '#2a78e4', lid = K.brow || '#123c80', EY = 297, RX = K.eyeR || 178, RY = (K.eyeR || 178) * 1.06;
      for (const s of [-1, 1]) {
        g.save(); g.translate(s < 0 ? 256 : 768, EY); g.beginPath(); g.rect(-256, -EY, 512, 512); g.clip();
        const shut = k === 'happy' || k === 'sleep' || (k === 'wink' && s > 0);
        if (k === 'x') { g.strokeStyle = dark; g.lineWidth = 46; g.beginPath(); g.moveTo(-100, -100); g.lineTo(100, 100); g.moveTo(100, -100); g.lineTo(-100, 100); g.stroke(); }
        else if (shut) { g.strokeStyle = dark; g.lineWidth = 42; g.beginPath(); if (k === 'sleep') g.ellipse(0, -30, 140, 92, 0, .25, PI - .25); else g.ellipse(0, 66, 138, 128, 0, PI + .22, -.22); g.stroke(); if (k === 'happy') { g.lineWidth = 16; g.beginPath(); g.moveTo(s * 132, 26); g.lineTo(s * 172, 4); g.stroke(); } }
        else {
          // 흰자 (위쪽은 눈꺼풀 그늘)
          let r = g.createLinearGradient(0, -RY, 0, RY); r.addColorStop(0, '#b9cbe6'); r.addColorStop(.32, '#eef4ff'); r.addColorStop(1, '#ffffff'); ell(g, 0, 0, RX, RY, r); g.save(); g.beginPath(); g.ellipse(0, 0, RX, RY, 0, 0, 7); g.clip();
          const ix = -s * 16, iy = 10, ax = RX * .8, ay = RY * .84; ell(g, ix, iy, ax + 7, ay + 7, dark);
          r = g.createRadialGradient(ix, iy + ay * .62, 8, ix, iy + 6, ay * 1.02); r.addColorStop(0, D3.mix(iris, '#ffffff', .42)); r.addColorStop(.36, iris); r.addColorStop(.74, D3.mix(iris, dark, .78)); r.addColorStop(1, dark); ell(g, ix, iy, ax, ay, r);
          g.globalAlpha = .2; g.strokeStyle = D3.mix(iris, '#ffffff', .6); g.lineWidth = 3; for (let i = 0; i < 46; i++) { const a = i / 46 * PI * 2 + .05; g.beginPath(); g.moveTo(ix + Math.cos(a) * ax * .5, iy + Math.sin(a) * ay * .5); g.lineTo(ix + Math.cos(a) * ax * (.78 + (i * 7 % 5) * .03), iy + Math.sin(a) * ay * (.78 + (i * 7 % 5) * .03)); g.stroke(); } g.globalAlpha = 1;
          r = g.createRadialGradient(ix, iy - 14, 10, ix, iy - 14, ax * .62); r.addColorStop(0, '#02050f'); r.addColorStop(.82, 'rgba(2,5,15,.96)'); r.addColorStop(1, 'rgba(2,5,15,0)'); ell(g, ix, iy - 14, ax * .62, ay * .62, r);
          ell(g, ix - 54, iy - 72, 48, 56, '#ffffff', -.35); ell(g, ix + 52, iy + 74, 21, 24, 'rgba(255,255,255,.92)'); ell(g, ix + 22, iy + 108, 9, 10, 'rgba(255,255,255,.7)');
          if (k === 'angry' || k === 'sad' || k === 'half') { const a = k === 'angry' ? s : k === 'sad' ? -s : 0, d = k === 'half' ? 40 : 0; g.fillStyle = D3.mix(K.skin, '#000000', .06); g.beginPath(); g.moveTo(-230, -300); g.lineTo(230, -300); g.lineTo(230, -76 + d - a * 74); g.lineTo(-230, -76 + d + a * 74); g.fill(); g.strokeStyle = dark; g.lineWidth = 26; g.beginPath(); g.moveTo(-230, -76 + d + a * 74); g.lineTo(230, -76 + d - a * 74); g.stroke(); }
          g.restore(); g.strokeStyle = dark; if (k === 'open' || k === 'wink') { g.lineWidth = 25; g.beginPath(); g.ellipse(0, 2, RX + 3, RY + 2, 0, PI * 1.07, PI * 1.93); g.stroke(); } g.lineWidth = 8; g.beginPath(); g.ellipse(0, 0, RX, RY, 0, 0, 7); g.stroke();
          if (K.lash) { g.lineWidth = 15; for (const a of [-.32, -.62]) { g.beginPath(); g.moveTo(s * Math.cos(a) * RX, Math.sin(a) * RY); g.lineTo(s * Math.cos(a) * (RX + 46), Math.sin(a) * (RY + 34) - 8); g.stroke(); } }
        }
        // 눈썹
        g.strokeStyle = lid; g.lineWidth = K.browW || 23; const by = -RY - 47, d = k === 'angry' ? s * 34 : k === 'sad' ? -s * 34 : s * -4; g.beginPath(); g.moveTo(-66, by + d + 12); g.quadraticCurveTo(0, by - 26, 66, by - d + 12); g.stroke(); g.restore();
      }
    })));
  }
  // 입: 웃는 입(smile)은 진짜로 파여 있음. 다른 입은 그 위를 살로 덮고 그림
  function mouthTex(K, k) {
    const q = TQ(); return D3.geo(`mou_${K.kind}_${k}_${K.muzzle || K.skin}`, () => mip(D3.ctex(768 * q, 512 * q, g => {
      g.scale(q, q); const line = '#2c0d18', skin = K.muzzle || K.skin; g.lineCap = 'round'; g.lineJoin = 'round'; g.save(); g.translate(384, 262); g.scale(1, .72); const r = g.createRadialGradient(0, 0, 292, 0, 0, 350); const c = new T.Color(skin).getStyle(); r.addColorStop(0, c); r.addColorStop(1, c.replace('rgb(', 'rgba(').replace(')', ',0)')); g.fillStyle = r; g.fillRect(-384, -384, 768, 768); g.restore();
      if (k === 'o') { const h = g.createRadialGradient(384, 300, 10, 384, 290, 110); h.addColorStop(0, '#3a0610'); h.addColorStop(1, '#8a1a2c'); ell(g, 384, 280, 86, 106, h); ell(g, 384, 346, 54, 34, '#ff7f95'); g.strokeStyle = line; g.lineWidth = 13; g.beginPath(); g.ellipse(384, 280, 86, 106, 0, 0, 7); g.stroke(); }
      else if (k === 'sad') { g.strokeStyle = line; g.lineWidth = 25; g.beginPath(); g.ellipse(384, 370, 120, 90, 0, PI + .45, -.45); g.stroke(); }
      else if (k === 'flat') { g.strokeStyle = line; g.lineWidth = 25; g.beginPath(); g.moveTo(312, 272); g.quadraticCurveTo(384, 296, 456, 262); g.stroke(); }
      else if (k === 'grin') { const pth = () => { g.beginPath(); g.moveTo(176, 188); g.quadraticCurveTo(384, 232, 592, 188); g.quadraticCurveTo(560, 372, 384, 380); g.quadraticCurveTo(208, 372, 176, 188); g.closePath(); }; const h = g.createLinearGradient(0, 200, 0, 380); h.addColorStop(0, '#cfd8e6'); h.addColorStop(.25, '#ffffff'); h.addColorStop(1, '#e6ecf6'); pth(); g.fillStyle = h; g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(60,30,50,.5)'; g.lineWidth = 7; for (let x = 232; x < 560; x += 50) { g.beginPath(); g.moveTo(x, 190); g.lineTo(x + (x - 384) * -.06, 384); g.stroke(); } g.beginPath(); g.moveTo(170, 288); g.quadraticCurveTo(384, 316, 598, 288); g.stroke(); g.restore(); pth(); g.strokeStyle = line; g.lineWidth = 17; g.stroke(); }
    })));
  }
  D3.mix = (a, b, k) => { const x = new T.Color(a).convertLinearToSRGB(), y = new T.Color(b).convertLinearToSRGB(); return `rgb(${[x.r + (y.r - x.r) * k, x.g + (y.g - x.g) * k, x.b + (y.b - x.b) * k].map(v => Math.round(v * 255)).join(',')})`; };
  // 얼굴에 지는 그늘은 옅게(표정이 잘 보이게) · 잔디와 흙에서 되비친 색은 옅게(하얀 볼 · 검은 헬멧이 누렇게 보이지 않게). sh = 그늘 세기 식
  const LFB = sh => T.ShaderChunk.lights_fragment_begin.replace('directionalLightShadow.shadowIntensity', 'directionalLightShadow.shadowIntensity*' + sh);
  const TONE = 'const vec3 cLw=vec3(.3,.55,.15);vec3 cDb=max(diffuseColor.rgb,vec3(.02)),cIr=reflectedLight.indirectDiffuse/cDb;reflectedLight.indirectDiffuse=mix(cIr,vec3(dot(cIr,cLw)),.55)*cDb;reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,vec3(dot(reflectedLight.indirectSpecular,cLw)),.5);';
  const onFace = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', LFB('.5')).replace('#include <aomap_fragment>', TONE); }; m.customProgramCacheKey = () => 'dface' + (D3.Q > 0); return m; };
  const decal = (k, map, o = {}) => D3.geo('dcm_' + k, () => { const m = D3.Q > 0 ? new T.MeshPhysicalMaterial({ map, transparent: true, depthWrite: false, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, ...o }) : new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .4, polygonOffset: true, polygonOffsetFactor: -2 }); return m; });
  const eyeMat = (K, e) => faced(`e_${K.kind}_${e}_${K.iris || ''}_${K.skin}`, eyesTex(K, e), K.kind === 'bukang' ? { roughness: .5, clearcoat: .5, clearcoatRoughness: .08, envMapIntensity: .32 } : { roughness: .3, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.1 });
  const faced = (k, map, o) => { const m = decal(k, map, o); if (!m.fc) { m.fc = 1; onFace(m); } return m; };
  const mouMat = (K, m) => faced(`m_${K.kind}_${m}_${K.muzzle || K.skin}`, mouthTex(K, m), { roughness: .45, clearcoat: .3, clearcoatRoughness: .3 });
  // 글자(가슴 · 등) · 모자 마크: 살짝 도톰한 자수 · 전사 느낌
  // 「부산대연」은 원래 유니폼의 네모난 글꼴이라 획을 직접 그림. 획 = [시작 x, y, …] (글자 하나 = 92 × 118)
  const GLY = { 부: [[18, 0, 18, 59], [74, 0, 74, 59], [18, 25, 74, 25], [18, 50, 74, 50], [-3, 77, 95, 77], [46, 77, 46, 120]], 산: [[39, 0, 36, 14, 6, 54], [33, 20, 58, 54], [77, -2, 77, 73], [77, 34, 97, 34], [20, 70, 20, 109, 90, 109]], 대: [[50, 16, 13, 16, 13, 93, 50, 93], [62, 0, 62, 118], [86, -2, 86, 120], [62, 54, 86, 54]], 연: [['o', 29, 35, 21, 25], [79, -2, 79, 76], [54, 22, 79, 22], [54, 48, 79, 48], [19, 78, 19, 110, 91, 110]] };
  const uniTex = (t, c, st, H) => D3.geo(`uni_${t}_${c}_${st}`, () => mip(D3.ctex(1024, H, g => {
    const k = 960 / (t.length * 103 - 11 + 24), pen = (w, col) => { g.strokeStyle = col; g.lineWidth = w; [...t].forEach((ch, i) => { for (const p of GLY[ch]) { g.beginPath(); if (p[0] === 'o') g.ellipse(i * 103 + p[1], p[2], p[3], p[4], 0, 0, 7); else for (let j = 0; j < p.length; j += 2) g[j ? 'lineTo' : 'moveTo'](i * 103 + p[j], p[j + 1]); g.stroke(); } }); };
    g.translate(512, H / 2); g.scale(k, k * (H / 1024) * (424 / 156)); g.translate(-(t.length * 103 - 11) / 2, -59); g.lineCap = 'butt'; g.lineJoin = 'miter'; for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; g.save(); g.translate(Math.cos(a) * 6.4, Math.sin(a) * 6.4); pen(19.5, st); g.restore(); } pen(19.5, c);
  })));
  const textTex = (t, c, st, sz, H = 512) => D3.geo(`ct_${t}_${c}_${st}_${sz}_${H}`, () => mip(D3.ctex(1024, H, g => { if (H !== 512) { g.translate(512, H / 2); g.scale(1.36 * H / 512, H / 512); g.translate(-512, -256); } let px = (sz || 120) * 2; const F = /[가-힣]/.test(t) ? D3.F.title : D3.F.num; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; do { g.font = `${px}px ${F}`; px -= 8; } while (g.measureText(t).width > 900 && px > 60); g.lineWidth = 46; g.strokeStyle = st; g.strokeText(t, 512, 262); g.fillStyle = c; g.fillText(t, 512, 262); })));
  const logoTex = (t, c, st) => D3.geo(`lg_${t}_${c}_${st}`, () => mip(D3.ctex(512, 512, g => {
    g.scale(2, 2);
    if (t === 'D') { const d = () => { g.beginPath(); g.moveTo(52, 34); g.lineTo(146, 34); g.lineTo(204, 86); g.lineTo(204, 170); g.lineTo(146, 222); g.lineTo(52, 222); g.lineTo(52, 180); g.lineTo(74, 180); g.lineTo(74, 76); g.lineTo(52, 76); g.closePath(); g.moveTo(120, 80); g.lineTo(120, 176); g.lineTo(136, 176); g.lineTo(158, 156); g.lineTo(158, 100); g.lineTo(136, 80); g.closePath(); }; g.lineJoin = 'miter'; d(); g.strokeStyle = st; g.lineWidth = 26; g.stroke(); g.fillStyle = c; g.fill('evenodd'); }
    else { g.font = `170px ${D3.F.num}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 22; g.lineJoin = 'round'; g.strokeStyle = st; g.strokeText(t, 128, 136); g.fillStyle = c; g.fillText(t, 128, 136); }
  })));

  // ---------- 종류 ----------
  const KIND = D3.KIND = {
    bukang: { kind: 'bukang', skin: '#35a6f5', limb: '#35a6f5', belly: '#ffffff', muzzle: '#ffffff', hat: 'helmet', hatC: '#15171d', logo: ['D', '#e8202e', '#ffffff'], jersey: '#e0202c', sleeve: '#e0202c', trim: '#e0202c', chest: ['부산대연', '#15171d', '#ffffff'], pants: '#35a6f5', shoe: '#35a6f5', sole: '#eaf6ff', fin: '#35a6f5', tail: 'shark', legs: 'stub', rig: 'bukang', shade: ['#2c9af0', '#43b2fd'], faces: { pitch: ['angry', 'smile'], swing: ['angry', 'smile'], dive: ['angry', 'smile'] } },
    raccoon: { kind: 'raccoon', skin: '#9a96a2', limb: '#5d5966', muzzle: '#ffffff', mask: '#3b3843', nose: '#1b1b22', iris: '#5b7fae', brow: '#ffffff', hat: 'cap', hatC: '#1d2c5e', brimC: '#ff7a1a', ears: 'round', earC: '#8c8894', earIn: '#f0a8b4', jersey: '#1d2c5e', sleeve: '#ff7a1a', trim: '#ff7a1a', pants: '#f4f1ec', shoe: '#1d2c5e', sole: '#ffffff', tail: 'ring', tailC: ['#9a96a2', '#3b3843'], teeth: 'flat' },
    dog: { kind: 'dog', skin: '#f0a85a', limb: '#f0a85a', muzzle: '#fff6e6', nose: '#2a1c18', iris: '#6b3b1c', brow: '#a8642a', hat: 'helmet', hatC: '#f4f6fb', stripe: '#2b5fd0', ears: 'point', earC: '#e8964a', earIn: '#ffdcc0', jersey: '#2b5fd0', sleeve: '#2b5fd0', trim: '#ffd23f', pants: '#f0a85a', shoe: '#fff6e6', sole: '#fff6e6', tail: 'curl', tailC: ['#f0a85a', '#fff6e6'], legs: 'stub', teeth: 'flat' },
    cat: { kind: 'cat', skin: '#ff9f3c', limb: '#ff9f3c', muzzle: '#fff2dc', nose: '#e8607a', iris: '#3fa050', brow: '#b05f14', hat: 'helmet', hatC: '#ffc21f', ears: 'point', earC: '#ff9f3c', earIn: '#ffc4c4', jersey: '#1f8a4c', sleeve: '#1f8a4c', trim: '#ffd23f', pants: '#ff9f3c', shoe: '#fff2dc', sole: '#fff2dc', tail: 'thin', tailC: ['#ff9f3c', '#c66a14'], legs: 'stub' },
    rabbit: { kind: 'rabbit', skin: '#fbf4f8', limb: '#fbf4f8', muzzle: '#ffffff', nose: '#ff7d9a', iris: '#8a3fd0', brow: '#c9a8c8', hat: 'helmet', hatC: '#8a46d8', ears: 'long', earC: '#fbf4f8', earIn: '#ffb8cc', jersey: '#8a46d8', sleeve: '#8a46d8', trim: '#ffd23f', pants: '#fbf4f8', shoe: '#ffffff', sole: '#ffe4ee', tail: 'puff', tailC: ['#ffffff'], legs: 'stub', teeth: 'flat' },
    otter: { kind: 'otter', skin: '#8a5a3a', limb: '#8a5a3a', muzzle: '#f2dcc0', nose: '#2a1810', iris: '#4a2a18', brow: '#4a2c1a', hat: 'cap', hatC: '#159a8c', brimC: '#ffffff', ears: 'round', earC: '#7a4c30', earIn: '#d8a888', jersey: '#159a8c', sleeve: '#ffffff', trim: '#ffffff', pants: '#f4f1ec', shoe: '#20302e', sole: '#ffffff', tail: 'thin', tailC: ['#8a5a3a', '#8a5a3a'], teeth: 'flat' },
    kid: { kind: 'kid', skin: '#ffd0a8', limb: '#ffd0a8', muzzle: null, iris: '#5a3418', brow: '#4a2a16', hair: '#3a2114', hat: 'cap', hatC: '#15171d', brimC: '#e0202c', logo: ['D', '#e8202e', '#ffffff'], ears: 'human', earC: '#ffc498', jersey: '#e0202c', sleeve: '#15171d', trim: '#ffffff', pants: '#f7f5f0', belt: '#15171d', shoe: '#23262f', sole: '#ffffff', teeth: 'flat', head: .92 }
  };
  const Y = { head: .655, neck: .47, sh: .425, hip: .17 };
  const brim = D3.brim = () => G('c_brim', () => { const s = new T.Shape(); s.moveTo(-1, 0); s.bezierCurveTo(-1, .95, -.55, 1.25, 0, 1.25); s.bezierCurveTo(.55, 1.25, 1, .95, 1, 0); s.bezierCurveTo(.6, .28, -.6, .28, -1, 0); const g = new T.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelThickness: .012, bevelSize: .02, bevelSegments: 3, curveSegments: 18 }); g.rotateX(PI / 2); g.translate(0, .012, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) - x * x * .055 + .02); } g.computeVertexNormals(); return g; });

  // ---------- 색 입히기 ----------
  //   한 명 = 한 덩어리(점마다 색 네 벌 + 거친 정도 · 유광 · 천 결). 색 경계는 거리값으로 화소마다 또렷하게
  const U8 = (() => { const m = {}; return c => m[c] || (m[c] = (() => { const x = new T.Color(c).convertLinearToSRGB(); return [x.r, x.g, x.b].map(v => Math.round(D3.clamp(v, 0, 1) * 255)); })()); })();
  //                     거침   유광  천결
  const PAR = { bk: [.4, .62, 0], skin: [.46, .42, 0], fur: [.62, .1, .22], face: [.52, .16, 0], cloth: [.84, 0, 1], cap: [.8, 0, .8], gloss: [.2, 1, 0], shoe: [.38, .5, 0], hair: [.5, .24, 0], tooth: [.18, 1, 0], wet: [.3, .7, 0], btn: [.3, .7, 0], belt: [.42, .4, 0] };
  const VAR = { skin: ['#ffd0a8', '#f7c197', '#e9ad7e', '#ffdabb'], hair: ['#2a1810', '#3f2415', '#17100e', '#5a3520'], iris: ['#5a3418', '#3a2216', '#6b431f'] }; let nth = 0;
  const base = K => K.kind === 'bukang' ? 'skin' : K.kind === 'kid' ? 'face' : 'fur';
  function recipe(K) {
    const L = [], sk = base(K), add = (n, c, p, src) => L.push([src || K.kind, n, c, PAR[p]]);
    if (K.kind === 'bukang') {                            // 부캉이는 몸에 맞춘 옷 · 헬멧이 따로 있음
      add('head', [K.skin, K.muzzle, K.skin, '#8e1420'], 'bk'); add('body', [K.limb || K.skin, K.belly || '#ffffff'], 'bk'); add('tongue', ['#f9808a'], 'wet'); add('teeth', ['#ffffff'], 'tooth');
      add('jersey', [K.jersey, K.sleeve, K.trim || K.jersey], 'cloth'); add('button', [K.button || K.jersey], 'btn');
      if (K.hat === 'cap') add('cap', [K.hatC, K.hatC, K.brimC || K.hatC], 'cap', 'common'); else if (K.hat) add('helmet', [K.hatC, K.stripe || K.hatC], 'gloss'); return L;
    }
    add('skin', [K.skin, K.muzzle || K.skin, K.kind === 'raccoon' ? K.mask : K.kind === 'cat' ? K.tailC[1] : K.earIn || K.skin, '#7a1024'], sk); if (K.earIn && K.kind !== 'rabbit' && K.kind !== 'dog') add('earin', [K.earIn, K.earIn, K.earIn, K.earIn], 'fur');
    add('tongue', ['#f2728c'], 'wet'); add('teeth', ['#ffffff'], 'tooth'); if (K.nose) add('nose', [K.nose], 'wet'); if (K.tailC) add('tail', [K.tailC[0], K.tailC[1] || K.tailC[0]], 'fur');
    add(K.legs === 'stub' ? 'jersey' : 'jerseyT', [K.jersey, K.sleeve, K.trim || K.jersey], 'cloth', 'common'); add('button', ['#ffffff'], 'btn', 'common');
    if (K.hat === 'helmet') add('helmet', [K.hatC, K.stripe || K.hatC], 'gloss', 'common'); else if (K.hat === 'cap') add('cap', [K.hatC, K.hatC, K.brimC || K.hatC], 'cap', 'common');
    if (K.hair) add('hair' + (K.hairS || 0), [K.hair], 'hair', 'common');
    if (K.legs !== 'stub') { add('pants', [K.pants, K.pipe || K.jersey], 'cloth', 'common'); add('belt', [K.belt || '#1b1d24', '#c9ced8'], 'belt', 'common'); add('sock', [K.sock || K.brimC || K.jersey], 'cloth', 'common'); add('shoe', [K.shoe, K.sole, '#ffffff'], 'shoe', 'common'); }
    return L;
  }
  const GM = {};
  function build(K, lo) {
    const key = JSON.stringify([K.kind, K.skin, K.muzzle, K.mask, K.earIn, K.nose, K.tailC, K.jersey, K.sleeve, K.trim, K.hat, K.hatC, K.stripe, K.brimC, K.hair, K.hairS, K.legs, K.pants, K.pipe, K.belt, K.sock, K.shoe, K.sole, K.limb, K.belly, K.button]) + lo; if (GM[key]) return GM[key];
    const L = recipe(K).map(([s, n, c, p]) => [got(s + (lo ? '_lo' : ''))[n], c, p, n]).filter(q => q[0]); let V = 0, N = 0; for (const [e] of L) { V += e.v; N += e.I.length; }
    const P = new Float32Array(V * 3), Nn = new Int8Array(V * 4), si = new Uint8Array(V * 4), sw = new Uint8Array(V * 4), pt = new Int8Array(V * 4), C = [0, 1, 2, 3].map(() => new Uint8Array(V * 4)), I = V > 65535 ? new Uint32Array(N) : new Uint16Array(N); let o = 0, q = 0; const limb = U8(K.limb || K.skin), sh = K.shade && K.skin === KIND.bukang.skin ? K.shade.map(U8) : null;
    for (const [e, c, p, n] of L) {
      P.set(e.P, o * 3); Nn.set(e.N, o * 4); si.set(e.si, o * 4); sw.set(e.sw, o * 4); pt.set(e.pt, o * 4); const col = [0, 1, 2, 3].map(i => U8(c[i] || c[0]).slice());
      for (let i = 0; i < e.v; i++) {
        const j = (o + i) * 4, arm = n === 'skin' && [2, 3, 4, 5, 12, 13].includes(e.si[i * 4]);
        if (sh && (n === 'head' || n === 'body')) { const z = e.P[i * 3 + 2], y = e.P[i * 3 + 1], t = D3.clamp(.55 + z * 1.5 + (y - .5) * .15, 0, 1); for (let k = 0; k < 3; k++) col[0][k] = Math.round(sh[0][k] + (sh[1][k] - sh[0][k]) * t); }      // 등 쪽은 조금 짙게
        for (let k = 0; k < 4; k++) { const x = k === 0 && arm ? limb : col[k]; C[k][j] = x[0]; C[k][j + 1] = x[1]; C[k][j + 2] = x[2]; }
        C[0][j + 3] = p[0] * 255; C[1][j + 3] = p[1] * 255; C[2][j + 3] = p[2] * 255; C[3][j + 3] = (e.N[i * 4 + 3] / 127 * .5 + .5) * 255; if (n === 'skin') pt[j + 3] = (pt[j + 3] + 127) * .73 - 127; else if (n !== 'head') pt[j + 3] = -127;
      }
      for (let i = 0; i < e.I.length; i++) I[q + i] = e.I[i] + o; o += e.v; q += e.I.length;
    }
    const g = new T.BufferGeometry(), A = (n, a, s, z) => g.setAttribute(n, new T.BufferAttribute(a, s, z)); A('position', P, 3); A('normal', Nn, 4, true); A('skinIndex', si, 4); A('skinWeight', sw, 4, true); A('aPt', pt, 4, true); C.forEach((c, i) => A('aC' + i, c, 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, .55, 0), .98); g.boundingBox = new T.Box3(new T.Vector3(-.5, 0, -.5), new T.Vector3(.5, 1.2, .5)); return GM[key] = g;
  }
  // 천 결(니트) 높이 그림
  const weave = () => G('c_weave', () => mip(D3.ctex(128, 128, g => { const d = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const px = x % 16, py = y % 16, a = Math.hypot(px - 4, py - 4), b = Math.hypot(px - 12, py - 12), c = Math.min(a, b, Math.hypot(px - 20, py - 4), Math.hypot(px - 4, py - 20), Math.hypot(px + 4, py - 12), Math.hypot(px - 12, py + 4)), h = D3.clamp((c - 1.5) / 1.9, 0, 1); const v = 60 + 165 * h * h * (3 - 2 * h) + 18 * Math.sin(x * PI / 4) * Math.sin(y * PI / 4); const i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }, { data: 1, repeat: 1 })));
  const VX = 'attribute vec4 aPt;attribute vec4 aC0;attribute vec4 aC1;attribute vec4 aC2;attribute vec4 aC3;varying vec4 vPt;varying vec3 vK0;varying vec3 vK1;varying vec3 vK2;varying vec3 vK3;varying vec4 vPa;varying vec3 vBd;varying vec3 vBn;\nvec3 s2l(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}\n';
  const VM = 'vPt=aPt;vK0=s2l(aC0.rgb);vK1=s2l(aC1.rgb);vK2=s2l(aC2.rgb);vK3=s2l(aC3.rgb);vPa=vec4(aC0.a,aC1.a,aC2.a,aC3.a);vBd=position;vBn=normal;\n';
  const FX_ = 'varying vec4 vPt;varying vec3 vK0;varying vec3 vK1;varying vec3 vK2;varying vec3 vK3;varying vec4 vPa;varying vec3 vBd;varying vec3 vBn;uniform sampler2D uWv;uniform vec3 uTint;\nfloat pst(float d){float w=max(fwidth(d)*.75,.012);return 1.-smoothstep(-w,w,d);}\n';
  // 아주 얇게 보이는 모서리 화소는 varying 이 삼각형 밖까지 늘어나 음수 · 큰 값이 될 수 있음 → 쓰기 전에 0~1 로 (pA · kc)
  D3.charMat = metal => D3.geo('c_uber' + (D3.Q > 0) + (metal || ''), () => {
    const m = D3.Q > 0 ? new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .1, roughness: .5, metalness: metal || 0 }) : new T.MeshStandardMaterial({ roughness: .5, metalness: metal || 0 });
    m.onBeforeCompile = s => {
      s.uniforms.uWv = { value: weave() }; s.uniforms.uTint = { value: new T.Color(1, 1, 1) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VX).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VM);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FX_)
        .replace('#include <color_fragment>', 'vec4 pA=clamp(vPa,0.,1.);vec3 kc=mix(vK0,vK1,pst(vPt.x));float mth=pst(vPt.z);kc=mix(kc,vec3(1.,.30,.40),clamp(vPt.w*.5+.5,0.,1.)*.85);kc=mix(kc,vK2,pst(vPt.y));kc=mix(kc,vK3,mth);diffuseColor.rgb=clamp(kc,0.,1.)*uTint;float cAO=pA.w;float cSi=1.-.5*smoothstep(.40,.46,vBd.y);')
        .replace('#include <lights_fragment_begin>', LFB('cSi'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(pA.x,.5,mth);')
        .replace('#include <normal_fragment_maps>', `if(pA.z>.05){vec3 wn=abs(vBn);vec2 wu=(wn.y>max(wn.x,wn.z)*1.25?vBd.xz:wn.z>wn.x?vBd.xy:vBd.zy)*15.;vec2 dx=dFdx(wu),dy=dFdy(wu);float wfd=1.-smoothstep(.3,.75,max(length(dx),length(dy))*11.);if(wfd>.01){float h0=texture2D(uWv,wu).r;vec2 dH=vec2(texture2D(uWv,wu+dx).r-h0,texture2D(uWv,wu+dy).r-h0)*pA.z*.0085*wfd;vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition);vec3 R1=cross(sY,normal),R2=cross(normal,sX);float dt=dot(sX,R1)*faceDirection;vec3 gd=sign(dt)*(dH.x*R1+dH.y*R2);vec3 nX=abs(dt)*normal-gd*(length(sX)/max(length(dFdx(vBd)),1e-7));float nL=dot(nX,nX);if(nL>1e-24&&nL<1e24)normal=nX/sqrt(nL);}}`)   // 길이 0 을 그대로 normalize 하면 NaN → 번짐(블룸)을 타고 까만 네모로 보임
        .replace('#include <lights_physical_fragment>', T.ShaderChunk.lights_physical_fragment.replace('material.clearcoat = clearcoat;', 'material.clearcoat = mix(pA.y,.35,mth);').replace('material.clearcoatRoughness = clearcoatRoughness;', 'material.clearcoatRoughness = mix(.32,.1,smoothstep(.65,.95,material.clearcoat));'))
        .replace('#include <aomap_fragment>', `${TONE}float cA=mix(cAO,1.,.0);vec3 cAc=pow(vec3(cA),1.-.45*diffuseColor.rgb);reflectedLight.indirectDiffuse*=cAc;reflectedLight.directDiffuse*=mix(vec3(1.),cAc,.35);float cSo=clamp(cA*1.25-.12,0.,1.);reflectedLight.indirectSpecular*=cSo;
          #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect=mix(clearcoatSpecularIndirect,vec3(dot(clearcoatSpecularIndirect,cLw)),.6)*cSo;
          #endif
          float cNv=saturate(dot(geometryNormal,geometryViewDir));float cFz=pow(1.-cNv,3.);reflectedLight.indirectDiffuse*=1.+cFz*(pA.z*1.1+.35);`);
      
    };
    m.customProgramCacheKey = () => 'uber' + (D3.Q > 0); return m;
  });

  // 안 움직이는 물건 한 덩어리 (props.js): list = [[파일, 조각, [색 네 벌까지], 재질 이름 또는 [거침, 유광, 천결], 옮기기 행렬], …]
  D3.partGeo = (key, list) => D3.geo('pg_' + key + (D3.Q > 0), () => {
    const lo = D3.Q > 0 ? '' : '_lo', L = list.map(([f, n, c, p, m]) => [got(f + lo)[n], c, Array.isArray(p) ? p : PAR[p], m]); let V = 0, N = 0; for (const [e] of L) { V += e.v; N += e.I.length; }
    const P = new Float32Array(V * 3), Q = new Float32Array(V * 3), pt = new Int8Array(V * 4), C = [0, 1, 2, 3].map(() => new Uint8Array(V * 4)), I = V > 65535 ? new Uint32Array(N) : new Uint16Array(N); let o = 0, q = 0;
    for (const [e, c, p, m] of L) {
      const nm = m && new T.Matrix3().getNormalMatrix(m), col = [0, 1, 2, 3].map(i => U8(c[i] || c[0]));
      for (let i = 0; i < e.v; i++) { TMP.fromArray(e.P, i * 3); if (m) TMP.applyMatrix4(m); TMP.toArray(P, (o + i) * 3); TMP.set(e.N[i * 4], e.N[i * 4 + 1], e.N[i * 4 + 2]); if (m) TMP.applyMatrix3(nm); TMP.normalize().toArray(Q, (o + i) * 3); const j = (o + i) * 4; for (let k = 0; k < 4; k++) C[k].set(col[k], j); pt[j] = e.pt[i * 4]; pt[j + 1] = e.pt[i * 4 + 1]; pt[j + 2] = c[3] ? e.pt[i * 4 + 2] : 127; pt[j + 3] = -127; C[0][j + 3] = p[0] * 255; C[1][j + 3] = p[1] * 255; C[2][j + 3] = p[2] * 255; C[3][j + 3] = (e.N[i * 4 + 3] / 127 * .5 + .5) * 255; }
      for (let i = 0; i < e.I.length; i++) I[q + i] = e.I[i] + o; o += e.v; q += e.I.length;
    }
    const g = new T.BufferGeometry(), A = (n, a, s, z) => g.setAttribute(n, new T.BufferAttribute(a, s, z)); A('position', P, 3); A('normal', Q, 3); A('aPt', pt, 4, true); C.forEach((c, i) => A('aC' + i, c, 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
  });
  D3.hasPack = n => !!got(n + (D3.Q > 0 ? '' : '_lo'));

  // ---------- 자세 ----------
  //   값: 몸 [숙임x, 비틀기y, 기울기z], 머리 [x, y, z], 팔 [x, z벌림], 다리 [x, z벌림], up 높이, roll 온몸 눕기
  const S = Math.sin, C = Math.cos;
  // 자세가 바뀌는 빠르기: 조작에 바로 답하는 동작일수록 큼(1/값 초에 63%까지) → 누른 순간 몸이 바로 움직임
  const SNAP = { jump: 42, hit: 45, slide: 42, dive: 45, catch: 42, reach: 40, pitch: 40, swing: 46, run: 30, ready: 26, cheer: 26, wave: 22, walk: 22 };
  const POSE = {
    idle: (t) => ({ b: [0, 0, 0], h: [S(t * 1.7) * .03, S(t * .7) * .12, S(t * .9) * .03], aL: [S(t * 2) * .06, .52], aR: [S(t * 2 + 1) * .06, .52], sq: S(t * 2.6) * .012, tl: S(t * 2.2) * .35 }),
    run: (t, o) => { const f = o.f != null ? o.f : t * (o.v || 11), s = S(f); return { b: [.2, s * .14, 0], h: [-.1, -s * .08, 0], aL: [-.35 + s * 1.15, .3], aR: [-.35 - s * 1.15, .3], lL: [-s * 1.05, .02], lR: [s * 1.05, .02], up: Math.abs(C(f)) * .065, tl: S(f) * .5 }; },
    walk: (t, o) => { const f = t * (o.v || 7), s = S(f); return { b: [.04, s * .07, s * .04], aL: [s * .6, .3], aR: [-s * .6, .3], lL: [-s * .6, 0], lR: [s * .6, 0], up: Math.abs(C(f)) * .028, tl: s * .3 }; },
    cheer: (t) => { const s = Math.abs(S(t * 7)); return { b: [-.08, S(t * 3.5) * .1, 0], h: [-.16, 0, S(t * 7) * .08], aL: [-2.75 + S(t * 14) * .16, .8], aR: [-2.75 - S(t * 14) * .16, .8], lL: [.0, .12 + s * .14], lR: [.0, .12 + s * .14], up: s * .17, tl: S(t * 9) * .5 }; },
    hold: (t, o) => ({ b: [-.06, (o.lean || 0) * .3, (o.lean || 0) * .16], h: [-.2, 0, 0], aL: [-2.95, .3], aR: [-2.95, .3], lL: [0, .14], lR: [0, .14], up: o.up || 0, sq: S(t * 3) * .01, tl: S(t * 5) * .3 }),   // 두 팔로 머리 위에 물건 받치기
    wave: (t) => ({ b: [0, 0, .05], h: [0, 0, -.1 + S(t * 3) * .04], aL: [-2.6, .55 + S(t * 11) * .32], aR: [0, .5], tl: S(t * 5) * .4 }),
    ready: (t) => ({ b: [.34, 0, 0], h: [-.26, 0, 0], aL: [-.95, .28], aR: [-.95, .28], lL: [-.32, .3], lR: [-.32, .3], up: -.022 + S(t * 5) * .008, tl: S(t * 4) * .3 }),
    think: (t) => ({ b: [0, .1, .04], h: [.06, -.16, .2 + S(t * 1.5) * .04], aL: [-2.05, -.42], aR: [.12, .4], tl: S(t * 1.5) * .3 }),
    sad: (t) => ({ b: [.2, 0, 0], h: [.42, S(t * 1.2) * .08, 0], aL: [.05, .16], aR: [.05, .16], up: -.01, sq: -.03 + S(t * 2) * .008, tl: -.3 }),
    hit: (t) => ({ b: [-.3, 0, S(t * 20) * .08], h: [-.3, 0, S(t * 16) * .16], aL: [-1.2, 1.2], aR: [-1.2, 1.2], lL: [-.4, .3], lR: [.3, .3], up: .02 }),
    jump: (t) => ({ b: [.08, 0, 0], h: [-.1, 0, 0], aL: [-2.4, .6], aR: [-2.4, .6], lL: [-.7, .16], lR: [.5, .16], tl: .5 }),
    slide: () => ({ b: [-.15, 0, 0], h: [.35, 0, 0], aL: [-.9, .9], aR: [-1.5, .75], lL: [-.3, .1], lR: [-.75, .12], roll: -1.08, up: .05 }),
    dive: () => ({ b: [0, 0, 0], h: [-.75, 0, 0], aL: [-2.95, .18], aR: [-2.8, .24], lL: [.2, .1], lR: [.5, .12], roll: 1.22, up: .2 }),   // 앞으로 몸 던지기
    catch: (t) => ({ b: [-.05, 0, 0], h: [-.25, 0, 0], aL: [-2.5, .22], aR: [-.8, .4], lL: [0, .16], lR: [0, .16], tl: S(t * 5) * .3 }),
    reach: () => ({ b: [.1, .15, 0], h: [0, 0, 0], aL: [-1.45, .05], aR: [-.4, .5], lL: [-.6, .1], lR: [.5, .1] }),
    // 던지기 p 0→1 (0.55 에서 공을 놓음)
    pitch: (t, o) => { const p = o.p || 0, k = D3.clamp, A = k(p / .35, 0, 1), B = k((p - .35) / .2, 0, 1), E = k((p - .55) / .3, 0, 1); return { b: [-.12 * A + (.12 + .3) * B + .2 * E, -.55 * A + 1.25 * B + .1 * E, 0], h: [-.05, .5 * A - .9 * B, 0], aR: [.7 * A - 3.4 * B + 2.2 * E, .5 + .35 * A - .3 * E], aL: [-1.5 * A + 1.3 * B, .35], lL: [-1.35 * A * (1 - B) - .55 * B, .06], lR: [.0 + .55 * B, .06], up: .015 * A - .01 * B }; },
    // 치기 p 0→1 (0.4 에서 맞음). 오른손 타자: 왼쪽 어깨가 투수 쪽
    swing: (t, o) => { const p = o.p || 0, A = D3.clamp(p / .22, 0, 1), B = D3.clamp((p - .22) / .3, 0, 1), e = 1 - Math.pow(1 - B, 2); return { b: [.12, -.55 - .25 * A + 2.3 * e, 0], h: [0, .55 + .2 * A - 1.6 * e, 0], aL: [-1.45, -.38], aR: [-1.45, -.3], lL: [-.45 * A * (1 - B) - .25 * B, .16], lR: [.2 * B, .16], bat: [A * .3 - e * 1.4, 0] }; }
  };
  D3.POSE = POSE; const Z = [0, 0, 0], ZA = [0, .5], ZL = [0, .03];


  // ---------- 만들기 ----------
  //   D3.char('bukang' | {...KIND 값 덮어쓰기, kind}, { chest, back, hat, jersey … }, { lo })   lo: 멀리 여러 명 있을 때 쓰는 가벼운 모양
  //   뼈 자리: 부캉이는 머리가 크고 몸이 짧아 따로 (dev/sculpt/bukang.py 의 SH · NECK · HIP · TAIL 과 같은 값)
  //   out 팔을 몸에서 더 벌리는 정도 · hand 손 가운데 · ty 꼬리 돌림 · leg 뛸 때 허벅지가 늘어나는 길이 · fin 등지느러미 자리(높이, 앞뒤)
  const RIG = { std: { SH: [.182, .418, -.005], neck: Y.neck, hip: [.1, Y.hip - .005], shin: .085, tail: [.2, -.13], tail2: .17, up: .11, low: .075, hand: .218, out: 0, ty: -.75, leg: 0, rest: [.335, .235, .05, .315, .37, .01] },
    bukang: { SH: [.196, .334, -.006], neck: .4, hip: [.118, .172], shin: .085, tail: [.159, -.12], tail2: .2, up: .095, low: .075, hand: .21, out: .3, ty: -1.2, leg: .07, rest: [.37, .199, .08, .325, .269, .03], fin: [.986, -.047] } };
  const AA = 50 * PI / 180, BN = ['body', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR', 'tail', 'tail2', 'handL', 'handR', 'fin'], bones = J => BN.filter(n => J[n]);
  function rig(r) {
    const J = {}, roll = new T.Group(), SH = r.SH, mk = (n, x, y, z, p) => { const j = J[n] = new T.Bone(); j.position.set(x, y, z); p.add(j); return j; };
    const b = mk('body', 0, 0, 0, roll); J.torso = b; mk('head', 0, r.neck, 0, b);
    for (const [s, c] of [[1, 'L'], [-1, 'R']]) { mk('hand' + c, 0, -r.low, 0, mk('fore' + c, 0, -r.up, 0, mk('arm' + c, s * SH[0], SH[1], SH[2], b))); mk('shin' + c, 0, -r.shin, 0, mk('leg' + c, s * r.hip[0], r.hip[1], 0, roll)); }
    mk('tail2', 0, 0, -r.tail2, mk('tail', 0, ...r.tail, b)); if (r.fin) mk('fin', 0, r.fin[0] - r.neck, r.fin[1], J.head); return { J, roll };
  }
  for (const k in RIG) { const { J, roll } = rig(RIG[k]); J.armL.rotation.z = AA; J.armR.rotation.z = -AA; roll.updateMatrixWorld(true); RIG[k].inv = bones(J).map(n => J[n].matrixWorld.clone().invert()); }      // 빚을 때 자세(팔 50°)
  // 팔꿈치 · 무릎이 굽는 정도 [왼팔, 오른팔, 왼무릎, 오른무릎]
  const BEND = {
    idle: t => [.42, .42, 0, 0], run: (t, o) => { const f = o.f != null ? o.f : t * (o.v || 11), c = C(f); return [1.35, 1.35, .15 + Math.max(0, c) * 1.3, .15 + Math.max(0, -c) * 1.3]; }, walk: (t, o) => { const c = C(t * (o.v || 7)); return [.6, .6, .1 + Math.max(0, c) * .7, .1 + Math.max(0, -c) * .7]; },
    cheer: t => [.3 + S(t * 14) * .25, .3 - S(t * 14) * .25, .1, .1], hold: () => [0, 0, .08, .08], wave: t => [.45 + S(t * 11) * .3, .42, 0, 0], ready: () => [.75, .75, .5, .5], think: () => [.55, .3, 0, 0], sad: () => [.12, .12, 0, 0], hit: () => [.5, .5, .3, .3], jump: () => [.35, .35, .8, .5], slide: () => [.4, .5, .1, .9], dive: () => [0, 0, .3, .5], catch: () => [0, .6, .15, .15], reach: () => [.1, .7, .5, .4], pitch: (t, o) => { const p = o.p || 0, A = D3.clamp(p / .35, 0, 1), B = D3.clamp((p - .35) / .2, 0, 1); return [.7, .9 * A * (1 - B), 1.1 * A * (1 - B) + .2, .25]; }, swing: () => [.0, .0, .25, .25]
  };
  const STAND = { idle: 1, wave: 1, cheer: 1, think: 1, sad: 1, hold: 1, reach: 1 };      // 서 있는 자세: 부캉이 꼬리가 옆으로 보이게
  const need = (K, lo) => [K.kind + (lo ? '_lo' : ''), 'common' + (lo ? '_lo' : '')];
  D3.char = (kind, over = {}, { lo = 0 } = {}) => {
    const K = { ...(typeof kind === 'string' ? KIND[kind] || KIND.kid : kind), ...over }; if (D3.Q === 0) lo = 1; nth++;
    if (K.kind === 'kid') { const i = nth * 7 % 12; if (!over.skin) { K.skin = VAR.skin[i % 4]; K.limb = K.skin; } if (!over.hair) K.hair = VAR.hair[(i * 5 + nth) % 4]; if (!over.iris) K.iris = VAR.iris[i % 3]; if (over.hairS == null) K.hairS = [0, 0, 1, 0, 2][nth % 5]; if (K.hairS && over.lash == null) K.lash = 1; K.eyeR = 150; K.browW = 26; }
    const RG = RIG[K.rig] || RIG.std, SH = RG.SH, g = new T.Group(), { J, roll } = rig(RG), body = J.body; g.add(roll); g.K = K; g.J = J; g.joints = J; const sk = new T.Skeleton(bones(J).map(n => J[n]), RG.inv); let main = null, eyes = null, mouth = null, bn = '', eN = 'open', mN = 'smile';
    const skin = (geo, mat, cast) => { const m = new T.SkinnedMesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = true; m.boundingSphere = new T.Sphere(new T.Vector3(0, .55, 0), .98); m.bind(sk, ID); g.add(m); return m; };
    const flat = (e, k, mat, order = 3) => { const geo = D3.geo('cp_' + k + lo, () => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(e.P, 3)); q.setAttribute('normal', new T.BufferAttribute(e.N, 4, true)); q.setAttribute('uv', new T.BufferAttribute(e.uv, 2, true)); q.setAttribute('skinIndex', new T.BufferAttribute(e.si, 4)); q.setAttribute('skinWeight', new T.BufferAttribute(e.sw, 4, true)); q.setIndex(new T.BufferAttribute(e.I, 1)); return q; }), m = skin(geo, mat); m.renderOrder = order; return m; };
    const make = () => {
      const A = got(need(K, lo)[0]), Cm = got(need(K, lo)[1]), W = A.chest ? A : Cm, wk = A.chest ? K.kind : ''; main = skin(build(K, lo), D3.charMat(), 1); eyes = flat(A.eyes, 'eyes' + K.kind, eyeMat(K, eN), 4); mouth = flat(A.mouth, 'mouth' + K.kind, mouMat(K, mN === 'smile' ? 'flat' : mN), 3); mouth.visible = mN !== 'smile';
      if (K.logo && K.hat) flat(K.hat === 'cap' ? Cm.logoC : W.logoH, K.hat === 'cap' ? 'logoC' : 'logoH' + wk, decal('lg' + K.logo.join() + K.hat, logoTex(...K.logo), K.hat === 'cap' ? { roughness: .7 } : { roughness: .25, clearcoat: 1, clearcoatRoughness: .1 }));
      if (K.chest) flat(W.chest, 'chest' + wk, decal('tx' + wk + K.chest.join(), wk ? (K.chest[0].split('').every(c => GLY[c]) ? uniTex(...K.chest, 376) : textTex(...K.chest, 0, 376)) : textTex(...K.chest), { roughness: .72 })); if (K.back) flat(W.back, 'back' + wk, decal('tx' + K.back.join(), textTex(...K.back), { roughness: .72 }));
      g.ok = true; if (g.onready) g.onready(); D3.wake && D3.wake(.5);
    };
    const nd = need(K, lo); g.ready = nd.every(got) ? (make(), Promise.resolve(g)) : (roll.visible = false, Promise.all(nd.map(pk)).then(() => { make(); roll.visible = true; return g; }));   // 몸 모양을 받는 동안은 손에 든 글러브 · 배트도 숨김 (글러브만 떠 있던 것)
    let cur = 'idle', opt = {}, tm = Math.random() * 6, face = '', st = null, blink = 2 + Math.random() * 3, t2 = 0;
    const setEye = e => { if (e === bn) return; bn = e; if (eyes) eyes.material = eyeMat(K, e); };
    g.face = (e, m) => { const k = e + '|' + (m || ''); if (k === face) return g; face = k; eN = e; bn = ''; setEye(e); if (m) { mN = m; if (mouth) { mouth.visible = m !== 'smile'; if (m !== 'smile') mouth.material = mouMat(K, m); } } g.eye = e; return g; };
    const FACE = { dive: ['angry', 'grin'], sad: ['sad', 'sad'], hit: ['x', 'o'], cheer: ['happy', 'smile'], think: ['open', 'flat'], pitch: ['angry', 'grin'], swing: ['angry', 'grin'], ready: ['open', 'smile'] };
    g.play = (n, o) => { if (o) opt = o; else if (n !== cur) opt = {}; if (n === cur) return g; cur = n; if (!g.lockFace) { const f = (K.faces && K.faces[n]) || FACE[n] || ['open', 'smile']; g.face(f[0], f[1]); } return g; };
    Object.defineProperty(g, 'now', { get: () => cur });
    // 손에 쥐기 (단위: 키 1). 자리는 예전처럼 어깨 기준, 실제로는 손목에 달려 팔꿈치가 굽으면 따라감
    g.hold = (ob, hand = 'R') => { const a = new T.Group(), s = new T.Group(); a.position.y = RG.up + RG.low; s.position.set(0, -RG.hand, .02); s.add(ob); a.add(s); J['hand' + hand].add(a); return s; };
    // 손 자리를 콕 집어 주기: g.flex() 뒤 g.reach = { R: [손 x,y,z, 팔꿈치 x,y,z], L: … } (몸 자리, 키 = 1)
    const A = new T.Vector3(), E = new T.Vector3(), H = new T.Vector3(), D = new T.Vector3(), DN = new T.Vector3(0, -1, 0), Q1 = new T.Quaternion(), Q2 = new T.Quaternion();
    g.flex = () => { g.fx = g.fx || { R: null, L: null }; return g; };
    const ik = (h, s, q, dt) => { const c = g.fx[h] || (g.fx[h] = q.slice()); for (let i = 0; i < 6; i++) c[i] = dt ? D3.damp(c[i], q[i], 22, dt) : q[i]; const a = J['arm' + h], f = J['fore' + h], w = J['hand' + h]; A.set(s * SH[0], SH[1], SH[2]); E.set(c[3], c[4], c[5]); H.set(c[0], c[1], c[2]); D.copy(E).sub(A); const l1 = D.length() * .92; a.quaternion.setFromUnitVectors(DN, D.normalize()); E.copy(A).addScaledVector(D, l1); D.copy(H).sub(E); const l2 = D.length(); Q1.setFromUnitVectors(DN, D.normalize()); f.quaternion.copy(Q2.copy(a.quaternion).invert().multiply(Q1)); f.position.y = -l1; w.position.y = -Math.max(.02, l2 - .036); };
    g.snap = () => { st = null; g.tick(0); return g; };
    g.tick = dt => {
      tm += dt * (opt.rate || 1); const p = (POSE[cur] || POSE.idle)(tm, opt), e = (BEND[cur] || BEND.idle)(tm, opt), q = { b: p.b || Z, h: p.h || Z, aL: p.aL || ZA, aR: p.aR || ZA, lL: p.lL || ZL, lR: p.lR || ZL, e, up: p.up || 0, sq: p.sq || 0, roll: p.roll || 0, tl: p.tl || 0, ty: RG.ty * (RG === RIG.std || STAND[cur] ? 1 : .35) };
      const fast = opt.f != null ? Math.max(30, SNAP[cur] || 0) : SNAP[cur] || 18, f = (a, b) => st ? D3.damp(a, b, fast, dt) : b; const o = st || (st = { b: [0, 0, 0], h: [0, 0, 0], aL: [0, .5], aR: [0, .5], lL: [0, 0], lR: [0, 0], e: [0, 0, 0, 0], up: 0, sq: 0, roll: 0, tl: 0, ty: RG.ty, z: 1 }); const z = o.z; if (z) { st = null; o.z = 0; }
      for (const k in q) { if (Array.isArray(q[k])) for (let i = 0; i < q[k].length; i++) o[k][i] = f(o[k][i], q[k][i]); else o[k] = f(o[k], q[k]); } st = o;
      body.rotation.set(o.b[0], o.b[1], o.b[2]); J.head.rotation.set(o.h[0] + (g.look ? g.look[0] : 0), o.h[1] + (g.look ? g.look[1] : 0), o.h[2]);
      J.legL.rotation.set(o.lL[0], 0, o.lL[1]); J.legR.rotation.set(o.lR[0], 0, -o.lR[1]); if (RG.leg) { J.shinL.position.y = -RG.shin - RG.leg * Math.min(1, Math.abs(o.lL[0])); J.shinR.position.y = -RG.shin - RG.leg * Math.min(1, Math.abs(o.lR[0])); } J.shinL.rotation.x = o.e[2]; J.shinR.rotation.x = o.e[3];
      if (g.fx) for (const h of ['R', 'L']) { const r = (g.reach || {})[h], s = h === 'R' ? -1 : 1; ik(h, s, r || [s * RG.rest[0], RG.rest[1] + S(tm * 2 + s) * .008, RG.rest[2], s * RG.rest[3], RG.rest[4], RG.rest[5]], z ? 0 : dt); }
      else { const w = a => a[1] + RG.out * D3.clamp(1.25 - Math.abs(a[0]) * .55, 0, 1); J.armL.rotation.set(o.aL[0], 0, w(o.aL)); J.armR.rotation.set(o.aR[0], 0, -w(o.aR)); J.foreL.rotation.x = -o.e[0]; J.foreR.rotation.x = -o.e[1]; }
      const ty = o.tl + (K.tail === 'puff' || K.tail === 'curl' ? 0 : o.ty); t2 = z ? 0 : D3.damp(t2, o.tl * .9, 7, dt); J.tail.rotation.y = ty; J.tail2.rotation.y = t2 - .15;
      if (J.fin) J.fin.rotation.y = .55 * (D3.clamp((S(2 * g.rotation.y) - .35) * 3, -1, 1) - 1);      // 지느러미는 원래 그림처럼 늘 넓은 면이 보이고 끝이 뒤로 가게(빚을 때 .55 돌려 둠)
      roll.position.y = o.up; roll.rotation.x = o.roll; body.scale.set(1 - o.sq * .6, 1 + o.sq, 1 - o.sq * .6);
      blink -= dt; if (g.eye === 'open' && blink < 0) { setEye(blink < -.035 && blink > -.11 ? 'sleep' : 'half'); if (blink < -.15) { setEye('open'); blink = 2 + Math.random() * 4; } }
    };
    g.play('idle'); g.face('open', 'smile'); g.tick(0); return g;
  };
  const ID = new T.Matrix4();
})();
