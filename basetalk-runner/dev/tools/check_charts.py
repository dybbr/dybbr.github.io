"""charts/ 모든 채보가 SPEC.md 규칙을 지키는지 검사. 실행: python -I tools/check_charts.py"""
import json
from collections import Counter
from pathlib import Path
import sys
import numpy as np, librosa

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_charts import STRUCTURED  # 곡 구조·보컬 기반 채보 목록

ROOT = Path(__file__).resolve().parent.parent
SR, HOP = 22050, 128  # 5.8ms 프레임


def strong_onsets(sid):
    """생성기와 따로 구한 '강한 온셋' 시각(ms): 검출된 온셋 중 곡 전체 중앙값보다 센 것."""
    y, _ = librosa.load(ROOT / "songs" / sid / "song.mp3", sr=SR, mono=True)
    env = librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP)
    pk = librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=HOP, delta=.03)
    pk = pk[env[pk] >= np.median(env)]  # 곡 평균 수준보다 센 것만
    return librosa.frames_to_time(pk, sr=SR, hop_length=HOP) * 1000
RULE = {"easy": (1.2, 2.6, 2), "normal": (3, 5, 2), "hard": (6, 9, 3)}  # 6키 초당 노트 범위, 동시치기 상한
MODES = {4: (.8, 2), 5: (1, 3), 6: (1, 3), 8: (1, 3)}  # 키 모드: 초당 노트 배율, 동시치기 상한 (4키는 6키보다 20% 적게)
CASES = [(k, d, (lo * sc, hi * sc, min(mc, mm))) for k, (sc, mm) in MODES.items() for d, (lo, hi, mc) in RULE.items()]
errors, warns = [], []  # 온셋 평균은 품질 참고치 → 경고만 (팀장 결정)
print(f"{'song':28} {'mode':4} {'diff':7} {'notes':>6} {'chords':>6} {'chord%':>6} {'long':>5} {'nps':>5} {'peak2s':>6} {'errAvg':>6} {'err95':>6} {'left%':>5}")
only = set(sys.argv[1:])  # 곡 id를 주면 그 곡만
for sid in json.loads((ROOT / "songs/index.json").read_text(encoding="utf-8")):
    if only and sid not in only: continue
    meta = json.loads((ROOT / "songs" / sid / "meta.json").read_text(encoding="utf-8"))
    ons = strong_onsets(sid)
    grid = json.loads((ROOT / "charts" / sid / "grid.json").read_text(encoding="utf-8"))
    beats = np.array(grid["beatsMs"])
    g16 = (beats[:, None] + np.diff(beats).mean() * (np.array([0, 1 / 3, 2 / 3]) if grid.get("shuffle") else np.arange(4) / 4)).ravel()  # 보정된 16분 격자 (셔플 곡은 셋잇단)
    for keys, diff, (lo, hi, maxc) in CASES:
        c = json.loads((ROOT / "charts" / sid / f"{keys}k-{diff}.json").read_text(encoding="utf-8"))
        assert (c["version"], c["song"], c["keys"], c["difficulty"]) == (1, sid, keys, diff), (sid, keys, diff)
        n = c["notes"]
        ts = [x["t"] for x in n]
        assert n and all(isinstance(t, int) for t in ts) and ts == sorted(ts), (sid, keys, diff, "t 정렬/정수")
        assert all(x["lane"] in range(keys) for x in n), (sid, keys, diff, "lane")
        assert ts[0] >= meta["firstBeatSec"] * 1000 - 80, (sid, keys, diff, "첫 박 전 노트")  # meta 첫 박은 대략값(50ms)+16마디 위상 보정(~30ms) 여유
        assert max(x["t"] + x.get("len", 0) for x in n) <= (meta["durationSec"] - 1) * 1000, (sid, keys, diff, "끝 1초")
        pts = np.array(ts + [x["t"] + x["len"] for x in n if "len" in x])  # 롱노트 끝 포함
        k = np.clip(np.searchsorted(g16, pts), 1, len(g16) - 1)
        off = np.minimum(abs(pts - g16[k - 1]), abs(pts - g16[k]))
        assert off.max() <= 3, (sid, keys, diff, "격자에서 벗어난 노트", pts[off.argmax()], off.max())
        cnt = Counter(ts)
        assert all(v <= maxc for t, v in cnt.items() if t != ts[-1]), (sid, keys, diff, "동시치기 상한")  # 곡 끝 한 방(전 레인)만 예외
        last = {}
        for x in n:
            assert x["t"] > last.get(x["lane"], -1), (sid, keys, diff, "같은 lane 겹침", x)
            last[x["lane"]] = x["t"] + x.get("len", 0)
        if diff == "easy":  # 연속한 두 박자에 같은 레인 없음
            groups = {}
            for x in n: groups.setdefault(x["t"], set()).add(x["lane"])
            g = list(groups.values())
            assert all(not (a & b) for a, b in zip(g, g[1:])), (sid, keys, "easy 같은 레인 연타")
        nps = len(n) / ((ts[-1] - ts[0]) / 1000)
        j, peak = 0, 0
        for i, t in enumerate(ts):  # 2초 창 최대 밀도
            while ts[j] < t - 2000: j += 1
            peak = max(peak, i - j + 1)
        u = np.unique(ts)
        i = np.clip(np.searchsorted(ons, u), 1, len(ons) - 1)
        err = np.minimum(abs(u - ons[i - 1]), abs(u - ons[i]))  # 가장 가까운 강한 온셋까지 ms
        left = sum((x["lane"] * 2 < keys - 1) + .5 * (x["lane"] * 2 == keys - 1) for x in n) / len(n)  # 왼손 비율 (5키 가운데 X는 반반)
        assert .4 <= left <= .6, (sid, keys, diff, "양손 불균형", left)
        print(f"{sid:28} {keys}k   {diff:7} {len(n):6} {sum(v > 1 for v in cnt.values()):6} {sum(v > 1 for v in cnt.values()) / len(cnt):6.0%} "
              f"{sum('len' in x for x in n):5} {nps:5.2f} {peak / 2:6.1f} {err.mean():6.1f} {np.percentile(err, 95):6.1f} {left:5.0%}")
        groups = sum(v > 1 for v in cnt.values()) / len(cnt)  # 동시치기 묶음 / 전체 타이밍
        if diff == "hard" and groups > .25: errors.append(f"{sid} {keys}k hard 동시치기 묶음 {groups:.0%} > 25%")
        lim = 40 if diff == "hard" else 15  # hard는 온셋 칸이 모자라 40ms (팀장 결정, 진짜 기준은 위 격자 검사)
        if (sid, keys, diff) in STRUCTURED: lim = max(lim, 25)  # 보컬 리듬을 따르는 채보라 반주 온셋과는 더 멂
        if err.mean() > lim: warns.append(f"{sid} {keys}k {diff} 온셋 평균 차이 {err.mean():.1f}ms > {lim}ms")
        if not lo <= nps <= hi: errors.append(f"{sid} {keys}k {diff} 초당 노트 {nps:.2f} (허용 {lo}~{hi})")
if warns: print("경고 (온셋 평균, 통과 처리):\n  " + "\n  ".join(warns))
assert not errors, errors
print("OK: 모든 채보 통과")
