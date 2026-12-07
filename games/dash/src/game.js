// [D11-01] 베이스 대시 — 게임 규칙·움직임 (그림·소리와 분리)
// 길이 단위는 「칸」(u). 캐릭터 키가 160칸.

export const K = {
  G: 2600,          // 중력
  JUMP: 980,        // 첫 점프 힘
  JUMP2: 850,       // 공중 점프 힘
  CUT: 0.72,        // 버튼을 일찍 떼면 낮게 뜀
  COYOTE: 0.09,     // 발이 떨어진 직후에도 점프 허용
  BUFFER: 0.13,     // 착지 직전에 누른 점프 기억
  SLIDE_MIN: 0.32, SLIDE_MAX: 1.0, SLIDE_SWIPE: 0.62,
  SPEED0: 400, SPEED_STEP: 20, SPEED_MAX: 700,
  FEVER_MAX: 40, FEVER_T: 7,
  MAGNET_T: 8, DASH_T: 4,
  INV_T: 1.6,
};

// 장애물 크기(칸): w·h = 그리는 크기, 충돌은 조금 작게(너그럽게)
export const PROPS = {
  glove:   { w: 118, h: 104, kind: 'low' },
  bucket:  { w: 96,  h: 106, kind: 'low' },
  bag:     { w: 124, h: 92,  kind: 'low' },
  hurdle:  { w: 150, h: 78,  kind: 'low', hitW: 0.5 },
  cooler:  { w: 140, h: 110, kind: 'wide', hitW: 0.66 },
  batrack: { w: 148, h: 206, kind: 'tall' },
  machine: { w: 150, h: 170, kind: 'tall', hitW: 0.6 },
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];

export class Game {
  constructor(opts = {}) {
    this.canSlide = opts.canSlide !== false;
    this.tut = !!opts.tutorial;           // [D11-02] 튜토리얼: 정해진 짧은 코스
    this.reset();
  }

  reset() {
    this.state = 'ready';     // ready → play → over
    this.t = 0; this.readyT = 0;
    this.px = 0; this.y = 0; this.vy = 0; this.onGround = true; this.jumps = 0;
    this.airT = 0; this.bufT = 0; this.holdJump = false;
    this.speed = 0; this.legIndex = 0; this.target = K.SPEED0;
    this.sliding = false; this.slideT = 0; this.holdSlide = false; this.slideAuto = 0;
    this.diveT = 0; this.dive = null;
    this.hitT = 0; this.invT = 0; this.overT = 0;
    this.runPhase = 0; this.lastFoot = 0;
    this.score = 0; this.outs = 0; this.runs = 0; this.inning = 1; this.baseNo = 0; // baseNo: 지금까지 밟은 베이스(0=홈 출발)
    this.bases = 0; this.balls = 0; this.combo = 0; this.maxCombo = 0; this.perfects = 0;
    this.fever = 0; this.feverT = 0; this.magnetT = 0; this.dashT = 0;
    this.dist = 0;
    this.ents = []; this.events = [];
    this.legStart = 0; this.legEnd = 0; this.baseEnt = null;
    this.buildLeg();
  }

  emit(type, data) { this.events.push(Object.assign({ type }, data)); }
  get mult() { return (1 + Math.min(4, (this.combo / 15) | 0)) * (this.feverT > 0 ? 2 : 1); }
  get legProgress() { return Math.max(0, Math.min(1, (this.px - this.legStart) / (this.legEnd - this.legStart))); }

  // ---------- 코스 만들기: 베이스에서 다음 베이스까지 ----------
  // [D11-02] 튜토리얼 코스: 낮은 장애물(점프) → 높은 장애물(2단 점프) → 베이스(터치) → 공만 있는 길
  buildTutLeg() {
    const start = this.legEnd, first = this.legIndex === 0;
    const sp = this.target = 360, D = sp * 0.754;
    const len = first ? (this.canSlide ? 3900 : 3300) : 2600, end = start + len;
    this.legStart = start; this.legEnd = end;
    if (first) {
      for (let i = 0; i < 5; i++) this.addBall(start + 520 + i * 78, 42);
      this.addObs('glove', start + 1350); this.arc(start + 1350 - D * 0.5, D, 5);
      const p = this.addObs('batrack', start + 2350);
      this.addBall(start + 2350, p.h + 70, true);
      if (this.canSlide) this.liner(start + 3150, 112, sp);   // [D36-02] 날아오는 공 → 아래로 쓸어 슬라이딩 연습
    } else {
      for (let x = start + 300; x < end - 300; x += 78) this.addBall(x, 42 + Math.sin(x / 120) * 18);
    }
    this.baseEnt = { type: 'base', x: end, y: 0, w: 104, h: 36, no: (this.baseNo % 4) + 1 };
    this.ents.push(this.baseEnt);
    this.ents.sort((a, b) => a.x - b.x);
  }

