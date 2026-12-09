// [D37-01] 홈런 더비 3D — 게임 진행 (투구 → 스윙 판정 → 타구 카메라 → 홈런 연출 → 교체)
//   시안: ?v=a 실사 야간 중계 · c 심판 시점(투구 추적)  (b 카툰은 12-08 뺌, 코드는 남겨 둠)
//   확인용: ?auto 자동 타격 · ?seed=123 같은 공 · 콘솔 HR3 (상태 · 시간 멈춤 · 장면 만들기)
(function () {
  'use strict';
  const T = THREE, P = window.HR3P, CFG = window.HR3_CONFIG, QS = new URLSearchParams(location.search);
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const $ = id => document.getElementById(id);
  const HV = (location.hash.match(/^#v?([abc])$/) || [])[1];   // 주소 뒤 #a · #b · #c 도 받음 (쿼리가 안 넘어가는 곳용)
  // 12-08 하코: 카툰(B)은 뺌 → A(중계 시점) · C(심판 시점)만. 예전 ?v=b 주소는 A 로
  // 12-09 하코: 화면 시점(A 중계 · C 심판)은 ⚙ 환경설정에서도 고름 → 이 기기에 기억(opt.ver). 주소 ?v= · #c 가 있으면 그게 먼저
  const VER0 = (() => { try { const o = JSON.parse(localStorage.getItem((CFG.storagePrefix || '') + 'opt') || '{}'); return ['a', 'c'].includes(o.ver) ? o.ver : null; } catch (e) { return null; } })();
  const VER = ['a', 'c'].includes(QS.get('v')) ? QS.get('v') : HV === 'c' ? 'c' : HV === 'a' ? 'a' : (VER0 || CFG.v || 'a');
  const STY = {
    a: { ko: 'A 실사 야간 중계', look: 'night', skin: 'real', cam: 'catcher', halo: true, trail: true, track: false },
    b: { ko: 'B 카툰 3D 낮경기', look: 'day', skin: 'toon', cam: 'third', halo: true, trail: true, track: false },
    c: { ko: 'C 심판 시점 · 투구 추적', look: 'dusk', skin: 'real', cam: 'eye', halo: false, trail: true, track: true },
  }[VER];
  document.body.classList.add('v-' + VER);
  const AUTO = QS.has('auto');
  const F = Object.assign({}, CFG.field), C = CFG.colors;   // 구장(돔 지붕 · 바다)은 아래 HR3F.parkPhys 가 덧붙임
  const PACE = clamp(parseFloat(QS.get('pace')) || CFG.pace || 0.74, 0.3, 1.2);
  const LAG = 0.07;                // 누르고 맞을 때까지 (게임 시간 초)
  // 친구랑 대결 (12-08 하코): 홈런 더비 동시 대결 · 투수 vs 타자 1:1 — 연결은 ../net.js (DYNet)
  const NV_ON = !!window.DYNet && !QS.has('novs');
  const RACE_N = clamp(parseInt(QS.get('vsn'), 10) || CFG.vsPitches || 10, 3, 30);   // 동시 대결: 똑같은 공 개수
  const DU_AB = clamp(parseInt(QS.get('dab'), 10) || CFG.duelAB || 5, 1, 9), DU_MAXP = 40, DU_CLOCK = 12, DU_WALK = 50, DU_WAIT = clamp(parseFloat(QS.get('dwait')) || 60, 5, 600) * 1000;  // 1:1: 타석 수 · 안전 한도 · 고르는 시간 · 볼넷 점수
  let Z_IDEAL = -0.32;             // 가장 좋은 맞는 자리 (홈플레이트 앞) — 타석 앞뒤 설정으로 바뀜
  const ZONE = { x: 0.216 + 0.037, lo: 0.45, hi: 1.0 };   // 5학년 키(1.5m)에 맞춘 스트라이크 존
  const LS = { get(k, d) { try { const v = localStorage.getItem(CFG.storagePrefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(CFG.storagePrefix + k, JSON.stringify(v)); } catch (e) {} } };
  // 12-08 하코 「환경설정」: 타자 눈 화면 위치·크기, 타석 위치, 포수 · 수비수, 도움 표시, 소리, 구장
  const OPT = Object.assign({ eyePos: 'auto', eyeSize: 'm', boxFB: 0, boxIn: 0, catcher: 'ghost', fielders: 1, predict: 1, trail: 1, park: 'normal', bat: 'wood', bgm: 1, bgmVol: 45, walkup: 1, hrfx: 'ab' }, LS.get('opt', {})); OPT.ver = VER;
  if (QS.get('park')) OPT.park = QS.get('park');
  const PARK = ['normal', 'dome', 'sea'].includes(OPT.park) ? OPT.park : 'normal'; OPT.park = PARK;
  const PARK_KO = { normal: '일반 구장', dome: '돔 구장', sea: '바다 구장' };
  HR3F.parkPhys(PARK, F);

  // ---------- 구종 (오른손 투수 기준, 휘는 쪽 dx: + = 포수가 볼 때 오른쪽, dy: + = 위) ----------
  //   12-08 마무리: 휘는 양을 메이저리그 평균(스탯캐스트 무브먼트: 회전 없는 공과 비교한 세로 · 가로 cm)에 맞춤
  //   eff = 회전 중 공을 휘게 하는 몫 (나머지는 총알처럼 도는 「자이로」 회전 — 슬라이더 · 커터는 대부분 자이로)
  //   맞춘 값 (세로 / 가로, + = 위 · 팔 쪽): 포심 41/20 · 투심 24/38 · 싱커 20/38 · 커터 20/-7 · 슬라이더 5/-15 · 스위퍼 4/-38 · 커브 -23/-23 · 체인지업 17/36 · 포크 8/25
  const PITCH = {
    four:    { ko: '포심', kmh: 142, rpm: 2300, eff: .88, dx: -.45, dy: .89, seam: 4 },
    two:     { ko: '투심', kmh: 139, rpm: 2150, eff: .87, dx: -.87, dy: .49, seam: 2 },
    sinker:  { ko: '싱커', kmh: 138, rpm: 2100, eff: .80, dx: -.91, dy: .41, seam: 2 },
    cutter:  { ko: '커터', kmh: 135, rpm: 2350, eff: .21, dx: .38, dy: .93, seam: 4 },
    slider:  { ko: '슬라이더', kmh: 128, rpm: 2450, eff: .15, dx: .98, dy: .21, seam: 4 },
    sweeper: { ko: '스위퍼', kmh: 124, rpm: 2600, eff: .51, dx: 1, dy: .05, seam: 4 },
    curve:   { ko: '커브', kmh: 115, rpm: 2600, eff: .39, dx: .68, dy: -.74, seam: 4 },
    change:  { ko: '체인지업', kmh: 126, rpm: 1700, eff: .81, dx: -.92, dy: .39, seam: 2 },
    fork:    { ko: '포크', kmh: 128, rpm: 1100, eff: .64, dx: -.97, dy: .24, seam: 2 },
    knuckle: { ko: '너클볼', kmh: 108, rpm: 60, eff: 1, dx: 0, dy: 1, flut: 2.6, seam: 4 },
    eephus:  { ko: '아리랑볼', kmh: 78, rpm: 1500, eff: .5, dx: 0, dy: -1, lob: true, seam: 4 },
  };

  // ---------- 화면 ----------
  const cv = $('cv'), ov = $('ov'), og = ov.getContext('2d');
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { // 3D(WebGL)를 못 쓰는 기기·브라우저: 멈추지 말고 안내
    const m = $('ldMsg'); if (m) m.textContent = '이 기기(브라우저)에서는 3D 화면을 켤 수 없어요. 크롬·사파리 최신판에서 열어 주세요.';
    const bar = $('ldBar'); if (bar) bar.parentNode.style.display = 'none';
    return;
  }
  const DPR = Math.min(window.devicePixelRatio || 1, QS.has('lo') ? 1 : 2);
  renderer.setPixelRatio(DPR);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(36, 1, 0.05, 2200);
  // 타자 눈 시점 작은 화면 (12-08 하코 제안): 우타자면 오른쪽, 좌타자면 왼쪽 빈 곳
  const eyeCam = new T.PerspectiveCamera(30, 4 / 3, 0.08, 2200);
  const EYE = { on: (() => { try { return localStorage.getItem('hr3d.eye') !== '0'; } catch (e) { return true; } })(), look: V(0, 1.4, -18), last: 0 };
  const field = HR3F.build(scene, renderer, { F, look: STY.look, team: CFG.team, park: PARK, shadowSize: innerWidth < 700 ? 1024 : 2048 });

  let W = 1, H = 1;
  function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); ov.width = W * DPR; ov.height = H * DPR; ov.style.width = W + 'px'; ov.style.height = H + 'px'; og.setTransform(DPR, 0, 0, DPR, 0, 0); if (CAMS.cur === 'bat') setBatCam(true); }

  // ---------- 공 ----------
  function ballTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .03})`; g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
    // 실밥 (야구공 솔기 곡선)
    g.strokeStyle = '#c8102e'; g.lineWidth = 3;
    for (const off of [0, 256]) { g.beginPath(); for (let x = 0; x <= 256; x += 2) { const u = x / 256 * Math.PI * 2, y = 128 + Math.sin(u) * 70 * (off ? -1 : 1); x === 0 ? g.moveTo(x + off, y) : g.lineTo(x + off, y); } g.stroke(); }
    g.lineWidth = 2; for (const off of [0, 256]) for (let x = 0; x <= 256; x += 9) { const u = x / 256 * Math.PI * 2, y = 128 + Math.sin(u) * 70 * (off ? -1 : 1); g.beginPath(); g.moveTo(x + off - 3, y - 5); g.lineTo(x + off + 3, y + 5); g.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  const ballMat = new T.MeshStandardMaterial({ map: ballTexture(), roughness: .55, emissive: 0x000000 });
  // 12-08 마무리: 진짜 야구공 실밥 108땀 (dev/make_ball_tex.py → 색 · 높낮이) — 받기 전에는 위의 그린 공
  { const tl = new T.TextureLoader();
    tl.load('assets/ball.jpg?v=1', t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; ballMat.map = t; ballMat.needsUpdate = true; });
    tl.load('assets/ball_h.jpg?v=1', t => { ballMat.bumpMap = t; ballMat.bumpScale = 2; ballMat.needsUpdate = true; }); }
  const ball = new T.Mesh(new T.SphereGeometry(0.0366, 32, 20), ballMat); ball.castShadow = true; scene.add(ball); ball.visible = false;
  const ballGlow = new T.Sprite(new T.SpriteMaterial({ map: field.glowTex(), color: 0xffffff, transparent: true, opacity: STY.look === 'day' ? 0.0 : 0.55, blending: T.AdditiveBlending, depthWrite: false })); ballGlow.scale.setScalar(0.3); ball.add(ballGlow);
  const ballShadow = new T.Mesh(new T.CircleGeometry(0.05, 16), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false })); ballShadow.rotation.x = -Math.PI / 2; scene.add(ballShadow); ballShadow.visible = false;

  // 공 꼬리 (카메라를 보는 띠)
  class Trail {
    constructor(color, n, opacity, fine) {
      this.n = n; this.fine = !!fine; this.pts = []; this.geo = new T.BufferGeometry();
      this.pos = new Float32Array(n * 2 * 3); this.alp = new Float32Array(n * 2);
      this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.geo.setAttribute('a', new T.BufferAttribute(this.alp, 1));
      const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.geo.setIndex(idx);
      this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { col: { value: new T.Color(color) }, op: { value: opacity } },
        vertexShader: 'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 col; uniform float op; varying float vA; void main(){ gl_FragColor = vec4(col * vA * op, vA * op); }' });
      this.mesh = new T.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
    }
    set(points, widthPx) { // points: [Vector3] 오래된 → 새 것
      const n = Math.min(this.n, points.length); this.mesh.visible = n >= 2; if (n < 2) return;
      const fineK = Math.tan(cam.fov * Math.PI / 360) / H;
      const start = points.length - n, camPos = cam.position, tmp = V(0, 0, 0), dir = V(0, 0, 0), sideV = V(0, 0, 0);
      for (let i = 0; i < this.n; i++) {
        const k = Math.min(i, n - 1), p = points[start + k], q = points[start + Math.min(k + 1, n - 1)], o = points[start + Math.max(k - 1, 0)];
        dir.copy(q).sub(o); tmp.copy(p).sub(camPos); sideV.crossVectors(dir, tmp).normalize();
        // fine: 화면에서 정말 widthPx 굵기 (가는 실선) · 아니면 예전처럼 굵은 띠
        const dist = tmp.length(), w = (this.fine ? Math.max(0.002, dist * widthPx * fineK) : Math.max(0.03, dist * widthPx * 0.0011)) * (0.25 + 0.75 * k / (n - 1));
        this.pos.set([p.x + sideV.x * w, p.y + sideV.y * w, p.z + sideV.z * w, p.x - sideV.x * w, p.y - sideV.y * w, p.z - sideV.z * w], i * 6);
        const a = i < n ? Math.pow(k / (n - 1), 1.4) : 0; this.alp[i * 2] = a; this.alp[i * 2 + 1] = a;
      }
      this.geo.attributes.position.needsUpdate = true; this.geo.attributes.a.needsUpdate = true; this.geo.computeBoundingSphere();
    }
    hide() { this.mesh.visible = false; }
  }
  const trail = new Trail(STY.look === 'day' ? 0xffffff : 0xcfe8ff, 28, 0.55, true);   // 공 뒤 가는 꼬리
  const track = new Trail(0xffb020, 90, 0.7, true);   // C: 지나간 투구 길 (중계 「투구 추적」)   // C: 지나간 투구 길 (중계 「투구 추적」)
  const tracer = new Trail(VER === 'b' ? 0xffe14a : 0xff3b5c, 120, 0.95);   // 타구 추적선 (방송 트레이서)

  // ---------- 불꽃 · 색종이 ----------
  const fx = [];
  function burst(pos, n, col, spd, life, size, grav) {
    const g = new T.BufferGeometry(), p = new Float32Array(n * 3), v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p.set([pos.x, pos.y, pos.z], i * 3); const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), s = spd * (0.6 + Math.random() * 0.4); v.set([Math.sin(ph) * Math.cos(th) * s, Math.cos(ph) * s, Math.sin(ph) * Math.sin(th) * s], i * 3); }
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    const m = new T.PointsMaterial({ color: col, size, map: field.glowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false });
    const pts = new T.Points(g, m); scene.add(pts); fx.push({ pts, v, life, t: 0, grav: grav == null ? 9 : grav });
  }
  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt; const p = f.pts.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) { f.v[k * 3 + 1] -= f.grav * dt; f.v[k * 3] *= 0.985; f.v[k * 3 + 2] *= 0.985; p.setXYZ(k, p.getX(k) + f.v[k * 3] * dt, p.getY(k) + f.v[k * 3 + 1] * dt, p.getZ(k) + f.v[k * 3 + 2] * dt); }
      p.needsUpdate = true; f.pts.material.opacity = clamp(1 - f.t / f.life, 0, 1);
      if (f.t > f.life) { scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); fx.splice(i, 1); }
    }
  }
  function fireworks(center) {
    const cols = [0xff3b6b, 0xffd23f, 0x36e6ff, 0x7dff7a, 0xffffff, 0xff8a3c];
    for (let i = 0; i < 7; i++) setTimeout(() => { const p = center.clone().add(V((Math.random() - .5) * 60, 30 + Math.random() * 25, (Math.random() - .5) * 30)); burst(p, 120, cols[i % cols.length], 14 + Math.random() * 6, 2.2, 1.6, 4); AU.boom(); }, i * 260);
  }

  // ---------- 소리 ----------
  //   12-08 7차: 실사 효과음 (힉스필드 Mirelo 로 만든 짧은 소리 → dev/make_sfx.py 로 자르고 크기 맞춤, assets/sfx)
  //     + 구장 울림(잔향: 관중석 · 전광판에서 되돌아오는 소리, 돔은 더 길게) + 관중 웅성임 고리
  //   파일을 못 받으면 예전 합성 소리로 대신함. 팀 소리(파이팅 · 삼진 · 박수 · 함성)는 CFG.sfx (사이트 sfx/ 폴더)
  const AU = (() => {
    let ac = null, crowd = null, master = null, sfx = null, verb = null, amb = null, whizH = null, oohH = null;
    const BUF = {}, NAMES = ['crack_hr', 'crack', 'crack_jam', 'ping', 'ping_weak', 'whiz', 'mitt', 'land', 'wall', 'throw', 'batdrop', 'tip', 'glove', 'grounder', 'ooh', 'aww', 'crowd_loop'];
    const noise = (len) => { const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
    const get = url => fetch(url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((ok, no) => ac.decodeAudioData(a, ok, no))).catch(() => null);
    const AMB0 = 0.32;   // 관중 웅성임 평소 크기
    function init() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); MU.start(); return; }
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ac.createGain(); master.gain.value = LS.get('mute', false) ? 0 : 0.9; master.connect(ac.destination);
      // 큰 소리가 겹쳐도 찢어지지 않게 살짝 눌러 줌
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
      sfx = ac.createGain(); sfx.gain.value = 1; sfx.connect(comp); comp.connect(master);
      // 구장 울림: 짧은 되울림 두 번(관중석 · 전광판) + 길게 퍼지는 잔향. 돔은 지붕이 있어 더 길고 큼, 바다는 한쪽이 트여 짧음
      const RT = PARK === 'dome' ? 2.8 : PARK === 'sea' ? 1.3 : 1.8, len = (ac.sampleRate * RT) | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += 0.3 * ((Math.random() * 2 - 1) - lp); const t = i / ac.sampleRate; d[i] = lp * Math.pow(1 - i / len, 2.4) * Math.min(1, t / 0.05) * 0.9; }
        for (const [t, a] of [[0.09 + c * 0.012, 0.7], [0.21 + c * 0.02, 0.45], [0.38, 0.22]]) { const k = (t * ac.sampleRate) | 0; for (let j = 0; j < 120; j++) d[k + j] += a * (1 - j / 120) * (Math.random() * 2 - 1); } }
      verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = PARK === 'dome' ? 0.75 : 0.5; verb.connect(vg); vg.connect(master);
      // 관중 웅성임: 실사 고리 소리(받기 전 · 못 받으면 갈색 잡음)
      const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
      const src = ac.createBufferSource(); src.buffer = b; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.5;
      crowd = ac.createGain(); crowd.gain.value = 0.05; src.connect(f); f.connect(crowd); crowd.connect(master); src.start();
      amb = ac.createGain(); amb.gain.value = 0; amb.connect(master);
      for (const n of NAMES) get(`assets/sfx/${n}.mp3?v=2`).then(x => { if (!x) return; BUF[n] = x; if (n === 'crowd_loop') { const s = ac.createBufferSource(); s.buffer = x; s.loop = true; s.connect(amb); s.start(); crowd.gain.cancelScheduledValues(ac.currentTime); crowd.gain.value = 0; amb.gain.setTargetAtTime(AMB0, ac.currentTime, 0.8); } });
      for (const k in (CFG.sfx || {})) get(CFG.sfx[k]).then(x => { if (x) BUF[k] = x; });
      MU.start();   // 첫 손길에 배경음악도 (휴대폰은 손으로 누른 뒤에만 소리가 남)
    }
    // 실사 소리 한 번: o = { gain, rate, delay, pan, verb(울림 보내는 양), bus } → 튼 소리(멈출 때 씀) · 없으면 null
    function play(n, o) {
      o = o || {}; const b = BUF[n]; if (!ac || !b) return null;
      const t = ac.currentTime + Math.max(0, o.delay || 0);
      const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = o.rate || 1;
      const g = ac.createGain(); g.gain.value = o.gain == null ? 1 : o.gain; s.connect(g);
      let out = g; if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); out = p; }
      out.connect(o.bus || sfx);
      if (o.verb && verb) { const v = ac.createGain(); v.gain.value = o.verb; out.connect(v); v.connect(verb); }
      s.start(t); return { s, g };
    }
    function fadeOut(h, sec) { if (!h || !ac) return; const t = ac.currentTime; try { h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0.0001, t + (sec || 0.08)); h.s.stop(t + (sec || 0.08) + 0.05); } catch (e) {} }
    const env = (node, t0, a, peak, dec) => { node.gain.setValueAtTime(0.0001, t0); node.gain.exponentialRampToValueAtTime(peak, t0 + a); node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); };
    const jit = (k) => 1 + (Math.random() - .5) * k;   // 같은 소리도 조금씩 다르게
    // 타격음 (12-08 마무리): 맞은 자리 · 질에 따라 다른 소리 — 소리 파일은 모두 「귀로 느끼는 크기」를 같게 맞춰 둠(dev/make_sfx.py) → 아래 배수가 곧 크기 차이
    //   나무: sweet 스윗 스폿 정타 「딱!」(가장 큼) · solid 보통 「딱」 · jam 손잡이에 먹힘 「퍽」+ 낮은 떨림 · end 배트 끝 「탁」+ 높은 떨림 「잉」 · tip 스침 「틱」
    //   알루미늄(설정): 정타 · 보통 「깡!」 · 먹힘 · 끝 「텅」
    function crack(power, kind) {
      if (!ac) return; fadeOut(whizH, 0.05); whizH = null;
      const metal = OPT.bat === 'metal'; kind = kind || (power < 0.12 ? 'tip' : power > 0.62 ? 'sweet' : 'solid');
      let n, g, rate = 1, verb = 0.2 + power * 0.45;
      if (kind === 'tip') { n = 'tip'; g = 0.42; verb = 0.08; }
      else if (metal) { if (kind === 'sweet' || kind === 'solid') { n = 'ping'; g = kind === 'sweet' ? 1 : 0.8; rate = 0.96 + power * 0.1; } else { n = 'ping_weak'; g = 0.62; rate = kind === 'end' ? 1.12 : 0.94; } }
      else if (kind === 'sweet') { n = 'crack_hr'; g = 0.85 + 0.15 * power; rate = 0.97 + power * 0.06; }
      else if (kind === 'solid') { n = 'crack'; g = 0.62 + 0.25 * power; rate = 0.96 + power * 0.08; }
      else if (kind === 'jam') { n = 'crack_jam'; g = 0.62; rate = 0.93; verb = 0.12; }
      else { n = 'crack'; g = 0.42; rate = 1.24; verb = 0.12; }
      const ok = play(n, { gain: g, rate: rate * jit(0.04), verb });
      const t = ac.currentTime;
      if (!ok) { const s = ac.createBufferSource(); s.buffer = noise(0.25); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800 + power * 1600; bp.Q.value = 1.4; const g0 = ac.createGain(); env(g0, t, 0.002, 0.9 * (0.4 + power * 0.6), 0.12 + power * 0.12); s.connect(bp); bp.connect(g0); g0.connect(sfx); s.start(t); }
      if (kind === 'sweet' || kind === 'solid') {   // 몸통을 받쳐 주는 낮은 「퉁」
        const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(metal ? 420 : 260 + power * 120, t); o.frequency.exponentialRampToValueAtTime(80, t + 0.09); const g2 = ac.createGain(); env(g2, t, 0.002, ok ? 0.2 : 0.5, 0.09); o.connect(g2); g2.connect(sfx); o.start(t); o.stop(t + 0.2); }
      if (!metal && (kind === 'jam' || kind === 'end')) {   // 배트가 떨리는 「잉~」 (손이 찌릿한 그 소리): 먹히면 낮게 · 끝이면 높게
        const g3 = ac.createGain(); env(g3, t, 0.003, kind === 'end' ? 0.1 : 0.12, kind === 'end' ? 0.24 : 0.16); g3.connect(sfx);
        for (const f of kind === 'end' ? [610, 1490] : [165, 405]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * jit(0.05); o.connect(g3); o.start(t); o.stop(t + 0.32); }
      }
    }
    // 투수가 던질 때: 팔 휘두르는 소리 + 발 딛는 소리 (멀리서 작게)
    function release() { play('throw', { gain: 0.28 * jit(0.2), rate: jit(0.06), verb: 0.08 }); }
    // 공이 날아와 지나가는 「쉭—」: 소리 가장 큰 곳(0.25초)이 공이 타자 앞을 지나는 순간에 오게 at(초 뒤)에 틀기
    function whiz(spd, at) {
      if (!ac || !BUF.whiz) return; const k = Math.max(0, Math.min(1, (spd - 22) / 18)), rate = 0.86 + k * 0.28;
      fadeOut(whizH, 0.03); whizH = play('whiz', { gain: 0.15 + k * 0.25, rate, delay: at - 0.25 / rate, pan: 0.15 });
    }
    // 포수 미트 「퍽!」: 빠를수록 크게
    function mitt(spd) { const k = Math.max(0, Math.min(1, ((spd || 35) - 22) / 18)); fadeOut(whizH, 0.04); whizH = null; if (!play('mitt', { gain: 0.3 + k * 0.33, rate: (0.94 + k * 0.1) * jit(0.04), verb: 0.25 })) pop(); }
    // 방망이 헛도는 바람 소리 (합성: 짧고 빠르게 올라가는 바람)
    function whoosh() { if (!ac) return; const t = ac.currentTime; for (const [f0, f1, q, gn, d] of [[350, 2200, 1.6, 0.22, 0.17], [900, 4200, 3, 0.08, 0.12]]) { const s = ac.createBufferSource(); s.buffer = noise(0.3); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + d); const g = ac.createGain(); env(g, t, 0.06, gn, 0.12); s.connect(bp); bp.connect(g); g.connect(sfx); s.start(t); } }
    function pop() { if (!ac) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noise(0.1); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = ac.createGain(); env(g, t, 0.001, 0.8, 0.07); s.connect(lp); lp.connect(g); g.connect(sfx); s.start(t); }
    // 타구가 땅에 떨어짐(잔디 「툭툭」 · 흙 땅볼 「사각」) · 담장 「쿵」 · 수비수 글러브 「탁」 · 배트 던져 떨어지는 「딱 딱」
    function land(dirt, far) { play(dirt ? 'grounder' : 'land', { gain: (dirt ? 0.65 : 0.75) * (far ? 0.55 : 1), rate: jit(0.08), verb: 0.12 }); }
    function wall() { play('wall', { gain: 0.85, rate: jit(0.05), verb: 0.4 }); }
    function glove() { play('glove', { gain: 0.55, rate: jit(0.06), verb: 0.15 }); }
    function batdrop() { play('batdrop', { gain: 0.45, rate: jit(0.06), verb: 0.1, pan: -0.2 }); }
    function boom() { if (!ac) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noise(1.2); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = ac.createGain(); env(g, t, 0.005, 0.35, 0.9); s.connect(lp); lp.connect(g); g.connect(sfx); s.start(t); if (verb) g.connect(verb); }
    // 관중: 웅성임 크기를 올렸다 내림 · 크게 뜬 공이면 「오오오~」 · 아깝게 잡히면 「아~」
    function crowdTo(v, hold) { if (!ac) return; const t = ac.currentTime, g = BUF.crowd_loop ? amb.gain : crowd.gain, base = BUF.crowd_loop ? AMB0 : 0.05, k = BUF.crowd_loop ? 1 : 0.35; g.cancelScheduledValues(t); g.setTargetAtTime(v * k, t, 0.08); g.setTargetAtTime(base, t + hold, 0.9); }
    function cheer(big) { if (!ac) return; crowdTo(big ? 1.1 : 0.55, big ? 3.5 : 1.2);
      if (big) { fadeOut(oohH, 0.6); oohH = null; if (BUF.crowd) play('crowd', { gain: 0.7 }); if (BUF.clap) play('clap', { gain: 0.35, delay: 2.2 }); } }
    function ooh(k) { if (oohH) return; oohH = play('ooh', { gain: 0.35 + 0.45 * (k || 1) }); }
    function groan(near) { if (!ac) return; const h = oohH; oohH = null; fadeOut(h, 0.35);
      if (play('aww', { gain: near ? 0.75 : 0.32, rate: jit(0.05) })) return;
      const t = ac.currentTime; const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.6); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = ac.createGain(); env(g, t, 0.05, 0.06, 0.6); o.connect(lp); lp.connect(g); g.connect(sfx); o.start(t); o.stop(t + 0.8); }
    function blip(f) { if (!ac) return; const t = ac.currentTime; const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f || 880; const g = ac.createGain(); env(g, t, 0.003, 0.08, 0.08); o.connect(g); g.connect(sfx); o.start(t); o.stop(t + 0.12); }
    // 팀 소리 (사이트 sfx/ — 파이팅 · 삼진 잡았다)
    function team(n, gain) { play(n, { gain: gain || 0.7 }); }
    // 바다에 첨벙 · 돔 지붕 쿵 (12-08 구장 3종)
    function splash() { if (!ac) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noise(0.9); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(400, t + 0.7); const g = ac.createGain(); env(g, t, 0.01, 0.5, 0.8); s.connect(lp); lp.connect(g); g.connect(sfx); s.start(t);
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.18); const g2 = ac.createGain(); env(g2, t, 0.003, 0.35, 0.2); o.connect(g2); g2.connect(sfx); o.start(t); o.stop(t + 0.3); }
    function bonk() { if (!ac) return; const t = ac.currentTime; const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.5); const g = ac.createGain(); env(g, t, 0.004, 0.6, 0.6); o.connect(g); g.connect(sfx); o.start(t); o.stop(t + 0.7); if (verb) g.connect(verb);
      const s = ac.createBufferSource(); s.buffer = noise(0.4); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 1.2; const g2 = ac.createGain(); env(g2, t, 0.002, 0.4, 0.35); s.connect(bp); bp.connect(g2); g2.connect(sfx); s.start(t); }
    function mute(m) { LS.set('mute', m); if (master) master.gain.value = m ? 0 : 0.9; MU.apply(); }
    return { init, crack, release, whiz, mitt, whoosh, pop, land, wall, glove, batdrop, boom, cheer, ooh, groan, blip, team, mute, splash, bonk, get ready() { return !!ac; } };
  })();

  // ---------- 배경음악: 대연초 야구부 음악 (팀 앱 「응원 소리」와 같은 곡, 인터넷 CDN) ----------
  //   bgm(공수 교대)을 낮게 깔고, 투구 때는 줄였다가(소리 크기를 못 바꾸는 아이폰은 잠깐 멈춤) 공이 끝나면 다시
  //   홈런이면 「홈런!」, 경기 끝은 「득점 축하」를 잠깐 틀고 다시 bgm · 타자가 바뀌면 그 선수 주제곡 후렴(설정 「타자 등장곡」)
  const MU = (() => {
    const M = CFG.music || {}; let el = null, cur = '', duck = false, fadeT = 0, stingT = 0, volOk = null, started = false, songs = null;
    const on = () => started && !!+OPT.bgm && !LS.get('mute', false) && !!M.bgm;
    const canVol = () => { if (volOk == null) { try { const a = new Audio(); a.volume = 0.5; volOk = Math.abs(a.volume - 0.5) < 0.01; } catch (e) { volOk = false; } } return volOk; };
    const level = () => Math.max(0, Math.min(1, (+OPT.bgmVol || 45) / 100)) * (duck ? 0.28 : 1);
    function fadeTo(v, ms, done) {
      clearInterval(fadeT); if (!el) return;
      if (!canVol()) { if (v <= 0.001) { try { el.pause(); } catch (e) {} } done && done(); return; }
      const v0 = el.volume, n = Math.max(1, Math.round((ms || 400) / 50)); let i = 0;
      fadeT = setInterval(() => { i++; const k = i / n; try { el.volume = Math.max(0, Math.min(1, v0 + (v - v0) * k)); } catch (e) {} if (i >= n) { clearInterval(fadeT); done && done(); } }, 50);
    }
    function load(key, src, loop, at) {
      if (!el) { el = new Audio(); el.preload = 'auto'; el.addEventListener('error', () => { cur = ''; }); }
      if (cur !== key) { cur = key; el.src = src; el.loop = !!loop; try { el.currentTime = at || 0; } catch (e) { el.addEventListener('loadedmetadata', () => { try { el.currentTime = at || 0; } catch (x) {} }, { once: true }); } }
      if (canVol()) el.volume = 0;
      const p = el.play(); if (p && p.catch) p.catch(() => {});
    }
    // 평소 배경음악 (계속 돔)
    function bgm() { if (!on()) return stop(); if (stingT) return; if (cur !== 'bgm' || el.paused) load('bgm', M.base + M.bgm, true); if (!canVol() && duck) { try { el.pause(); } catch (e) {} return; } fadeTo(level(), 900); }
    function stop(ms) { clearTimeout(stingT); stingT = 0; if (el) fadeTo(0, ms || 500, () => { try { el.pause(); } catch (e) {} }); }
    // 짧게 틀 곡 (홈런 · 경기 끝 · 등장곡): sec 뒤 서서히 끄고 다시 bgm
    function sting(key, src, sec, at) {
      if (!on() || !src) return; clearTimeout(stingT);
      load(key, src, false, at); duck = false; fadeTo(Math.min(1, level() * 1.6 + 0.1), 600);
      stingT = setTimeout(() => { fadeTo(0, 1200, () => { stingT = 0; cur = ''; bgm(); }); }, sec * 1000);
    }
    function hr() { sting('hr', M.hr && M.base + M.hr, 9); }
    function end() { sting('end', M.end && M.base + M.end, 14); }
    // 타자 등장곡: cheer-songs.json 에서 같은 학년 · 등번호 곡의 후렴부터 7초
    function hookAt(s) { const T = s.times || []; let i = 0, ch = false; for (const l of s.lyrics || []) { if (/^\s*\[/.test(l)) { ch = /chorus|후렴/i.test(l); continue; } if (!String(l).trim()) continue; if (ch && T[i] && T[i][0] != null) return Math.max(0, +T[i][0] - 0.4); i++; } return 0; }
    function walk(no) {
      if (!on() || !+OPT.walkup || !M.songs) return;
      const go = () => { const s = (songs || []).find(x => +x.no === +no && +x.grade === +CFG.grade && x.src); if (s) sting('walk' + no, s.src, 7, s.hook != null ? +s.hook : hookAt(s)); };
      if (songs) return go();
      fetch(M.songs).then(r => r.json()).then(j => { songs = j.songs || []; go(); }).catch(() => { songs = []; });
    }
    function setDuck(d) { if (duck === d) return; duck = d; if (stingT || !on() || !el) return; if (!canVol()) { if (d) { try { el.pause(); } catch (e) {} } else bgm(); return; } fadeTo(level(), d ? 350 : 900); }
    function start() { started = true; bgm(); }
    function apply() { if (!on()) stop(200); else if (!stingT) bgm(); }
    document.addEventListener('visibilitychange', () => { if (!el) return; if (document.hidden) { try { el.pause(); } catch (e) {} } else if (on()) { const p = el.play(); if (p && p.catch) p.catch(() => {}); } });
    return { start, bgm, stop, hr, end, walk, duck: setDuck, apply };
  })();

  // ---------- 선수 ----------
  let batter = null, pitcher = null, batterGLB = null, pitcherGLB = null;
  const BAT = CFG.batters, PIT = CFG.pitchers;
  let curB = LS.get('bat', BAT[0].no), curP = LS.get('pit', PIT[0].no);
  if (!BAT.find(b => b.no === curB)) curB = BAT[0].no; if (!PIT.find(p => p.no === curP)) curP = PIT[0].no;
  const bInfo = no => BAT.find(b => b.no === no) || BAT[0], pInfo = no => PIT.find(p => p.no === no) || PIT[0];
  function makeBatter() {
    if (batter) scene.remove(batter.mirror);
    const bi = bInfo(curB);
    batter = new HR3R.Batter(batterGLB, { look: STY.skin, C, no: bi.no, hand: bi.bats });
    batter.lag = LAG; batter.box = { x: 0.1 * (+OPT.boxIn || 0), z: -0.16 * (+OPT.boxFB || 0) }; batter.place(); scene.add(batter.mirror); batter.pose('stance', 0);
    
  }
  function makePitcher() {
    if (pitcher) scene.remove(pitcher.mirror);
    const pi = pInfo(curP);
    pitcher = new HR3R.Pitcher(pitcherGLB, { look: STY.skin, C, no: pi.no, hand: pi.hand });
    scene.add(pitcher.mirror); pitcher.idle(0);
  }

  // ---------- 카메라 ----------
  const CAMS = { cur: 'bat', pos: V(0, 2, 6), look: V(0, 1, -10), fov: 36, shake: 0, from: null, t: 0 };
  function batCamDef() {
    const port = W / H < 1, a = W / H;
    const L = batter && batter.mirrored ? -1 : 1;   // 왼손 타자면 반대쪽에서
    // 12-08 하코 피드백: A · B 는 붐다운(카메라 낮게), C 는 뒤로
    if (STY.cam === 'catcher') return port ? { pos: V(-0.3 * L, 1.7, 8.6), look: V(0.1 * L, 1.05, -18.4), fov: clamp(30 / Math.pow(a / 0.46, 0.45), 23, 38) } : { pos: V(-0.25 * L, 1.55, 6.6), look: V(0.12 * L, 1.2, -18.4), fov: 19 };
    if (STY.cam === 'third') return port ? { pos: V(-0.12 * L, 1.55, 7.0), look: V(0.18 * L, 1.0, -18.4), fov: clamp(34 / Math.pow(a / 0.46, 0.45), 26, 42) } : { pos: V(-0.12 * L, 1.4, 5.2), look: V(0.15 * L, 1.2, -18.4), fov: 23 };
    // C: 심판 자리(포수 뒤)에서 공이 나를 향해 와서 휘는 걸 봄
    return port ? { pos: V(0.05 * L, 1.4, 7.6), look: V(-0.08 * L, 0.95, -18.4), fov: clamp(36 / Math.pow(a / 0.46, 0.45), 26, 44) } : { pos: V(0.1 * L, 1.42, 6.2), look: V(-0.02 * L, 1.05, -18.4), fov: 21 };
  }
  function setBatCam(now) { const d = batCamDef(); CAMS.cur = 'bat'; CAMS.tPos = d.pos; CAMS.tLook = d.look; CAMS.tFov = d.fov; if (now) { CAMS.pos.copy(d.pos); CAMS.look.copy(d.look); CAMS.fov = d.fov; } }
  function camTo(pos, look, fov, now) { CAMS.tPos = pos.clone(); CAMS.tLook = look.clone(); CAMS.tFov = fov; if (now) { CAMS.pos.copy(pos); CAMS.look.copy(look); CAMS.fov = fov; } }
  function updateCam(dt, k) {
    const f = 1 - Math.exp(-dt * (k || 6));
    if (CAMS.tPos) CAMS.pos.lerp(CAMS.tPos, f);
    if (CAMS.tLook) CAMS.look.lerp(CAMS.tLook, CAMS.lookK ? 1 - Math.exp(-dt * CAMS.lookK) : f);
    if (CAMS.tFov) CAMS.fov = lerp(CAMS.fov, CAMS.tFov, f);
    cam.position.copy(CAMS.pos);
    if (CAMS.shake > 0) { cam.position.x += (Math.random() - .5) * CAMS.shake; cam.position.y += (Math.random() - .5) * CAMS.shake; CAMS.shake *= Math.exp(-dt * 10); if (CAMS.shake < 0.001) CAMS.shake = 0; }
    cam.lookAt(CAMS.look); if (Math.abs(cam.fov - CAMS.fov) > 0.01) { cam.fov = CAMS.fov; cam.updateProjectionMatrix(); }
  }

  // ---------- 게임 상태 ----------
  const G = { st: 'boot', t: 0, gt: 0, outs: 0, hr: 0, n: 0, streak: 0, dist: 0, longest: 0, balls: 0, log: [], byBat: {}, seed: 0, rnd: null, pitch: null, swing: null, hit: null, pci: null, ts: 1, freeze: false };
  function newGame(o) {
    o = o || {};
    Object.assign(G, { outs: 0, hr: 0, sea: 0, n: 0, streak: 0, dist: 0, longest: 0, balls: 0, log: [], byBat: {}, pitch: null, swing: null, hit: null, pendingKO: false });
    G.seed = o.seed || parseInt(QS.get('seed'), 10) || ((Date.now() / 1000) | 0); G.rnd = P.rng(G.seed);
    G.prnd = P.rng((G.seed * 2654435761) >>> 0 || 7);   // 공 고르기 전용 (판정의 흔들림과 따로 → 같은 씨앗이면 누구나 같은 공)
    hud(); show('hud'); hide('title'); hide('result'); boardBat();
    if (!AUTO) AU.team('fight', 0.55);
    if (o.noIntro) { setBatCam(true); setState('ready'); } else introCut('both');
  }
  function setState(s) { G.st = s; G.t = 0; if (s === 'windup') MU.duck(true); else if (s === 'ready' || s === 'end' || s === 'intro') MU.duck(false); }
  function boardBat() { field.board.draw({ title: 'NOW BATTING', big: 'No.' + curB, sub: `${CFG.grade}학년 · 투수 No.${curP}`, foot: `오늘 ${G.hr || 0}호 · 아웃 ${G.outs || 0}/${CFG.outs}` }); }

  // 선수 소개 컷: 투수 가까이 → 타자 등번호 → 타석 카메라
  function introCut(which) {
    setState('intro'); G.intro = which; banner('', '');
    const pi = pInfo(curP), bi = bInfo(curB);
    const seq = [];
    if (which === 'both' || which === 'pit') seq.push({ d: 1.6, cam: () => { const L = pitcher.mirrored ? -1 : 1; camTo(V(3.4 * L, 1.6, -16.4), V(0, 1.05, -18.6), 30, true); camTo(V(2.6 * L, 1.5, -17.0), V(0, 1.1, -18.6), 26); }, card: `<small>마운드</small><b>No.${pi.no}</b><span>${pi.ko} · ${pi.hand === 'L' ? '좌투' : '우투'}</span>` });
    if (which === 'both' || which === 'bat') seq.push({ d: 1.6, cam: () => { const L = batter.mirrored ? -1 : 1; const h = V(-0.8 * L, 1.0, 0); camTo(h.clone().add(V(-2.4 * L, 0.5, 1.4)), h.clone().add(V(0, 0.15, 0)), 30, true); camTo(h.clone().add(V(-1.9 * L, 0.45, 1.0)), h.clone().add(V(0.1, 0.2, 0)), 28); }, card: `<small>타석</small><b>No.${bi.no}</b><span>${CFG.grade}학년 · ${bi.bats === 'L' ? '좌타' : '우타'}</span>` });
    G.seq = seq; G.seqI = -1; G.seqT = 0;
    if (which === 'bat') MU.walk(curB);   // 타자가 바뀌면 그 선수 주제곡 후렴 (설정 「타자 등장곡」)
  }
  function stepIntro(dt) {
    G.seqT -= dt;
    if (G.seqT <= 0) {
      G.seqI++;
      if (G.seqI >= G.seq.length) { card(''); setBatCam(false); CAMS.lookK = 0; setState('ready'); return; }
      const s = G.seq[G.seqI]; s.cam(); card(s.card); G.seqT = s.d;
    }
  }

  // 다음 공 고르기
  function choosePitch() {
    const pi = pInfo(curP), r = G.prnd || G.rnd, mix = pi.mix; let tot = 0; for (const k in mix) tot += mix[k];
    let x = r() * tot, kind = 'four'; for (const k in mix) { x -= mix[k]; if (x <= 0) { kind = k; break; } }
    const pt = PITCH[kind] || PITCH.four;
    // 자리: 존 9칸 / 볼 / 실투
    const u = r(); let tx, ty, where;
    const cx = [-0.15, 0, 0.15], cy = [0.55, 0.72, 0.9];
    if (u < 0.24) { where = 'ball'; const side = r() < .5 ? -1 : 1; if (r() < .5) { tx = side * (0.36 + r() * 0.12); ty = 0.5 + r() * 0.5; } else { tx = (r() - .5) * 0.5; ty = r() < .5 ? 0.3 - r() * 0.08 : 1.16 + r() * 0.12; } }
    else if (u < 0.36) { where = 'meat'; tx = (r() - .5) * 0.06; ty = 0.72 + (r() - .5) * 0.06; }
    else { where = 'zone'; tx = cx[(r() * 3) | 0] + (r() - .5) * 0.06; ty = cy[(r() * 3) | 0] + (r() - .5) * 0.06; }
    if (pt.lob) { tx = (r() - .5) * 0.2; ty = 0.6 + r() * 0.3; where = 'zone'; }
    const golden = (G.n + 1) % 7 === 0;
    const spd = pt.kmh / 3.6 * pi.velo * (where === 'meat' ? 0.97 : 1) * (1 + (r() - .5) * 0.03) * (1 + Math.min(0.05, G.n * 0.002));
    return { kind, pt, tx, ty, where, golden, spd, rpm: Math.round(pt.rpm * (1 + (r() - .5) * 0.08)), ph: [r() * 6, r() * 6, r() * 6, r() * 6] };
  }
  function startPitch(pp) {
    G.pitch = pp || choosePitch(); G.n++; G.swing = null; G.hit = null; G.pitch.released = false;
    pitcher.windup(); setState('windup'); trail.hide(); if (!STY.track) track.hide();
    ball.visible = true; ballMat.emissive.set(G.pitch.golden ? 0x8a6a00 : 0x000000); ballGlow.material.color.set(G.pitch.golden ? 0xffd23f : 0xffffff);
    G.trailPts = []; pinfo(null);
    if (G.pitch.golden) toast('✨ 황금 공! 홈런이면 2개 + 아웃 1개 지움');
  }
  function release() {
    const p = G.pitch, pi = pInfo(curP), L = pitcher.mirrored ? -1 : 1, pt = p.pt;
    const hw = pitcher.relWorld();
    const sp = { rpm: p.rpm, eff: pt.eff, dir: [pt.dx * L, pt.dy, 0], cd: 0.33, flut: pt.flut || 0, ph: p.ph };
    // 왼손 투수는 공 자리도 거울로 (같은 씨앗이면 같은 느낌)
    const r = P.pitch([hw.x, hw.y, hw.z], p.spd, sp, [p.tx * L, p.ty], pt.lob);
    p.path = r.path; p.cross = r.cross; p.t0 = G.gt; p.released = true;
    p.inZone = Math.abs(r.cross.x) <= ZONE.x && r.cross.y >= ZONE.lo - 0.037 && r.cross.y <= ZONE.hi + 0.037;
    // 맞기 좋은 순간 (자동 타격 · 판정용)
    const ci = P.crossZ(p.path, Z_IDEAL); p.tIdeal = ci ? ci.t : r.cross.t; p.vzIdeal = ci ? ci.vz : 35;
    const cm = P.crossZ(p.path, CATCH.mz); p.tMitt = cm ? cm.t : r.cross.t + 0.03;   // 포수 미트에 들어가는 순간
    p.mittP = V(...P.at(p.path, p.tMitt));
    // 휘는 양 (스탯캐스트 방식): 같은 처음 속도 · 회전 없는 공과 홈플레이트 앞면에서 비교 (+ 위 · + 포수가 볼 때 오른쪽)
    const v0 = r.path[0].v, c0 = P.crossZ(P.flyPitch([hw.x, hw.y, hw.z], v0.slice(), { rpm: 0, cd: 0.33 }, 3), 0);
    p.brk = c0 ? { v: (r.cross.y - c0.y) * 100, h: (r.cross.x - c0.x) * 100 } : null;
    spinSet(V(...v0), pt.dx * L, pt.dy, pt.eff, pt.seam);   // 공이 실제로 도는 축 (실밥 모양도 구종대로)
    p.whiz = false;   // 「쉭—」은 비행 중 지나가기 직전에 (느린 화면 PACE 를 반영해 시각을 맞춤)
    AU.release();   // 팔 휘두르는 소리
    pinfo(p);
    if (AUTO) planAuto();
  }

  // ---------- 스윙 ----------
  function swing(sx, sy) {
    if (G.st !== 'flight' && G.st !== 'windup') return;
    if (G.swing) return;
    if (G.du && G.du.role !== 'bat') return;   // 1:1 에서 투수 폰은 스윙 못 함
    AU.init();
    G.swing = { t0: G.gt, sx, sy, judged: false };
    batter.state = 'swing'; batter.sw0 = G.gt;
    // 조준점: 화면 점 → 맞는 면(z = Z_IDEAL)
    G.swing.aim = screenToPlane(sx, sy, Z_IDEAL);
    batter.contactM = batter.toModel(G.swing.aim);
    AU.whoosh();
    if (G.st === 'windup') { G.swing.early = true; }
  }
  function screenToPlane(sx, sy, z) {
    const nd = V(sx / W * 2 - 1, -(sy / H) * 2 + 1, 0.5).unproject(cam);
    const dir = nd.sub(cam.position).normalize(); const t = (z - cam.position.z) / dir.z;
    return cam.position.clone().addScaledVector(dir, t);
  }
  function worldToScreen(p) { const v = p.clone().project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }; }

  function judge() {
    const s = G.swing, p = G.pitch; s.judged = true;
    if (s.remote) return judgeRemote(s);
    if (s.early || !p.released) return duSendSw(null), miss('swing');
    const tc = s.t0 + LAG - p.t0;                     // 맞는 순간 (공 출발 뒤 시간)
    const B = V(...P.at(p.path, tc));
    const dt = tc - p.tIdeal;                          // - 빠름(당겨 침) · + 늦음(밀어 침)
    // 조준 오차는 '맞는 면'(z = Z_IDEAL)에서 비교: 타이밍 오차와 따로 봄
    const Bi = V(...P.at(p.path, p.tIdeal)), A = s.aim;
    const dx = Bi.x - A.x, dy = Bi.y - A.y;
    const ex = dx / 0.17, ey = dy / 0.078, e = Math.hypot(ex, ey);
    s.B = B; s.dt = dt; s.e = e;
    if (Math.abs(dt) > 0.085 || e > 1.25) return duSendSw(null), miss('swing');
    const L = batter.mirrored ? -1 : 1;
    // 맞는 질: 타이밍(qT)·조준(qA). 시험 결과 정확 95% · 잘함 60% · 보통 27% · 서툼 14% 홈런
    const qT = Math.exp(-Math.pow(dt / 0.035, 2)), qA = Math.exp(-Math.pow(e / 0.8, 2));
    const r = G.rnd;
    // 타석 거리: 가까이 서면 바깥쪽 공이 잘 맞고 몸쪽은 막힘, 멀리 서면 반대 (rel + = 바깥쪽)
    const rel = Bi.x * L; let reach = 0;
    if (OPT.boxIn > 0) reach = rel > 0.1 ? 0.8 : rel < -0.12 ? -1.6 : 0; else if (OPT.boxIn < 0) reach = rel < -0.1 ? 0.8 : rel > 0.12 ? -1.6 : 0;
    let ev = 26 + 24 * Math.sqrt(qT * qA) + (r() - .5) * 1.5 + reach;
    if (p.where === 'meat') ev += 1.2;
    let la = 25 + clamp(ey, -1.3, 1.3) * 26 + (1 - qT) * (r() - .5) * 14;
    la = clamp(la, -35, 78);
    let spray = clamp(dt / 0.06, -1.6, 1.6) * 44 * L + ex * 9 * L + (r() - .5) * 8;   // 빠르면 당겨서(오른손 = 왼쪽)
    if (Math.abs(dt) > 0.05) spray += (dt < 0 ? -1 : 1) * 18 * L;
    const back = clamp(900 + la * 55, 300, 3400) * (0.7 + qA * 0.3), side = clamp(spray / 45, -1, 1) * 0.25;
    const hit = P.batted([B.x, B.y, B.z], ev, la, spray, back, side, F);
    hit.ev = ev; hit.la = la; hit.spray = spray; hit.q = qT * qA; hit.t0 = G.gt; hit.back = back; hit.cx = ex * L;
    duSendSw({ B: [B.x, B.y, B.z], ev, la, spray, back, side, q: hit.q, cx: hit.cx });
    applyHit(hit, B);
  }
  // 맞은 공 보여 주기 (내 판정 · 1:1 에서 타자 폰이 보낸 판정 모두)
  function applyHit(hit, B) {
    G.hit = hit; ball.position.copy(B);
    const hv = hit.path && hit.path[1] ? V(...hit.path[1].p).sub(V(...hit.path[0].p)) : V(0, 0.4, -1); spinSet(hv, 0, 1, 0.97, 4);   // 맞은 공은 백스핀(위로 뜨게)
    // 맞은 자리(cx: + 배트 끝 쪽 · − 손잡이 쪽)와 질로 타격음 고르기
    const cx = hit.cx, ck = hit.kind === 'foul' && (hit.ev < 30 || Math.abs(hit.la) > 50) ? 'tip' : cx == null ? '' : hit.q > 0.72 && Math.abs(cx) < 0.5 ? 'sweet' : cx < -0.55 ? 'jam' : cx > 0.55 ? 'end' : 'solid';
    AU.crack(clamp((hit.ev - 20) / 28, 0, 1), ck); hit.ck = ck;
    // 크게 뜬 공: 관중 「오오오~」 (담장 거리의 70% 넘게 갈 공)
    if (hit.kind !== 'foul' && hit.la > 14 && hit.dist > 0.7 * P.fenceDist(F, clamp(hit.spray, -45, 45))) AU.ooh(clamp((hit.dist / P.fenceDist(F, clamp(hit.spray, -45, 45)) - 0.7) / 0.3, 0, 1));
    CAMS.shake = 0.02 + hit.q * 0.05;
    batter.look3 = null;
    // 홈런 각이면 잠깐 느리게
    G.slowT = hit.kind === 'hr' ? 0.55 : 0;
    setState('hit'); hitCamStart();
    pinfo(null); hinfo(hit, true);
    rpRecord(hit); if (G.rpd && (hrfx() === 'a' || hrfx() === 'ab')) startReplay('a');
  }
  function miss(kind) {
    // 공은 포수 미트로
    G.missKind = kind; setState('miss');
  }

  // ---------- 결과 ----------
  function addOut(txt, sub, near) { G.outs++; G.streak = 0; hud(); banner(txt, sub, 'out'); AU.groan(!!near); }
  function resolveHit() {
    if (G.du) return duResolve('hit');
    const h = G.hit, p = G.pitch, b = G.byBat[curB] || (G.byBat[curB] = { hr: 0, ab: 0, long: 0 }); b.ab++;
    const dist = Math.round(h.dist);
    if (h.kind === 'hr') {
      const n = p.golden ? 2 : 1; G.hr += n; b.hr += n; G.streak++; G.dist += dist; G.longest = Math.max(G.longest, dist); b.long = Math.max(b.long, dist);
      if (p.golden && G.outs > 0) G.outs--;
      banner('HOMERUN!', `${dist}m · ${Math.round(h.ev * 3.6)}km/h · ${Math.round(h.la)}°`, 'hr');
      field.board.draw({ title: `No.${curB} HOMERUN`, big: dist + 'm', sub: `타구 ${Math.round(h.ev * 3.6)}km/h · 각도 ${Math.round(h.la)}°`, foot: `오늘 ${G.hr}호` });
      AU.cheer(true); MU.hr(); fireworks(V(h.end.p[0], 0, h.end.p[2]));
      if (h.splash) { G.sea = (G.sea || 0) + 1; field.board.draw({ title: 'SPLASH HIT!', big: dist + 'm', sub: '바다 홈런 🌊', foot: `오늘 바다 홈런 ${G.sea}개 · ${G.hr}호` }); }
      hud();
      if (G.streak >= (CFG.ko3 || 3) && !G.vs) { G.pendingKO = true; }
    } else if (h.kind === 'foul') addOut('파울', '홈런이 아니면 아웃!');
    else if (h.kind === 'wall') addOut('펜스 직격!', `아깝다! ${dist}m`, true);
    else if (h.roof) addOut('돔 맞음!', '지붕을 맞고 떨어졌어요 · 아웃', true);
    else {
      const la = h.la, t = la < 10 ? '땅볼' : la < 24 ? '라인드라이브' : la > 55 ? '높이 뜬 공' : '플라이';
      addOut(t + ' 아웃', `${dist}m · ${Math.round(h.ev * 3.6)}km/h`, la >= 14 && dist > 0.75 * P.fenceDist(F, clamp(h.spray || 0, -45, 45)));
      if (la >= 10) AU.cheer(false);
    }
    G.log.push({ k: h.kind, d: dist, ev: Math.round(h.ev * 3.6), la: Math.round(h.la), sp: Math.round(h.spray), b: curB, p: curP });
  }
  function resolveMiss() {
    if (G.du) return duResolve('miss');
    const p = G.pitch;
    if (G.missKind === 'swing') { addOut('헛스윙', p.pt.ko + ' ' + Math.round(p.spd * 3.6) + 'km/h'); }
    else if (p.inZone) addOut('스트라이크', '그냥 보내면 아웃!');
    else { G.balls++; banner('볼', '잘 골랐어요! 아웃 아님', 'ball'); AU.blip(660); }
    G.log.push({ k: G.missKind === 'swing' ? 'k' : (p.inZone ? 'cs' : 'b'), p: curP, b: curB });
  }
  function afterPlay() {
    if (G.du) { if (duAfter()) return; }
    else if (G.vs) { vsSend(); if (G.n >= G.vs.n) return vsEnd(); }
    else if (G.outs >= CFG.outs) return endGame();
    if (G.pendingKO) { G.pendingKO = false; G.streak = 0; const others = PIT.filter(x => x.no !== curP); const next = others[(G.rnd() * others.length) | 0]; toast(`🔥 ${CFG.ko3 || 3}연속 홈런! 투수 강판 → No.${next.no}`); changePitcher(next.no); return; }
    endFlip(); batter.resetPose(); batter.stopClip(); batter.place(); batter.state = 'stance'; batter.bat.visible = true; batter.pose('stance', 0);
    setBatCam(false); CAMS.lookK = 0; setState('ready');
  }
  function endGame() {
    setState('end'); hide('hud'); pinfo(null); hinfo(null);
    const best = LS.get('best', { hr: 0, long: 0 }); const isNew = G.hr > best.hr || (G.hr === best.hr && G.longest > best.long && G.hr > 0);
    if (isNew && !AUTO) LS.set('best', { hr: G.hr, long: G.longest });
    $('rHr').textContent = G.hr; $('rNew').hidden = !isNew;
    $('rStats').innerHTML = [['최장 비거리', G.longest ? G.longest + 'm' : '-'], ['합계 비거리', G.dist + 'm'], ['던진 공', G.n + '개'], ['골라낸 볼', G.balls + '개']].map(x => `<div><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
    $('rBats').innerHTML = Object.keys(G.byBat).map(no => { const b = G.byBat[no]; return `<li><b>No.${no}</b><span>홈런 ${b.hr}개 · 최장 ${b.long || '-'}${b.long ? 'm' : ''}</span></li>`; }).join('') || '<li><span>타격 기록 없음</span></li>';
    drawSpray();
    $('rBest').textContent = `내 최고: 홈런 ${Math.max(best.hr, G.hr)}개`;
    MU.end(); if (isNew) AU.cheer(true);
    field.board.draw({ title: 'GAME SET', big: G.hr + ' HR', sub: `최장 ${G.longest}m`, foot: `${CFG.team.short} 홈런더비 3D` });
    setTimeout(() => show('result'), 600);
    rankSubmit();
  }
  // ---------- 팀 순위 (../rank.js · 서버 GR_GAMES 'hr3d') — 12-10 [D35-01] ----------
  //   점수 = 홈런 1개 100점 + 홈런 비거리(m) 합 (1:1 대결 점수 방식과 같음). 혼자 하기만, 대결 · 자동 · 시험 주소는 안 올림
  //   ?v= · ?park= · ?hrfx= 는 시점 · 구장 · 리플레이 고르기라 점수와 상관없음 → 주소에서 지우고 올림 (rank.js 가 ?v= 를 시험 주소로 봄)
  const RANK_KEYS = ['v', 'park', 'hrfx'];
  function rankSetup() {
    if (!window.DYRank) { ['tRank', 'rRank'].forEach(id => { const b = $(id); if (b) b.hidden = true; }); return; }
    DYRank.setup({ game: 'hr3d', modes: { a: '홈런 더비' }, unit: '점' });
    $('tRank').onclick = $('rRank').onclick = () => DYRank.open({ mode: 'a' });
  }
  function rankSubmit() {
    if (!window.DYRank || AUTO || G.vs || G.du) return;
    const score = G.hr * 100 + G.dist; if (!(score > 0)) return;
    const extra = [...QS.keys()].filter(k => !RANK_KEYS.includes(k));
    if (!extra.length && location.search) { try { history.replaceState(null, '', location.pathname + '#' + VER); } catch (e) {} }
    setTimeout(() => DYRank.submit(extra.length ? { score, mode: 'a', team: false, why: '시험용 주소라 팀 순위에 안 올라가요' } : { score, mode: 'a' }), 1400);
  }
  function drawSpray() {
    const c = $('rSpray'), g = c.getContext('2d'), w = c.width, h = c.height; g.clearRect(0, 0, w, h);
    const s = h / 135, ox = w / 2, oy = h - 6, X = (x) => ox + x * s, Y = (z) => oy + z * s;
    g.fillStyle = '#1c4d2a'; g.beginPath(); g.moveTo(X(0), Y(0)); for (let a = -45; a <= 45; a += 3) { const d = P.fenceDist(F, a), r = a * Math.PI / 180; g.lineTo(X(d * Math.sin(r)), Y(-d * Math.cos(r))); } g.closePath(); g.fill();
    g.fillStyle = '#8a5a3c'; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(19.4), Y(-19.4)); g.lineTo(X(0), Y(-38.8)); g.lineTo(X(-19.4), Y(-19.4)); g.closePath(); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1;
    for (const l of G.log) { if (l.k === 'b' || l.k === 'k' || l.k === 'cs') continue; const r = l.sp * Math.PI / 180; g.fillStyle = l.k === 'hr' ? '#ffd23f' : l.k === 'foul' ? '#888' : '#ff5c7a'; g.beginPath(); g.arc(X(l.d * Math.sin(r)), Y(-l.d * Math.cos(r)), l.k === 'hr' ? 4 : 3, 0, 7); g.fill(); }
  }

  // ---------- 타구 카메라 ----------
  function hitCamStart() {
    const h = G.hit; G.hc = { phase: 0 };
    CAMS.lookK = 14;
    camTo(CAMS.pos.clone().add(V(0, 0.4, 1.2)), ball.position.clone().add(V(0, 1.5, -8)), CAMS.fov * 1.15);
  }
  function updateHitCam(dt, ht) {
    if (CAMS.cur === 'free') return;   // 점검용 자유 카메라
    const h = G.hit, bp = ball.position;
    const land = V(h.land.x, 0, h.land.z), dir = land.clone().setY(0).normalize(), side = V(-dir.z, 0, dir.x);
    const air = h.kind === 'hr' || h.apex > 9;
    if (air) {
      if (G.hc.phase === 0 && ht > 0.3) {
        // 홈 뒤 높은 곳 + 옆으로 조금: 공이 그리는 포물선(추적선)이 한눈에 보이게
        G.hc.phase = 1; const sg = h.spray > 0 ? -1 : 1;
        const far = land.length(), mid = dir.clone().multiplyScalar(far * 0.55).setY(Math.max(6, h.apex * 0.55));
        const cpos = dir.clone().multiplyScalar(-far * 0.18).addScaledVector(side, sg * far * 0.22).setY(10 + h.apex * 0.45);
        const d = cpos.distanceTo(mid), fov = clamp(2 * Math.atan((far * 0.62) / d) * 180 / Math.PI * (W / H < 1 ? 1.35 : 0.8), 34, 70);
        camTo(cpos, mid, fov); CAMS.lookK = 3;
      }
      if (G.hc.phase === 1) {
        CAMS.tLook = CAMS.tLook.clone().lerp(bp, dt * 0.8);
        const tl = h.kind === 'hr' ? h.tHr : h.hang;
        if (h.kind === 'hr' && ht > tl - 1.5 && ht > 1.0) { // 담장 너머 관중석 위에서 홈 쪽을 봄: 공이 잔디를 배경으로 날아 들어옴
          G.hc.phase = 2; const fd = P.fenceDist(F, P.sprayOf(land.x, land.z)), sg = h.spray > 0 ? 1 : -1;
          if (h.splash) { // 바다 홈런: 바다 위(떨어질 곳 너머)에서 구장 쪽을 봄 → 공이 날아와 눈앞 바다에 첨벙
            const lr = land.length(), cpos = dir.clone().multiplyScalar(lr + 22).addScaledVector(side, sg * 12).setY(6.5);
            camTo(cpos, dir.clone().multiplyScalar(lr - 6).setY(7), W / H < 1 ? 62 : 44, true); CAMS.lookK = 4;   // 물보라가 화면 가운데 글자 아래에 보이게 조금 위를 봄
          } else {
          const cpos = dir.clone().multiplyScalar(fd + 12).addScaledVector(side, sg * 15).setY(F.wall + 12 * F.standSlope + 7);
          const look = dir.clone().multiplyScalar(fd - 14).setY(5);
          camTo(cpos, look, W / H < 1 ? 58 : 40, true); CAMS.lookK = 5; }
        }
      }
      if (G.hc.phase === 2) {
        const goal = h.splash ? land.clone().setY(5) : dir.clone().multiplyScalar(P.fenceDist(F, P.sprayOf(land.x, land.z)) - 14).setY(5);
        CAMS.tLook = goal.lerp(bp, 0.5);
      }
    } else {
      // 땅볼 · 라이너 · 파울: 홈 뒤 위에서 내려다봄
      camTo(V(0, 9 + Math.min(10, bp.length() * 0.15), 13), bp.clone().multiplyScalar(0.85), 44); CAMS.lookK = 6;
    }
  }

  // ---------- 자동 타격 (확인용) ----------
  function planAuto() {
    const p = G.pitch;
    const willSwing = p.inZone ? G.rnd() < 0.92 : G.rnd() < 0.25;
    if (!willSwing) { G.autoT = null; return; }
    const tErr = (G.rnd() + G.rnd() + G.rnd() - 1.5) * 0.028, pErr = [(G.rnd() - .5) * 0.12, (G.rnd() - .5) * 0.09];
    G.autoT = p.t0 + p.tIdeal - LAG + tErr;
    const B = V(...P.at(p.path, p.tIdeal)); B.x += pErr[0]; B.y += pErr[1];
    G.autoAim = B;
  }

  // ---------- 화면 글자 ----------
  function hud() {
    $('hHr').textContent = G.hr;
    $('hOuts').innerHTML = Array.from({ length: CFG.outs }, (_, i) => `<i class="${i < G.outs ? 'on' : ''}"></i>`).join('');
    const pi = pInfo(curP), bi = bInfo(curB);
    $('hPit').textContent = 'No.' + pi.no; $('hPitT').textContent = (pi.hand === 'L' ? '좌' : '우') + ' · ' + pi.ko;
    $('hBat').textContent = 'No.' + bi.no; $('hBatT').textContent = CFG.grade + '학년 · ' + (bi.bats === 'L' ? '좌타' : '우타');
    $('hStreak').textContent = G.streak >= 2 ? `🔥 ${G.streak}연속` : '';
    requestAnimationFrame(fitBug);
  }
  // 왼쪽 위 점수판이 버튼 줄과 부딪쳐 잘리면(폭 좁은 폰 · 홈런 두 자리 수 · 폰마다 다른 글꼴) 점수판을 통째로 줄여 다 보이게 (12-08 하코 제보)
  function fitBug() {
    const h = $('hud'), b = h && h.querySelector('.bug'), bt = h && h.querySelector('.btns'); if (!b || h.hidden) return;
    b.style.zoom = ''; const need = b.scrollWidth; if (!need) return;
    const gap = parseFloat(getComputedStyle(h).columnGap) || 6, have = bt.getBoundingClientRect().left - b.getBoundingClientRect().left - gap;
    if (need > have + 0.5) b.style.zoom = Math.max(0.6, (have - 2) / need).toFixed(3);
  }
  if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(fitBug)).observe($('hud'));
  let bannerT = 0;
  function banner(t, sub, cls) { const b = $('banner'); if (!t) { b.hidden = true; return; } b.className = 'banner ' + (cls || ''); b.innerHTML = `<b>${t}</b>${sub ? `<small>${sub}</small>` : ''}`; b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; bannerT = 1.9; }
  function card(html) { const c = $('card'); if (!html) { c.hidden = true; return; } c.innerHTML = html; c.hidden = false; }
  let toastT = 0; function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; toastT = 2.6; }
  function pinfo(p) {
    const e = $('pInfo'); if (!p || !p.released) { e.hidden = true; return; }
    const bk = p.brk && !p.pt.flut ? `휨 ${p.brk.v >= 0 ? '↑' : '↓'}${Math.abs(Math.round(p.brk.v))} ${p.brk.h >= 0 ? '→' : '←'}${Math.abs(Math.round(p.brk.h))}cm` : '';
    e.innerHTML = `<b>${Math.round(p.spd * 3.6)}<small>km/h</small></b><span>${p.pt.ko}</span>` + (STY.track ? `<em>${p.rpm.toLocaleString()} rpm${bk ? ' · ' + bk : ''}</em>` : bk ? `<em>${bk}</em>` : '');
    e.hidden = false;
    // 12-09 하코 제보: 대결 점수판(#vsBar)과 같은 오른쪽 위라 겹쳤음 → 점수판이 보이면 그 아래로
    { const vb = $('vsBar'); e.style.top = vb && !vb.hidden && innerWidth < 760 ? Math.round(vb.getBoundingClientRect().bottom + 8) + 'px' : ''; }
  }
  function hinfo(h, live) {
    const e = $('hInfo'); if (!h) { e.hidden = true; return; }
    e.innerHTML = `<div><small>타구 속도</small><b>${Math.round(h.ev * 3.6)}<i>km/h</i></b></div><div><small>발사각</small><b>${Math.round(h.la)}<i>°</i></b></div><div><small>${h.kind === 'hr' ? '비거리' : '예상 거리'}</small><b>${Math.round(h.dist)}<i>m</i></b></div>`;
    e.hidden = false;
  }
  function show(id) { const e = $(id); if (e.classList.contains('scr')) e.classList.add('on'); else e.hidden = false; }
  function hide(id) { const e = $(id); if (e.classList.contains('scr')) e.classList.remove('on'); else e.hidden = true; }

  // ---------- 덧그림 (스트라이크 존 · 조준 원 · 공 표시 · 투구 추적) ----------
  function drawOverlay() {
    og.clearRect(0, 0, W, H);
    const inPlay = ['ready', 'windup', 'flight', 'miss'].includes(G.st) || (G.st === 'hit' && G.t < 0.25);
    if (!inPlay || G.st === 'intro') return;
    // 존 (홈플레이트 앞면 높이)
    const z = 0, corners = [V(-ZONE.x + .037, ZONE.lo, z), V(ZONE.x - .037, ZONE.lo, z), V(ZONE.x - .037, ZONE.hi, z), V(-ZONE.x + .037, ZONE.hi, z)].map(worldToScreen);
    const zoneCol = VER === 'c' ? 'rgba(255,176,32,.85)' : VER === 'b' ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.55)';
    og.lineWidth = VER === 'b' ? 3 : 1.5; og.strokeStyle = zoneCol;
    og.beginPath(); corners.forEach((c, i) => i ? og.lineTo(c.x, c.y) : og.moveTo(c.x, c.y)); og.closePath(); og.stroke();
    if (VER !== 'a') { og.globalAlpha = .35; for (const f of [1 / 3, 2 / 3]) { const a = corners[0], b = corners[1], c2 = corners[2], d = corners[3]; og.beginPath(); og.moveTo(lerp(a.x, b.x, f), lerp(a.y, b.y, f)); og.lineTo(lerp(d.x, c2.x, f), lerp(d.y, c2.y, f)); og.moveTo(lerp(a.x, d.x, f), lerp(a.y, d.y, f)); og.lineTo(lerp(b.x, c2.x, f), lerp(b.y, c2.y, f)); og.stroke(); } og.globalAlpha = 1; }
    // 조준 원 (PCI) — 맞는 면 크기 그대로
    if (G.pci && (G.st === 'flight' || G.st === 'windup' || G.st === 'ready')) {
      if (G.pci.touch) { const s2 = worldToScreen(G.aimW); G.pci.x = s2.x; G.pci.y = s2.y;
        if (G.pci.down) { og.save(); og.setLineDash([4, 6]); og.lineWidth = 1.5; og.strokeStyle = 'rgba(255,255,255,.45)'; og.beginPath(); og.moveTo(G.pci.fx, G.pci.fy); og.lineTo(s2.x, s2.y); og.stroke(); og.setLineDash([]);
          og.fillStyle = 'rgba(255,255,255,.18)'; og.beginPath(); og.arc(G.pci.fx, G.pci.fy, 26, 0, 7); og.fill(); og.restore(); } }
      const A = screenToPlane(G.pci.x, G.pci.y, Z_IDEAL);
      const s0 = worldToScreen(A), sx = worldToScreen(A.clone().add(V(0.17, 0, 0))), sy = worldToScreen(A.clone().add(V(0, 0.078, 0)));
      const rx = Math.abs(sx.x - s0.x), ry = Math.abs(sy.y - s0.y);
      og.lineWidth = 2.5; og.strokeStyle = G.pci.down ? 'rgba(255,210,63,.95)' : 'rgba(255,255,255,.6)';
      og.beginPath(); og.ellipse(s0.x, s0.y, rx, ry, 0, 0, Math.PI * 2); og.stroke();
      og.fillStyle = G.pci.down ? 'rgba(255,210,63,.18)' : 'rgba(255,255,255,.08)'; og.fill();
      og.beginPath(); og.moveTo(s0.x - 6, s0.y); og.lineTo(s0.x + 6, s0.y); og.moveTo(s0.x, s0.y - 6); og.lineTo(s0.x, s0.y + 6); og.stroke();
    }
    // 예상 지점 + 타이밍 링: 공이 맞기 좋은 자리(맞는 면)에 점, 링이 줄어들어 점에 닿는 순간 = 누를 때
    if (OPT.predict && G.pitch && G.pitch.released && (G.st === 'flight' || G.st === 'miss') && G.pitch.tIdeal) drawPredict();
    // 공 둘레 표시 (작은 공이 잘 보이게)
    if (STY.halo && ball.visible && G.st === 'flight') {
      const s = worldToScreen(ball.position), d = cam.position.distanceTo(ball.position), r = clamp(220 / d, 5, 14);
      og.strokeStyle = G.pitch && G.pitch.golden ? 'rgba(255,210,63,.9)' : 'rgba(255,255,255,.75)'; og.lineWidth = 1.5; og.beginPath(); og.arc(s.x, s.y, r, 0, Math.PI * 2); og.stroke();
    }
    // C: 지나간 공이 존을 지난 자리 점
    if (STY.track && G.pitch && G.pitch.cross && (G.st === 'miss' || G.st === 'hit' || (G.st === 'flight' && G.gt - G.pitch.t0 > G.pitch.cross.t))) {
      const s = worldToScreen(V(G.pitch.cross.x, G.pitch.cross.y, 0));
      og.fillStyle = G.pitch.inZone ? '#ff4d4d' : '#4dd2ff'; og.beginPath(); og.arc(s.x, s.y, 7, 0, 7); og.fill(); og.strokeStyle = '#fff'; og.lineWidth = 2; og.stroke();
    }
  }

  function drawPredict() {
    const p = G.pitch, B = V(...P.at(p.path, p.tIdeal)), s = worldToScreen(B);
    const br = Math.max(3, Math.abs(worldToScreen(B.clone().add(V(0.0366, 0, 0))).x - s.x));   // 공 크기 (화면)
    const tap = p.tIdeal - LAG, ft = G.gt - p.t0, u = clamp(ft / tap, 0, 1.6);
    const done = G.st === 'miss' || (G.swing && G.swing.judged);
    const fade = done ? Math.max(0, 1 - G.t / 0.5) : 1; if (fade <= 0) return;
    const col = VER === 'c' ? '255,176,32' : '120,230,255';
    og.save(); og.globalAlpha = fade;
    // 점 (예상 지점): 공 크기 원 + 가는 십자
    og.lineWidth = 1; og.strokeStyle = `rgba(${col},.95)`; og.fillStyle = `rgba(${col},.22)`;
    og.beginPath(); og.arc(s.x, s.y, br, 0, 7); og.fill(); og.stroke();
    og.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { og.moveTo(s.x + dx * (br + 3), s.y + dy * (br + 3)); og.lineTo(s.x + dx * (br + 9), s.y + dy * (br + 9)); } og.stroke();
    // 타이밍 링: 크게 시작해 tap 순간 점 크기가 됨
    if (!G.swing && u < 1.25) {
      const R0 = Math.max(60, br * 9), r = u <= 1 ? br + (R0 - br) * (1 - u) : br;
      const near = Math.abs(1 - u) < 0.12;
      og.lineWidth = near ? 2.5 : 1.5; og.strokeStyle = near ? 'rgba(90,255,140,.95)' : `rgba(255,255,255,${0.35 + 0.5 * u})`;
      og.beginPath(); og.arc(s.x, s.y, r, 0, 7); og.stroke();
      if (near) { og.font = '700 13px system-ui, sans-serif'; og.textAlign = 'center'; og.fillStyle = 'rgba(90,255,140,.95)'; og.fillText('지금!', s.x, s.y - br - 14); }
    }
    og.restore();
  }

  // ---------- 홈런 리플레이 (12-09 [D37-04], 하코: 「맞는 순간을 슬로우로 · 다른 앵글이나 여러 앵글 동시에」) ----------
  //   시안 3가지 (?hrfx=a|b|c|off, 기본 b):
  //   A 임팩트 불릿타임 — 맞는 순간 시간이 거의 멈추고 카메라가 타자 둘레를 돈 뒤 바로 공 비행으로 이어짐
  //   B 방송식 리플레이 — 홈런이 끝나면 정면 · 포수 뒤 · 공 따라가기 3앵글을 차례로 슬로우 (화면 누르면 건너뜀)
  //   C 분할 화면 — 홈런이 끝나면 3앵글을 한 화면에 동시에 슬로우 + 타구 기록
  //   다시 그리기: 맞는 순간(tc) 기준 tt 초 — 공 = 투구 길 / 타구 길, 타자 = 스윙 장면, 투수 = 동작 시각. 판정 · 기록과는 상관없음
  const HRFX_Q = ['ab', 'a', 'b', 'c', 'off'].includes(QS.get('hrfx')) ? QS.get('hrfx') : null;   // ⚙ 환경설정 「🎬 홈런 리플레이」(opt.hrfx), 주소 ?hrfx= 가 있으면 그게 먼저
  const hrfx = () => HRFX_Q || OPT.hrfx || 'ab';   // 12-09 하코: 「A와 B 둘 다」 → 기본 ab = 맞는 순간 A + 홈런 뒤 B
  const rpUI = (() => { const d = document.createElement('div'); d.id = 'rpUI'; d.hidden = true;
    d.innerHTML = '<i class="lb t"></i><i class="lb b"></i><div class="rpTag"><b>REPLAY</b><span></span></div><div class="rpCap"></div><div class="rpStat"></div><div class="rpSkip">화면을 누르면 건너뛰기</div><i class="rpFlash"></i>';
    document.body.appendChild(d);
    const st = document.createElement('style'); st.textContent = `
      #rpUI{position:fixed;inset:0;pointer-events:none;z-index:30;font-family:"HR3Game","Arial Black",system-ui,sans-serif}
      #rpUI .lb{position:absolute;left:0;right:0;height:9vh;background:#000;transition:transform .35s}
      #rpUI .lb.t{top:0}#rpUI .lb.b{bottom:0}
      #rpUI.split .lb{display:none}
      #rpUI .rpTag{position:absolute;top:calc(9vh + 10px);left:12px;display:flex;align-items:center;gap:8px}
      #rpUI.split .rpTag{top:10px}
      #rpUI .rpTag b{background:#c8102e;color:#fff;font-size:13px;letter-spacing:2px;padding:4px 9px;border-radius:4px;animation:rpBlink 1s steps(2) infinite}
      #rpUI .rpTag span{color:#fff;font:800 13px system-ui,sans-serif;text-shadow:0 1px 3px #000}
      #rpUI .rpCap{position:absolute;bottom:calc(9vh + 12px);left:0;right:0;text-align:center;color:#ffd23f;font-size:15px;letter-spacing:1px;text-shadow:0 2px 6px #000}
      #rpUI .rpStat{position:absolute;bottom:calc(9vh + 36px);left:0;right:0;display:flex;justify-content:center;gap:8px}
      #rpUI.split .rpStat{bottom:12px}
      #rpUI .rpStat div{background:rgba(8,12,20,.78);border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:4px 10px;text-align:center;color:#fff}
      #rpUI .rpStat small{display:block;font:700 10px system-ui,sans-serif;color:#9fb0c8}
      #rpUI .rpStat b{font-size:17px}
      #rpUI .rpSkip{position:absolute;bottom:calc(9vh - 26px);right:12px;color:rgba(255,255,255,.7);font:700 11px system-ui,sans-serif}
      #rpUI.split .rpSkip{bottom:auto;top:12px}
      #rpUI .rpFlash{position:absolute;inset:0;background:#fff;opacity:0}
      @keyframes rpBlink{50%{opacity:.55}}`;
    document.head.appendChild(st); return d; })();
  const rpCams = [0, 1, 2].map(() => new T.PerspectiveCamera(40, 1, 0.1, 1200));
  // 맞는 순간 기록 (홈런만, 1:1 대결 · 자동 경기는 안 함)
  function rpRecord(hit) {
    G.rpd = null; G.rpA = false;
    if (hit.kind !== 'hr' || hrfx() === 'off' || G.du || G.vs || AUTO || !G.pitch || !G.pitch.path) return;
    G.rpd = { p: G.pitch, h: hit, tc: hit.t0, sw0: batter.sw0, cm: batter.contactM ? batter.contactM.clone() : null, pa: pitcher.action ? pitcher.action.time : null, B: V(...hit.path[0].p) };
  }
  // 그 순간 다시 그리기
  function rpPose(tt) {
    const d = G.rpd, p = d.p, h = d.h;
    const pos = tt < 0 ? P.at(p.path, d.tc - p.t0 + tt) : P.at(h.path, Math.min(tt, h.end.t));
    ball.position.set(pos[0], pos[1], pos[2]); ball.visible = true;
    ballShadow.visible = true; ballShadow.position.set(pos[0], 0.01, pos[2]); ballShadow.scale.setScalar(1 + pos[1] * 0.05);
    const s = d.tc + tt - d.sw0; batter.contactM = d.cm;
    batter.look3 = tt < 0 ? batter.toModel(ball.position) : null;
    if (s >= 0) { batter.state = 'swing'; batter.pose('swing', s); } else { batter.loadM = null; batter.pose('load', 9); }
    if (d.pa != null && pitcher.action) { pitcher.action.time = Math.max(0, d.pa + tt); pitcher.mixer.update(0); }
    ball.rotateOnWorldAxis(SPIN.w, 0.15);
  }
  // 카메라 도우미: 타자 기준 자리 (L = 왼손이면 -1, 「앞」 = 홈플레이트 쪽)
  function rpBase() { const L = batter.mirrored ? -1 : 1; return { L, b: V(-0.8 * L, 0, 0.02), B: G.rpd.B }; }
  function rpShots(mode) {
    const { L, b, B } = rpBase(), ease = t => t * t * (3 - 2 * t), h = G.rpd.h;
    const chest = b.clone().add(V(0.15 * L, 1.0, -0.15));
    // 화면 모양(세로 · 가로)과 상관없이 「가로로 hf 도, 세로로 vf 도」는 꼭 보이게
    const fit = (c, hf, vf) => { const a = c.aspect || W / H; c.fov = Math.min(80, Math.max(vf || 0, 2 * Math.atan(Math.tan(hf * Math.PI / 360) / a) * 180 / Math.PI)); };
    const front = (u, c) => { c.position.copy(b).add(V((2.7 - 0.5 * u) * L, 1.05 + 0.05 * u, -0.5 + 0.2 * u)); fit(c, 44, 30); c.lookAt(chest.clone().lerp(B, 0.35).add(V(0, -0.05, 0))); };
    const catcher = (u, c) => { c.position.set((1.75 - 0.2 * u) * L, 0.42, 1.9 - 0.25 * u); fit(c, 42, 30); c.lookAt(B.clone().lerp(chest, 0.35).add(V(0, 0.05, -0.5))); };
    const land = V(...h.path[h.path.length - 1].p), dir = land.clone().sub(B).setY(0).normalize(), side = V(-dir.z, 0, dir.x).multiplyScalar(L);
    const follow = (u, c) => { const tt = G.rp ? G.rp.tt || 0 : 0, a = tt < 0 ? B.clone() : ball.position.clone(), back = 4.2 + Math.min(3, tt * 2.2);
      c.position.copy(a).addScaledVector(dir, -back).addScaledVector(side, 1.3).add(V(0, 1.0 + Math.min(2.5, tt * 1.2), 0)); if (c.position.y < 0.6) c.position.y = 0.6;
      fit(c, 50, 36); c.lookAt(a.clone().addScaledVector(dir, 1.5 + Math.min(4, tt * 3)).add(V(0, tt < 0 ? 0 : 0.2, 0))); };
    const pit = (u, c) => { c.position.set(0.25 * L, 1.35, -9.5); fit(c, 11, 9); c.lookAt(chest.clone().lerp(B, 0.5)); };
    if (mode === 'a') {   // 불릿타임: 맞기 직전 → 직후를 2.4초에 (0.035배속), 카메라는 앞에서 뒤까지 200° 돔
      return [{ dur: 2.4, tt0: -0.05, tt1: 0.05, cap: '0.1초를 2.4초로', cam: (u, c) => { const a = (-0.35 + 1.15 * ease(u)) * Math.PI, r = 2.35 - 0.3 * Math.sin(u * Math.PI), m = chest.clone().lerp(B, 0.45);
        c.position.set(m.x + Math.cos(a) * r * L, 1.05 + 0.35 * Math.sin(u * Math.PI), m.z - Math.sin(a) * r); fit(c, 50, 34); c.lookAt(m); } }];
    }
    if (mode === 'c') return [{ dur: 4.2, tt0: -0.32, tt1: 0.42, split: [front, catcher, follow], caps: ['정면', '포수 옆', '공 따라가기'] }];
    if (hrfx() === 'ab') return [   // A 에서 정면 · 둘레는 이미 봤으니 다른 앵글만 (약 6초)
      { dur: 2.4, tt0: -0.3, tt1: 0.3, cap: '포수 옆 낮게', cam: catcher },
      { dur: 1.4, tt0: -0.14, tt1: 0.05, cap: '투수 쪽 망원', cam: pit },
      { dur: 2.4, tt0: 0, tt1: Math.min(2.4, h.end.t * 0.55), cap: '타구 따라가기', cam: follow, ease: 1, trace: 1 },
    ];
    return [
      { dur: 2.6, tt0: -0.38, tt1: 0.24, cap: '정면 슬로우', cam: front },
      { dur: 2.0, tt0: -0.22, tt1: 0.3, cap: '포수 옆 낮게', cam: catcher },
      { dur: 1.3, tt0: -0.12, tt1: 0.04, cap: '투수 쪽 망원', cam: pit },
      { dur: 2.4, tt0: 0, tt1: Math.min(2.4, h.end.t * 0.55), cap: '타구 따라가기', cam: follow, ease: 1, trace: 1 },
    ];
  }
  function startReplay(mode, after) {
    endFlip(); batter.stopClip(); batter.resetPose(); batter.place(); batter.bat.visible = true; batter.state = 'swing';
    trail.hide(); tracer.hide(); hinfo(null); banner(''); card('');
    const h = G.rpd.h;
    G.rp = { mode, shots: null, i: 0, T: 0, tt: 0, after, prevSt: G.st, prevT: G.t, prevCam: CAMS.cur, hud: $('hud').hidden }; G.rp.shots = rpShots(mode);
    CAMS.cur = 'rp'; $('hud').hidden = true; pinfo(null);   // 리플레이 카메라에선 포수가 진하게 보이고, 점수판은 잠깐 숨김
    rpUI.hidden = false; rpUI.className = mode === 'c' ? 'split' : '';
    rpUI.querySelector('.rpTag span').textContent = `No.${curB} 홈런 · ${Math.round(h.dist)}m`;
    rpUI.querySelector('.rpStat').innerHTML = [['타구 속도', Math.round(h.ev * 3.6) + '<small style="display:inline">km/h</small>'], ['발사각', Math.round(h.la) + '°'], ['비거리', Math.round(h.dist) + 'm']].map(x => `<div><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
    rpUI.querySelector('.rpStat').style.display = mode === 'b' ? 'none' : '';
    rpUI.querySelector('.rpTag b').textContent = mode === 'a' ? 'IMPACT' : 'REPLAY';
    rpUI.querySelector('.rpSkip').style.display = mode === 'a' ? 'none' : '';
    G.st = 'rp'; G.t = 0; if (mode === 'a') G.rpA = true;
    if (mode === 'a') { const f = rpUI.querySelector('.rpFlash'); f.style.transition = 'none'; f.style.opacity = '.85'; void f.offsetWidth; f.style.transition = 'opacity .45s'; f.style.opacity = '0'; }
  }
  function endReplay() {
    const r = G.rp; if (!r) return; G.rp = null; rpUI.hidden = true; CAMS.cur = r.prevCam; $('hud').hidden = r.hud; CAMS.shake = 0;
    if (r.mode === 'a') {   // 원래 흐름(공 비행)으로
      G.st = 'hit'; G.t = r.prevT; batter.state = 'swing'; hitCamStart(); hinfo(G.hit, true);
    } else { G.rpd = null; if (pitcher.action && pitcher.clip) { pitcher.action.time = pitcher.clip.duration; pitcher.mixer.update(0); } r.after(); }
  }
  function rpTick(dt) {
    const r = G.rp; if (!r) return;
    r.T += dt; let sh = r.shots[r.i];
    if (r.T >= sh.dur) { r.i++; r.T = 0; if (r.i >= r.shots.length) return endReplay(); sh = r.shots[r.i]; }
    const u = clamp(r.T / sh.dur, 0, 1), uu = sh.ease ? u * u * (3 - 2 * u) : u;
    const tt = sh.tt0 + (sh.tt1 - sh.tt0) * uu; r.tt = tt;
    rpPose(tt);
    if (tt > 0 && (sh.trace || sh.split)) { const h = G.rpd.h, pts = []; for (let i = 0; i < h.path.length && h.path[i].t <= tt; i++) pts.push(V(...h.path[i].p)); pts.push(ball.position.clone()); if (pts.length > 1) tracer.set(pts.slice(-120), 3.2); } else tracer.hide();
    // 맞는 순간 지날 때 화면 흔들림 · 하얀 번쩍 (B · C)
    if (r.mode !== 'a' && sh.tt0 < 0 && tt >= 0 && !sh.hitFx) { sh.hitFx = 1; CAMS.shake = 0.035; const f = rpUI.querySelector('.rpFlash'); f.style.transition = 'none'; f.style.opacity = '.55'; void f.offsetWidth; f.style.transition = 'opacity .35s'; f.style.opacity = '0'; }
    rpUI.querySelector('.rpCap').textContent = sh.cap || '';
    if (sh.cam) { cam.aspect = W / H; sh.cam(u, cam); cam.updateProjectionMatrix(); CAMS.pos.copy(cam.position); const d = V(0, 0, -1).applyQuaternion(cam.quaternion); CAMS.look.copy(cam.position).add(d.multiplyScalar(5)); CAMS.tPos = CAMS.pos.clone(); CAMS.tLook = CAMS.look.clone(); CAMS.fov = CAMS.tFov = cam.fov; }
    else { const R = rpRects(); sh.split.forEach((f, k) => { rpCams[k].aspect = R[k].w / R[k].h; f(u, rpCams[k]); rpCams[k].updateProjectionMatrix(); }); }
    if (CAMS.shake > 0) { cam.position.x += (Math.random() - .5) * CAMS.shake; cam.position.y += (Math.random() - .5) * CAMS.shake; CAMS.shake *= Math.exp(-dt * 10); if (CAMS.shake < 0.001) CAMS.shake = 0; }
  }
  // 분할 화면: 세로 화면 = 위아래 3칸, 가로 화면 = 왼쪽 큰 칸 + 오른쪽 작은 칸 2개
  function rpRects() {
    if (W >= H) { const w1 = Math.round(W * 0.64); return [{ x: 0, y: 0, w: w1, h: H }, { x: w1 + 2, y: 0, w: W - w1 - 2, h: Math.round(H / 2) - 1 }, { x: w1 + 2, y: Math.round(H / 2) + 1, w: W - w1 - 2, h: H - Math.round(H / 2) - 1 }]; }
    const h1 = Math.round(H * 0.4), h2 = Math.round((H - h1 - 4) / 2); return [{ x: 0, y: 0, w: W, h: h1 }, { x: 0, y: h1 + 2, w: W, h: h2 }, { x: 0, y: h1 + h2 + 4, w: W, h: H - h1 - h2 - 4 }];
  }
  function rpRender() {
    const r = G.rp, sh = r.shots[r.i];
    renderer.setClearColor(0x000000, 1); renderer.clear();
    renderer.setScissorTest(true);
    rpRects().forEach((q, k) => { const c = rpCams[k]; const gy = H - q.y - q.h;
      if (ball.visible) { const d = c.position.distanceTo(ball.position), px = 0.0732 / (2 * Math.tan(c.fov * Math.PI / 360) * d) * q.h; ball.scale.setScalar(clamp(5.5 / Math.max(px, 0.01), 1, 40)); } renderer.setScissor(q.x, gy, q.w, q.h); renderer.setViewport(q.x, gy, q.w, q.h); renderer.render(scene, c); });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
    og.clearRect(0, 0, W, H); og.save(); og.font = '800 12px system-ui, sans-serif'; og.textBaseline = 'middle';
    rpRects().forEach((q, k) => { const t = sh.caps[k]; og.fillStyle = 'rgba(0,0,0,.55)'; const tw = og.measureText(t).width + 14; og.fillRect(q.x + q.w - tw - 8, q.y + 8, tw, 20); og.fillStyle = '#ffd23f'; og.fillText(t, q.x + q.w - tw - 1, q.y + 18); });
    og.restore();
  }
  addEventListener('pointerdown', e => { if (G.st === 'rp' && G.rp && G.rp.mode !== 'a' && G.rp.T > 0.3) { e.stopPropagation(); endReplay(); } }, true);

  // ---------- 매 프레임 ----------
  let last = performance.now(), ready = false;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!ready) return;
    if (G.freeze) dt = 0;
    tick(dt);
    render();
  }
  function tick(dt) {
    if (!ready) return;
    // 시간 배율: 공이 날아가는 동안 PACE, 홈런 순간 잠깐 느리게
    let ts = 1;
    if (G.st === 'flight') ts = PACE;
    if (G.st === 'hit' && G.slowT > 0) { ts = 0.28; G.slowT -= dt; }
    if (G.st === 'rp') ts = 0;   // 리플레이 중엔 경기 시간이 멈춤 (다시 그리는 시각은 rpTick 이 따로)
    const gdt = dt * ts;
    G.gt += gdt; G.t += gdt;
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner(''); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').hidden = true; }
    batter.idleT += dt;
    switch (G.st) {
      case 'intro': stepIntro(dt); pitcher.idle(G.gt); batter.pose('stance', 0); break;
      case 'ready':
        pitcher.idle(G.gt); batter.pose('stance', 0); ball.visible = false; ballShadow.visible = false;
        if (G.t < dt * 1.5 && VER !== 'c' && G.n > 0 && G.n % 4 === 0 && !AUTO && !G.du && !G.vs) { // 타자 등번호 보여 주는 짧은 컷
          const L = batter.mirrored ? -1 : 1, h = V(-0.8 * L, 1.0, 0); G.backShot = true;
          camTo(h.clone().add(V(-2.2 * L, 0.35, -0.9)), h.clone().add(V(0.2 * L, 0.1, 0.3)), 34, true); camTo(h.clone().add(V(-1.9 * L, 0.3, -0.6)), h.clone().add(V(0.2 * L, 0.1, 0.3)), 32);
          card(`<small>타석</small><b>No.${curB}</b><span>오늘 홈런 ${(G.byBat[curB] || { hr: 0 }).hr}개</span>`);
        }
        if (G.backShot && G.t > 1.2) { G.backShot = false; card(''); setBatCam(true); }
        if (G.du) duReadyTick(dt);
        else if (G.t > (G.n === 0 ? 0.9 : G.backShot ? 99 : (G.n % 4 === 0 && VER !== 'c' && !AUTO && !G.vs ? 1.7 : 1.1))) startPitch();
        break;
      case 'windup': {
        pitcher.update(gdt);
        const at = pitcher.action ? pitcher.action.time : 0;
        // 공은 손에
        const hw = pitcher.handWorld(); ball.position.copy(hw); ball.visible = true;
        if (at > pitcher.kickT && batter.state !== 'swing') { if (batter.state !== 'load') { batter.state = 'load'; batter.loadT = 0; } batter.loadT += gdt; batter.pose('load', batter.loadT); }
        else if (batter.state === 'swing') batter.pose('swing', G.gt - batter.sw0);
        else batter.pose('stance', 0);
        batter.look3 = batter.toModel(hw);
        if (at >= pitcher.relT) { release(); setState('flight'); }
        break; }
      case 'flight': {
        pitcher.update(gdt);
        const p = G.pitch, ft = G.gt - p.t0;
        const pos = P.at(p.path, crew.catcher ? Math.min(ft, p.tMitt) : ft); ball.position.set(pos[0], pos[1], pos[2]);
        if (!p.whiz) { const rem = (p.cross.t - ft) / PACE; if (rem <= 0.42) { p.whiz = true; AU.whiz(p.spd, Math.max(0, rem)); } }   // 실제 남은 시간(초)
        if (ft < p.tMitt) spinBall(gdt, p.rpm);
        G.trailPts.push(ball.position.clone()); if (G.trailPts.length > 60) G.trailPts.shift();
        if (STY.trail) trail.set(G.trailPts.slice(-16), 1.6); if (STY.track) track.set(G.trailPts, 1.3);
        if (batter.state === 'swing') batter.pose('swing', G.gt - batter.sw0); else { batter.loadT = (batter.loadT || 0) + gdt; batter.pose('load', batter.loadT); }
        batter.look3 = batter.toModel(ball.position);
        if (AUTO && G.autoT != null && !G.swing && G.gt >= G.autoT) { const s = worldToScreen(G.autoAim); swing(s.x, s.y); }
        if (G.perfect && !G.swing && G.gt >= p.t0 + p.tIdeal - LAG - 0.004) { G.perfect = false; const s = worldToScreen(V(...P.at(p.path, p.tIdeal))); swing(s.x, s.y); }   // 점검용: 이 공은 딱 맞게 침 (HR3.perfect())
        if (G.swing && !G.swing.judged && G.gt >= G.swing.t0 + LAG) judge();
        else if (G.st === 'flight' && ft > p.cross.t + 0.06) { AU.mitt(p.spd); if (!G.swing) miss('take'); else if (!G.swing.judged) miss('swing'); }
        break; }
      case 'miss': {
        pitcher.update(gdt);
        const p = G.pitch, ft = G.gt - p.t0; const pos = P.at(p.path, Math.min(ft, crew.catcher ? p.tMitt : p.cross.t + 0.06)); ball.position.set(pos[0], pos[1], pos[2]);
        if (G.t > (crew.catcher && crew.catcher.g.visible ? 0.6 : 0.15)) ball.visible = false;
        if (batter.state === 'swing') batter.pose('swing', G.gt - batter.sw0); else { batter.state = 'take'; batter.takeT = (batter.takeT || 0) + gdt; batter.pose('take', batter.takeT); }
        if (!G.missDone) { G.missDone = true; resolveMiss(); }
        if (G.t > 1.5) { G.missDone = false; batter.takeT = 0; afterPlay(); }
        break; }
      case 'hit': {
        pitcher.update(gdt);
        const h = G.hit, ht = G.gt - h.t0;
        const pos = P.at(h.path, ht); ball.position.set(pos[0], pos[1], pos[2]);
        if (h.roof && !h.roofFx && ht >= h.roof.t) { h.roofFx = true; field.puff(h.roof.x, h.roof.y, h.roof.z); AU.bonk(); CAMS.shake = Math.max(CAMS.shake || 0, 0.03); toast('🏟️ 돔 맞음! 지붕 맞고 떨어져요'); }
        if (h.splash && !h.splashFx && ht >= h.end.t) { h.splashFx = true; field.splash(h.end.p[0], h.end.p[2]); AU.splash(); banner('첨벙! 바다 홈런', `${Math.round(h.dist)}m · 바다까지 날아갔어요`, 'hr'); }
        if (h.tWall && !h.wallFx && ht >= h.tWall) { h.wallFx = true; AU.wall(); }
        if (!h.landFx && h.kind !== 'hr' && !G.caught && ht >= h.hang && h.hang < h.end.t) { h.landFx = true; const lr = Math.hypot(h.land.x, h.land.z); AU.land(lr < 40 && h.la < 12, cam.position.distanceTo(ball.position) > 45); }
        if (G.caught && G.caught.glove) { G.caught.glove.getWorldPosition(ball.position); ball.position.y += 0.05; }   // 수비수가 잡은 공
        if (!G.caught) spinBall(gdt, h.back || 2200);
        G.trailPts.push(ball.position.clone()); if (G.trailPts.length > 60) G.trailPts.shift();
        if (OPT.trail) trail.set(G.trailPts.slice(-(STY.trail ? 22 : 12)), STY.trail ? 1.8 : 1.4); else trail.hide();
        if (h.kind !== 'foul' && (h.apex > 6 || h.kind === 'hr')) { const pts = []; for (let i = 0; i < h.path.length && h.path[i].t <= ht; i += 2) pts.push(V(...h.path[i].p)); pts.push(ball.position.clone()); tracer.set(pts.slice(-120), 3.2); }
        const sw = G.gt - batter.sw0;
        if (batter.state === 'swing') { batter.pose('swing', sw); if (h.kind === 'hr' && sw > 0.75) { batter.state = 'flip'; flipBat(); batter.startTrot(); } }
        else if (batter.state === 'trot') { batter.update(gdt); const d = Math.min(14, (sw - 0.75) * 3.2); batter.root.position.set(-0.8 + d * 0.72, 0, 0.02 - d * 0.69); batter.root.rotation.y = Math.PI * 0.75; }
        updateFlip(gdt);
        ballShadow.visible = true; ballShadow.position.set(ball.position.x, 0.01, ball.position.z); ballShadow.scale.setScalar(1 + ball.position.y * 0.05);
        updateHitCam(gdt, ht);
        if (!G.hitDone && ht >= (h.kind === 'hr' ? h.tHr + 0.2 : Math.min(h.hang + 0.1, h.end.t))) { G.hitDone = true; resolveHit(); }
        if (ht > h.end.t + (h.kind === 'hr' ? 2.4 : 1.2) || (h.kind === 'foul' && ht > 2.6)) { G.hitDone = false; trail.hide(); tracer.hide(); ballShadow.visible = false; hinfo(null);
          const fx = hrfx(); if (G.rpd && (fx === 'b' || fx === 'ab' || fx === 'c')) startReplay(fx === 'c' ? 'c' : 'b', () => { ballShadow.visible = false; ball.visible = false; afterPlay(); }); else afterPlay(); }
        break; }
      case 'rp': rpTick(dt); break;
      default: pitcher && pitcher.idle(G.gt);
    }
    crewTick(gdt); crewField(gdt);
    field.update(dt, G.st === 'hit' && G.hit && G.hit.kind === 'hr' ? 1 : 0);
    updateFx(dt);
    if (G.st === 'rp') { /* 리플레이 카메라는 rpTick 이 정함 */ } else if (G.st === 'hit') updateCam(dt, G.hc && G.hc.phase === 2 ? 3 : 4); else updateCam(dt, G.st === 'intro' ? 1.2 : 5);
    // 공 크기: 멀어도 너무 작아지지 않게
    if (ball.visible) { const d = cam.position.distanceTo(ball.position), px = 0.0732 / (2 * Math.tan(cam.fov * Math.PI / 360) * d) * H; const want = VER === 'c' ? 5 : 6.5; ball.scale.setScalar(Math.max(1, want / Math.max(px, 0.01))); }
  }
  // ---------- 공 회전 (12-08 마무리): 진짜 회전 축으로 ----------
  //   휘는 쪽 b(진행 방향에 수직)를 만드는 축 = v̂ × b̂ (마그누스 힘 = ω × v). 휘게 하지 않는 몫(1 - eff)은 진행 방향 축 = 「자이로」(총알처럼)
  //   실밥: 공 모델 z 축으로 돌면 실밥 4줄(포심) · SEAM2 축이면 2줄(투심 · 싱커 · 체인지업 · 포크) — dev/make_ball_tex.py 와 같은 곡선
  //   화면 회전은 실제의 0.12배 (실제 2,300rpm 은 화면에서 멈춘 것처럼 보임 → 실밥이 도는 게 보이게)
  const SPIN = { w: V(1, 0, 0) }, SEAM4 = V(0, 0, 1), SEAM2 = V(Math.SQRT1_2, Math.SQRT1_2, 0);
  function spinSet(vel, bx, by, eff, seam) {
    const v = vel.clone().normalize(), b = V(bx, by, 0); b.addScaledVector(v, -b.dot(v)); if (b.lengthSq() < 1e-8) b.set(0, 1, 0); b.normalize();
    const e = clamp(eff == null ? 1 : eff, 0, 1);
    SPIN.w.crossVectors(v, b).multiplyScalar(e).addScaledVector(v, -Math.sqrt(1 - e * e)).normalize();
    ball.quaternion.setFromUnitVectors(seam === 2 ? SEAM2 : SEAM4, SPIN.w); ball.rotateOnWorldAxis(SPIN.w, Math.random() * 6.28);   // 실밥이 구종대로 보이게 공을 새로 쥠
  }
  function spinBall(dt, rpm) { ball.rotateOnWorldAxis(SPIN.w, rpm / 60 * Math.PI * 2 * dt * 0.12); }
  // 배트 던지기 (홈런 세리머니)
  let flip = null;
  function flipBat() { const b = batter.bat; const wp = b.getWorldPosition(V(0, 0, 0)), wq = b.getWorldQuaternion(new T.Quaternion()); scene.attach(b); b.position.copy(wp); b.quaternion.copy(wq); flip = { b, v: V(0.8, 3.2, -0.4), w: V(6, 2, 9), t: 0 }; }
  function updateFlip(dt) { if (!flip) return; const f = flip; f.t += dt; if (f.b.position.y > 0.04 || f.v.y > 0) { f.v.y -= 9.8 * dt; f.b.position.addScaledVector(f.v, dt); f.b.rotation.x += f.w.x * dt; f.b.rotation.z += f.w.z * dt; if (f.b.position.y < 0.04) { if (!f.snd) { f.snd = 1; AU.batdrop(); } f.b.position.y = 0.04; f.v.set(f.v.x * .3, Math.abs(f.v.y) * .25, f.v.z * .3); f.w.multiplyScalar(.3); if (f.v.y < .3) { f.v.set(0, 0, 0); } } } if (f.t > 6) endFlip(); }
  function endFlip() { if (!flip) return; batter.mirror.add(flip.b); flip = null; }
  function eyeRect() {
    if (!EYE.on || !batter || !batter.bones || !batter.bones.Head) return null;
    const show = ['ready', 'windup', 'flight', 'miss'].includes(G.st) || (G.st === 'hit' && G.t < 0.5 && !G.rpA);   // 불릿타임(A) 뒤엔 다시 안 띄움
    if (!show || G.backShot) return null;
    const land = W > H, k = { s: 0.72, m: 1, l: 1.3 }[OPT.eyeSize] || 1;
    const w = Math.round(Math.min(land ? Math.min(W * 0.28, 420) * k : W * 0.5 * k, W - 20)), h = Math.round(w * 0.75);
    const pos = OPT.eyePos === 'auto' ? (batter.mirrored ? 'bl' : 'br') : OPT.eyePos;
    const top = pos[0] === 't', hud = $('hud').getBoundingClientRect(), y0 = Math.max(hud.bottom + 8, 70);
    const x = pos[1] === 'r' ? W - w - 10 : 10; let y = top ? y0 : H - h - (land ? 12 : 24);
    // 12-08 마무리: 화면 글상자(투구 정보 · 타구 정보 · 소개 카드 · 대결 순위 · 공 고르기)와 겹치면 위(아래 자리) · 아래(위 자리)로 비켜 섬
    for (const id of ['hInfo', 'pInfo', 'card', 'vsBar', 'duPick']) {
      const e = $(id); if (!e || e.hidden) continue; const b = e.getBoundingClientRect(); if (!b.width) continue;
      if (b.right < x || b.left > x + w || b.bottom < y || b.top > y + h) continue;
      const lower = b.top + b.bottom > H;   // 화면 아래쪽 글상자인지
      if (top && !lower) y = Math.max(y, b.bottom + 8); else if (!top && lower) y = Math.min(y, b.top - h - 8);
    }
    if (y < y0 - 0.5 && !top) y = y0;   // 너무 올라가면 위쪽 끝에서 멈춤
    if (y + h > H - 4) return null;    // 둘 곳이 없으면 이번엔 숨김
    return { x, y, w, h };
  }
  function updateEye() {
    const now = performance.now(), dt = EYE.last ? Math.min(0.1, (now - EYE.last) / 1000) : 0; EYE.last = now;
    const e = batter.bones.Head.getWorldPosition(V(0, 0, 0)); e.y += 0.07;
    const tgt = ball.visible && (G.st === 'flight' || G.st === 'windup' || G.st === 'miss') ? ball.position : V(0, 1.5, -18.4);
    EYE.look.lerp(tgt, G.freeze || !dt ? 1 : 1 - Math.exp(-dt * 12));   // 눈이 공을 따라감 (마지막 순간은 못 따라가는 게 진짜)
    const d = EYE.look.clone().sub(e).normalize(); e.addScaledVector(d, 0.16);   // 헬멧 앞으로
    eyeCam.position.copy(e); eyeCam.lookAt(EYE.look);
  }
  function render() {
    if (G.st === 'rp' && G.rp && G.rp.shots[G.rp.i] && G.rp.shots[G.rp.i].split) return rpRender();
    renderer.setViewport(0, 0, W, H); renderer.render(scene, cam);
    const r = eyeRect();
    if (r) {
      updateEye();
      if (Math.abs(eyeCam.aspect - r.w / r.h) > 1e-3) { eyeCam.aspect = r.w / r.h; eyeCam.updateProjectionMatrix(); }
      const vis = batter.mirror.visible, au = renderer.shadowMap.autoUpdate, ac = renderer.autoClear;
      batter.mirror.visible = false; renderer.shadowMap.autoUpdate = false;
      const gy = H - r.y - r.h; renderer.setScissorTest(true); renderer.setScissor(r.x, gy, r.w, r.h); renderer.setViewport(r.x, gy, r.w, r.h);
      renderer.render(scene, eyeCam);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
      batter.mirror.visible = vis; renderer.shadowMap.autoUpdate = au; renderer.autoClear = ac;
    }
    drawOverlay(); if (r) drawEye(r);
  }
  function drawEye(r) {
    og.save();
    og.lineWidth = 2; og.strokeStyle = VER === 'c' ? 'rgba(255,176,32,.9)' : 'rgba(255,255,255,.75)'; og.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    og.fillStyle = 'rgba(0,0,0,.55)'; og.fillRect(r.x + 1, r.y + 1, 86, 20);
    og.font = '800 11px system-ui, sans-serif'; og.fillStyle = '#fff'; og.textBaseline = 'middle'; og.fillText('👁 타자 눈 시점', r.x + 7, r.y + 11);
    // 작은 화면 속 예상 지점 (큰 화면과 같은 점)
    const toR = (w) => { const q = w.clone().project(eyeCam); return q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 ? [r.x + (q.x + 1) / 2 * r.w, r.y + (1 - q.y) / 2 * r.h] : null; };
    if (OPT.predict && G.pitch && G.pitch.released && G.pitch.tIdeal && (G.st === 'flight' || G.st === 'windup') && !G.swing) { const m = toR(V(...P.at(G.pitch.path, G.pitch.tIdeal)));
      if (m) { og.strokeStyle = VER === 'c' ? 'rgba(255,176,32,.95)' : 'rgba(120,230,255,.95)'; og.lineWidth = 1.2; og.beginPath(); og.arc(m[0], m[1], 4, 0, 7); og.moveTo(m[0] - 9, m[1]); og.lineTo(m[0] - 5, m[1]); og.moveTo(m[0] + 5, m[1]); og.lineTo(m[0] + 9, m[1]); og.stroke(); } }
    // 작은 화면 속 공 둘레 (작아서 잘 안 보이니)
    if (ball.visible && (G.st === 'flight' || G.st === 'windup')) {
      const q = ball.position.clone().project(eyeCam);
      if (q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1) { const sx = r.x + (q.x + 1) / 2 * r.w, sy = r.y + (1 - q.y) / 2 * r.h;
        og.strokeStyle = 'rgba(255,255,255,.8)'; og.lineWidth = 1.2; og.beginPath(); og.arc(sx, sy, 7, 0, 7); og.stroke(); }
    }
    og.restore();
  }
  function setEye(on) { EYE.on = on; try { localStorage.setItem('hr3d.eye', on ? '1' : '0'); } catch (e) {} const b = $('hEye'); if (b) b.classList.toggle('off', !on); }

  // ---------- 교체 ----------
  function changePitcher(no) { curP = no; LS.set('pit', no); makePitcher(); hud(); boardBat(); introCut('pit'); }
  function changeBatter(no) { endFlip(); curB = no; LS.set('bat', no); makeBatter(); hud(); boardBat(); introCut('bat'); }
  function openSubs(tab) {
    if (!['ready', 'intro', 'title'].includes(G.st) && G.st !== 'boot') { toast('공이 끝난 뒤에 바꿀 수 있어요'); return; }
    G.paused = G.st; G.freeze = G.st !== 'title' && G.st !== 'boot';
    renderSubs(tab || 'bat'); show('subs');
  }
  function renderSubs(tab) {
    $('sTabB').classList.toggle('on', tab === 'bat'); $('sTabP').classList.toggle('on', tab === 'pit');
    const list = tab === 'bat' ? BAT.map(b => ({ no: b.no, sub: (b.bats === 'L' ? '좌타' : '우타'), on: b.no === curB })) : PIT.map(p => ({ no: p.no, sub: (p.hand === 'L' ? '좌투 · ' : '우투 · ') + p.ko, on: p.no === curP }));
    $('sList').innerHTML = list.map(x => `<button class="jsy ${x.on ? 'on' : ''}" data-no="${x.no}" data-tab="${tab}"><canvas width="96" height="96" data-n="${x.no}"></canvas><span>${x.sub}</span></button>`).join('');
    $('sList').querySelectorAll('canvas').forEach(cv => drawJersey(cv, +cv.dataset.n));
    $('sNote').textContent = tab === 'bat' ? `${CFG.grade}학년 선수 등번호 · 모두 같은 힘으로 쳐요 (공정 경기)` : '투수마다 손 · 구속 · 잘 던지는 공이 달라요';
  }
  function drawJersey(c, no) {
    const g = c.getContext('2d'), w = c.width, h = c.height; g.clearRect(0, 0, w, h);
    g.fillStyle = C.jersey; g.beginPath(); g.moveTo(w * .28, h * .12); g.lineTo(w * .72, h * .12); g.lineTo(w * .95, h * .3); g.lineTo(w * .84, h * .45); g.lineTo(w * .76, h * .4); g.lineTo(w * .76, h * .92); g.lineTo(w * .24, h * .92); g.lineTo(w * .24, h * .4); g.lineTo(w * .16, h * .45); g.lineTo(w * .05, h * .3); g.closePath(); g.fill();
    g.fillStyle = C.sleeve; g.beginPath(); g.moveTo(w * .72, h * .12); g.lineTo(w * .95, h * .3); g.lineTo(w * .84, h * .45); g.lineTo(w * .76, h * .4); g.closePath(); g.fill(); g.beginPath(); g.moveTo(w * .28, h * .12); g.lineTo(w * .05, h * .3); g.lineTo(w * .16, h * .45); g.lineTo(w * .24, h * .4); g.closePath(); g.fill();
    g.drawImage(HR3R.numberCanvas(no, C, 128, 128), w * .22, h * .26, w * .56, w * .56);
  }
  function pickSub(tab, no) {
    hide('subs'); G.freeze = false;
    if (G.paused === 'title' || G.paused === 'boot') { if (tab === 'bat') { curB = no; LS.set('bat', no); makeBatter(); } else { curP = no; LS.set('pit', no); makePitcher(); } titleInfo(); G.paused = null; return; }
    G.paused = null;
    if (tab === 'bat' && no !== curB) changeBatter(no); else if (tab === 'pit' && no !== curP) changePitcher(no);
  }

  // ---------- 입력 ----------
  // 휴대폰: 손가락이 공을 가리지 않게 「터치패드」 방식. 화면 아무 데나 누르고 끌면 조준 원(배트 맞는 자리)이 따로 움직이고,
  // 손을 떼면 스윙. 조준 원은 그 자리에 남아서 다음 공엔 톡 치기만 해도 됨. 마우스는 커서 = 조준, 누르면 바로 스윙
  const AIM_GAIN = 1.25;
  G.aimW = V(0, 0.72, Z_IDEAL);
  function aimClamp(w) { w.x = clamp(w.x, -0.62, 0.62); w.y = clamp(w.y, 0.18, 1.45); w.z = Z_IDEAL; return w; }
  function onDown(e) {
    if (e.target.closest('button, .scr.on, a')) return;
    AU.init();
    const touch = e.pointerType !== 'mouse';
    if (!touch) { G.pci = { x: e.clientX, y: e.clientY, down: true, touch }; swing(e.clientX, e.clientY); return; }
    const a0 = worldToScreen(G.aimW);
    G.pci = { x: a0.x, y: a0.y, down: true, touch, fx: e.clientX, fy: e.clientY, sx: e.clientX, sy: e.clientY, ax: a0.x, ay: a0.y, id: e.pointerId };
  }
  function onMove(e) {
    if (e.pointerType === 'mouse') { if (!G.pci || G.pci.touch) G.pci = { x: e.clientX, y: e.clientY }; G.pci.x = e.clientX; G.pci.y = e.clientY; return; }
    const c = G.pci; if (!c || !c.down || !c.touch || e.pointerId !== c.id) return;
    c.fx = e.clientX; c.fy = e.clientY;
    const w = aimClamp(screenToPlane(c.ax + (c.fx - c.sx) * AIM_GAIN, c.ay + (c.fy - c.sy) * AIM_GAIN, Z_IDEAL));
    G.aimW.copy(w); const s2 = worldToScreen(w); c.x = s2.x; c.y = s2.y;
  }
  function onUp(e) {
    const c = G.pci; if (!c || !c.down) return; if (c.touch && e.pointerId !== c.id) return;
    c.down = false;
    if (c.touch) { const s2 = worldToScreen(G.aimW); c.x = s2.x; c.y = s2.y; swing(s2.x, s2.y); }
    else { c.x = e.clientX; c.y = e.clientY; }
  }
  cv.addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
  addEventListener('keydown', e => { if (e.code === 'Space' && G.pci) { e.preventDefault(); swing(G.pci.x, G.pci.y); } });
  addEventListener('resize', resize);

  // ---------- 처음 화면 ----------
  function titleInfo() {
    const best = LS.get('best', { hr: 0, long: 0 });
    $('tBest').innerHTML = best.hr ? `내 최고 <b>${best.hr}</b>개 · 최장 <b>${best.long}</b>m` : '아웃 10개 전에 홈런을 몇 개?';
    const pi = pInfo(curP), bi = bInfo(curB);
    $('tBat').innerHTML = `<small>타자</small><b>No.${bi.no}</b>`; $('tPit').innerHTML = `<small>투수</small><b>No.${pi.no}</b>`;
    document.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === VER));
    document.querySelectorAll('[data-park]').forEach(b => b.classList.toggle('on', b.dataset.park === PARK));
  }
  function bindUI() {
    $('tStart').onclick = () => { AU.init(); newGame(); };
    $('tBat').onclick = () => openSubs('bat'); $('tPit').onclick = () => openSubs('pit');
    $('hSub').onclick = () => openSubs('bat');
    if ($('hEye')) { setEye(EYE.on); $('hEye').onclick = (e) => { e.stopPropagation(); setEye(!EYE.on); }; }
    $('sTabB').onclick = () => renderSubs('bat'); $('sTabP').onclick = () => renderSubs('pit');
    $('sClose').onclick = () => { hide('subs'); G.freeze = false; G.paused = null; };
    $('sList').onclick = e => { const b = e.target.closest('.jsy'); if (b) pickSub(b.dataset.tab, +b.dataset.no); };
    $('hQuit').onclick = () => { if (G.vs || G.du) return nvQuit(); if (G.st === 'end') return; G.outs = CFG.outs; endGame(); };
    $('rAgain').onclick = () => { hide('result'); newGame(); };
    $('rTitle').onclick = () => { hide('result'); setState('title'); show('title'); titleInfo(); setBatCam(false); };
    document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { OPT.ver = b.dataset.v; LS.set('opt', OPT); const u = new URL(location.href); u.searchParams.set('v', b.dataset.v); u.hash = b.dataset.v; location.href = u.toString(); });
    // 처음 화면 구장 고르기 (12-08): 바꾸면 구장을 새로 지음 (설정에도 저장)
    document.querySelectorAll('[data-park]').forEach(b => b.onclick = () => { if (b.dataset.park === PARK) return; OPT.park = b.dataset.park; LS.set('opt', OPT); const u = new URL(location.href); u.searchParams.set('park', OPT.park); location.href = u.toString(); });
    $('dpKinds').onclick = e => { const b = e.target.closest('button'); if (!b || !G.du) return; G.du.sel.k = b.dataset.k; duPanel(true); };
    $('dpPad').onclick = e => { const b = e.target.closest('button'); if (!b || !G.du) return; G.du.sel.cell = [+b.dataset.x, +b.dataset.y]; duPanel(true); };
    $('dpGo').onclick = () => duThrow(false);
    $('tMute').checked = !LS.get('mute', false); $('tMute').onchange = e => AU.mute(!e.target.checked);
    $('hOpt').onclick = (e) => { e.stopPropagation(); openOpts(); }; $('tOpt').onclick = () => openOpts(); $('oClose').onclick = () => closeOpts();
    $('opts').onclick = e => { if (e.target.id === 'opts') return closeOpts(); const b = e.target.closest('.oSeg button'); if (b) setOpt(b.parentNode.dataset.k, b.dataset.val); };
    rankSetup();
  }

  // ---------- 포수 · 수비수 · 더그아웃 친구들 (12-08 하코: 「없으니 허전」) ----------
  const CATCH = { h: 0.98, x: 0.06, z: 1.0, yaw: Math.PI, mz: 0.6 };   // 키(쪼그려 앉은 높이) · 자리 · 돌림 · 미트 깊이(z)
  const crew = { catcher: null, fielders: [], bench: [] };
  function makeCatcher(gltf) {
    const g = new T.Group(), m = gltf.scene, mats = [];
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); o.material.roughness = 0.8; o.material.metalness = 0; mats.push(o.material); } });
    const piv = new T.Group(); piv.add(m); piv.rotation.y = CATCH.yaw;
    const b = new T.Box3().setFromObject(piv), sz = b.getSize(V(0, 0, 0)), c = b.getCenter(V(0, 0, 0)), k = CATCH.h / sz.y;
    piv.scale.setScalar(k); piv.position.set(-c.x * k, -b.min.y * k, -c.z * k); g.add(piv);
    g.position.set(CATCH.x, 0, CATCH.z); scene.add(g);
    // 12-08 마무리: 포수 미트 받기 — 모델은 뼈대가 없는 통짜라, 팔(+ 미트)을 셰이더로 움직임
    //   어깨 S 를 축으로 팔을 통째로 돌림(+ 길이 조금) → 미트 가운데 M 이 M + D 로. 어깨 쪽 30% 는 서서히 → 어깨 관절처럼 굽음
    //   (처음엔 팔 끝만 밀어 옮겼더니 옆에서 보면 팔이 국수처럼 가늘고 길게 늘어남 → 돌리기로 바꿈). 위치는 세계 좌표 · 미터
    const U = { uS: { value: V(0, 0, 0) }, uM: { value: V(0, 0, 0) }, uQ: { value: new T.Vector4(0, 0, 0, 1) }, uSt: { value: 1 }, uBh: { value: V(0, 0, -1) }, uR: { value: new T.Vector2(0.075, 0.15) }, uInv: { value: new T.Matrix3() } };
    for (const mt of mats) {
      mt.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform vec3 uS; uniform vec3 uM; uniform vec4 uQ; uniform float uSt; uniform vec3 uBh; uniform vec2 uR; uniform mat3 uInv;
vec3 hrQrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz; vec3 sm = uM - uS; float u = clamp(dot(wp - uS, sm) / dot(sm, sm), 0.0, 1.0);
            float d = length(wp - (uS + sm * u)), r = mix(uR.x, uR.y, smoothstep(0.55, 0.9, u));
            float w = smoothstep(0.0, 0.3, u) * (1.0 - smoothstep(r, r * 1.4, d));
            vec3 rel = hrQrot(uQ, wp - uS); rel += (uSt - 1.0) * dot(rel, uBh) * uBh;
            transformed += uInv * ((uS + rel - wp) * w); }`);
      };
      mt.customProgramCacheKey = () => 'hr3-catcher2';
    }
    let mesh = null; m.traverse(o => { if (o.isMesh) mesh = o; }); g.updateMatrixWorld(true);
    if (mesh) U.uInv.value.setFromMatrix4(mesh.matrixWorld).invert();
    crew.catcher = { g, mats, ghost: -1, x: 0, U, d: V(0, 0, 0), de: V(0, 0, 0), pop: 0, caught: false, hold: 0 };
  }
  const MITT = { M: V(-0.08, 0.70, -0.42), S: V(-0.20, 0.63, -0.08) };   // 미트 가운데 · 팔 시작 (몸 g 기준, 모델을 재어 찾음)
  // 반투명: 치는 화면(포수 뒤 카메라)에서 공을 가리지 않게
  function crewTick(dt) {
    const c = crew.catcher; if (!c) return;
    const mode = OPT.catcher, show = mode !== 'off' || CAMS.cur !== 'bat';
    c.g.visible = show;
    const gh = mode === 'ghost' && CAMS.cur === 'bat' && !G.backShot ? 1 : 0;
    if (gh !== c.ghost) { c.ghost = gh; for (const m of c.mats) { m.transparent = !!gh; m.opacity = gh ? 0.34 : 1; m.needsUpdate = true; } }
    // 미트 받기 (12-08 마무리): 던지기 전엔 사인 낸 자리(투수가 노리는 곳)에 미트를 대고, 공이 오면 마지막 0.2초에 실제 자리로 뻗어 받음
    //   받는 순간 「퍽」 하고 미트가 뒤로 밀렸다가 잠깐 쥐고 있음 → 제자리. 몸은 조금만 옮기고 나머지는 팔로
    const p = G.pitch, live = p && (G.st === 'windup' || G.st === 'flight' || G.st === 'miss');
    let want = null, fast = false;
    if (live && c.pp !== p) { c.pp = p; c.caught = false; c.hold = 0; c.dc = null; }   // 새 공마다 받기 상태를 새로 (준비 시간 없이 바로 던져도 지난 공의 「잡음」이 남지 않게)
    if (live) {
      const L = pitcher && pitcher.mirrored ? -1 : 1; want = V(p.tx * L, p.ty - 0.05, CATCH.mz);
      if (p.released && p.mittP) { const ft = G.gt - p.t0, k = ease(clamp((ft - (p.tMitt - 0.24)) / 0.22, 0, 1)); want.lerp(p.mittP, k); fast = k > 0;
        if (G.st === 'miss' && ft >= p.tMitt && !c.caught) { c.caught = true; c.pop = 1; c.hold = 0; } }
    }
    if (!live) c.caught = false;
    if (c.caught) { c.hold += dt; if (c.hold > 0.7) want = null; }
    c.pop *= Math.exp(-dt * 9);
    const bx = want ? clamp(want.x * 0.45, -0.14, 0.14) : 0;
    c.x += (bx - c.x) * Math.min(1, dt * 5); c.g.position.x = CATCH.x + c.x;
    const M = c.g.position.clone().add(MITT.M), D = want ? want.clone().sub(M) : V(0, 0, 0);
    D.set(clamp(D.x, -0.32, 0.32), clamp(D.y, -0.52, 0.45), clamp(D.z, -0.08, 0.08)); D.z += 0.06 * c.pop; D.y -= 0.025 * c.pop;
    c.d.lerp(D, 1 - Math.exp(-dt * (fast ? 26 : want ? 9 : 4)));
    // 어깨 → 미트 방향을 돌리는 회전 + 팔 길이 (0.85~1.3배). 실제로 미트가 간 자리(de)로 공이 따라감
    const a = MITT.M.clone().sub(MITT.S), la = a.length(), bv = a.clone().add(c.d), lb = bv.length(), st = clamp(lb / la, 0.85, 1.3);
    const q = new T.Quaternion().setFromUnitVectors(a.divideScalar(la), bv.divideScalar(lb || 1));
    c.U.uQ.value.set(q.x, q.y, q.z, q.w); c.U.uSt.value = st; c.U.uBh.value.copy(bv);
    c.U.uS.value.copy(c.g.position).add(MITT.S); c.U.uM.value.copy(M);
    c.de.copy(bv).multiplyScalar(la * st).add(MITT.S).sub(MITT.M);
    if (c.caught && !c.dc) c.dc = c.de.clone(); if (!c.caught) c.dc = null;
    if (c.caught && p && p.mittP && G.st === 'miss') {   // 공도 미트와 같이 움직임 + 0.06초 안에 주머니 한가운데로 (팔이 다 못 닿는 아주 낮은 공도 미트 안에)
      const pocket = c.g.position.clone().add(MITT.M).add(c.de);
      ball.position.copy(p.mittP).add(c.de).sub(c.dc).lerp(pocket, ease(clamp(c.hold / 0.06, 0, 1)));
    }
  }
  function crewOpt() { if (crew.catcher) crew.catcher.ghost = -1; for (const f of crew.fielders.concat(crew.bench)) f.mirror.visible = !!+OPT.fielders; }
  // 수비 위치 (홈 = 원점, -z = 가운데 담장 쪽)
  const FPOS = [[15.5, -24], [7.5, -34.5], [-8.5, -33.5], [-15.5, -24], [-41, -71], [0, -84], [41, -71]];
  function makeFielders(pGLB, bGLB) {
    const nums = BAT.map(b => b.no).filter(n => n !== curB);
    FPOS.forEach(([x, z], i) => {
      const f = new HR3R.Fielder(pGLB, { look: STY.skin, C, no: nums[i % nums.length], hand: 'R', clips: bGLB.animations, at: V(x, 0, z), shadow: i < 4 });
      f.home = V(x, 0, z); f.face(0, 0); f.place(); f.ready(0, 0.6); scene.add(f.mirror); crew.fielders.push(f);
    });
    // 더그아웃 친구들 (서서 구경, 홈런이면 팔짝)
    (field.dugouts || []).forEach((d, di) => d.spots.slice(0, 2).forEach((p, i) => {
      const f = new HR3R.Fielder(pGLB, { look: STY.skin, C, no: nums[(7 + di * 2 + i) % nums.length], hand: 'R', clips: bGLB.animations, at: p, shadow: false });
      f.yaw = d.yaw; f.place(); f.stand(i); scene.add(f.mirror); crew.bench.push(f);
    }));
    crewOpt();
  }
  function crewField(dt) {
    for (const [i, f] of crew.bench.entries()) {   // 더그아웃 친구들: 홈런이면 만세하며 팔짝
      const hr = G.st === 'hit' && G.hit && G.hit.kind === 'hr' && G.hitDone; f.ck = lerp(f.ck || 0, hr ? 1 : 0, Math.min(1, dt * 6));
      f.stand(G.gt + i, f.ck); f.root.position.y = hr ? Math.abs(Math.sin((G.gt + i * 0.4) * 7)) * 0.18 : f.pos.y;
    }
    const F2 = crew.fielders; if (!F2.length || !+OPT.fielders) return;
    const t = G.gt, h = G.st === 'hit' ? G.hit : null;
    if (!h) { G.caught = false; crew.chase = null; }
    if (h && !crew.chase) {   // 누가 쫓을지: 떨어질 곳에서 가장 가까운 수비수
      const fd = P.fenceDist(F, clamp(P.sprayOf(h.land.x, h.land.z), -45, 45));
      let tx = h.land.x, tz = h.land.z, d = Math.hypot(tx, tz);
      if (h.kind === 'hr' || d > fd - 1.5) { const k = (fd - 1.6) / Math.max(d, 1); tx *= k; tz *= k; }
      if (h.kind === 'foul') { const k = Math.min(1, 30 / Math.max(d, 1)); tx *= k; tz *= k; }
      let best = null, bd = 1e9; for (const f of F2) { const dd = Math.hypot(f.pos.x - tx, f.pos.z - tz); if (dd < bd) { bd = dd; best = f; } }
      crew.chase = { f: best, to: V(tx, 0, tz), t0: t, hr: h.kind === 'hr' };
    }
    for (const f of F2) {
      const ch = crew.chase && crew.chase.f === f ? crew.chase : null;
      let goal = h ? (ch ? ch.to : null) : f.home;
      if (ch && t - ch.t0 < 0.25) goal = null;   // 반응 시간
      if (goal) {
        const dx = goal.x - f.pos.x, dz = goal.z - f.pos.z, d = Math.hypot(dx, dz), sp = h ? 6.2 : 5.5;
        if (!h && G.st === 'windup' && d > 2) { f.pos.copy(goal); f.face(0, 0); f.place(); continue; }   // 투구가 시작되면 제자리 (화면은 타자 쪽)
        if (d > 0.35) { const st = Math.min(d, sp * dt); f.pos.x += dx / d * st; f.pos.z += dz / d * st; f.face(goal.x, goal.z, Math.min(1, dt * 10)); f.run(h ? 1.15 : 0.7); f.update(dt); f.place(); continue; }
      }
      // 서 있기: 공(없으면 홈)을 봄
      if (h && ball.visible) f.face(ball.position.x, ball.position.z, Math.min(1, dt * 5)); else if (!h) f.face(0, 0, Math.min(1, dt * 4));
      f.place();
      // 잡기 자세 (12-08 마무리): 쫓던 공이 가까이 내려오면 글러브를 공 쪽으로 · 잡은 뒤엔 글러브를 들어 보여 줌
      const bp = ball.position, near = ch && !ch.hr && h.kind !== 'foul' && Math.hypot(bp.x - f.pos.x, bp.z - f.pos.z) < 4.5 && bp.y < 4.2;
      if (G.caught === f) { const fw = V(Math.sin(f.yaw), 0, Math.cos(f.yaw)); f.reach(t, f.pos.clone().addScaledVector(fw, 0.32).add(V(0, 1.45, 0)), 0.15); }
      else if (near) f.reach(t, bp.y < 0.5 ? V(bp.x, 0.25, bp.z) : bp, clamp(1 - bp.y / 1.6, 0.2, 1));
      else if (h && ch && ch.hr) f.stand(t); else f.ready(t, h ? 0.45 : (G.st === 'windup' || G.st === 'flight') ? 1 : 0.6);
      // 잡기: 쫓던 수비수 글러브 가까이 공이 내려오면 글러브 속으로
      if (ch && !ch.hr && h.kind !== 'foul' && !G.caught && ball.position.y < 2.4) { const gp = f.glove.getWorldPosition(V(0, 0, 0)); if (gp.distanceTo(ball.position) < 1.6) { G.caught = f; AU.glove(); } }
    }
  }

  // ---------- 환경설정 ----------
  const STY0 = { trail: STY.trail, track: STY.track };
  function applyOpt() {
    Z_IDEAL = -0.32 - 0.16 * (+OPT.boxFB || 0);
    if (batter) { batter.box = { x: 0.1 * (+OPT.boxIn || 0), z: -0.16 * (+OPT.boxFB || 0) }; if (['ready', 'title', 'intro', 'boot', 'swap', 'end'].includes(G.st)) batter.place(); }
    G.aimW.z = Z_IDEAL;
    STY.trail = STY0.trail && !!+OPT.trail; STY.track = STY0.track && !!+OPT.trail; if (!+OPT.trail) { trail.hide(); track.hide(); }
    if (typeof crewOpt === 'function') crewOpt();
  }
  function optVal(k) { return k === 'eye' ? (EYE.on ? '1' : '0') : k === 'sound' ? (LS.get('mute', false) ? '0' : '1') : String(OPT[k]); }
  function renderOpts() {
    document.querySelectorAll('#opts .oSeg').forEach(seg => { const v = optVal(seg.dataset.k); seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.val === v)); });
    const pk = { normal: '지금 구장 (밤 · 노을)', dome: '둥근 지붕 실내 구장 — 지붕을 맞히면 「돔 맞음!」', sea: '우측 담장 너머 바다 — 장외 홈런이면 「첨벙! 바다 홈런」' };
    $('oParkTip').textContent = (pk[OPT.park] || '') + (OPT.park !== PARK ? ' · 닫으면 구장을 새로 지어요' : '');
    $('oRpTip').textContent = { ab: '맞는 순간 A 순간 멈춤 + 홈런 뒤 B 다시보기(다른 앵글 3컷, 누르면 건너뛰기)', a: '맞는 순간 시간이 거의 멈추고 카메라가 타자 둘레를 돌아요 (약 2초)', b: '홈런 뒤 TV 중계처럼 4가지 앵글로 슬로우 다시 보기 (약 8초, 누르면 건너뛰기)', c: '홈런 뒤 3가지 앵글을 한 화면에 동시에 슬로우 (약 4초, 누르면 건너뛰기)', off: '다시 보기 없이 바로 다음 공' }[optVal('hrfx')] || '';
    $('oVerTip').textContent = (OPT.ver === 'c' ? '심판 뒤에서 보는 화면 — 변화구가 가장 잘 보여요' : 'TV 중계처럼 포수 뒤에서 보는 화면') + (OPT.ver !== VER ? ' · 닫으면 화면을 새로 불러와요' : '');
  }
  function openOpts() { if (!G.paused) { G.paused = G.st; G.freeze = !['title', 'boot', 'end'].includes(G.st); } renderOpts(); show('opts'); }
  function closeOpts() {
    hide('opts'); if ((OPT.park !== PARK || OPT.ver !== VER) && !G.vs && !G.du) { const u = new URL(location.href); u.searchParams.set('park', OPT.park); u.searchParams.set('v', OPT.ver); u.hash = OPT.ver; location.href = u.toString(); return; }
    G.freeze = false; G.paused = null;
  }
  function setOpt(k, v) {
    if (k === 'eye') setEye(v === '1');
    else if (k === 'sound') { AU.mute(v !== '1'); $('tMute').checked = v === '1'; }
    else { OPT[k] = ['boxFB', 'boxIn', 'fielders', 'predict', 'trail', 'bgm', 'bgmVol', 'walkup'].includes(k) ? +v : v; LS.set('opt', OPT); if (['bgm', 'bgmVol'].includes(k)) { AU.init(); MU.apply(); } if (k === 'bat') { AU.init(); AU.crack(0.8); } }
    applyOpt(); renderOpts();
  }

  // ---------- 시작 ----------
  async function boot() {
    resize(); bindUI();
    $('ldMsg').textContent = '3D 선수 불러오는 중…';
    try { await document.fonts.load('40px HR3Game'); } catch (e) {}
    const prog = (k) => { $('ldBar').style.width = k + '%'; };
    prog(20);
    [batterGLB, pitcherGLB] = await Promise.all([HR3R.load((CFG.models && CFG.models.batter) || 'assets/batter.glb?v=3').then(g => { prog(60); return g; }), HR3R.load((CFG.models && CFG.models.pitcher) || 'assets/pitcher.glb?v=3').then(g => { prog(85); return g; })]);
    try { HR3R.setGlove(await HR3R.load((CFG.models && CFG.models.glove) || 'assets/glove.glb?v=1')); } catch (e) { console.warn('glove.glb 없음 → 그린 글러브', e); }   // 없으면 예전 글러브
    try { makeCatcher(await HR3R.load((CFG.models && CFG.models.catcher) || 'assets/catcher.glb?v=1')); } catch (e) { console.warn('catcher.glb 없음', e); }
    try { const r = await fetch((CFG.models && CFG.models.mocap) || 'assets/mocap.json?v=1'); if (r.ok) HR3R.setMocap(await r.json()); } catch (e) { console.warn('mocap.json 없음 → 코드로 만든 스윙', e); }
    makeBatter(); makePitcher(); try { makeFielders(pitcherGLB, batterGLB); } catch (e) { console.warn('수비수', e); } applyOpt(); prog(100);
    field.board.draw({ big: 'PLAY BALL', sub: CFG.team.name, foot: STY.ko + ' · ' + PARK_KO[PARK] });
    setBatCam(true);
    // 타이틀 뒤 배경: 구장을 천천히 도는 카메라
    setState('title'); ready = true; hide('loading'); show('title'); titleInfo();
    $('tVer').textContent = STY.ko;
    nvInit();
    if (AUTO || QS.has('play')) newGame();
  }
  // 타이틀 배경 카메라
  const _tick = tick;
  tick = function (dt) { _tick(dt); if (G.st === 'title' || G.st === 'end') { const a = performance.now() / 9000; CAMS.tPos = V(Math.sin(a) * 26, 9, 14 + Math.cos(a) * 8); CAMS.tLook = V(0, 2, -30); CAMS.tFov = 50; } };
  requestAnimationFrame(frame);
  boot().catch(e => { console.error(e); $('ldMsg').textContent = '불러오기에 실패했어요. 새로고침 해 주세요.'; });


  // ======================================================================
  // 친구랑 대결 (12-08 하코 요청) — 연결 · 대기실 · 방 번호 · QR 은 ../net.js (DYNet) 가 맡음
  //   ① 홈런 더비 대결 (2~6명): 방장이 정한 씨앗 · 투수로 모두에게 똑같은 공 RACE_N 개. 판정은 각자 폰, 점수(홈런 · 최장)만 주고받음
  //   ② 투수 vs 타자 1:1: 투수 폰이 구종 · 자리를 골라 보내면 두 폰이 같은 공을 던짐(투수 폰은 0.25초 늦게 따라 그림).
  //      판정은 타자 폰(손맛) → 타구 값(맞은 점 · 속도 · 각도 · 회전)을 그대로 보내 투수 폰도 똑같은 포물선을 그림.
  //      한 사람이 DU_AB 타석(홈런 · 아웃 · 삼진 · 볼넷이면 한 타석 끝) 치면 공수 교대. 점수 = 홈런 100 + 비거리(m), 볼넷 50
  //   팀 순위 · 기기 최고 기록에는 넣지 않음
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function nvInit() {
    if (!NV_ON || !DYNet.enabled()) return;
    $('tVs').hidden = false;
    $('tRace').onclick = () => { AU.init(); vsOpen(''); };
    $('tDuel').onclick = () => { AU.init(); duOpen(''); };
    $('vsAgain').onclick = () => { const x = G.vs || G.du; if (x) x.ses.toLobby(); };
    $('vsExit').onclick = () => nvQuit();
    const c = DYNet.roomFromUrl(); if (c) setTimeout(() => (QS.get('vg') === 'duel' ? duOpen(c) : vsOpen(c)), 300);   // QR 로 들어옴
  }
  function nvClean() {
    G.vs = null; G.du = null; document.body.classList.remove('nv-race', 'nv-duel');
    $('vsBar').hidden = true; $('duPick').hidden = true; hide('vsRes');
  }
  function nvQuit() { const x = G.vs || G.du, ses = x && x.ses; nvClean(); hide('hud'); hide('vsRes'); setState('title'); show('title'); titleInfo(); setBatCam(false); if (ses) ses.leave(); }
  function nvLobbyBack() { nvClean(); hide('hud'); hide('result'); setState('title'); setBatCam(false); }

  // ---------- ① 홈런 더비 대결 ----------
  function vsOpen(code) {
    DYNet.lobby({
      game: 'hr3d', title: '홈런 더비 3D 대결', icon: '⚾', min: 2, max: 6, join: code, countText: '똑같은 공이 와요!',
      rules: `모두에게 <b>똑같은 공 ${RACE_N}개</b>가 와요. 홈런을 가장 많이 친 사람이 1등! (같으면 가장 멀리 친 사람) · 7번째 공은 황금 공(홈런 2개)`,
      setup: () => ({ seed: 1 + Math.floor(Math.random() * 2e9), pit: curP }),
      onStart: vsStart, onLobby: nvLobbyBack, onExit: () => { nvClean(); hide('hud'); setState('title'); show('title'); titleInfo(); setBatCam(false); },
    });
  }
  function vsStart(ses) {
    nvClean(); hide('result'); hide('title');
    const su = ses.setup || {};
    G.vs = { ses, n: RACE_N, over: false, P: {}, key: '' };
    for (const p of ses.players) G.vs.P[p.id] = { id: p.id, name: p.name, me: p.me, hr: 0, best: 0, n: 0, done: false, left: p.left };
    ses.on('s', (d, id) => { const q = G.vs && G.vs.P[id]; if (!q || q.me || !d) return; q.hr = clamp(d.hr | 0, 0, 99); q.best = clamp(+d.best || 0, 0, 250); q.n = clamp(d.n | 0, 0, RACE_N); q.t = performance.now(); if (d.done) q.done = true; vsBar(); if (G.vs.over) vsResult(); });
    ses.on('left', id => { const q = G.vs && G.vs.P[id]; if (q) { q.left = true; vsBar(); if (G.vs.over) vsResult(); } });
    document.body.classList.add('nv-race');
    if (PIT.find(x => x.no === su.pit) && su.pit !== curP) { curP = su.pit; makePitcher(); }
    newGame({ seed: (su.seed >>> 0) || 1 }); vsBar();
  }
  const vsMe = () => G.vs && Object.values(G.vs.P).find(p => p.me);
  function vsSend(done) {
    const v = G.vs, me = vsMe(); if (!v || !me) return;
    me.hr = G.hr; me.best = G.longest; me.n = Math.min(G.n, v.n); if (done) me.done = true;
    const k = [me.hr, me.best, me.n, me.done].join('|'); if (k !== v.key) { v.key = k; v.ses.send('s', { hr: me.hr, best: me.best, n: me.n, done: me.done }); }
    vsBar();
  }
  const vsOrder = () => Object.values(G.vs.P).sort((a, b) => b.hr - a.hr || b.best - a.best || (a.name < b.name ? -1 : 1));
  function vsBar() {
    const v = G.vs, el = $('vsBar'); if (!v) return; el.hidden = false; el.className = 'race';
    el.innerHTML = `<li class="hd"><span>공 ${Math.min(G.n, v.n)}/${v.n}</span></li>` + vsOrder().map((p, i) => `<li class="${p.me ? 'me' : ''}${p.left ? ' left' : ''}"><i>${i + 1}</i><span>${esc(p.name)}</span><b>${p.me ? G.hr : p.hr}</b><small>${p.left ? '나감' : p.done ? '끝' : (p.me ? Math.min(G.n, v.n) : p.n) + '/' + v.n}</small></li>`).join('');
  }
  function vsEnd() {
    const v = G.vs; if (!v || v.over) return true; v.over = true; v.t1 = performance.now(); vsSend(true); setState('end'); hide('hud');
    field.board.draw({ title: 'GAME SET', big: G.hr + ' HR', sub: `최장 ${G.longest}m`, foot: '친구랑 대결' });
    vsResult(); const t = setInterval(() => { if (!G.vs || !G.vs.over) return clearInterval(t); vsResult(); }, 1000);
    return true;
  }
  function vsResult() {
    const v = G.vs; if (!v || !v.over) return;
    // 친구가 아직 치는 중이면 기다림. 45초 넘게 소식이 없는 친구만 빼고 끝냄 (폰이 꺼졌거나 끊긴 경우)
    const now = performance.now(), L = vsOrder(), wait = L.filter(p => !p.done && !p.left);
    const slow = wait.every(p => now - Math.max(p.t || 0, v.t1) > 45000), fin = !wait.length || slow;
    const rk = p => 1 + L.filter(q => q.hr > p.hr || (q.hr === p.hr && q.best > p.best)).length;   // 홈런 · 최장이 같으면 같은 등수
    const me = vsMe(), rank = rk(me), tie = rank === 1 && L.filter(q => rk(q) === 1).length > 1, medal = ['🥇', '🥈', '🥉'];
    $('vsHead').textContent = fin ? (tie ? 'DRAW' : rank === 1 ? 'YOU WIN!' : `${rank}등`) : '친구를 기다리는 중…';
    $('vsMsg').textContent = fin ? (tie ? '공동 1등! 한 판 더 해서 가려 볼까요?' : rank === 1 ? '오늘의 홈런왕이에요!' : '아쉬워요. 한 판 더 해 볼까요?') : `${wait.map(p => p.name).join(', ')} 아직 치는 중`;
    $('vsList').innerHTML = L.map((p, i) => `<li class="${p.me ? 'me' : ''}${p.left ? ' left' : ''}"><i>${fin && rk(p) <= 3 ? medal[rk(p) - 1] : rk(p)}</i><span>${esc(p.name)}</span><b>${p.hr}<small>홈런</small></b><em>${p.best ? '최장 ' + p.best + 'm' : '-'}${p.left ? ' · 나감' : p.done ? '' : ' · ' + p.n + '/' + v.n}</em></li>`).join('');
    nvResBtns(fin); show('vsRes');
    if (fin && !v.saved) { v.saved = true; v.ses.record(rank === 1 && !tie && L.length > 1); if (rank === 1 && !tie) { AU.cheer(true); fireworks(V(0, 0, -60)); } }
  }
  function nvResBtns(fin) {
    const x = G.vs || G.du, host = x.ses.isHost, gone = x.ses.hostGone;
    $('vsAgain').hidden = !fin || gone; $('vsAgain').textContent = host ? '한 판 더' : '대기실로';
    $('vsNote').textContent = gone ? '방장이 나갔어요. 다시 하려면 방을 새로 만들어요.' : host ? '「한 판 더」를 누르면 모두 대기실로 모여요' : '방장이 「한 판 더」를 누르면 다시 시작해요';
  }

  // ---------- ② 투수 vs 타자 1:1 ----------
  function duOpen(code) {
    DYNet.lobby({
      game: 'hr3d-duel', title: '투수 vs 타자 3D', icon: '⚾', min: 2, max: 2, join: code, query: 'vg=duel', countText: '한 명은 투수, 한 명은 타자!',
      rules: `둘이서 <b>투수와 타자</b>를 번갈아 해요. 투수는 구종과 자리를 골라 던지고, 타자는 쳐요. <b>${DU_AB}타석</b>씩 치고 점수가 높은 사람이 이겨요. 홈런 = 100점 + 비거리(m), 볼넷 = ${DU_WALK}점`,
      setup: () => ({ seed: 1 + Math.floor(Math.random() * 2e9), first: Math.random() < .5 ? 0 : 1 }),
      onStart: duStart, onLobby: nvLobbyBack, onExit: () => { nvClean(); hide('hud'); setState('title'); show('title'); titleInfo(); setBatCam(false); },
    });
  }
  function duStart(ses) {
    nvClean(); hide('result'); hide('title');
    const ps = ses.players.slice(0, 2); if (ps.length < 2) return ses.leave();
    const su = ses.setup || {};
    const D = G.du = { ses, seed: (su.seed >>> 0) || 1, first: su.first ? 1 : 0, half: -1, role: 'bat', st: 'wait', q: null, res: null, sw: null, over: false, pickT: 0, waitT: 0,
      sel: { k: 'four', cell: [0, 0] }, P: ps.map(p => ({ id: p.id, name: p.name, me: p.me, score: 0, hr: 0, k: 0, best: 0, done: false, left: p.left, b: null, p: null })), h: null };
    D.mi = Math.max(0, D.P.findIndex(p => p.me)); D.P[D.mi].b = curB; D.P[D.mi].p = curP;
    ses.on('me', (d, id) => { const q = D.P.find(x => x.id === id); if (q && d) { if (BAT.find(x => x.no === d.b)) q.b = d.b; if (PIT.find(x => x.no === d.p)) q.p = d.p; } });
    ses.on('pitch', m => {
      if (G.du !== D || !m || D.over) return;
      if (m.h === D.half + 1 && m.h <= 1 && D.half >= 0) { duHalfStart(m.h); }   // 상대 폰이 먼저 공수 교대함 → 따라감
      if (m.h !== D.half) return;
      if (D.role === 'pit' && !m.auto) return;   // 투수 폰은 타자 폰이 대신 던진 공(auto)만 받음
      D.q = m;
    });
    ses.on('sw', m => { if (G.du !== D || !m || D.role !== 'pit' || m.h !== D.half || m.n !== G.n) return; duRemoteSwing(m); });
    ses.on('res', m => { if (G.du !== D || !m || D.role !== 'pit' || m.h !== D.half || m.n !== G.n) return; D.res = m; });
    ses.on('left', id => { const q = D.P.find(x => x.id === id); if (q && !q.left) { q.left = true; duFinish(true); } });
    // 공격 끝 (타자 폰이 보냄): 점수를 확정하고, 투수 폰이 아직 그 공격 중이면 같이 끝냄
    ses.on('half', m => { if (G.du !== D || !m || !(m.h === 0 || m.h === 1)) return; const bi = (D.first + m.h) % 2, bp = D.P[bi]; if (bp.me) return;
      bp.score = clamp(+m.score || 0, 0, 1e5); bp.hr = clamp(m.hr | 0, 0, 99); bp.best = clamp(+m.best || 0, 0, 250); D.P[1 - bi].k = clamp(m.k | 0, 0, 99); bp.done = true; duBar();
      if (D.half === m.h && D.st !== 'swap' && !D.over) duHalfEnd(); });
    ses.send('me', { b: curB, p: curP });
    setState('swap'); show('hud'); ball.visible = false; trail.hide(); track.hide(); tracer.hide(); hinfo(null); pinfo(null); setBatCam(true);   // 혼자 하던 판이 있으면 멈춤
    document.body.classList.add('nv-duel');
    banner('투수 vs 타자', '곧 시작해요', 'hr');
    setTimeout(() => G.du === D && duHalfStart(0), 1600);
  }
  const duBatIdx = () => (G.du.first + G.du.half) % 2;
  function duHalfStart(h) {
    const D = G.du; if (!D || D.over || h <= D.half) return;
    D.half = h; const bi = duBatIdx(); D.role = bi === D.mi ? 'bat' : 'pit'; D.st = 'wait'; D.q = null; D.res = null; D.sw = null; D.resolved = false;
    D.h = { s: 0, b: 0, ab: 0, n: 0 };
    const nb = D.P[bi].b || curB, np = D.P[1 - bi].p || curP;
    endFlip(); if (nb !== curB || !batter) { curB = nb; makeBatter(); } if (np !== curP || !pitcher) { curP = np; makePitcher(); }
    newGame({ seed: (D.seed + h * 7919) >>> 0, noIntro: true });
    banner(D.role === 'bat' ? '내가 타자!' : '내가 투수!', D.role === 'bat' ? '투수가 고른 공을 쳐요' : '구종과 자리를 골라 던져요', 'hr');
    duBar(); setState('ready'); G.t = -1.6;
  }
  // 'ready' 상태 매 프레임: 투수 폰은 고르기 창, 타자 폰은 공을 기다림
  function duReadyTick(dt) {
    const D = G.du; if (D.over || G.t < 0.3) return;
    if (D.role === 'pit') {
      if (D.st === 'wait') { D.st = 'pick'; D.pickT = performance.now(); duPanel(true); if (AUTO) setTimeout(() => duThrow(true), 600); }
      const m = D.q; if (m && m.auto && m.n === G.n + 1) { D.q = null; duPanel(false); D.st = 'sent'; duStartPitch(m); return; }   // 내가 너무 오래 조용해서 타자 폰이 대신 던짐
      if (D.st === 'pick') { const left = DU_CLOCK - (performance.now() - D.pickT) / 1000; $('dpClock').textContent = Math.max(0, Math.ceil(left)); if (left <= 0) duThrow(true); }
    } else {
      if (D.st === 'wait') { D.st = 'await'; D.waitT = performance.now(); card('<small>투수가 공을 고르는 중…</small>'); }
      const m = D.q; if (m && m.n === G.n + 1) { D.q = null; card(''); duStartPitch(m); return; }
      if (performance.now() - D.waitT > Math.max(DU_CLOCK * 1000 + 6000, DU_WAIT)) { const a = duMake(duKinds()[(Math.random() * duKinds().length) | 0], [Math.floor(Math.random() * 3) - 1, Math.floor(Math.random() * 3) - 1]); a.auto = 1; D.ses.send('pitch', a); card(''); duStartPitch(a); }   // 투수 폰이 조용함 → 대신 던져 줌
    }
  }
  const duKinds = () => Object.keys(pInfo(curP).mix);
  function duPanel(on) {
    const el = $('duPick'); el.hidden = !on; if (!on) return;
    const D = G.du, ks = duKinds(); if (!ks.includes(D.sel.k)) D.sel.k = ks[0];
    $('dpKinds').innerHTML = ks.map(k => `<button type="button" data-k="${k}" class="${k === D.sel.k ? 'on' : ''}"><b>${PITCH[k].ko}</b><i>${Math.round(PITCH[k].kmh * pInfo(curP).velo)}km/h</i></button>`).join('');
    let pad = ''; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const inn = Math.abs(x) <= 1 && Math.abs(y) <= 1; pad += `<button type="button" data-x="${x}" data-y="${y}" class="${inn ? 'in' : 'out'}${x === D.sel.cell[0] && y === D.sel.cell[1] ? ' on' : ''}" aria-label="${inn ? '스트라이크' : '볼'} 자리"></button>`; }
    $('dpPad').innerHTML = pad;
  }
  // 고른 칸 → 실제 공. 스트라이크는 가끔(8%) 한가운데로 몰리는 실투, 칸 안에서 조금 흔들림
  function duMake(k, cell) {
    const D = G.du, pi = pInfo(curP), pt = PITCH[k] || PITCH.four, R = Math.random, [cx, cy] = cell, inn = Math.abs(cx) <= 1 && Math.abs(cy) <= 1;
    let tx, ty, where = inn ? 'zone' : 'ball';
    if (inn && R() < 0.08) { where = 'meat'; tx = (R() - .5) * 0.06; ty = 0.72 + (R() - .5) * 0.06; }
    else {
      tx = Math.abs(cx) === 2 ? Math.sign(cx) * (0.36 + R() * 0.1) : cx * 0.15 + (R() - .5) * 0.06;
      ty = Math.abs(cy) === 2 ? (cy < 0 ? 1.16 + R() * 0.1 : 0.3 - R() * 0.08) : [0.9, 0.72, 0.55][cy + 1] + (R() - .5) * 0.06;
    }
    if (pt.lob) { tx = (R() - .5) * 0.2; ty = 0.6 + R() * 0.3; where = 'zone'; }
    const r3 = v => Math.round(v * 1000) / 1000;
    return { h: D.half, n: G.n + 1, k: PITCH[k] ? k : 'four', tx: r3(tx), ty: r3(ty), w: where, spd: r3(pt.kmh / 3.6 * pi.velo * (where === 'meat' ? 0.97 : 1) * (1 + (R() - .5) * 0.03)), rpm: Math.round(pt.rpm * (1 + (R() - .5) * 0.08)), ph: [0, 1, 2, 3].map(() => r3(R() * 6)) };
  }
  function duThrow(auto) {
    const D = G.du; if (!D || D.role !== 'pit' || D.st !== 'pick' || D.over) return;
    const ks = duKinds(), m = auto === true ? duMake(ks[(Math.random() * ks.length) | 0], [Math.floor(Math.random() * 5) - 2, Math.floor(Math.random() * 5) - 2]) : duMake(D.sel.k, D.sel.cell);
    D.st = 'sent'; duPanel(false); AU.blip(880); D.ses.send('pitch', m);
    setTimeout(() => { if (G.du === D && !D.over && D.half === m.h) duStartPitch(m); }, 250);   // 타자 폰이 받는 시간만큼 늦게 따라 그림
  }
  function duStartPitch(m) {
    const D = G.du; if (!D || G.st !== 'ready' || m.n !== G.n + 1) return;
    D.st = 'fly'; D.res = null; D.sw = null; D.resolved = false; D.waitR = 0; D.h.n = m.n;
    const pt = PITCH[m.k] || PITCH.four;
    startPitch({ kind: m.k, pt, tx: clamp(+m.tx || 0, -0.7, 0.7), ty: clamp(+m.ty || 0.7, 0.1, 1.5), where: m.w, golden: false, spd: clamp(+m.spd || 38, 15, 48), rpm: clamp(m.rpm | 0, 0, 3200), ph: Array.isArray(m.ph) ? m.ph.map(Number) : [0, 1, 2, 3] });
    duBar();
  }
  // 타자 폰: 판정이 나면 투수 폰에 스윙(언제 · 어디를) + 맞은 공 값을 보냄
  function duSendSw(h) {
    const D = G.du; if (!D || D.role !== 'bat' || !G.swing) return;
    const p = G.pitch, s = G.swing, a = s.aim || V(0, 0.7, Z_IDEAL), r3 = v => Math.round(v * 1000) / 1000;
    D.ses.send('sw', { h: D.half, n: G.n, ts: r3(s.t0 - (p.t0 || s.t0)), early: s.early ? 1 : 0, aim: [r3(a.x), r3(a.y)], hit: h ? { B: h.B.map(r3), ev: r3(h.ev), la: r3(h.la), spray: r3(h.spray), back: Math.round(h.back), side: r3(h.side), q: r3(h.q), cx: r3(h.cx || 0) } : null });
  }
  // 투수 폰: 타자의 스윙을 같은 순간에 따라 함
  function duRemoteSwing(m) {
    if (G.swing || !G.pitch) return;
    const p = G.pitch, aim = V(clamp(+m.aim[0] || 0, -1, 1), clamp(+m.aim[1] || 0.7, 0, 1.6), Z_IDEAL);
    const t0 = m.early || !p.released ? G.gt : Math.max(G.gt - LAG * 0.5, p.t0 + (+m.ts || 0));
    G.swing = { t0, aim, judged: false, remote: m };
    batter.state = 'swing'; batter.sw0 = t0; batter.contactM = batter.toModel(aim); AU.whoosh();
  }
  function judgeRemote(s) {
    const h = s.remote.hit;
    if (!h || !Array.isArray(h.B)) return miss('swing');
    const B = V(+h.B[0], +h.B[1], +h.B[2]);
    const hit = P.batted([B.x, B.y, B.z], +h.ev, +h.la, +h.spray, +h.back, +h.side, F);
    hit.ev = +h.ev; hit.la = +h.la; hit.spray = +h.spray; hit.q = +h.q || 0.5; hit.t0 = G.gt; hit.back = +h.back || 2200; if (h.cx != null && isFinite(+h.cx)) hit.cx = +h.cx;
    applyHit(hit, B);
  }
  // 한 공의 결과 (타자 폰이 정하고 보냄 · 투수 폰은 받은 대로 보여 줌)
  function duResolve(kind) {
    const D = G.du; if (D.resolved || !D.h) return;
    if (D.role === 'pit') {
      const r = D.res; if (!r) return;   // 아직 못 받음 → duAfter 가 기다림
      D.resolved = true; const st = r.st || {}, bi = duBatIdx(), bp = D.P[bi];
      D.h.s = clamp(st.s | 0, 0, 2); D.h.b = clamp(st.b | 0, 0, 3); D.h.ab = clamp(st.ab | 0, 0, DU_AB);
      bp.score = clamp(+st.score || 0, 0, 1e5); bp.hr = clamp(st.hr | 0, 0, 99); bp.best = clamp(+st.best || 0, 0, 250); D.P[1 - bi].k = clamp(st.k | 0, 0, 99);
      G.hr = bp.hr; hud(); banner(esc(r.t || ''), esc(r.sub || ''), ['hr', 'out', 'ball'].includes(r.cls) ? r.cls : 'out');
      if (r.cls === 'hr') { AU.cheer(true); if (G.hit) fireworks(V(G.hit.end.p[0], 0, G.hit.end.p[2])); } else if (r.cls === 'out') AU.groan();
      duBar(); return;
    }
    D.resolved = true;
    const p = G.pitch, h = D.h, bp = D.P[D.mi], pp = D.P[1 - D.mi]; let t = '', sub = '', cls = 'out', abEnd = false;
    const strike = (txt) => { h.s++; if (h.s >= 3) { abEnd = true; pp.k++; t = '삼진!'; sub = `${p.pt.ko} ${Math.round(p.spd * 3.6)}km/h`; } else { t = txt; sub = `${h.s} 스트라이크 · ${h.b} 볼`; } };
    if (kind === 'miss') {
      if (G.missKind === 'swing') strike('헛스윙');
      else if (p.inZone) strike('스트라이크');
      else { h.b++; cls = 'ball'; if (h.b >= 4) { abEnd = true; bp.score += DU_WALK; t = '볼넷!'; sub = `잘 골라냈어요 +${DU_WALK}점`; } else { t = '볼'; sub = `${h.s} 스트라이크 · ${h.b} 볼`; } }
    } else {
      const k = G.hit.kind, dist = Math.round(G.hit.dist);
      if (k === 'hr') { abEnd = true; cls = 'hr'; bp.hr++; bp.score += 100 + dist; bp.best = Math.max(bp.best, dist); G.hr = bp.hr; t = 'HOMERUN!'; sub = `${dist}m · +${100 + dist}점`; AU.cheer(true); fireworks(V(G.hit.end.p[0], 0, G.hit.end.p[2])); }
      else if (k === 'foul') { if (h.s < 2) h.s++; t = '파울'; sub = `${h.s} 스트라이크 · ${h.b} 볼`; }
      else { abEnd = true; const la = G.hit.la; t = (k === 'wall' ? '펜스 직격' : G.hit.roof ? '돔 맞음!' : la < 10 ? '땅볼' : la < 24 ? '라인드라이브' : '플라이') + ' 아웃'; sub = `${dist}m`; }
    }
    if (abEnd) { h.ab++; h.s = 0; h.b = 0; }
    if (t === '삼진!') AU.team('so', 0.6); else if (cls === 'out') AU.groan();
    hud(); banner(t, sub, cls);
    D.ses.send('res', { h: D.half, n: G.n, t, sub, cls, st: { s: h.s, b: h.b, ab: h.ab, score: bp.score, hr: bp.hr, best: bp.best, k: pp.k } });
    duBar();
  }
  // 공 하나 끝 → true 면 afterPlay 를 멈춤 (기다림 · 공수 교대)
  function duAfter() {
    const D = G.du; if (D.over) return true;
    if (!D.h) return true;
    if (!D.resolved) {   // 투수 폰: 타자 폰의 결과를 기다림 (타자 폰 연출이 끝나야 옴). DU_WAIT(60초) 넘게 안 오면 멈춘 것으로 보고 끝냄
      duResolve(G.hit ? 'hit' : 'miss');
      if (!D.resolved) { const now = performance.now(); D.waitR = D.waitR || now; if (now - D.waitR > DU_WAIT) { duFinish('stuck'); return true; } else { if (now - D.waitR > 1500) card('<small>타자 화면을 기다리는 중…</small>'); return true; } }
      card('');
    }
    D.waitR = 0;
    if (D.h.ab >= DU_AB || G.n >= DU_MAXP) { duHalfEnd(); return true; }
    D.st = 'wait'; D.q = D.q && D.q.n === G.n + 1 ? D.q : null;
    return false;
  }
  function duHalfEnd() {
    const D = G.du; if (D.st === 'swap') return; D.st = 'swap'; setState('swap'); duPanel(false);
    const bi = duBatIdx(); D.P[bi].done = true; duBar();
    if (D.role === 'bat') { const bp = D.P[bi]; D.ses.send('half', { h: D.half, score: bp.score, hr: bp.hr, best: bp.best, k: D.P[1 - bi].k }); }
    if (D.half === 0) { banner('공수 교대!', `${esc(D.P[1 - bi].name)} 타석 · ${D.P[bi].score}점을 넘어라`, 'hr'); setTimeout(() => G.du === D && duHalfStart(1), 2800); }
    else { banner('GAME SET', '', 'hr'); setTimeout(() => G.du === D && duFinish(false), 1800); }
  }
  function duBar() {
    const D = G.du, el = $('vsBar'); if (!D || !D.h) return; el.hidden = false; el.className = 'duel'; const bi = duBatIdx();
    el.innerHTML = `<li class="hd"><span>타석 ${Math.min(D.h.ab + 1, DU_AB)}/${DU_AB}</span><span class="cnt"><b>B</b>${'●'.repeat(D.h.b)}${'○'.repeat(3 - D.h.b)} <b>S</b>${'●'.repeat(D.h.s)}${'○'.repeat(2 - D.h.s)}</span></li>`
      + D.P.map((p, i) => `<li class="${p.me ? 'me' : ''}${p.left ? ' left' : ''}"><i>${i === bi ? '타' : '투'}</i><span>${esc(p.name)}</span><b>${p.score}</b><small>${p.left ? '나감' : i === bi ? '공격 중' : p.done ? '공격 끝' : '수비'}</small></li>`).join('');
  }
  function duFinish(left) {
    const D = G.du; if (!D) return; const first = !D.over; D.over = true; if (first) D.endLeft = left || false; duPanel(false); setState('end'); hide('hud'); card(''); banner('');
    const me = D.P[D.mi], ot = D.P[1 - D.mi], draw = me.score === ot.score, win = me.score > ot.score;
    $('vsHead').textContent = D.endLeft ? 'GAME SET' : draw ? 'DRAW' : win ? 'YOU WIN!' : 'YOU LOSE';
    $('vsMsg').textContent = D.endLeft === 'stuck' ? '친구 화면이 1분 넘게 멈춰서 여기까지예요.' : D.endLeft ? '친구가 나가서 여기까지예요.' : draw ? '비겼어요! 한 판 더?' : win ? '이겼어요! 오늘의 에이스예요' : '아쉽게 졌어요. 한 판 더 해 볼까요?';
    $('vsList').innerHTML = [me, ot].sort((a, b) => b.score - a.score).map((p, i) => `<li class="${p.me ? 'me' : ''}${p.left ? ' left' : ''}"><i>${D.endLeft || draw ? '-' : i ? 2 : '🥇'}</i><span>${esc(p.name)}</span><b>${p.score}<small>점</small></b><em>홈런 ${p.hr}${p.best ? ' · 최장 ' + p.best + 'm' : ''} · 잡은 삼진 ${p.k}${p.left ? ' · 나감' : ''}</em></li>`).join('');
    nvResBtns(true); if (D.endLeft) $('vsAgain').hidden = true; show('vsRes');
    if (first && !D.endLeft) { D.ses.record(win); if (win) { AU.cheer(true); fireworks(V(0, 0, -60)); } }
  }

  // ---------- 콘솔 · 캡처 도우미 ----------
  window.HR3 = { crew, OPT, F, PARK, applyHit, AU, MU,
    G, get batter() { return batter; }, get pitcher() { return pitcher; }, cam, CAMS, scene, renderer, field, PITCH,
    freeze(b) { G.freeze = b; }, step(sec, n = 1) { for (let i = 0; i < n; i++) tick(sec); render(); },
    until(cond, sec = 1 / 240, max = 4000, quiet) { let i = 0; while (cond() && i++ < max) tick(sec); if (!quiet) render(); return i; },   // 점검용: 조건이 풀릴 때까지 (그림은 마지막 한 번)
    start: newGame, swing, setBatCam, render, eyeRect, hud, get rp() { return G.rp; }, endReplay, perfect() { G.perfect = true; },
    // 장면 만들기: 'pitch' 공이 오는 중 · 'swing' 맞는 순간 · 'hr' 홈런 날아가는 중
    scene0(kind, opt = {}) {
      if (G.st === 'title') newGame();
      G.seq = []; G.seqI = 0; G.seqT = 0; card(''); setBatCam(true); setState('ready'); G.t = 99; tick(0.001);
      let guard = 0; while (G.st === 'windup' && guard++ < 400) tick(1 / 60);
      const p = G.pitch; if (!p || !p.path) return 'no pitch';
      if (kind === 'pitch') { const want = p.tIdeal * (opt.f || 0.62); let g2 = 0; while (G.gt - p.t0 < want && g2++ < 400) tick(1 / 60); updateCam(1, 50); render(); return G.pitch.pt.ko; }
      if (kind === 'swing' || kind === 'hr') {
        const B = V(...P.at(p.path, p.tIdeal)); const s = worldToScreen(B);
        const tap = p.t0 + p.tIdeal - LAG + (opt.dt || -0.004);
        let g3 = 0; while (G.gt < tap && g3++ < 400) tick(1 / 240);
        swing(s.x, s.y); let g4 = 0; while (G.st === 'flight' && g4++ < 200) tick(1 / 240);
        if (kind === 'swing') { tick(1 / 240); updateCam(1, 50); render(); return G.hit ? G.hit.kind : G.st; }
        let g5 = 0; while (G.st === 'hit' && G.gt - G.hit.t0 < (opt.ht || 2.2) && g5++ < 2000) tick(1 / 60);
        render(); return G.hit && G.hit.kind;
      }
    },
  };
})();
