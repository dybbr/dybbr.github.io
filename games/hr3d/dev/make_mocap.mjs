// [D37-03] 모션캡처 → assets/mocap.json (12-09)
//   원본: Mixamo(Adobe) FBX 「Without Skin · 30fps」 — 부장님 Adobe 계정으로 받음. 파일은 /mnt/project-files/hr3d-proto/mixamo/
//   실행: (three 0.187 + FBXLoader 가 있는 곳에서) node dev/make_mocap.mjs assets/mocap.json idle=<Baseball_Idle.fbx>:0:1.5 swing=<Baseball_Strike.fbx>:0:1.6
//   좌표: Mixamo 장면을 Y 축으로 +90° 돌려 우리 「모델 공간」(+X 투수, +Z 홈플레이트)으로 맞춤. 길이 m.
//   담는 것: q = 뼈마다 「T 자세 → 그 장면」 세계 회전 Δ (rig.js 가 우리 뼈에 옮겨 붙임), p = 엉덩이 · 발 · 무릎 · 팔꿈치 · 머리 위치,
//           bat = 윗손 · 아랫손 잡는 점 + 배트 방향 (손 뼈 국소 축을 두 손 사이 선에 맞춰 구함)
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import fs from 'fs';

const MAP = { Hips: 'Hips', Spine: 'Spine02', Spine1: 'Spine01', Spine2: 'Spine', Neck: 'neck', Head: 'Head',
  LeftShoulder: 'LeftShoulder', LeftArm: 'LeftArm', LeftForeArm: 'LeftForeArm', LeftHand: 'LeftHand',
  RightShoulder: 'RightShoulder', RightArm: 'RightArm', RightForeArm: 'RightForeArm', RightHand: 'RightHand',
  LeftUpLeg: 'LeftUpLeg', LeftLeg: 'LeftLeg', LeftFoot: 'LeftFoot', LeftToeBase: 'LeftToeBase',
  RightUpLeg: 'RightUpLeg', RightLeg: 'RightLeg', RightFoot: 'RightFoot', RightToeBase: 'RightToeBase' };
const CHILD = { Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', Head: 'HeadTop_End',
  LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', LeftHand: 'LeftHandMiddle1',
  RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', RightHand: 'RightHandMiddle1',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', LeftToeBase: 'LeftToe_End',
  RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase', RightToeBase: 'RightToe_End' };
const PTS = ['Hips', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase', 'LeftLeg', 'RightLeg', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftArm', 'RightArm', 'Head'];
const R = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
function loadFBX(f) {
  const buf = fs.readFileSync(f); const obj = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const B = {}; obj.traverse(o => { if (o.name.startsWith('mixamorig')) B[o.name.slice(9)] = o; });
  return { obj, B, clip: obj.animations[0] };
}
function extract(f, opt = {}) {
  const { obj, B, clip } = loadFBX(f); const fps = opt.fps || 30;
  obj.updateMatrixWorld(true);
  const wq = o => o.getWorldQuaternion(new THREE.Quaternion()), wp = o => o.getWorldPosition(new THREE.Vector3()).multiplyScalar(0.01);
  // 쉬는 자세 (T 자세)
  const rest = {}, restDir = {};
  for (const k in MAP) { rest[k] = wq(B[k]); restDir[k] = wp(B[CHILD[k]]).sub(wp(B[k])).normalize(); }
  const restP = {}; for (const k of PTS) restP[k] = wp(B[k]);
  const mixer = new THREE.AnimationMixer(obj); mixer.clipAction(clip).play();
  const n = Math.round(clip.duration * fps), frames = [];
  const t0 = opt.from || 0, t1 = Math.min(opt.to || clip.duration, clip.duration);
  for (let i = Math.round(t0 * fps); i <= Math.round(t1 * fps); i++) {
    mixer.setTime(Math.min(i / fps, clip.duration - 1e-4)); obj.updateMatrixWorld(true);
    const q = {}, p = {}, hq = {};
    for (const k in MAP) { const w = wq(B[k]); hq[k] = w.clone(); q[k] = R.clone().multiply(w).multiply(rest[k].clone().invert()); }
    for (const k of PTS) p[k] = wp(B[k]).applyQuaternion(R);
    const g = s => wp(B[s + 'HandIndex1']).add(wp(B[s + 'HandPinky1'])).multiplyScalar(0.5).lerp(wp(B[s + 'Hand']), 0.35).applyQuaternion(R);
    frames.push({ t: i / fps, q, p, hq, gR: g('Right'), gL: g('Left') });
  }
  return { fps, dur: clip.duration, rest, restDir, restP, frames };
}

// ---------- 묶기 ----------
const [out, ...specs] = process.argv.slice(2);
const bones = Object.keys(MAP), PT = ['Hips', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase', 'LeftLeg', 'RightLeg', 'LeftForeArm', 'RightForeArm', 'Head'];
const r4 = x => Math.round(x * 1e4) / 1e4, r3 = x => Math.round(x * 1e3) / 1e3;
const res = { fps: 30, bones: bones.map(b => MAP[b]), pts: PT.map(b => MAP[b]), clips: {} };
let aR = null, aL = null;
for (const s of specs) {
  const [name, file, from, to] = s.split(/[=:]/);
  const d = extract(file, { from: +from || 0, to: +to || 0 });
  if (!res.restDir) {
    res.restDir = {}; for (const b of bones) res.restDir[MAP[b]] = d.restDir[b].toArray().map(r4);
    res.hipH = r3(d.restP.Hips.y);
  }
  if (!aR) {   // 배트 축 (손 국소 축): 이 파일 두 손 잡은 구간 0~1.0초로 맞춤
    const fit = side => { const v = new THREE.Vector3(); for (const f of d.frames) { if (f.t > 1.0) continue; const u = f.gR.clone().sub(f.gL).normalize(); v.add(u.applyQuaternion(R.clone().multiply(f.hq[side + 'Hand']).invert())); } return v.normalize(); };
    aR = fit('Right'); aL = fit('Left');
  }
  const fr = d.frames.map(f => {
    const q = []; for (const b of bones) q.push(...f.q[b].toArray().map(r4));
    const p = []; for (const b of PT) p.push(...f.p[b].toArray().map(r3));
    const D = aR.clone().applyQuaternion(R.clone().multiply(f.hq.RightHand)).add(aL.clone().applyQuaternion(R.clone().multiply(f.hq.LeftHand))).normalize();
    return { q, p, b: [...f.gR.toArray(), ...f.gL.toArray(), ...D.toArray()].map(r4) };
  });
  // 서 있는 두 발 가운데 (첫 장면)
  const f0 = d.frames[0];
  res.clips[name] = { n: fr.length, q: fr.map(f => f.q), p: fr.map(f => f.p), bat: fr.map(f => f.b), o: [r3((f0.p.LeftFoot.x + f0.p.RightFoot.x) / 2), 0, r3((f0.p.LeftFoot.z + f0.p.RightFoot.z) / 2)] };
}
const js = JSON.stringify(res); fs.writeFileSync(out, js); console.log(out, (js.length / 1024).toFixed(1) + 'KB', Object.keys(res.clips).map(k => k + ':' + res.clips[k].n).join(' '), 'hipH', res.hipH);
