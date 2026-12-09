// [D37-01] 홈런 더비 3D — 선수 (힉스필드 3D 모델 + 뼈대)
//   · 실사(real): 힉스필드(Meshy) 로 만든 3D 모델을 그대로 씀. 등번호는 등에 붙는 「번호 스티커」(몸을 따라 휘어짐)
//   · 카툰(toon): 같은 뼈대에 둥근 도형을 붙여 만든 캐릭터 (모델 파일의 몸은 숨김) → 투구 · 달리기 동작을 그대로 같이 씀
//   · 타자 스윙: 12-09 부터 Mixamo 모션캡처(assets/mocap.json)를 옮겨 붙여 씀 (아래 「모션캡처」). 파일이 없거나 ?mo=0 이면 예전처럼
//     코드로 만든 스윙 — 배트가 지나갈 길을 정하고, 두 손 · 두 발은 그 자리에 닿게 팔다리를 굽힘(IK)
//   · 왼손잡이: 오른손 선수를 거울에 비춘 것(mirror.scale.x = -1). 계산은 모두 오른손 기준 「선수 공간」에서 함
(function () {
  'use strict';
  const T = THREE;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);

  const loader = new T.GLTFLoader(); loader.setMeshoptDecoder(T.MeshoptDecoder);
  const cache = {};
  function load(url) { return cache[url] || (cache[url] = new Promise((res, rej) => loader.load(url, res, undefined, rej))); }

  // ---------- 등번호 그림 ----------
  function numberCanvas(no, C, w = 256, h = 256) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = String(no), fs = s.length > 1 ? h * 0.78 : h * 0.86;
    g.font = `400 ${fs}px "HR3Game","Arial Black",sans-serif`;
    g.lineJoin = 'round'; g.lineWidth = h * 0.07; g.strokeStyle = C.numberEdge || '#111'; g.strokeText(s, w / 2, h * 0.54, w * 0.96);
    g.fillStyle = C.number || '#fff'; g.fillText(s, w / 2, h * 0.54, w * 0.96);
    return c;
  }
  function numberTexture(no, C, mirrored) {
    const t = new T.CanvasTexture(numberCanvas(no, C)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (mirrored) { t.wrapS = T.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
    return t;
  }

  // ---------- 모델 공간 계산 도우미 (거울이 있어도 틀리지 않게, 모델 기준으로만 계산) ----------
  function relQuat(obj, top, out) { out = out || new T.Quaternion(); out.identity(); let o = obj; const st = []; while (o && o !== top) { st.push(o.quaternion); o = o.parent; } for (let i = st.length - 1; i >= 0; i--) out.multiply(st[i]); return out; }
  const _v = V(0, 0, 0), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion();

  class Player {
    constructor(gltf, o) {
      this.o = o; this.kind = o.kind; this.look = o.look; this.C = o.C;
      this.mirror = new T.Group(); this.root = new T.Group(); this.mirror.add(this.root);
      const model = T.SkeletonUtils.clone(gltf.scene); this.model = model; this.root.add(model);
      this.bones = {}; model.traverse(b => { if (b.isBone) this.bones[b.name] = b; if (b.isSkinnedMesh) { this.skin = b; b.castShadow = true; b.frustumCulled = false; } });
      this.rest = {}; for (const k in this.bones) this.rest[k] = { q: this.bones[k].quaternion.clone(), p: this.bones[k].position.clone() };
      this.clips = gltf.animations; this.mixer = new T.AnimationMixer(model);
      this.decals = [];
      if (this.skin) {
        const m = this.skin.material; m.metalness = 0; m.roughness = 1; m.envMapIntensity = 0.6;
        if (m.metalnessMap) m.metalness = 0.15;
      }
      model.updateMatrixWorld(true);
      this.restPos = {}; for (const k in this.bones) this.restPos[k] = this.mpos(this.bones[k]).clone();
      // 팔다리 길이 (IK)
      const L = (a, b) => this.restPos[a].distanceTo(this.restPos[b]);
      this.len = { ua: L('RightArm', 'RightForeArm'), la: L('RightForeArm', 'RightHand'), ul: L('RightUpLeg', 'RightLeg'), ll: L('RightLeg', 'RightFoot') };
      // 팔꿈치 경첩 축 (12-09 하코: 「스윙 뒤 팔꿈치가 반대로 꺾임」): 위팔 뼈 기준 축. 쉬는 자세에서 팔꿈치 안쪽은 몸 앞(머리 앞쪽)을 봄
      //   → 팔을 굽히면 아래팔이 앞쪽으로 오는 축 = 위팔 방향 × 앞. IK 뒤에 위팔을 제 축으로 돌려 이 축이 굽힌 면과 맞게 함(armIK)
      if (this.bones.headfront && this.bones.Head) {
        const fwd = this.restPos.headfront.clone().sub(this.restPos.Head).setY(0).normalize(); this.hinge = {};
        for (const sd of ['Right', 'Left']) { const u = this.restPos[sd + 'ForeArm'].clone().sub(this.restPos[sd + 'Arm']).normalize(); this.hinge[sd] = u.cross(fwd).normalize().applyQuaternion(relQuat(this.bones[sd + 'Arm'], model).invert()); }
      }
      if (this.look === 'toon') this.makeToon();
      this.setMirror(o.hand === 'L');
      this.setNumber(o.no);
    }
    mpos(obj, out) { out = out || V(0, 0, 0); obj.getWorldPosition(out); return this.model.worldToLocal(out); }
    setMirror(m) { this.mirrored = !!m; this.mirror.scale.x = m ? -1 : 1; for (const d of this.decals) if (d.material.map) { d.material.map.dispose(); d.material.map = numberTexture(this.no, this.C, this.flipNum()); } }
    // 실사 데칼은 만든 그대로면 글자가 거울로 나옴(화면으로 확인: 오른손 30번 → 0Ɛ) → 오른손일 때 뒤집고, 왼손은 몸이 거울이라 그대로. 카툰 판(평면)은 반대
    flipNum() { return this.look === 'toon' ? this.mirrored : !this.mirrored; }
    resetPose() { for (const k in this.bones) { const b = this.bones[k]; b.quaternion.copy(this.rest[k].q); b.position.copy(this.rest[k].p); } this.model.updateMatrixWorld(true); }

    // ----- 등번호 -----
    setNumber(no) {
      this.no = no;
      if (!this.decals.length) this.makeDecals();
      for (const d of this.decals) { if (d.material.map) d.material.map.dispose(); d.material.map = numberTexture(no, this.C, this.flipNum()); d.material.needsUpdate = true; }
    }
    makeDecals() {
      if (this.look === 'toon') return; // 카툰은 makeToon 에서 붙임
      const sk = this.skin; if (!sk) return;
      // 거울(왼손) 상태로 투영하면 글자가 이미 바로 읽혀서 텍스처 뒤집기와 겹침 → 오른손 상태에서 만듦
      const msx = this.mirror.scale.x; this.mirror.scale.x = 1; this.mirror.updateMatrixWorld(true);
      this.resetPose(); sk.updateMatrixWorld(true);
      const spine = this.restPos.Spine01.clone(), spineTop = this.restPos.Spine;
      const places = [{ z: -1, y: lerp(spine.y, spineTop.y, 0.25) - 0.02, w: 0.20, h: 0.2 }];
      places.push({ z: 1, y: lerp(spine.y, spineTop.y, 0.45) - 0.05, x: -0.07, w: 0.085, h: 0.085 });
      const ray = new T.Raycaster();
      // 피부 모델의 꼭짓점 좌표 → 세계 좌표 (뼈가 기본 자세일 때는 모든 꼭짓점이 같은 변환)
      const B0 = new T.Matrix4().multiplyMatrices(sk.skeleton.bones[0].matrixWorld, sk.skeleton.boneInverses[0]);
      const Xw = sk.matrixWorld.clone().multiply(sk.bindMatrixInverse).multiply(B0).multiply(sk.bindMatrix);
      const proxy = new T.Mesh(sk.geometry); proxy.matrixAutoUpdate = false; proxy.matrixWorld.copy(Xw);
      const XwInv = Xw.clone().invert();
      for (const pl of places) {
        // 등(또는 가슴) 표면 찾기: 몸 바깥에서 몸 쪽으로 광선
        const from = this.model.localToWorld(V(pl.x || 0, pl.y, pl.z * 1.2)), to = this.model.localToWorld(V(pl.x || 0, pl.y, 0));
        ray.set(from, to.clone().sub(from).normalize()); ray.far = 2;
        const hit = ray.intersectObject(sk, false)[0]; if (!hit) continue;
        const ori = new T.Euler(); const m4 = new T.Matrix4().lookAt(hit.point, from, V(0, 1, 0).applyQuaternion(this.model.getWorldQuaternion(new T.Quaternion()))); ori.setFromRotationMatrix(m4);
        const geo = new T.DecalGeometry(proxy, hit.point, ori, V(pl.w, pl.h, 0.16));
        if (!geo.attributes.position.count) continue;
        // 세계 좌표 → 피부 모델 좌표, 그리고 가장 가까운 꼭짓점의 뼈 가중치를 복사 → 몸과 같이 움직임
        geo.applyMatrix4(XwInv);
        const sp = sk.geometry.attributes.position, si = sk.geometry.attributes.skinIndex, sw = sk.geometry.attributes.skinWeight;
        const n = geo.attributes.position.count, idx = new Float32Array(n * 4), wts = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          const x = geo.attributes.position.getX(i), y = geo.attributes.position.getY(i), z = geo.attributes.position.getZ(i);
          let best = 0, bd = 1e9; for (let j = 0; j < sp.count; j++) { const dx = sp.getX(j) - x, dy = sp.getY(j) - y, dz = sp.getZ(j) - z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = j; } }
          for (let k = 0; k < 4; k++) { idx[i * 4 + k] = si.getComponent(best, k); wts[i * 4 + k] = sw.getComponent(best, k); }
        }
        geo.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(idx), 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(wts, 4));
        const mat = new T.MeshStandardMaterial({ transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false });
        const dm = new T.SkinnedMesh(geo, mat); dm.bind(sk.skeleton, sk.bindMatrix); dm.frustumCulled = false; dm.renderOrder = 2;
        sk.parent.add(dm); dm.position.copy(sk.position); dm.quaternion.copy(sk.quaternion); dm.scale.copy(sk.scale);
        this.decals.push(dm);
      }
      this.mirror.scale.x = msx; this.mirror.updateMatrixWorld(true);
    }

    // ----- 카툰 몸 (뼈에 도형 붙이기) -----
    makeToon() {
      const C = this.C, grad = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 1; const g = c.getContext('2d'); ['#777', '#aaa', '#e6e6e6', '#fff'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i, 0, 1, 1); }); const t = new T.CanvasTexture(c); t.minFilter = t.magFilter = T.NearestFilter; return t; })();
      const mat = col => new T.MeshToonMaterial({ color: col, gradientMap: grad });
      const edge = new T.MeshBasicMaterial({ color: 0x1a1020, side: T.BackSide });
      this.skin.visible = false;
      const parts = [];
      const add = (boneName, mesh, outline = true) => {
        mesh.castShadow = true; this.bones[boneName].attach(mesh); parts.push(mesh);
        if (outline) { const o = new T.Mesh(mesh.geometry, edge); o.scale.setScalar(1.08); o.position.set(0, 0, 0); mesh.add(o); }
      };
      this.resetPose();
      const P = this.restPos, W = p => this.model.localToWorld(p.clone());
      const seg = (a, b, r, col, bone, r2) => { // a→b 사이 캡슐
        const pa = P[a], pb = P[b], len = pa.distanceTo(pb);
        const g = new T.CapsuleGeometry(r, Math.max(0.01, len - r), 6, 12);
        if (r2) { const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), t = clamp(0.5 - y / len, 0, 1); const s = lerp(1, r2 / r, t); pos.setX(i, pos.getX(i) * s); pos.setZ(i, pos.getZ(i) * s); } g.computeVertexNormals(); }
        const m = new T.Mesh(g, mat(col)); const mid = pa.clone().add(pb).multiplyScalar(0.5);
        m.position.copy(W(mid)); m.quaternion.setFromUnitVectors(V(0, 1, 0), pb.clone().sub(pa).normalize()).premultiply(this.model.getWorldQuaternion(new T.Quaternion()));
        add(bone || a, m); return m;
      };
      // 다리 · 바지
      seg('RightUpLeg', 'RightLeg', 0.1, C.pants, null, 0.08); seg('LeftUpLeg', 'LeftLeg', 0.1, C.pants, null, 0.08);
      seg('RightLeg', 'RightFoot', 0.075, C.pants); seg('LeftLeg', 'LeftFoot', 0.075, C.pants);
      for (const s of ['Right', 'Left']) { const g = new T.BoxGeometry(0.13, 0.09, 0.26, 2, 2, 2); const m = new T.Mesh(g, mat('#151515')); const f = P[s + 'Foot'], to = P[s + 'ToeBase']; m.position.copy(W(V(f.x, 0.05, (f.z + to.z) / 2 + 0.03))); add(s + 'Foot', m); }
      // 몸통 (엉덩이 · 배 · 가슴)
      { const g = new T.SphereGeometry(0.17, 16, 12); g.scale(1.08, 0.72, 0.85); const m = new T.Mesh(g, mat(C.pants)); m.position.copy(W(P.Hips.clone().add(V(0, -0.02, 0)))); add('Hips', m); }
      { const belt = new T.Mesh(new T.CylinderGeometry(0.155, 0.155, 0.035, 18), mat('#111')); belt.scale.z = 0.78; belt.position.copy(W(P.Spine02.clone().add(V(0, -0.03, 0)))); add('Hips', belt, false); }
      { const g = new T.SphereGeometry(0.2, 18, 14); g.scale(1.0, 1.15, 0.8); const m = new T.Mesh(g, mat(C.jersey)); m.position.copy(W(P.Spine01.clone().add(V(0, 0.05, 0)))); add('Spine01', m); this.toonChest = m; }
      // 팔 (반팔 소매는 검정, 아래팔은 피부)
      const skin = '#f2c9a0';
      for (const s of ['Right', 'Left']) { seg(s + 'Arm', s + 'ForeArm', 0.068, C.sleeve); seg(s + 'ForeArm', s + 'Hand', 0.055, skin); const h = new T.Mesh(new T.SphereGeometry(0.062, 12, 10), mat(this.kind === 'batter' ? '#1b1b1b' : skin)); h.position.copy(W(P[s + 'Hand'].clone().add(V(s === 'Right' ? -0.04 : 0.04, -0.04, 0)))); add(s + 'Hand', h); }
      // 머리 (크게) · 얼굴 · 모자/헬멧
      const hc = P.Head.clone().add(V(0, 0.15, 0.0));
      const head = new T.Mesh(new T.SphereGeometry(0.2, 20, 16), mat(skin)); head.position.copy(W(hc)); add('Head', head);
      const eyeM = new T.MeshBasicMaterial({ color: 0x1a1020 });
      for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(0.022, 10, 8), eyeM); e.scale.set(0.8, 1.2, 0.5); e.position.copy(W(hc.clone().add(V(s * 0.07, 0.0, 0.185)))); e.scale.multiplyScalar(1.25); add('Head', e, false); const b = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), new T.MeshBasicMaterial({ color: 0xff8a8a, transparent: true, opacity: .45 })); b.scale.set(1, .6, .3); b.position.copy(W(hc.clone().add(V(s * 0.115, -0.06, 0.165)))); add('Head', b, false); }
      { const g = new T.SphereGeometry(0.215, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55); const hat = new T.Mesh(g, mat(this.kind === 'batter' ? C.helmet : C.jersey)); hat.position.copy(W(hc.clone().add(V(0, 0.01, -0.005)))); add('Head', hat);
        const brim = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.02, 18, 1, false, -Math.PI / 2, Math.PI), mat(this.kind === 'batter' ? C.helmet : '#111')); brim.position.copy(W(hc.clone().add(V(0, 0.05, 0.13)))); add('Head', brim, false);
        if (this.kind === 'batter') { const flap = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), mat(C.helmet)); flap.scale.set(0.5, 1, 1); flap.position.copy(W(hc.clone().add(V(-0.19, -0.04, 0)))); add('Head', flap, false); } }
      // 등번호 (등 · 가슴)
      const mk = (z, sz, y) => { const pl = new T.Mesh(new T.PlaneGeometry(sz, sz), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); pl.position.copy(W(P.Spine01.clone().add(V(0, y, z)))); pl.quaternion.copy(this.model.getWorldQuaternion(new T.Quaternion())); if (z < 0) pl.rotateY(Math.PI); this.bones.Spine01.attach(pl); this.decals.push(pl); return pl; };
      mk(-0.165, 0.2, 0.06); mk(0.165, 0.11, 0.1);
      this.toonParts = parts;
    }

    // ----- 동작 파일 재생 (투구 · 달리기) -----
    play(name, opt = {}) {
      const clip = this.clips.find(c => c.name.includes(name)) || this.clips[0]; if (!clip) return null;
      this.mixer.stopAllAction(); const a = this.mixer.clipAction(clip); a.reset(); a.setLoop(opt.loop ? T.LoopRepeat : T.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = opt.speed || 1; a.play();
      this.action = a; return a;
    }
    stopClip() { this.mixer.stopAllAction(); this.action = null; }

    // ----- 뼈 돌리기 (모델 공간 기준) -----
    rotM(bone, axis, ang) { // 모델 공간 축(axis) 둘레로 ang 만큼 더 돌림
      relQuat(bone.parent, this.model, _q2); _q.setFromAxisAngle(axis, ang);
      _q3.copy(_q2).multiply(bone.quaternion);         // 모델 공간 회전
      _q3.premultiply(_q); bone.quaternion.copy(_q2.invert().multiply(_q3));
    }
    aimBone(bone, from, to) { // bone 을 돌려 from(모델 공간 점)이 to 방향을 보게
      const p = this.mpos(bone); const a = from.clone().sub(p).normalize(), b = to.clone().sub(p).normalize();
      _q.setFromUnitVectors(a, b); relQuat(bone.parent, this.model, _q2); _q3.copy(_q2).multiply(bone.quaternion); _q3.premultiply(_q); bone.quaternion.copy(_q2.invert().multiply(_q3));
      bone.updateMatrixWorld(true);
    }
    ik(upper, lower, end, target, pole, l1, l2, maxR) {
      const A = this.bones[upper], B = this.bones[lower], Cb = this.bones[end];
      const pa = this.mpos(A), pb = this.mpos(B);
      const d = target.clone().sub(pa); const dist = clamp(d.length(), 0.05, (l1 + l2) * (maxR || 0.999)); d.normalize();
      const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
      const pd = pole.clone().sub(pa); pd.sub(d.clone().multiplyScalar(pd.dot(d))).normalize();
      const elbow = pa.clone().addScaledVector(d, l1 * cosA).addScaledVector(pd, l1 * sinA);
      this.aimBone(A, pb, elbow);
      const pc = this.mpos(Cb), tgt = pa.clone().addScaledVector(d, dist);
      this.aimBone(B, pc, tgt);
    }
    // 팔 IK + 팔꿈치 경첩: 사람 팔꿈치는 한쪽으로만 굽음 → 위팔을 제 축으로 돌려(어깨 · 팔꿈치 자리는 그대로) 경첩 축을 굽힌 면에 맞춤
    armIK(sd, target, pole) {
      const A = this.bones[sd + 'Arm'], Fa = this.bones[sd + 'ForeArm'], H = this.bones[sd + 'Hand'];
      // 끝까지 펴지 않음(0.993 = 팔꿈치 약 14°): 사람 팔은 쭉 뻗어도 살짝 굽어 있고, 완전히 펴진 팔은 굽는 면이 정해지지 않음
      this.ik(sd + 'Arm', sd + 'ForeArm', sd + 'Hand', target, pole, this.len.ua, this.len.la, 0.993);
      if (!this.hinge) return;
      // 지금 굽은 면과 위팔 경첩 축 사이 각 (0 = 사람 팔처럼 굽음, 180° = 반대로 꺾임)
      const phiNow = () => {
        this.model.updateMatrixWorld(true);
        const s = this.mpos(A), e = this.mpos(Fa), h = this.mpos(H), u = e.clone().sub(s).normalize(), v = h.clone().sub(e).normalize(), n = u.clone().cross(v);
        if (n.lengthSq() < 1e-8) return null; n.normalize();
        const aw = this.hinge[sd].clone().applyQuaternion(relQuat(A, this.model)); aw.addScaledVector(u, -aw.dot(u)); if (aw.lengthSq() < 1e-8) return null; aw.normalize();
        return { u, bend: Math.acos(clamp(u.dot(v), -1, 1)), phi: Math.atan2(u.dot(aw.clone().cross(n)), aw.dot(n)) };
      };
      let r = phiNow(); if (!r) return;
      // 12-09 몸쪽 공: 거의 편 팔(60° 아래)이 반대로 굽었으면 위팔을 크게 돌리지 말고 팔꿈치를 반대편으로 굽힘 (위팔 방향은 거의 그대로, 굽는 쪽만 바뀜)
      if (Math.abs(r.phi) > Math.PI / 2 && r.bend < 1.05) {
        const s = this.mpos(A), d = target.clone().sub(s).normalize(), pp = pole.clone().sub(s), along = d.clone().multiplyScalar(d.dot(pp));
        this.ik(sd + 'Arm', sd + 'ForeArm', sd + 'Hand', target, s.clone().add(along).sub(pp.sub(along)), this.len.ua, this.len.la, 0.993);
        r = phiNow(); if (!r) return;
      }
      if (Math.abs(r.phi) < 1e-3) return;
      this.rotM(A, r.u, r.phi); A.updateMatrixWorld(true);
      this.aimBone(Fa, this.mpos(H), target);
    }
    setHips(p) { const h = this.bones.Hips; const w = this.model.localToWorld(p.clone()); h.parent.worldToLocal(w); h.position.copy(w); }
    update(dt) { if (this.action) this.mixer.update(dt); if (this.handK) this.bones.LeftHand.scale.setScalar(this.handK); }
  }

  // ======================================================================
  // 배트
  function makeBat(look) {
    const pts = [[0, 0], [0.026, 0.0], [0.027, 0.012], [0.015, 0.025], [0.0135, 0.2], [0.015, 0.32], [0.024, 0.45], [0.032, 0.55], [0.0335, 0.72], [0.031, 0.755], [0, 0.76]].map(p => new T.Vector2(p[0], p[1]));
    const g = new T.LatheGeometry(pts, 20);
    const c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d');
    if (look === 'toon') { x.fillStyle = '#ffcf4a'; x.fillRect(0, 0, 16, 256); x.fillStyle = '#3a2a1a'; x.fillRect(0, 0, 16, 90); x.fillStyle = '#e8402a'; x.fillRect(0, 170, 16, 12); }
    let t;
    if (look !== 'toon') {   // 12-08: 알루미늄 배트 — 손잡이 그립 테이프(나선 줄) · 빨간 띠 · 몸통 글자 · 끝 마개
      const Wc = 256, Hc = 1024, c2 = document.createElement('canvas'); c2.width = Wc; c2.height = Hc; const q = c2.getContext('2d'), Y = y => (1 - y / 0.76) * Hc;
      const gr = q.createLinearGradient(0, 0, Wc, 0); gr.addColorStop(0, '#9aa1ab'); gr.addColorStop(0.3, '#eef1f5'); gr.addColorStop(0.55, '#c3c9d1'); gr.addColorStop(1, '#8d949e'); q.fillStyle = gr; q.fillRect(0, 0, Wc, Hc);
      for (let i = 0; i < 400; i++) { q.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '0,0,0'},.05)`; q.fillRect(Math.random() * Wc, 0, 1, Hc); }   // 솔질 결
      q.fillStyle = '#101114'; q.fillRect(0, Y(0.3), Wc, Hc - Y(0.3));   // 손잡이
      q.save(); q.beginPath(); q.rect(0, Y(0.285), Wc, Y(0.03) - Y(0.285)); q.clip(); q.strokeStyle = 'rgba(255,255,255,.13)'; q.lineWidth = 5; for (let k = -Hc; k < Hc * 2; k += 26) { q.beginPath(); q.moveTo(0, k); q.lineTo(Wc, k + 70); q.stroke(); } q.restore();   // 그립 테이프 나선
      q.fillStyle = '#c8102e'; q.fillRect(0, Y(0.03), Wc, Y(0) - Y(0.03)); q.fillRect(0, Y(0.31), Wc, 10); q.fillRect(0, Y(0.335), Wc, 5); q.fillRect(0, Y(0.735), Wc, 8);
      q.fillStyle = '#101114'; q.fillRect(0, 0, Wc, Y(0.745));   // 끝 마개
      const txt = (u, y, str, sz, fill, st) => { q.save(); q.translate(u * Wc, Y(y)); q.rotate(-Math.PI / 2); q.font = `900 ${sz}px "Russo One","Arial Black",sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; if (st) { q.lineWidth = 6; q.strokeStyle = st; q.strokeText(str, 0, 0); } q.fillStyle = fill; q.fillText(str, 0, 0); q.restore(); };
      txt(0.25, 0.56, 'DY POWER', 66, '#c8102e', '#111'); txt(0.75, 0.55, 'DAEYEON', 52, '#111'); txt(0.75, 0.41, '-10', 34, '#c8102e');
      t = new T.CanvasTexture(c2); t.anisotropy = 4;
      const uv = g.attributes.uv, pos = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, pos.getY(i) / 0.76); uv.needsUpdate = true;   // 길이 기준으로 맞춤
    } else t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const m = look === 'toon' ? new T.MeshToonMaterial({ map: t }) : new T.MeshStandardMaterial({ map: t, metalness: 0.75, roughness: 0.3 });
    const bat = new T.Mesh(g, m); bat.castShadow = true;
    const grp = new T.Group(); grp.add(bat); return grp;
  }
  // 12-08: 타자 헬멧을 새로 씌움 (모델에 구워진 헬멧 질감은 금 간 것처럼 번들거림) — 광택 껍데기 + 챙 + 양쪽 귀덮개 + 숨구멍 + DY 로고
  //   모델 공간 기준으로 만듦: +Z = 얼굴 앞, +Y = 위, 원점 = 머리 가운데
  function makeHelmet(col) {
    const g = new T.Group(), N = 512, c = document.createElement('canvas'); c.width = N; c.height = N / 2; const x = c.getContext('2d');
    x.fillStyle = col || '#121316'; x.fillRect(0, 0, N, N / 2);
    let sd = 5; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.025})`; x.fillRect(r() * N, r() * N / 2, 2, 2); }   // 흠집 · 결
    x.fillStyle = '#c8102e'; x.fillRect(0, N / 2 * 0.86, N, 6);   // 아래 테두리 빨간 줄
    // 앞 로고 (u = 0.25 가 +Z 쪽)
    const lg = (u, sz) => { x.save(); x.translate(u * N, N / 2 * 0.42); x.scale(0.62, 1); x.fillStyle = '#fff'; x.font = `900 ${sz}px "Russo One","Arial Black",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = '#c8102e'; x.strokeText('DY', 0, 0); x.fillText('DY', 0, 0); x.restore(); };
    lg(0.25, 54); lg(0.75, 40);   // 앞 = u 0.25 · 뒤 = 0.75
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const shellM = new T.MeshPhysicalMaterial({ map: tex, roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12 });
    const inner = new T.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.8, side: T.DoubleSide });
    const add = (geo, mat, pos, rot, sc) => { const o = new T.Mesh(geo, mat); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); if (sc) o.scale.set(...sc); o.castShadow = true; g.add(o); return o; };
    const SC = [0.94, 1.0, 1.1], R0 = 0.135;   // 껍데기 (옛 헬멧을 다 덮게 조금 크게)
    const plain = new T.MeshPhysicalMaterial({ color: col || '#121316', roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12 });
    add(new T.SphereGeometry(R0, 40, 22, 0, Math.PI * 2, 0, Math.PI * 0.53), shellM, null, null, SC);
    // 뒤통수 띠 · 양쪽 귀덮개: 껍데기를 아래로 이어 붙임 + 귀 구멍
    add(new T.SphereGeometry(R0 * 1.002, 20, 6, Math.PI * 1.15, Math.PI * 0.7, Math.PI * 0.52, Math.PI * 0.16), plain, null, null, SC);
    for (const ph of [0, Math.PI]) add(new T.SphereGeometry(R0 * 1.003, 16, 8, ph - Math.PI * 0.21, Math.PI * 0.42, Math.PI * 0.52, Math.PI * 0.21), plain, null, null, SC);
    for (const sx of [-1, 1]) add(new T.CircleGeometry(0.012, 14), inner, [sx * R0 * SC[0] * 0.975, -0.04, -0.004], [0, sx * Math.PI / 2, 0]);
    // 챙 (앞으로 살짝 내려감) — 옛 헬멧 챙을 덮게 두껍고 길게
    add(new T.CylinderGeometry(R0 * 1.0, R0 * 1.02, 0.011, 30, 1, false, -Math.PI * 0.36, Math.PI * 0.72), plain, [0, 0.006, 0.014], [0.1, 0, 0], [SC[0] * 1.03, 1, 1.4]);
    // 위 숨구멍 (짙은 타원 4개)
    for (const [a, b] of [[-0.035, 0.03], [0.035, 0.03], [-0.03, -0.035], [0.03, -0.035]]) add(new T.SphereGeometry(0.009, 10, 6), inner, [a, R0 * SC[1] * 0.96, b], null, [1, 0.35, 1.6]);
    return g;
  }
  // 배트 잡은 주먹 (타자 장갑). 배트에 붙임: 배트 축 = y, 손목 쪽 = +z (자세마다 y 축으로 돌려 맞춤)
  // 12-08 하코 「디테일 빠진 곳 전부」: 까만 공 주먹 → 배트를 감싼 배팅 장갑 (손가락 4개가 배트를 휘감고, 엄지가 위를 누르고, 손목에 찍찍이 띠)
  let batGloveTex = null;
  function batGloveMats() {
    if (batGloveTex) return batGloveTex;
    const N = 256, mk = (base, seam) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, N, N);
      let sd = 11; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.04})`; g.fillRect(r() * N, r() * N, 2, 2); }   // 양가죽 결
      if (seam) for (const y of [40, 128, 216]) for (let x = 4; x < N; x += 10) { g.fillStyle = seam; g.fillRect(x, y, 6, 2); }   // 바느질
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
    const strap = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#f4f5f7'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#c8102e'; g.fillRect(0, 0, 256, 7); g.fillRect(0, 57, 256, 7);
      g.fillStyle = '#111'; g.font = '900 30px "Russo One","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [64, 192]) g.fillText('DY', x, 34); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t; })();
    return (batGloveTex = {
      black: new T.MeshStandardMaterial({ map: mk('#1a1b1f', 'rgba(255,255,255,.22)'), roughness: 0.55, metalness: 0.05 }),
      red: new T.MeshStandardMaterial({ map: mk('#b80f29', 'rgba(255,255,255,.3)'), roughness: 0.5 }),
      white: new T.MeshStandardMaterial({ map: mk('#eef0f3', null), roughness: 0.6 }),
      strap: new T.MeshStandardMaterial({ map: strap, roughness: 0.5 }),
    });
  }
  // 배트 잡은 주먹 (타자 장갑). 배트에 붙임: 배트 축 = y, 손목 쪽 = +z (자세마다 y 축으로 돌려 맞춤)
  function makeFist(look) {
    const g = new T.Group();
    if (look === 'toon') {
      const m = new T.MeshToonMaterial({ color: '#1b1b1b' });
      const body = new T.Mesh(new T.SphereGeometry(0.04, 16, 12), m); body.scale.set(0.95, 0.98, 1.08); g.add(body);
      const om = new T.MeshBasicMaterial({ color: '#111', side: T.BackSide }); const o = new T.Mesh(body.geometry, om); o.scale.setScalar(1.12); body.add(o);
      return g;
    }
    const M = batGloveMats(), add = (geo, mat, pos, rot, sc) => { const o = new T.Mesh(geo, mat); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); if (sc) o.scale.set(...sc); o.castShadow = true; g.add(o); return o; };
    const R = 0.0165;   // 손잡이 반지름 + 장갑 두께
    // 손가락 4개: 배트를 휘감는 고리 (손바닥 쪽 +z 는 비워 둠). 새끼손가락이 가장 가늘고 짧음
    const fy = [0.026, 0.009, -0.008, -0.024], ft = [0.0088, 0.0094, 0.009, 0.0078];
    fy.forEach((y, i) => {
      const tube = ft[i], tor = new T.TorusGeometry(R + tube, tube, 8, 20, Math.PI * 1.62);
      const f = add(tor, M.black, [0, y, 0], [Math.PI / 2, 0, Math.PI / 2 + 0.19 * Math.PI]);   // 열린 쪽 = +z (손바닥)
      // 손가락 마디 (가죽 주름) 두 줄
      for (const a of [-0.55, 0.55]) add(new T.TorusGeometry(tube * 1.02, 0.0012, 4, 10), M.black, [Math.sin(Math.PI + a) * (R + tube), y, Math.cos(Math.PI + a) * (R + tube)], [0, Math.PI + a, 0]);
    });
    // 손바닥 + 손등 (배트와 손목 사이, 둥근 덩어리) · 손등 위 빨간 덧댐
    const palm = add(new T.SphereGeometry(0.03, 18, 14), M.black, [0, 0.002, 0.03], null, [0.82, 1.25, 0.95]);
    add(new T.SphereGeometry(0.03, 16, 12, 0, Math.PI, 0, Math.PI), M.red, [-0.006, 0.004, 0.03], [0, -Math.PI / 2, 0], [0.86, 1.18, 0.75]);
    // 엄지: 손가락 위를 비스듬히 덮음
    add(new T.CapsuleGeometry(0.0095, 0.032, 6, 10), M.black, [0.017, 0.03, 0.012], [0.5, 0, -0.95]);
    // 손목 띠 (찍찍이 + DY) · 손목 소매
    add(new T.CylinderGeometry(0.026, 0.028, 0.035, 18), M.black, [0, -0.004, 0.06], [Math.PI / 2, 0, 0], [1.05, 1, 0.9]);
    add(new T.CylinderGeometry(0.0285, 0.0285, 0.016, 20, 1, true), M.strap, [0, -0.004, 0.062], [Math.PI / 2, 0, 0], [1.06, 1, 0.92]).material.side = T.DoubleSide;
    palm.castShadow = true;
    return g;
  }
  // 글러브 (투수 왼손)
  // 투수 글러브 (12-08 하코: 디테일 · 가죽 질감): 손가락 4칸 + 엄지 + 바구니 웹 + 손바닥 주머니 + 가죽 끈 + 손목 띠
  // 로컬 좌표(미터): y = 손가락 방향, z = 손바닥 가로(엄지 = +z), x = 손등(-) ↔ 손바닥(+)
  let gloveTex = null;
  function leatherTex() {
    if (gloveTex) return gloveTex;
    const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
    const b = document.createElement('canvas'); b.width = b.height = N; const h = b.getContext('2d');   // 높낮이(범프)
    g.fillStyle = '#8a4a22'; g.fillRect(0, 0, N, N); h.fillStyle = '#808080'; h.fillRect(0, 0, N, N);
    let sd = 7; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    // 가죽 결: 작은 점 + 굵은 얼룩(길든 자국)
    for (let i = 0; i < 9000; i++) { const x = r() * N, y = r() * N, v = r(); g.fillStyle = `rgba(${v > .5 ? '255,220,180' : '30,12,4'},${0.04 + r() * 0.05})`; g.fillRect(x, y, 2, 2); h.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},.18)`; h.fillRect(x, y, 2, 2); }
    for (let i = 0; i < 40; i++) { const x = r() * N, y = r() * N, rr = 20 + r() * 70, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${r() > .5 ? '40,16,4' : '200,140,80'},.16)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
    // 주름 선
    for (let i = 0; i < 60; i++) { const x = r() * N, y = r() * N, l = 10 + r() * 40, a = r() * Math.PI; g.strokeStyle = 'rgba(35,14,4,.22)'; h.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = h.lineWidth = 1; for (const k of [g, h]) { k.beginPath(); k.moveTo(x, y); k.quadraticCurveTo(x + Math.cos(a) * l * .5 + 4, y + Math.sin(a) * l * .5 - 4, x + Math.cos(a) * l, y + Math.sin(a) * l); k.stroke(); } }
    // 바느질 (점선 두 줄)
    for (const yy of [24, N - 24]) for (let x = 6; x < N; x += 14) { g.fillStyle = '#e8d6b0'; g.fillRect(x, yy, 8, 2); h.fillStyle = '#fff'; h.fillRect(x, yy, 8, 2); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    const bt = new T.CanvasTexture(b); bt.wrapS = bt.wrapT = T.RepeatWrapping;
    return (gloveTex = { map: t, bump: bt });
  }
  function webTex() {   // 바구니 웹 (엮은 가죽)
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
    g.fillStyle = '#2a1408'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const o = (i + j) % 2; g.fillStyle = o ? '#9a5628' : '#7c4019'; const x = i * 16, y = j * 16; if (o) g.fillRect(x + 1, y + 3, 14, 10); else g.fillRect(x + 3, y + 1, 10, 14); g.fillStyle = 'rgba(255,230,190,.15)'; g.fillRect(x + 3, y + 3, 4, 2); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  // 12-08 하코 「장갑 같다 → 진짜 야구 글러브처럼」: 힉스필드로 만든 글러브 사진 → 3D 모델(assets/glove.glb)
  //   모델 좌표: 손가락 = +Y, 주머니(손바닥 쪽) = +Z, 엄지 · 웹 = -X  →  손 뼈 쪽 규칙(손가락 +y, 주머니 +x, 엄지 +z)으로 돌려 맞춤
  let gloveSrc = null;
  function setGlove(gltf) { gloveSrc = gltf || null; }
  function glbGlove(G) {
    const g = new T.Group(), m = G.scene.clone(true);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; if (o.material) { o.material = o.material.clone(); o.material.roughness = 0.58; o.material.metalness = 0; } } });
    const piv = new T.Group(); piv.add(m); piv.rotation.y = Math.PI / 2 + GLOVE.yaw;
    const b = new T.Box3().setFromObject(piv), sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
    const k = GLOVE.h / sz.y; piv.scale.setScalar(k);
    piv.position.set(-c.x * k + GLOVE.x, -b.min.y * k + GLOVE.y, -c.z * k + GLOVE.z);
    g.add(piv); return g;
  }
  // 손 뼈 공간(m): 높이 h, 손목 끝이 y, 주머니 쪽으로 x, 엄지 쪽으로 z 만큼 옮김
  const HELM = { x: 0.003, y: 0.112, z: 0.0, s: 1 };   // 헬멧 자리 (머리 뼈 + 모델 공간 m)
  const GLOVE = { h: 0.27, y: -0.075, x: 0.012, z: 0.012, yaw: 0 };
  function makeGlove(look) {
    if (gloveSrc && look !== 'toon') return glbGlove(gloveSrc);
    const g = new T.Group();
    if (look === 'toon') {
      const m = new T.MeshToonMaterial({ color: '#a0552a' });
      const palm = new T.Mesh(new T.SphereGeometry(0.1, 14, 10), m); palm.scale.set(0.45, 1.25, 1.0); palm.castShadow = true; g.add(palm);
      const th = new T.Mesh(new T.CapsuleGeometry(0.03, 0.08, 4, 8), m); th.position.set(0.02, -0.02, 0.09); th.rotation.x = 0.6; g.add(th);
      return g;
    }
    const L = leatherTex();
    const m = new T.MeshStandardMaterial({ map: L.map, bumpMap: L.bump, bumpScale: 1.2, roughness: 0.62, color: 0xffffff });
    const dark = new T.MeshStandardMaterial({ map: L.map, bumpMap: L.bump, bumpScale: 1.0, roughness: 0.7, color: 0x6a4a3a });   // 손바닥 주머니 안 (조금 어둡게)
    const lace = new T.MeshStandardMaterial({ color: 0x4a2612, roughness: 0.55 });
    const add = (geo, mat, pos, rot, sc) => { const o = new T.Mesh(geo, mat); o.position.set(...pos); if (rot) o.rotation.set(...rot); if (sc) o.scale.set(...sc); o.castShadow = true; g.add(o); return o; };
    // 손등 판 + 손바닥 주머니 (반쪽 공을 납작하게)
    add(new T.SphereGeometry(0.1, 24, 16), m, [-0.006, 0.035, -0.005], null, [0.22, 0.6, 0.7]);   // 손등 판은 손바닥 부분만 (손가락 칸은 따로 보이게)
    add(new T.SphereGeometry(0.1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), dark, [0.012, 0.07, -0.005], [0, 0, -Math.PI / 2], [0.5, 0.3, 0.72]);
    // 손가락 4칸 (검지 쪽이 +z, 끝은 손바닥 쪽으로 살짝 굽음)
    const fl = [0.16, 0.175, 0.165, 0.145];
    fl.forEach((len, i) => {
      const z = 0.033 - i * 0.022, r = 0.0145;
      const f = add(new T.CapsuleGeometry(r, len - 2 * r, 6, 12), m, [0.004 + 0.012 * Math.sin(0.18), 0.03 + len / 2, z], [0, 0, 0.12], [0.78, 1, 1]);
      // 손가락 끝 가죽 끈 (고리 4개)
      for (let k = 0; k < 4; k++) { const ly = 0.03 + len * (0.55 + k * 0.13); add(new T.TorusGeometry(0.0125, 0.0028, 6, 14, Math.PI * 1.2), lace, [0.006 + (ly - 0.03) * 0.11, ly, z], [Math.PI / 2, 0, 0.12 + (k % 2 ? 0.25 : -0.25)]); }
    });
    // 손가락 사이 끈 (위쪽 묶음)
    for (let i = 0; i < 3; i++) add(new T.CylinderGeometry(0.0032, 0.0032, 0.03, 6), lace, [0.024, 0.19 - i * 0.004, 0.022 - i * 0.022], [Math.PI / 2, 0, 0]);
    // 엄지 칸 + 바구니 웹
    add(new T.CapsuleGeometry(0.017, 0.1, 6, 12), m, [0.012, 0.05, 0.078], [0.42, 0, 0.1], [0.8, 1, 1]);
    const web = add(new T.PlaneGeometry(0.055, 0.075), new T.MeshStandardMaterial({ map: webTex(), roughness: 0.7, side: T.DoubleSide }), [0.016, 0.125, 0.058], [0, Math.PI / 2, 0.25]);
    web.castShadow = false;
    for (const yy of [0.088, 0.162]) add(new T.CylinderGeometry(0.0035, 0.0035, 0.06, 6), lace, [0.017, yy, 0.058], [Math.PI / 2, 0, 0]);
    // 손바닥 아래 받침(힐) + 손목 띠 + 로고 패치
    add(new T.CapsuleGeometry(0.03, 0.06, 6, 12), m, [0.004, 0.0, 0.0], [Math.PI / 2, 0, 0], [0.75, 1, 1]);
    add(new T.CylinderGeometry(0.044, 0.042, 0.06, 18), dark, [-0.004, -0.045, -0.004], null, [0.95, 1, 1.1]);   // 손목 띠 (손목 살을 가림)
    const pc = document.createElement('canvas'); pc.width = 128; pc.height = 64; const pg = pc.getContext('2d');
    pg.fillStyle = '#111'; pg.fillRect(0, 0, 128, 64); pg.strokeStyle = '#c8102e'; pg.lineWidth = 4; pg.strokeRect(4, 4, 120, 56); pg.fillStyle = '#fff'; pg.font = '900 34px "Russo One",Arial Black,sans-serif'; pg.textAlign = 'center'; pg.textBaseline = 'middle'; pg.fillText('DY', 64, 34);
    const pt = new T.CanvasTexture(pc); pt.colorSpace = T.SRGBColorSpace;
    add(new T.PlaneGeometry(0.045, 0.022), new T.MeshStandardMaterial({ map: pt, roughness: 0.5 }), [-0.044, -0.045, -0.004], [0, Math.PI / 2, Math.PI], [-1, 1, 1]);
    return g;
  }

  // ======================================================================
  // 12-09 모션캡처 (Mixamo 「Baseball Idle」·「Baseball Strike」, 부장님 Adobe 계정으로 받음 → dev/make_mocap.mjs → assets/mocap.json)
  //   · 파일: 뼈마다 「T 자세 → 그 장면」 세계 회전(Δ) + 몇몇 뼈 위치 + 두 손으로 계산한 배트 (모두 모델 공간: +X 투수, +Z 홈, Y 위)
  //   · 옮겨 붙이기(리타깃): 우리 뼈 세계 회전 = Δ · fix · 우리 쉬는 자세. fix = 우리 뼈 방향을 Mixamo 쉬는 자세 뼈 방향으로 맞춤 (A 자세 ↔ T 자세 차이)
  //   · 발은 IK 로 땅에 붙이고, 팔은 배트 손잡이에 IK (팔꿈치 방향은 모션캡처 팔꿈치). 맞는 순간 근처만 배트를 조준점으로 살짝 끌어옴
  let MO = null;
  const MO_CHILD = { Hips: 'Spine02', Spine02: 'Spine01', Spine01: 'Spine', Spine: 'neck', neck: 'Head', Head: 'head_end', LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase' };
  function setMocap(d) { MO = d && d.clips && d.clips.swing ? d : null; }
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ======================================================================
  // 타자 (오른손 기준 「선수 공간」: +Z = 홈플레이트 쪽, +X = 투수 쪽, +Y = 위, 원점 = 두 발 가운데)
  class Batter extends Player {
    constructor(gltf, o) {
      super(gltf, Object.assign({ kind: 'batter' }, o));
      this.bat = makeBat(this.look); this.mirror.add(this.bat);
      this.batLen = 0.76; this.sweet = 0.6;
      // 손가락 뼈가 없어서 쫙 편 손 그대로는 배트를 못 쥠 → 타격 중엔 손을 접어 숨기고 배트에 붙은 주먹 장갑을 보여 줌
      this.gTop = 0.13; this.gBot = 0.052;   // 손잡이 끝에서 윗손 · 아랫손 주먹 가운데까지 (m)
      this.fistT = makeFist(this.look); this.fistT.position.y = this.gTop; this.bat.add(this.fistT);
      this.fistB = makeFist(this.look); this.fistB.position.y = this.gBot; this.bat.add(this.fistB);
      this.gripOn(true);
      if (this.look !== 'toon') {   // 새 헬멧: 쉬는 자세에서 머리 가운데에 맞춰 붙임
        this.resetPose(); this.model.updateMatrixWorld(true);
        const hm = makeHelmet(this.C && this.C.helmet), hc = this.restPos.Head.clone().add(V(HELM.x, HELM.y, HELM.z));
        hm.position.copy(this.model.localToWorld(hc)); hm.quaternion.copy(this.model.getWorldQuaternion(new T.Quaternion()));
        const ws = new T.Vector3(); this.model.getWorldScale(ws); hm.scale.set(HELM.s * Math.sign(ws.x || 1), HELM.s, HELM.s);
        this.bones.Head.attach(hm); this.helmet = hm;
      }
      this.state = 'stance'; this.t = 0; this.idleT = 0;
      this.look3 = null;   // 바라볼 점 (모델 공간)
      this.place();
    }
    gripOn(on) {
      if (this.grip === on) return; this.grip = on;
      const k = on ? 0.02 : 1; for (const n of ['RightHand', 'LeftHand']) this.bones[n].scale.setScalar(k);
      this.fistT.visible = this.fistB.visible = on;
    }
    place() { const b = this.box || { x: 0, z: 0 }; this.root.position.set(-0.80 + b.x, 0, 0.02 + b.z); this.root.rotation.set(0, Math.PI / 2, 0); this.root.updateMatrixWorld(true); }
    toModel(w) { return this.model.worldToLocal(w.clone()); }
    // 배트 열쇠 장면들 (K = 손잡이 끝, D = 배트 방향)
    // 12-08 하코 「메이저리거 · 스윙 교육 영상처럼」: 타격 교본의 6단계
    //   ① 준비(무릎 굽히고 엉덩이 뒤로 접은 운동 자세) ② 로드(앞다리 들고 엉덩이 · 어깨를 포수 쪽으로 꼼)
    //   ③ 스트라이드(앞발 착지, 손은 뒤에 남김 = 꼬임) ④ 발사(엉덩이 먼저 열림, 배트 헤드는 위로, 뒷꿈치 듦)
    //   ⑤ 슬롯 → 컨택(뒷팔꿈치 옆구리, 앞다리 버팀, 뒷무릎 앞으로, 뒷어깨 내려감, 머리는 맞는 점)
    //   ⑥ 익스텐션 → 피니시(두 팔 쭉, 배트가 앞어깨 위로 감기고 가슴이 투수 쪽, 뒷발은 발끝)
    //   hx 엉덩이 앞뒤 · fx 앞발 자리 · fl 앞발 든 높이 · bh 뒷발 뒤꿈치 듦 · kb 뒷무릎 앞으로 · tilt 뒷어깨 내림
    keys(Cm) {
      const D = (x, y, z) => V(x, y, z).normalize();
      const k = {
        stance: { K: V(-0.10, 1.02, 0.18), D: D(-0.40, 0.88, -0.25), hip: 0, chest: -0.12, drop: 0.11, lean: 0.34, hx: 0, fx: 0.27, fl: 0, bh: 0, kb: 0, tilt: 0.02 },
        coil: { K: V(-0.21, 1.06, 0.12), D: D(-0.40, 0.86, -0.34), hip: -0.24, chest: -0.48, drop: 0.08, lean: 0.30, hx: -0.07, fx: 0.18, fl: 0.15, bh: 0, kb: 0, tilt: -0.02 },
        land: { K: V(-0.21, 1.03, 0.12), D: D(-0.44, 0.82, -0.36), hip: -0.06, chest: -0.44, drop: 0.14, lean: 0.33, hx: -0.01, fx: 0.40, fl: 0, bh: 0, kb: 0.05, tilt: 0.05 },
        launch: { K: V(-0.13, 0.98, 0.22), D: D(-0.58, 0.68, -0.45), hip: 0.42, chest: -0.18, drop: 0.14, lean: 0.31, hx: 0.02, fx: 0.40, fl: 0, bh: 0.3, kb: 0.3, tilt: 0.16 },
        slot: { K: V(-0.03, 0.92, 0.33), D: D(-0.86, 0.36, -0.24), hip: 0.78, chest: 0.18, drop: 0.16, lean: 0.29, hx: 0.02, fx: 0.40, fl: 0, bh: 0.6, kb: 0.6, tilt: 0.3 },
        finish: { K: V(0.02, 1.30, -0.05), D: D(-0.55, -0.08, -0.83), hip: 1.55, chest: 2.0, drop: 0.09, lean: 0.12, hx: 0.06, fx: 0.40, fl: 0, bh: 1, kb: 1, tilt: 0.04 },
      };
      k.load = k.land;
      // 맞는 순간: 스윗 스폿이 C 에 오게
      const C = Cm || V(0.25, 0.75, 0.85);
      const al = clamp(C.x * 1.25 + 0.05, -0.55, 0.95);
      const hh = clamp(0.62 + C.y * 0.33, 0.74, 1.0);
      const sb = clamp((C.y - hh) / this.sweet, -0.75, 0.35), cb = Math.sqrt(1 - sb * sb);
      const D3 = V(Math.sin(al) * cb, sb, Math.cos(al) * cb).normalize();
      // 낮은 공은 뒷어깨를 더 내리고 무릎을 더 굽힘
      const low = clamp((0.75 - C.y) / 0.35, -0.6, 1);
      k.contact = { K: C.clone().addScaledVector(D3, -this.sweet), D: D3, hip: 1.05, chest: 0.62, drop: 0.16 + 0.04 * low, lean: 0.27 + 0.05 * low, hx: 0.01, fx: 0.40, fl: 0, bh: 0.85, kb: 0.85, tilt: 0.34 + 0.12 * low };
      const al4 = al + 1.05; const D4 = V(Math.sin(al4) * 0.95, 0.12, Math.cos(al4) * 0.95).normalize();
      k.ext = { K: k.contact.K.clone().add(V(0.14, 0.05, -0.06)), D: D4, hip: 1.32, chest: 1.15, drop: 0.13, lean: 0.22, hx: 0.03, fx: 0.40, fl: 0, bh: 1, kb: 1, tilt: 0.22 };
      return k;
    }
    // 두 장면 사이 섞기
    mix(a, b, t) {
      const q = new T.Quaternion().setFromUnitVectors(a.D, b.D), qi = new T.Quaternion().slerp(q, t);
      const o = { K: a.K.clone().lerp(b.K, t), D: a.D.clone().applyQuaternion(qi).normalize() };
      for (const n in a) if (typeof a[n] === 'number') o[n] = lerp(a[n], b[n] != null ? b[n] : a[n], t);
      return o;
    }
    // 여러 장면을 시간표대로 (seq: [[시간, 장면, 섞는 모양]...])
    seq(list, s) {
      for (let i = 1; i < list.length; i++) if (s <= list[i][0] || i === list.length - 1) {
        const [t0, a] = list[i - 1], [t1, b, f] = list[i]; const u = clamp((s - t0) / Math.max(1e-4, t1 - t0), 0, 1);
        return this.mix(a, b, f ? f(u) : u);
      }
    }
    // 장면 정하기: st = 'stance'|'load'|'swing'|'take'|'trot', s = 시간
    pose(st, s, Cm) {
      if (this.moInit() && st !== 'trot') return this.moPose(st, s, Cm);
      const k = this.keys(Cm || this.contactM);
      let p;
      if (st === 'stance') { const w = Math.sin(this.idleT * 2.2) * 0.012; p = this.mix(k.stance, k.stance, 0); p.K.y += w; p.D.applyAxisAngle(V(0, 0, 1), Math.sin(this.idleT * 1.6) * 0.06); }
      else if (st === 'load') p = this.seq([[0, k.stance], [0.3, k.coil, ease], [0.55, k.land, ease]], s);   // 다리 들고 꼬았다가 → 앞발 착지
      else if (st === 'take') p = this.mix(k.land, k.stance, ease(clamp(s / 0.5, 0, 1)));
      else if (st === 'swing') {
        const L = this.lag;   // 맞는 순간 = 누르고 lag 초 뒤
        p = this.seq([[0, k.land], [L * 0.35, k.launch, ease], [L * 0.7, k.slot], [L, k.contact], [L + 0.05, k.ext], [L + 0.42, k.finish, ease]], s);
      }
      else p = this.mix(k.stance, k.stance, 0);
      this.applyPose(p);
    }
    applyPose(p) {
      this.resetPose();
      const B = this.bones, up = V(0, 1, 0), side = V(1, 0, 0);
      // 엉덩이: 낮추고 · 앞발 쪽으로 무게 옮기고 · 돌리기
      const hp = this.restPos.Hips.clone(); hp.y -= p.drop; hp.x += p.hx; hp.z -= p.lean * 0.12; this.setHips(hp);   // 엉덩이를 뒤로 접음
      this.rotM(B.Hips, up, p.hip);
      const la = p.hip * 0.35; this.rotM(B.Hips, V(Math.cos(la), 0, -Math.sin(la)), p.lean * 0.5);   // 앞으로 숙임은 홈플레이트 쪽 유지 (투수 쪽으로 쏠리면 「덤빔」)
      this.model.updateMatrixWorld(true);
      // 허리 · 가슴 비틀기
      const dc = (p.chest - p.hip) / 3;
      for (const n of ['Spine02', 'Spine01', 'Spine']) { this.rotM(B[n], up, dc); }
      const ax = V(Math.cos(p.chest * 0.35), 0, -Math.sin(p.chest * 0.35));
      this.rotM(B.Spine02, ax, p.lean * 0.5);
      // 뒷어깨 내림 (몸통 옆으로 기울임: 앞어깨 위 · 뒷어깨 아래)
      this.rotM(B.Spine01, V(Math.sin(p.chest), 0, Math.cos(p.chest)), p.tilt);
      this.model.updateMatrixWorld(true);
      // 머리: 공(또는 투수)을 봄
      const look = this.look3 || V(18, 1.5, 0.8);
      { const hd = B.Head, hpz = this.mpos(hd), f = this.mpos(B.headfront); const want = look.clone(); const cur = f.clone().sub(hpz).normalize(), tgt = want.sub(hpz).normalize(); const q = new T.Quaternion().setFromUnitVectors(cur, tgt); const qn = new T.Quaternion().slerp(q, 0.75); const ang = 2 * Math.acos(clamp(qn.w, -1, 1)); const axis = V(qn.x, qn.y, qn.z); if (axis.lengthSq() > 1e-8 && ang > 1e-4) { axis.normalize(); this.rotM(B.neck, axis, ang * 0.45); this.model.updateMatrixWorld(true); this.rotM(hd, axis, ang * 0.55); } }
      this.model.updateMatrixWorld(true);
      // 다리 (발은 땅에)
      const ff = V(p.fx, 0, 0.02 + 0.06 * clamp((p.fx - 0.27) / 0.13, 0, 1)), bf = V(-0.30, 0, 0.0);
      const fT = this.restPos.LeftFoot.clone(); fT.x = ff.x; fT.z = ff.z; fT.y = this.restPos.LeftFoot.y + p.fl;
      const bT = this.restPos.RightFoot.clone(); bT.x = bf.x + 0.09 * p.kb; bT.z = bf.z; bT.y = this.restPos.RightFoot.y + 0.045 * p.bh;
      // 앞무릎: 들 때는 안쪽(포수 쪽)으로 감기고, 착지 뒤엔 버팀 · 뒷무릎: 돌면서 투수 쪽으로 「벌레 밟기」
      this.ik('LeftUpLeg', 'LeftLeg', 'LeftFoot', fT, fT.clone().add(V(0.25 - p.fl * 2.5, 0.4, 0.6)), this.len.ul, this.len.ll);
      this.ik('RightUpLeg', 'RightLeg', 'RightFoot', bT, bT.clone().add(V(-0.1 + 0.75 * p.kb, 0.4, 0.7 * (1 - 0.55 * p.kb))), this.len.ul, this.len.ll);
      // 발 방향 (앞발 = 투수 쪽으로 조금 열림, 뒷발은 돌면서 발끝으로 섬)
      this.rotM(B.LeftFoot, up, -0.2 + p.hip * 0.22);
      const ya = p.hip * 0.65 + 0.4 * p.kb; this.rotM(B.RightFoot, up, ya);
      this.rotM(B.RightFoot, V(Math.cos(ya), 0, -Math.sin(ya)), 0.55 * p.bh);
      this.model.updateMatrixWorld(true);
      this.placeBat(p);
    }
    // 배트(p.K 손잡이 끝 · p.D 방향)를 잡을 때 두 손목이 올 자리
    gripW(p) {
      const B = this.bones, top = p.K.clone().addScaledVector(p.D, this.gTop), bot = p.K.clone().addScaledVector(p.D, this.gBot);
      const perp = v => { v.addScaledVector(p.D, -v.dot(p.D)); return v.lengthSq() > 1e-8 ? v.normalize() : V(0, -1, 0); };
      const uR = perp(this.mpos(B.RightArm).sub(top).add(V(0, -0.25, 0))), uL = perp(this.mpos(B.LeftArm).sub(bot).add(V(0, -0.25, 0)));
      const WO = 0.062; return { wR: top.clone().addScaledVector(uR, WO), wL: bot.clone().addScaledVector(uL, WO) };
    }
    // 팔: 두 주먹이 배트 손잡이를 감싸고, 손목은 주먹 뒤(어깨 쪽)에 오게. poleR/poleL = 팔꿈치가 향할 점 (없으면 기본)
    placeBat(p, poleR, poleL) {
      const B = this.bones;
      this.gripOn(true);
      const { wR, wL } = this.gripW(p);
      this.armIK('Right', wR, poleR || wR.clone().add(V(-0.25, -0.55, -0.25)));
      this.armIK('Left', wL, poleL || wL.clone().add(V(0.3, -0.5, 0.15)));
      this.model.updateMatrixWorld(true);
      // 손이 못 닿았으면 배트를 손 쪽으로 당겨 붙임
      const rh = this.mpos(B.RightHand), lh = this.mpos(B.LeftHand);
      const Kfix = p.K.clone().add(rh.clone().sub(wR).add(lh.clone().sub(wL)).multiplyScalar(0.5));
      // 배트 놓기 (모델 공간 → 거울 공간)
      const kw = this.model.localToWorld(Kfix.clone()), tipw = this.model.localToWorld(Kfix.clone().add(p.D));
      this.mirror.worldToLocal(kw); this.mirror.worldToLocal(tipw);
      this.bat.position.copy(kw); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), tipw.sub(kw).normalize());
      this.bat.updateMatrixWorld(true);
      // 주먹을 배트 축으로 돌려 손목(실제 손 뼈 위치) 쪽을 보게
      for (const [f, hb] of [[this.fistT, B.RightHand], [this.fistB, B.LeftHand]]) {
        const c = f.getWorldPosition(V(0, 0, 0)), h = hb.getWorldPosition(V(0, 0, 0));
        this.bat.worldToLocal(c); this.bat.worldToLocal(h); const d = h.sub(c);
        f.rotation.set(0, Math.atan2(d.x, d.z), 0);
      }
      this.cur = p;
    }
    // ----- 모션캡처 -----
    moInit() {
      if (this.mo !== undefined) return this.mo;
      if (!MO || /[?&]mo=0/.test(location.search)) return (this.mo = null);
      this.resetPose(); this.model.updateMatrixWorld(true);
      const P = this.restPos, fix = {}, rest = {}, par = {};
      for (const b of MO.bones) {
        let c = MO_CHILD[b], a = b; if (!c) { a = this.bones[b].parent.name; c = b; }   // 끝 뼈(손 · 발끝)는 부모 뼈 방향을 그대로
        const td = P[c].clone().sub(P[a]).normalize(), sd = V(...MO.restDir[c === b ? a : b] || MO.restDir[b]).normalize();
        fix[b] = new T.Quaternion().setFromUnitVectors(td, sd);
        rest[b] = relQuat(this.bones[b], this.model, new T.Quaternion());
        par[b] = this.bones[b].parent.name;
      }
      const s = P.Hips.y / MO.hipH;
      const S = (MO.clips.swing.bat || []).map(f => V(f[6], f[7], f[8]));
      // 맞는 순간 = 배트가 투수 쪽 방향과 직각(D.x = 0)이 되는 때 (0.9~1.4초 사이, 뒤 → 앞으로 넘어가는 순간)
      let ct = 1.17; for (let i = 28; i < Math.min(S.length - 1, 42); i++) if (S[i].x < 0 && S[i + 1].x >= 0) { ct = (i + S[i].x / (S[i].x - S[i + 1].x)) / MO.fps; break; }
      this.mo = { fix, rest, par, s, o: V(...MO.clips.idle.o), O: V(-0.015, 0, 0.01), ct, land: 0.93, fin: 1.43 };
      this.mo.c0 = this.moSample('swing', ct);   // 맞는 순간 장면 (조준 계산용, 한 번만)
      this.mo.dct = V(0, 0, 0); this.moApply(this.mo.c0, null, 0); this.mo.dct = this._dl.clone(); this.resetPose();   // 맞는 순간 배트 옮긴 만큼
      return this.mo;
    }
    // 동작 한 장면 꺼내기 (clip, 초) → { q: [Δ...], p: {뼈: 위치}, gR, gL, D }  — 위치는 우리 몸 크기로 줄이고 두 발 가운데를 맞춤
    moSample(name, t, loop) {
      const c = MO.clips[name], m = this.mo, n = c.n, ft = t * MO.fps;
      let i0 = Math.floor(ft), a = ft - i0, i1 = i0 + 1;
      if (loop) { i0 = ((i0 % (n - 1)) + (n - 1)) % (n - 1); i1 = i0 + 1; } else { if (i0 >= n - 1) { i0 = n - 1; i1 = n - 1; a = 0; } if (i0 < 0) { i0 = i1 = 0; a = 0; } }
      const q = [], qa = c.q[i0], qb = c.q[i1];
      for (let j = 0; j < MO.bones.length; j++) { const A = new T.Quaternion(qa[j * 4], qa[j * 4 + 1], qa[j * 4 + 2], qa[j * 4 + 3]), B2 = new T.Quaternion(qb[j * 4], qb[j * 4 + 1], qb[j * 4 + 2], qb[j * 4 + 3]); q.push(A.slerp(B2, a)); }
      const pos = (arr, k) => V(lerp(c[arr][i0][k], c[arr][i1][k], a), lerp(c[arr][i0][k + 1], c[arr][i1][k + 1], a), lerp(c[arr][i0][k + 2], c[arr][i1][k + 2], a));
      const sc = v => v.sub(m.o).multiplyScalar(m.s).add(m.O);
      const p = {}; MO.pts.forEach((b, k) => { p[b] = sc(pos('p', k * 3)); });
      return { q, p, gR: sc(pos('bat', 0)), gL: sc(pos('bat', 3)), D: pos('bat', 6).normalize() };
    }
    moBlend(A, B2, w) {
      if (w <= 0) return A; if (w >= 1) return B2;
      const o = { q: A.q.map((q, j) => q.clone().slerp(B2.q[j], w)), p: {} };
      for (const k in A.p) o.p[k] = A.p[k].clone().lerp(B2.p[k], w);
      o.gR = A.gR.clone().lerp(B2.gR, w); o.gL = A.gL.clone().lerp(B2.gL, w); o.D = A.D.clone().lerp(B2.D, w).normalize();
      return o;
    }
    // 꺼낸 장면을 몸에 입힘. aim = { K, D, w } (맞는 순간 배트를 끌어올 자리 · 세기), lookW = 공 바라보기 세기
    moApply(f, aim, lookW) {
      const m = this.mo, B = this.bones, W = {};
      this.resetPose();
      this.setHips(f.p.Hips); this.model.updateMatrixWorld(true);
      MO.bones.forEach((b, j) => {
        const w = f.q[j].clone().multiply(m.fix[b]).multiply(m.rest[b]); W[b] = w;
        const pw = W[m.par[b]] ? W[m.par[b]].clone() : relQuat(B[b].parent, this.model, new T.Quaternion());
        B[b].quaternion.copy(pw.invert().multiply(w));
      });
      this.model.updateMatrixWorld(true);
      // 다리: 발은 모션캡처 발 자리에 (몸 크기 차이로 생기는 미끄러짐 · 떠 있음 없앰), 무릎 방향도 모션캡처대로
      const legs = () => { for (const sd of ['Left', 'Right']) {
        const ft = f.p[sd + 'Foot'], kn = f.p[sd + 'Leg'], hp = this.mpos(B[sd + 'UpLeg']);
        const pole = kn.clone().add(kn.clone().sub(hp.clone().add(ft).multiplyScalar(0.5)).multiplyScalar(2));
        this.ik(sd + 'UpLeg', sd + 'Leg', sd + 'Foot', ft, pole, this.len.ul, this.len.ll);
        this.model.updateMatrixWorld(true);
        const lw = relQuat(B[sd + 'Leg'], this.model, new T.Quaternion()); B[sd + 'Foot'].quaternion.copy(lw.invert().multiply(W[sd + 'Foot']));
      } };
      legs();
      if (aim && (aim.low || aim.high)) { this.rotM(B.Spine02, V(0, 0, 1), aim.low * 0.9 - aim.high * 0.5); this.rotM(B.Spine02, V(1, 0, 0), aim.low * 0.35); }
      this.model.updateMatrixWorld(true);
      // 머리: 공(또는 투수)을 조금 더 봄
      if (lookW > 0) {
        const look = this.look3 || V(18, 1.5, 0.8), hd = B.Head, hpz = this.mpos(hd), fr = this.mpos(B.headfront);
        const q = new T.Quaternion().setFromUnitVectors(fr.sub(hpz).normalize(), look.clone().sub(hpz).normalize()); const qn = new T.Quaternion().slerp(q, lookW);
        const ang = 2 * Math.acos(clamp(qn.w, -1, 1)), axis = V(qn.x, qn.y, qn.z);
        if (axis.lengthSq() > 1e-8 && ang > 1e-4) { axis.normalize(); this.rotM(B.neck, axis, ang * 0.45); this.model.updateMatrixWorld(true); this.rotM(hd, axis, ang * 0.55); this.model.updateMatrixWorld(true); }
      }
      // 배트: 두 손 잡은 자리에서 (아랫손 = 손잡이 끝 쪽)
      let D = f.D.clone(), K = f.gL.clone().addScaledVector(D, -this.gBot);
      // 12-09 팔꿈치: 배트를 모션캡처 손 자리(어른 몸 크기)가 아니라 우리 몸 팔이 모션캡처 각도로 뻗은 손 자리에 둠
      //   → 팔꿈치 각도가 모션캡처와 거의 같음 (맞은 뒤 팔을 쭉 뻗는 「익스텐션」이 살아남). 맞는 순간 조준은 그대로(mo.dct 로 빼 줌)
      { const g = this.gripW({ K, D }), fk = this.mpos(B.RightHand).add(this.mpos(B.LeftHand)).multiplyScalar(0.5); this._dl = fk.sub(g.wR.add(g.wL).multiplyScalar(0.5)); K.add(aim && aim.w > 0 ? this._dl.clone().lerp(this.mo.dct, aim.w) : this._dl); }
      if (aim && aim.w > 0) {
        const qa = new T.Quaternion().setFromUnitVectors(aim.D0, aim.D), qw = new T.Quaternion().slerp(qa, aim.w);
        D.applyQuaternion(qw).normalize(); K.addScaledVector(aim.dK, aim.w);
      }
      // 먼 공(바깥쪽): 팔이 짧아 손이 배트에 못 닿으면 엉덩이를 공 쪽으로 옮기고(발은 그대로) 상체를 숙여 뻗음 — 예전엔 배트가 공에서 최대 27cm 빗나감
      if (aim && aim.w > 0) {
        const g = this.gripW({ K, D }), sR = this.mpos(B.RightArm), sL = this.mpos(B.LeftArm), R = (this.len.ua + this.len.la) * 0.97;
        const def = Math.max(0, g.wR.distanceTo(sR) - R, g.wL.distanceTo(sL) - R);
        if (def > 0.005) {
          const dir = g.wR.add(g.wL).sub(sR.add(sL)).setY(0).normalize(), sh = Math.min(def * 0.6, 0.2);
          this.setHips(this.mpos(B.Hips).addScaledVector(dir, sh)); this.model.updateMatrixWorld(true); legs();
          this.rotM(B.Spine01, V(0, 1, 0).cross(dir).normalize(), Math.min((def - sh) * 1.5 / 0.42, 0.7)); this.model.updateMatrixWorld(true);
        }
      }
      // 팔꿈치가 향할 점 = 옮겨 붙인 모션캡처 팔꿈치 자리 (배트에 손을 맞춰도 팔꿈치는 사람이 실제로 굽힌 쪽에 가장 가깝게)
      this.placeBat({ K, D }, this.mpos(B.RightForeArm), this.mpos(B.LeftForeArm));
    }
    // 장면 정하기 (모션캡처 판)
    moPose(st, s, Cm) {
      const m = this.mo;
      const idle = () => this.moSample('idle', this.idleT || 0, true);
      let f, aim = null, look = 0.6;
      if (st === 'stance') { f = idle(); this.loadM = null; }
      else if (st === 'load') {   // 투수 다리 들 때부터: 앞다리 들고 → 내딛기까지, 그다음은 버티고 기다림
        const u = Math.min(s * 0.85, m.land); this.loadM = u; f = this.moBlend(idle(), this.moSample('swing', u), sstep(0, 0.25, s));
      }
      else if (st === 'take') { const u = this.loadM != null ? this.loadM : m.land; f = this.moBlend(this.moSample('swing', u), idle(), sstep(0, 0.5, s)); }
      else if (st === 'swing') {
        const L = this.lag, m0 = this.loadM != null ? Math.min(this.loadM, m.land) : m.land, ct = m.ct;
        let u; if (s < L) u = m0 + (ct - m0) * (s / L); else { const k = clamp((s - L) / ((m.fin - ct) * 1.6), 0, 1); u = ct + (m.fin - ct) * (1 - (1 - k) * (1 - k)); }
        f = this.moSample('swing', u);
        // 조준: 맞는 순간 스윗 스폿 = 공 자리. 12-09: 예전 코드의 배트 각도로 통째로 바꾸지 않고(팔이 접히고 꺾였음)
        //   모션캡처 배트 각도에서 손잡이를 축으로 필요한 만큼만(최대 30°) 기울이고, 남는 거리만 손을 옮김 → 팔은 모션캡처에 가깝게
        const k = this.keys(Cm || this.contactM), c0 = m.c0, D0 = c0.D, K0 = c0.gL.clone().addScaledVector(D0, -this.gBot).add(m.dct);
        const Tg = k.contact.K.clone().addScaledVector(k.contact.D, this.sweet);
        let Da = Tg.clone().sub(K0).normalize(); const an = Math.acos(clamp(Da.dot(D0), -1, 1)), AMAX = 0.52;
        if (an > AMAX) Da = D0.clone().applyQuaternion(new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(D0, Da), AMAX / an)).normalize();
        const w = u <= ct ? sstep(m0 + (ct - m0) * 0.15, ct, u) : 1 - sstep(ct + 0.02, ct + 0.14, u);
        aim = { D0, D: Da, dK: Tg.clone().sub(K0.clone().addScaledVector(Da, this.sweet)), w };
        // 낮은 공: 무릎을 더 굽히고(엉덩이 내림) 뒷어깨를 떨어뜨리고 홈 쪽으로 숙임 · 높은 공: 반대로 조금
        const dy = Tg.y - (K0.y + D0.y * this.sweet);
        aim.low = clamp(-dy, 0, 0.5) * w; aim.high = clamp(dy, 0, 0.4) * w;
        if (aim.low > 0) { f.p.Hips = f.p.Hips.clone(); f.p.Hips.y -= aim.low * 0.3; }
        look = u <= ct ? 0.6 : 0.6 * (1 - sstep(ct, ct + 0.15, u));
      }
      else f = idle();
      this.moApply(f, aim, look);
    }
    // 스윗 스폿의 세계 좌표
    sweetWorld() { if (!this.cur) return null; return this.model.localToWorld(this.cur.K.clone().addScaledVector(this.cur.D, this.sweet)); }
    // 홈런 뒤: 배트 던지기 + 1루로 달리기
    startTrot() { this.state = 'trot'; this.gripOn(false); this.resetPose(); this.play('Run', { loop: true, speed: 1.0 }); }
  }

  // ======================================================================
  // 투수: 동작 파일(baseball_pitching)을 그대로 재생. 모델은 +X 쪽으로 던짐 → 홈(+Z)을 보도록 -90° 돌림
  class Pitcher extends Player {
    constructor(gltf, o) {
      super(gltf, Object.assign({ kind: 'pitcher' }, o));
      this.glove = makeGlove(this.look);
      this.resetPose(); const lh = this.bones.LeftHand; lh.add(this.glove);
      // 글러브를 손바닥 쪽에 (손 뼈 좌표 = cm 단위라 크기 맞춤)
      const s = 1 / this.model.children[0].scale.x; this.handK = 0.35; this.glove.scale.setScalar(s / this.handK); this.glove.position.set(0, 8 / this.handK, 2 / this.handK);
      lh.scale.setScalar(this.handK);   // 맨손 살이 글러브 밖으로 삐져나오지 않게 손을 줄이고 글러브는 그만큼 키움
      this.place();
      this.clip = this.clips[0]; this.findRelease();
    }
    place() { this.root.position.set(0.0, 0.254, -18.44 - 0.12); this.root.rotation.set(0, -Math.PI / 2, 0); this.root.updateMatrixWorld(true); }
    // 동작 파일에서 공을 놓는 순간 찾기: 오른손이 앞으로 가장 빠른 때
    findRelease() {
      const a = this.play('pitch'); if (!a) return;
      let best = 0, bt = 1.6, prev = null;
      for (let t = 0.8; t <= 2.2; t += 1 / 120) { this.mixer.setTime(t); this.model.updateMatrixWorld(true); const p = this.mpos(this.bones.RightHand); if (prev) { const v = (p.x - prev.x) * 120; if (v > best) { best = v; bt = t; } } prev = p; }
      this.relT = bt + 0.012; this.mixer.setTime(this.relT); this.model.updateMatrixWorld(true); this.relM = this.mpos(this.bones.RightHand).clone();   // 공 놓는 자리 (모든 폰이 똑같이)
      this.mixer.setTime(0); this.stopClip(); this.resetPose();
      this.kickT = 0.45;   // 다리 드는 때 (타자가 준비 시작)
    }
    windup() { this.idling = false; this._it = null; const a = this.play('pitch'); a.paused = false; a.time = 0.08; this.wt = 0.08; this.toBase(); return a; }
    // 준비 자세 = 투구 동작 0.08초 장면. 동작 파일에서 직접 한 번 계산해 두고 쉬는 동안 매 프레임 이 값으로 덮어씀.
    // (AnimationMixer 는 값이 지난번과 같으면 뼈에 다시 쓰지 않음 → 멈춘 동작 위에 숨쉬기 · 고개 돌리기를 더하면 프레임마다 쌓여서
    //  머리가 빙글빙글 돌고 허리가 인사하듯 숙여졌음 — 12-08 하코 제보 「처음 들어갈 때 투수가 인사하면서 머리가 빙글빙글」)
    setBase() {
      const clip = this.clips.find(c => c.name.includes('pitch')) || this.clips[0]; this.base = [];
      if (!clip) return;
      for (const tr of clip.tracks) {
        const pn = T.PropertyBinding.parseTrackName(tr.name), b = this.bones[pn.nodeName], o = b && b[pn.propertyName];
        if (o && o.fromArray) this.base.push([o, Array.from(tr.createInterpolant().evaluate(0.08))]);
      }
    }
    toBase() { if (!this.base) this.setBase(); for (const [o, v] of this.base) o.fromArray(v); }
    handWorld(out) { return this.bones.RightHand.getWorldPosition(out || V(0, 0, 0)); }
    relWorld() { this.model.updateMatrixWorld(true); return this.relM ? this.model.localToWorld(this.relM.clone()) : this.handWorld(); }
    // 쉬는 자세 (12-08 마무리): 모델 기본 자세(팔 벌린 마네킹) 대신 투구 동작 첫 장면 = 투수판 위 준비 자세 + 숨쉬기 · 포수 사인 보기
    idle(t) {
      const dt = this._it != null ? Math.max(0, Math.min(0.1, t - this._it)) : 0; this._it = t;
      // 던진 뒤 마무리 동작은 끝까지 (볼을 그냥 보낸 공은 준비 상태가 빨리 와서, 전엔 마무리 동작 중간에서 멈춰 서 있었음)
      if (this.action && !this.idling && this.action.time < this.clip.duration - 0.03) { this.mixer.update(dt); if (this.handK) this.bones.LeftHand.scale.setScalar(this.handK); return; }
      if (!this.idling) {
        // 마무리 끝 자세 → 준비 자세로 0.5초 동안 부드럽게 (한 번에 휙 바뀌지 않게). 처음 켤 때(동작 없음)는 그냥 준비 자세
        const sk = this.skin && this.skin.skeleton;
        this.snap = this.action && sk ? sk.bones.map(b => [b.quaternion.clone(), b.position.clone()]) : null; this.blendT = 0;
        const a = this.play('pitch'); a.paused = true; this.idling = true;
      }
      this.action.time = 0.08; this.mixer.update(0); this.toBase();   // 기본 자세로 덮어쓴 뒤 숨쉬기 · 고개만 살짝 (쌓이지 않게)
      this.rotM(this.bones.Spine01, V(1, 0, 0), Math.sin(t * 1.7) * 0.018);
      this.rotM(this.bones.Head, V(0, 1, 0), Math.sin(t * 0.45) * 0.06);
      if (this.snap) {
        this.blendT += dt; const k = this.blendT / 0.5;
        if (k >= 1) this.snap = null;
        else { const w = k * k * (3 - 2 * k); this.skin.skeleton.bones.forEach((b, i) => { const s = this.snap[i]; _q.copy(b.quaternion); b.quaternion.slerpQuaternions(s[0], _q, w); _v.copy(b.position); b.position.lerpVectors(s[1], _v, w); }); }
      }
      this.model.updateMatrixWorld(true);
      if (this.handK) this.bones.LeftHand.scale.setScalar(this.handK);
    }
  }

  // ======================================================================
  // 수비수 · 더그아웃 친구 (12-08 하코: 「없으니 허전」) — 투수 모델(모자 · 유니폼) + 글러브, 달리기 동작은 타자 파일(Run) 것을 빌려 씀
  class Fielder extends Player {
    constructor(gltf, o) {
      super(gltf, Object.assign({ kind: 'fielder' }, o));
      if (o.clips && o.clips.length) { this.clips = o.clips; }
      this.glove = makeGlove(this.look);
      this.resetPose(); const lh = this.bones.LeftHand; lh.add(this.glove);
      const s = 1 / this.model.children[0].scale.x; this.handK = 0.35; this.glove.scale.setScalar(s / this.handK); this.glove.position.set(0, 8 / this.handK, 2 / this.handK);
      lh.scale.setScalar(this.handK);
      this.pos = (o.at || V(0, 0, 0)).clone(); this.yaw = 0; this.mode = ''; this.ph = Math.random() * 6;
      this.skin.castShadow = o.shadow !== false;
      this.place();
    }
    place() { this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0); this.root.updateMatrixWorld(true); }
    face(x, z, k) { const want = Math.atan2(x - this.pos.x, z - this.pos.z); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (k == null ? 1 : k); }
    // 수비 준비 자세: 무릎 굽히고 상체 숙이고 손은 무릎 앞 (k = 숙인 정도 0~1)
    ready(t, k = 1, lean) {
      if (this.mode !== 'ready') { this.stopClip(); this.mode = 'ready'; }
      this.resetPose(); const P = this.restPos, br = Math.sin(t * 1.3 + this.ph) * 0.006;
      const drop = 0.17 * k + br, sp = 1 + 0.7 * k;
      this.setHips(P.Hips.clone().add(V(0, -drop, -0.07 * k))); this.model.updateMatrixWorld(true);
      for (const sd of ['Right', 'Left']) { const f = P[sd + 'Foot'].clone(); f.x *= sp; this.ik(sd + 'UpLeg', sd + 'Leg', sd + 'Foot', f, V(f.x * 1.5, 0.5, 1.2), this.len.ul, this.len.ll); }
      this.rotM(this.bones.Spine02, V(1, 0, 0), (lean == null ? 0.62 : lean) * k); this.rotM(this.bones.Head, V(1, 0, 0), -0.5 * k);
      this.model.updateMatrixWorld(true);
      for (const sd of ['Right', 'Left']) { const kn = this.mpos(this.bones[sd + 'Leg']); const tg = kn.add(V(sd === 'Left' ? 0.03 : -0.03, 0.03, 0.17)); this.ik(sd + 'Arm', sd + 'ForeArm', sd + 'Hand', tg, V(kn.x * 3, 0.9, -0.4), this.len.ua, this.len.la); }
      this.model.updateMatrixWorld(true);
    }
    // 서서 지켜보기 (더그아웃 · 홈런 뒤) — 12-08 마무리: 팔 벌린 마네킹 자세 → 팔을 내려 편하게. cheer > 0 이면 두 팔 만세 (홈런)
    stand(t, cheer) {
      if (this.mode !== 'stand') { this.stopClip(); this.mode = 'stand'; }
      this.resetPose(); this.rotM(this.bones.Spine01, V(0, 1, 0), Math.sin(t * 0.7 + this.ph) * 0.08); this.rotM(this.bones.Head, V(1, 0, 0), -0.12);
      this.model.updateMatrixWorld(true);
      const c = clamp(cheer || 0, 0, 1);
      for (const sd of ['Right', 'Left']) {
        const s = sd === 'Left' ? 1 : -1, sh = this.mpos(this.bones[sd + 'Arm']), L = (this.len.ua + this.len.la) * 0.97;
        const down = V(sh.x + s * 0.06, sh.y - L * 0.93, sh.z + 0.06 + 0.03 * Math.sin(t * 0.9 + this.ph + s));
        const up = V(sh.x + s * 0.16, sh.y + L * 0.9, sh.z + 0.08 + 0.05 * Math.sin(t * 9 + s));
        const tg = down.lerp(up, c), pole = V(sh.x + s * 0.5, sh.y - 0.2 + 0.6 * c, sh.z - 0.6);
        this.ik(sd + 'Arm', sd + 'ForeArm', sd + 'Hand', tg, pole, this.len.ua, this.len.la);
      }
      this.model.updateMatrixWorld(true);
    }
    // 잡기 자세: 준비 자세에서 글러브(왼손)를 공 쪽으로 뻗음 (w = 세계 좌표 목표, k = 숙인 정도)
    reach(t, w, k) {
      this.ready(t, k, 0.25);
      const tg = this.model.worldToLocal(w.clone()), sh = this.mpos(this.bones.LeftArm), d = tg.clone().sub(sh), L = (this.len.ua + this.len.la) * 0.97;
      if (d.length() > L) tg.copy(sh).addScaledVector(d.normalize(), L);
      this.ik('LeftArm', 'LeftForeArm', 'LeftHand', tg, sh.clone().add(V(0.6, -0.4, -0.3)), this.len.ua, this.len.la);
      // 머리는 공을 봄
      const hd = this.mpos(this.bones.Head), up = tg.y - hd.y; this.rotM(this.bones.Head, V(1, 0, 0), -clamp(up * 0.8, -0.6, 0.6));
      this.model.updateMatrixWorld(true);
    }
    run(speed) { if (this.mode !== 'run') { this.play('Run', { loop: true, speed: speed || 1 }); this.mode = 'run'; } else if (this.action) this.action.timeScale = speed || 1; }
  }

  window.HR3R = { load, Batter, Pitcher, Fielder, makeBat, numberCanvas, setGlove, setMocap, GLOVE, HELM };
})();
