"""songs/<id>/song.mp3 → charts/<id>/{4,5,6,8}k-{easy,normal,hard}.json (SPEC.md 형식). 실행: python -I tools/make_charts.py"""
import json, random, sys
from pathlib import Path
import numpy as np, librosa

ROOT = Path(__file__).resolve().parent.parent
SR, HOP = 22050, 128  # 5.8ms 프레임 (박 위치를 ms 단위로 맞추려고)
# 난이도: (기본 격자 분할/박, 초당 노트 (곡 세기 u=0 → 1), 동시치기 비율 (u=0 → 1), 롱노트 비율, 동시치기 상한)  SPEC v12: 곡마다 다른 밀도
DIFF = {"easy": (1, (1.3, 2.5), (.02, .08), .05, 2), "normal": (2, (3.0, 4.9), (.08, .22), .07, 2), "hard": (4, (6.0, 8.8), (.08, .25), .05, 3)}
SOFT, LOUD = ("어쿠스틱", "포크", "졸업", "발라드", "피아노", "드림", "R&B", "소울", "레게", "시티"), ("록", "펑크", "메탈", "EDM", "드럼", "댄스", "마칭", "스카", "삼바", "응원")


def intensity(meta, onset, dur):
    """곡 세기 u (0~1): BPM, 센 온셋 수/초, 장르 말."""
    rate = len(librosa.onset.onset_detect(onset_envelope=onset, sr=SR, hop_length=HOP, delta=.03)) / dur
    g = (any(w in meta.get("genre", "") for w in LOUD) - any(w in meta.get("genre", "") for w in SOFT) + 1) / 2
    return float(np.clip(.45 * (meta["bpm"] - 85) / 95 + .35 * np.clip((rate - 2) / 4, 0, 1) + .2 * g, 0, 1)), rate
# 키 모드: 6키 대비 밀도 배율, 동시치기 상한 (4키는 터치 겸용이라 20% 적게·최대 2, 5키는 6키와 같은 밀도)
MODES = {4: (.8, 2), 5: (1.0, 3), 6: (1.0, 3), 8: (1.0, 3)}


