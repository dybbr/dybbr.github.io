// [D53-01] 3D 야구장 (games/d3x/world.js) — 단위 m. 홈플레이트가 원점, 가운데 담장이 -z 쪽
//   D3.stadium({ mood, live }) → 묶음 (tick(dt) · cheer(세기)). 관중은 한 번에 그리기(InstancedMesh)
//   D3.backdrop({ mood }) → 구장을 한 번만 그려 둔 배경(흐림 조절) : 판 게임 뒤에 깔아 가볍게
(function () {
  'use strict';
  const D3 = window.D3, T = D3.T, PI = Math.PI;
  const CX = 0, CZ = -24, RW = 42;       // 담장 원: 가운데 (0, -24) · 반지름 42 → 가운데 담장 66m
  D3.FIELD = { B: 20, CZ, RW }; const B = 20, H = B / Math.SQRT2;
  D3.BASES = { home: [0, 0], b1: [H, -H], b2: [0, -H * 2], b3: [-H, -H] };
  const SKY = { night: [['#060b2a', 0], ['#0f1d5c', .55], ['#31479e', .9], ['#5a6fc0', 1]], day: [['#1f78e0', 0], ['#5cb0fb', .55], ['#c9e9ff', .95], ['#eef9ff', 1]], dusk: [['#1c2068', 0], ['#7a3f92', .5], ['#e8708a', .8], ['#ffc27a', 1]] };
  const TINT = { night: { g1: '#2f8a35', g2: '#267a2e', d: '#a8663a' }, day: { g1: '#58b83e', g2: '#4aa636', d: '#c98a54' }, dusk: { g1: '#4a9a3c', g2: '#3f8a36', d: '#b87446' } };

  // ---------- 잔디 · 흙: 광선 추적으로 찍은 결(assets/tex)을 이어 붙임 ----------
  const LV = { night: { g: [1.6, 1.62, 1.3], d: [.76, .69, .64] }, day: { g: [1.9, 1.9, 1.4], d: [.90, .82, .75] }, dusk: { g: [1.55, 1.7, 1.3], d: [.54, .68, .74] } };
  const tile = (nm, m, k) => D3.geo('tl_' + nm + m, () => D3.canvas(512, 512, (g, W, H) => { const im = D3.IM[nm]; if (!im) { g.fillStyle = nm === 'dirt' ? '#b0713f' : '#2f8a35'; g.fillRect(0, 0, W, H); return; } g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H), q = d.data, f = (LV[m] || LV.night)[k]; for (let i = 0; i < q.length; i += 4) { q[i] = Math.min(255, q[i] * Math.pow(f[0], .62)); q[i + 1] = Math.min(255, q[i + 1] * Math.pow(f[1], .62)); q[i + 2] = Math.min(255, q[i + 2] * Math.pow(f[2], .62)); } g.putImageData(d, 0, 0); }));
  const rtex = (t, rep, gk) => { const c = t.clone(); c.wrapS = c.wrapT = T.RepeatWrapping; c.repeat.set(...rep); c.userData = { gk }; c.needsUpdate = true; return c; };
  // 잔디: 한 장 = 깎은 줄 두 개 (가로) × 살짝 (세로), 안에 풀잎 결 4 × 4
  D3.grassTex = (m = 'night', rep = [1, 1]) => rtex(D3.geo('gt' + m, () => { const N = D3.Q > 1 ? 2048 : 1024, t = D3.ctex(N, N, (g, W, H) => { const s = tile('grass', m, 'g'), n = 4, u = W / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.drawImage(s, i * u, j * u, u, u); const st = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; st(0, 0, W / 2, H, 'rgba(255,255,170,.13)'); st(W / 2, 0, W / 2, H, 'rgba(0,26,8,.20)'); st(0, 0, W, H / 2, 'rgba(255,255,190,.045)'); }, { repeat: true }); t.anisotropy = D3.AF; return t; }), rep, 'grass');
  D3.dirtTex = (m = 'night', rep = [1, 1]) => rtex(D3.geo('dt' + m, () => { const N = D3.Q > 1 ? 1024 : 512, t = D3.ctex(N, N, (g, W, H) => { const s = tile('dirt', m, 'd'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.drawImage(s, i * W / 2, j * H / 2, W / 2, H / 2); const r = D3.rnd(4); for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, R = W * (.06 + r() * .12), q = g.createRadialGradient(x, y, 0, x, y, R), c = r() > .5 ? '255,225,180' : '70,30,10'; q.addColorStop(0, `rgba(${c},.09)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; for (const [a, b] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) { g.save(); g.translate(a, b); g.fillRect(x - R, y - R, R * 2, R * 2); g.restore(); } } }, { repeat: true }); t.anisotropy = D3.AF; return t; }), rep, 'dirt');
  const itex = (nm, data) => D3.geo('it_' + nm, () => { const im = D3.IM[nm], t = im ? new T.Texture(im) : new T.DataTexture(new Uint8Array(data ? [128, 128, 255, 255] : [120, 120, 120, 255]), 1, 1); t.colorSpace = data ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = D3.AF; t.needsUpdate = true; return t; }); D3.itex = itex;
  // 잔디 · 흙 그림을 쓰는 재질에 결(법선)을 저절로 붙임
  D3.enrich = ob => ob.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { const u = m && m.map && m.map.userData; if (!u || !u.gk || m.normalMap || !m.isMeshStandardMaterial || !D3.IM[u.gk + '_n'] || D3.Q < 1) continue; const n = itex(u.gk + '_n', 1).clone(), k = u.gk === 'grass' ? 4 : 2; n.repeat.copy(m.map.repeat).multiplyScalar(k); n.offset.copy(m.map.offset).multiplyScalar(k); n.rotation = m.map.rotation; n.needsUpdate = true; m.normalMap = n; m.normalScale.setScalar(u.gk === 'grass' ? .55 : .9); m.roughness = Math.max(m.roughness, .88); m.needsUpdate = true; } });
  // 바닥 한 겹 (모양 → 눕힌 판). 겹치는 차례는 renderOrder 로 (깊이 싸움 없음)
  const uvWorld = (g, k) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / k, p.getZ(i) / k); return g; };
  const flat = (shape, mat, y, ord, k = 10) => { const g = new T.ShapeGeometry(shape, 28); g.rotateX(-PI / 2); uvWorld(g, k); const m = new T.Mesh(g, mat); m.position.y = y; m.renderOrder = ord; m.receiveShadow = true; return m; };
  const ground = (tex, o = {}) => new T.MeshStandardMaterial({ map: tex, roughness: .95, metalness: 0, depthWrite: o.dw !== false, envMapIntensity: .5 });
  // ---------- 야구장 바닥 (한 장): 흙 · 잔디 경계 · 분필 줄을 화소마다 계산해 아무리 가까이 가도 또렷함 ----------
  D3.fieldMat = (mood, o = {}) => {
    const m = new T.MeshStandardMaterial({ roughness: .94, envMapIntensity: .55 }), L = LV[mood] || LV.night; if (!D3.IM.grass) { m.color.set('#2f8a35'); return m; }
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tG: { value: itex('grass') }, tGn: { value: itex('grass_n', 1) }, tDi: { value: itex('dirt') }, tDn: { value: itex('dirt_n', 1) }, uG: { value: new T.Vector3(...L.g) }, uD: { value: new T.Vector3(...L.d) }, uK: { value: new T.Vector4(o.gs || .55, o.ds || .34, o.track === false ? 0 : 1, o.stripe || 3.2) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=vec2(position.x,-position.z);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vF;uniform mat3 normalMatrix;uniform sampler2D tG,tGn,tDi,tDn;uniform vec3 uG,uD;uniform vec4 uK;float fM;vec3 fN;const float B0=${B.toFixed(4)},H0=${H.toFixed(4)},CZ0=${(-CZ).toFixed(1)},RW0=${RW.toFixed(1)};
        float ln(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-t*d);}
        float dsd(vec2 p){float d=length(p-vec2(0.,H0*.97))-B0*1.06;d=max(d,abs(p.x)-(p.y+1.4));float q=(abs(p.x)+abs(p.y-H0)-H0)*.7071+1.7;d=max(d,-q);d=min(d,length(p)-4.);d=min(d,length(vec2(abs(p.x)-H0,p.y-H0))-2.9);d=min(d,length(p-vec2(0.,2.*H0))-2.9);d=min(d,length(p-vec2(0.,H0*.95))-2.9);if(uK.z>.5)d=min(d,-(length(p-vec2(0.,CZ0))-(RW0-4.2)));return d;}`)
        .replace('#include <map_fragment>', `vec2 p=vF;float n1=texture2D(tDi,p*.043).g,n2=texture2D(tG,p*.021+.3).g,sd=dsd(p)+(n1-.5)*.7+(texture2D(tG,p*.3).g-.35)*.22,fw=fwidth(sd)*.8+.02;fM=smoothstep(fw,-fw,sd);
          vec3 g1=texture2D(tG,p*uK.x).rgb,g2=texture2D(tG,vec2(p.y,-p.x)*uK.x*.41+.17).rgb;vec3 gc=mix(g1,g2,.38)*uG;vec2 sw=vec2(fwidth(p.x),fwidth(p.y))*.9+.03;float sx=smoothstep(-sw.x,sw.x,sin(p.x*3.14159/uK.w)*uK.w*.318),sy=smoothstep(-sw.y,sw.y,sin(p.y*3.14159/uK.w)*uK.w*.318);gc*=(.80+.40*sx)*(.93+.14*sy)*(.80+.55*n2);gc*=1.-.42*exp(-max(sd,0.)*7.);
          vec3 d1=texture2D(tDi,p*uK.y).rgb,d2=texture2D(tDi,vec2(p.y,p.x)*uK.y*.31+.4).rgb;vec3 dc=mix(d1,d2,.4)*uD*(.72+.55*n1);dc*=1.-.18*exp(min(sd,0.)*3.);vec3 fc=mix(gc,dc,fM);
          vec2 a=vec2(abs(p.x),p.y);float w=.085,c=ln(a,vec2(.5),vec2(RW0*.95))-w;vec2 bq=abs(vec2(a.x-1.4,p.y))-vec2(.66,1.05);float bx=abs(max(bq.x,bq.y))-.045;c=min(c,max(bx,-9.));float cw=fwidth(c)*.8+.008;float ck=smoothstep(cw,-cw,c+(texture2D(tDi,p*.9).r-.6)*.05);fc=mix(fc,vec3(.86,.85,.80),ck*.92);fc=mix(fc,vec3(.022,.028,.05),smoothstep(RW0+.4,RW0+1.6,length(p-vec2(0.,CZ0))));diffuseColor.rgb*=fc;
          vec3 gn=texture2D(tGn,p*uK.x).xyz*2.-1.,dn=texture2D(tDn,p*uK.y).xyz*2.-1.;gn.xy=gn.xy*.55+vec2(0.,(sx-.5)*.22);dn.xy*=1.1;fN=normalize(mix(gn,dn,fM));`)
        .replace('#include <normal_fragment_maps>', 'normal=normalize(normalMatrix*vec3(fN.x,fN.z,-fN.y))*faceDirection;');
    }; m.customProgramCacheKey = () => 'field1'; return m;
  };
  // ---------- 가로줄 바닥 한 줄: k = grassA · grassB · run · ball · cart · fast · home  (줄 하나 = z 로 1칸, 세상 좌표로 결을 이어서 이음새 없음) ----------
  const LANE = { grassA: 0, grassB: 1, run: 2, ball: 3, cart: 4, fast: 5, home: 6 };
  D3.laneMat = (k, o = {}) => D3.geo('lane_' + k + (o.mood || '') + [o.hx, o.wx, o.neon, o.dir].join('_'), () => {
    const ty = LANE[k], fast = k === 'fast', L = LV[o.mood || D3.moodName] || LV.night, m = new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: o.neon ? .015 : fast ? .7 : .55 }); if (!D3.IM.grass) { m.color.set(ty < 2 ? '#2f8a35' : fast ? '#16224f' : '#b4673a'); return m; }
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tG: { value: itex('grass') }, tGn: { value: itex('grass_n', 1) }, tDi: { value: itex('dirt') }, tDn: { value: itex('dirt_n', 1) }, uG: { value: new T.Vector3(...L.g) }, uD: { value: new T.Vector3(...L.d) }, uT2: { value: new T.Vector4(ty, o.hx || 4.5, o.wx || 11, o.neon ? 1 : 0) }, uT: D3.cheerU.uT, uDr: m.userData.dr });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;varying vec2 vLy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wq=modelMatrix*vec4(position,1.);vF=vec2(wq.x,-wq.z);vLy=vec2(uv.y,uv.x);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vF;varying vec2 vLy;uniform mat3 normalMatrix;uniform sampler2D tG,tGn,tDi,tDn;uniform vec3 uG,uD;uniform vec4 uT2;uniform float uT,uDr;vec3 fN;float fR;vec3 fE;float ln1(float a,float c,float h,float f){return smoothstep(h+f,h-f,abs(a-c));}`)
        .replace('#include <map_fragment>', `vec2 p=vF;float ty=uT2.x,ly=vLy.x,ax=abs(p.x),fw=max(fwidth(p.y),fwidth(p.x))*.75+.004;fE=vec3(0.);vec3 fc;fR=.95;
          if(ty<1.5){float n2=texture2D(tG,p*.05+.3).g;vec3 g1=texture2D(tG,p*.55).rgb,g2=texture2D(tG,vec2(p.y,-p.x)*.23+.17).rgb;fc=mix(g1,g2,.38)*uG*(ty<.5?.84:1.16)*(.78+.6*n2);vec3 gn=texture2D(tGn,p*.55).xyz*2.-1.;gn.xy=gn.xy*.6+vec2(0.,ty<.5?-.1:.12);fN=normalize(gn);}
          else if(ty>4.5&&ty<5.5){float n=texture2D(tDi,p*.5).g;fc=vec3(.028,.036,.085)*(.8+.5*n);vec2 c=vec2(fract(p.x*1.5-uDr*uT*1.6)-.5,ly-.5);float ch=abs(c.x*uDr+abs(c.y)*1.05-.12);float a=smoothstep(.085+fw*1.5,.085-fw,ch)*step(abs(c.y),.25);fc=mix(fc,vec3(1.,.62,.06),a*.85);fE+=vec3(1.,.55,.05)*a*.55;float hz=step(.5,fract((p.x+ly*.5)*2.6)),e=step(ly,.09)+step(.91,ly);fc=mix(fc,mix(vec3(.02),vec3(1.,.66,.04),hz),e);fR=mix(.26+.2*n,.5,e);vec2 gd=vec2(fract(p.x*10.),fract(ly*10.))-.5;fN=normalize(vec3(gd*.10*(1.-e)*smoothstep(.1,.02,fw),1.));}
          else{float n1=texture2D(tDi,p*.06).g;vec3 d1=texture2D(tDi,p*.62).rgb,d2=texture2D(tDi,vec2(p.y,p.x)*.27+.4).rgb;fc=mix(d1,d2,.35);fc=max(vec3(0.),(fc-.42)*1.35+.42)*uD*(.62+.75*n1);vec3 dn=texture2D(tDn,p*.62).xyz*2.-1.;dn.xy*=1.7;
            if(ty<2.5){fc*=vec3(.86,.76,.70);float ck=max(ln1(ly,.085,.022,fw),ln1(ly,.915,.022,fw));fc=mix(fc,vec3(.86,.85,.8),ck*(.62+.35*n1));}
            else if(ty<3.5){fc=fc*vec3(1.22,1.38,1.42)+vec3(.09,.085,.055);float sp=smoothstep(.60,.82,texture2D(tDi,p*.19+.6).g+.18*texture2D(tDi,vec2(p.y,p.x)*.5).r);fc*=mix(.86,1.12,sp);}
            else if(ty<4.5){fc=dot(fc,vec3(.36,.5,.14))*vec3(1.62,.60,.42)*1.25;float t1=ln1(ly,.29,.10,.02)+ln1(ly,.71,.10,.02),tr=step(.42,fract(p.x*4.6+abs(fract(ly*5.)-.5)*1.2));fc*=1.-.34*t1*(.45+.55*tr);dn.x+=t1*(tr-.5)*.6;}
            fN=normalize(dn);}
          if(ty>1.5)fc*=1.-.42*smoothstep(.17,0.,1.-ly)-.12*smoothstep(.1,0.,ly);
          float si=smoothstep(uT2.y-.02,uT2.y+.02,ax);fc*=1.-.30*si;if(ty<4.5||ty>5.5){float ck=smoothstep(.05+fw,.05-fw,abs(ax-uT2.y))*(.8+.2*texture2D(tDi,p*.7).g);fc=mix(fc,vec3(.88,.87,.82),ck);}
          fc*=1.-.5*exp(-max(uT2.z-ax,0.)*1.6);
          if(uT2.w>.5){float lum=dot(fc,vec3(.33));vec3 nb=ty<1.5?vec3(.008,.06,.075):ty<2.5?vec3(.05,.012,.085):ty<3.5?vec3(.012,.03,.10):ty<4.5?vec3(.085,.03,.012):ty<5.5?vec3(.03,.008,.05):vec3(.07,.01,.05);vec2 gr=abs(fract(p+vec2(.5,0.))-.5);float gl=smoothstep(.018+fw,.018-fw*.5,min(gr.x,gr.y));vec3 nc=ty<1.5?vec3(.08,.95,.85):ty<2.5?vec3(.75,.2,1.):ty<3.5?vec3(.15,.55,1.):ty<4.5?vec3(1.,.45,.1):ty<5.5?vec3(1.,.15,.35):vec3(1.,.2,.65);fE=fE*1.6+nc*(gl*.16+smoothstep(.05+fw,.05-fw,abs(ax-uT2.y))*1.8+ln1(ly,.03,.018,fw)*.55);fc=nb*.55+fc*.03;fR=.10+.12*lum;fN=normalize(vec3(fN.xy*.04,1.));}
          diffuseColor.rgb*=fc;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fR;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fE;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize(normalMatrix*vec3(fN.x,fN.z,-fN.y))*faceDirection;');
    }; m.userData.dr = { value: o.dir || 1 }; m.customProgramCacheKey = () => 'lane2'; if (o.neon) D3.reflect(m, .85); else if (fast) D3.reflect(m, .5); return m;
  });

  D3.infield = (mood, o = {}) => {
    const g = new T.Group(), R0 = o.r || 90, f = new T.Mesh(D3.geo('w_fd' + R0, () => { const q = new T.CircleGeometry(R0, 64); q.rotateX(-PI / 2); q.translate(0, 0, CZ); return q; }), D3.fieldMat(mood, o)); f.receiveShadow = true; f.renderOrder = -20; g.add(f); g.ground = f;
    const mound = new T.Mesh(D3.geo('w_mnd', () => { const q = new T.SphereGeometry(1, 48, 10, 0, PI * 2, 0, PI / 2); return q; }), ground(D3.dirtTex(mood, [6, 2]), {})); mound.scale.set(2.8, .34, 2.8); mound.position.set(0, 0, -H * .95); mound.receiveShadow = true; g.add(mound); g.mound = mound;
    const rub = D3.mesh(D3.rbox(1, .12, .28, .03), D3.mat('base#fbfaf5', { color: '#fbfaf5', roughness: .6 }), 0, .36, -H * .95); g.add(rub);
    if (o.bases !== false) { g.bases = {}; for (const [k, [x, z]] of Object.entries(D3.BASES)) { const b = k === 'home' ? D3.plate(1.0) : D3.base(1.1); if (k !== 'home') b.rotation.y = PI / 4; b.position.x = x; b.position.z = z; g.add(b); g.bases[k] = b; } }
    return g;
  };

  // ---------- 관중: 광선 추적으로 찍은 24명 × 자세 3가지 그림판을 한 명씩 세움 (한 번에 그리기) ----------
  //   list = [[x, y, z, 도는 각, 난수(0~1)], …]  키 1 기준, s = 키. cheerU.uC 가 커질수록 더 많이 일어나 응원
  const cheerU = D3.cheerU = { uT: { value: 0 }, uC: { value: .3 }, uM: { value: new T.Color(1, 1, 1) } }, CT = { night: [.92, .94, 1.02], day: [1.12, 1.1, 1.05], dusk: [1.05, .86, .82] };
  D3.crowd = (list, s = 1, o = {}) => {
    const g = D3.geo('w_fanq', () => { const q = new T.PlaneGeometry(1.04, 1.3); q.translate(0, .615, 0); return q; }).clone(), n = list.length, A = new Float32Array(n * 4), r = D3.rnd(o.seed || 7), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
    const mt = D3.geo('w_fanm' + (o.mood || ''), () => { const m = new T.MeshLambertMaterial({ alphaTest: .42, side: T.DoubleSide }); m.map = D3.IM.fans ? itex('fans') : null; if (m.map) { m.map.wrapS = m.map.wrapT = T.ClampToEdgeWrapping; m.map.anisotropy = 1; } m.alphaToCoverage = !!(D3.post && D3.post.on); m.emissive.set('#fff'); const ct = CT[o.mood || D3.moodName] || CT.night;
      m.onBeforeCompile = z => { z.uniforms.uT = cheerU.uT; z.uniforms.uC = cheerU.uC; z.uniforms.uMt = { value: new T.Vector3(...ct) };
        z.vertexShader = z.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF;uniform float uT,uC;varying float vSh;varying float vYy;').replace('#include <uv_vertex>', '#include <uv_vertex>\nfloat go=step(aF.z,uC),bt=uT*(4.6+2.6*fract(aF.y*7.13))+aF.y*6.283,fr=go*(sin(bt)>0.?1.:2.),cl=mod(aF.x,12.),rw=floor(aF.x/12.)*3.+fr;vec2 fu=vec2(aF.w<.5?uv.x:1.-uv.x,uv.y);vMapUv=(vec2(cl,5.-rw)+clamp(fu,vec2(.012),vec2(.988)))/vec2(12.,6.);vSh=.72+.34*fract(aF.y*13.7);vYy=uv.y;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=go*abs(sin(bt))*.16;transformed.x+=sin(uT*1.7+aF.y*30.)*.025*uv.y;');
        z.fragmentShader = z.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSh;varying float vYy;uniform vec3 uMt;').replace('#include <opaque_fragment>', 'outgoingLight=diffuseColor.rgb*uMt*vSh*(.34+.72*smoothstep(.05,.62,vYy));\n#include <opaque_fragment>'); }; return m; });
    g.setAttribute('aF', new T.InstancedBufferAttribute(A, 4)); const m = new T.InstancedMesh(g, mt, n);
    list.forEach((l, i) => { const k = r(); A[i * 4] = (r() * 24) | 0; A[i * 4 + 1] = l[4] == null ? r() : l[4]; A[i * 4 + 2] = .05 + k * .95; A[i * 4 + 3] = r(); M.compose(P.set(l[0], l[1], l[2]), q.setFromEuler(o.lean ? e.set(-o.lean, (r() - .5) * .3, 0, 'YXZ') : e.set(0, l[3] || 0, 0)), S.setScalar(s * (.92 + r() * .16))); m.setMatrixAt(i, M); }); m.computeBoundingSphere && m.computeBoundingSphere(); return m;
  };
  D3.cheerTick = (g, dt) => { cheerU.uT.value += dt; g.ch = Math.max(0, (g.ch || 0) - dt * .45); cheerU.uC.value = .30 + Math.min(1, g.ch) * .7; };
  // 여기저기 터지는 사진 불빛
  D3.flashes = (pts, s = .5) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('aR', new T.Float32BufferAttribute(pts.map(() => Math.random()), 1)); const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: cheerU.uT, uC: cheerU.uC, uS: { value: s } }, vertexShader: 'attribute float aR;uniform float uT,uS,uC;varying float vA;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float c=floor(uT*1.6+aR*9.),h=fract(sin(c*12.9898+aR*78.233)*43758.5453),f=fract(uT*1.6+aR*9.);vA=step(.955-.05*uC,h)*exp(-f*9.);gl_PointSize=min(90.,uS*projectionMatrix[1][1]*900./gl_Position.w);}', fragmentShader: 'varying float vA;void main(){if(vA<.01)discard;vec2 q=gl_PointCoord*2.-1.;float r=length(q),s=max(0.,1.-r);float st=max(0.,1.-abs(q.x*q.y)*60.)*s;gl_FragColor=vec4(vec3(1.,.98,.94)*(s*s*3.+st*1.5+smoothstep(.16,.0,r)*9.)*vA,1.);}' })); m.frustumCulled = false; return m; };
  const crowd = (rows, spacing, a0, a1, seed, lean) => { const r = D3.rnd(seed), list = []; for (const [rad, y] of rows) { const n = Math.floor(rad * (a1 - a0) / spacing); for (let i = 0; i < n; i++) { const a = a0 + (i + .5 + (r() - .5) * .25) / n * (a1 - a0); if ((a + 10) % .21 < .017 || r() < .07) continue; list.push([Math.sin(a) * rad, y, -Math.cos(a) * rad, -a, r()]); } } return D3.crowd(list, lean ? 1.7 : 1.42, { seed, lean }); };
  // 조명판: 전구 알알이 + 번쩍이는 후광 + 빛줄기
  const lampT = () => D3.geo('w_blb', () => { const t = D3.ctex(512, 352, (c, W, H) => { c.fillStyle = '#10141f'; c.fillRect(0, 0, W, H); for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) { const X = (x + .5) * W / 7, Y = (y + .5) * H / 5, z = c.createRadialGradient(X, Y, 2, X, Y, 33); z.addColorStop(0, '#fff'); z.addColorStop(.62, '#fff8ea'); z.addColorStop(.72, '#8d8577'); z.addColorStop(.8, '#3a3c46'); z.addColorStop(1, 'rgba(16,20,31,0)'); c.fillStyle = z; c.fillRect(X - 36, Y - 35, 72, 70); } }); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; });
  D3.flood = (w = 14, o = {}) => {
    const g = new T.Group(), h = w * .69, on = o.on !== false, c = new T.Color(o.c || '#fff4e2'), p = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshBasicMaterial({ map: lampT(), color: c.clone().multiplyScalar(on ? 7 : .9), fog: false })); p.scale.set(w, h, 1); p.position.z = w * .03; const b = new T.Mesh(D3.geo('box1', () => new T.BoxGeometry(1, 1, 1)), D3.mat('w_lb', { color: '#1a1f2c', roughness: .5, metalness: .4 })); b.scale.set(w * 1.05, h * 1.07, w * .05); g.add(b, p);
    if (on) { const a = D3.halo(w * 1.5, o.c || '#e6eeff', o.halo == null ? .55 : o.halo); a.position.z = w * .4; a.material.fog = false; g.add(a); g.halo = a; }
    return g;
  };
  // 빛줄기: 위에서 아래로 퍼지는 옅은 원뿔 (보는 각에 따라 부드럽게)
  D3.shaft = (from, to, r0, r1, c = '#cfe2ff', k = .12) => { const A = new T.Vector3(...from), Z = new T.Vector3(...to), d = Z.clone().sub(A), L = d.length(), g = new T.CylinderGeometry(r0, r1, 1, 28, 1, true); g.translate(0, -.5, 0); const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uC: { value: new T.Color(c).multiplyScalar(k) }, uT: cheerU.uT }, vertexShader: 'varying vec3 vN,vV;varying float vY;void main(){vY=-position.y;vec4 p=modelViewMatrix*vec4(position,1.);vV=-p.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 uC;uniform float uT;varying vec3 vN,vV;varying float vY;void main(){float f=abs(dot(normalize(vN),normalize(vV)));f=pow(f,2.2);float a=pow(1.-vY,1.6)*smoothstep(0.,.04,vY);gl_FragColor=vec4(uC*f*a*(.92+.08*sin(uT*.7+vY*9.)),1.);}' })); m.position.copy(A); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize()); m.frustumCulled = false; m.renderOrder = 6; return m; };
  const ring = (pts, mat, a0, a1, seg = 96) => { const m = new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg, PI - a1, a1 - a0), mat); m.receiveShadow = true; return m; };   // a=0 이 가운데 담장(-z)
  const adTex = mood => D3.geo('w_ad' + mood, () => D3.ctex(2048, 96, (g, W, H) => { const it = [['대연초 야구부', '#c8182a', '#fff'], ['GO! 부캉이', '#1546c8', '#ffe14a'], ['DAEYEON', '#101a4a', '#fff'], ['홈런!', '#e88a00', '#fff'], ['BUSAN', '#0d6b3c', '#fff'], ['파이팅!', '#7a1fb0', '#ffe14a'], ['PLAY BALL', '#101a4a', '#7ff3ff'], ['부캉이와 홈까지', '#c8182a', '#fff']], w = W / it.length; it.forEach(([t, b, c], i) => { g.fillStyle = b; g.fillRect(i * w, 0, w + 1, H); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(i * w, 0, w, H * .4); g.font = `62px ${/[가-힣]/.test(t) ? D3.F.title : D3.F.num}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.35)'; g.fillStyle = c; g.strokeText(t, (i + .5) * w, H / 2 + 5, w - 18); g.fillText(t, (i + .5) * w, H / 2 + 5, w - 18); }); }, { repeat: true }));

  D3.adTex = adTex;
  D3.skyTex = mood => D3.IM['sky_' + mood] ? itex('sky_' + mood) : D3.geo('w_sky' + mood, () => D3.ctex(64, 256, (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); (SKY[mood] || SKY.night).forEach(([c, s]) => q.addColorStop(s, c)); g.fillStyle = q; g.fillRect(0, 0, W, H); }));

  // 접이식 의자 (한 번에 그리기)
  const seats = (list, s = 1) => { const g = D3.geo('w_seat', () => D3.merge([[new T.BoxGeometry(.62, .52, .07), D3.mtx(0, .46, -.26), '#fff'], [new T.BoxGeometry(.6, .07, .4), D3.mtx(0, .2, -.02), '#fff']])), m = new T.InstancedMesh(g, D3.mat('w_seatm', { color: '#ffffff', roughness: .42 }), list.length), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(s, s, s), c = new T.Color(); list.forEach((l, i) => { M.compose(P.set(l[0], l[1], l[2]), q.setFromEuler(e.set(0, l[3] || 0, 0)), S); m.setMatrixAt(i, M); m.setColorAt(i, c.set(l[4] || '#1c4fb8')); }); m.computeBoundingSphere(); return m; };
  const ledT = () => D3.geo('w_led', () => D3.ctex(2048, 64, (g, W, H) => { g.fillStyle = '#02040c'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; [['부캉이 파이팅!', '#ffd23f'], ['DAEYEON BASEBALL', '#ffffff'], ['날려버려 대연초!', '#ff5a6a'], ['PLAY BALL !', '#7ff3ff']].forEach(([t, c], i) => { g.fillStyle = c; g.font = `44px ${/[가-힣]/.test(t) ? D3.F.title : D3.F.num}`; g.fillText(t, (i + .5) * W / 4, H / 2 + 3, W / 4 - 30); }); g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1); }, { repeat: true }));
  const boardT = title => D3.geo('w_brd' + title, () => { const t = D3.ctex(1536, 640, (c, w, h) => { c.fillStyle = '#04081a'; c.fillRect(0, 0, w, h); const z = c.createLinearGradient(0, 0, w, 0); z.addColorStop(0, '#c8182a'); z.addColorStop(1, '#1546c8'); c.fillStyle = z; c.fillRect(0, 0, w, 112); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `78px ${D3.F.title}`; c.fillText('대연초 야구부', w / 2, 60); c.font = `230px ${D3.F.num}`; c.fillStyle = '#ffd23f'; c.fillText(title, w / 2, 262, w - 130); c.font = `70px ${D3.F.num}`; '0102030107'.split('').forEach((k, i) => { const x = 150 + i * 118; c.fillStyle = '#0d1838'; c.beginPath(); c.roundRect(x, 400, 100, 100, 10); c.fill(); c.fillStyle = i < 9 ? '#fff' : '#ffd23f'; c.fillText(k, x + 50, 454); }); c.fillStyle = '#7ff3ff'; c.font = `74px ${D3.F.num}`; c.fillText('PLAY BALL !', w / 2, 578); c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); }); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = D3.Q > 1 ? 2 : 1; return t; });
  const hdr = (map, k, o = {}) => new T.MeshBasicMaterial({ map, color: new T.Color(k, k, k), ...o });
  const wallMat = (mood, rx) => { const t = adTex(mood).clone(); t.wrapS = T.RepeatWrapping; t.repeat.set(rx, 1); t.anisotropy = D3.Q > 1 ? 2 : 1; t.needsUpdate = true; const n = mood !== 'day'; return new T.MeshStandardMaterial({ map: t, roughness: .46, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: n ? .16 : 0, side: T.DoubleSide }); };
  D3.skyDome = (mood, r = 320) => { const real = !!D3.IM['sky_' + mood], s = new T.Mesh(D3.geo('w_dome' + real, () => { const g = new T.SphereGeometry(1, 48, 20, 0, PI * 2, 0, PI * .5); if (!real) return g; return g; }), new T.MeshBasicMaterial({ map: D3.skyTex(mood), side: T.BackSide, depthWrite: false, fog: false, color: new T.Color().setScalar(mood === 'day' ? 1.15 : mood === 'dusk' ? 1.1 : 1.5) })); s.scale.set(r, r, r); s.renderOrder = -30; s.frustumCulled = false; return s; };

  // ---------- 구장 전체 ----------
  D3.stadium = (o = {}) => {
    const mood = o.mood || D3.moodName, g = new T.Group(), top = o.top, lean = top || o.lean, roof = !top && o.roof !== 0, arc = o.arc || 2.62, a0 = -arc, a1 = arc, q = o.q == null ? D3.Q : o.q, night = mood !== 'day';
    const sky = D3.skyDome(mood); sky.rotation.y = .6; g.add(sky); g.sky = sky;
    if (o.field !== false) { g.field = D3.infield(mood, o); g.add(g.field); }
    const ringG = new T.Group(); ringG.position.set(CX, 0, CZ); g.add(ringG); const con = D3.mat('w_con' + mood, { color: night ? '#5d667c' : '#74809a', roughness: .86, side: T.DoubleSide }), dk = D3.mat('w_dk' + mood, { color: night ? '#28324c' : '#55637e', roughness: .75, side: T.DoubleSide }), rail = D3.metal('#c8d2e2');
    const wm = wallMat(mood, Math.round(arc * 2)); wm.map.repeat.x *= -1; const wall = new T.Mesh(new T.CylinderGeometry(RW, RW, 2.7, 140, 1, true, PI - a1, a1 - a0), wm); wall.position.y = 1.35; wall.receiveShadow = true; ringG.add(wall); ringG.add(ring([[RW - .14, 2.62], [RW - .14, 2.84], [RW + .4, 2.84], [RW + .4, 2.62]], D3.mat('w_yel', { color: '#ffc21f', roughness: .4, side: T.DoubleSide }), a0, a1));
    const deck = (r0, y0, n, dr, dy) => { const p = [[r0, y0 - 1.4]], rows = []; for (let i = 0; i < n; i++) { const r = r0 + i * dr, y = y0 + i * dy; p.push([r, y], [r + dr, y]); rows.push([r + .62, y]); } p.push([r0 + n * dr, y0 + n * dy + 1.2]); return [p, rows]; };
    const [p1, r1] = deck(RW + 1.4, 3.3, 11, 1.25, .78), [p2, r2] = deck(RW + 16.2, 15.2, 10, 1.25, 1.02); ringG.add(ring(p1, con, a0, a1), ring(p2, con, a0, a1), ring([[RW + 15.2, 12.6], [RW + 15.2, 14.9], [RW + 16.4, 14.9]], dk, a0, a1), ring([[RW + 15.2, 12.6], [RW + 29, 11.4]], dk, a0, a1), ring([[RW + 29, 0], [RW + 29, 27.5]], dk, a0, a1));
    for (const [r0, y0] of [[RW + 1.4, 3.3], [RW + 16.2, 15.2]]) ringG.add(ring([[r0 - .02, y0 + .92], [r0 + .03, y0 + 1.0], [r0 + .08, y0 + .92]], rail, a0, a1), ring([[r0 - .01, y0 + .48], [r0 + .02, y0 + .52], [r0 + .05, y0 + .48]], rail, a0, a1));
    const lt = ledT().clone(); lt.repeat.set(-Math.round(arc * 2.4), 1); lt.needsUpdate = true; g.led = lt; const rb = new T.Mesh(new T.CylinderGeometry(RW + 15.1, RW + 15.1, 1.6, 120, 1, true, PI - a1, a1 - a0), hdr(lt, night ? 2.2 : 1.1, { side: T.BackSide, fog: false })); rb.position.y = 13.8; ringG.add(rb);
    if (!top) ringG.add(ring([[RW + 17.5, 12.38], [RW + 18.1, 12.32]], D3.glow('#ffecc8', night ? 5 : 1.2, { side: T.DoubleSide }), a0, a1));
    const roofM = D3.mat('w_roof' + mood, { color: night ? '#7d879e' : '#dfe6f2', roughness: .5, side: T.DoubleSide }), lip = D3.glow(night ? '#3f9dff' : '#ffffff', night ? 4 : .4, { side: T.DoubleSide }); if (roof) for (const [b0, b1] of [[a0, -.36], [.36, a1]]) ringG.add(ring([[RW + 12.5, 30.5], [RW + 20, 32.4], [RW + 31, 31.2]], roofM, b0, b1, 60), ring([[RW + 12.4, 30.0], [RW + 12.4, 30.9]], lip, b0, b1, 60));
    if (roof) { const lm = new T.InstancedMesh(D3.geo('w_rl', () => new T.BoxGeometry(1.5, .9, .25)), new T.MeshBasicMaterial({ color: new T.Color(night ? '#fff0d8' : '#ffffff').multiplyScalar(night ? 7 : .9), fog: false }), 96), M = new T.Matrix4(), Q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), P = new T.Vector3(), U = new T.Vector3(1, 1, 1); let n = 0; for (let i = 0; i < 96; i++) { const a = a0 + (i + .5) / 96 * (a1 - a0); if (Math.abs(a) < .37) continue; M.compose(P.set(Math.sin(a) * (RW + 12.7), 29.5, -Math.cos(a) * (RW + 12.7)), Q.setFromEuler(e.set(-.7, -a, 0)), U); lm.setMatrixAt(n++, M); } lm.count = n; lm.frustumCulled = false; ringG.add(lm); }
    const sp = [2.3, 1.35, .98][q]; g.crowd = [crowd(r1, sp * (top ? 1.15 : 1), a0, a1, 21, lean), crowd(r2, sp * (top ? 1.2 : 1.05), a0, a1, 77, lean)]; ringG.add(...g.crowd); if (q > 1 && !lean) { const L = []; for (const [rad, y] of [...r1, ...r2]) { const n = Math.floor(rad * (a1 - a0) / .98); for (let i = 0; i < n; i++) { const a = a0 + (i + .5) / n * (a1 - a0); if ((a + 10) % .21 < .017) continue; L.push([Math.sin(a) * rad, y, -Math.cos(a) * rad, -a, Math.floor((a + 10) / .21) % 3 ? '#1c4fb8' : '#b81c2a']); } } ringG.add(g.seats = seats(L)); }
    if (night) { const r = D3.rnd(3), F = []; for (let i = 0; i < 70; i++) { const [rad, y] = [...r1, ...r2][(r() * 21) | 0], a = a0 + r() * (a1 - a0); F.push([Math.sin(a) * rad, y + 1.2, -Math.cos(a) * rad]); } ringG.add(D3.flashes(F, .9)); }
    // 전광판
    const sb = new T.Group(); sb.position.set(0, 32.5, -RW - 15.5); sb.rotation.x = top ? -.75 : .06; if (top) sb.position.set(0, 24, -RW - 17); sb.add(D3.mesh(D3.rbox(41, 18.4, 2.4, .5), D3.mat('w_sb', { color: '#10162c', roughness: .5, metalness: .3 }), 0, 0, 0, false)); const scr = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), hdr(boardT(o.board || 'DAEYEON'), night ? 1.7 : 1.05, { fog: false })); scr.scale.set(38.8, 16.2, 1); scr.position.z = 1.26; sb.add(scr); for (const s of [-1, 1]) { const e = D3.mesh(D3.geo('box1', () => new T.BoxGeometry(1, 1, 1)), D3.glow(s < 0 ? '#ff2f45' : '#2f7bff', night ? 5 : .6), s * 21.2, 0, 0, false); e.scale.set(.5, 18.8, 2.7); sb.add(e); } ringG.add(sb); g.screen = scr; g.board = sb;
    // 조명탑
    g.lamps = []; if (top && night && q > 0) for (const a of [-.8, .8, -2.3, 2.3]) ringG.add(D3.shaft([Math.sin(a) * 86, 70, -Math.cos(a) * 86], [Math.sin(a) * 6, 0, -Math.cos(a) * 6 + 8], 4, 22, mood === 'dusk' ? '#ffd9b0' : '#c4d8ff', .10)); for (const a of top ? [] : [-1.62, -.98, -.46, .46, .98, 1.62]) { const x = Math.sin(a) * (RW + 36), z = -Math.cos(a) * (RW + 36), tw = new T.Group(); tw.position.set(x, 0, z); tw.rotation.y = -a; tw.add(D3.mesh(D3.geo('w_pol', () => new T.CylinderGeometry(.6, 1, 54, 10)), dk, 0, 27, 0, false)); const f = D3.flood(15, { on: night, c: mood === 'dusk' ? '#ffe2b8' : '#f3f4ff' }); f.position.set(0, 55, .6); f.rotation.x = .42; tw.add(f); ringG.add(tw); g.lamps.push(f); if (night && q > 0 && o.shafts !== false) ringG.add(D3.shaft([x, 55, z], [x * .22, 2, z * .22], 6, 17, mood === 'dusk' ? '#ffd9b0' : '#bcd4ff', .11)); }
    g.cheer = v => { g.ch = Math.max(g.ch || 0, v); }; g.ch = 0; g.tick = dt => { D3.cheerTick(g, dt); if (!D3.calm) lt.offset.x -= dt * .02; };
    return g;
  };

  // ---------- 2D 그림 자리에 꼭 맞춘 구장 ----------
  //   D3.park({ home, b1, b2, b3 }) : 화면(무대 px)의 홈 · 1 · 2 · 3루 자리에 3D 구장을 맞춤 → 말 · 글자 · 누르는 자리는 2D 그대로
  //   멀리 갈수록 작아지는 그림이면 진짜 원근 카메라를 거꾸로 풀고(persp), 위에서 본 네모 그림이면 비스듬히 내려다본 바닥(th)
  //   .use(true/false) 카메라 켜기 · .stand(물건, x, y, 키px, 도는 각, {y 높이px, up}) · .at(x, y, 높이px)
  D3.park = ({ home, b1, b2, b3, mood = 'night', th = .95, eye = 5200, push = 0, st: so = {} } = {}) => {
    const w = b1[0] - b3[0], m = (b1[1] + b3[1]) / 2, r = (home[1] - m) / (m - b2[1]), persp = r > 1.06, P = { persp }; let u, py = null;
    if (persp) { const z = 2 * H / (r - 1), A = (home[1] - m) * z * (z + H) / H; eye = w * (z + H) / (2 * H); u = eye / z; py = home[1] - A / z; th = 0; }
    const g = P.g = D3.slope(th, home[0], home[1]), st = P.st = D3.stadium({ mood, arc: persp ? 2.66 : PI, top: persp ? 0 : .8, lean: .6, roof: persp ? 0 : 1, ...so }); g.add(st); let key = '';
    P.eye = eye; P.use = on => { D3.setEye(on ? eye : 1150); if (persp) { if (P.sw == null) P.sw = [D3.sway, D3.tiltAmt]; D3.sway = P.sw[0] * (on ? .12 : 1); D3.tiltAmt = P.sw[1] * (on ? .12 : 1); } D3.eyeBase.x = on && persp ? home[0] : null; D3.eyeBase.y = on && persp ? py : null; if (on) P.fit(); };
    P.fit = () => { const L = D3.L, k = [L.cx, L.cy].join(); if (push) g.push(push); if (k === key) return; key = k; const h = g.at(home[0], home[1]); if (persp) st.scale.setScalar(u); else { const a = g.at(b1[0], m), b = g.at(b2[0], b2[1]); st.scale.set((a.x - h.x) / H, (a.x - h.x) / H, (h.z - b.z) / (2 * H)); } st.position.set(h.x, 0, h.z); };
    P.at = (x, y, up = 0) => g.at(x, y, up);
    P.stand = (o, x, y, h, yaw = 0, q = {}) => {
      if (!persp) return g.stand(o, x, y, h, yaw, q);
      const a = g.at(x, y, q.y || 0), t = Math.atan2(home[1] - py - (q.y || 0), eye - a.z); D3.stand(o, a.x, q.y || 0, a.z, t, q.up == null ? .3 : q.up, yaw, h * a.k, q.rx || 0, q.rz || 0); return a;
    };
    P.yaw = (dx, dy) => Math.atan2(dx, dy / (persp ? .7 : Math.sin(th))); return P;
  };

  // ---------- 옆으로 달리는 구장 ----------
  //   1 = 캐릭터 키. 달리는 줄이 z=0, 뒤로 풀밭 · 흙 · 담장 · 관중석 · 조명탑. .scroll(x) 로 끝없이 이어짐 (P 마다 되풀이)
  //   o: { grass: 뒤쪽 풀이 시작되는 자리, wall: 담장 자리, wallH, track: 담장 앞 흙길 폭, front: 앞쪽 풀이 시작되는 자리(없으면 흙), line: 흰 줄 자리(여러 개면 배열), decks: 관중석 층 수, only: 바닥 없이 담장 · 관중석만 }
  D3.strand = (o = {}) => {
    const mood = o.mood || D3.moodName, g = new T.Group(), R = new T.Group(), P = 34, A = -22, W = P + 44, cx = A + W / 2, q = D3.Q, zw = -(o.wall == null ? 10.5 : o.wall), night = mood !== 'day', cr = D3.rnd(5); g.add(R);
    const flat = (tex, w, z0, z1, y, u, m = {}) => { const t = tex.clone(); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / u, Math.abs(z1 - z0) / u); t.needsUpdate = true; const p = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.MeshStandardMaterial({ map: t, roughness: .95, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -y * 100, polygonOffsetUnits: -y * 400, ...m })); p.rotation.x = -PI / 2; p.scale.set(w, Math.abs(z1 - z0), 1); p.position.set(cx, y, (z0 + z1) / 2); p.receiveShadow = true; R.add(p); return p; };
    const U = P / 14, gz = o.grass || -1.25; if (!o.only) flat(D3.dirtTex(mood), W, 11.5, gz - .4, 0, U); const tk = o.track == null ? 1.5 : o.track; if (!o.only) flat(D3.grassTex(mood), W, gz, zw + tk, .004, U * 3); if (tk) flat(D3.dirtTex(mood), W, zw + tk, zw - .1, .006, U); if (o.front != null) flat(D3.grassTex(mood), W, 11.5, o.front, .004, U * 3);
    for (const lz of [].concat(o.line == null ? -.72 : o.line)) { const ln = D3.mesh(D3.geo('plane1', () => 0), D3.mat('st_ln', { color: '#fffdf4', roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), cx, .008, lz, false); ln.rotation.x = -PI / 2; ln.scale.set(W, .1, 1); ln.receiveShadow = true; R.add(ln); }
    // 풀 끝 (도톰한 잔디 테)
    const bl = D3.many(D3.geo('st_bl', () => { const t = (x, z, r, l, h) => { const c = new T.ConeGeometry(.012, h, 3); c.translate(0, h / 2, 0); c.rotateX(l); c.rotateY(r); c.translate(x, 0, z); return [c, new T.Matrix4(), '#fff']; }; return D3.merge([t(0, 0, 0, .18, .17), t(.03, .01, 2, .3, .14), t(-.03, .0, 4, .28, .15), t(.01, .03, 1, .42, .11), t(-.015, -.03, 5, .4, .12)]); }), D3.mat('st_bl', { color: '#ffffff', roughness: .9 }), 1100, false, true), nb = [260, 620, 1080][q], BS = o.blade || 1; if (!o.only) { bl.begin(); for (let i = 0; i < nb; i++) { const x = A + (i + cr()) / nb * W; bl.put(x, 0, (o.front != null && i % 2 ? o.front : gz) + (cr() - .5) * .2, [1.2 * BS, (.7 + cr() * .7) * BS, 1.2 * BS], cr() * .3 - .1, cr() * 6, cr() * .3 - .15, ['#3f8f30', '#5aa83a', '#2f7524', '#79b64a'][i % 4]); } bl.end(); bl.receiveShadow = true; R.add(bl); }
    // 담장 (푹신한 광고판) + 노란 테
    const WH = o.wallH || 2.1, wall = new T.Mesh(D3.geo('plane1', () => 0), wallMat(mood, W / P)); wall.scale.set(W, WH, 1); wall.position.set(cx, WH / 2, zw); wall.receiveShadow = true; R.add(wall);
    const bx = (y, z, h, d, m) => { const b = D3.mesh(D3.geo('box1', () => new T.BoxGeometry(1, 1, 1)), m, cx, y, z, false); b.scale.set(W, h, d); b.receiveShadow = true; R.add(b); return b; };
    bx(WH + .06, zw, .12, .3, D3.mat('w_yel', { color: '#ffc21f', roughness: .4, side: T.DoubleSide })); const con = D3.mat('w_con' + mood, { color: night ? '#5d667c' : '#74809a', roughness: .86, side: T.DoubleSide }), dk = D3.mat('w_dk' + mood, { color: night ? '#28324c' : '#55637e', roughness: .75, side: T.DoubleSide }), rail = D3.metal('#c8d2e2');
    // 관중석: 계단 · 의자 · 난간 · 응원하는 관중
    const S = .8, list = [], sl = [], sp = [1.1, .76, .68][q]; const deck = (z0, y0, n, dz, dy) => { for (let i = 0; i < n; i++) { const y = y0 + i * dy, z = z0 - i * dz; bx(y - dy / 2 - .3, z - dz / 2, dy + .6, dz, con); const k = Math.round(P / sp), row = []; for (let j = 0; j < k; j++) { const ai = (j / k * 3) % 1; if (ai < .045) continue; row.push([(j + .5 + (cr() - .5) * .3) * P / k, cr() * .2 - .1, cr(), cr() > .035, Math.floor(j / k * 3) % 3 ? '#1c4fb8' : '#b81c2a']); } for (let m = -1; m < 3; m++) for (const [x, a, r, on, c] of row) { const X = x + m * P; if (X < A || X > A + W) continue; if (on) list.push([X, y, z - dz * .42, a, r]); if (q > 1 || i < 3) sl.push([X, y, z - dz * .42, 0, c]); } } const n2 = [[.55, .05], [.3, .03]]; for (const [h, t] of n2) bx(y0 + h, z0 + .02, t, t, rail); };
    deck(zw - .4, WH + .05, 7, .62, .42); const z2 = zw - 5.4, y2 = WH + 4.2; const D2 = (o.decks || 2) > 1; if (D2) { bx(y2 - .1, z2 + .1, .9, .2, dk); bx(y2 - 1.2, z2 - .5, 1.9, .3, dk); deck(z2, y2 + .3, 6, .62, .5); }
    if (D2) { const lt = ledT().clone(); lt.repeat.set(W / P * 3, 1); lt.needsUpdate = true; g.led = lt; const n = new T.Mesh(D3.geo('plane1', () => 0), hdr(lt, night ? 2.1 : 1.05)); n.scale.set(W, .62, 1); n.position.set(cx, y2 - .08, z2 + .21); R.add(n); }
    const z3 = D2 ? z2 - 4 : zw - 5, y3 = D2 ? y2 + 4.2 : WH + 3.3; bx(y3 - 1.6, z3 - .2, 3.6, .3, dk); if (D2) { bx(y3 + .15, z3 + .9, .22, 3, D3.mat('w_roof' + mood, { color: night ? '#7d879e' : '#dfe6f2', roughness: .5, side: T.DoubleSide })); const l = bx(y3 + .15, z3 + 2.42, .2, .06, D3.glow(night ? '#3f9dff' : '#ffffff', night ? 4 : .4, { side: T.DoubleSide })); l.castShadow = false; }
    // 낮: 깃발 줄
    if (!night) { const fl = D3.many(D3.geo('st_fl', () => { const s = new T.Shape(); s.moveTo(-.24, 0); s.lineTo(.24, 0); s.lineTo(0, -.5); s.closePath(); return new T.ShapeGeometry(s); }), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .7 }), 200, false, true); fl.begin(); const n = Math.round(W / .8); for (let i = 0; i < n && i < 200; i++) fl.put(A + i * W / n, -(y3 + .55 - Math.sin((i % 8) / 8 * PI) * .3), z3 + 2.5, 1, 0, 0, 0, ['#e8202e', '#ffd23f', '#ffffff', '#1f56d8'][i % 4]); fl.end(); R.add(fl); }
    const CH = P / 4; for (let x = A; x < A + W; x += CH) { const inn = l => l[0] >= x && l[0] < x + CH; const cl = list.filter(inn), s2 = sl.filter(inn); if (cl.length) R.add(D3.crowd(cl, S, { seed: 9 + Math.round(((x - A) % P) / CH), mood })); if (s2.length) R.add(seats(s2, S * .8)); }     // 토막으로 나눠 안 보이는 쪽은 안 그림
    if (night) { const F = []; for (let i = 0; i < 40; i++) { const l = list[(cr() * list.length) | 0]; F.push([l[0], l[1] + .7, l[2] + .2]); } R.add(D3.flashes(F, .45)); }
    // 조명탑
    g.lamps = []; for (let x = A - A % 8.5; x < A + W; x += 8.5) { const f = D3.flood(2.7, { on: night, c: mood === 'dusk' ? '#ffe2b8' : '#f3f4ff', halo: .5 }); f.position.set(x, y3 + 3.1, z3); f.rotation.x = .25; const pole = D3.mesh(D3.geo('st_pl', () => new T.CylinderGeometry(.09, .14, 3, 8)), dk, x, y3 + 1.3, z3 - .1, false); R.add(f, pole); if (night) { g.lamps.push(f.halo); if (q > 0) R.add(D3.shaft([x, y3 + 3.1, z3 + .2], [x, 0, -1.5], 1.1, 4.6, mood === 'dusk' ? '#ffd9b0' : '#bcd4ff', .07)); } }
    if (o.sky !== false) { const sky = D3.skyDome(mood, 90); sky.position.y = -4; sky.rotation.y = 2.2; g.add(sky); g.sky = sky; } D3.enrich(R);
    g.scroll = x => { R.position.x = -(((x % P) + P) % P); }; g.scroll(0); g.P = P;
    g.cheer = v => { g.ch = Math.max(g.ch || 0, v); }; g.ch = 0; g.tick = dt => { D3.cheerTick(g, dt); if (g.led && !D3.calm) g.led.offset.x += dt * .025; }; return g;
  };

  // ---------- 홈플레이트 뒤 카메라 (타자 시점 게임: 퀴즈 · 홈런 한 방) ----------
  //   D3.plateCam({ arc }) : 2D 사진 위 자리 V { plate, mound, batFoot, batH, pitH } 에 꼭 맞는 원근 카메라 + 구장
  //   .fit(V) 자리 맞춤 · .look(f 배율, px, py) · .at(화면 x, y, 깊이, 벡터) · .put(물건, x, y, 반지름px, 깊이) · .D(tt) 투구 진행(0 손 ~ 1 존) → 깊이
  D3.plateCam = (o = {}) => {
    const U = 1.6, MD = H * .95, W = new T.Group(); D3.root.add(W); const P = { W, H: U, C: null }, cam = P.cam = D3.hcam(.3, 420).fxPlane(5); D3.scene.fog = new T.Fog('#0d1746', 36, 150); const st = P.st = D3.stadium({ mood: 'night', arc: 1.5, ...o }); W.add(st); let key = '', Z = null;
    P.fit = V => {
      const k = [V.batH, V.pitH, V.plate.x, V.plate.y, V.mound.x, V.mound.y].join(); if (k === key) return P.C; key = k; const r = (V.batFoot.y - V.mound.y) / (V.batH - V.pitH), h = r * U, py = V.mound.y - r * V.pitH, f = MD / (h * (1 / (V.mound.y - py) - 1 / (V.plate.y - py))), dp = f * h / (V.plate.y - py);
      const C = P.C = { h, py, px: V.mound.x, f, dp, db: f * h / (V.batFoot.y - py), dm: f * h / (V.mound.y - py) }; st.position.set((V.plate.x - C.px) * dp / f, 0, -dp); Z = { f, px: C.px, py }; return C;
    };
    P.look = (z, px, py) => { D3.cam = cam; Z = { f: P.C.f * z, px, py }; cam.look3(0, P.C.h, 0, Z.f, px, py); };
    P.at = (x, y, d, v, raw) => { const q = raw || Z; return v.set((x - q.px) * d / q.f, P.C.h - (y - q.py) * d / q.f, -d); };
    P.put = (ob, x, y, r, d, raw) => { P.at(x, y, d, ob.position, raw); ob.scale.setScalar(r * d / (raw || Z).f); };
    P.D = tt => 1 / (1 / P.C.dm + (1 / P.C.db - 1 / P.C.dm) * Math.min(1.15, tt));
    P.foot = (V, ob, w) => { const C = P.C, b = w === 'bat'; P.at(b ? V.batFoot.x - V.batH * .1 : V.mound.x, b ? V.batFoot.y : V.mound.y, b ? C.db : C.dm, ob.position, C); ob.position.y = b ? 0 : .3; };
    // 스윙 그림 번호(2D 연속 그림) → 3D 스윙 진행
    const PT = [[0, 0], [38, .02], [70, .2], [76, .4], [82, .47], [100, .62]]; P.swing = f => { if (typeof f !== 'number') return .62; for (let i = 1; i < PT.length; i++) if (f <= PT[i][0]) { const a = PT[i - 1], b = PT[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); } return .62; };
    P.team = { bat: { jersey: '#e0202c', sleeve: '#15171d', hat: 'helmet', hatC: '#15171d', chest: null, back: ['17', '#ffffff', '#15171d'] }, pit: { jersey: '#1f56d8', sleeve: '#ffffff', hatC: '#1f56d8', brimC: '#ffffff', logo: ['A', '#ffffff', '#12306e'], trim: '#ffffff', belt: '#ffffff', chest: null } };
    P.batter = () => { const b = D3.char('kid', P.team.bat); b.hold(b.b = D3.bat(.82), 'R'); b.scale.setScalar(U * .82); b.rotation.y = PI / 2 + .28; W.add(b); return b; };
    P.pitcher = (ov = {}) => { const p = D3.char('kid', { ...P.team.pit, ...ov }), gl = D3.item('mitt'); gl.scale.setScalar(.16); gl.rotation.x = -.6; p.hold(gl, 'L'); p.hold(p.b = D3.ball('white', .07), 'R'); p.scale.setScalar(U); W.add(p); return p; };
    P.fielders = () => [[-7, -25, .3], [7.5, -26, -.3], [1.5, -52, 0]].map(([x, z, r]) => { const f = D3.char('kid', P.team.pit, { lo: 1 }); f.scale.setScalar(U); f.position.set(x, 0, z); f.rotation.y = r; f.play('ready'); st.add(f); return f; });
    return P;
  };

  // ---------- 살아 있는 구장 한가운데 (첫 화면 · 한 사람이 크게 서는 게임) ----------
  //   const S = D3.arena({ mood, arc, D }) → S.P 안에 물건을 m 로 놓음 (땅 = y 0, 카메라까지 D m)
  //   S.aim(dt, { x, y, h, k }) : 무대 (x, y) 자리에 땅에서 h m 높이가 오고 1m = k 무대 px. 흐리기 r, max · 흔들기 sway
  //   S.show(false) 면 카메라 · 빛 · 초점을 판 장면으로 되돌림. 화질이 가장 낮으면 구장 없이 물건만 (사진 배경 앞)
  D3.arena = (o = {}) => {
    const live = D3.Q > 0, D = o.D || 7.4, A = { P: new T.Group(), on: false, live, D }, G = new T.Group(); D3.root.add(G); G.add(A.P); G.visible = false; let cam = null, was = null, md = '';
    const stand = () => { const m = o.mood || D3.moodName; if (!live || md === m) return; md = m; if (A.st) G.remove(A.st); G.add(A.st = D3.stadium({ mood: m, arc: 2, shafts: true, ...o })); if (o.at) A.st.position.set(...o.at); if (o.turn) A.st.rotation.y = o.turn; };
    A.show = v => { if (v === A.on) return; A.on = v; G.visible = v; if (!live) return; if (v) { stand(); was = D3.cam; if (!cam) cam = D3.hcam(.1, 600); D3.cam = cam; cam.fxPlane(o.fx || D * .8); } else { D3.cam = was === cam ? D3.pcam : was; D3.fx.to(D3.root); D3.stageLight(); if (D3.post) D3.post.dof = null; } };
    A.aim = (dt, a) => {
      const L = D3.L, t = D3.t, h = a.h || 0; if (!live) { A.P.position.set(a.x, -(a.y + h * a.k), 0); A.P.scale.setScalar(a.k); return; } stand();
      const sw = (a.sway == null ? .16 : a.sway) * (D3.calm ? 0 : 1), y = Math.sin(t * .23) * sw + (a.yaw || 0), ey = (a.ey || 1.45) + Math.sin(t * .31) * sw * .7; cam.look3(Math.sin(y) * D + D3.ex * .002, ey, Math.cos(y) * D, a.k * L.s * D, (a.x - L.x0) * L.s, (a.y - L.y0) * L.s, y, 0, -Math.atan((ey - h) / D));
      D3.sceneLight(a.sun || [-6, 12, 10.5], [0, 1, 0], a.r3 || 5.5, .02); if (D3.post) D3.post.dof = { z: D, r: a.r || 3.2, max: a.max == null ? .55 : a.max }; A.st.tick(dt);
    };
    A.cheer = v => A.st && A.st.cheer(v); return A;
  };

  // ---------- 한 번만 그려 두는 배경 ----------
  //   cam: { p: 눈 자리, l: 보는 곳, fov } (m). 게임 판 뒤 먼 곳(z)에 걸어 두면 폰을 기울일 때 판과 따로 움직여 깊이가 남
  const BK = {};
  D3.bake = (o = {}) => {
    const mood = o.mood || D3.moodName, C = o.cam || { p: [0, 7.5, 20], l: [0, 9.5, -40], fov: 58 }, W = o.w || (D3.Q > 1 ? 1024 : 768), H = o.h || Math.round(W * 1.5), key = mood + JSON.stringify(C) + W + H; if (BK[key]) return BK[key];
    const s = new T.Scene(), st = D3.stadium({ mood, ...o, q: Math.max(1, D3.Q) }), M = D3.MOOD[mood], cam = new T.PerspectiveCamera(C.fov, W / H, .2, 700); s.add(st); cam.position.set(...C.p); cam.lookAt(...C.l);
    const k = new T.DirectionalLight(M.key, M.ki * .85); k.position.set(-30, 60, 40); const h = new T.HemisphereLight(M.sky, M.grd, M.hi * 1.2); s.add(k, h); s.environment = D3.scene.environment; s.environmentIntensity = .6;
    const rt = new T.WebGLRenderTarget(W, H, { samples: D3.Q ? 4 : 0, colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); const R = D3.R, sh = R.shadowMap.enabled; R.shadowMap.enabled = false;
    const old = R.getRenderTarget(), tm = R.toneMapping; cheerU.uT.value = 3; cheerU.uC.value = .3; R.setRenderTarget(rt); R.render(s, cam); R.setRenderTarget(old); R.shadowMap.enabled = sh; R.toneMapping = tm;
    st.traverse(x => { if (x.isInstancedMesh) x.dispose(); }); return BK[key] = rt.texture;
  };
  // 구장 사진 배경: Blender 로 광선 추적한 한 장(assets/tex/bg_*) + 살아 있는 관중 · 번쩍이는 조명 · 사진 불빛. blur = 초점 흐림(그림 px)
  D3.backdrop = (o = {}) => {
    const z = o.z || -650, m = new T.Mesh(D3.geo('plane1', () => new T.PlaneGeometry(1, 1)), new T.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: null }, uA: { value: 1 }, uB: { value: o.blur == null ? 2.2 : o.blur }, uD: { value: new T.Vector3(o.top == null ? .34 : o.top, o.mid == null ? .2 : o.mid, o.bot == null ? .5 : o.bot) }, uC: { value: new T.Color(o.tint || '#04071a') }, uP: { value: 0 }, uL: { value: 1 }, uT: cheerU.uT, uS: { value: new T.Vector2() }, uG: { value: o.board == null ? .78 : 1 - o.board }, uK: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D t; uniform float uB, uA, uP, uL, uT, uG, uK; uniform vec2 uS; uniform vec3 uD, uC; varying vec2 v; float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){ vec2 u = v; if (uA > 1.) u.x = .5 + (v.x - .5) / uA; else u.y = .5 + (v.y - .5) * uA; u = .5 + (u - .5) * .965 + uS; float x2 = (u.x * 2. - 1.) * (u.x * 2. - 1.), cr = 0.; vec2 cell = floor(u / vec2(.0088, .0122));
          if (uP > .5) { cr = step(.362 - .034 * x2, u.y) * step(u.y, .540 + .10 * x2) * step(.02, abs(u.y - .474 - .027 * x2)); float r = h1(cell), go = step(.45, r); u.y -= cr * go * abs(sin(uT * (4. + 3. * r) + r * 40.)) * .0032; }
          vec2 px = uB / vec2(textureSize(t, 0)); float a0 = h1(gl_FragCoord.xy) * 6.283, w = 1., ld = log2(max(1., uB * .55)); vec3 c = textureLod(t, u, ld).rgb;
          for (int i = 0; i < 9; i++) { float r = sqrt((float(i) + .5) / 9.), a = a0 * .15 + float(i) * 2.39996; vec3 q = textureLod(t, u + vec2(cos(a), sin(a)) * r * px * 1.5, ld).rgb; float k = .35 + dot(q, vec3(.5)); c += q * k; w += k; } c /= w;
          if (uP > .5) { float mn = min(c.r, min(c.g, c.b)); c *= 1. + uL * 4.5 * smoothstep(.62, .98, mn) * step(.56, u.y); vec2 as = vec2(1.6, 1.); float g = 0.; g += exp(-length((u - vec2(.078, .905)) * as) * 13.) + exp(-length((u - vec2(.326, .797)) * as) * 17.) + exp(-length((u - vec2(.674, .797)) * as) * 17.) + exp(-length((u - vec2(.922, .912)) * as) * 13.); c += vec3(.80, .88, 1.) * g * uL * .62;
            float tk = floor(uT * 2.2), f = fract(uT * 2.2), fl = step(.9986, h1(cell + tk * 3.7)) * cr; vec2 cc = (fract(u / vec2(.0088, .0122)) - .5); c += fl * exp(-f * 7.) * exp(-dot(cc, cc) * 9.) * 7. * uL; }
          if (uP > .5) { vec2 sb = smoothstep(vec2(.125, .092), vec2(.108, .078), abs(u - vec2(.4995, .639))); c = mix(c, c * .12 + vec3(.004, .007, .02), sb.x * sb.y * uG); }      // 판 뒤 전광판 글자는 꺼 둠 (숫자 · 글자와 겹치지 않게)
          float d = (v.y > .5 ? mix(uD.y, uD.x, (v.y - .5) * 2.) : mix(uD.z, uD.y, v.y * 2.)) * uK; c = mix(c, uC, d); gl_FragColor = vec4(c, 1.);
#include <colorspace_fragment>
        }` })); m.renderOrder = -50; m.frustumCulled = false; let cur = null;
    const ph = md => D3.geo('bgp_' + md, () => { const t = new T.Texture(D3.IM['bg_' + md]); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 1; t.needsUpdate = true; return t; });
    m.fit = () => { const L = D3.L, k = (D3.EYE - z) / D3.EYE, w = (L.x1 - L.x0) * k * 1.22, h = (L.y1 - L.y0) * k * 1.12; const E = D3.eyeBase, bx = E.x == null ? L.cx : E.x, by = E.y == null ? L.cy : E.y; m.position.set(bx + (L.cx - bx) * k, -(by + (L.cy - by) * k), z); m.scale.set(w, h, 1); const t = m.material.uniforms.t.value; if (t) { const im = t.image, ar = (im.width / im.height) / (w / h); m.material.uniforms.uA.value = ar > 1 ? ar : ar; } };
    m.mood = md => { cur = md; const U = m.material.uniforms, set = (t, p) => { U.t.value = t; U.uP.value = p; U.uL.value = md === 'night' ? 1 : md === 'dusk' ? .8 : .12; U.uK.value = md === 'day' ? .3 : 1; m.fit(); }; if (o.cam) return set(D3.bake({ ...o, mood: md }), 0); if (D3.IM['bg_' + md]) return set(ph(md), 1); if (!U.t.value) set(D3.skyTex(md), 0); D3.need('bg_' + md).then(i => { if (i && cur === md) { set(ph(md), 1); D3.wake(1); } }); }; m.mood(o.mood || D3.moodName); m.onBeforeRender = () => { if (!D3.calm) m.material.uniforms.uS.value.set(-D3.ex * .00006, D3.ey * .00005); }; return m;
  };
})();