  buildLeg() {
    if (this.tut) return this.buildTutLeg();
    const li = this.legIndex;
    const sp = this.target = Math.min(K.SPEED_MAX, K.SPEED0 + li * K.SPEED_STEP);
    const D = sp * 0.754;                       // 한 번 점프로 가는 거리
    const start = this.legEnd;
    this.legStart = start;
    const len = 2500 + Math.min(1300, li * 100);
    const end = start + len;
    this.legEnd = end;
    let x = start + (li === 0 ? 1100 : 620);
    const tier = li / 4;                        // 한 바퀴(1득점)마다 1씩 오름
    const gap = () => sp * rnd(0.42, 0.7) * Math.max(0.72, 1 - tier * 0.07);
    let last = '';
    let power = Math.random() < (li === 0 ? 0 : 0.42);
    while (x < end - 760) {
      const opts = ['balls', 'low', 'low'];
      if (li >= 1) opts.push('wide', 'liner');
      if (li >= 2) opts.push('lowlow', 'tall');
      if (li >= 4) opts.push('stair', 'liner', 'gate');
      if (li >= 6) opts.push('lowlow', 'tall', 'gate', 'stair');
      let p = pick(opts);
      if (p === last && Math.random() < 0.7) p = pick(opts);
      if (p === 'gate' && !this.canSlide) p = 'liner';
      last = p;
      if (power && x > start + len * 0.35) { this.addPower(x + 60); x += 260; power = false; }
      x += this['pat_' + p](x, D, sp) + gap();
    }
    // 베이스 앞 마지막 공 줄
    for (let i = 0; i < 5; i++) this.addBall(end - 520 + i * 80, 42);
    this.baseEnt = { type: 'base', x: end, y: 0, w: 104, h: 36, no: (this.baseNo % 4) + 1 };
    this.ents.push(this.baseEnt);
    this.ents.sort((a, b) => a.x - b.x);
  }

