// ==========================================================
// 🧊 3D 무대 (stat3d/stage.js) — 화면 한 장을 맡아 그리는 곳
//   · 야구장(홈런 더비 3D 구장) 불러오기, 카메라(돌리기 · 확대 · 옮겨 가기), 글자표 자리 정리, 누른 것 찾기, 화질 자동 조절
//   · 아래 설명판(HUD)이 가리는 만큼 가운데를 위로 옮기고, 화면 모양이 달라도 볼 것이 다 들어오게 거리를 맞춤
// ==========================================================
(function () {
    'use strict';
    const { T, V, D2R, clamp, lerp, smooth, Post, dispose } = S3E;
    const FIELD = { line: 98, center: 122, wall: 3, standSlope: 0.55 };
    const LOOKS = {   // 구장 분위기마다 밝기 · 번짐 · 색 보정 (기록 표시가 돋보이게 원래보다 어둡게)
        night: { crowd: 0.42, key: 0.62, hemi: 0.5, fill: 0.55, env: 0.42, bloom: 0.62, vig: 0.62, sat: 1.1, con: 0.6, tint: [0.98, 1.0, 1.05], th: 1.0, out: 0x0b0f16 },
        dusk: { crowd: 0.55, key: 0.8, hemi: 0.62, fill: 0.7, env: 0.5, bloom: 0.6, vig: 0.55, sat: 1.08, con: 0.45, tint: [1.04, 0.99, 0.98], th: 1.05, out: 0x1b1720 },
        day: { crowd: 0.66, key: 0.5, hemi: 0.4, fill: 0.5, env: 0.42, bloom: 0.34, vig: 0.46, sat: 1.2, con: 0.5, tint: [1.01, 1, 0.99], th: 1.6, out: 0x4d5663, fog: 2.4 },
    };

    class Stage {
        constructor(cv, o) {
            this.cv = cv; this.o = o = Object.assign({ base: '', level: null }, o);
            const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep });
            r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = true;
            this.hdr = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
            this.scene = new T.Scene(); this.over = new T.Scene(); this.cam = new T.PerspectiveCamera(40, 1, 0.1, 2200);
            this.post = this.hdr ? new Post(r) : null; this.fx = {}; this.labels = []; this.picks = []; this.inset = { t: 0, b: 0, l: 0, r: 0 };
            this.ob = { x: 0, y: 1, z: 0, th: 0, ph: 1.1, r: 10, w: 10, h: 10, fov: 40, zoom: 1 }; this.lim = { ph: [0.12, 1.52], zoom: [0.35, 2.2], pan: 0 };
            this.vel = { th: 0, ph: 0 }; this.spin = 0; this.touched = false; this.t = 0; this.W = 1; this.H = 1; this.tw = []; this.jobs = [];
            this.level = o.level != null ? o.level : this.guess(); this.fr = []; this.reduced = !!o.reduced; this.bind();
            cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.stop(); if (o.onLost) o.onLost(); });
        }
        // 기기 성능 어림: 2 = 좋음, 1 = 보통, 0 = 가볍게 (돌려 보면서 다시 맞춤)
        guess() { const mem = navigator.deviceMemory || 4, core = navigator.hardwareConcurrency || 4; return mem <= 2 || core <= 2 ? 0 : mem <= 3 || core <= 4 ? 1 : 2; }
        dpr() { return Math.min(window.devicePixelRatio || 1, [1.15, 1.6, 2][this.level]); }
        resize(w, h, dpr) {
            this.W = Math.max(2, w); this.H = Math.max(2, h); this.D = dpr || this.dpr(); this.r.setPixelRatio(this.D); this.r.setSize(this.W, this.H, false);
            const s = this.r.getDrawingBufferSize(new T.Vector2()); if (this.post) this.post.size(s.x, s.y, this.level > 0 ? 4 : 2, this.level > 0); this.place(); this.dirty = true;
        }
        setInset(i) { Object.assign(this.inset, i); this.place(); }

        // ---------- 야구장 ----------
        // 구장은 분위기(밤 · 노을 · 낮)마다 한 번 만들어 다시 씀. on = false 면 구장을 숨기고 어두운 전시장(gallery)만
        stadium(look) {
            if (this.hall) this.hall.visible = false; this.inHall = false;
            if (this.field && this.look === look) { this.field.root.visible = true; this.scene.environment = this.fEnv; this.scene.fog = this.fFog; this.light(look); return this.field; }
            if (this.field) { dispose(this.field.root, true); this.fEnv.dispose(); }
            const f = this.field = HR3F.build(this.scene, this.r, { F: Object.assign({}, FIELD), look, team: { name: '대연초 야구부', short: '대연초', en: 'DAEYEON' }, park: 'normal', shadowSize: this.level > 1 ? 2048 : 1024, base: this.o.hr });
            this.look = look; this.fEnv = this.scene.environment; this.fFog = this.scene.fog; { const k = LOOKS[look].fog, q = this.fFog; if (k && q) { if (q.near != null) { q.near *= k; q.far *= k; } else q.density /= k; } } this.base = { key: f.key.intensity, hemi: f.hemi.intensity, fill: f.fill.intensity, env: this.scene.environmentIntensity, exp: this.r.toneMappingExposure };
            // 관중석은 어둡게(기록이 먼저 보이게), 조명탑 눈부심은 줄임. 관중석 사진은 나중에 붙으면서 색을 다시 정하므로 set 을 감쌈
            const seen = new Set(); this.lamps = []; f.root.traverse(o => {
                if (o.isSprite) { o.material.color.multiplyScalar(0.5); this.lamps.push(o); }
                const m = o.isMesh && o.material; if (m && m.emissiveMap && m.emissiveMap === m.map && !seen.has(m)) { seen.add(m); for (const c of [m.color, m.emissive]) { const set = c.set.bind(c), k = LOOKS[look].crowd; c.set = v => set(v).multiplyScalar(k); c.multiplyScalar(k); } }
            });
            // 홈 뒤 그물 · 기둥: 카메라가 그물 밖으로 나가면 앞을 가리므로 그때만 숨김
            this.net = f.root.children.filter(o => { const p = o.geometry && o.geometry.parameters, q = o.children[0] && o.children[0].geometry && o.children[0].geometry.parameters; return p && (p.radiusTop === 17 || p.height === 10.6) || q && q.radius === 17 && q.tube === 0.06; });
            this.apron(LOOKS[look].out); this.light(look); return f;
        }
        // 담장 밖 바닥(잔디색)이 관중석 틈으로 보이지 않게 어두운 바닥을 덮음
        apron(col) {
            const P = [], I = [], n = 120; let k = 0;
            for (let i = 0; i <= n; i++) { const phi = -180 + 360 * i / n, d = this.field.bowlDist(phi) + (Math.abs(phi) < 12.5 ? 14.6 : 1.2), [a, b] = S3E.polar(d, phi), [c, e] = S3E.polar(620, phi); P.push(a, 0.3, b, c, 0.3, e); if (i) { const q = (k - 1) * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } k++; }
            const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
            const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, side: T.DoubleSide })); this.field.root.add(m);
            this.field.root.traverse(o => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.geometry.parameters.radius === 600) o.material.color.set(col); });
        }
        light(look, k) {
            const L = this.LK = LOOKS[look], f = this.field, b = this.base; k = k || 1;
            f.key.intensity = b.key * L.key * k; f.hemi.intensity = b.hemi * L.hemi * k; f.fill.intensity = b.fill * L.fill * k; this.scene.environmentIntensity = b.env * L.env * k; this.r.toneMappingExposure = b.exp;
            if (this.post) this.post.th = L.th; this.fx = { bloom: L.bloom, vig: L.vig, sat: L.sat, con: L.con, tint: L.tint, dof: 0, fade: 1 };
        }
        // 구장 없이 보여 주는 어두운 전시장 (능력 보석 · 트로피 · 라커룸 …)
        gallery(o) {
            o = Object.assign({ top: '#0a1024', mid: '#101a38', floor: '#0a0f1e', fog: 0 }, o);
            if (this.field) this.field.root.visible = false;
            if (!this.hall) {
                const g = this.hall = new T.Group(); this.scene.add(g);
                const sky = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() } }, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 a, b, c; varying vec3 p; float h(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); } void main(){ vec3 k = p.y > 0.0 ? mix(b, a, smoothstep(0.0, 0.7, p.y)) : mix(b, c, smoothstep(0.0, -0.25, p.y)); k += (h(gl_FragCoord.xy) - 0.5) / 255.0; gl_FragColor = vec4(k, 1.0); }' }));
                sky.frustumCulled = false; sky.renderOrder = -10; g.add(sky); this.hallSky = sky;
                this.hkey = new T.DirectionalLight(0xffffff, 1.6); this.hkey.position.set(6, 12, 9); this.hkey.castShadow = true; this.hkey.shadow.mapSize.set(1024, 1024); const c = this.hkey.shadow.camera; c.left = c.bottom = -14; c.right = c.top = 14; c.near = 1; c.far = 50; this.hkey.shadow.bias = -0.0005; this.hkey.shadow.normalBias = 0.03;
                g.add(this.hkey, this.hkey.target); this.hrim = new T.DirectionalLight(0x7fb0ff, 1.8); this.hrim.position.set(-8, 7, -10); g.add(this.hrim);
                g.add(new T.HemisphereLight(0xaec6ff, 0x20222c, 0.7));
                if (!this.roomEnv) { const pm = new T.PMREMGenerator(this.r); this.roomEnv = pm.fromScene(new T.RoomEnvironment(), 0.03).texture; pm.dispose(); }
            }
            this.hall.visible = true; const U = this.hallSky.material.uniforms; U.a.value.set(o.top); U.b.value.set(o.mid); U.c.value.set(o.floor);
            this.scene.fog = null; this.scene.environment = this.roomEnv; this.scene.environmentIntensity = 0.55; this.r.toneMappingExposure = 1; if (this.post) this.post.th = 1.0;
            this.fx = { bloom: 0.75, vig: 0.6, sat: 1.08, con: 0.3, tint: [1, 1, 1], dof: 0, fade: 1 }; this.inHall = true;
        }

        // ---------- 카메라 ----------
        // v: { t:[x,y,z] 보는 곳, th 옆으로 돈 각(0 = 홈 뒤에서 가운데 담장), ph 위에서 내려다보는 각(0 = 바로 위), w · h 꼭 보여야 하는 크기(m), fov }
        view(v, dur, ease) {
            const to = { x: v.t[0], y: v.t[1], z: v.t[2], th: v.th || 0, ph: v.ph == null ? 1.1 : v.ph, w: v.w, h: v.h, fov: v.fov || 40, zoom: v.zoom || 1 }; this.home = v; if (v.lim) this.lim = Object.assign({ ph: [0.12, 1.52], zoom: [0.35, 2.2], pan: 0 }, v.lim); this.vel.th = this.vel.ph = 0;
            if (!dur || this.reduced) { this.fly = null; Object.assign(this.ob, to); this.place(); return Promise.resolve(); }
            const a = Object.assign({}, this.ob); const dth = Math.atan2(Math.sin(to.th - a.th), Math.cos(to.th - a.th)); if (!v.spinTo) to.th = a.th + dth;
            return new Promise(res => { this.fly = { a, to, t: 0, dur, ease: ease || smooth, res }; });
        }
        // 위 · 아래 · 옆 설명판을 뺀 자리에 w × h 가 다 들어오는 거리
        place() {
            const o = this.ob, i = this.inset, fw = Math.max(40, this.W - i.l - i.r), fh = Math.max(40, this.H - i.t - i.b), tn = Math.tan(o.fov * D2R / 2);
            const r = Math.max(o.h / 2 / tn, o.w / 2 / (tn * fw / fh)) * o.zoom; o.r = r;
            const c = this.cam, s = Math.sin(o.ph); c.fov = 2 * Math.atan(tn * this.H / fh) / D2R; c.aspect = this.W / this.H; c.near = clamp(r * 0.02, 0.05, 1.5); c.far = this.inHall ? 700 : 2200;
            c.position.set(o.x + r * s * Math.sin(o.th), o.y + r * Math.cos(o.ph), o.z + r * s * Math.cos(o.th)); if (c.position.y < 0.25 && !this.under) c.position.y = 0.25;
            c.lookAt(o.x, o.y, o.z); if (this.roll) c.rotateZ(this.roll);
            if (this.net) { const on = Math.hypot(c.position.x, c.position.z) < 15.5 || c.position.z < 0; for (const n of this.net) n.visible = on; }
            if (this.lamps) for (const l of this.lamps) l.visible = l.getWorldPosition(this._l || (this._l = V(0, 0, 0))).distanceTo(c.position) > 75;
            const ox = (i.r - i.l) / 2, oy = (i.b - i.t) / 2; if (ox || oy) c.setViewOffset(this.W, this.H, ox, oy, this.W, this.H); else c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
            this.lk = 2 * Math.tan(c.fov * D2R / 2) / this.H;   // 글자표 1px 의 크기
        }
        bind() {
            const cv = this.cv, P = new Map(); let d0 = 0, z0 = 1, mv = 0, t0 = 0, mid = null, last = 0; this.pts = P; cv.style.touchAction = 'none';
            const two = () => { const [a, b] = [...P.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
            const down = e => { if (this.locked) return; try { cv.setPointerCapture(e.pointerId); } catch (x) {} P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) { mv = 0; t0 = performance.now(); this.vel.th = this.vel.ph = 0; } else if (P.size === 2) { const q = two(); d0 = q.d; z0 = this.ob.zoom; mid = q; mv = 99; } this.touched = true; this.fly = this.fly && this.fly.hard ? this.fly : null; last = performance.now(); };
            const move = e => {
                const p = P.get(e.pointerId); if (!p) { if (this.onHover && e.pointerType === 'mouse') { const b = cv.getBoundingClientRect(); this.onHover(this.hit(e.clientX - b.left, e.clientY - b.top)); } return; }
                const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; const o = this.ob, now = performance.now(), dt = Math.max(8, now - last) / 1000; last = now;
                if (P.size === 1) { mv += Math.abs(dx) + Math.abs(dy); const b = Math.min(this.W, this.H), a = -dx / b * 3.1, c = -dy / b * 2.1; if (this.onDrag && this.onDrag(dx, dy)) return; o.th += a; o.ph = clamp(o.ph + c, this.lim.ph[0] - 0.06, this.lim.ph[1] + 0.03); if (this.lim.th) o.th = clamp(o.th, this.lim.th[0], this.lim.th[1]); this.vel.th = lerp(this.vel.th, a / dt, 0.5); this.vel.ph = lerp(this.vel.ph, c / dt, 0.5); }
                else if (P.size === 2) {
                    const q = two(); o.zoom = clamp(z0 * d0 / Math.max(10, q.d), this.lim.zoom[0], this.lim.zoom[1]);
                    if (this.lim.pan && mid) { const k = o.r * 2 * Math.tan(o.fov * D2R / 2) / this.H, h = this.home.t, mx = -(q.x - mid.x) * k, mz = -(q.y - mid.y) * k, c = Math.cos(o.th), s = Math.sin(o.th); o.x = clamp(o.x + mx * c + mz * s, h[0] - this.lim.pan, h[0] + this.lim.pan); o.z = clamp(o.z - mx * s + mz * c, h[2] - this.lim.pan, h[2] + this.lim.pan); }
                    mid = q;
                }
                this.place();
            };
            const up = e => {
                if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (P.size === 1) { mv = 99; }
                if (P.size === 0 && e.type === 'pointerup' && mv < 9 && performance.now() - t0 < 450) { const b = cv.getBoundingClientRect(); this.vel.th = this.vel.ph = 0; if (this.onTap) this.onTap(this.hit((e.clientX - b.left) * this.W / b.width, (e.clientY - b.top) * this.H / b.height)); }
                if (performance.now() - last > 90) this.vel.th = this.vel.ph = 0;
            };
            cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
            cv.addEventListener('wheel', e => { if (this.locked) return; e.preventDefault(); this.touched = true; this.ob.zoom = clamp(this.ob.zoom * Math.exp(e.deltaY * 0.0012), this.lim.zoom[0], this.lim.zoom[1]); this.place(); }, { passive: false });
        }
        // 화면 좌표(px) → 세계의 점이 어디 보이나
        to2d(p, out) { const v = (this._v || (this._v = V(0, 0, 0))).copy(p).project(this.cam); out = out || {}; out.x = (v.x + 1) / 2 * this.W; out.y = (1 - v.y) / 2 * this.H; out.z = v.z; out.on = v.z > -1 && v.z < 1; return out; }
        // 누른 자리에서 가장 가까운 것: picks = [{ p: 점 | 점 여러 개, r: 반지름 px, d: 돌려줄 것 }]
        hit(x, y) {
            let best = null, bd = 1e9; const q = {};
            for (const k of this.picks) { if (k.off && k.off()) continue; const L = Array.isArray(k.p) ? k.p : [k.p], R = k.r || 24; for (let i = 0; i < L.length; i++) { this.to2d(L[i], q); if (!q.on) continue; let e = Math.hypot(q.x - x, q.y - y); if (i && k.seg) { const a = this._a, dx = q.x - a.x, dy = q.y - a.y, l = dx * dx + dy * dy, t = l ? clamp(((x - a.x) * dx + (y - a.y) * dy) / l, 0, 1) : 0; e = Math.min(e, Math.hypot(a.x + dx * t - x, a.y + dy * t - y)); } this._a = { x: q.x, y: q.y }; const s = e / R + q.z * 0.02; if (e < R && s < bd) { bd = s; best = k; } } }
            return best ? best.d : null;
        }

        // ---------- 글자표 ----------
        label(spec, pos, o) { const l = new S3E.Label(spec, pos, o); this.labels.push(l); this.over.add(l.s); return l; }
        unlabel(l) { l.dispose(); this.labels = this.labels.filter(x => x !== l); }
        // 겹치는 글자표는 덜 중요한 것을 숨김 (pri 가 큰 것 먼저)
        tidy(dt, now) {
            const L = this.labels, k = this.lk, q = {}, used = []; const sorted = L.slice().sort((a, b) => b.o.pri - a.o.pri);
            for (const l of sorted) {
                let on = l.show && (!l.o.when || l.o.when()); if (on) { this.to2d(l.pos, q); on = q.on; if (on && l.o.max) on = this.cam.position.distanceTo(l.pos) < l.o.max; if (on && l.o.back) { const c = this.cam.position; on = (c.x - l.pos.x) * l.o.back.x + (c.y - l.pos.y) * l.o.back.y + (c.z - l.pos.z) * l.o.back.z > 0; } }
                if (on) { let x = q.x - l.w * l.o.ax; const y = q.y - l.o.dy - l.h * (1 - l.o.ay); l.sx = 0; if (l.o.keep && q.x > -20 && q.x < this.W + 20) { l.sx = clamp(x, 6, this.W - l.w - 6) - x; x += l.sx; } const B = [x + 3, y + 3, x + l.w - 3, y + l.h - 3]; if (l.o.tidy) on = !used.some(u => B[0] < u[2] && B[2] > u[0] && B[1] < u[3] && B[3] > u[1]); if (on && B[2] < 0 || B[0] > this.W) on = false; if (on) used.push(B); }
                l.a = now ? (on ? 1 : 0) : clamp(l.a + (on ? dt * 5 : -dt * 6), 0, 1); l.m.opacity = l.a * (l.op == null ? 1 : l.op); l.s.visible = l.a > 0.01;
                if (l.s.visible) { l.s.position.copy(l.pos); l.s.scale.set(l.w * k, l.h * k, 1); l.s.center.set(l.o.ax - (l.sx || 0) / l.w, l.o.ay - l.o.dy / l.h); }
            }
        }

        // ---------- 시간 ----------
        // 숫자를 a → b 로 dur 초 동안 (장면이 바뀌면 clearTw 로 멈춤)
        tween(dur, fn, o) { o = o || {}; const j = { t: -(o.delay || 0), dur, fn, ease: o.ease || smooth, done: o.done }; if (this.reduced && !o.keep) { fn(1); if (o.done) o.done(); return j; } this.tw.push(j); if (!o.delay) fn(0); return j; }
        clearTw() { this.tw = []; }
        step(dt) {
            this.t += dt; const o = this.ob;
            if (this.fly) { const f = this.fly; f.t = Math.min(f.dur, f.t + dt); const k = f.ease(f.t / f.dur); for (const c in f.to) o[c] = lerp(f.a[c], f.to[c], k); if (f.t >= f.dur) { this.fly = null; f.res(); } this.place(); }
            else if (!this.pts.size) {
                const v = this.vel; let mv = false;
                if (Math.abs(v.th) > 0.002 || Math.abs(v.ph) > 0.002) { o.th += v.th * dt; o.ph += v.ph * dt; const e = Math.exp(-dt * 4.2); v.th *= e; v.ph *= e; mv = true; }
                if (this.spin && !this.touched && !this.reduced) { o.th += this.spin * dt; mv = true; }
                const a = this.lim.ph; if (o.ph < a[0]) { o.ph = lerp(o.ph, a[0], Math.min(1, dt * 9)); mv = true; } if (o.ph > a[1]) { o.ph = lerp(o.ph, a[1], Math.min(1, dt * 9)); mv = true; } if (this.lim.th) o.th = clamp(o.th, this.lim.th[0], this.lim.th[1]);
                if (mv) this.place();
            }
            for (let i = 0; i < this.tw.length; i++) { const j = this.tw[i]; j.t += dt; if (j.t >= 0) { j.fn(j.ease(clamp(j.t / j.dur, 0, 1))); if (j.t >= j.dur) { j.end = true; if (j.done) j.done(); } } } this.tw = this.tw.filter(j => !j.end);
            if (this.field && this.field.root.visible) this.field.update(dt, this.cheer || 0); if (this.onStep) this.onStep(dt, this.t);
        }
        draw(now) {
            this.tidy(this._dt || 0.016, now); const r = this.r; if (this.shadowOff != null) r.shadowMap.enabled = !this.shadowOff;
            if (this.post && !this.noPost) this.post.render(this.scene, this.cam, this.fx); else { r.setRenderTarget(null); r.render(this.scene, this.cam); }
            const ac = r.autoClear, tm = r.toneMapping; r.autoClear = false; r.toneMapping = T.NoToneMapping; r.setRenderTarget(null); r.clearDepth(); r.render(this.over, this.cam); r.autoClear = ac; r.toneMapping = tm;
        }
        start() { if (this.run || this.lost) return; this.run = true; this.lt = 0; const f = t => { if (!this.run) return; this.raf = requestAnimationFrame(f); if (document.hidden || this.busy) { this.lt = 0; return; } const raw = this.lt ? (t - this.lt) / 1000 : 0.016; this.lt = t; this._dt = Math.min(0.05, raw); this.step(this._dt); this.draw(); this.gauge(raw); }; this.raf = requestAnimationFrame(f); }
        stop() { this.run = false; cancelAnimationFrame(this.raf); }
        // 느리면 화질을 한 단계 낮춤 (처음 1초는 준비 때문에 느려서 안 봄)
        gauge(dt) { if (this.o.level != null || this.level <= 0 || this.t < 1.2) return; const L = this.fr; L.push(dt); if (L.length < 50) return; const m = L.slice().sort((a, b) => a - b)[30]; L.length = 0; if (m > 0.031) { this.level--; this.resize(this.W, this.H); if (this.level === 0 && this.field) this.field.key.castShadow = false; } }
        dispose() { this.stop(); this.labels.slice().forEach(l => l.dispose()); this.labels = []; dispose(this.scene, true); if (this.roomEnv) this.roomEnv.dispose(); if (this.fEnv) this.fEnv.dispose(); if (this.post) this.post.dispose(); this.r.renderLists.dispose(); this.r.dispose(); try { this.r.forceContextLoss(); } catch (e) {} }
    }
    S3E.Stage = Stage; S3E.FIELD = FIELD; S3E.LOOKS = LOOKS;
})();
