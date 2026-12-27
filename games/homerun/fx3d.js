// [D56] 홈런 한 방 — 영화 같은 화면 만들기(후처리). 전역 HRFX(renderer) · three.js r187 만 있으면 됨(다른 파일과 상관없음)
//   1) 장면을 밝기 제한 없는 그림(HDR)에 그림 → 2) 깊이로 구석 그늘(AO)과 발밑 접지 그림자(화면 속 광선 추적)
//   → 3) 밝은 곳만 여러 크기로 번지게(블룸 · 가로 빛줄기) → 4) 초점 흐림 → 5) 필름 톤 · 색 보정 · 또렷하게 · 비네트 · 입자
//   → 6) 작게 그린 장면을 또렷하게 키우기(../d3x/pace.js 의 UP)
//   쓰는 법: const fx = HRFX(R); fx.size(w, h, 화질 0~2, { cw 화면 너비, s 표본 수, fx 칸 }); fx.render(scene, camera, 값들)
(function () {
  'use strict';
  const T = window.THREE;
  const VS = 'out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const COMMON = `precision highp float; precision highp sampler2D; in vec2 v; out vec4 o;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }`;
  // ---------- 구석 그늘 + 접지 그림자 ----------
  const AO = COMMON + `
uniform sampler2D tD; uniform mat4 uPi, uP; uniform vec2 uPx; uniform float uR, uF, uCon; uniform vec3 uL;
vec3 P(vec2 u){ float z = textureLod(tD, u, 0.).r; vec4 p = uPi * vec4(vec3(u, z) * 2. - 1., 1.); return p.xyz / p.w; }
void main(){
  float z0 = textureLod(tD, v, 0.).r; if (z0 >= .99999) { o = vec4(1., 1., 1., 1.); return; }
  vec3 p = P(v), a = P(v + vec2(uPx.x, 0.)) - p, b = p - P(v - vec2(uPx.x, 0.)), c = P(v + vec2(0., uPx.y)) - p, d = p - P(v - vec2(0., uPx.y));
  vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
  float dep = -p.z, rp = uR * uF / dep, j = ign(gl_FragCoord.xy), ao = 0., con = 1.;
  if (rp > 1.5) { rp = min(rp, 90.); float bias = .02 + dep * .0012;
    for (int i = 0; i < NS; i++) { float k = (float(i) + .5 + j * .5) / float(NS), an = float(i) * 2.39996 + j * 6.28318; vec2 q = v + vec2(cos(an), sin(an)) * k * rp * uPx; vec3 e = P(q) - p; float dd = dot(e, e); ao += max(0., dot(n, e) - bias) / (dd + .0025 * (1. + dep * .1)) * max(0., 1. - dd / (uR * uR)) * uR * .5; }
    ao = clamp(1. - ao * 1.9 / float(NS), 0., 1.); } else ao = 1.;
#ifdef CONTACT
  // 빛 쪽으로 조금씩 나아가며 깊이와 비교 = 화면 속 광선 추적 (발밑 · 옷 주름 · 배트와 손 사이)
  if (uCon > 0. && dep < 32.) { float L = .32 + dep * .012; vec3 s = uL * L / 8., q = p + n * (.006 + dep * .0011) + s * j; for (int i = 0; i < 8; i++) { q += s; vec4 h = uP * vec4(q, 1.); vec2 u = h.xy / h.w * .5 + .5; if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) break; float g = P(u).z - q.z; if (g > .008 + dep * .0014 && g < .16 + dep * .01) { con = float(i) / 10.; break; } } con = mix(1., con, uCon * smoothstep(32., 18., dep)); }
#endif
  float w = clamp(dep / 160., 0., 1.); o = vec4(ao, con, floor(w * 255.) / 255., fract(w * 255.));
}`;
  const AOB = COMMON + `
uniform sampler2D tA; uniform vec2 uDir; float dz(vec4 a){ return a.b + a.a / 255.; }
void main(){ vec4 c = texture(tA, v); float z = dz(c), w = 1.; vec2 s = c.rg; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 q = texture(tA, v + uDir * float(i)); float k = exp(-float(i * i) * .14) * max(0., 1. - abs(dz(q) - z) * 160. / (.12 + z * 160. * .035)); s += q.rg * k; w += k; } o = vec4(s / w, c.ba); }`;
  // ---------- 빛 번짐 ----------
  const PRE = COMMON + `
uniform sampler2D tC; uniform vec2 uPx; uniform float uT; vec3 S(vec2 d){ vec3 c = min(texture(tC, v + d * uPx).rgb, vec3(60.)); return c / (1. + luma(c) * .35); }
void main(){ vec3 c = (S(vec2(-1., -1.)) + S(vec2(1., -1.)) + S(vec2(-1., 1.)) + S(vec2(1., 1.))) * .25; c = c / max(.05, 1. - luma(c) * .35); float l = max(c.r, max(c.g, c.b)), k = clamp(l - uT + .4, 0., .8); k = max(l - uT, k * k / 1.6) / max(l, 1e-4); o = vec4(c * k, 1.); }`;
  const DOWN = COMMON + `
uniform sampler2D tC; uniform vec2 uPx; void main(){ vec3 c = texture(tC, v).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 d = vec2(float(i & 1) * 2. - 1., float(i >> 1) * 2. - 1.); c += texture(tC, v + d * uPx).rgb * 2. + texture(tC, v + vec2(d.x * 2., 0.) * uPx * float(i & 1 ^ (i >> 1))).rgb * 0. ; } c += (texture(tC, v + vec2(2., 0.) * uPx).rgb + texture(tC, v - vec2(2., 0.) * uPx).rgb + texture(tC, v + vec2(0., 2.) * uPx).rgb + texture(tC, v - vec2(0., 2.) * uPx).rgb); o = vec4(c / 16., 1.); }`;
  const UP = COMMON + `
uniform sampler2D tC; uniform vec2 uPx; uniform float uK; void main(){ vec3 c = texture(tC, v).rgb * 4.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (x == 0 && y == 0) continue; c += texture(tC, v + vec2(x, y) * uPx).rgb * (x == 0 || y == 0 ? 2. : 1.); } o = vec4(c / 16. * uK, 1.); }`;
  // 초점 흐림: 반 크기 그림 + 흐린 정도(알파)를 만든 뒤, 초점에서 멀수록 넓은 동그라미로 섞음 (밝은 전구는 동그란 빛망울)
  const HALF = COMMON + `
uniform sampler2D tC, tD; uniform vec2 uPx; uniform mat4 uPi; uniform float uDof, uFz, uFr; void main(){ float z = 1e9; for (int i = 0; i < 4; i++) { vec2 u = v + (vec2(float(i & 1), float(i >> 1)) - .5) * uPx; vec4 p = uPi * vec4(vec3(u, texture(tD, u).r) * 2. - 1., 1.); z = min(z, -p.z / p.w); } o = vec4(min(texture(tC, v).rgb, vec3(12.)), clamp((abs(z - uFz) - uFr) / (uFz * .5 + uFr), 0., 1.) * uDof); }`;
  const BOKEH = COMMON + `
uniform sampler2D tH; uniform vec2 uPx; void main(){ vec4 s = texture(tH, v); float c0 = s.a, a = 0.; if (c0 < .012) { o = vec4(s.rgb, 0.); return; } s.a = 1.; for (int i = 1; i < 26; i++) { a += 2.39996; vec4 q = texture(tH, v + vec2(cos(a), sin(a)) * sqrt(float(i) / 26.) * c0 * uPx); float k = max(.015, step(c0 * .4, q.a)) * (1. + luma(min(q.rgb, vec3(6.))) * .5); s += vec4(q.rgb * k, k); } o = vec4(s.rgb / s.a, c0); }`;
  const STR = COMMON + `
uniform sampler2D tC; uniform vec2 uPx; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -9; i <= 9; i++) { float k = exp(-abs(float(i)) * .28); c += texture(tC, v + vec2(float(i) * uPx.x * 2.6, 0.)).rgb * k; w += k; } o = vec4(c / w, 1.); }`;
  // ---------- 마무리 ----------
  const FIN = COMMON + `
uniform sampler2D tC, tA, tB, tS, tD, tH; uniform vec2 uPx, uAp; uniform float uExp, uBloom, uStr, uAO, uSh, uVig, uGr, uTime, uSat, uCon, uDof, uFade; uniform vec3 uLift, uGain; uniform mat4 uPi;
vec3 aces(vec3 c){ const mat3 A = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); c = A * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return B * c; }
float vz(vec2 u){ float z = texture(tD, u).r; vec4 p = uPi * vec4(vec3(u, z) * 2. - 1., 1.); return -p.z / p.w; }
void main(){
  vec3 c = texture(tC, v).rgb;
#ifdef SHARP
  { vec3 a = texture(tC, v + vec2(0., uPx.y)).rgb, b = texture(tC, v - vec2(0., uPx.y)).rgb, d = texture(tC, v + vec2(uPx.x, 0.)).rgb, e = texture(tC, v - vec2(uPx.x, 0.)).rgb; vec3 mn = min(c, min(min(a, b), min(d, e))), mx = max(c, max(max(a, b), max(d, e))); vec3 s = c + (c * 4. - a - b - d - e) * uSh; c = clamp(s, mn * .92, mx * 1.05); }
#endif
#ifdef AOON
  { // 그늘은 반 크기로 계산 → 깊이가 비슷한 칸만 골라 섞음(가장자리 번짐 없음)
    float z = vz(v), w = 1e-4; vec2 s = vec2(w), f = v / uAp - .5, b = floor(f), r = f - b; for (int i = 0; i < 4; i++) { vec2 d = vec2(float(i & 1), float(i >> 1)); vec4 q = texture(tA, (b + d + .5) * uAp); float k = (d.x > .5 ? r.x : 1. - r.x) * (d.y > .5 ? r.y : 1. - r.y) / (.02 + abs((q.b + q.a / 255.) * 160. - min(z, 160.)) / (1. + z * .05)); s += q.rg * k; w += k; } s /= w;
    float l = luma(c), ao = mix(1., s.x, uAO), g = mix(s.y, 1., smoothstep(1.2, 3., l)); vec3 tint = mix(vec3(.10, .09, .13) * .8, vec3(1.), ao); c *= mix(tint, vec3(1.), smoothstep(1.5, 4., l)) * mix(.38, 1., g); }
#endif
#ifdef DOF
  if (uDof > 0.) { vec4 f = texture(tH, v); if (f.a > .01) { vec2 q = uPx * 1.6; f = (f * 2. + texture(tH, v + q) + texture(tH, v - q) + texture(tH, v + vec2(q.x, -q.y)) + texture(tH, v + vec2(-q.x, q.y))) / 6.; c = mix(c, f.rgb, smoothstep(.02, .22, f.a)); } }
#endif
  vec3 bl = texture(tB, v).rgb; c += bl * uBloom + texture(tS, v).rgb * vec3(.55, .75, 1.15) * uStr;
  c *= uExp; vec2 q = (v - .5) * vec2(1., .92); c *= 1. - uVig * smoothstep(.18, .85, length(q) * 1.18);
  c = clamp(aces(c * uGain) , 0., 1.); c = c + uLift * (1. - c) * (1. - c); float l = luma(c); c = mix(vec3(l), c, uSat); c = mix(c, c * c * (3. - 2. * c), uCon);
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); float gr = ign(gl_FragCoord.xy + fract(uTime) * 61.) - .5; c += gr * uGr * (1.1 - l); o = vec4(c * uFade, 1.);
}`;
  window.HRFX = R => {
    const cap = R.capabilities, ext = R.getContext().getExtension('EXT_color_buffer_float'), half = R.getContext().getExtension('EXT_color_buffer_half_float'); void cap;
    const small = !!ext && T.UnsignedInt101111Type != null, type = small ? T.UnsignedInt101111Type : T.HalfFloatType, format = small ? T.RGBFormat : T.RGBAFormat, F = { q: 2, w: 0, h: 0, ok: !!(ext || half) }; let rt = {}, chain = [];
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(), mesh = new T.Mesh(tri, null); mesh.frustumCulled = false; sc.add(mesh);
    const mat = (fs, u, def, add) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'in vec3 position;' + VS, fragmentShader: (def || '') + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, blending: add ? T.CustomBlending : T.NoBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, transparent: !!add });
    const v2 = () => new T.Vector2(), v3 = () => new T.Vector3(), m4 = () => new T.Matrix4(); let M = {};
    const make = () => { for (const k in M) M[k].dispose(); const q = F.q; M = { ao: mat(AO, { tD: null, uPi: m4(), uP: m4(), uPx: v2(), uR: .55, uF: 1, uCon: 1, uL: v3() }, `#define NS ${q > 1 ? 9 : 6}\n${q > 1 ? '#define CONTACT\n' : ''}`), aob: mat(AOB, { tA: null, uDir: v2() }), pre: mat(PRE, { tC: null, uPx: v2(), uT: 1 }), down: mat(DOWN, { tC: null, uPx: v2() }), up: mat(UP, { tC: null, uPx: v2(), uK: 1 }, '', true), str: mat(STR, { tC: null, uPx: v2() }), cp: mat(HALF, { tC: null, tD: null, uPx: v2(), uPi: m4(), uDof: 1, uFz: 5, uFr: 1 }), bk: mat(BOKEH, { tH: null, uPx: v2() }),
      fin: mat(FIN, { tC: null, tA: null, tB: null, tS: null, tD: null, tH: null, uPx: v2(), uAp: v2(), uExp: 1, uBloom: .5, uStr: .1, uAO: 1, uSh: .16, uVig: .5, uGr: .02, uTime: 0, uSat: 1, uCon: .2, uDof: 0, uFade: 1, uLift: v3(), uGain: new T.Vector3(1, 1, 1), uPi: m4() }, `${q > 0 ? '#define AOON\n#define SHARP\n' : ''}${q > 0 ? '#define DOF\n' : ''}`) }; };
    const RT = (w, h, o = {}) => new T.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type, format, depthBuffer: false, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, ...o });
    const free = () => { for (const k in rt) rt[k].dispose(); for (const c of chain) c.dispose(); rt = {}; chain = []; };
    F.size = (w, h, q, x = {}) => { w = Math.round(w); h = Math.round(h); const sm = q > 0 ? x.s || (q > 1 ? 4 : 2) : 0; F.up = !!window.D3PACE && x.cw > w * 1.04; F.fx = x.fx == null ? 3 : x.fx; if (w === F.w && h === F.h && q === F.q && sm === F.sm && rt.main) { if (!F.up && rt.o) { rt.o.dispose(); delete rt.o; } return; } F.sm = sm; if (q !== F.q || !M.fin) { F.q = q; make(); } F.w = w; F.h = h; free();
      const dt = new T.DepthTexture(w, h); dt.type = T.UnsignedIntType; dt.minFilter = dt.magFilter = T.NearestFilter; rt.main = RT(w, h, { depthBuffer: true, depthTexture: dt, samples: sm });
      if (q > 0) { rt.a = RT(w / 2, h / 2, { type: T.UnsignedByteType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); rt.b = rt.a.clone(); rt.h = RT(w / 2, h / 2, { type: T.HalfFloatType, format: T.RGBAFormat }); rt.f = rt.h.clone(); }
      const s = Math.max(2, Math.round(Math.min(w, h) / 380)); let cw = w / s, ch = h / s; for (let i = 0; i < (q > 0 ? 6 : 4) && Math.min(cw, ch) > 6; i++) { chain.push(RT(cw, ch)); cw /= 2; ch /= 2; } rt.s = RT(chain[1].width, chain[1].height); };
    const pass = (m, to, clear = true) => { mesh.material = m; R.setRenderTarget(to); R.autoClear = false; void clear; R.render(sc, cam); };
    // 첫 장면이 멈칫하지 않게: 실제로 그릴 때와 같은 조건(HDR 화면)으로 셰이더를 미리 만듦
    F.warm = (scene, camera) => {
      const tm = R.toneMapping, old = R.getRenderTarget(); R.toneMapping = T.NoToneMapping; R.setRenderTarget(rt.main || null);
      try { R.compile(scene, camera); } catch (e) {} R.setRenderTarget(old); R.toneMapping = tm;
    };
    F.render = (scene, camera, p = {}) => {
      const old = R.autoClear, tm = R.toneMapping; R.toneMapping = T.NoToneMapping; R.setRenderTarget(rt.main); R.autoClear = true; R.render(scene, camera); R.autoClear = false; const sm = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; const C = rt.main.texture, D = rt.main.depthTexture, w = F.w, h = F.h, U = k => M[k].uniforms;
      if (F.q > 0) { const u = U('ao'); u.tD.value = D; u.uPi.value.copy(camera.projectionMatrixInverse); u.uP.value.copy(camera.projectionMatrix); u.uPx.value.set(2 / w, 2 / h); u.uF.value = camera.projectionMatrix.elements[5] * h / 4; u.uR.value = p.aoR || .55; u.uCon.value = p.contact == null ? 1 : p.contact; if (p.light) u.uL.value.copy(p.light).transformDirection(camera.matrixWorldInverse); pass(M.ao, rt.a); for (let i = 0; i < 2; i++) { const b = U('aob'); b.tA.value = (i ? rt.b : rt.a).texture; b.uDir.value.set(i ? 0 : 2 / w, i ? 2 / h : 0); pass(M.aob, i ? rt.a : rt.b); } }
      { const u = U('pre'); u.tC.value = C; const s = w / chain[0].width / 2; u.uPx.value.set(s / w, s / h); u.uT.value = p.th == null ? 1.1 : p.th; pass(M.pre, chain[0]); }
      for (let i = 1; i < chain.length; i++) { const u = U('down'); u.tC.value = chain[i - 1].texture; u.uPx.value.set(1 / chain[i - 1].width, 1 / chain[i - 1].height); pass(M.down, chain[i]); }
      { const u = U('str'); u.tC.value = chain[1].texture; u.uPx.value.set(1 / chain[1].width, 0); pass(M.str, rt.s); }
      for (let i = chain.length - 1; i > 0; i--) { const u = U('up'); u.tC.value = chain[i].texture; u.uPx.value.set(1 / chain[i].width, 1 / chain[i].height); u.uK.value = .92; pass(M.up, chain[i - 1]); }
      const dof = F.q > 0 && F.fx > 0 && p.dof ? p.dof : 0; if (dof) { const u = U('cp'); u.tC.value = C; u.tD.value = D; u.uPi.value.copy(camera.projectionMatrixInverse); u.uPx.value.set(1 / w, 1 / h); u.uDof.value = dof; u.uFz.value = p.focus || 5; u.uFr.value = p.range == null ? 1 : p.range; pass(M.cp, rt.h); const k = U('bk'), n = (p.blur || 20) * h / 1000; k.tH.value = rt.h.texture; k.uPx.value.set(n / w, n / h); pass(M.bk, rt.f); }
      const u = U('fin'); u.tC.value = C; u.tD.value = D; u.tA.value = rt.a ? rt.a.texture : null; u.tB.value = chain[0].texture; u.tS.value = rt.s.texture; u.tH.value = rt.f ? rt.f.texture : null; u.uPx.value.set(1 / w, 1 / h); if (rt.a) u.uAp.value.set(1 / rt.a.width, 1 / rt.a.height); u.uPi.value.copy(camera.projectionMatrixInverse);
      u.uExp.value = p.exp || 1; u.uBloom.value = p.bloom == null ? .16 : p.bloom; u.uStr.value = p.streak == null ? .1 : p.streak; u.uAO.value = p.ao == null ? 1 : p.ao; u.uSh.value = p.sharp == null ? .14 : p.sharp; u.uVig.value = p.vig == null ? .45 : p.vig; u.uGr.value = p.grain == null ? .022 : p.grain; u.uTime.value = (p.t || 0) % 10; u.uSat.value = p.sat || 1; u.uCon.value = p.con == null ? .2 : p.con; u.uDof.value = dof; u.uFade.value = p.fade == null ? 1 : p.fade; if (p.lift) u.uLift.value.set(...p.lift); if (p.gain) u.uGain.value.set(...p.gain);
      if (F.up) { rt.o = rt.o || RT(w, h, { type: T.UnsignedByteType, format: T.RGBAFormat }); M.big = M.big || new T.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: window.D3PACE.UP, uniforms: { tC: { value: null }, uS: { value: v2() }, uK: { value: .7 } }, depthTest: false, depthWrite: false, toneMapped: false }); pass(M.fin, rt.o); M.big.uniforms.tC.value = rt.o.texture; M.big.uniforms.uS.value.set(w, h); pass(M.big, null); } else pass(M.fin, null); R.autoClear = old; R.toneMapping = tm; R.shadowMap.autoUpdate = sm;
    };
    F.dispose = () => { free(); for (const k in M) M[k].dispose(); }; return F;
  };
})();
