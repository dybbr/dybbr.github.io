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
  const VER = ['a', 'c'].includes(QS.get('v')) ? QS.get('v') : (HV === 'c' ? 'c' : (CFG.v || 'a'));
  const STY = {
    a: { ko: 'A 실사 야간 중계', look: 'night', skin: 'real', cam: 'catcher', halo: true, trail: true, track: false },
    b: { ko: 'B 카툰 3D 낮경기', look: 'day', skin: 'toon', cam: 'third', halo: true, trail: true, track: false },
    c: { ko: 'C 심판 시점 · 투구 추적', look: 'dusk', skin: 'real', cam: 'eye', halo: false, trail: true, track: true },
  }[VER];
  document.body.classList.add('v-' + VER);
  const AUTO = QS.has('auto');
  const F = CFG.field, C = CFG.colors;
  const PACE = clamp(parseFloat(QS.get('pace')) || CFG.pace || 0.74, 0.3, 1.2);
  const LAG = 0.07;                // 누르고 맞을 때까지 (게임 시간 초)
  const Z_IDEAL = -0.32;           // 가장 좋은 맞는 자리 (홈플레이트 앞)
  const ZONE = { x: 0.216 + 0.037, lo: 0.45, hi: 1.0 };   // 5학년 키(1.5m)에 맞춘 스트라이크 존
  const LS = { get(k, d) { try { const v = localStorage.getItem(CFG.storagePrefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(CFG.storagePrefix + k, JSON.stringify(v)); } catch (e) {} } };

  // ---------- 구종 (오른손 투수 기준, 휘는 쪽 dx: + = 포수가 볼 때 오른쪽, dy: + = 위) ----------
  const PITCH = {
    four:    { ko: '포심', kmh: 142, rpm: 2300, eff: .92, dx: -.35, dy: 1 },
    two:     { ko: '투심', kmh: 139, rpm: 2150, eff: .88, dx: -1, dy: .55 },
    sinker:  { ko: '싱커', kmh: 138, rpm: 2100, eff: .9, dx: -1, dy: .12 },
    cutter:  { ko: '커터', kmh: 135, rpm: 2350, eff: .45, dx: .55, dy: .75 },
    slider:  { ko: '슬라이더', kmh: 128, rpm: 2450, eff: .35, dx: 1, dy: -.1 },
    sweeper: { ko: '스위퍼', kmh: 124, rpm: 2600, eff: .62, dx: 1, dy: .08 },
    curve:   { ko: '커브', kmh: 115, rpm: 2600, eff: .75, dx: .45, dy: -1 },
    change:  { ko: '체인지업', kmh: 126, rpm: 1700, eff: .85, dx: -.85, dy: .45 },
    fork:    { ko: '포크', kmh: 128, rpm: 1100, eff: .6, dx: -.2, dy: .4 },
    knuckle: { ko: '너클볼', kmh: 108, rpm: 60, eff: 1, dx: 0, dy: 1, flut: 2.6 },
    eephus:  { ko: '아리랑볼', kmh: 78, rpm: 1500, eff: .5, dx: 0, dy: -1, lob: true },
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
  const field = HR3F.build(scene, renderer, { F, look: STY.look, team: CFG.team, shadowSize: innerWidth < 700 ? 1024 : 2048 });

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
  const ball = new T.Mesh(new T.SphereGeometry(0.0366, 20, 14), ballMat); ball.castShadow = true; scene.add(ball); ball.visible = false;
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

  // ---------- 소리 (파일 없이 + 관중 함성 mp3) ----------
  const AU = (() => {
    let ac = null, crowd = null, cheerBuf = null, master = null;
    const noise = (len) => { const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
    function init() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ac.createGain(); master.gain.value = LS.get('mute', false) ? 0 : 0.9; master.connect(ac.destination);
      // 관중 웅성임 (갈색 잡음)
      const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
      const src = ac.createBufferSource(); src.buffer = b; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.5;
      crowd = ac.createGain(); crowd.gain.value = 0.05; src.connect(f); f.connect(crowd); crowd.connect(master); src.start();
      if (CFG.sfx && CFG.sfx.crowd) fetch(CFG.sfx.crowd).then(r => r.arrayBuffer()).then(a => ac.decodeAudioData(a)).then(x => { cheerBuf = x; }).catch(() => {});
    }
    const env = (node, t0, a, peak, dec) => { node.gain.setValueAtTime(0.0001, t0); node.gain.exponentialRampToValueAtTime(peak, t0 + a); node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); };
    function crack(power) { if (!ac) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noise(0.25); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800 + power * 1600; bp.Q.value = 1.4; const g = ac.createGain(); env(g, t, 0.002, 0.9 * (0.4 + power * 0.6), 0.12 + power * 0.12); s.connect(bp); bp.connect(g); g.connect(master); s.start(t);
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(320 + power * 200, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.08); const g2 = ac.createGain(); env(g2, t, 0.002, 0.5, 0.09); o.connect(g2); g2.connect(master); o.start(t); o.stop(t + 0.2); }
    function whoosh() { if (!ac) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noise(0.3); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.16); const g = ac.createGain(); env(g, t, 0.05, 0.25, 0.14); s.connect(bp); bp.connect(g); g.connect(master); s.start(t); }
    function pop() { if (!ac) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noise(0.1); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = ac.createGain(); env(g, t, 0.001, 0.8, 0.07); s.connect(lp); lp.connect(g); g.connect(master); s.start(t); }
    function boom() { if (!ac) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noise(1.2); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = ac.createGain(); env(g, t, 0.005, 0.35, 0.9); s.connect(lp); lp.connect(g); g.connect(master); s.start(t); }
    function cheer(big) { if (!ac) return; const t = ac.currentTime; crowd.gain.cancelScheduledValues(t); crowd.gain.setTargetAtTime(big ? 0.35 : 0.16, t, 0.08); crowd.gain.setTargetAtTime(0.05, t + (big ? 3.5 : 1.2), 0.8);
      if (big && cheerBuf) { const s = ac.createBufferSource(); s.buffer = cheerBuf; const g = ac.createGain(); g.gain.value = 0.7; s.connect(g); g.connect(master); s.start(t); } }
    function groan() { if (!ac) return; const t = ac.currentTime; const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.6); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = ac.createGain(); env(g, t, 0.05, 0.06, 0.6); o.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t + 0.8); }
    function blip(f) { if (!ac) return; const t = ac.currentTime; const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f || 880; const g = ac.createGain(); env(g, t, 0.003, 0.08, 0.08); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.12); }
    function mute(m) { LS.set('mute', m); if (master) master.gain.value = m ? 0 : 0.9; }
    return { init, crack, whoosh, pop, boom, cheer, groan, blip, mute };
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
    batter.lag = LAG; scene.add(batter.mirror); batter.pose('stance', 0);
    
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
  function newGame() {
    Object.assign(G, { outs: 0, hr: 0, n: 0, streak: 0, dist: 0, longest: 0, balls: 0, log: [], byBat: {}, pitch: null, swing: null, hit: null });
    G.seed = parseInt(QS.get('seed'), 10) || ((Date.now() / 1000) | 0); G.rnd = P.rng(G.seed);
    hud(); show('hud'); hide('title'); hide('result'); boardBat();
    introCut('both');
  }
  function setState(s) { G.st = s; G.t = 0; }
  function boardBat() { field.board.draw({ title: 'NOW BATTING', big: 'No.' + curB, sub: `${CFG.grade}학년 · 투수 No.${curP}`, foot: `오늘 ${G.hr || 0}호 · 아웃 ${G.outs || 0}/${CFG.outs}` }); }

  // 선수 소개 컷: 투수 가까이 → 타자 등번호 → 타석 카메라
  function introCut(which) {
    setState('intro'); G.intro = which; banner('', '');
    const pi = pInfo(curP), bi = bInfo(curB);
    const seq = [];
    if (which === 'both' || which === 'pit') seq.push({ d: 1.6, cam: () => { const L = pitcher.mirrored ? -1 : 1; camTo(V(3.4 * L, 1.6, -16.4), V(0, 1.05, -18.6), 30, true); camTo(V(2.6 * L, 1.5, -17.0), V(0, 1.1, -18.6), 26); }, card: `<small>마운드</small><b>No.${pi.no}</b><span>${pi.ko} · ${pi.hand === 'L' ? '좌투' : '우투'}</span>` });
    if (which === 'both' || which === 'bat') seq.push({ d: 1.6, cam: () => { const L = batter.mirrored ? -1 : 1; const h = V(-0.8 * L, 1.0, 0); camTo(h.clone().add(V(-2.4 * L, 0.5, 1.4)), h.clone().add(V(0, 0.15, 0)), 30, true); camTo(h.clone().add(V(-1.9 * L, 0.45, 1.0)), h.clone().add(V(0.1, 0.2, 0)), 28); }, card: `<small>타석</small><b>No.${bi.no}</b><span>${CFG.grade}학년 · ${bi.bats === 'L' ? '좌타' : '우타'}</span>` });
    G.seq = seq; G.seqI = -1; G.seqT = 0;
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
    const pi = pInfo(curP), r = G.rnd, mix = pi.mix; let tot = 0; for (const k in mix) tot += mix[k];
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
  function startPitch() {
    G.pitch = choosePitch(); G.n++; G.swing = null; G.hit = null; G.pitch.released = false;
    pitcher.windup(); setState('windup'); trail.hide(); if (!STY.track) track.hide();
    ball.visible = true; ballMat.emissive.set(G.pitch.golden ? 0x8a6a00 : 0x000000); ballGlow.material.color.set(G.pitch.golden ? 0xffd23f : 0xffffff);
    G.trailPts = []; pinfo(null);
    if (G.pitch.golden) toast('✨ 황금 공! 홈런이면 2개 + 아웃 1개 지움');
  }
  function release() {
    const p = G.pitch, pi = pInfo(curP), L = pitcher.mirrored ? -1 : 1, pt = p.pt;
    const hw = pitcher.handWorld();
    const sp = { rpm: p.rpm, eff: pt.eff, dir: [pt.dx * L, pt.dy, 0], cd: 0.33, flut: pt.flut || 0, ph: p.ph };
    // 왼손 투수는 공 자리도 거울로 (같은 씨앗이면 같은 느낌)
    const r = P.pitch([hw.x, hw.y, hw.z], p.spd, sp, [p.tx * L, p.ty], pt.lob);
    p.path = r.path; p.cross = r.cross; p.t0 = G.gt; p.released = true;
    p.inZone = Math.abs(r.cross.x) <= ZONE.x && r.cross.y >= ZONE.lo - 0.037 && r.cross.y <= ZONE.hi + 0.037;
    // 맞기 좋은 순간 (자동 타격 · 판정용)
    const ci = P.crossZ(p.path, Z_IDEAL); p.tIdeal = ci ? ci.t : r.cross.t; p.vzIdeal = ci ? ci.vz : 35;
    pinfo(p);
    if (AUTO) planAuto();
  }

  // ---------- 스윙 ----------
  function swing(sx, sy) {
    if (G.st !== 'flight' && G.st !== 'windup') return;
    if (G.swing) return;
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
    if (s.early || !p.released) return miss('swing');
    const tc = s.t0 + LAG - p.t0;                     // 맞는 순간 (공 출발 뒤 시간)
    const B = V(...P.at(p.path, tc));
    const dt = tc - p.tIdeal;                          // - 빠름(당겨 침) · + 늦음(밀어 침)
    // 조준 오차는 '맞는 면'(z = Z_IDEAL)에서 비교: 타이밍 오차와 따로 봄
    const Bi = V(...P.at(p.path, p.tIdeal)), A = s.aim;
    const dx = Bi.x - A.x, dy = Bi.y - A.y;
    const ex = dx / 0.17, ey = dy / 0.078, e = Math.hypot(ex, ey);
    s.B = B; s.dt = dt; s.e = e;
    if (Math.abs(dt) > 0.085 || e > 1.25) return miss('swing');
    const L = batter.mirrored ? -1 : 1;
    // 맞는 질: 타이밍(qT)·조준(qA). 시험 결과 정확 95% · 잘함 60% · 보통 27% · 서툼 14% 홈런
    const qT = Math.exp(-Math.pow(dt / 0.035, 2)), qA = Math.exp(-Math.pow(e / 0.8, 2));
    const r = G.rnd;
    let ev = 26 + 24 * Math.sqrt(qT * qA) + (r() - .5) * 1.5;
    if (p.where === 'meat') ev += 1.2;
    let la = 25 + clamp(ey, -1.3, 1.3) * 26 + (1 - qT) * (r() - .5) * 14;
    la = clamp(la, -35, 78);
    let spray = clamp(dt / 0.06, -1.6, 1.6) * 44 * L + ex * 9 * L + (r() - .5) * 8;   // 빠르면 당겨서(오른손 = 왼쪽)
    if (Math.abs(dt) > 0.05) spray += (dt < 0 ? -1 : 1) * 18 * L;
    const back = clamp(900 + la * 55, 300, 3400) * (0.7 + qA * 0.3), side = clamp(spray / 45, -1, 1) * 0.25;
    const hit = P.batted([B.x, B.y, B.z], ev, la, spray, back, side, F);
    hit.ev = ev; hit.la = la; hit.spray = spray; hit.q = qT * qA; hit.t0 = G.gt;
    G.hit = hit; ball.position.copy(B);
    AU.crack(clamp((ev - 20) / 28, 0, 1));
    CAMS.shake = 0.02 + hit.q * 0.05;
    batter.look3 = null;
    // 홈런 각이면 잠깐 느리게
    G.slowT = hit.kind === 'hr' ? 0.55 : 0;
    setState('hit'); hitCamStart();
    pinfo(null); hinfo(hit, true);
  }
  function miss(kind) {
    // 공은 포수 미트로
    G.missKind = kind; setState('miss');
  }

  // ---------- 결과 ----------
  function addOut(txt, sub) { G.outs++; G.streak = 0; hud(); banner(txt, sub, 'out'); AU.groan(); }
  function resolveHit() {
    const h = G.hit, p = G.pitch, b = G.byBat[curB] || (G.byBat[curB] = { hr: 0, ab: 0, long: 0 }); b.ab++;
    const dist = Math.round(h.dist);
    if (h.kind === 'hr') {
      const n = p.golden ? 2 : 1; G.hr += n; b.hr += n; G.streak++; G.dist += dist; G.longest = Math.max(G.longest, dist); b.long = Math.max(b.long, dist);
      if (p.golden && G.outs > 0) G.outs--;
      banner('HOMERUN!', `${dist}m · ${Math.round(h.ev * 3.6)}km/h · ${Math.round(h.la)}°`, 'hr');
      field.board.draw({ title: `No.${curB} HOMERUN`, big: dist + 'm', sub: `타구 ${Math.round(h.ev * 3.6)}km/h · 각도 ${Math.round(h.la)}°`, foot: `오늘 ${G.hr}호` });
      AU.cheer(true); fireworks(V(h.end.p[0], 0, h.end.p[2]));
      hud();
      if (G.streak >= (CFG.ko3 || 3)) { G.pendingKO = true; }
    } else if (h.kind === 'foul') addOut('파울', '홈런이 아니면 아웃!');
    else if (h.kind === 'wall') addOut('펜스 직격!', `아깝다! ${dist}m`);
    else {
      const la = h.la, t = la < 10 ? '땅볼' : la < 24 ? '라인드라이브' : la > 55 ? '높이 뜬 공' : '플라이';
      addOut(t + ' 아웃', `${dist}m · ${Math.round(h.ev * 3.6)}km/h`);
      if (la >= 10) AU.cheer(false);
    }
    G.log.push({ k: h.kind, d: dist, ev: Math.round(h.ev * 3.6), la: Math.round(h.la), sp: Math.round(h.spray), b: curB, p: curP });
  }
  function resolveMiss() {
    const p = G.pitch;
    if (G.missKind === 'swing') { addOut('헛스윙', p.pt.ko + ' ' + Math.round(p.spd * 3.6) + 'km/h'); }
    else if (p.inZone) addOut('스트라이크', '그냥 보내면 아웃!');
    else { G.balls++; banner('볼', '잘 골랐어요! 아웃 아님', 'ball'); AU.blip(660); }
    G.log.push({ k: G.missKind === 'swing' ? 'k' : (p.inZone ? 'cs' : 'b'), p: curP, b: curB });
  }
  function afterPlay() {
    if (G.outs >= CFG.outs) return endGame();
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
    field.board.draw({ title: 'GAME SET', big: G.hr + ' HR', sub: `최장 ${G.longest}m`, foot: `${CFG.team.short} 홈런더비 3D` });
    setTimeout(() => show('result'), 600);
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
          const cpos = dir.clone().multiplyScalar(fd + 12).addScaledVector(side, sg * 15).setY(F.wall + 12 * F.standSlope + 7);
          const look = dir.clone().multiplyScalar(fd - 14).setY(5);
          camTo(cpos, look, W / H < 1 ? 58 : 40, true); CAMS.lookK = 5;
        }
      }
      if (G.hc.phase === 2) {
        const goal = dir.clone().multiplyScalar(P.fenceDist(F, P.sprayOf(land.x, land.z)) - 14).setY(5);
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
  }
  let bannerT = 0;
  function banner(t, sub, cls) { const b = $('banner'); if (!t) { b.hidden = true; return; } b.className = 'banner ' + (cls || ''); b.innerHTML = `<b>${t}</b>${sub ? `<small>${sub}</small>` : ''}`; b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; bannerT = 1.9; }
  function card(html) { const c = $('card'); if (!html) { c.hidden = true; return; } c.innerHTML = html; c.hidden = false; }
  let toastT = 0; function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; toastT = 2.6; }
  function pinfo(p) {
    const e = $('pInfo'); if (!p || !p.released) { e.hidden = true; return; }
    e.innerHTML = `<b>${Math.round(p.spd * 3.6)}<small>km/h</small></b><span>${p.pt.ko}</span>` + (STY.track ? `<em>${p.rpm.toLocaleString()} rpm</em>` : '');
    e.hidden = false;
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
    if (G.pitch && G.pitch.released && (G.st === 'flight' || G.st === 'miss') && G.pitch.tIdeal) drawPredict();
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
    const gdt = dt * ts;
    G.gt += gdt; G.t += gdt;
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner(''); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').hidden = true; }
    batter.idleT += dt;
    switch (G.st) {
      case 'intro': stepIntro(dt); pitcher.idle(G.gt); batter.pose('stance', 0); break;
      case 'ready':
        pitcher.idle(G.gt); batter.pose('stance', 0); ball.visible = false; ballShadow.visible = false;
        if (G.t < dt * 1.5 && VER !== 'c' && G.n > 0 && G.n % 4 === 0 && !AUTO) { // 타자 등번호 보여 주는 짧은 컷
          const L = batter.mirrored ? -1 : 1, h = V(-0.8 * L, 1.0, 0); G.backShot = true;
          camTo(h.clone().add(V(-2.2 * L, 0.35, -0.9)), h.clone().add(V(0.2 * L, 0.1, 0.3)), 34, true); camTo(h.clone().add(V(-1.9 * L, 0.3, -0.6)), h.clone().add(V(0.2 * L, 0.1, 0.3)), 32);
          card(`<small>타석</small><b>No.${curB}</b><span>오늘 홈런 ${(G.byBat[curB] || { hr: 0 }).hr}개</span>`);
        }
        if (G.backShot && G.t > 1.2) { G.backShot = false; card(''); setBatCam(true); }
        if (G.t > (G.n === 0 ? 0.9 : G.backShot ? 99 : (G.n % 4 === 0 && VER !== 'c' && !AUTO ? 1.7 : 1.1))) startPitch();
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
        const pos = P.at(p.path, ft); ball.position.set(pos[0], pos[1], pos[2]);
        spinBall(gdt, p.rpm, p.pt);
        G.trailPts.push(ball.position.clone()); if (G.trailPts.length > 60) G.trailPts.shift();
        if (STY.trail) trail.set(G.trailPts.slice(-16), 1.6); if (STY.track) track.set(G.trailPts, 1.3);
        if (batter.state === 'swing') batter.pose('swing', G.gt - batter.sw0); else { batter.loadT = (batter.loadT || 0) + gdt; batter.pose('load', batter.loadT); }
        batter.look3 = batter.toModel(ball.position);
        if (AUTO && G.autoT != null && !G.swing && G.gt >= G.autoT) { const s = worldToScreen(G.autoAim); swing(s.x, s.y); }
        if (G.swing && !G.swing.judged && G.gt >= G.swing.t0 + LAG) judge();
        else if (G.st === 'flight' && ft > p.cross.t + 0.06) { AU.pop(); if (!G.swing) miss('take'); else if (!G.swing.judged) miss('swing'); }
        break; }
      case 'miss': {
        pitcher.update(gdt);
        const p = G.pitch, ft = G.gt - p.t0; const pos = P.at(p.path, Math.min(ft, p.cross.t + 0.06)); ball.position.set(pos[0], pos[1], pos[2]);
        if (G.t > 0.15) ball.visible = false;
        if (batter.state === 'swing') batter.pose('swing', G.gt - batter.sw0); else { batter.state = 'take'; batter.takeT = (batter.takeT || 0) + gdt; batter.pose('take', batter.takeT); }
        if (!G.missDone) { G.missDone = true; resolveMiss(); }
        if (G.t > 1.5) { G.missDone = false; batter.takeT = 0; afterPlay(); }
        break; }
      case 'hit': {
        pitcher.update(gdt);
        const h = G.hit, ht = G.gt - h.t0;
        const pos = P.at(h.path, ht); ball.position.set(pos[0], pos[1], pos[2]);
        spinBall(gdt, 2400, null);
        G.trailPts.push(ball.position.clone()); if (G.trailPts.length > 60) G.trailPts.shift();
        trail.set(G.trailPts.slice(-(STY.trail ? 22 : 12)), STY.trail ? 1.8 : 1.4);
        if (h.kind !== 'foul' && (h.apex > 6 || h.kind === 'hr')) { const pts = []; for (let i = 0; i < h.path.length && h.path[i].t <= ht; i += 2) pts.push(V(...h.path[i].p)); pts.push(ball.position.clone()); tracer.set(pts.slice(-120), 3.2); }
        const sw = G.gt - batter.sw0;
        if (batter.state === 'swing') { batter.pose('swing', sw); if (h.kind === 'hr' && sw > 0.75) { batter.state = 'flip'; flipBat(); batter.startTrot(); } }
        else if (batter.state === 'trot') { batter.update(gdt); const d = Math.min(14, (sw - 0.75) * 3.2); batter.root.position.set(-0.8 + d * 0.72, 0, 0.02 - d * 0.69); batter.root.rotation.y = Math.PI * 0.75; }
        updateFlip(gdt);
        ballShadow.visible = true; ballShadow.position.set(ball.position.x, 0.01, ball.position.z); ballShadow.scale.setScalar(1 + ball.position.y * 0.05);
        updateHitCam(gdt, ht);
        if (!G.hitDone && ht >= (h.kind === 'hr' ? h.tHr + 0.2 : Math.min(h.hang + 0.1, h.end.t))) { G.hitDone = true; resolveHit(); }
        if (ht > h.end.t + (h.kind === 'hr' ? 2.4 : 1.2) || (h.kind === 'foul' && ht > 2.6)) { G.hitDone = false; trail.hide(); tracer.hide(); ballShadow.visible = false; hinfo(null); afterPlay(); }
        break; }
      default: pitcher && pitcher.idle(G.gt);
    }
    field.update(dt, G.st === 'hit' && G.hit && G.hit.kind === 'hr' ? 1 : 0);
    updateFx(dt);
    if (G.st === 'hit') updateCam(dt, G.hc && G.hc.phase === 2 ? 3 : 4); else updateCam(dt, G.st === 'intro' ? 1.2 : 5);
    // 공 크기: 멀어도 너무 작아지지 않게
    if (ball.visible) { const d = cam.position.distanceTo(ball.position), px = 0.0732 / (2 * Math.tan(cam.fov * Math.PI / 360) * d) * H; const want = VER === 'c' ? 5 : 6.5; ball.scale.setScalar(Math.max(1, want / Math.max(px, 0.01))); }
  }
  const spinAxis = V(1, 0, 0);
  function spinBall(dt, rpm, pt) { if (pt) spinAxis.set(pt.dy, -pt.dx * 0.2, 0.3 * (1 - pt.eff)).normalize(); ball.rotateOnAxis(spinAxis, rpm / 60 * Math.PI * 2 * dt * 0.12); }
  // 배트 던지기 (홈런 세리머니)
  let flip = null;
  function flipBat() { const b = batter.bat; const wp = b.getWorldPosition(V(0, 0, 0)), wq = b.getWorldQuaternion(new T.Quaternion()); scene.attach(b); b.position.copy(wp); b.quaternion.copy(wq); flip = { b, v: V(0.8, 3.2, -0.4), w: V(6, 2, 9), t: 0 }; }
  function updateFlip(dt) { if (!flip) return; const f = flip; f.t += dt; if (f.b.position.y > 0.04 || f.v.y > 0) { f.v.y -= 9.8 * dt; f.b.position.addScaledVector(f.v, dt); f.b.rotation.x += f.w.x * dt; f.b.rotation.z += f.w.z * dt; if (f.b.position.y < 0.04) { f.b.position.y = 0.04; f.v.set(f.v.x * .3, Math.abs(f.v.y) * .25, f.v.z * .3); f.w.multiplyScalar(.3); if (f.v.y < .3) { f.v.set(0, 0, 0); } } } if (f.t > 6) endFlip(); }
  function endFlip() { if (!flip) return; batter.mirror.add(flip.b); flip = null; }
  function eyeRect() {
    if (!EYE.on || !batter || !batter.bones || !batter.bones.Head) return null;
    const show = ['ready', 'windup', 'flight', 'miss'].includes(G.st) || (G.st === 'hit' && G.t < 0.5);
    if (!show || G.backShot) return null;
    const land = W > H, right = !batter.mirrored;
    const w = Math.round(land ? Math.min(W * 0.28, 420) : W * 0.5), h = Math.round(w * 0.75);
    const x = right ? W - w - 10 : 10, y = H - h - (land ? 12 : 24);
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
    if (G.pitch && G.pitch.released && G.pitch.tIdeal && (G.st === 'flight' || G.st === 'windup') && !G.swing) { const m = toR(V(...P.at(G.pitch.path, G.pitch.tIdeal)));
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
  }
  function bindUI() {
    $('tStart').onclick = () => { AU.init(); newGame(); };
    $('tBat').onclick = () => openSubs('bat'); $('tPit').onclick = () => openSubs('pit');
    $('hSub').onclick = () => openSubs('bat');
    if ($('hEye')) { setEye(EYE.on); $('hEye').onclick = (e) => { e.stopPropagation(); setEye(!EYE.on); }; }
    $('sTabB').onclick = () => renderSubs('bat'); $('sTabP').onclick = () => renderSubs('pit');
    $('sClose').onclick = () => { hide('subs'); G.freeze = false; G.paused = null; };
    $('sList').onclick = e => { const b = e.target.closest('.jsy'); if (b) pickSub(b.dataset.tab, +b.dataset.no); };
    $('hQuit').onclick = () => { if (G.st === 'end') return; G.outs = CFG.outs; endGame(); };
    $('rAgain').onclick = () => { hide('result'); newGame(); };
    $('rTitle').onclick = () => { hide('result'); setState('title'); show('title'); titleInfo(); setBatCam(false); };
    document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { const u = new URL(location.href); u.searchParams.set('v', b.dataset.v); u.hash = b.dataset.v; location.href = u.toString(); });
    $('tMute').checked = !LS.get('mute', false); $('tMute').onchange = e => AU.mute(!e.target.checked);
  }

  // ---------- 시작 ----------
  async function boot() {
    resize(); bindUI();
    $('ldMsg').textContent = '3D 선수 불러오는 중…';
    try { await document.fonts.load('40px HR3Game'); } catch (e) {}
    const prog = (k) => { $('ldBar').style.width = k + '%'; };
    prog(20);
    [batterGLB, pitcherGLB] = await Promise.all([HR3R.load((CFG.models && CFG.models.batter) || 'assets/batter.glb?v=3').then(g => { prog(60); return g; }), HR3R.load((CFG.models && CFG.models.pitcher) || 'assets/pitcher.glb?v=3').then(g => { prog(85); return g; })]);
    makeBatter(); makePitcher(); prog(100);
    field.board.draw({ big: 'PLAY BALL', sub: CFG.team.name, foot: STY.ko });
    setBatCam(true);
    // 타이틀 뒤 배경: 구장을 천천히 도는 카메라
    setState('title'); ready = true; hide('loading'); show('title'); titleInfo();
    $('tVer').textContent = STY.ko;
    if (AUTO || QS.has('play')) newGame();
  }
  // 타이틀 배경 카메라
  const _tick = tick;
  tick = function (dt) { _tick(dt); if (G.st === 'title' || G.st === 'end') { const a = performance.now() / 9000; CAMS.tPos = V(Math.sin(a) * 26, 9, 14 + Math.cos(a) * 8); CAMS.tLook = V(0, 2, -30); CAMS.tFov = 50; } };
  requestAnimationFrame(frame);
  boot().catch(e => { console.error(e); $('ldMsg').textContent = '불러오기에 실패했어요. 새로고침 해 주세요.'; });

  // ---------- 콘솔 · 캡처 도우미 ----------
  window.HR3 = {
    G, get batter() { return batter; }, get pitcher() { return pitcher; }, cam, CAMS, scene, renderer, field, PITCH,
    freeze(b) { G.freeze = b; }, step(sec, n = 1) { for (let i = 0; i < n; i++) tick(sec); render(); },
    start: newGame, swing, setBatCam, render,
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
