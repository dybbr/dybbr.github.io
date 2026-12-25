// ==========================================================
// 🧩 3D 부품 (stat3d/parts.js) — 여러 장면이 같이 쓰는 것
//   작은 선수(한 번에 수십 명) · 실사 타자/투수 · 타구 길 · 착지 고리 · 시상대 · 트로피 · 꽃가루 · 빛기둥
// ==========================================================
(function () {
    'use strict';
    const { T, V, D2R, clamp, lerp, polar, rng, canvas, M, FONT } = S3E;
    const RED = '#c8102e', TEAM = { jersey: RED, sleeve: '#111111', pants: '#eceef2', helmet: '#0c0c10', number: '#ffffff', numberEdge: '#111111' };
    const lum = hex => { const c = new T.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };

    // ======================================================================
    // 파일 불러오기 (한 번 받은 것은 다시 안 받음)
    // ======================================================================
    class Kit {
        constructor(base) { this.base = base; this.hr = base + 'games/hr3d/'; this.c = {}; }
        once(k, f) { return this.c[k] || (this.c[k] = f().catch(e => { delete this.c[k]; throw e; })); }
        json(u) { return fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }
        font() { return this.once('font', async () => { try { if (![...document.fonts].some(f => f.family === 'HR3Game')) { const f = new FontFace('HR3Game', `url(${this.hr}assets/russo-one-latin.woff2)`); await f.load(); document.fonts.add(f); } } catch (e) {} }); }
        batter() { return this.once('bat', async () => { const [g, m] = await Promise.all([HR3R.load(this.hr + 'assets/batter.glb?v=3'), this.json(this.hr + 'assets/mocap.json?v=1').catch(() => null)]); if (m) HR3R.setMocap(m); return g; }); }
        pitcher() { return this.once('pit', async () => { const [g, gl] = await Promise.all([HR3R.load(this.hr + 'assets/pitcher.glb?v=3'), HR3R.load(this.hr + 'assets/glove.glb?v=1').catch(() => null)]); if (gl) HR3R.setGlove(gl); return g; }); }
        // 실사 타자 (자기 등번호 · 좌타면 거울처럼). 옷 색은 학년 색
        async hero(p, color) { const g = await this.batter(), b = new HR3R.Batter(g, { look: 'real', C: colors(color), no: +p.no > 0 ? p.no : '', hand: p.hand === 'L' ? 'L' : 'R' }); b.lag = 0.07; tint(b, color); b.pose('stance', 0); return b; }
        async mound(p, color) { const g = await this.pitcher(), b = new HR3R.Pitcher(g, { look: 'real', C: colors(color), no: +p.no > 0 ? p.no : '', hand: p.hand === 'L' ? 'L' : 'R' }); tint(b, color); b.idle(0); return b; }
        async stander(p, color, at) { const [g, bt] = await Promise.all([this.pitcher(), this.batter()]), f = new HR3R.Fielder(g, { look: 'real', C: colors(color), no: +p.no > 0 ? p.no : '', hand: 'R', clips: bt.animations, at: at || V(0, 0, 0) }); tint(f, color); f.setNumber(+p.no > 0 ? p.no : ''); return f; }
        figure() {
            return this.once('fig', async () => {
                const [buf, tex] = await Promise.all([fetch(this.base + 'stat3d/assets/figure.bin?v=1').then(r => { if (!r.ok) throw new Error('figure'); return r.arrayBuffer(); }), new Promise((ok, no) => new T.TextureLoader().load(this.base + 'stat3d/assets/figure.webp?v=1', ok, undefined, no)), T.MeshoptDecoder.ready]);
                const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o0 = 4 + n;
                const get = k => { const b = meta.buf[k], out = new Uint8Array(b.c * b.s); T.MeshoptDecoder.decodeGltfBuffer(out, b.c, b.s, new Uint8Array(buf, o0 + b.o, b.b), k === 'index' ? 'TRIANGLES' : 'ATTRIBUTES'); return { Uint16Array, Int8Array }[b.t] === Int8Array ? new Int8Array(out.buffer) : new Uint16Array(out.buffer); };
                const pos = k => { const q = get(k), b = meta.buf[k], f = new Float32Array(meta.v * 3); for (let i = 0; i < meta.v; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = b.min[c] + (b.max[c] - b.min[c]) * q[i * 4 + c] / 16383; return new T.BufferAttribute(f, 3); };
                const nor = k => { const q = get(k), f = new Float32Array(meta.v * 3); for (let i = 0; i < meta.v; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = q[i * 4 + c] / 127; return new T.BufferAttribute(f, 3); };
                const uq = get('uv'), uv = new Float32Array(meta.v * 2); for (let i = 0; i < uv.length; i++) uv[i] = uq[i] / 65535;
                const index = new T.BufferAttribute(get('index'), 1), rest = pos('rest'), uva = new T.BufferAttribute(uv, 2), geo = {};
                for (const k of meta.poses) { const g = geo[k] = new T.BufferGeometry(); g.setIndex(index); g.setAttribute('position', pos('p_' + k)); g.setAttribute('normal', nor('n_' + k)); g.setAttribute('uv', uva); g.setAttribute('rest', rest); }
                tex.flipY = meta.flipY; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true; tex.userData.keep = true; return { geo, tex, num: meta.num };
            });
        }
    }
    function colors(col) { const j = col || RED, w = lum(j) > 0.5; return Object.assign({}, TEAM, { jersey: j, number: w ? RED : '#ffffff', numberEdge: w ? '#ffffff' : '#111111' }); }
    // 빨간 유니폼 · 모자 천만 다른 색으로 (피부 · 바지 · 검정 소매는 그대로)
    const TINT = `{ vec3 c0 = diffuseColor.rgb; float rt = max(c0.g, c0.b) / max(c0.r, 1e-3), mk = (1.0 - smoothstep(0.16, 0.30, rt)) * smoothstep(0.02, 0.07, c0.r); diffuseColor.rgb = mix(c0, JC * clamp(0.32 + c0.r * 1.45, 0.25, 1.25), mk); }`;
    function tint(pl, col) {
        if (!col || col.toLowerCase() === RED || !pl.skin) return; const m = pl.skin.material = pl.skin.material.clone(), U = { uJ: { value: new T.Color(col) } }; pl.uJ = U.uJ.value;
        m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uJ;').replace('#include <map_fragment>', '#include <map_fragment>\n' + TINT.replace('JC', 'uJ')); }; m.customProgramCacheKey = () => 's3-tint';
    }

    // ======================================================================
    // 작은 선수 여러 명 (한 자세 = 한 번에 그림)
    //   list: [{ x, y, z, yaw, s(크기), pose: stand|hips|cheer|fist, no, col, d, ph(흔들리는 때 — 모두 같으면 한 몸처럼 뜀) }]
    // ======================================================================
    //   o.dim: 전체 밝기(0~1) — 어두운 객석처럼 뒷모습만 보일 때
    function team(fig, list, o) {
        const g = new T.Group(), G = 8, c = canvas(1024, 1024), x = c.getContext('2d'), cell = 1024 / G, seen = {}; let n = 0;
        const slot = (no, col) => { const w = lum(col) > 0.5, k = no + (w ? 'w' : 'd'); if (!(+no > 0)) return -1; if (seen[k] != null) return seen[k]; if (n >= G * G) return -1; const i = n++, X = (i % G) * cell, Y = Math.floor(i / G) * cell, s = String(no); x.save(); x.beginPath(); x.rect(X, Y, cell, cell); x.clip(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 ${cell * (s.length > 1 ? 0.72 : 0.84)}px ${FONT}`; x.lineJoin = 'round'; x.lineWidth = cell * 0.08; x.strokeStyle = w ? '#ffffff' : '#111'; x.strokeText(s, X + cell / 2, Y + cell * 0.54, cell * 0.9); x.fillStyle = w ? RED : '#fff'; x.fillText(s, X + cell / 2, Y + cell * 0.54, cell * 0.9); x.restore(); return (seen[k] = i); };
        const U = { tNo: { value: null }, uT: { value: 0 }, uDim: { value: o && o.dim != null ? o.dim : 1 } }, N = fig.num, sets = {}, m4 = new T.Matrix4(), q = new T.Quaternion(), up = V(0, 1, 0);
        const mat = new T.MeshStandardMaterial({ map: fig.tex, roughness: 0.9, metalness: 0, envMapIntensity: 0.6 });
        mat.onBeforeCompile = sh => {
            Object.assign(sh.uniforms, U);
            sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest, iCol; attribute vec3 iNo; varying vec3 vR, vC, vN3; uniform float uT;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = rest; vC = iCol; vN3 = iNo; { float ph = iNo.z; transformed.x += sin(uT * 1.3 + ph) * 0.012 * position.y; transformed.y += iNo.y > 0.5 ? abs(sin(uT * 4.6 + ph)) * 0.14 : sin(uT * 1.9 + ph) * 0.004 * position.y; }');
            sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR, vC, vN3; uniform sampler2D tNo; uniform float uDim;')
                .replace('#include <map_fragment>', '#include <map_fragment>\n' + TINT.replace('JC', 'vC') + `
if (vN3.x > -0.5) { vec2 u = vR.z < 0.0 ? vec2(-(vR.x - ${N.back.x.toFixed(4)}) / ${N.back.w.toFixed(4)}, (vR.y - ${N.back.y.toFixed(4)}) / ${N.back.h.toFixed(4)}) : vec2((vR.x - ${N.front.x.toFixed(4)}) / ${N.front.w.toFixed(4)}, (vR.y - ${N.front.y.toFixed(4)}) / ${N.front.h.toFixed(4)}); u += 0.5;
  if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) { float ix = mod(vN3.x + 0.5, ${G}.0) - 0.5, iy = floor((vN3.x + 0.5) / ${G}.0); vec4 nn = texture2D(tNo, vec2((ix + u.x) / ${G}.0, 1.0 - (iy + 1.0 - u.y) / ${G}.0)); diffuseColor.rgb = mix(diffuseColor.rgb, nn.rgb, nn.a); } }
diffuseColor.rgb *= uDim;`);
        };
        mat.customProgramCacheKey = () => 's3-fig';
        list.forEach((e, i) => { const k = fig.geo[e.pose] ? e.pose : 'stand'; (sets[k] = sets[k] || []).push(i); });
        const put = [];
        for (const k in sets) {
            const L = sets[k], geo = fig.geo[k].clone(); geo.index = fig.geo[k].index; const im = new T.InstancedMesh(geo, mat, L.length), col = new Float32Array(L.length * 3), no = new Float32Array(L.length * 3), cc = new T.Color();
            L.forEach((i, j) => { const e = list[i]; cc.set(e.col || RED).toArray(col, j * 3); no[j * 3] = slot(e.no, e.col || RED); no[j * 3 + 1] = k === 'cheer' || k === 'fist' ? (e.hop === false ? 0 : 1) : 0; no[j * 3 + 2] = e.ph == null ? (i * 2.399) % 6.28 : e.ph; put[i] = [im, j]; });
            geo.setAttribute('iCol', new T.InstancedBufferAttribute(col, 3)); geo.setAttribute('iNo', new T.InstancedBufferAttribute(no, 3)); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im);
        }
        const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; U.tNo.value = tex;
        const place = i => { const e = list[i], [im, j] = put[i]; q.setFromAxisAngle(up, e.yaw || 0); const s = e.s == null ? 1 : e.s; m4.compose(V(e.x || 0, e.y || 0, e.z || 0), q, V(s, s, s)); im.setMatrixAt(j, m4); im.instanceMatrix.needsUpdate = true; };
        list.forEach((e, i) => place(i)); g.userData.free = () => tex.dispose();
        return { g, list, place, paint(i, col) { const [im, j] = put[i]; new T.Color(col).toArray(im.geometry.attributes.iCol.array, j * 3); im.geometry.attributes.iCol.needsUpdate = true; }, update(t) { U.uT.value = t; } };
    }

    // ======================================================================
    // 타구 길 — 방향과 결과는 기록 그대로, 높이 · 거리는 결과마다 정한 대표 모양
    // ======================================================================
    const PHI = { 투: 0, 포: 0, 1: 37, 2: 14, 유: -14, 3: -37, 좌: -30, 좌중: -16, 중: 0, 우중: 16, 우: 30 }, INF = { 투: 17, 포: 2.4, 1: 27, 2: 37, 유: 37, 3: 27 };
    //   b: { k 결과, d 방향, w 월(키 넘김), n 선상, dup 같은 자리 몇 번째 } → { pts:[Vector3], land:[x,z], T 시간, hop 착지 순서 }
    function flight(b) {
        const F = S3E.FIELD, k = b.k, inf = INF[b.d] != null, j = b.dup || 0, spread = (j % 2 ? 1 : -1) * Math.ceil(j / 2); let phi = PHI[b.d] == null ? 0 : PHI[b.d];
        if (b.n) phi = phi < 0 || b.d === '3' ? -42.6 : 42.6; const foul = k === 'FF'; if (foul) phi = b.d === '포' ? 176 : phi === 0 ? (j % 2 ? 60 : -60) : Math.sign(phi) * (inf ? 66 : 54);
        phi += spread * (b.n ? 0.6 : inf ? 2.1 : 2.6); const fence = HR3P.fenceDist(F, clamp(phi, -45, 45)); let R, H, roll = 0, hops = 3, y1 = 0.05; const jr = (j % 3) * 1.4;
        const bunt = k === 'BH' || k === 'BO' || k === 'SH';
        if (bunt) { R = 2.2; H = 0.5; roll = (b.d === '포' ? 2 : 9) + jr; hops = 2; }
        else if (k === 'HR') { R = fence + 7 + (b.w ? 8 : 0) + jr * 2.2; H = 27 + jr * 1.6; y1 = F.wall + (R - fence) * F.standSlope; hops = 0; }
        else if (k === 'IHR') { R = fence - 14; H = 19; roll = 12; }
        else if (k === 'H3') { R = fence - 17 + jr; H = 15 + jr; roll = 15 - jr; }
        else if (k === 'H2') { R = (b.w ? fence - 20 : 74) + jr; H = b.w ? 17 : 11 + jr; roll = b.n ? 24 : 17; }
        else if (k === 'IH') { R = 6; H = 0.9; roll = (INF[b.d] || 30) - 3 + jr; hops = 5; }
        else if (k === 'H1' || k === 'E' || k === 'FC') { if (inf) { R = k === 'H1' ? (INF[b.d] || 30) + 4 : 7; H = k === 'H1' ? 3.2 : 0.9; roll = k === 'H1' ? 26 : (INF[b.d] || 27) - 7; hops = k === 'H1' ? 4 : 5; } else { R = 52 + jr * 1.5 + (b.w ? 14 : 0); H = 7.5 + jr; roll = k === 'E' ? 18 : 15; } }
        else if (k === 'GO' || k === 'DP') { R = 5; H = 0.8; roll = Math.max(1, (INF[b.d] || (inf ? 30 : 58)) - 5) + jr * 0.4; hops = 5; }
        else if (k === 'LO') { R = (INF[b.d] || 72) + jr * 0.5; H = inf ? 2.6 : 5; y1 = 1.3; hops = 0; }
        else { R = foul ? (b.d === '포' ? 11 : inf ? 24 : 62) : (INF[b.d] ? INF[b.d] + 1 : 78 + (b.w ? 8 : 0)) + jr; H = inf ? 19 : 23 + jr; y1 = 1.6; hops = 0; }   // 뜬공 · 파울뜬공 · 희생플라이
        const pts = [], [ux, uz] = polar(1, phi), y0 = 0.95, K = 0.62, den = 1 - Math.exp(-K), n1 = H > 3 ? 30 : 14, bend = spread * 0.012; let tt = 2 * Math.sqrt(2 * Math.max(H, 0.4) / 9.81) * 0.92; const time = [];
        const at = (r, y) => { const a = r / 100 * bend * 40 * D2R * (H > 3 ? 1 : 0), c = Math.cos(a), s = Math.sin(a); pts.push(V((ux * c - uz * s) * r, Math.max(0.05, y), (ux * s + uz * c) * r)); };
        for (let i = 0; i <= n1; i++) { const t = i / n1; at(R * (1 - Math.exp(-K * t)) / den, 4 * H * t * (1 - t) + lerp(y0, y1, t)); time.push(tt * t); }
        const land = pts[pts.length - 1].clone(); let r = R, h = Math.min(H * 0.16, 2.2) + 0.25, L = roll * 0.42, tb = tt;
        for (let q = 0; q < hops && roll > 0; q++) { const len = q === hops - 1 ? R + roll - r : Math.min(L, R + roll - r); for (let i = 1; i <= 6; i++) { const t = i / 6; at(r + len * t, 4 * h * t * (1 - t) + 0.05); time.push(tb + (0.25 + len / 26) * t); } tb += 0.25 + len / 26; r += len; h *= 0.36; L *= 0.55; if (r >= R + roll - 0.05) break; }
        return { pts, time, land, T: time[time.length - 1], tl: tt, phi, R, H, end: pts[pts.length - 1].clone() };
    }
    // 시간 t 에 공이 있는 곳
    function along(f, t, out) { const a = f.time; if (t <= 0) return out.copy(f.pts[0]); if (t >= f.T) return out.copy(f.end); let i = 1; while (a[i] < t) i++; return out.lerpVectors(f.pts[i - 1], f.pts[i], (t - a[i - 1]) / (a[i] - a[i - 1] || 1)); }

    // 빛나는 띠 여러 개 (한 번에 그림): list = [{ pts, col, w 굵기 px, t0 시작 시각, T 걸리는 시간, k 밝기 }]
    function ribbons(list, o) {
        o = Object.assign({ soft: 1, add: true, flat: false }, o); let nv = 0, ni = 0; for (const e of list) { nv += e.pts.length * 2; ni += (e.pts.length - 1) * 6; }
        const P = new Float32Array(nv * 3), D = new Float32Array(nv * 3), A = new Float32Array(nv * 4), C = new Float32Array(nv * 3), S = new Float32Array(nv * 3), I = new Uint32Array(ni); let v = 0, q = 0; const cc = new T.Color(), d = V(0, 0, 0);
        list.forEach((e, id) => {
            const n = e.pts.length; e.v0 = v; e.n = n; cc.set(e.col); let L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + e.pts[i].distanceTo(e.pts[i - 1])); const Lt = L[n - 1] || 1;
            for (let i = 0; i < n; i++) { d.copy(e.pts[Math.min(n - 1, i + 1)]).sub(e.pts[Math.max(0, i - 1)]); if (d.lengthSq() < 1e-9) d.set(0, 0, -1); d.normalize(); const u = e.time ? e.time[i] / e.time[n - 1] : L[i] / Lt; for (const s of [-1, 1]) { P.set([e.pts[i].x, o.flat ? 0.045 : e.pts[i].y, e.pts[i].z], v * 3); D.set([d.x, o.flat ? 0 : d.y, d.z], v * 3); A.set([s, u, e.t0 || 0, e.T || 1], v * 4); C.set([cc.r, cc.g, cc.b], v * 3); S.set([e.w || 5, e.k == null ? 1 : e.k, 1], v * 3); v++; } if (i) { const b = v - 4; I.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], q); q += 6; } }
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('dir', new T.BufferAttribute(D, 3)); g.setAttribute('a', new T.BufferAttribute(A, 4)); g.setAttribute('col', new T.BufferAttribute(C, 3)); const st = new T.BufferAttribute(S, 3); g.setAttribute('st', st); g.setIndex(new T.BufferAttribute(I, 1));
        const many = o.add && list.length > 14, m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: many ? T.CustomBlending : o.add ? T.AdditiveBlending : T.NormalBlending, blendEquation: many ? T.MaxEquation : T.AddEquation, blendSrc: many ? T.OneFactor : T.SrcAlphaFactor, blendDst: many ? T.OneFactor : T.OneMinusSrcAlphaFactor, side: T.DoubleSide, uniforms: { uT: { value: 1e9 }, mxw: { value: o.mxw || 2.6 }, res: { value: new T.Vector2(400, 800) }, op: { value: 1 }, soft: { value: o.soft }, near: { value: o.near == null ? clamp(4 / list.length, 0.01, 0.6) : o.near }, fade: { value: clamp(0.18 + list.length / 420, 0.2, 0.62) }, ref: { value: o.ref || 60 } },
            vertexShader: `attribute vec3 dir, col, st; attribute vec4 a; uniform vec2 res; uniform float ref, mxw; varying vec3 vC; varying vec4 vA; varying vec2 vS;
                void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0), q = projectionMatrix * modelViewMatrix * vec4(position + dir * 0.05, 1.0); vec2 s = q.xy / q.w - p.xy / p.w; s.x *= res.x / res.y; float l = length(s); s = l > 1e-7 ? s / l : vec2(1.0, 0.0); vec2 n = vec2(-s.y, s.x);
                  float px = st.x * clamp(pow(ref / max(p.w, 0.01), 0.55), 0.45, mxw); n.x /= res.x / res.y; p.xy += n * a.x * px / res.y * 2.0 * p.w; vC = col; vA = a; vS = st.yz; gl_Position = p; }`,
            fragmentShader: `uniform float uT, op, soft, near, fade; varying vec3 vC; varying vec4 vA; varying vec2 vS;
                void main(){ float pr = (uT - vA.z) / vA.w, u = vA.y; if (u > pr || vS.y < 0.01) discard; float d = abs(vA.x), core = 1.0 - smoothstep(0.12, 0.42, d), gl = pow(1.0 - d, 2.2) * soft; float hd = pr < 1.6 ? exp(-max(0.0, min(pr, 1.0) - u) * 14.0) * (1.0 - smoothstep(1.0, 1.6, pr)) : 0.0;
                  float al = (core * 0.95 + gl * 0.38) * (near + (1.0 - near) * smoothstep(0.0, fade, u)) * vS.y; vec3 c = mix(vC, vec3(1.0), core * 0.10 + hd * 0.6) * (vS.x * (1.0 + hd * 2.4)); gl_FragColor = ${many ? 'vec4(c * al * op, 1.0)' : 'vec4(c, al * op)'}; }` });
        const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = o.order || 5;
        return { mesh, m, list, on(i, v2, k, w) { const e = list[i]; for (let j = e.v0; j < e.v0 + e.n * 2; j++) { if (v2 != null) S[j * 3 + 2] = v2; if (k != null) S[j * 3 + 1] = k; if (w != null) S[j * 3] = w; } st.needsUpdate = true; }, res(w, h) { m.uniforms.res.value.set(w, h); }, time(t) { m.uniforms.uT.value = t; } };
    }

    // 착지 고리: 땅에 붙은 동그라미. 고리 수 = 루타 수(홈런 4), 0 이면 점(아웃)
    function marks(list) {
        const n = Math.max(1, list.length), g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), pos = new Float32Array(n * 4), col = new Float32Array(n * 3), inf = new Float32Array(n * 3), c = new T.Color(); g.instanceCount = list.length;
        list.forEach((e, i) => { pos.set([e.p.x, e.p.y, e.p.z, e.s || 2.4], i * 4); c.set(e.col).toArray(col, i * 3); inf.set([e.n || 0, e.t0 || 0, 1], i * 3); });
        const at = new T.InstancedBufferAttribute(inf, 3), ps = new T.InstancedBufferAttribute(pos, 4); g.setAttribute('ip', ps); g.setAttribute('ic', new T.InstancedBufferAttribute(col, 3)); g.setAttribute('ii', at);
        const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uT: { value: 1e9 }, pul: { value: 0 }, sel: { value: -1 } },
            vertexShader: `attribute vec4 ip; attribute vec3 ic, ii; uniform float uT, sel; varying vec2 q; varying vec3 vc; varying vec3 vi; varying float age, vs; void main(){ q = uv * 2.0 - 1.0; vc = ic; vi = ii; age = uT - ii.y; vs = abs(float(gl_InstanceID) - sel) < 0.5 ? 1.0 : 0.0; float s = ip.w * (age < 0.0 ? 0.0 : 1.0 + 0.9 * exp(-age * 4.0)) * (1.0 + vs * 0.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(ip.xyz + position * s + vec3(0.0, 0.07, 0.0), 1.0); }`,
            fragmentShader: `uniform float pul; varying vec2 q; varying vec3 vc, vi; varying float age, vs; void main(){ if (vi.z < 0.01) discard; float r = length(q); if (r > 1.0) discard; float a = 0.0, w = fwidth(r) * 1.2 + 0.012;
                if (vi.x < 0.5) { a = 1.0 - smoothstep(0.26, 0.26 + w * 2.0, r); a = max(a * 0.85, (1.0 - smoothstep(0.0, 0.9, r)) * 0.25); }
                else { float N = vi.x; for (float i = 0.0; i < 4.0; i++) { if (i >= N) break; float R = 0.92 - i * 0.215; a = max(a, 1.0 - smoothstep(0.035, 0.035 + w, abs(r - R))); } a = max(a, 1.0 - smoothstep(0.07, 0.07 + w * 2.0, r)); a = max(a, (1.0 - r) * (0.34 + vs * 0.5)); }
                float f = exp(-max(age, 0.0) * 3.0) + vs * (0.5 + 0.5 * pul); gl_FragColor = vec4(mix(vc, vec3(1.0), f * 0.35) * (1.25 + f * 2.2), a * vi.z); }` });
        const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4;
        return { mesh, m, on(i, v) { inf[i * 3 + 2] = v; at.needsUpdate = true; }, time(t) { m.uniforms.uT.value = t; m.uniforms.pul.value = Math.sin(t * 5); }, pick(i) { m.uniforms.sel.value = i; } };
    }

    // 배트가 지나간 자리 (빛나는 부채 모양). push(손잡이 쪽 점, 배트 끝 점)
    class Trail {
        constructor(col, n) { this.n = n || 40; this.L = []; const g = this.g = new T.BufferGeometry(), N = this.n; this.p = new Float32Array(N * 6); this.a = new Float32Array(N * 4); const I = []; for (let i = 1; i < N; i++) { const b = i * 2; I.push(b - 2, b, b - 1, b - 1, b, b + 1); } g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('al', new T.BufferAttribute(this.a, 2)); g.setIndex(I);
            this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(col || '#8fd0ff') } }, vertexShader: 'attribute vec2 al; varying vec2 v; void main(){ v = al; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; varying vec2 v; void main(){ float e = pow(v.y, 3.0); gl_FragColor = vec4(mix(c, vec3(1.0), e * 0.3) * (0.7 + e * 1.1), v.x * v.x * (0.05 + e * 0.5)); }' })); this.m.frustumCulled = false; this.m.renderOrder = 6; }
        push(a, b) { this.L.push([a.clone(), b.clone(), 1]); if (this.L.length > this.n) this.L.shift(); }
        step(dt) { for (const e of this.L) e[2] -= dt * 2.6; this.L = this.L.filter(e => e[2] > 0); const n = this.L.length; for (let i = 0; i < this.n; i++) { const e = this.L[Math.min(i, n - 1)]; if (e) { this.p.set([e[0].x, e[0].y, e[0].z, e[1].x, e[1].y, e[1].z], i * 6); const k = i < n ? e[2] : 0; this.a.set([k, 0, k, 1], i * 4); } } this.g.attributes.position.needsUpdate = this.g.attributes.al.needsUpdate = true; this.g.setDrawRange(0, Math.max(0, n - 1) * 6); }
    }
    // 스윙 한 번: 준비 → 발 들기 → (맞는 순간만 느리게) 스윙 → 제자리. o.hit(맞은 자리), o.end()
    class Swing {
        constructor(b, trail) { this.b = b; this.trail = trail; this.st = 'idle'; this.t = 0; this.slow = 0.34; }
        go(o) { if (this.st !== 'idle') return false; this.o = o || {}; this.st = 'load'; this.t = 0; this.done = false; return true; }
        tip() { const b = this.b, c = b.cur; if (!c) return null; return [b.model.localToWorld(c.K.clone().addScaledVector(c.D, 0.3)), b.model.localToWorld(c.K.clone().addScaledVector(c.D, 0.8))]; }
        snap() { const b = this.b; this.s0 = Object.values(b.bones).map(q => [q, q.quaternion.clone(), q.position.clone()]); this.b0 = [b.bat.position.clone(), b.bat.quaternion.clone()]; }
        step(dt) {
            const b = this.b; b.idleT += dt; const L = b.lag;
            if (this.st === 'idle') b.pose('stance', 0);
            else if (this.st === 'load') { this.t += dt; b.pose('load', this.t); if (this.t > (this.o.load || 0.62)) { this.st = 'swing'; this.t = 0; } }
            else if (this.st === 'swing') { const near = this.t > L * 0.2 && this.t < L + 0.16; this.t += dt * (near ? this.slow * 0.62 : this.t < L ? 0.5 : 0.8); b.pose('swing', this.t); const q = this.tip(); if (q && this.trail && this.t > L * 0.15 && this.t < L + 0.34) this.trail.push(q[0], q[1]); if (!this.done && this.t >= L) { this.done = true; if (this.o.hit) this.o.hit(b.sweetWorld()); } if (this.t > L + (this.o.hold || 0.85)) { this.snap(); this.st = 'back'; this.t = 0; } }
            else { this.t += dt; b.pose('stance', 0); const k = S3E.smooth(this.t / 0.7), q = new T.Quaternion(), v = V(0, 0, 0); if (k < 1) { for (const [o, r, p] of this.s0) { q.copy(o.quaternion); o.quaternion.slerpQuaternions(r, q, k); v.copy(o.position); o.position.lerpVectors(p, v, k); } q.copy(b.bat.quaternion); b.bat.quaternion.slerpQuaternions(this.b0[1], q, k); v.copy(b.bat.position); b.bat.position.lerpVectors(this.b0[0], v, k); } else { this.st = 'idle'; if (this.o.end) this.o.end(); } }
            if (this.trail) this.trail.step(dt);
        }
    }

    // 야구공 (실밥 무늬 그림은 홈런 더비 것)
    function balls(kit, n, r) { const TL = new T.TextureLoader(), m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }); TL.load(kit.hr + 'assets/ball.jpg?v=1', t => { t.colorSpace = T.SRGBColorSpace; m.map = t; m.needsUpdate = true; }, undefined, () => {}); const im = new T.InstancedMesh(new T.SphereGeometry(r || 0.0366, ...(n > 40 ? [12, 8] : [28, 20])), m, n); im.frustumCulled = false; im.castShadow = true; return im; }

    // 빛기둥 (위로 갈수록 옅어지는 원통) · 바닥 빛 고리
    function beam(col, r, h, k) {
        const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(col) }, k: { value: k == null ? 0.7 : k }, t: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 n, w; void main(){ u = uv; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); w = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; uniform float k, t; varying vec2 u; varying vec3 n, w; void main(){ float f = pow(1.0 - u.y, 1.8) * pow(abs(dot(n, w)), 1.6); gl_FragColor = vec4(c, f * k * (0.9 + 0.1 * sin(t * 2.0 + u.x * 25.0))); }' });
        const b = new T.Mesh(new T.CylinderGeometry(r * 1.02, r, h, 40, 1, true), m); b.position.y = h / 2; b.renderOrder = 6; return b;
    }
    function halo(col, r, k, w) { const m = new T.Mesh(new T.RingGeometry(r - (w || r * 0.1), r, 96), M.add(col, k || 1.6, { side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.renderOrder = 4; return m; }
    // 조명탑에서 내려오는 옅은 빛줄기
    function shafts(col, list, k) {
        const g = new T.Group(); for (const [a, b, r] of list) { const d = V(...b).sub(V(...a)), L = d.length(), geo = new T.CylinderGeometry(0.6, r, L, 28, 1, true); geo.translate(0, -L / 2, 0); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, uniforms: { c: { value: new T.Color(col) }, k: { value: k || 0.12 } }, vertexShader: 'varying vec2 u; varying vec3 n, w; void main(){ u = uv; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); w = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 u; varying vec3 n, w; void main(){ float e = pow(abs(dot(n, w)), 2.2); gl_FragColor = vec4(c, e * k * pow(u.y, 1.3) * smoothstep(0.0, 0.25, u.y)); }' });
            const c = new T.Mesh(geo, m); c.position.set(...a); c.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); c.renderOrder = 7; c.frustumCulled = false; g.add(c); } return g;
    }
    // 떠다니는 빛 알갱이
    function dust(col, n, box, size, seed) { const r = rng(seed || 5), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([(r() - 0.5) * box[0], r() * box[1], (r() - 0.5) * box[2]], i * 3); s[i] = r(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('sd', new T.BufferAttribute(s, 1));
        const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new T.Color(col) }, sz: { value: size || 5 }, h: { value: box[1] }, d: { value: 1 } }, vertexShader: 'attribute float sd; uniform float t, sz, h, d; varying float a; void main(){ vec3 p = position; p.y = mod(p.y + t * (0.05 + sd * 0.12), h); p.x += sin(t * 0.4 + sd * 40.0) * 0.25; p.z += cos(t * 0.33 + sd * 60.0) * 0.25; vec4 v = modelViewMatrix * vec4(p, 1.0); a = (0.25 + 0.75 * abs(sin(t * 0.8 + sd * 50.0))) * smoothstep(0.0, 0.12, p.y / h) * (1.0 - smoothstep(0.8, 1.0, p.y / h)); gl_PointSize = clamp(sz * d * (0.5 + sd) * 6.0 / max(-v.z, 0.1), 1.0, 26.0 * d); gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform vec3 c; varying float a; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(c * 1.4, a * pow(max(0.0, 1.0 - r), 2.0) * 0.8); }' });
        const q = new T.Points(g, m); q.frustumCulled = false; q.renderOrder = 8; return { m: q, update(t, dpr) { m.uniforms.t.value = t; m.uniforms.d.value = dpr || 1; } }; }
    // 꽃가루
    function confetti(n, area, h, seed) { const r = rng(seed || 9), g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(0.09, 0.15)), a = new Float32Array(n * 4), c = new Float32Array(n * 3), pal = ['#ffd23f', '#ff4058', '#3d9bff', '#19c9a6', '#ffffff', '#ff7a3d'], k = new T.Color(); g.instanceCount = n; for (let i = 0; i < n; i++) { a.set([(r() - 0.5) * area[0], r(), (r() - 0.5) * area[1], r()], i * 4); k.set(pal[i % pal.length]).toArray(c, i * 3); } g.setAttribute('ia', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('ic', new T.InstancedBufferAttribute(c, 3));
        const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: 0 }, h: { value: h }, k: { value: 1 } }, vertexShader: 'attribute vec4 ia; attribute vec3 ic; uniform float t, h, k; varying vec3 c; varying float l; void main(){ float y = h * (1.0 - fract(ia.y + t * (0.07 + ia.w * 0.05))), p = t * (2.0 + ia.w * 4.0) + ia.w * 40.0; vec3 q = position * k; float s = sin(p), o = cos(p), s2 = sin(p * 0.7), o2 = cos(p * 0.7); q = vec3(q.x, q.y * o, q.y * s); q = vec3(q.x * o2 - q.z * s2, q.y, q.x * s2 + q.z * o2); l = 0.55 + 0.45 * abs(o * o2); c = ic; gl_Position = projectionMatrix * modelViewMatrix * vec4(q + vec3(ia.x + sin(t * 0.8 + ia.w * 30.0) * 0.5, y, ia.z + cos(t * 0.7 + ia.w * 20.0) * 0.5), 1.0); }', fragmentShader: 'varying vec3 c; varying float l; void main(){ gl_FragColor = vec4(c * l, 1.0); }' }); const q = new T.Mesh(g, m); q.frustumCulled = false; return { m: q, update(t) { m.uniforms.t.value = t; }, k(v) { m.uniforms.k.value = v; q.visible = v > 0.01; } }; }

    // 트로피 모양들 (금 · 은 · 동 재질 하나로)
    const lathe = (P, s) => new T.LatheGeometry(P.map(p => new T.Vector2(p[0], p[1])), s || 56);
    function cup(mat, dark) {   // 손잡이 달린 우승컵 (높이 약 1)
        const g = new T.Group(); g.add(new T.Mesh(lathe([[0, 0.34], [0.05, 0.34], [0.045, 0.42], [0.09, 0.45], [0.2, 0.52], [0.28, 0.66], [0.31, 0.84], [0.335, 0.96], [0.35, 0.985], [0.335, 1], [0.3, 0.985], [0.29, 0.86], [0.2, 0.62], [0, 0.55]]), mat), new T.Mesh(lathe([[0, 0.16], [0.17, 0.16], [0.17, 0.19], [0.1, 0.22], [0.05, 0.27], [0.05, 0.345], [0, 0.345]]), mat));
        for (const s of [-1, 1]) { const c = new T.CatmullRomCurve3([V(s * 0.3, 0.9, 0), V(s * 0.45, 0.92, 0), V(s * 0.47, 0.76, 0), V(s * 0.36, 0.64, 0), V(s * 0.235, 0.57, 0)]); g.add(new T.Mesh(new T.TubeGeometry(c, 28, 0.024, 10), mat)); }
        const b = new T.Mesh(S3E.roundBox(0.42, 0.16, 0.42, 0.02), dark); b.position.y = 0.08; g.add(b); g.traverse(m => { m.castShadow = true; }); return g;
    }
    function star(r, d) { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? r * 0.44 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } const g = new T.ExtrudeGeometry(s, { depth: d || 0.08, bevelEnabled: true, bevelSize: r * 0.06, bevelThickness: r * 0.08, bevelSegments: 2 }); g.translate(0, 0, -(d || 0.08) / 2); return g; }
    function crown(mat, r) { const g = new T.Group(), P = [], n = 48; const s = new T.Shape(); for (let i = 0; i <= n; i++) { const a = i / n; P.push([a, 0.55 + 0.45 * Math.abs(Math.cos(a * Math.PI * 5))]); } const pos = [], idx = []; P.forEach(([a, h], i) => { const t = a * Math.PI * 2; for (const [q, y] of [[r, 0], [r * 1.12, h * r * 0.95]]) pos.push(Math.cos(t) * q, y, Math.sin(t) * q); if (i) { const b = i * 2; idx.push(b - 2, b, b - 1, b - 1, b, b + 1); } }); const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setIndex(idx); ge.computeVertexNormals(); const mm = mat.clone(); mm.side = T.DoubleSide; g.add(new T.Mesh(ge, mm)); const ring = new T.Mesh(new T.TorusGeometry(r, r * 0.07, 10, 48), mat); ring.rotation.x = Math.PI / 2; g.add(ring); for (let i = 0; i < 5; i++) { const a = (i + 0) / 5 * Math.PI * 2, b = new T.Mesh(new T.SphereGeometry(r * 0.1, 14, 10), i % 2 ? M.glow('#ff4058', 1.4) : M.glow('#39d8ff', 1.4)); b.position.set(Math.cos(a) * r * 1.12, r * 1.02, Math.sin(a) * r * 1.12); g.add(b); } return g; }
    // 홈플레이트 모양 · 베이스 모양 단
    function plateShape(r) { const s = new T.Shape(); s.moveTo(-r, r); s.lineTo(r, r); s.lineTo(r, 0); s.lineTo(0, -r); s.lineTo(-r, 0); s.closePath(); return s; }

    // ======================================================================
    // 블록 여러 개 (한 번에 그림) — 색 · 빛 · 크기를 하나씩 정함. 살짝 빛나는 사탕 같은 재질
    //   list: [{ x, y, z, yaw, sx, sy, sz, col, glow }] (x · y · z = 바닥 가운데)
    // ======================================================================
    function blocks(list, o) {
        o = Object.assign({ r: 0.09, rough: 0.28, metal: 0.05, seg: 2 }, o); const n = Math.max(1, list.length), g = S3E.roundBox(1, 1, 1, o.r, o.seg), gl = new T.InstancedBufferAttribute(new Float32Array(n), 1), c = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), up = V(0, 1, 0), p = V(0, 0, 0), s = V(1, 1, 1);
        g.translate(0, 0.5, 0); g.setAttribute('iG', gl); const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: o.rough, metalness: o.metal, envMapIntensity: o.env || 1.2, transparent: !!o.al, opacity: o.al || 1 });
        m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float iG; varying float vG; varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = iG; vY = position.y;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG; varying float vY;').replace('#include <opaque_fragment>', 'float fz = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0); outgoingLight += diffuseColor.rgb * vG * (0.30 + 0.34 * vY + fz * 0.8);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 's3-block';
        const im = new T.InstancedMesh(g, m, n); im.count = list.length; im.frustumCulled = false; im.castShadow = o.shadow !== false; im.receiveShadow = true;
        const place = (i, k) => { const e = list[i]; k = k == null ? 1 : k; q.setFromAxisAngle(up, e.yaw || 0); p.set(e.x, e.y, e.z); s.set(Math.max(1e-4, e.sx * (o.grow === 'y' ? 1 : k)), Math.max(1e-4, e.sy * k), Math.max(1e-4, e.sz * (o.grow === 'y' ? 1 : k))); m4.compose(p, q, s); im.setMatrixAt(i, m4); im.instanceMatrix.needsUpdate = true; };
        const paint = (i, col, glow) => { if (col) { im.setColorAt(i, c.set(col)); im.instanceColor.needsUpdate = true; } if (glow != null) { gl.array[i] = glow; gl.needsUpdate = true; } };
        list.forEach((e, i) => { place(i, 1); paint(i, e.col, e.glow == null ? 0.35 : e.glow); }); return { mesh: im, m, list, place, paint };
    }
    // 빛 커튼: 점들을 이은 선에서 아래로 옅어지는 얇은 막
    function curtain(pts, col, k, y0) {
        const n = pts.length, p = new Float32Array(n * 6), u = new Float32Array(n * 4), I = []; pts.forEach((q, i) => { p.set([q.x, y0 || 0.05, q.z, q.x, q.y, q.z], i * 6); u.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i) { const b = i * 2; I.push(b - 2, b, b - 1, b - 1, b, b + 1); } });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(u, 2)); g.setIndex(I); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(col) }, k: { value: k || 0.2 }, to: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; uniform float k, to; varying vec2 u; void main(){ if (u.x > to) discard; gl_FragColor = vec4(c, k * pow(u.y, 1.7)); }' });
        const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 3; return q;
    }
    // 보석: 진짜 굴절 대신, 스튜디오 조명을 꺾인 방향 · 안에서 튕긴 방향으로 세 색 따로 찾아와 반짝이게 (한 번만 그림 → 휴대폰에서도 가벼움)
    const GEMFS = `uniform float uT, op, core; varying vec3 vW, vC; varying float vB;
        vec3 env(vec3 d){ vec3 c = mix(vec3(0.015, 0.02, 0.06), vec3(0.10, 0.17, 0.42), smoothstep(-0.9, 1.0, d.y));
            c += vec3(1.0, 0.96, 0.88) * 5.0 * smoothstep(0.88, 0.95, dot(d, normalize(vec3(0.55, 0.78, 0.4)))); c += vec3(0.55, 0.78, 1.0) * 3.2 * smoothstep(0.84, 0.94, dot(d, normalize(vec3(-0.75, 0.3, 0.55))));
            c += vec3(1.0, 0.55, 0.85) * 1.7 * smoothstep(0.88, 0.96, dot(d, normalize(vec3(0.3, -0.55, -0.8)))); c += vec3(0.6, 1.0, 0.9) * 1.6 * smoothstep(0.9, 0.97, dot(d, normalize(vec3(-0.4, -0.35, 0.85)))); float a = atan(d.z, d.x); c += vec3(0.85, 0.92, 1.0) * 1.5 * smoothstep(0.9, 1.0, cos(a * 7.0)) * smoothstep(0.05, 0.25, d.y) * (1.0 - smoothstep(0.55, 0.7, d.y)); return c; }
        vec3 inner(vec3 I, vec3 N, float ior){ vec3 t = refract(I, N, 1.0 / ior); float s = floor(atan(t.z, t.x) / 0.5236 + 0.5) * 0.5236; vec3 n2 = normalize(vec3(cos(s) * 0.64, t.y < 0.0 ? -0.76 : 0.76, sin(s) * 0.64)); vec3 r = reflect(t, n2); float s2 = floor(atan(r.z, r.x) / 0.5236 + 0.5) * 0.5236; vec3 n3 = normalize(vec3(cos(s2 + 0.26) * 0.7, r.y < 0.0 ? -0.7 : 0.7, sin(s2 + 0.26) * 0.7)); return env(r) * 0.75 + env(reflect(r, n3)) * 0.6; }
        void main(){ vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), I = normalize(vW - cameraPosition); if (dot(N, I) > 0.0) N = -N; float f = 0.06 + 0.94 * pow(1.0 - max(dot(-I, N), 0.0), 4.0);
            vec3 q = vec3(inner(I, N, 2.28).r, inner(I, N, 2.34).g, inner(I, N, 2.42).b); vec3 vD = vC * vC * 1.25; vec3 c = q * mix(vD, vec3(1.0), 0.06) * 0.72 + vD * (0.10 + core * 0.45) + env(reflect(I, N)) * f * 0.6; c = min(c, vec3(1.9)) * (0.72 + 0.28 * smoothstep(2.6, 0.6, max(c.r, max(c.g, c.b)))); gl_FragColor = vec4(c, op * (0.86 + 0.14 * f)); }`;
    // R: 꼭짓점 거리 6개(미터), cols: 꼭짓점 색 6개 → 값이 바뀌면 set(R, cols)
    function gem(h) {
        const N = 6, tri = []; const ring = (k, i) => k + ((i % N) + N) % N;
        // 점: 0~5 윗면, 6~11 위 허리, 12~17 위 허리 가운데, 18~23 아래 허리, 24~29 아래 허리 가운데, 30~35 아래 면, 36 맨 아래, 37 윗면 가운데
        for (let i = 0; i < N; i++) { const t0 = ring(0, i), t1 = ring(0, i + 1), a = ring(6, i), b = ring(6, i + 1), m = ring(12, i), a2 = ring(18, i), b2 = ring(18, i + 1), m2 = ring(24, i), p0 = ring(30, i), pm = ring(30, i - 1);
            tri.push(37, t1, t0, t0, m, a, t0, t1, m, t1, b, m, a, m, a2, m, m2, a2, m, b, m2, b, b2, m2, a2, m2, p0, m2, b2, p0, a2, p0, pm, p0, 36, pm); }
        const g = new T.BufferGeometry(), P = new Float32Array(tri.length * 3), C = new Float32Array(tri.length * 3); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.boundingSphere = new T.Sphere(V(0, 0, 0), 12);
        const U = { uT: { value: 0 }, op: { value: 1 }, core: { value: 0.2 } }, mk = side => new T.ShaderMaterial({ side, transparent: true, depthWrite: side === T.FrontSide, uniforms: U, vertexShader: 'attribute vec3 color; varying vec3 vW, vC; varying float vB; void main(){ vC = color; vB = 0.0; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: GEMFS });
        const grp = new T.Group(), back = new T.Mesh(g, mk(T.BackSide)), front = new T.Mesh(g, mk(T.FrontSide)); back.renderOrder = 3; front.renderOrder = 4; grp.add(back, front); const c = [], cc = [];
        const dir = i => { const a = Math.PI / 2 - i * Math.PI / 3; return [Math.cos(a), -Math.sin(a)]; };
        const set = (R, cols) => {
            const col = cols.map(q => new T.Color(q)), mean = R.reduce((a, b) => a + b, 0) / N, put = (i, x, y, z, k) => { c[i] = [x, y, z]; cc[i] = k; }; const avg = new T.Color(0, 0, 0); col.forEach(q => avg.add(q)); avg.multiplyScalar(1 / N);
            for (let i = 0; i < N; i++) { const [x, z] = dir(i), [x2, z2] = dir(i + 1), j = (i + 1) % N, mx = (x * R[i] + x2 * R[j]) / 2, mz = (z * R[i] + z2 * R[j]) / 2, w = col[i].clone().lerp(col[j], 0.5); put(i, x * R[i] * 0.52, h * 0.5, z * R[i] * 0.52, col[i]); put(6 + i, x * R[i], h * 0.06, z * R[i], col[i]); put(12 + i, mx, h * 0.06, mz, w); put(18 + i, x * R[i], -h * 0.06, z * R[i], col[i]); put(24 + i, mx, -h * 0.06, mz, w); put(30 + i, mx * 0.56, -h * 0.56, mz * 0.56, w); }
            put(36, 0, -h, 0, avg); put(37, 0, h * 0.5, 0, avg); tri.forEach((v, k) => { P.set(c[v], k * 3); C.set([cc[v].r, cc[v].g, cc[v].b], k * 3); }); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; void mean;
        };
        return { g: grp, set, U, dir, tip: i => V(...c[6 + i]) };
    }

    // 유니폼 색: 학년별 색(앱 설정) → 없으면 팀 빨강
    function jersey(p) { let J = null; try { J = JSON.parse(localStorage.getItem('daeyeon_jersey_colors') || 'null'); } catch (e) {} const g = p && String(p.grade || '').replace(/\D/g, ''); const c = J && J[g]; return c || ({ 6: '#e0202a', 5: '#29a8e0' })[g] || (g ? '#ffffff' : RED); }

    window.S3P = { Kit, team, Trail, Swing, blocks, curtain, gem, tint, colors, flight, along, ribbons, marks, balls, beam, halo, shafts, dust, confetti, cup, star, crown, lathe, plateShape, jersey, lum, RED, PHI, INF };
})();
