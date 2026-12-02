"""songs/<id>/lyrics.lrc: 확장 LRC (줄 태그 + 어절마다 <mm:ss.xx> 단어 태그).
가사 [태그] 구간 = sections.json 구간. 구간 안 음절을 16분 격자 칸에 순서대로 정렬(DP):
칸 점수 = 보컬 온셋(분리 보컬, 없으면 하모닉 성분) × 유성음 여부, 줄 첫 음절은 앞이 조용할수록 가산.
실행: python -I tools/make_lrc.py   (sections.json이 없는 곡은 자동 추정해 함께 저장)"""
import json, re, sys
from pathlib import Path
import numpy as np, librosa

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_structured import ROOT, SR, H2, HOP, analyze

ts_ = lambda t: f"{int(t // 60):02d}:{t % 60:05.2f}"


def syllables(word):
    """어절의 음절 수 (한글 글자 + 영문/숫자 덩어리는 3글자당 1)."""
    return len(re.findall(r"[가-힣]", word)) + sum(max(1, len(g) // 3) for g in re.findall(r"[A-Za-z0-9]+", word))


def align(lines, s, sil):
    """lines: 줄마다 음절 수 합. s, sil: 칸별 온셋 점수, 앞 쉼 가산. 반환: 음절별 칸 번호 (못 맞추면 None)."""
    first = [k == 0 for n in lines for k in range(n)]
    N, M = len(first), len(s)
    if N == 0 or N > M: return None
    D, P = np.full((N, M), -1e9), np.zeros((N, M), int)
    D[0] = s + sil - .002 * np.arange(M)  # 첫 줄은 구간 앞쪽 선호(약하게)
    g = np.arange(1, M)
    pen = np.where(g > 8, .1 * (g - 8), 0)  # 줄 안 음절 사이가 반 마디보다 길면 감점
    for i in range(1, N):
        for j in range(i, M):
            prev = D[i - 1, :j]
            cand = prev if first[i] else prev - pen[:j][::-1]  # 줄 사이는 쉼 길이 자유
            k = int(np.argmax(cand))
            D[i, j], P[i, j] = cand[k] + s[j] + (sil[j] if first[i] else 0), k
    j, out = int(np.argmax(D[-1])), []
    for i in range(N - 1, -1, -1):
        out.append(j); j = P[i, j]
    return out[::-1]


report = []
only = set(sys.argv[1:])  # 곡 id를 주면 그 곡만
for sid in json.loads((ROOT / "songs/index.json").read_text(encoding="utf-8")):
    if only and sid not in only: continue
    meta, grid, beats, beat, y, end, yh, yp, yv, voiced, midi, kick, snare, p0, bars, sec_path, secs = analyze(sid)
    dur = len(y) / SR
    t_of = lambda bar: float(bars[bar]) if bar < len(bars) else dur
    if not sec_path.exists():
        sec_path.write_text(json.dumps([{"name": n, "type": k, "startBar": a, "endBar": z,
                                         "startMs": round((0 if i == 0 else t_of(a)) * 1000), "endMs": round(t_of(z) * 1000)}
                                        for i, (n, k, a, z) in enumerate(secs)], ensure_ascii=False, indent=1), encoding="utf-8")
    # 16분 격자 칸 (첫 박 앞도 같은 간격으로 늘림)
    st = beat / 4
    g16 = np.concatenate([beats[0] - st * np.arange(int(beats[0] / st), 0, -1), (beats[:, None] + st * np.arange(4)).ravel()])
    fr = np.round(g16 * SR / HOP).astype(int)
    norm = lambda e: np.clip(e / (np.percentile(e, 95) + 1e-9), 0, 1)
    ev = norm(librosa.onset.onset_strength(y=yv, sr=SR, hop_length=HOP))
    eh = norm(librosa.onset.onset_strength(y=yh, sr=SR, hop_length=HOP))
    peak = lambda e: np.array([e[max(f - 2, 0):f + 4].max() if f < len(e) else 0 for f in fr])
    fi = lambda t: min(max(int(t * SR / H2), 0), len(voiced) - 1)
    vf = lambda a, b: float(voiced[fi(a):max(fi(b), fi(a) + 1)].mean())  # a~b초 유성음 비율
    act = np.array([vf(t, t + .15) for t in g16])
    sil = np.array([.8 * (1 - vf(t - .4, t)) for t in g16])
    pv, ph = peak(ev), peak(eh)
    score = np.maximum(pv, .7 * ph) * (.3 + .7 * act)  # 분리 보컬 온셋, 반복 구호처럼 분리에서 빠진 소리는 하모닉 온셋

    blocks, words = [], None
    for l in meta["lyrics"].split("\n"):
        if l.startswith("["): words = []; blocks.append(words)
        elif l.strip():
            ws = []
            for w in l.split():  # 음절 없는 기호 어절은 앞 어절에 붙임
                if syllables(w) or not ws: ws.append([w, syllables(w)])
                else: ws[-1][0] += " " + w
            words.append(ws)
    def span(sec):
        t0, t1 = (0 if sec == secs[0] else t_of(sec[2])), t_of(sec[3])
        return t0, t1, np.flatnonzero((g16 >= t0 - .3) & (g16 < t1 - .2))
    groups = {}  # 같은 가사 구간(반복 후렴 등)은 점수를 평균해 한 번에 정렬 → 매번 같은 타이밍
    for sec, ws in zip(secs, blocks):
        if ws: groups.setdefault(json.dumps(ws, ensure_ascii=False), []).append(sec)
    out, diffs, warn = [], [], []
    for key, members in groups.items():
        lines = json.loads(key)
        nsyl = [sum(n for _, n in ws) for ws in lines]
        line0 = np.cumsum([0] + nsyl[:-1])
        spans = [span(sec) for sec in members]
        L = min(len(m) for *_, m in spans)
        shared = align(nsyl, np.mean([score[m[:L]] for *_, m in spans], 0), np.mean([sil[m[:L]] for *_, m in spans], 0))
        for sec, (t0, t1, m) in zip(members, spans):
            if shared is None:
                warn.append(f"{sec[0]}({t0:.0f}~{t1:.0f}s): 음절 {sum(nsyl)}개 > 칸 {L}개, 균등 분할")
                at = list(np.linspace(t0, t1, sum(nsyl) + 1)[:-1])
            else:
                at = list(g16[m[:L]][shared])
                own = align(nsyl, score[m], sil[m]) if len(members) > 1 else None  # 오차 추정: 따로 맞춘 결과와 차이
                if own: diffs += [abs(g16[m][own[i]] - at[i]) for i in line0]
            k = 0
            for ws in lines:
                line = []
                for w, n in ws:
                    line.append((at[min(k, len(at) - 1)], w)); k += n
                out.append((line[0][0], line))
            on = [t for t in np.arange(at[-1], t1, .02) if vf(t, t + .02) > 0]
            out.append((min((on[-1] if on else at[-1]) + .3, t1), []))  # 구간 끝 빈 줄
    out.sort(key=lambda x: x[0])
    out = [(t, l) for t, l in out if l or not any(l2 and abs(t2 - t) < .5 for t2, l2 in out)]  # 다음 줄에 붙은 빈 줄은 버림
    E = .05  # 0.05초 앞당겨 색칠이 노래보다 늦지 않게
    lrc = "\n".join(f"[{ts_(max(t - E, 0))}]" + " ".join(f"<{ts_(max(wt - E, 0))}>{w}" for wt, w in l) for t, l in out) + "\n"
    (ROOT / "songs" / sid / "lyrics.lrc").write_text(lrc, encoding="utf-8")
    d = np.array(diffs)
    print(f"{sid}: 가사 {sum(len(b) for b in blocks)}줄, 반복 구간 줄 시작: 따로 맞춘 값과 차이 평균 {d.mean():.2f}s (중앙 {np.median(d):.2f}s, 0.3s 넘는 줄 {int((d > .3).sum())}/{len(d)}개)"
          + ("" if not warn else "\n  " + "\n  ".join(warn)))