  addBall(x, y, gold) { this.ents.push({ type: 'ball', x, y, gold: !!gold, r: gold ? 24 : 20, ph: Math.random() * 6 }); }
  addPower(x) { this.ents.push({ type: 'power', kind: Math.random() < 0.5 ? 'magnet' : 'bolt', x, y: 150, r: 34, ph: 0 }); }
  addObs(name, x) {
    const p = PROPS[name];
    this.ents.push({ type: 'obs', name, x, y: 0, w: p.w, h: p.h, hw: p.w * (p.hitW || 0.7) / 2, hh: p.h * 0.86 });
    return p;
  }
  // 점프 곡선을 따라 공을 놓는다 (x0 에서 뛰면 딱 먹게)
  arc(x0, D, n, v0 = K.JUMP, lift = 55) {
    const T = 2 * v0 / K.G;
    for (let i = 0; i < n; i++) {
      const f = 0.14 + 0.72 * (i / (n - 1));
      const t = f * T;
      this.addBall(x0 + D * f, v0 * t - K.G / 2 * t * t + lift, false);
    }
  }
  pat_balls(x) {
    const n = 4 + ((Math.random() * 4) | 0);
    const wave = Math.random() < 0.4;
    for (let i = 0; i < n; i++) this.addBall(x + i * 78, wave ? 60 + Math.sin(i * 0.9) * 26 : 42);
    return n * 78;
  }
  pat_low(x, D) {
    const name = pick(['glove', 'bucket', 'bag', 'hurdle']);
    this.addObs(name, x + D * 0.5);
    this.arc(x, D, 5);
    return D;
  }
  pat_lowlow(x, D) {
    this.addObs(pick(['glove', 'bucket', 'hurdle']), x + D * 0.5);
    this.arc(x, D, 4);
    const x2 = x + D * 1.42;
    this.addObs(pick(['bag', 'bucket', 'hurdle']), x2 + D * 0.5);
    this.arc(x2, D, 4);
    return D * 2.42;
  }
  pat_wide(x, D) {
    this.addObs('cooler', x + D * 0.5);
    this.arc(x, D, 5, K.JUMP, 62);
    return D;
  }
  pat_tall(x, D) {
    const name = pick(['batrack', 'machine']);
    const p = this.addObs(name, x + D * 0.62);
    this.addBall(x + D * 0.62, p.h + 70, true);
    this.addBall(x + D * 0.25, 150); this.addBall(x + D * 0.42, 225);
    this.addBall(x + D * 0.84, 225); this.addBall(x + D * 1.02, 150);
    return D * 1.25;
  }
  pat_stair(x, D) {
    this.addObs(pick(['glove', 'bucket']), x + D * 0.5);
    this.arc(x, D, 4);
    const x2 = x + D * 1.5;
    const p = this.addObs('batrack', x2 + D * 0.62);
    this.addBall(x2 + D * 0.62, p.h + 70, true);
    return D * 2.75;
  }
  // 직선 타구: 머리 높이로 날아옴 → 슬라이딩(또는 점프)
  liner(x, y, sp) {
    // xm = 캐릭터와 만나는 자리. 가까워지면 그 자리에서 딱 만나도록 멀리서 날아오기 시작
    this.ents.push({ type: 'liner', x, xm: x, y, r: 22, vx: -(180 + sp * 0.25), live: false, rot: 0 });
  }
  pat_liner(x, D, sp) {
    this.liner(x + D * 0.9, 112, sp);
    for (let i = 0; i < 4; i++) this.addBall(x + D * 0.2 + i * 78, 34);
    return D * 1.1;
  }
  // 위아래 두 줄: 슬라이딩으로만 통과
  pat_gate(x, D, sp) {
    this.liner(x + D * 0.9, 116, sp);
    this.liner(x + D * 0.9 + 14, 232, sp);
    for (let i = 0; i < 4; i++) this.addBall(x + D * 0.25 + i * 78, 34);
    return D * 1.1;
  }

  // ---------- 조작 ----------
  pressJump() {
    if (this.state !== 'play') return;
    this.holdJump = true;
    if (this.tryDive()) return;
    this.bufT = K.BUFFER;
  }
  releaseJump() {
    this.holdJump = false;
    if (!this.onGround && this.vy > 0 && this.jumps === 1) this.vy *= K.CUT;
  }
  pressSlide(auto) {
    if (this.state !== 'play' || !this.canSlide) return;
    this.holdSlide = !auto;
    this.slideAuto = auto ? K.SLIDE_SWIPE : 0;
    if (this.tryDive()) return;
    if (this.hitT > 0 || this.diveT > 0) return;
    if (!this.onGround) { this.vy = Math.min(this.vy, -1100); this.wantSlide = true; return; }
    this.startSlide();
  }
  releaseSlide() { this.holdSlide = false; }
  // [D36-02] A안: 톡(=점프) 하자마자 아래로 쓸면 막 뜬 점프를 취소하고 슬라이딩 (공중에서 쓸면 빨리 내려와 착지하며 슬라이딩)
  swipeSlide() {
    if (this.state !== 'play' || !this.canSlide) return;
    this.holdJump = false; this.bufT = 0;
    if (this.jumps === 1 && !this.onGround && this.airT < 0.18 && this.y < 80 && this.diveT === 0 && this.hitT === 0) { this.y = 0; this.vy = 0; this.onGround = true; this.jumps = 0; this.airT = 0; }
    this.pressSlide(true);
  }
  startSlide() {
    if (this.sliding) return;
    this.sliding = true; this.slideT = 0; this.wantSlide = false;
    this.emit('slide');
  }
  // 베이스 바로 앞에서 누르면 몸을 던진다 (PERFECT)
  tryDive() {
    const b = this.baseEnt;
    if (!b || b.done || this.diveT > 0 || this.hitT > 0) return false;
    const d = b.x - this.px;
    if (d > 40 && d < 330 && this.y < 90) {
      this.dive = { perfect: true };
      this.diveT = d / Math.max(200, this.speed) + 0.22;
      this.sliding = false; this.vy = 0; this.onGround = true; this.jumps = 0;
      this.emit('dive');
      return true;
    }
    return false;
  }