def fit_beats(env, bpm, dur, first, wide=True):
    """온셋 세기와 상관이 최대인 박 격자. 반환: (박 길이 초, 박 시각 배열, 측정 bpm, 구간별 보정 ms)."""
    tt = librosa.times_like(env, sr=SR, hop_length=HOP)

    def corr(beat, phi, a=0.0, b=dur):
        return np.interp(np.arange(phi + np.ceil((a - phi) / beat) * beat, b, beat), tt, env).mean()
    # 음원 템포가 엑셀 bpm과 0.1~0.6% 달라 곡 뒤로 갈수록 박이 밀림 → 간격도 ±1.5% 안에서 맞춤 (거칠게 → 1ms 단위)
    c, B, P = max((corr(60 / b, p), b, p) for b in np.arange(bpm * .985, bpm * 1.015, .05) for p in np.arange(0, 60 / b, .005))
    # 엑셀 bpm이 2~4% 틀린 곡도 있음 → ±5%에서 확실히(상관 5%↑) 더 맞는 템포가 있으면 그쪽
    cw, Bw, Pw = max((corr(60 / b, p), b, p) for b in np.arange(bpm * .95, bpm * 1.05, .1) for p in np.arange(0, 60 / b, .005))
    if wide and abs(B / bpm - 1) > .013 and abs(Bw / bpm - 1) > .005:  # 좁은 범위 끝에 붙음 → 넓게 찾은 템포를 중심으로 다시
        return fit_beats(env, Bw, dur, first, False)
    if cw > c * 1.05 and abs(Bw / B - 1) > .005: B, P = Bw, Pw
    _, B, P = max((corr(60 / b, p), b, p) for b in np.arange(B - .05, B + .05, .002) for p in np.arange(P - .01, P + .01, .001))
    # 16마디마다: 정박 ±30ms 안 온셋 피크들의 중앙 어긋남만큼 위상 보정 (엔벨로프 상관은 피크보다 10ms쯤 늦게 잡힐 때가 있음)
    beat, seg = 60 / B, 64 * 60 / B
    t = librosa.frames_to_time(librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=HOP, delta=.03), sr=SR, hop_length=HOP)
    d = (((t - P) / beat + .5) % 1 - .5) * beat
    t, d = t[abs(d) < .03], d[abs(d) < .03]
    offs = [np.median(d[m]) if (m := (t >= a) & (t < a + seg)).sum() >= 16 else np.median(d) for a in np.arange(P, dur, seg)]
    k = np.arange(np.ceil((first - .05 - P) / beat), (dur - P) / beat)
    return beat, P + k * beat + np.array(offs)[np.minimum(k // 64, len(offs) - 1).astype(int)], B, [round(o * 1000) for o in offs]


def nearest(pk, fr):
    """각 프레임에 가장 가까운 피크 프레임."""
    j = np.clip(np.searchsorted(pk, fr), 1, len(pk) - 1)
    return np.where(abs(pk[j] - fr) < abs(pk[j - 1] - fr), pk[j], pk[j - 1])


def make(sid, keys, diff, B, end, beat, beats, onset, rms, u, loud):
    sub0, (n0, n1), (c0, c1), lf, maxc = DIFF[diff]
    nps, cf, lf = n0 + (n1 - n0) * u, c0 + (c1 - c0) * u, lf * (1.4 - .8 * u)  # 느린 곡은 롱노트 많이
    scale, mmax = MODES[keys]
    nps, maxc = nps * scale, min(maxc, mmax)
    # 느린 곡은 기본 격자만으로 목표 밀도가 안 나오니 한 단계 잘게 (가중치로 기본 격자 우선)
    sub = sub0 * 2 if diff != "hard" and sub0 / beat < nps * 1.3 else sub0
    # 셔플 곡: 8분 뒷박이 박의 2/3 자리 → 셋잇단 격자 (8분 [0, 2/3], 16분 [0, 1/3, 2/3])
    fracs = {1: [0], 2: [0, 2 / 3], 4: [0, 1 / 3, 2 / 3]}[sub] if sid in SHUFFLE else np.arange(sub) / sub
    sub = len(fracs)
    step = beat / sub
    ts = (beats[:, None] + np.array(fracs) * beat).ravel()
    ts = ts[ts < end]
    g16 = (beats[:, None] + np.array([0, 1 / 3, 2 / 3] if sid in SHUFFLE else np.arange(4) / 4) * beat).ravel()
    start = ts[0]
    fr = np.round(ts * SR / HOP).astype(int)
    idx = np.arange(len(ts))
    # 격자 자리 바로 그 프레임(±6ms)의 온셋 세기만 봄 → 어긋난 소리는 점수 낮음. easy는 정박 가중 더 크게
    w = np.where(idx % (sub // sub0) == 0, 1.5, 1.0) * np.where(idx % sub == 0, 2.0 if diff == "easy" else 1.0 + .5 * (1 - u), 1.0)  # 센 곡일수록 엇박도
    lw = .3 + 1.4 * np.interp(ts, np.arange(len(loud)) * HOP / SR, loud) ** 2  # 구간 세기(후렴 > 전주·브릿지)
    # 점수 3단계: 온셋 피크 20ms 안 > 약한 피크(하이햇 등)나 소리가 있는 칸 > 완전히 빈 칸(피크 없고 엔벨로프 중앙값 미만)
    near = nearest(librosa.onset.onset_detect(onset_envelope=onset, sr=SR, hop_length=HOP, delta=.03), fr)
    weak = nearest(librosa.onset.onset_detect(onset_envelope=onset, sr=SR, hop_length=HOP, delta=.005), fr)
    hit, whit = abs(near - fr) * HOP / SR < .02, abs(weak - fr) * HOP / SR < .02
    score = np.where(hit, onset[near], np.where(whit | (onset[fr] >= np.median(onset)), .05, .001) * onset[fr]) * w

    total = round(nps * (end - start))
    K = min(round(total * (1 - cf)), int(len(ts) * .85))
    # 2초 칸마다 노트 몫 = 구간 세기에 비례 (후렴이 가장 빽빽), 칸 안에서는 센 박부터
    W, sel = int(2 / step), np.zeros(len(ts), bool)
    bins = np.arange(len(ts)) // W
    # 칸 몫 상한 = 그 칸의 온셋 칸 수 + 여유 1 (소리 없는 자리에 노트 방지), 넘친 몫은 여유 있는 다른 칸에 세기 비례로
    cap = np.minimum(np.bincount(bins, hit) + 1, np.bincount(bins) * .85)
    lwb, want = np.bincount(bins, lw), np.zeros(bins.max() + 1)
    for _ in range(20):
        room = want < cap - 1e-9
        if K - want.sum() < .5 or not room.any(): break
        want[room] += (K - want.sum()) * lwb[room] / lwb[room].sum()
        want = np.minimum(want, cap)
    for bi in range(bins.max() + 1):
        m = np.flatnonzero(bins == bi)
        sel[m[np.argsort(-score[m], kind="stable")[:min(round(want[bi]), int(len(m) * .85))]]] = True
    rest = np.flatnonzero(~sel)  # 조용한 칸에서 못 채운 몫은 남은 칸 중 센 박으로
    sel[rest[np.argsort(-score[rest], kind="stable")[:max(K - sel.sum(), 0)]]] = True
    picked = np.flatnonzero(sel)
    K = len(picked)
    size = {i: 1 for i in picked}
    raw = np.where(hit, onset[near], 0)[picked]  # 동시치기는 강한 온셋(뽑힌 칸 중 상위 20%)에서만
    order = sorted(picked[raw >= np.percentile(raw, 80)], key=lambda i: -score[i])
    extra = total - K
    for cap in range(2, maxc + 1):  # 센 박부터 동시치기
        for i in order:
            if extra <= 0: break
            if size[i] == cap - 1: size[i], extra = cap, extra - 1

    # 롱노트: 소리는 큰데 새 어택이 적은 구간 = 길게 울림
    rmed, omed = np.median(rms) + 1e-9, np.median(onset) + 1e-9
    cands = []
    for k, i in enumerate(picked):
        if size[i] > 1: continue
        if diff == "hard":
            L = 2 * beat
        else:
            gap = (ts[picked[k + 1]] if k + 1 < len(picked) else end) - ts[i]
            if gap < (2 if diff == "easy" else 1.5) * beat: continue
            L = min(gap - beat / 2, (1.5 if diff == "easy" else 3) * beat)
        L = g16[np.searchsorted(g16, min(ts[i] + L, end), "right") - 1] - ts[i]  # 롱노트 끝도 16분 격자 위
        if L < step: continue
        a, b = fr[i], max(librosa.time_to_frames(ts[i] + L, sr=SR, hop_length=HOP), fr[i] + 1)
        cands.append((rms[a:b].mean() / rmed - onset[a + 12:max(b, a + 13)].mean() / omed, i, L))
    lens = {}
    for s, i, L in sorted(cands, reverse=True):
        if len(lens) >= round(lf * K) or s <= 0: break
        if any(abs(ts[i] - ts[j]) < L + lens[j] for j in lens): continue  # 롱노트끼리 안 겹치게
        lens[i] = L

    # 레인: 양손(0-2 / 3-5) 번갈아, 직전 노트 레인·잡고 있는 롱노트 레인 피함
    for tryn in range(10):  # 양손 비율이 치우치면 다른 시드로 다시
        rng = random.Random((f"{sid}-{diff}" if keys == 6 else f"{sid}-{keys}k-{diff}") + ("" if tryn == 0 else str(tryn)))
        busy, prev, hand, notes, d = [-9.0] * keys, set(), 0, [], 1
        hands = lambda l: {0} if 2 * l < keys - 1 else {1} if 2 * l > keys - 1 else {0, 1}  # 5키 가운데 X는 양손
        for i in picked:
            t = ts[i]
            free = [l for l in range(keys) if busy[l] + .05 < t]
            hand = 1 - hand if rng.random() < .75 else hand
            lanes = []
            for h in [hand, 1 - hand, hand][:size[i]]:
                rest = [l for l in free if l not in lanes]
                opts = [l for l in rest if h in hands(l) and l not in prev] or [l for l in rest if l not in prev] or rest
                if not opts: break
                lanes.append(rng.choice(opts))
            if keys == 5 and size[i] == 1 and len(prev) == 1:  # 5키 단타: 이웃 키로 지그재그(Z-S-X-D-C 계단), 가끔 방향 전환·S-D 트릴
                p = min(prev)
                d = -d if rng.random() < .25 or p + d not in range(5) else d
                nx = 4 - p if p in (1, 3) and rng.random() < .2 else p + d
                if nx in free: lanes = [nx]
            for l in lanes:
                n = {"t": round(t * 1000), "lane": l}
                if i in lens and size[i] == 1: n["len"] = round((t + lens[i]) * 1000) - n["t"]
                busy[l] = t + n.get("len", 0) / 1000
                notes.append(n)
            prev = set(lanes)
        left = sum((n["lane"] * 2 < keys - 1) + .5 * (n["lane"] * 2 == keys - 1) for n in notes) / len(notes)
        if .43 <= left <= .57: break
    return {"version": 1, "song": sid, "keys": keys, "difficulty": diff,
            "bpm": round(B, 3), "notes": notes}  # 음원에서 잰 템포 (게임 박자선·롱노트 틱용)


# 셔플(셋잇단) 리듬 곡: 직선 16분 격자 대신 셋잇단 격자 (grid.json에 "shuffle": true)
SHUFFLE = {"13_entry"}

# 구조 기반 생성기(make_structured.py)가 따로 만드는 채보는 덮어쓰지 않음
STRUCTURED = {("03_marsungmin_jiljoo", 6, "normal"), ("03_marsungmin_jiljoo", 5, "normal")}

if __name__ == "__main__":
    only = set(sys.argv[1:])  # 곡 id를 주면 그 곡만 (예: python -I tools/make_charts.py 13_entry)
    for sid in json.loads((ROOT / "songs/index.json").read_text(encoding="utf-8")):
        if only and sid not in only: continue
        meta = json.loads((ROOT / "songs" / sid / "meta.json").read_text(encoding="utf-8"))
        y, _ = librosa.load(ROOT / "songs" / sid / "song.mp3", sr=SR, mono=True)
        onset = librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP)
        rms = librosa.feature.rms(y=y, hop_length=HOP)[0][:len(onset)]
        end = min(meta["durationSec"], len(y) / SR) - 1.0
        beat, beats, B, offs = fit_beats(onset, meta["bpm"], len(y) / SR, meta["firstBeatSec"])
        u, rate = intensity(meta, onset, len(y) / SR)
        # 구간 세기: 4초 평균 음량의 곡 안 순위 (0~1), 가사 구간 중 후렴은 +0.3
        sm = np.convolve(rms, np.ones(int(4 * SR / HOP)) / int(4 * SR / HOP), "same")
        loud = np.argsort(np.argsort(sm)) / len(sm)
        sec = ROOT / "charts" / sid / "sections.json"
        for s in (json.loads(sec.read_text(encoding="utf-8")) if sec.exists() else []):
            if s["type"] == "chorus": loud[int(s["startMs"] * SR / HOP / 1000):int(s["endMs"] * SR / HOP / 1000)] += .3
        loud = np.clip(loud, 0, 1)
        print(f"{sid}: 곡 세기 {u:.2f} (센 온셋 {rate:.1f}/초, 장르 {meta.get('genre')})")
        print(f"{sid}: 엑셀 bpm {meta['bpm']} → 음원 {B:.3f}, 첫 박 {beats[0]:.3f}s (meta {meta['firstBeatSec']}), 16마디 보정 ms {offs}")
        out = ROOT / "charts" / sid
        out.mkdir(parents=True, exist_ok=True)
        # 검사기용 보정 격자 (박 시각 ms)
        (out / "grid.json").write_text(json.dumps({"bpm": round(B, 3), "beatsMs": [round(b * 1000, 3) for b in beats], **({"shuffle": True} if sid in SHUFFLE else {}), "gen": 3}), encoding="utf-8")
        for keys in MODES:
            for diff in DIFF:
                if (sid, keys, diff) in STRUCTURED: continue
                chart = make(sid, keys, diff, B, end, beat, beats, onset, rms, u, loud)
                (out / f"{keys}k-{diff}.json").write_text(json.dumps(chart, ensure_ascii=False), encoding="utf-8")
                print(sid, f"{keys}k", diff, len(chart["notes"]))
