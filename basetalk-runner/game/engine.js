// 판정·점수·라이프 순수 로직 (화면·오디오 없음). SPEC.md v6 그대로.
export const WINDOWS = {
  EASY:   { homerun: 60, hit: 110, bunt: 160, out: 200 },
  NORMAL: { homerun: 40, hit: 85,  bunt: 130, out: 170 },
  HARD:   { homerun: 22, hit: 55,  bunt: 90,  out: 120 },
};
export const WEIGHT = { homerun: 1, hit: 0.5, bunt: 0.15, out: 0 };
// 라이프 (SPEC v6): 0~100, 시작 100 (D6-01에서 60 → 100). 감소량만 판정 레벨 배율. 콤보 50마다 +5
export const LIFE = { homerun: 0.8, hit: 0.4, bunt: -1, out: -6, tick: 0.2, empty: -2 }; // empty = 공타 (v10)
export const LIFE_START = 100; // [D6-01] 60 → 100: 초반 실수 몇 번에 바로 탈락하지 않게 (하코 요청)
export const LIFE_MUL = { EASY: 0.7, NORMAL: 1, HARD: 1.3 };
export const FEVER_COMBO = 100; // 피버: 콤보 100 이상, 끊기면 해제

// 판정 k개(같은 종류)가 라이프를 얼마나 바꾸는지. tick=true면 롱노트 틱(성공 틱 +0.2, 실패 틱은 OUT)
export function lifeAfter(life, judgment, k, { level, tick = false, comboBefore = 0, comboAfter = 0 }) {
  const per = tick && judgment !== 'out' ? LIFE.tick : LIFE[judgment];
  const bonus = 5 * (Math.floor(comboAfter / 50) - Math.floor(comboBefore / 50));
  const d = per * k * (per < 0 ? LIFE_MUL[level] : 1) + Math.max(0, bonus);
  return Math.min(100, Math.max(0, life + d));
}

// delta = 누른 시각 - 노트 시각(ms). out 범위 밖이면 null(그 노트와 무관한 입력 = 공타).
export function judgeDelta(delta, level) {
  const w = WINDOWS[level], d = Math.abs(delta);
  if (d <= w.homerun) return 'homerun';
  if (d <= w.hit) return 'hit';
  if (d <= w.bunt) return 'bunt';
  if (d <= w.out) return 'out';
  return null;
}

// 노트별 반올림을 더하면 만점이 999,999/1,000,001이 될 수 있어 합계에서 한 번만 반올림한다.
export function calcScore(c, total) {
  if (!total) return 0;
  return Math.round(1e6 * (c.homerun * WEIGHT.homerun + c.hit * WEIGHT.hit + c.bunt * WEIGHT.bunt) / total);
}

// 등급 9단계 (SPEC v8): SSS는 1,000,000 퍼펙트만, 탈락은 점수와 관계없이 F
export const GRADES = [['SS', 980000], ['S', 950000], ['A', 900000], ['B', 800000], ['C', 700000], ['D', 600000], ['E', 500000]];
export function grade(score, failed = false) {
  if (failed) return 'F';
  if (score >= 1e6) return 'SSS';
  return (GRADES.find(([, min]) => score >= min) || ['F'])[0];
}

// 배지 (v8): 전부 HOMERUN이면 PERFECT, OUT 0개면 FULL COMBO. 탈락 판은 없음
export function badge({ counts: c, failed }) {
  if (failed || !c) return '';
  if (!c.out && !c.hit && !c.bunt) return 'PERFECT';
  return c.out ? '' : 'FULL COMBO';
}

// 롱노트 틱 수: 16분음표 간격마다 1개 (SPEC v3 → v11)
export const tickInterval = bpm => 60000 / bpm / 4; // SPEC v11: 16분음표마다 틱 (8분 → 16분)
export const tickCount = (len, bpm) => (len ? Math.floor(len / tickInterval(bpm)) : 0);