  // ---------- 한 프레임 ----------
  update(dt) {
    this.t += dt;
    if (this.state === 'ready') {
      this.readyT += dt;
      if (this.readyT >= 2.4) { this.state = 'play'; this.emit('go'); }
      return;
    }
    if (this.state === 'over') { this.overT += dt; this.speed = Math.max(0, this.speed - 900 * dt); this.px += this.speed * dt; this.fall(dt); return; }

    // 속도
    const want = this.target * (this.dashT > 0 ? 1.55 : 1) * (this.hitT > 0 ? 0.35 : 1);
    this.speed += Math.sign(want - this.speed) * Math.min(Math.abs(want - this.speed), (this.speed < want ? 520 : 1400) * dt);
    const dx = this.speed * dt;
    this.px += dx; this.dist += dx;
    this.score += dx * 0.1 * (this.feverT > 0 ? 2 : 1);

    // 시간 줄이기
    for (const k of ['hitT', 'invT', 'feverT', 'magnetT', 'dashT', 'bufT']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this._fev && this.feverT === 0) { this._fev = false; this.emit('feverEnd'); }

    // 다이빙
    if (this.diveT > 0) {
      this.diveT -= dt; this.y = 16; this.vy = 0;
      if (this.diveT <= 0) { this.diveT = 0; this.y = 0; this.dive = null; }
    } else {
      // 점프
      if (this.onGround) this.airT = 0; else this.airT += dt;
      if (this.bufT > 0 && this.hitT === 0) {
        if (this.onGround || this.airT < K.COYOTE && this.jumps === 0) {
          this.vy = K.JUMP; this.onGround = false; this.jumps = 1; this.bufT = 0; this.sliding = false;
          this.emit('jump');
          if (!this.holdJump) this.vy *= 0.8;
        } else if (this.jumps === 1 || (this.jumps === 0 && !this.onGround)) {
          this.vy = K.JUMP2; this.jumps = 2; this.bufT = 0;
          this.emit('jump2');
        }
      }
      this.fall(dt);
      // 슬라이딩
      if (this.sliding) {
        this.slideT += dt;
        if (this.slideAuto > 0) this.slideAuto -= dt;
        const keep = this.holdSlide || this.slideAuto > 0;
        if ((this.slideT >= K.SLIDE_MIN && !keep) || this.slideT >= K.SLIDE_MAX) this.sliding = false;
      }
    }
    // 발소리 (달리기 그림 넘기기)
    if (this.onGround && !this.sliding && this.diveT === 0) {
      this.runPhase += dx / 30;
      const f = (this.runPhase | 0) % 3;
      if (f === 0 && this.lastFoot !== 0) this.emit('step');
      this.lastFoot = f;
    }

    this.collide(dt);

    // 지나간 것 지우기
    if (this.ents.length && this.ents[0].x < this.px - 900) this.ents = this.ents.filter(e => e.x > this.px - 900 && !e.gone);
  }

