"""SPEC v12 레벨: 채보마다 점수를 매기고, 같은 키 모드·난이도 안 순위(백분위)로 레벨을 나눠 JSON에 "level"로 기록.
점수 = 평균 초당 노트 + 가장 빽빽한 4초 초당 노트×0.6 + 동시치기 비율×3 + 엇박(정박 아닌 노트) 비율×3 + 롱노트 잡은 채 다른 키 비율×2
실행: python -I tools/levels.py [곡 id ...]   (id를 주면 그 곡들끼리만 순위)"""
import json, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
LEVELS = {"easy": [1, 2, 3], "normal": [4, 5, 6], "hard": [7, 8, 9, 10]}


def score(c, beats):
    ts = np.array([n["t"] for n in c["notes"]])
    u, cnt = np.unique(ts, return_counts=True)
    span = (ts[-1] - ts[0]) / 1000
    peak = max(np.searchsorted(ts, t + 4000) - i for i, t in enumerate(ts)) / 4
    k = np.clip(np.searchsorted(beats, u), 1, len(beats) - 1)
    off = (np.minimum(abs(u - beats[k - 1]), abs(u - beats[k])) > 5).mean()  # 박 위에서 5ms 넘게 떨어진 타이밍
    holds = [(n["t"], n["t"] + n["len"], n["lane"]) for n in c["notes"] if "len" in n]
    cross = sum(any(a < n["t"] < b and l != n["lane"] for a, b, l in holds) for n in c["notes"]) / len(ts)
    return len(ts) / span + .6 * peak + 3 * (cnt > 1).mean() + 3 * off + 2 * cross


only = set(sys.argv[1:])
ids = [s for s in json.loads((ROOT / "songs/index.json").read_text(encoding="utf-8")) if (not only or s in only) and (ROOT / "charts" / s / "grid.json").exists()]
for keys in (4, 5, 6, 8):
    for diff, lv in LEVELS.items():
        paths = [p for s in ids if (p := ROOT / "charts" / s / f"{keys}k-{diff}.json").exists()]
        cs = [json.loads(p.read_text(encoding="utf-8")) for p in paths]
        sc = [score(c, np.array(json.loads((p.parent / "grid.json").read_text(encoding="utf-8"))["beatsMs"])) for p, c in zip(paths, cs)]
        rank = np.argsort(np.argsort(sc)) / max(len(sc), 1)  # 0 ≤ 백분위 < 1
        for p, c, r, s in zip(paths, cs, rank, sc):
            c["level"] = lv[int(r * len(lv))]
            p.write_text(json.dumps(c, ensure_ascii=False), encoding="utf-8")
            if only: print(f"{p.parent.name:22} {keys}k {diff:6} 점수 {s:5.2f} Lv{c['level']}")

# [D6-18] 곡 선택 「레벨순」 정렬용 모음 charts/levels.json {곡: {키: {난이도: 레벨}}} (게임이 채보를 다 받지 않아도 되게, 레벨을 바꿀 때마다 같이 갱신)
idx = {}
for p in sorted((ROOT / "charts").glob("*/*k-*.json")):
    k, d = p.stem.split("k-")
    lv = json.loads(p.read_text(encoding="utf-8")).get("level")
    if lv is not None: idx.setdefault(p.parent.name, {}).setdefault(k, {})[d] = lv
(ROOT / "charts" / "levels.json").write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