// 한 판의 진행 상태. press/release/tick은 판정 이벤트 [{lane, judgment, tick?, ticks?}]를 돌려준다.
// 롱노트: 머리는 일반 판정, 누르는 동안 틱마다 HOMERUN 1개(콤보 +1), 끝에는 판정 없음.
// 끝 - BUNT 범위보다 일찍 떼면 남은 틱은 모두 OUT. 틱은 counts.homerun/out에 합산된다.
// keys = 레인 수 (채보의 keys: 4/6/8). 안 주면 노트의 최대 lane + 1
// opts.noFail = 연습 모드(라이프 0이어도 탈락 없음). 탈락하면 dead=true, 이후 입력·진행은 무시
export function createPlay(chartNotes, level, bpm, keys = Math.max(0, ...chartNotes.map(n => n.lane)) + 1, opts = {}) {
  const w = WINDOWS[level], iv = tickInterval(bpm);
  const notes = chartNotes.map(n => ({ ...n, result: null, ticks: tickCount(n.len, bpm), tickDone: 0 }));
  const lanes = Array.from({ length: keys }, () => []);
  notes.forEach(n => lanes[n.lane].push(n));
  const next = Array(keys).fill(0);
  const holding = Array(keys).fill(null);
  // 연타 어뷰징 방지 (SPEC v10)
  const MASH_N = 3, MASH_MS = 200, LOCK_MS = 300, CHORD_MS = 30, CHORD_N = 4, CHORD_REPEAT_MS = 1000;
  const pressLog = Array.from({ length: keys }, () => []), lockUntil = Array(keys).fill(-Infinity);
  let recent = [], chordTimes = [];
  const s = {
    notes, holding, counts: { homerun: 0, hit: 0, bunt: 0, out: 0 }, combo: 0, maxCombo: 0, life: LIFE_START, dead: false, closed: 0, empty: 0,
    errSum: 0, errN: 0, outWhy: { early: 0, late: 0, miss: 0 }, // 판정 오차 합·개수(맞힌 노트), OUT 원인: 이름·늦음·놓침(지나감·롱노트 일찍 뗌)
    total: notes.reduce((a, n) => a + 1 + n.ticks, 0),
  };

  function add(j, k, ev, e) {
    if (s.dead) return; // 탈락 뒤 판정은 기록하지 않음
    const before = s.combo;
    s.counts[j] += k;
    s.combo = j === 'out' ? 0 : s.combo + k;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    s.life = lifeAfter(s.life, j, k, { level, tick: !!(e.tick || e.ticks), comboBefore: before, comboAfter: s.combo });
    ev.push({ judgment: j, ...e });
    if (s.life <= 0 && !opts.noFail && !s.dead) { s.dead = true; ev.push({ dead: true }); }
  }
  // 남은 틱을 한꺼번에 j로 처리하고 노트를 닫는다
  function close(n, j, ev) {
    const k = n.ticks - n.tickDone;
    n.tickDone = n.ticks;
    if (k) add(j, k, ev, { lane: n.lane, ticks: k });
    if (n.len) { n.broken = j === 'out'; ev.push({ lane: n.lane, holdEnd: true, ok: j !== 'out' }); } // 롱노트 끝: 화면 마무리 연출용
    s.closed++;
  }

  // 공타: 라이프 −2(판정 레벨 배율), 콤보 끊김([D6-11] 하코: 공타로 콤보가 안 깨지던 것), 횟수 기록
  function emptyHit(lane, ev) {
    s.empty++;
    s.life = lifeAfter(s.life, 'empty', 1, { level, comboBefore: s.combo, comboAfter: 0 });
    s.combo = 0;
    ev.push({ lane, empty: true });
    if (s.life <= 0 && !opts.noFail) { s.dead = true; ev.push({ dead: true }); }
  }

  // 판정은 누른 그 레인의 노트만. 너무 일찍(BUNT 밖·OUT 안) 누르면 그 노트는 OUT으로 소모
  s.press = (lane, now) => {
    const ev = [];
    if (s.dead || !(lane >= 0 && lane < keys) || holding[lane]) return ev; // 없는 레인·홀드 중 레인은 무시
    // 4개 이상 동시 누르기가 1초에 2번 이상 → 그 뒤 동시 입력은 공타
    recent = recent.filter(t => now - t <= CHORD_MS); recent.push(now);
    if (recent.length >= CHORD_N) {
      if (!chordTimes.length || now - chordTimes.at(-1) > CHORD_MS) chordTimes.push(now);
      chordTimes = chordTimes.filter(t => now - t <= CHORD_REPEAT_MS);
      if (chordTimes.length >= 2) { emptyHit(lane, ev); return ev; }
    }
    // 난타: 같은 레인 200ms 안에 3번째 누름 → 그 뒤 300ms 동안 그 레인 판정 안 함
    if (now < lockUntil[lane]) { ev.push({ lane, locked: true }); return ev; }
    const log = (pressLog[lane] = pressLog[lane].filter(t => now - t < MASH_MS));
    log.push(now);
    if (log.length >= MASH_N) { lockUntil[lane] = now + LOCK_MS; pressLog[lane] = []; ev.push({ lane, locked: true }); return ev; }
    const n = lanes[lane][next[lane]];
    const j = n && judgeDelta(now - n.t, level);
    if (!j) { emptyHit(lane, ev); return ev; }
    next[lane]++;
    n.result = j;
    if (j === 'out') s.outWhy[now < n.t ? 'early' : 'late']++; else { s.errSum += now - n.t; s.errN++; }
    add(j, 1, ev, { lane, delta: now - n.t, t: n.t });
    if (n.len && j !== 'out') holding[lane] = n;
    else close(n, 'out', ev);
    return ev;
  };

  s.release = (lane, now) => {
    const ev = [], n = holding[lane];
    if (!n || s.dead) return ev;
    holding[lane] = null;
    const ok = now >= n.t + n.len - w.bunt;
    if (!ok) s.outWhy.miss++;
    close(n, ok ? 'homerun' : 'out', ev);
    return ev;
  };

  s.tick = now => {
    const ev = [];
    for (let l = 0; l < keys && !s.dead; l++) {
      const h = holding[l];
      if (h) {
        while (h.tickDone < h.ticks && now >= h.t + (h.tickDone + 1) * iv) { h.tickDone++; add('homerun', 1, ev, { lane: l, tick: true }); }
        if (now >= h.t + h.len) { holding[l] = null; close(h, 'homerun', ev); }
      }
      let n;
      while ((n = lanes[l][next[l]]) && now - n.t > w.out) {
        next[l]++;
        n.result = 'out';
        s.outWhy.miss++;
        add('out', 1, ev, { lane: l });
        close(n, 'out', ev);
      }
    }
    return ev;
  };

  s.score = () => calcScore(s.counts, s.total);
  s.errMean = () => (s.errN ? s.errSum / s.errN : 0); // +면 늦게(SLOW), −면 빨리(FAST) 침
  s.finished = () => s.closed === notes.length;
  return s;
}

