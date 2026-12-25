// [D53-01] 3D 캐릭터 (games/d3/chars.js) — 부캉이 · 너구리 투수 · 강아지 · 고양이 · 토끼 · 수달 · 어린이 선수
//   파일 없이 코드로 빚음(모두 합쳐 30KB 안쪽). 키 1 = 발바닥 ~ 모자 꼭대기, 앞은 +z, 발이 원점
//   쓰는 법: const b = D3.char('bukang'); b.scale.setScalar(90); b.play('run'); 매 장 b.tick(dt)
//   온몸을 한 덩어리(점마다 색 + 관절 번호)로 합쳐서 한 명에 그리기 5번 안쪽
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
  let LO = 0;                              // 1 = 가벼운 모양으로 빚는 중 (여러 명이 뛰는 장면)
  const G = D3.geo, SPH = () => LO ? G('c_sphL', () => new T.SphereGeometry(1, 16, 11)) : G('c_sph', () => new T.SphereGeometry(1, 28, 20)), SPL = () => LO ? G('c_splL', () => new T.SphereGeometry(1, 9, 7)) : G('c_spl', () => new T.SphereGeometry(1, 16, 12));
  const CAP = (r, l) => LO ? G(`c_capL${r}_${l}`, () => new T.CapsuleGeometry(r, l, 3, 9)) : G(`c_cap${r}_${l}`, () => new T.CapsuleGeometry(r, l, 6, 16));
  // 굵기가 변하는 관 (꼬리 · 귀)
  function sweep(pts, rad, seg = 14, n = 18, flat = 1) {
    const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), F = cv.computeFrenetFrames(n), P = [], N = [], I = [], v = new T.Vector3(), nn = new T.Vector3();
    const R = k => { const x = k * (rad.length - 1), i = Math.min(rad.length - 2, Math.floor(x)); return rad[i] + (rad[i + 1] - rad[i]) * (x - i); };
    for (let i = 0; i <= n; i++) { const c = cv.getPointAt(i / n), r = R(i / n); for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2; nn.copy(F.normals[i]).multiplyScalar(Math.cos(a) * flat).addScaledVector(F.binormals[i], Math.sin(a)).normalize(); v.copy(c).addScaledVector(F.normals[i], Math.cos(a) * r * flat).addScaledVector(F.binormals[i], Math.sin(a) * r); P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
  }
  D3.sweep = sweep;

  // ---------- 얼굴 그림 ----------
  const ell = (g, x, y, a, b, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  // 눈: 512×256, 두 눈. k = open · happy · sad · angry · wink · x · sleep
  function eyesTex(K, k) {
    return D3.geo(`eye_${K.kind}_${k}_${K.iris || ''}`, () => D3.ctex(512, 256, g => {
      g.lineCap = 'round'; g.lineJoin = 'round'; const dark = '#0a1330', iris = K.iris || '#1f63c9', gap = K.eyeGap || 122, ey = 138;
      if (K.mask) { for (const s of [-1, 1]) { g.fillStyle = K.mask; g.beginPath(); g.ellipse(256 + s * gap * 1.08, ey + 8, 92, 70, s * .32, 0, 7); g.fill(); } }
      for (const s of [-1, 1]) {
        const x = 256 + s * gap, shut = k === 'happy' || k === 'sleep' || (k === 'wink' && s > 0);
        if (k === 'x') { g.strokeStyle = dark; g.lineWidth = 15; g.beginPath(); g.moveTo(x - 32, ey - 32); g.lineTo(x + 32, ey + 32); g.moveTo(x + 32, ey - 32); g.lineTo(x - 32, ey + 32); g.stroke(); continue; }
        if (shut) { g.strokeStyle = dark; g.lineWidth = 15; g.beginPath(); if (k === 'sleep') g.arc(x, ey - 24, 44, .35, PI - .35); else g.arc(x, ey + 26, 44, PI + .4, -.4); g.stroke(); }
        else {
          ell(g, x, ey, 55, 72, '#fff'); g.save(); g.beginPath(); g.ellipse(x, ey, 55, 72, 0, 0, 7); g.clip();
          const q = g.createRadialGradient(x - s * 6, ey + 34, 6, x - s * 6, ey + 2, 62); q.addColorStop(0, iris); q.addColorStop(.55, dark); q.addColorStop(1, '#050a1c'); g.fillStyle = q; g.beginPath(); g.ellipse(x - s * 6, ey + 4, 46, 62, 0, 0, 7); g.fill();
          ell(g, x - s * 6 - 15, ey - 24, 17, 20, '#fff'); ell(g, x - s * 6 + 16, ey + 26, 8, 9, 'rgba(255,255,255,.9)'); g.restore();
          g.strokeStyle = dark; g.lineWidth = 9; g.beginPath(); g.ellipse(x, ey, 56, 73, 0, PI * 1.08, PI * 1.92); g.stroke();
          if (k === 'angry' || k === 'sad') { g.fillStyle = K.skin; g.beginPath(); const a = k === 'angry' ? s : -s; g.moveTo(x - 70, ey - 84); g.lineTo(x + 70, ey - 84); g.lineTo(x + 70, ey - 48 - a * 24); g.lineTo(x - 70, ey - 48 + a * 24); g.fill(); g.strokeStyle = dark; g.lineWidth = 10; g.beginPath(); g.moveTo(x - 54, ey - 48 + a * 19); g.lineTo(x + 54, ey - 48 - a * 19); g.stroke(); }
        }
        g.strokeStyle = K.brow || '#1a4f9a'; g.lineWidth = 9; g.beginPath(); const by = ey - 98, d = k === 'angry' ? s * 13 : k === 'sad' ? -s * 13 : s * -2; g.moveTo(x - 26, by + d); g.quadraticCurveTo(x, by - 12, x + 26, by - d); g.stroke();
      }
    }));
  }
  // 입 · 코 · 볼: 512×256
  function mouthTex(K, k) {
    return D3.geo(`mou_${K.kind}_${k}`, () => D3.ctex(512, 256, g => {
      const line = '#3a1220'; g.lineCap = 'round'; g.lineJoin = 'round';
      if (K.cheek !== 0) for (const s of [-1, 1]) { const q = g.createRadialGradient(256 + s * 186, 96, 4, 256 + s * 186, 96, 44); q.addColorStop(0, 'rgba(255,120,150,.95)'); q.addColorStop(.7, 'rgba(255,130,155,.6)'); q.addColorStop(1, 'rgba(255,140,160,0)'); g.fillStyle = q; g.fillRect(256 + s * 186 - 50, 46, 100, 100); }
      if (K.nose) { ell(g, 256, 58, 30, 21, K.nose); ell(g, 247, 51, 8, 5, 'rgba(255,255,255,.75)'); }
      const y = K.nose ? 104 : 84;
      if (k === 'o') { ell(g, 256, y + 52, 34, 42, '#7d1526'); ell(g, 256, y + 72, 22, 18, '#ff7d92'); return; }
      if (k === 'sad') { g.strokeStyle = line; g.lineWidth = 11; g.beginPath(); g.arc(256, y + 96, 46, PI + .5, -.5); g.stroke(); return; }
      if (k === 'flat') { g.strokeStyle = line; g.lineWidth = 11; g.beginPath(); g.moveTo(224, y + 50); g.lineTo(288, y + 50); g.stroke(); return; }
      if (k === 'grin') { g.fillStyle = '#fff'; g.strokeStyle = line; g.lineWidth = 8; g.beginPath(); g.moveTo(176, y + 18); g.quadraticCurveTo(256, y + 40, 336, y + 18); g.quadraticCurveTo(318, y + 84, 256, y + 86); g.quadraticCurveTo(194, y + 84, 176, y + 18); g.fill(); g.stroke(); g.lineWidth = 4; for (let x = 208; x < 320; x += 24) { g.beginPath(); g.moveTo(x, y + 30); g.lineTo(x, y + 80); g.stroke(); } return; }
      // 활짝 (열린 입 + 송곳니 두 개)
      g.beginPath(); g.moveTo(158, y + 4); g.quadraticCurveTo(256, y + 38, 354, y + 4); g.quadraticCurveTo(346, y + 116, 256, y + 124); g.quadraticCurveTo(166, y + 116, 158, y + 4); g.closePath(); g.save(); g.fillStyle = '#8c1528'; g.fill(); g.clip(); ell(g, 256, y + 116, 70, 42, '#ff8398'); g.fillStyle = '#fff'; const th = K.teeth === 'flat';
      if (th) { g.beginPath(); g.roundRect(218, y + 10, 76, 28, 8); g.fill(); } else for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256 + s * 78, y + 6); g.lineTo(256 + s * 40, y + 18); g.lineTo(256 + s * 57, y + 50); g.fill(); }
      g.restore(); g.strokeStyle = line; g.lineWidth = 7; g.stroke();
    }));
  }
  const decal = (k, map, rough = .3) => D3.geo('dcm_' + k, () => new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: rough, polygonOffset: true, polygonOffsetFactor: -1.5 }));
  const patch = (a, b, ty) => D3.geo(`pt${a}_${b}_${ty}`, () => new T.SphereGeometry(1, 24, 16, PI / 2 - a, a * 2, PI / 2 - b + ty, b * 2));
  // 글자(가슴 · 등): 몸통 옆면 조각에
  const textTex = (t, c, st, sz) => D3.geo(`ct_${t}_${c}_${st}_${sz}`, () => D3.ctex(512, 256, g => { let px = sz || 120; const F = /[가-힣]/.test(t) ? D3.F.title : D3.F.num; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; do { g.font = `${px}px ${F}`; px -= 6; } while (g.measureText(t).width > 460 && px > 30); g.lineWidth = 26; g.strokeStyle = st; g.strokeText(t, 256, 132); g.fillStyle = c; g.fillText(t, 256, 132); }));
  const logoTex = (t, c, st) => D3.geo(`lg_${t}_${c}_${st}`, () => D3.ctex(256, 256, g => {
    if (t === 'D') { const d = w => { g.beginPath(); g.moveTo(62, 40); g.lineTo(146, 40); g.lineTo(200, 88); g.lineTo(200, 168); g.lineTo(146, 216); g.lineTo(62, 216); g.lineTo(62, 178); g.lineTo(80, 178); g.lineTo(80, 78); g.lineTo(62, 78); g.closePath(); g.moveTo(122, 84); g.lineTo(122, 172); g.lineTo(138, 172); g.lineTo(156, 154); g.lineTo(156, 102); g.lineTo(138, 84); g.closePath(); }; g.lineJoin = 'miter'; d(); g.strokeStyle = st; g.lineWidth = 24; g.stroke(); g.fillStyle = c; g.fill('evenodd'); }
    else { g.font = `170px ${D3.F.num}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 22; g.lineJoin = 'round'; g.strokeStyle = st; g.strokeText(t, 128, 136); g.fillStyle = c; g.fillText(t, 128, 136); }
  }));

  // ---------- 종류 ----------
  const KIND = D3.KIND = {
    bukang: { kind: 'bukang', skin: '#35a6f5', limb: '#35a6f5', belly: '#ffffff', muzzle: '#ffffff', hat: 'helmet', hatC: '#15171d', logo: ['D', '#e8202e', '#ffffff'], jersey: '#e0202c', sleeve: '#e0202c', trim: '#ffffff', chest: ['부산대연', '#15171d', '#ffffff'], pants: '#35a6f5', shoe: '#35a6f5', sole: '#eaf6ff', fin: '#35a6f5', tail: 'shark', legs: 'stub' },
    raccoon: { kind: 'raccoon', skin: '#9a96a2', limb: '#5d5966', muzzle: '#ffffff', mask: '#3b3843', nose: '#1b1b22', iris: '#5b7fae', brow: '#ffffff', hat: 'cap', hatC: '#1d2c5e', brimC: '#ff7a1a', ears: 'round', earC: '#8c8894', earIn: '#f0a8b4', jersey: '#1d2c5e', sleeve: '#ff7a1a', trim: '#ff7a1a', pants: '#f4f1ec', shoe: '#1d2c5e', sole: '#ffffff', tail: 'ring', tailC: ['#9a96a2', '#3b3843'], teeth: 'flat' },
    dog: { kind: 'dog', skin: '#f0a85a', limb: '#f0a85a', muzzle: '#fff6e6', nose: '#2a1c18', iris: '#6b3b1c', brow: '#a8642a', hat: 'helmet', hatC: '#f4f6fb', stripe: '#2b5fd0', ears: 'point', earC: '#e8964a', earIn: '#ffdcc0', jersey: '#2b5fd0', sleeve: '#2b5fd0', trim: '#ffd23f', pants: '#f0a85a', shoe: '#fff6e6', sole: '#fff6e6', tail: 'curl', tailC: ['#f0a85a', '#fff6e6'], legs: 'stub', teeth: 'flat' },
    cat: { kind: 'cat', skin: '#ff9f3c', limb: '#ff9f3c', muzzle: '#fff2dc', nose: '#e8607a', iris: '#3fa050', brow: '#b05f14', hat: 'helmet', hatC: '#ffc21f', ears: 'point', earC: '#ff9f3c', earIn: '#ffc4c4', jersey: '#1f8a4c', sleeve: '#1f8a4c', trim: '#ffd23f', pants: '#ff9f3c', shoe: '#fff2dc', sole: '#fff2dc', tail: 'thin', tailC: ['#ff9f3c', '#c66a14'], legs: 'stub' },
    rabbit: { kind: 'rabbit', skin: '#fbf4f8', limb: '#fbf4f8', muzzle: '#ffffff', nose: '#ff7d9a', iris: '#8a3fd0', brow: '#c9a8c8', hat: 'helmet', hatC: '#8a46d8', ears: 'long', earC: '#fbf4f8', earIn: '#ffb8cc', jersey: '#8a46d8', sleeve: '#8a46d8', trim: '#ffd23f', pants: '#fbf4f8', shoe: '#ffffff', sole: '#ffe4ee', tail: 'puff', tailC: ['#ffffff'], legs: 'stub', teeth: 'flat' },
    otter: { kind: 'otter', skin: '#8a5a3a', limb: '#8a5a3a', muzzle: '#f2dcc0', nose: '#2a1810', iris: '#4a2a18', brow: '#4a2c1a', hat: 'cap', hatC: '#159a8c', brimC: '#ffffff', ears: 'round', earC: '#7a4c30', earIn: '#d8a888', jersey: '#159a8c', sleeve: '#ffffff', trim: '#ffffff', pants: '#f4f1ec', shoe: '#20302e', sole: '#ffffff', tail: 'thin', tailC: ['#8a5a3a', '#8a5a3a'], teeth: 'flat' },
    kid: { kind: 'kid', skin: '#ffd0a8', limb: '#ffd0a8', muzzle: null, iris: '#5a3418', brow: '#4a2a16', hair: '#3a2114', hat: 'cap', hatC: '#15171d', brimC: '#e0202c', logo: ['D', '#e8202e', '#ffffff'], ears: 'human', earC: '#ffc498', jersey: '#e0202c', sleeve: '#15171d', trim: '#ffffff', pants: '#f7f5f0', belt: '#15171d', shoe: '#23262f', sole: '#ffffff', teeth: 'flat', head: .92 }
  };
  const Y = { head: .655, neck: .47, sh: .425, hip: .17 };

  // ---------- 빚기 ----------
  const TPL = {};
  const JOINT = ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'tail'];
  function template(K, key) {
    if (TPL[key]) return TPL[key]; const LO0 = LO, J = { body: [[], []], head: [[], []], armL: [[], []], armR: [[], []], legL: [[], []], legR: [[], []], tail: [[], []] };
    const add = (j, cloth, g, m, c) => J[j][cloth || LO ? 1 : 0].push([g, m, c]), h = K.head || 1, hx = .3 * h, hy = .268 * h, hz = .275 * h;
    // 머리 (목이 원점: 머리 묶음은 Y.neck 높이에 달림)
    const HY = Y.head - Y.neck;
    add('head', 0, SPH(), mtx(0, HY, 0, hx, hy, hz), K.skin);
    add('head', 0, SPH(), mtx(0, HY - .12 * h, .01, hx * .93, hy * .62, hz * .92), K.skin);                    // 통통한 볼
    if (K.muzzle) add('head', 0, SPH(), mtx(0, HY - .118 * h, .085 * h, .245 * h, .135 * h, .208 * h), K.muzzle);
    if (K.hair) { add('head', 1, G('c_hair', () => new T.SphereGeometry(1, 28, 16, 0, PI * 2, 0, PI * .62)), mtx(0, HY + .01, -.028, hx * 1.06, hy * 1.06, hz * 1.02, -.28), K.hair); }
    // 귀
    if (K.ears === 'round') for (const s of [-1, 1]) { add('head', 0, SPL(), mtx(s * .245, HY + .19, -.02, .088, .1, .045, 0, 0, -s * .5), K.earC); add('head', 0, SPL(), mtx(s * .243, HY + .185, .008, .058, .068, .034, 0, 0, -s * .5), K.earIn); }
    if (K.ears === 'point') for (const s of [-1, 1]) { const e = G('c_cone', () => { const g = new T.ConeGeometry(1, 2, 18, 4); g.translate(0, .6, 0); return g; }); add('head', 0, e, mtx(s * .215, HY + .215, -.05, .088, .085, .05, 0, 0, -s * .38), K.earC); add('head', 0, e, mtx(s * .213, HY + .212, -.028, .056, .062, .036, 0, 0, -s * .38), K.earIn); }
    if (K.ears === 'long') for (const s of [-1, 1]) { add('head', 0, SPL(), mtx(s * .115, HY + .45, -.07, .058, .2, .034, -.12, 0, -s * .14), K.earC); add('head', 0, SPL(), mtx(s * .114, HY + .45, -.05, .034, .155, .024, -.12, 0, -s * .14), K.earIn); }
    if (K.ears === 'human') for (const s of [-1, 1]) add('head', 0, SPL(), mtx(s * .28, HY - .03, .0, .04, .06, .045), K.earC);
    // 모자
    const dome = LO ? G('c_domeL', () => new T.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI * .5)) : G('c_dome', () => new T.SphereGeometry(1, 32, 16, 0, PI * 2, 0, PI * .5)), rx = hx * 1.075, ry = hy * .98, rz = hz * 1.12, by = HY + .098;
    if (K.hat === 'helmet') {
      add('head', 0, dome, mtx(0, by, -.008, rx, ry, rz), K.hatC);
      add('head', 0, G('c_band', () => new T.TorusGeometry(1, .03, 8, 40)), mtx(0, by, -.008, rx, rz, .5, PI / 2), K.hatC);
      add('head', 0, brim(), mtx(0, by - .002, rz * .66, rx * .9, 1, .148, -.1), K.hatC);
      for (const s of [-1, 1]) { add('head', 0, SPL(), mtx(s * rx * .945, by - .1, -.02, .045, .105, .1), K.hatC); add('head', 0, SPL(), mtx(s * (rx * .945 + .034), by - .112, -.02, .016, .03, .03), '#05060a'); }
      if (K.stripe) add('head', 0, G('c_strp', () => new T.TorusGeometry(1, .075, 8, 30, PI)), mtx(0, by, -.008, rz * 1.0, ry * 1.0, .55, 0, PI / 2), K.stripe);
    } else if (K.hat === 'cap') {
      add('head', 1, dome, mtx(0, by, -.01, rx * .985, ry * .98, rz * .99), K.hatC); add('head', 1, brim(), mtx(0, by - .002, rz * .66, rx * .8, 1.05, .175, -.08), K.brimC || K.hatC); add('head', 1, SPL(), mtx(0, by + ry * .985, -.01, .026, .016, .026), K.brimC || K.hatC);
    }
    if (K.fin) add('head', 0, fin(), mtx(0, HY + (K.hat ? .335 : .26), -.09, .21, .21, .21), K.fin);
    // 몸통
    const pr = [[.0, .125], [.17, .125], [.222, .14], [.232, .2], [.224, .29], [.205, .37], [.178, .435], [.14, .478], [.0, .49]], lz = .86;
    add('body', 1, G('c_tors' + LO, () => { const c = new T.SplineCurve(pr.map(p => new T.Vector2(p[0], p[1]))); return new T.LatheGeometry(c.getPoints(LO0 ? 12 : 30), LO0 ? 16 : 32); }), mtx(0, 0, 0, 1, 1, lz), K.jersey);
    if (K.trim) add('body', 1, G('c_trm', () => new T.TorusGeometry(1, .022, 8, 36)), mtx(0, .142, 0, .226, .226 * lz, .5, PI / 2), K.trim);
    for (const y of [.225, .305, .385]) add('body', 0, SPL(), mtx(0, y, (y < .3 ? .236 : y < .35 ? .226 : .206) * lz, .011, .011, .006), '#fff');
    add('body', K.pants === K.skin ? 0 : 1, SPH(), mtx(0, .15, 0, .205, .1, .178), K.pants); if (K.belly) add('body', 0, SPH(), mtx(0, .138, .035, .17, .085, .152), K.belly);
    if (K.belt) add('body', 0, G('c_blt', () => new T.TorusGeometry(1, .05, 8, 36)), mtx(0, .135, 0, .205, .205 * lz, .4, PI / 2), K.belt);
    // 팔 (어깨가 원점, 아래로 뻗음) · 다리 (엉덩이가 원점)
    for (const [j, s] of [['armR', -1], ['armL', 1]]) {
      add(j, 1, SPL(), mtx(0, 0, 0, .078, .078, .075), K.sleeve); add(j, 1, G('c_slv', () => new T.CylinderGeometry(.074, .084, .1, 18)), mtx(0, -.045, 0), K.sleeve); if (K.trim) add(j, 1, G('c_slt', () => new T.TorusGeometry(.081, .009, 8, 22)), mtx(0, -.092, 0, 1, 1, 1, PI / 2), K.trim);
      add(j, 0, CAP(.05, .12), mtx(0, -.125, 0), K.limb); add(j, 0, SPL(), mtx(0, -.215, .004, .064, .062, .064), K.limb); add(j, 0, SPL(), mtx(-s * .045, -.2, .04, .026, .03, .028), K.limb);
    }
    for (const j of ['legR', 'legL']) {
      const lg = K.legs === 'stub'; add(j, K.pants === K.skin ? 0 : 1, CAP(.074, .05), mtx(0, -.045, 0), K.pants);
      if (!lg) add(j, 1, G('c_sck', () => new T.CylinderGeometry(.06, .058, .05, 16)), mtx(0, -.105, 0), K.brimC || K.jersey);
      add(j, 0, SPH(), mtx(0, -.128, .034, .078, .048, .112), K.shoe); add(j, 0, SPH(), mtx(0, -.144, .036, .076, .032, .11), K.sole);
    }
    // 꼬리
    if (K.tail === 'shark') { add('tail', 0, G('c_tsh', () => sweep([[0, 0, 0], [0, -.03, -.1], [0, 0, -.2], [0, .07, -.27]], [.105, .085, .055, .034], 16, 18)), mtx(), K.skin); add('tail', 0, fluke(), mtx(0, .07, -.27, .25, .25, .25, -.35), K.skin); }
    if (K.tail === 'ring') for (let i = 0; i < 6; i++) add('tail', 1, SPL(), mtx(.02 * i, .02 + i * .062, -.09 - Math.sin(i / 5 * 2.2) * .13, .075 + .03 * Math.sin((i + .6) / 6 * PI), .052, .075 + .03 * Math.sin((i + .6) / 6 * PI), .5 - i * .1), K.tailC[i % 2]);
    if (K.tail === 'curl') { add('tail', 1, G('c_tcu', () => sweep([[0, 0, 0], [0, .06, -.09], [0, .17, -.1], [0, .2, -.02], [0, .14, .0]], [.045, .062, .064, .055, .03], 14, 22)), mtx(), K.tailC[0]); }
    if (K.tail === 'thin') { add('tail', 1, G('c_tth', () => sweep([[0, 0, 0], [0, 0, -.12], [0, .08, -.22], [0, .22, -.24]], [.04, .038, .034, .03], 12, 18)), mtx(), K.tailC[0]); add('tail', 1, SPL(), mtx(0, .22, -.24, .033), K.tailC[1]); }
    if (K.tail === 'puff') add('tail', 1, SPL(), mtx(0, .02, -.03, .07), K.tailC[0]);
    // 몸 마디를 한 덩어리로 합치고 마디마다 뼈(skin) 번호를 붙임 → 한 명을 한두 번에 그림
    return TPL[key] = [0, 1].map(k => { const js = JOINT.filter(j => J[j][k].length); if (!js.length) return null; const gs = js.map(j => merge(J[j][k])), g = merge(gs.map(q => [q, new T.Matrix4(), null])), n = g.attributes.position.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); let o = 0; js.forEach((j, i) => { for (const e = o + gs[i].attributes.position.count; o < e; o++) { si[o * 4] = JOINT.indexOf(j); sw[o * 4] = 255; } gs[i].dispose(); }); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); g.boundingSphere = new T.Sphere(new T.Vector3(0, .55, 0), .95); return g; });
  }
  const brim = D3.brim = () => G('c_brim', () => { const s = new T.Shape(); s.moveTo(-1, 0); s.bezierCurveTo(-1, .95, -.55, 1.25, 0, 1.25); s.bezierCurveTo(.55, 1.25, 1, .95, 1, 0); s.bezierCurveTo(.6, .28, -.6, .28, -1, 0); const g = new T.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelThickness: .012, bevelSize: .02, bevelSegments: 3, curveSegments: 18 }); g.rotateX(PI / 2); g.translate(0, .012, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) - x * x * .055 + .02); } g.computeVertexNormals(); return g; });
  // 등지느러미 · 꼬리지느러미: 납작한 관을 휘어 둥글게
  const fin = () => G('c_fin', () => sweep([[0, -.3, .12], [0, .18, .1], [0, .62, -.1], [0, .98, -.44]], [.62, .5, .3, .03], 18, 16, .42));
  const fluke = () => G('c_flk', () => merge([[sweep([[0, -.1, .16], [0, .2, -.02], [0, .55, -.2], [0, .92, -.3]], [.3, .3, .2, .02], 14, 14, .5), mtx(), '#fff'], [sweep([[0, .1, .16], [0, -.16, -.02], [0, -.42, -.16], [0, -.7, -.22]], [.28, .27, .17, .02], 14, 14, .5), mtx(), '#fff']]));
  const bodyMat = c => c ? D3.mat('ch_cloth', { vertexColors: true, roughness: .72 }) : D3.mat('ch_gloss', { vertexColors: true, roughness: .36, clearcoat: .55, clearcoatRoughness: .25 }, true);

  // ---------- 자세 ----------
  //   값: 몸 [숙임x, 비틀기y, 기울기z], 머리 [x, y, z], 팔 [x, z벌림], 다리 [x, z벌림], up 높이, roll 온몸 눕기
  const S = Math.sin, C = Math.cos;
  const POSE = {
    idle: (t) => ({ b: [0, 0, 0], h: [S(t * 1.7) * .03, S(t * .7) * .12, S(t * .9) * .03], aL: [S(t * 2) * .06, .52], aR: [S(t * 2 + 1) * .06, .52], sq: S(t * 2.6) * .012, tl: S(t * 2.2) * .35 }),
    run: (t, o) => { const f = o.f != null ? o.f : t * (o.v || 11), s = S(f); return { b: [.2, s * .14, 0], h: [-.1, -s * .08, 0], aL: [-.35 + s * 1.15, .3], aR: [-.35 - s * 1.15, .3], lL: [-s * 1.05, .02], lR: [s * 1.05, .02], up: Math.abs(C(f)) * .065, tl: S(f) * .5 }; },
    walk: (t, o) => { const f = t * (o.v || 7), s = S(f); return { b: [.04, s * .07, s * .04], aL: [s * .6, .3], aR: [-s * .6, .3], lL: [-s * .6, 0], lR: [s * .6, 0], up: Math.abs(C(f)) * .028, tl: s * .3 }; },
    cheer: (t) => { const s = Math.abs(S(t * 7)); return { b: [-.08, S(t * 3.5) * .1, 0], h: [-.16, 0, S(t * 7) * .08], aL: [-2.75 + S(t * 14) * .16, .5], aR: [-2.75 - S(t * 14) * .16, .5], lL: [.0, .12 + s * .14], lR: [.0, .12 + s * .14], up: s * .17, tl: S(t * 9) * .5 }; },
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
  //   D3.char('bukang' | {...KIND 값 덮어쓰기, kind}, { chest, back, hat, jersey … })
  //   lo: 멀리 여러 명 있을 때 쓰는 가벼운 모양
  D3.char = (kind, over = {}, { lo = 0 } = {}) => {
    const K = { ...(typeof kind === 'string' ? KIND[kind] || KIND.kid : kind), ...over }, key = JSON.stringify(K) + lo; LO = lo; const t = template(K, key); LO = 0; const g = new T.Group(), roll = new T.Group(), J = {}; g.add(roll); g.K = K; g.J = J;
    const mk = (n, x, y, z, par) => { const j = J[n] = new T.Group(); j.position.set(x, y, z); par.add(j); return j; };
    const body = mk('body', 0, 0, 0, roll), torso = J.torso = body; mk('head', 0, Y.neck, 0, body); mk('armL', .19, Y.sh, 0, body); mk('armR', -.19, Y.sh, 0, body); mk('legL', .098, Y.hip, 0, roll); mk('legR', -.098, Y.hip, 0, roll); mk('tail', 0, .19, -.17, body);
    const sk = new T.Skeleton(JOINT.map(j => J[j]), JOINT.map(() => new T.Matrix4())); t.forEach((q, i) => { if (!q) return; const m = new T.SkinnedMesh(q, bodyMat(i)); m.castShadow = m.receiveShadow = true; m.boundingSphere = q.boundingSphere; m.bind(sk, new T.Matrix4()); g.add(m); });
    const h = K.head || 1, HY = Y.head - Y.neck;
    // 얼굴 · 로고 · 글자
    const eyes = new T.Mesh(patch(.98, .62, .13), decal(`e_${K.kind}_open`, eyesTex(K, 'open'))); eyes.position.set(0, HY, 0); eyes.scale.set(.3 * h * 1.012, .268 * h * 1.012, .275 * h * 1.012); eyes.renderOrder = 3; J.head.add(eyes);
    const mz = K.muzzle ? [.245, .135, .208, -.118, .085] : [.29, .2, .268, -.1, .008], mouth = new T.Mesh(K.muzzle ? patch(1.02, .95, .02) : patch(.8, .8, .1), decal(`m_${K.kind}_smile`, mouthTex(K, 'smile'))); mouth.position.set(0, HY + mz[3] * h, mz[4] * h); mouth.scale.set(mz[0] * h * 1.015, mz[1] * h * 1.02, mz[2] * h * 1.015); mouth.renderOrder = 3; J.head.add(mouth);
    if (K.logo) { const l = new T.Mesh(patch(.36, .4, -.56), decal('lg' + K.logo.join(), logoTex(...K.logo))); l.position.set(0, HY + .098, K.hat === 'cap' ? -.01 : -.008); const lk = K.hat === 'cap' ? .994 : 1.012; l.scale.set(.3 * h * 1.075 * lk, .268 * h * .98 * lk, .275 * h * 1.12 * lk * (K.hat === 'cap' ? 1.004 : 1)); l.renderOrder = 3; J.head.add(l); }
    const lab = (txt, ph) => { const pts = [[.236, .17], [.237, .23], [.229, .29], [.212, .365]].map(p => new T.Vector2(p[0] * 1.004, p[1])), m = new T.Mesh(G('c_lab', () => new T.LatheGeometry(new T.SplineCurve(pts).getPoints(12), 24, -.95, 1.9)), decal('tx' + txt.join(), textTex(...txt), .7)); m.scale.z = .86; m.rotation.y = ph; m.renderOrder = 3; body.add(m); return m; };
    if (K.chest) lab(K.chest, 0); if (K.back) lab(K.back, PI);
    let cur = 'idle', opt = {}, tm = Math.random() * 6, face = '', st = null, blink = 2 + Math.random() * 3;
    g.face = (e, m) => { const k = e + '|' + (m || ''); if (k === face) return g; face = k; eyes.material = decal(`e_${K.kind}_${e}`, eyesTex(K, e)); if (m) mouth.material = decal(`m_${K.kind}_${m}`, mouthTex(K, m)); g.eye = e; return g; };
    const FACE = { dive: ['angry', 'grin'], sad: ['sad', 'sad'], hit: ['x', 'o'], cheer: ['happy', 'smile'], think: ['open', 'flat'], pitch: ['angry', 'grin'], swing: ['angry', 'grin'], ready: ['open', 'smile'] };
    g.play = (n, o) => { if (o) opt = o; else if (n !== cur) opt = {}; if (n === cur) return g; cur = n; if (!g.lockFace) { const f = FACE[n] || ['open', 'smile']; g.face(f[0], f[1]); } return g; };
    Object.defineProperty(g, 'now', { get: () => cur });
    g.hold = (ob, hand = 'R') => { const j = J['arm' + hand], s = new T.Group(); s.position.set(0, -.215, .02); s.add(ob); j.add(s); return s; };   // 손에 쥐기 (단위: 키 1)
    // 휘는 팔: g.flex() 하면 팔꿈치가 굽는 팔로 바뀜. g.reach = { R: [손 x,y,z, 팔꿈치 x,y,z], L: … } (몸 자리, 키 = 1). 손이 얼굴 · 모자에 닿는 자세에
    g.flex = () => {
      if (g.fx) return g; J.armL.scale.setScalar(.001); J.armR.scale.setScalar(.001); const cl = D3.mat('ch_sl' + K.sleeve, { color: K.sleeve, roughness: .72, side: T.DoubleSide }), sk2 = D3.mat('ch_lm' + K.limb, { color: K.limb, roughness: .36, clearcoat: .55, clearcoatRoughness: .25 }, true), N = 16, M = 14;
      const tube = m => { const q = new T.BufferGeometry(), n = (N + 1) * (M + 1), ix = []; q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } q.setIndex(ix); const o = new T.Mesh(q, m); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; body.add(o); return o; };
      const v = () => new T.Vector3(), A = v(), E = v(), H = v(), P = v(), D = v(), U = v(), W = v(), X = v();
      const draw = (o, t0, t1, rad) => { const p = o.geometry.attributes.position, nn = o.geometry.attributes.normal; let i = 0; W.set(0, 0, 1); for (let a = 0; a <= N; a++) { const k = a / N, t = t0 + (t1 - t0) * k, u = 1 - t; P.set(0, 0, 0).addScaledVector(A, u * u).addScaledVector(E, 2 * u * t).addScaledVector(H, t * t); D.set(0, 0, 0).addScaledVector(A, -2 * u).addScaledVector(E, 2 * u - 2 * t).addScaledVector(H, 2 * t).normalize(); U.crossVectors(W, D).normalize(); W.crossVectors(D, U).normalize(); const r = rad(k); for (let j = 0; j <= M; j++, i++) { const an = j / M * PI * 2, c = Math.cos(an), s = Math.sin(an); X.set(0, 0, 0).addScaledVector(U, c).addScaledVector(W, s); p.setXYZ(i, P.x + X.x * r, P.y + X.y * r, P.z + X.z * r); nn.setXYZ(i, X.x, X.y, X.z); } } p.needsUpdate = nn.needsUpdate = true; };
      g.fx = { R: null, L: null }; for (const [h, s] of [['R', -1], ['L', 1]]) { const f = g.fx[h] = { limb: tube(sk2), slv: tube(cl), c: null }, hand = f.hand = new T.Group(), sh = D3.mesh(SPL(), cl, s * .178, Y.sh, 0); sh.scale.set(.078, .078, .075); body.add(sh); const m1 = D3.mesh(SPL(), sk2), m2 = D3.mesh(SPL(), sk2, -s * .04, .03, .03); m1.scale.set(.062, .075, .056); m2.scale.set(.026, .036, .028); hand.add(m1, m2); body.add(hand);
        f.go = (q, dt) => { if (!f.c) f.c = q.slice(); for (let i = 0; i < 6; i++) f.c[i] = dt ? D3.damp(f.c[i], q[i], 22, dt) : q[i]; const c = f.c; A.set(s * .178, Y.sh, 0); H.set(c[0], c[1], c[2]); E.set(c[3], c[4], c[5]); draw(f.limb, .1, 1, k => .052 + .006 * k); draw(f.slv, 0, .4, k => .074 + .014 * k); hand.position.copy(H); D.copy(H).sub(E).normalize(); hand.quaternion.setFromUnitVectors(U.set(0, 1, 0), D); }; }
      return g;
    };
    g.snap = () => { st = null; g.tick(0); return g; };
    g.tick = dt => {
      tm += dt * (opt.rate || 1); const p = (POSE[cur] || POSE.idle)(tm, opt), q = { b: p.b || Z, h: p.h || Z, aL: p.aL || ZA, aR: p.aR || ZA, lL: p.lL || ZL, lR: p.lR || ZL, up: p.up || 0, sq: p.sq || 0, roll: p.roll || 0, tl: p.tl || 0 };
      const fast = cur === 'pitch' || cur === 'swing' ? 40 : opt.f != null ? 30 : 16, f = (a, b) => st ? D3.damp(a, b, fast, dt) : b; const o = st || (st = { b: [0, 0, 0], h: [0, 0, 0], aL: [0, .5], aR: [0, .5], lL: [0, 0], lR: [0, 0], up: 0, sq: 0, roll: 0, tl: 0, z: 1 }); const z = o.z; if (z) { st = null; o.z = 0; }
      for (const k in q) { if (Array.isArray(q[k])) for (let i = 0; i < q[k].length; i++) o[k][i] = f(o[k][i], q[k][i]); else o[k] = f(o[k], q[k]); } st = o;
      body.rotation.set(o.b[0], o.b[1], o.b[2]); J.head.rotation.set(o.h[0] + (g.look ? g.look[0] : 0), o.h[1] + (g.look ? g.look[1] : 0), o.h[2]);
      J.armL.rotation.set(o.aL[0], 0, o.aL[1]); J.armR.rotation.set(o.aR[0], 0, -o.aR[1]); J.legL.rotation.set(o.lL[0], 0, o.lL[1]); J.legR.rotation.set(o.lR[0], 0, -o.lR[1]); J.tail.rotation.y = o.tl + (K.tail === 'puff' || K.tail === 'curl' ? 0 : -.75);
      if (g.fx) for (const h of ['R', 'L']) { const r = (g.reach || {})[h], s = h === 'R' ? -1 : 1; g.fx[h].go(r || [s * .335, .235 + S(tm * 2 + s) * .008, .05, s * .315, .37, .01], z ? 0 : dt); }
      roll.position.y = o.up; roll.rotation.x = o.roll; body.scale.set(1 - o.sq * .6, 1 + o.sq, 1 - o.sq * .6);
      blink -= dt; if (g.eye === 'open' || (!face && cur === 'idle')) { if (blink < 0) { eyes.material = decal(`e_${K.kind}_sleep`, eyesTex(K, 'sleep')); if (blink < -.12) { eyes.material = decal(`e_${K.kind}_open`, eyesTex(K, 'open')); blink = 2 + Math.random() * 4; } } }
    };
    g.play('idle'); g.face('open', 'smile'); g.tick(0); return g;
  };
})();
