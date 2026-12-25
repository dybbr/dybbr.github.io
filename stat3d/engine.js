// ==========================================================
// 🧊 3D 화면 공용 엔진 (stat3d/engine.js)
//   · 화면에 그리기(빛 번짐 · 배경 흐림 · 색 보정), 손가락으로 돌리기 · 벌려서 확대, 글자표, 누른 것 찾기, 이미지로 저장할 때 다시 그리기
//   · three.js 는 games/vendor/three/three.min.js (전역 THREE), 야구장 · 선수는 games/hr3d/ 것을 읽기만 함
//   · 좌표: 홈 = (0,0,0), 투수 쪽 = -Z, 1루 = +X, 위 = +Y (미터)
// ==========================================================
(function () {
    'use strict';
    const T = THREE;
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const D2R = Math.PI / 180;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    const outCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
    const outBack = t => { t = clamp(t, 0, 1) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; };
    const polar = (r, phi) => [r * Math.sin(phi * D2R), -r * Math.cos(phi * D2R)];   // φ(도): 0 = 가운데 담장, + = 1루 쪽
    const FONT = '"HR3Game","Pretendard Variable",Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    const FONTK = '"Pretendard Variable",Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
    function rrect(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

    // ---------- 다 쓴 것 치우기 (그림 · 모양 · 재질) ----------
    //   userData.keep = 여러 장면이 같이 쓰는 것 → 엔진이 닫힐 때만 치움
    function dispose(o, all) {
        o.traverse(m => {
            if (m.isInstancedMesh && m.dispose) m.dispose();
            if (m.geometry && (all || !m.geometry.userData.keep)) m.geometry.dispose();
            for (const mt of m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []) {
                if (!all && mt.userData.keep) continue;
                for (const k in mt) { const t = mt[k]; if (t && t.isTexture && (all || !t.userData.keep)) t.dispose(); }
                mt.dispose();
            }
        });
        if (o.parent) o.parent.remove(o);
    }

    // ======================================================================
    // 3D 글자: 글자를 그림으로 그린 뒤 테두리를 따라가 입체로 만듦 → 한글 이름도 입체 글자가 됨
    // ======================================================================
    function contours(str, font, px) {
        const m = canvas(8, 8).getContext('2d'); m.font = font.replace('$', px);
        const pad = 6, W = Math.ceil(m.measureText(str).width) + pad * 2, H = Math.ceil(px * 1.36) + pad * 2, c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
        g.font = font.replace('$', px); g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.fillText(str, pad, pad + px * 1.02);
        const d = g.getImageData(0, 0, W, H).data, A = (x, y) => d[(y * W + x) * 4 + 3], iso = 127.5;
        // 마칭 스퀘어: 칸마다 경계선 조각 → 이어 붙여 닫힌 선
        const next = new Map(), key = (x, y) => Math.round(x * 64) * 100003 + Math.round(y * 64);
        const cut = (a, b) => (iso - a) / (b - a);
        const seg = (p, q) => { const k = key(p[0], p[1]); let L = next.get(k); if (!L) next.set(k, L = []); L.push([p, q]); };
        for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
            const a = A(x, y), b = A(x + 1, y), e = A(x + 1, y + 1), f = A(x, y + 1), k = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (e > iso ? 2 : 0) | (f > iso ? 1 : 0);
            if (k === 0 || k === 15) continue;
            const t = [x + cut(a, b), y], r = [x + 1, y + cut(b, e)], u = [x + cut(f, e), y + 1], l = [x, y + cut(a, f)];
            // 안쪽(글자)을 왼쪽에 두고 도는 방향
            const S = { 1: [[l, u]], 2: [[u, r]], 3: [[l, r]], 4: [[r, t]], 5: [[l, t], [r, u]], 6: [[u, t]], 7: [[l, t]], 8: [[t, l]], 9: [[t, u]], 10: [[t, r], [u, l]], 11: [[t, r]], 12: [[r, l]], 13: [[r, u]], 14: [[u, l]] }[k];
            for (const s of S) seg(s[0], s[1]);
        }
        const out = [];
        for (const [k0, L] of next) while (L.length) {
            let [p, q] = L.pop(); const line = [p]; let guard = 0;
            while (guard++ < 20000) { line.push(q); const N = next.get(key(q[0], q[1])); if (!N || !N.length) break; [p, q] = N.pop(); }
            if (line.length > 6) out.push(line.slice(0, -1));
        }
        return { lines: out, W, H, pad, base: pad + px * 1.02 };
    }
    function simplify(P, eps) {   // 더글러스-포이커 (닫힌 선)
        const n = P.length; if (n < 8) return P;
        let far = 0, fd = 0; for (let i = 1; i < n; i++) { const e = Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]); if (e > fd) { fd = e; far = i; } }
        const rec = (a, b, L) => { let m = -1, md = eps; const [x0, y0] = P[a % n], [x1, y1] = P[b % n], l = Math.hypot(x1 - x0, y1 - y0) || 1e-6; for (let i = a + 1; i < b; i++) { const [x, y] = P[i % n], e = Math.abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / l; if (e > md) { md = e; m = i; } } if (m < 0) L.push(P[a % n]); else { rec(a, m, L); rec(m, b, L); } return L; };
        return rec(0, far, []).concat(rec(far, n, []));
    }
    const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
    const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    const textCache = {};
    // o: { depth, bevel, font } — 글자 높이(대문자)가 1 이 되게, 가운데 아래가 원점
    function textGeo(str, o) {
        o = Object.assign({ depth: 0.28, bevel: 0.03, font: '900 $px ' + FONT }, o); str = String(str);
        const k = str + '|' + o.depth + '|' + o.bevel + '|' + o.font; if (textCache[k]) return textCache[k];
        const px = 150, C = contours(str, o.font, px), sc = 1 / (px * 0.71);
        const P = C.lines.map(L => simplify(L, 0.42)).filter(L => L.length > 2).map(L => ({ p: L, a: area(L) })), big = P.slice().sort((x, y) => Math.abs(y.a) - Math.abs(x.a));
        for (const e of big) e.dep = big.filter(q => q !== e && Math.abs(q.a) > Math.abs(e.a) && inside(q.p, e.p[0][0], e.p[0][1])).length;
        const toV = L => L.map(([x, y]) => new T.Vector2((x - C.W / 2) * sc, (C.base - y) * sc)), shapes = [];
        for (const e of big) if (e.dep % 2 === 0) { const s = new T.Shape(toV(e.p)); for (const h of big) if (h.dep === e.dep + 1 && inside(e.p, h.p[0][0], h.p[0][1])) s.holes.push(new T.Path(toV(h.p))); shapes.push(s); }
        const g = new T.ExtrudeGeometry(shapes, { depth: o.depth, bevelEnabled: o.bevel > 0, bevelThickness: o.bevel, bevelSize: o.bevel * 0.8, bevelSegments: 3, curveSegments: 2 });
        g.translate(0, 0, -o.depth / 2); g.computeBoundingBox(); const bb = g.boundingBox; g.translate(-(bb.min.x + bb.max.x) / 2, 0, 0); g.computeBoundingBox();
        g.userData.keep = true; g.userData.w = g.boundingBox.max.x - g.boundingBox.min.x; return (textCache[k] = g);
    }

    // ======================================================================
    // 재질
    // ======================================================================
    const M = {
        // 빛나는 색 (1보다 밝게 → 빛 번짐이 생김)
        glow(col, k, o) { const m = new T.MeshBasicMaterial(Object.assign({ color: new T.Color(col).multiplyScalar(k == null ? 1.6 : k), fog: false }, o)); return m; },
        add(col, k, o) { return M.glow(col, k, Object.assign({ transparent: true, blending: T.AdditiveBlending, depthWrite: false }, o)); },
        metal(col, o) { return new T.MeshStandardMaterial(Object.assign({ color: col, metalness: 1, roughness: 0.24, envMapIntensity: 1.6 }, o)); },
        std(col, r, m, o) { return new T.MeshStandardMaterial(Object.assign({ color: col, roughness: r == null ? 0.7 : r, metalness: m || 0 }, o)); },
        // 유리: 옆에서 볼수록 진하고 가장자리가 빛남. 굴절(한 번 더 그리기) 없이 가볍게
        glass(col, o) {
            o = Object.assign({ body: 0.2, rim: 1.0, glow: 0.12, rough: 0.08 }, o);
            const m = new T.MeshStandardMaterial({ color: col, roughness: o.rough, metalness: 0.1, transparent: true, envMapIntensity: 1.5, side: o.side || T.FrontSide, depthWrite: o.depthWrite !== false });
            const U = { uBody: { value: o.body }, uRim: { value: o.rim }, uGlow: { value: o.glow } }; m.userData.U = U;
            m.onBeforeCompile = sh => {
                Object.assign(sh.uniforms, U);
                sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBody, uRim, uGlow;')
                    .replace('#include <opaque_fragment>', `float fz = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.4);
diffuseColor.a = clamp(uBody + fz * 0.75 + max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b) * 0.12, 0.0, 1.0) * opacity;
outgoingLight += diffuseColor.rgb * (uGlow + fz * uRim);
#include <opaque_fragment>`);
            };
            m.customProgramCacheKey = () => 's3-glass'; return m;
        },
    };

    // 둥근 상자 (안쪽 크기 w · h · d, 모서리 r)
    function roundBox(w, h, d, r, seg) {
        r = Math.min(r, w / 2, h / 2, d / 2); const s = seg || 3, g = new T.BoxGeometry(w, h, d, s * 2 + 1, s * 2 + 1, s * 2 + 1), p = g.attributes.position, n = g.attributes.normal, v = V(0, 0, 0), c = V(0, 0, 0);
        const ax = (x, H) => { const k = Math.round((x / (H * 2) + 0.5) * (s * 2 + 1)); return k <= s ? -(H - r) - r * Math.cos(k / s * Math.PI / 2) * (1) : (H - r) + r * Math.sin((k - s - 1) / s * Math.PI / 2); };
        for (let i = 0; i < p.count; i++) {
            v.set(ax(p.getX(i), w / 2), ax(p.getY(i), h / 2), ax(p.getZ(i), d / 2)); c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
            v.sub(c); if (v.lengthSq() < 1e-12) v.fromBufferAttribute(n, i); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
        }
        return g;
    }

    // ======================================================================
    // 글자표 (늘 화면을 보는 표) — 장면 위에 따로 그려서 빛 번짐 없이 또렷함. 저장한 이미지에도 그대로 나옴
    // ======================================================================
    //   spec: { lines:[{t, s(크기), w(굵기), c(색), f:1(숫자 글꼴)}], bg, bd(테두리 색), dot(앞에 찍는 색 점), pad, r, bar(왼쪽 색 띠) }
    function drawLabel(spec, k) {
        const L = spec.lines, px = spec.px == null ? 10 : spec.px, py = spec.py == null ? 6 : spec.py, gap = spec.gap == null ? 3 : spec.gap, m = canvas(4, 4).getContext('2d');
        const font = l => `${l.w || 700} ${l.s}px ${l.f ? FONT : FONTK}`; let W = 0, H = 0;
        for (const l of L) { m.font = font(l); l._w = m.measureText(l.t).width + (l.dot ? l.s * 0.95 : 0); W = Math.max(W, l._w); H += l.s * 1.16; } H += gap * (L.length - 1);
        const bar = spec.bar ? 5 : 0, w = Math.ceil(W + px * 2 + bar), h = Math.ceil(H + py * 2), pad = 4, c = canvas((w + pad * 2) * k, (h + pad * 2) * k), g = c.getContext('2d'); g.scale(k, k); g.translate(pad, pad);
        if (spec.bg !== 'none') { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 4 * k; g.fillStyle = spec.bg || 'rgba(8,13,28,.82)'; rrect(g, 0, 0, w, h, spec.r == null ? 9 : spec.r); g.fill(); g.shadowBlur = 0; if (spec.bd) { g.strokeStyle = spec.bd; g.lineWidth = 1.4; g.stroke(); } if (bar) { g.save(); rrect(g, 0, 0, w, h, spec.r == null ? 9 : spec.r); g.clip(); g.fillStyle = spec.bar; g.fillRect(0, 0, bar, h); g.restore(); } }
        g.textBaseline = 'middle'; let y = py;
        for (const l of L) {
            g.font = font(l); const lh = l.s * 1.16, x0 = bar + (spec.al === 'l' ? px : (w - bar - l._w) / 2); let x = x0;
            if (l.dot) { g.fillStyle = l.dot; g.beginPath(); g.arc(x + l.s * 0.32, y + lh / 2, l.s * 0.32, 0, 7); g.fill(); x += l.s * 0.95; }
            if (spec.bg === 'none') { g.lineJoin = 'round'; g.lineWidth = l.s * 0.24; g.strokeStyle = 'rgba(4,8,20,.85)'; g.strokeText(l.t, x, y + lh * 0.54); }
            g.fillStyle = l.c || '#fff'; g.fillText(l.t, x, y + lh * 0.54); y += lh + gap;
        }
        return { c, w: w + pad * 2, h: h + pad * 2 };
    }
    class Label {
        constructor(spec, pos, o) {
            this.o = Object.assign({ ax: 0.5, ay: 0, dy: 6, pri: 0, tidy: false, max: 0 }, o); this.pos = pos.clone ? pos.clone() : V(...pos); this.a = 0; this.show = true; this.k = 2.4;
            this.m = new T.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false, toneMapped: false, opacity: 0 });
            this.s = new T.Sprite(this.m); this.s.center.set(this.o.ax, this.o.ay); this.s.renderOrder = 10 + this.o.pri; this.set(spec);
        }
        set(spec) { const key = JSON.stringify(spec); if (key === this.key) return this; this.key = key; this.spec = spec; const d = drawLabel(spec, this.k), t = new T.CanvasTexture(d.c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; if (this.m.map) this.m.map.dispose(); this.m.map = t; this.m.needsUpdate = true; this.w = d.w; this.h = d.h; return this; }
        dispose() { if (this.m.map) this.m.map.dispose(); this.m.dispose(); if (this.s.parent) this.s.parent.remove(this.s); this.dead = true; }
    }

    // ======================================================================
    // 후처리: 빛 번짐(5단계로 줄였다 키우며 섞기) + 배경 흐림 + 색 보정
    // ======================================================================
    const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    class Post {
        constructor(r) {
            this.r = r; this.tri = new T.BufferGeometry(); this.tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
            this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(this.tri); this.q.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.q);
            const mk = (fs, u, o) => new T.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }, o));
            this.down = mk(`uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv;
                vec3 S(vec2 o){ return min(texture2D(t, vUv + o * px).rgb, vec3(24.0)); }
                void main(){ vec3 a=S(vec2(-2,2)),b=S(vec2(0,2)),c=S(vec2(2,2)),d=S(vec2(-2,0)),e=S(vec2(0)),f=S(vec2(2,0)),g=S(vec2(-2,-2)),h=S(vec2(0,-2)),i=S(vec2(2,-2)),j=S(vec2(-1,1)),k=S(vec2(1,1)),l=S(vec2(-1,-1)),m=S(vec2(1,-1));
                  vec3 o = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
                  if (th > 0.0) { float br = max(o.r, max(o.g, o.b)), s = clamp(br - th * 0.6, 0.0, th * 0.8); s = s * s / (th * 1.6 + 1e-4); o *= max(s, br - th) / max(br, 1e-4); }
                  gl_FragColor = vec4(o, 1.0); }`, { t: { value: null }, px: { value: new T.Vector2() }, th: { value: 0 } });
            this.up = mk(`uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;
                void main(){ vec3 o = texture2D(t, vUv).rgb * 4.0; o += (texture2D(t, vUv + px * vec2(1,0)).rgb + texture2D(t, vUv - px * vec2(1,0)).rgb + texture2D(t, vUv + px * vec2(0,1)).rgb + texture2D(t, vUv - px * vec2(0,1)).rgb) * 2.0;
                  o += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px * vec2(1,-1)).rgb + texture2D(t, vUv + px * vec2(-1,1)).rgb; gl_FragColor = vec4(o / 16.0 * k, 1.0); }`, { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, transparent: true });
            this.mix = mk(`uniform sampler2D tM, tB, tS, tD; uniform float bloom, vig, dof, foc, rng, near, far, sat, con, fade, warm; uniform vec2 px; uniform vec3 tint; varying vec2 vUv;
                void main(){ vec3 c = texture2D(tM, vUv).rgb;
                  if (dof > 0.0) { float z = texture2D(tD, vUv).r, d = near * far / (far - z * (far - near)), k = smoothstep(foc, foc + rng, d) * dof;
                    if (k > 0.001) { vec3 b = texture2D(tS, vUv).rgb * 0.28; b += (texture2D(tS, vUv + px * vec2(1.6, 0.4)).rgb + texture2D(tS, vUv - px * vec2(1.6, 0.4)).rgb + texture2D(tS, vUv + px * vec2(-0.4, 1.6)).rgb + texture2D(tS, vUv - px * vec2(-0.4, 1.6)).rgb) * 0.12;
                      b += (texture2D(tS, vUv + px * vec2(2.4, 2.4)).rgb + texture2D(tS, vUv - px * vec2(2.4, 2.4)).rgb + texture2D(tS, vUv + px * vec2(-2.4, 2.4)).rgb + texture2D(tS, vUv - px * vec2(-2.4, 2.4)).rgb) * 0.06; c = mix(c, b, k); } }
                  c += texture2D(tB, vUv).rgb * bloom;
                  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, sat), 0.0); c *= tint; c = c * mix(1.0, smoothstep(0.0, 0.5, l) * 0.35 + 0.75, con);
                  vec2 q = vUv - 0.5; c *= 1.0 - vig * smoothstep(0.18, 0.85, dot(q, q) * 1.9); c *= fade;
                  gl_FragColor = vec4(c, 1.0);
                  #include <tonemapping_fragment>
                  #include <colorspace_fragment>
                }`, { tM: { value: null }, tB: { value: null }, tS: { value: null }, tD: { value: null }, bloom: { value: 0.7 }, vig: { value: 0.55 }, dof: { value: 0 }, foc: { value: 10 }, rng: { value: 30 }, near: { value: 0.1 }, far: { value: 2200 }, sat: { value: 1.08 }, con: { value: 0.35 }, fade: { value: 1 }, warm: { value: 0 }, px: { value: new T.Vector2() }, tint: { value: new T.Vector3(1, 1, 1) } }, { toneMapped: true });
            this.rt = []; this.th = 1.0;
        }
        size(w, h, samples, depth) {
            const k = [w, h, samples, depth].join(); if (k === this.key) return; this.free(); this.key = k;
            const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
            this.main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples, depthBuffer: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
            if (depth) { this.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = T.NearestFilter; }
            let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.rt.push(new T.WebGLRenderTarget(a, b, o)); }
            this.soft = new T.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
        }
        free() { if (this.main) { if (this.main.depthTexture) this.main.depthTexture.dispose(); this.main.dispose(); this.main = null; } this.rt.forEach(t => t.dispose()); this.rt = []; if (this.soft) this.soft.dispose(); this.soft = null; this.key = ''; }
        pass(m, to, clear) { this.q.material = m; this.r.setRenderTarget(to); const ac = this.r.autoClear; this.r.autoClear = clear !== false; this.r.render(this.sc, this.cam); this.r.autoClear = ac; }
        render(scene, cam, o) {
            const r = this.r, R = this.rt, D = this.down.uniforms, U = this.up.uniforms, X = this.mix.uniforms;
            r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
            const dn = (src, to, th) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.th.value = th || 0; this.pass(this.down, to); };
            dn(this.main, R[0]); dn(R[0], this.soft); dn(this.soft.width === R[1].width ? this.soft : R[0], R[2], this.th); dn(R[2], R[3]); dn(R[3], R[4]); dn(R[4], R[5]);
            const upp = (src, to, k, cl) => { U.t.value = src.texture; U.px.value.set(1 / src.width, 1 / src.height); U.k.value = k; this.pass(this.up, to, cl); };
            upp(R[5], R[4], 0.9, false); upp(R[4], R[3], 0.9, false); upp(R[3], R[2], 0.85, false); upp(R[2], R[1], 1, true);
            X.tM.value = this.main.texture; X.tB.value = R[1].texture; X.tS.value = this.soft.texture; X.px.value.set(1 / this.soft.width, 1 / this.soft.height);
            X.dof.value = this.main.depthTexture && o.dof ? o.dof : 0; X.tD.value = this.main.depthTexture || null; X.near.value = cam.near; X.far.value = cam.far; X.foc.value = o.foc || 10; X.rng.value = o.rng || 30;
            X.bloom.value = o.bloom == null ? 0.7 : o.bloom; X.vig.value = o.vig == null ? 0.55 : o.vig; X.fade.value = o.fade == null ? 1 : o.fade; X.sat.value = o.sat || 1.08; X.con.value = o.con == null ? 0.35 : o.con; if (o.tint) X.tint.value.set(...o.tint); else X.tint.value.set(1, 1, 1);
            this.pass(this.mix, null);
        }
        dispose() { this.free(); this.tri.dispose(); [this.down, this.up, this.mix].forEach(m => m.dispose()); }
    }

    window.S3E = { T, V, D2R, clamp, lerp, smooth, outCubic, outBack, polar, rng, canvas, rrect, dispose, textGeo, M, roundBox, Label, drawLabel, Post, FONT, FONTK };
})();