// 오토 플레이 한 걸음 (확인용 ?auto): 시각이 지난 노트를, 그 노트 시각까지 먼저 진행(tick)한 뒤 노트 시각에 정확히 누른다.
// 프레임이 밀려도(스크린샷·GC·탭 전환) 늦게 눌러 공타·OUT이 나지 않게. skip = 앞에서 일부러 놓칠 노트 수
export function autoStep(P, from, now, skip = 0) {
  const ev = [], pressed = [];
  let i = from;
  for (; i < P.notes.length && P.notes[i].t <= now && !P.dead; i++) {
    if (i < skip) continue;
    const n = P.notes[i];
    ev.push(...P.tick(n.t), ...P.press(n.lane, n.t));
    pressed.push(n);
  }
  return { i, ev, pressed };
}

// 배속 (SPEC v4): n배속이면 화면 맨 위(y=0)에서 판정선까지 2000/n ms. BPM 무관.
export const clampSpeed = v => Math.min(8, Math.max(1, Math.round(v * 2) / 2));
export const noteY = (noteT, now, speed, judgeY) => judgeY - (noteT - now) * judgeY * speed / 2000;

// test-chart.json(박자 단위 패턴)을 곡 BPM 기준 ms 채보로 펼친다.
export function expandBeatChart(pattern, meta) {
  const beat = 60000 / meta.bpm, first = meta.firstBeatSec * 1000, end = meta.durationSec * 1000 - 2000;
  const notes = [];
  for (let k = 0; ; k++) {
    for (const p of pattern.pattern) {
      const t = Math.round(first + (k * pattern.beats + p.b) * beat);
      const len = p.len ? Math.round(p.len * beat) : 0;
      if (t + len > end) return notes;
      notes.push(len ? { t, lane: p.lane, len } : { t, lane: p.lane });
    }
  }
}