  fall(dt) {
    if (this.onGround) return;
    this.vy -= K.G * dt;
    this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0; this.vy = 0; this.onGround = true; this.jumps = 0;
      if (this.state === 'play') { this.emit('land'); if (this.wantSlide) this.startSlide(); }
    }
  }

  box() {
    if (this.sliding) return { x0: this.px - 52, x1: this.px + 56, y0: 0, y1: 68 };
    return { x0: this.px - 26, x1: this.px + 30, y0: this.y + 6, y1: this.y + 128 };
  }

  collide(dt) {
    const b = this.box();
    const cx = this.px, cy = (b.y0 + b.y1) / 2;
    const safe = this.invT > 0 || this.diveT > 0;
    const magnet = this.magnetT > 0 || this.feverT > 0;
    for (const e of this.ents) {
      if (e.gone) continue;
      const d = e.x - this.px;
      if (d > 1500) break;
      if (e.type === 'ball') {
        if (magnet && d < 380 && d > -120) {
          const k = Math.min(1, dt * 9);
          e.x += (cx + 10 - e.x) * k + this.speed * dt * 0.9; e.y += (cy - e.y) * k;
        }
        const ddx = e.x - cx, ddy = e.y - cy;
        if (Math.abs(ddx) < 62 + e.r && ddy > b.y0 - cy - e.r - 14 && ddy < b.y1 - cy + e.r + 14) this.takeBall(e);
      } else if (e.type === 'power') {
        if (Math.abs(e.x - cx) < 70 && e.y > b.y0 - 40 && e.y < b.y1 + 40) {
          e.gone = true;
          if (e.kind === 'magnet') this.magnetT = K.MAGNET_T; else { this.dashT = K.DASH_T; this.invT = Math.max(this.invT, K.DASH_T + 0.6); }
          this.score += 200; this.emit('power', { kind: e.kind, x: e.x, y: e.y });
        }
      } else if (e.type === 'obs') {
        if (e.fly) continue;
        if (b.x1 > e.x - e.hw && b.x0 < e.x + e.hw && b.y0 < e.hh) {
          if (this.dashT > 0) { e.fly = { vx: this.speed * 1.4, vy: rnd(700, 1000), rot: 0, vr: rnd(6, 12) }; this.score += 50 * this.mult; this.emit('smash', { x: e.x, y: e.h / 2 }); }
          else if (!safe) this.hit(e);
        } else if (!e.passed && e.x + e.hw < b.x0) {
          e.passed = true;
          if (this.y > 0 && this.y < e.hh + 46 && !safe) { this.score += 50; this.emit('near', { x: e.x, y: e.h + 30 }); }
        }
      } else if (e.type === 'liner') {
        if (!e.live && d < 1150) { e.live = true; e.x = e.xm - e.vx * (d / Math.max(200, this.speed)); this.emit('liner', { y: e.y }); }
        if (e.live) { e.x += e.vx * dt; e.rot -= dt * 14; }
        if (Math.abs(e.x - cx) < 28 + e.r && e.y + e.r > b.y0 && e.y - e.r < b.y1) {
          if (this.dashT > 0) { e.gone = true; this.score += 50 * this.mult; this.emit('smash', { x: e.x, y: e.y }); }
          else if (!safe) { e.gone = true; this.hit(e); }
        }
      } else if (e.type === 'base' && !e.done && this.px >= e.x - 8) {
        this.touchBase(e);
      }
    }
    // 날아가는 장애물
    for (const e of this.ents) if (e.fly) { e.x += e.fly.vx * dt; e.y += e.fly.vy * dt; e.fly.vy -= K.G * dt; e.fly.rot += e.fly.vr * dt; if (e.y < -400) e.gone = true; }
  }

  takeBall(e) {
    e.gone = true;
    this.balls++; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    const pts = (e.gold ? 100 : 10) * this.mult;
    this.score += pts;
    this.emit('ball', { gold: e.gold, x: e.x, y: e.y, pts, combo: this.combo });
    if (this.feverT === 0) {
      this.fever = Math.min(K.FEVER_MAX, this.fever + (e.gold ? 8 : 1));
      if (this.fever >= K.FEVER_MAX) { this.fever = 0; this.feverT = K.FEVER_T; this._fev = true; this.emit('fever'); }
    }
  }

  hit(e) {
    if (this.god) return;
    this.outs++; this.combo = 0;
    this.hitT = 0.55; this.invT = K.INV_T;
    this.sliding = false; this.wantSlide = false;
    this.vy = 560; this.onGround = false; this.jumps = 2; this.y = Math.max(this.y, 1);
    this.magnetT = 0;
    this.emit('out', { n: this.outs, x: this.px, y: this.y + 80 });
    if (this.outs >= 3) { this.state = 'over'; this.overT = 0; this.emit('over'); }
  }

  touchBase(e) {
    e.done = true;
    this.baseNo++; this.bases++;
    const perfect = !!(this.dive && this.dive.perfect);
    if (perfect) this.perfects++;
    const home = e.no === 4;
    const pts = (perfect ? 600 : 300) * (this.feverT > 0 ? 2 : 1);
    this.score += pts;
    this.emit('base', { no: e.no, perfect, pts, x: e.x });
    if (home) {
      this.runs++;
      const bonus = 1000 * this.inning;
      this.score += bonus;
      this.emit('home', { runs: this.runs, bonus, inning: this.inning });
      this.inning++;
    }
    this.legIndex++;
    this.buildLeg();
  }
}
