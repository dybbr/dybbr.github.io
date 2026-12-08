// [D37-01] 홈런 더비 3D — 공 물리 (투구 · 타구 모두 같은 식)
//   단위: m · 초. 좌표: 홈플레이트 가운데 = (0,0,0), 투수 쪽 = -Z, 1루(오른쪽) = +X, 위 = +Y
//   힘 3가지: 중력 + 공기 저항(항력) + 회전이 만드는 휘는 힘(마그누스). 회전 방향(dir)은 「공이 휘어 가는 쪽」을 포수 눈으로 적은 것
//   공 길은 던지는(치는) 순간 끝까지 미리 계산해 표로 둠 → 화면은 시각만 넣어 꺼내 씀 (카메라도 떨어질 곳을 미리 앎)
(function () {
  'use strict';
  const G = 9.81, RHO = 1.2, R = 0.0366, M = 0.145;
  const KD = 0.5 * RHO * Math.PI * R * R / M;   // ≈ 0.0174
  const DT = 1 / 240;
  const MAG = 0.75;                              // 휘는 힘 보정(실제 측정 무브먼트에 맞춤)
  const cl = S => S / (2.32 * S + 0.4);           // 회전 세기(S) → 양력 계수
  const kmh = v => v * 3.6;

  // ---------- 씨앗 난수 (같은 씨앗 = 같은 공) ----------
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  // 가속도: p·v 는 [x,y,z], sp = { rpm, eff, dir:[x,y,z] 휘는 쪽, cd, flut, ph }
  function acc(p, v, sp, t, out) {
    const s = Math.hypot(v[0], v[1], v[2]) || 1e-6;
    const kd = KD * (sp.cd || 0.33) * s;
    out[0] = -kd * v[0]; out[1] = -kd * v[1] - G; out[2] = -kd * v[2];
    if (sp.rpm > 0 && sp.dir) {
      const w = sp.rpm * Math.PI / 30 * (sp.eff == null ? 1 : sp.eff);
      const a = KD * cl(R * w / s) * s * s * MAG;
      // dir 에서 진행 방향 성분을 빼서 진행 방향에 수직인 쪽으로만 밀기
      const ux = v[0] / s, uy = v[1] / s, uz = v[2] / s;
      let dx = sp.dir[0], dy = sp.dir[1], dz = sp.dir[2];
      const d = dx * ux + dy * uy + dz * uz; dx -= d * ux; dy -= d * uy; dz -= d * uz;
      const n = Math.hypot(dx, dy, dz);
      if (n > 1e-6) { out[0] += a * dx / n; out[1] += a * dy / n; out[2] += a * dz / n; }
    }
    if (sp.flut) { // 너클볼: 회전이 거의 없어 공기 흐름에 따라 불규칙하게 흔들림 (씨앗으로 정해진 흔들림)
      const f = sp.flut, ph = sp.ph || [0, 1, 2, 3];
      out[0] += f * (Math.sin(t * 11.3 + ph[0]) + 0.6 * Math.sin(t * 23.1 + ph[1]));
      out[1] += f * 0.8 * (Math.sin(t * 9.7 + ph[2]) + 0.5 * Math.sin(t * 19.9 + ph[3]));
    }
  }

  // 한 걸음 (RK2 중간점)
  const k1 = [0, 0, 0], k2 = [0, 0, 0], pm = [0, 0, 0], vm = [0, 0, 0];
  function step(p, v, sp, t, h) {
    acc(p, v, sp, t, k1);
    for (let i = 0; i < 3; i++) { pm[i] = p[i] + v[i] * h / 2; vm[i] = v[i] + k1[i] * h / 2; }
    acc(pm, vm, sp, t + h / 2, k2);
    for (let i = 0; i < 3; i++) { p[i] += vm[i] * h; v[i] += k2[i] * h; }
  }

  // ---------- 투구 ----------
  // 놓는 점 rel 에서 speed(m/s)로, 홈플레이트 면(z=0)의 tgt[x,y] 를 지나도록 처음 방향을 찾음 (몇 번 쏴 보고 고치기)
  function flyPitch(rel, vel, sp, tEnd) {
    const p = rel.slice(), v = vel.slice(), out = [{ t: 0, p: p.slice(), v: v.slice() }];
    let t = 0;
    while (t < tEnd && p[2] < 2.2 && p[1] > -0.2) { step(p, v, sp, t, DT); t += DT; out.push({ t, p: p.slice(), v: v.slice() }); }
    return out;
  }
  function crossZ(path, z) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      if (a.p[2] < z && b.p[2] >= z) { const f = (z - a.p[2]) / (b.p[2] - a.p[2]); return { t: a.t + f * (b.t - a.t), x: a.p[0] + f * (b.p[0] - a.p[0]), y: a.p[1] + f * (b.p[1] - a.p[1]), vz: b.v[2], v: b.v }; }
    }
    return null;
  }
  function pitch(rel, speed, sp, tgt, lob) {
    let ax = tgt[0], ay = tgt[1] + (lob ? 3.2 : 0.6);
    let path, c;
    for (let it = 0; it < 7; it++) {
      const dx = ax - rel[0], dy = ay - rel[1], dz = 0 - rel[2], n = Math.hypot(dx, dy, dz);
      path = flyPitch(rel, [dx / n * speed, dy / n * speed, dz / n * speed], sp, 4);
      c = crossZ(path, 0);
      if (!c) { ay += 0.5; continue; }
      const ex = tgt[0] - c.x, ey = tgt[1] - c.y;
      ax += ex; ay += ey * (lob ? 1.4 : 1);
      if (Math.abs(ex) < 0.002 && Math.abs(ey) < 0.002) break;
    }
    return { path, cross: c };
  }

  // 표에서 t 시각 위치 꺼내기 (사이는 직선으로 이음)
  function at(path, t, out) {
    out = out || [0, 0, 0];
    if (t <= 0) { const p = path[0].p; out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; return out; }
    const last = path[path.length - 1];
    if (t >= last.t) { out[0] = last.p[0]; out[1] = last.p[1]; out[2] = last.p[2]; return out; }
    let lo = 0, hi = path.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m].t <= t) lo = m; else hi = m; }
    const a = path[lo], b = path[hi], f = (t - a.t) / (b.t - a.t || 1);
    for (let i = 0; i < 3; i++) out[i] = a.p[i] + f * (b.p[i] - a.p[i]);
    return out;
  }

  // ---------- 구장 ----------
  // 펜스까지 거리: 각도 φ(도, 0 = 가운데, -왼쪽 + 오른쪽) → m
  function fenceDist(F, phi) { const a = Math.min(1, Math.abs(phi) / 45); return F.line + (F.center - F.line) * (1 - Math.pow(a, 1.6)); }
  const sprayOf = (x, z) => Math.atan2(x, -z) * 180 / Math.PI;      // 0 = 가운데 담장 쪽

  // ---------- 타구 ----------
  // ev: 타구 속도 m/s, la: 발사각(도), spray: 방향(도, -왼쪽 + 오른쪽), back: 역회전 rpm, side: 옆회전(-1~1, + = 오른쪽으로 휨)
  //   돌려주는 것: { path, kind: 'hr'|'fair'|'foul'|'wall', dist(예상 비거리 m), land:{x,z}, apex, hang, tHr(담장 넘는 시각), roof(돔 지붕 맞은 곳), splash(바다에 빠짐), tWall(담장 맞은 시각) }
  function batted(p0, ev, la, spray, back, side, F) {
    const h = battedRaw(p0, ev, la, spray, back, side, F, true);
    if (h.roof) { // 돔 지붕을 맞은 공: 홈런인지는 지붕 없는 계산으로 정함 (구장 규칙 「지붕 맞아도 홈런 거리면 홈런」 → 일반 구장과 홈런 수 같음)
      const n = battedRaw(p0, ev, la, spray, back, side, F, false);
      if (n.kind === 'hr') { h.kind = 'hr'; h.tHr = n.tHr; h.roofHR = true; } else if (h.kind === 'hr') h.kind = 'fair';
    }
    return h;
  }
  function battedRaw(p0, ev, la, spray, back, side, F, useRoof) {
    const L = la * Math.PI / 180, S = spray * Math.PI / 180;
    const v = [ev * Math.cos(L) * Math.sin(S), ev * Math.sin(L), -ev * Math.cos(L) * Math.cos(S)];
    const hx = Math.cos(S), hz = Math.sin(S);   // 진행 방향 오른쪽(수평)
    const sp = { rpm: back, eff: 1, dir: [hx * side * 0.9, 1, hz * side * 0.9], cd: 0.32 };
    const p = p0.slice(), path = [{ t: 0, p: p.slice(), v: v.slice() }];
    let t = 0, kind = null, tHr = 0, apex = 0, landed = null, bounces = 0, foulFirst = null, dist = 0, wallHit = false, tWall = 0, roof = null, splash = false;
    // 1) 예상 비거리: 담장·관중석 없다고 보고 땅(y=0)까지 (중계 화면 「비거리」)
    { const q = p.slice(), w = v.slice(); let tt = 0; while (q[1] > 0 && tt < 12) { step(q, w, sp, tt, DT * 2); tt += DT * 2; } dist = Math.hypot(q[0], q[2]); }
    // 2) 실제로 보일 길 (담장 · 관중석 · 튀기기)
    while (t < 14) {
      step(p, v, sp, t, DT); t += DT;
      // 돔 지붕 (12-08): 맞으면 아래로 튕겨 떨어짐 (높이 62m = 도쿄돔 수준, 높이 뜬 공이 가끔 맞음)
      if (useRoof && F.roof && p[1] > 30) { const rh = F.roof(p[0], p[2]); if (p[1] >= rh) { p[1] = rh; if (v[1] > 0) v[1] = -v[1] * 0.3; v[0] *= 0.55; v[2] *= 0.55; sp.rpm *= 0.2; if (!roof) roof = { t, x: p[0], y: rh, z: p[2] }; } }
      if (p[1] > apex) apex = p[1];
      const r = Math.hypot(p[0], p[2]), phi = sprayOf(p[0], p[2]), fd = fenceDist(F, phi), fair = Math.abs(phi) <= 45 && p[2] < 0.5;
      if (!kind && r >= fd && r < fd + 1.2 && fair && !landed) {
        if (p[1] > F.wall) { kind = 'hr'; tHr = t; }
        else if (!wallHit) { // 담장 맞고 튀어나옴
          wallHit = true; tWall = t; const nx = p[0] / r, nz = p[2] / r, vn = v[0] * nx + v[2] * nz;
          if (vn > 0) { v[0] -= 1.45 * vn * nx; v[2] -= 1.45 * vn * nz; v[1] *= 0.6; }
          sp.rpm *= 0.3;
          if (!kind) kind = 'wall';
        }
      }
      if (kind === 'hr') { // 관중석(계단 모양 경사)에 닿으면 멈춤
        const sf = F.surf ? F.surf(phi, r, fd) : null, stand = sf != null ? sf : F.wall + Math.max(0, r - fd) * F.standSlope;   // 바다 구장: 데크 · 물 높이
        if (p[1] <= stand && r > fd + 1) { if (sf != null && sf < 0) splash = true; path.push({ t, p: p.slice(), v: [0, 0, 0] }); break; }
      }
      if (p[1] <= 0.037 && !(kind === 'hr' && r > fd + 1)) { // 땅
        p[1] = 0.037;
        if (!landed) { landed = { x: p[0], z: p[2], t }; if (!kind) kind = (Math.abs(phi) > 45 || p[2] > 0.5) ? 'foul' : 'fair'; }
        if (v[1] < 0) { v[1] = -v[1] * 0.38; v[0] *= 0.72; v[2] *= 0.72; sp.rpm *= 0.4; bounces++; }
        if (Math.abs(v[1]) < 0.6) { v[1] = 0; const f = Math.max(0, 1 - 2.6 * DT); v[0] *= f; v[2] *= f; } // 굴러가며 느려짐
        if (Math.hypot(v[0], v[2]) < 0.3 && Math.abs(v[1]) < 0.01) { path.push({ t, p: p.slice(), v: [0, 0, 0] }); break; }
      }
      // 담장 밖으로 굴러가지 않게
      if (kind !== 'hr' && r > fd - 0.2 && landed) { const nx = p[0] / r, nz = p[2] / r, vn = v[0] * nx + v[2] * nz; if (vn > 0) { v[0] -= 1.6 * vn * nx; v[2] -= 1.6 * vn * nz; } }
      // 뒤(포수 쪽)로 날아간 파울
      if (p[2] > 18) { if (!kind) kind = 'foul'; path.push({ t, p: p.slice(), v: v.slice() }); break; }
      if (path.length === 0 || t - path[path.length - 1].t >= DT * 2 - 1e-9) path.push({ t, p: p.slice(), v: v.slice() });
    }
    if (!kind) kind = 'fair';
    const end = path[path.length - 1];
    return { path, kind, dist, land: landed || { x: end.p[0], z: end.p[2], t: end.t }, apex, hang: landed ? landed.t : end.t, tHr, tWall, end, roof, splash };
  }

  window.HR3P = { G, DT, rng, pitch, flyPitch, crossZ, at, batted, fenceDist, sprayOf, kmh, acc, step };
})();
