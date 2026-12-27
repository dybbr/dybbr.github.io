// [D56-01][D57-02] 화면 마무리(games/d3x/post.js) — 영화 · 콘솔 게임처럼 다듬는 단계
//   1) 밝기를 줄이지 않은 채(HDR) 그림 → 2) 구석 그늘(AO) · 바닥 반사(화면 안에서 광선을 쏘아 맞는 곳을 찾음 = SSR) → 3) 빛 번짐(블룸) · 빛줄기 → 4) 초점 흐림 → 5) 톤 · 색 보정 → 6) 또렷하게 키우기
//   전용 레이트레이싱 칩은 브라우저가 아직 못 쓰므로, 화면에 보이는 것끼리만 광선을 따라감
//   빠르게: 장면은 D3PACE 가 정한 크기로 작게 그리고, 거리만 담은 반 크기 그림(lz)을 한 번 만들어 그늘 · 반사 · 흐림이 같이 씀. 마지막에 잔 무늬를 살려 화면 크기로 키움
//   D3.post.set({ bloom, thr, ao, aoR, vig, sat, con, tint, dof:{z, r, max}, rays:{x, y, k} }) · D3.reflect(재질, 세기) = 비치는 바닥
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, V2 = T.Vector2, V3 = T.Vector3;
  const P = D3.post = { on: false, ssr: 0, U: { bloom: .55, thr: 1.0, ao: 1, aoR: 0, vig: .34, sat: 1.06, con: 1.05, exp: 1, grain: .012, tint: [1, 1, 1], shad: [1, 1, 1], ca: 0 }, dof: null, rays: null };
  P.set = o => { for (const k in o) if (k === 'dof' || k === 'rays') P[k] = o[k]; else P.U[k] = o[k]; };
  // 비치는 재질: 바닥 알파에 (1 - 반사 세기)를 적어 두면 마무리 단계가 거기에만 반사를 더함
  D3.reflect = (m, k = .5) => { P.ssr++; const o = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { o && o.call(m, s, r); s.uniforms.uRf = m.userData.rf; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRf;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif(uRf>0.)gl_FragColor.a=1.-uRf;'); }; m.userData.rf = { value: k }; m.customProgramCacheKey = () => key.call(m) + 'rf'; m.needsUpdate = true; return m; };
  const VS = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const mesh = new T.Mesh(tri), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); mesh.frustumCulled = false; sc.add(mesh); sc.matrixWorldAutoUpdate = false;
  const mk = (fs, u, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), depthTest: false, depthWrite: false, toneMapped: false, ...o });
  // 자리 되살리기: 반 크기 거리 그림(tZ) + uQ = 1/투영 배율(x, y) · 치우침(z, w)
  const DP = 'uniform sampler2D tZ;uniform vec4 uQ;uniform vec2 uPx;\nvec3 vp(vec2 u){float z=texture2D(tZ,u).r;return vec3((u*2.-1.+uQ.zw)*uQ.xy*z,-z);}\nvec2 pj(vec3 q){return (q.xy/(uQ.xy*-q.z)-uQ.zw)*.5+.5;}\nvec3 nrm(vec2 u,vec3 p){vec3 r=vp(u+vec2(uPx.x,0.))-p,l=p-vp(u-vec2(uPx.x,0.)),t=vp(u+vec2(0.,uPx.y))-p,b=p-vp(u-vec2(0.,uPx.y));vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(t.z)<abs(b.z)?t:b;return normalize(cross(dx,dy));}\nfloat ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n';
  const M = {};
  M.lz = mk('uniform sampler2D tD;uniform vec2 uZ;void main(){gl_FragColor=vec4(uZ.y/(texture2D(tD,v).r*2.-1.+uZ.x),0.,0.,1.);}', { tD: null, uZ: new V2() });
  M.ao = mk(DP + `uniform float uR,uFar;void main(){float z=texture2D(tZ,v).r;if(z>=uFar*.995){gl_FragColor=vec4(1.,z,0.,1.);return;}vec3 p=vp(v),n=nrm(v,p);float sr=min(uR/uQ.y*.5/z,.16);float a0=ign(gl_FragCoord.xy)*6.2831,s=0.,j=ign(gl_FragCoord.yx+7.)*.5+.5;vec2 asp=vec2(uPx.x/uPx.y,1.);const int N=8;
    for(int i=0;i<N;i++){float k=(float(i)+j)/float(N),a=a0+float(i)*2.3999632;vec3 q=vp(v+vec2(cos(a),sin(a))*asp*sr*sqrt(k))-p;float dd=dot(q,q),x=max(0.,dot(q,n)-.02*uR)/(sqrt(dd)+.0001*uR);s+=x*smoothstep(uR*uR*1.6,0.,dd);}
    float ao=clamp(1.-s/float(N)*1.9,0.,1.);gl_FragColor=vec4(mix(ao,1.,smoothstep(.5,1.,z/uFar)),z,0.,1.);}`, { tZ: null, uQ: new T.Vector4(), uPx: new V2(), uR: 1, uFar: 1e4 });
  M.aob = mk('uniform sampler2D tA;uniform vec2 uPx;void main(){float z=texture2D(tA,v).g,s=0.,w=1e-4;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=texture2D(tA,v+(vec2(i,j)+.5)*uPx).rg;float k=exp(-abs(q.g-z)/(z*.01+1e-5));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w);}', { tA: null, uPx: new V2() });
  const ssr = (n, g) => mk(DP + `uniform sampler2D tC;uniform float uR;void main(){float rf=1.-texture2D(tC,v).a;if(rf<.02){gl_FragColor=vec4(0.);return;}vec3 p=vp(v),n=nrm(v,p),e=normalize(p),r=reflect(e,n);float t=uR*.12*(1.+ign(gl_FragCoord.xy)*.8),st=t;vec3 o=vec3(0.),q;vec2 u;bool hit=false;
    for(int i=0;i<${n};i++){q=p+r*t;if(q.z>-.001)break;u=pj(q);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float d=-texture2D(tZ,u).r-q.z;if(d>0.&&d<st*2.2+uR*.25){hit=true;break;}st*=${g};t+=st;}
    if(hit){float a=t-st,b=t;for(int i=0;i<5;i++){float m=(a+b)*.5;q=p+r*m;u=pj(q);if(-texture2D(tZ,u).r>q.z)b=m;else a=m;}vec2 g=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(0.),vec2(.08),1.-u);o=min(texture2D(tC,u).rgb,vec3(1.1))*g.x*g.y;}
    float f=.35+.65*pow(1.-max(0.,dot(-e,n)),3.);gl_FragColor=vec4(o*f*rf,1.);}`, { tC: null, tZ: null, uQ: new T.Vector4(), uPx: new V2(), uR: 1 });
  M.ssr = ssr(20, '1.25'); M.ssr2 = ssr(12, '1.45');
  const TAP = 'vec3 g(vec2 o){return texture2D(tC,v+o*uPx).rgb;}\n';
  M.dn = mk('uniform sampler2D tC;uniform vec2 uPx;uniform float uT;\n' + TAP + 'void main(){vec3 a=g(vec2(-2.,2.)),b=g(vec2(0.,2.)),c=g(vec2(2.,2.)),d=g(vec2(-2.,0.)),e=g(vec2(0.)),f=g(vec2(2.,0.)),h=g(vec2(-2.,-2.)),i=g(vec2(0.,-2.)),j=g(vec2(2.,-2.)),k=g(vec2(-1.,1.)),l=g(vec2(1.,1.)),m=g(vec2(-1.,-1.)),n=g(vec2(1.,-1.));vec3 q=e*.125+(a+c+h+j)*.03125+(b+d+f+i)*.0625+(k+l+m+n)*.125;if(uT>0.){q=min(q,vec3(24.));float br=max(q.r,max(q.g,q.b)),kn=uT*.5,sf=clamp(br-uT+kn,0.,2.*kn);sf=sf*sf/(4.*kn+1e-4);q*=max(sf,br-uT)/max(br,1e-4);q/=1.+max(q.r,max(q.g,q.b))*.06;}gl_FragColor=vec4(q,1.);}', { tC: null, uPx: new V2(), uT: 0 });
  M.up = mk('uniform sampler2D tC;uniform vec2 uPx;uniform float uK;\n' + TAP + 'void main(){vec3 q=g(vec2(0.))*4.+(g(vec2(-1.,0.))+g(vec2(1.,0.))+g(vec2(0.,1.))+g(vec2(0.,-1.)))*2.+g(vec2(-1.,1.))+g(vec2(1.,1.))+g(vec2(-1.,-1.))+g(vec2(1.,-1.));gl_FragColor=vec4(q/16.*uK,1.);}', { tC: null, uPx: new V2(), uK: 1 }, );
  M.up.blending = T.CustomBlending; M.up.blendSrc = T.OneFactor; M.up.blendDst = T.OneFactor; M.up.transparent = true;
  // 초점 흐림: 멀리(또는 가까이) 있는 것만 동그란 빛망울로. hf = 반 크기 그림 + 흐린 정도(알파)
  M.hf = mk('uniform sampler2D tC,tZ;uniform vec3 uF;void main(){float z=texture2D(tZ,v).r;gl_FragColor=vec4(min(texture2D(tC,v).rgb,vec3(7.)),clamp((abs(z-uF.x)-uF.y)/uF.x,0.,1.)*uF.z);}', { tC: null, tZ: null, uF: new V3() });
  const dof = n => mk(`uniform sampler2D tC;uniform vec2 uPx;void main(){vec4 s=texture2D(tC,v);float c0=s.a,a=0.;if(c0<.012){gl_FragColor=vec4(s.rgb,0.);return;}vec2 px=uPx*c0*9.;s.a=1.;for(int i=1;i<${n};i++){a+=2.39996;vec4 q=texture2D(tC,v+vec2(cos(a),sin(a))*sqrt(float(i)/${n}.)*px);float k=max(.02,step(c0*.35,q.a))*(1.+dot(q.rgb,vec3(.16)));s+=vec4(q.rgb*k,k);}gl_FragColor=vec4(s.rgb/s.a,c0);}`, { tC: null, uPx: new V2() });
  M.dof = dof(22); M.dof2 = dof(12);
  if (window.D3PACE) M.fin = mk(D3PACE.UP.replace('varying vec2 v;', ''), { tC: null, uS: new V2(), uK: .7 });
  M.out = mk(`uniform sampler2D tC,tA,tB,tS,tF;uniform float uAO,uBl,uEx,uVi,uSa,uCo,uGr,uTi,uCa,uSS,uDF;uniform vec3 uTn,uSh,uRy;uniform vec2 uPx;
    float gt(float x){const float P=1.,a=1.02,m=.24,l=.42,c=1.24,b=0.;float l0=((P-m)*l)/a,S0=m+l0,S1=m+a*l0,C2=(a*P)/(P-S1),CP=-C2/P;float w0=1.-smoothstep(0.,m,x),w2=step(m+l0,x),w1=1.-w0-w2;float Tt=m*pow(x/m,c)+b,S=P-(P-S1)*exp(CP*(x-S0)),L=m+a*(x-m);return Tt*w0+L*w1+S*w2;}
    vec3 tm(vec3 c){float p=max(c.r,max(c.g,c.b));vec3 a=vec3(gt(c.r),gt(c.g),gt(c.b));float q=gt(p);vec3 h=c/max(p,1e-5)*q;h=mix(h,vec3(q),smoothstep(1.2,9.,p)*.75);return mix(a,h,.55);}
    void main(){vec2 u=v;vec4 s=texture2D(tC,u);vec3 c=s.rgb;
      if(uCa>0.){vec2 d=(u-.5)*dot(u-.5,u-.5)*uCa;c.r=texture2D(tC,u+d).r;c.b=texture2D(tC,u-d).b;}
      if(uDF>0.){vec4 f=texture2D(tF,u);if(f.a>.02){vec2 o=uPx*.75;f=(f*2.+texture2D(tF,u+o)+texture2D(tF,u-o)+texture2D(tF,u+vec2(o.x,-o.y))+texture2D(tF,u+vec2(-o.x,o.y)))/6.;c=mix(c,f.rgb,smoothstep(.04,.3,f.a));}}
      if(uAO>0.){float a=mix(1.,texture2D(tA,u).r,uAO);vec3 al=clamp(c,0.,1.);c*=mix(vec3(a),pow(vec3(a),1.-.5*al),.8);}
      if(uSS>0.&&s.a<.985)c+=(texture2D(tS,u).rgb*2.+texture2D(tS,u+uPx*vec2(1.5,.5)).rgb+texture2D(tS,u+uPx*vec2(-.5,1.5)).rgb+texture2D(tS,u+uPx*vec2(-1.5,-.5)).rgb+texture2D(tS,u+uPx*vec2(.5,-1.5)).rgb)/6.;
      c+=texture2D(tB,u).rgb*uBl;
      if(uRy.z>0.){vec2 d=(uRy.xy-u)/14.;vec3 r=vec3(0.);float w=1.,g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));vec2 q=u+d*g;for(int i=0;i<14;i++){r+=texture2D(tB,q).rgb*w;w*=.9;q+=d;}c+=r*uRy.z*.07;}
      c*=uEx*uTn;c=tm(max(c,0.));float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSa);c=mix(c*uSh,c,smoothstep(0.,.55,l));c=clamp((c-.18)*uCo+.18,0.,1.);
      vec2 q=(v-.5)*vec2(1.,.92);c*=1.-uVi*smoothstep(.18,.82,dot(q,q)*2.);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(fract(sin(dot(gl_FragCoord.xy+uTi,vec2(12.9898,78.233)))*43758.5453)-.5)*uGr;gl_FragColor=vec4(c,1.);}`, { tC: null, tA: null, tB: null, tS: null, tF: null, uAO: 0, uBl: .5, uEx: 1, uVi: 0, uSa: 1, uCo: 1, uGr: 0, uTi: 0, uCa: 0, uSS: 0, uDF: 0, uTn: new V3(1, 1, 1), uSh: new V3(1, 1, 1), uRy: new V3(), uPx: new V2() });

  let RT = null, W = 0, H = 0, S = 0; const LF = T.LinearFilter, NF = T.NearestFilter, half = (w, h, o = {}) => { const t = new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: T.HalfFloatType, depthBuffer: false, magFilter: LF, minFilter: LF, ...o }); t.texture.generateMipmaps = false; return t; };
  // cw × ch = 화면(캔버스) · w × h = 장면을 그리는 판 · L = 크기 칸(D3PACE.l)
  P.size = (cw, ch, w, h, L) => {
    w = Math.round(w); h = Math.round(h); S = L.s; P.fx = L.fx; P.up = cw > w * 1.04; P.cw = cw; P.ch = ch; const g = D3.R.getContext(), f32 = g.getExtension('EXT_color_buffer_float'); if (D3.Q < 1 || !(f32 || g.getExtension('EXT_color_buffer_half_float'))) { P.free(); P.on = false; return; }
    if (RT && w === W && h === H && RT.s4 === S && !RT.z === !L.fx) { if (!P.up && RT.o) { RT.o.dispose(); RT.o = null; } return; } P.free(); W = w; H = h; P.on = true; RT = { s4: S, c: half(w, h, { depthBuffer: true, samples: S, depthTexture: new T.DepthTexture(w, h) }), b: [] };
    const sm = f32 && T.UnsignedInt101111Type != null ? { type: T.UnsignedInt101111Type, format: T.RGBFormat } : {}; RT.sm = sm; for (let i = 1, a = w, b = h; i < 7 && Math.min(a, b) > 12; i++) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); RT.b.push(half(a, b, sm)); }
    if (L.fx > 0) { RT.z = half(w / 2, h / 2, { type: f32 ? T.FloatType : T.HalfFloatType, format: T.RedFormat, minFilter: NF, magFilter: NF }); RT.a = half(w / 2, h / 2, { format: T.RGFormat, minFilter: NF, magFilter: NF }); RT.a2 = half(w / 2, h / 2, { type: T.UnsignedByteType, format: T.RedFormat }); }
  };
  P.free = () => { if (!RT) return; RT.c.depthTexture.dispose(); [RT.c, ...RT.b, RT.z, RT.a, RT.a2, RT.s, RT.f, RT.h, RT.o].forEach(t => t && t.dispose()); RT = null; };
  const pass = (m, to, u) => { const U = m.uniforms; for (const k in u) { const x = u[k], o = U[k].value; if (o && o.isVector2) o.set(x[0], x[1]); else if (o && o.isVector3) o.set(x[0], x[1], x[2]); else if (o && o.isVector4) o.set(x[0], x[1], x[2], x[3]); else U[k].value = x; } mesh.material = m; D3.R.setRenderTarget(to); D3.R.render(sc, cam); };
  P.target = () => RT && RT.c;
  P.render = draw => {
    const R = D3.R, C = D3.cam, U = P.U; R.setRenderTarget(RT.c); draw(R); const ac = R.autoClear, sa = R.shadowMap.autoUpdate; R.autoClear = false; R.shadowMap.autoUpdate = false;
    const cT = RT.c.texture, B = RT.b, e = C.projectionMatrix.elements, uQ = [1 / e[0], 1 / e[5], e[8], e[9]], far = C.far, un = U.aoR || (C === D3.pcam ? 26 : .3), hp = [2 / W, 2 / H], fx = P.fx, pk = D3.pk || 0; let ao = 0, ss = 0, df = 0;
    if (RT.z) {
      const isA = U.ao > 0 && !P.noAO, isS = P.ssr > 0 && fx > 1, isF = !!P.dof; if (isA || isS || isF) pass(M.lz, RT.z, { tD: RT.c.depthTexture, uZ: [e[10], e[14]] });
      if (isA) { ao = U.ao; pass(M.ao, RT.a, { tZ: RT.z.texture, uQ, uPx: hp, uR: un, uFar: far }); pass(M.aob, RT.a2, { tA: RT.a.texture, uPx: hp }); }
      if (isS) { RT.s = RT.s || half(W / 2, H / 2, RT.sm); ss = 1; pass(fx > 2 ? M.ssr : M.ssr2, RT.s, { tC: cT, tZ: RT.z.texture, uQ, uPx: hp, uR: un }); }
      if (isF) { RT.h = RT.h || half(W / 2, H / 2); RT.f = RT.f || half(W / 2, H / 2); df = 1; pass(M.hf, RT.h, { tC: cT, tZ: RT.z.texture, uF: [P.dof.z, P.dof.r, P.dof.max || 1] }); pass(fx > 2 ? M.dof : M.dof2, RT.f, { tC: RT.h.texture, uPx: [H / W * .0024 * 1.4, .0024 * 1.4] }); }
    }
    pass(M.dn, B[0], { tC: cT, uPx: [1 / W, 1 / H], uT: U.thr }); for (let i = 1; i < B.length; i++) pass(M.dn, B[i], { tC: B[i - 1].texture, uPx: [1 / B[i - 1].width, 1 / B[i - 1].height], uT: 0 }); for (let i = B.length - 1; i > 0; i--) pass(M.up, B[i - 1], { tC: B[i].texture, uPx: [1 / B[i].width, 1 / B[i].height], uK: .92 });
    if (P.up && !RT.o) RT.o = half(W, H, { type: T.UnsignedByteType });
    pass(M.out, P.up ? RT.o : null, { tC: cT, tA: RT.a2 ? RT.a2.texture : null, tB: B[0].texture, tS: RT.s ? RT.s.texture : null, tF: RT.f ? RT.f.texture : null, uAO: ao, uBl: U.bloom / B.length * 1.6 * (1 + pk * .8), uEx: U.exp * (1 + pk * .1), uVi: U.vig, uSa: U.sat, uCo: U.con, uGr: U.grain, uTi: D3.t % 7, uCa: U.ca + (D3.calm ? 0 : pk * .02), uSS: ss, uDF: df, uTn: U.tint, uSh: U.shad, uRy: P.rays && !D3.calm ? [P.rays.x, P.rays.y, P.rays.k] : [0, 0, 0], uPx: hp });
    if (P.up) pass(M.fin, null, { tC: RT.o.texture, uS: [W, H] });
    R.autoClear = ac; R.shadowMap.autoUpdate = sa;
  };
})();
