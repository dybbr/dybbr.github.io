"""곡 구조 + 보컬 멜로디 기반 채보 (질주 6키·5키 normal). make_charts.py 다음에 실행: python -I tools/make_structured.py
구간은 charts/<id>/sections.json. 파일이 있으면 그 시간을 그대로 쓰고(사람이 고친 값 존중), 없으면 자동 추정해 저장한다."""
import functools, json, sys
from pathlib import Path
import numpy as np, librosa

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_charts import ROOT, SR, HOP, nearest

SID, DIFF = "03_marsungmin_jiljoo", "normal"
H2 = 512  # 구간·음높이 분석용 프레임
KIND = {"Intro": "intro", "Verse": "verse", "Pre-Chorus": "pre", "Chorus": "chorus", "Bridge": "bridge", "Outro": "outro", "Inst": "inst", "Build": "pre", "Instrumental": "inst", "Final": "chorus"}


def segment(y, yh, voiced, bars, tags, lines):
    """가사 태그 순서대로 마디 경계 고르기: 노벨티 + 두 후렴의 반복 유사도 + 후렴 에너지 + 보컬 공백 + 가사 줄 수에 비례한 길이."""
    bf = librosa.time_to_frames(bars, sr=SR, hop_length=H2)
    C = librosa.util.normalize(librosa.util.sync(librosa.feature.chroma_cqt(y=yh, sr=SR, hop_length=H2), bf, pad=False), axis=0)
    M = librosa.util.sync(librosa.feature.mfcc(y=y, sr=SR, hop_length=H2, n_mfcc=13), bf, pad=False)
    M = librosa.util.normalize((M - M.mean(1, keepdims=True)) / M.std(1, keepdims=True), axis=0)
    S = (C.T @ C + M.T @ M) / 2
    n = S.shape[0]  # 열 j = 마디 j (bars[j]~bars[j+1])
    iu = np.triu_indices(n, 1)
    Z = (S - S[iu].mean()) / S[iu].std()
    ker = np.kron([[1, -1], [-1, 1]], np.ones((4, 4)))
    Sp = np.pad(Z, 4, mode="edge")
    nov = np.array([(Sp[i:i + 8, i:i + 8] * ker).sum() for i in range(n)])
    nov = (nov - nov.mean()) / nov.std()
    e = librosa.util.sync(librosa.feature.rms(y=y, hop_length=H2), bf, pad=False)[0]
    e = (e - e.mean()) / e.std()
    v = librosa.util.sync(voiced[None].astype(float), bf, pad=False)[0]
    kinds = [KIND.get(t.split(" ")[0], "verse") for t in tags]  # 모르는 태그는 verse
    T = len(tags)
    expect = np.maximum(lines, 1) / np.maximum(lines, 1).sum() * n  # 가사 없는 [Inst]도 최소 1줄 분량
    nc, nv = max(kinds.count("chorus"), 1), max(kinds.count("verse"), 1)

    def seg_score(k, a, z):  # k번째 태그가 마디 a~z일 때 점수 (경계 a의 노벨티·보컬 공백 + 길이 + 에너지)
        sc = (nov[a] + .5 * (v[a - 1] < .15)) / (T - 1) if a else 0
        sc -= .12 * abs(z - a - expect[k]) + (z - a > 8 and kinds[k] in ("intro", "pre"))
        sc += .5 * e[a:z].mean() * ((kinds[k] == "chorus") / nc - (kinds[k] == "verse") / nv)
        return sc
    # 동적 계획법: f[k][z] = 태그 0..k를 마디 0..z에 배치한 최고 점수 (구간 최소 2마디)
    f = np.full((T, n + 1), -np.inf)
    back = np.zeros((T, n + 1), int)
    for z in range(2, n + 1): f[0][z] = seg_score(0, 0, z)
    for k in range(1, T):
        for z in range(2 * (k + 1), n + 1):
            opts = [(f[k - 1][a] + seg_score(k, a, z), a) for a in range(2 * k, z - 1)]
            f[k][z], back[k][z] = max(opts)
    bnd, z = [n], n
    for k in range(T - 1, 0, -1):
        z = back[k][z]
        bnd.append(z)
    best = (f[T - 1][n], [0] + [int(b) for b in bnd[::-1]])
    return [(t, k, a, z) for t, k, a, z in zip(tags, kinds, best[1], best[1][1:])]


@functools.lru_cache  # 6키·5키가 같은 분석 결과 공유
def analyze(SID):
    """곡 분석: 박 격자, 보컬 분리·음높이, 마디, 구간(sections.json 있으면 그대로). make_lrc.py도 씀."""
    meta = json.loads((ROOT / "songs" / SID / "meta.json").read_text(encoding="utf-8"))
    if not meta["lyrics"].lstrip().startswith("["): meta["lyrics"] = "[Verse]\n" + meta["lyrics"]  # 구간 태그 없는 가사는 통째로 한 구간
    grid = json.loads((ROOT / "charts" / SID / "grid.json").read_text(encoding="utf-8"))
    beats = np.array(grid["beatsMs"]) / 1000
    beat = np.diff(beats).mean()
    y, _ = librosa.load(ROOT / "songs" / SID / "song.mp3", sr=SR, mono=True)
    end = min(meta["durationSec"], len(y) / SR) - 1.0
    yh, yp = librosa.effects.hpss(y)
    # 보컬 분리 (librosa 예제의 REPET-SIM: 반복되는 반주를 빼고 남는 것)
    Sm, ph = librosa.magphase(librosa.stft(y, hop_length=H2))
    Sf = np.minimum(Sm, librosa.decompose.nn_filter(Sm, aggregate=np.median, metric="cosine", width=int(2 * SR / H2)))
    yv = librosa.istft(librosa.util.softmask(Sm - Sf, 10 * Sf, power=2) * Sm * ph, hop_length=H2, length=len(y))
    f0, voiced, _ = librosa.pyin(yv, fmin=110, fmax=880, sr=SR, frame_length=2048, hop_length=H2)
    midi = librosa.hz_to_midi(f0)

    # 마디: 4박 중 킥(저역 타악 온셋)이 가장 센 자리를 1박으로
    kick = librosa.onset.onset_strength(y=yp, sr=SR, hop_length=HOP, fmax=150, n_mels=64)
    snare = librosa.onset.onset_strength(y=yp, sr=SR, hop_length=HOP, fmin=1500, fmax=6000, n_mels=64)
    bfr = np.minimum(np.round(beats * SR / HOP).astype(int), len(kick) - 1)
    p0 = int(np.argmax([kick[bfr[i::4]].mean() for i in range(4)]))
    bars = beats[p0::4]

    sec_path = ROOT / "charts" / SID / "sections.json"
    if sec_path.exists():
        secs = [(s["name"], s["type"], s["startBar"], s["endBar"]) for s in json.loads(sec_path.read_text(encoding="utf-8"))]
    else:
        tags, lines = [], []
        for l in meta["lyrics"].split("\n"):
            if l.startswith("["): tags.append(l.strip("[]")); lines.append(0)
            elif l.strip(): lines[-1] += 1
        secs = segment(y, yh, voiced, bars, tags, lines)
    return meta, grid, beats, beat, y, end, yh, yp, yv, voiced, midi, kick, snare, p0, bars, sec_path, secs


def main(KEYS=6):
    R = KEYS - 1  # 거울 레인: l ↔ R-l (5키는 가운데 X가 자기 자신)
    meta, grid, beats, beat, y, end, yh, yp, yv, voiced, midi, kick, snare, p0, bars, sec_path, secs = analyze(SID)

    # 8분 격자 칸 (normal). 칸 i = 박 i//2 의 (i%2)번째 8분
    ts = (beats[:, None] + np.array([0, beat / 2])).ravel()
    N = int(np.searchsorted(ts, end))
    fr = np.round(ts[:N] * SR / HOP).astype(int)
    env = librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP)
    venv = librosa.onset.onset_strength(y=yv, sr=SR, hop_length=HOP)
    at = lambda x: np.array([x[max(f - 1, 0):f + 2].max() for f in fr])
    near = nearest(librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=HOP, delta=.03), fr)
    hit = abs(near - fr) * HOP / SR < .02  # 실제 온셋이 20ms 안에 있는 칸
    vsc = at(venv) * np.where(hit, 1, .3)  # 보컬 리듬 점수 (반주 온셋과도 겹치면 우대)
    kk, ss, mix = at(kick), at(snare), at(env)

    def pitch(i):  # 칸 동안의 보컬 음높이 (MIDI), 없으면 nan
        a, b = int(ts[i] * SR / H2), int((ts[i] + beat / 2) * SR / H2) + 1
        m = midi[a:b][voiced[a:b]]
        return np.median(m) if len(m) else np.nan

    slot = lambda bar: min((p0 + 4 * bar) * 2, N)  # 마디 → 칸
    rng_ = [(name, kind, 0 if k == 0 else slot(a), N if k == len(secs) - 1 else slot(z)) for k, (name, kind, a, z) in enumerate(secs)]
    notes = []  # (칸, lane, 길이 칸수)
    add = lambda i, l, L=0: notes.append((i, l, L))

    def top(i0, i1, nps, score):  # 구간에서 점수 높은 칸 nps×길이 개, 시간순
        k = max(1, round(nps * (ts[min(i1, N - 1)] - ts[i0])))
        return sorted(i0 + np.argsort(-score[i0:i1], kind="stable")[:k])

    def melody(i0, i1, nps, long_ok):  # 보컬 리듬 따라, 음높이 높으면 오른쪽
        picks = top(i0, i1, nps, vsc)
        ps = np.array([pitch(i) for i in picks])
        lo, hi = (np.nanpercentile(ps, 10), np.nanpercentile(ps, 90)) if np.isfinite(ps).sum() > 3 else (0, 1)
        prev, out = 2, []
        for k, (i, p) in enumerate(zip(picks, ps)):
            l = prev if np.isnan(p) else int(np.clip(round((p - lo) / max(hi - lo, 1) * R), 0, R))
            if l == prev: l = l + 1 if 2 * l < R or 2 * l == R and k % 2 else l - 1  # 5키 가운데 X는 좌우 번갈아  # 같은 레인 연타 피하고 가운데 쪽으로
            L = 0
            nxt = picks[k + 1] if k + 1 < len(picks) else i1
            if long_ok and nxt - i >= 2:  # 길게 끄는 음: 다음 노트 전까지 같은 음높이로 계속 소리 남
                a, b = int(ts[i] * SR / H2), int(ts[nxt - 1] * SR / H2)
                m = midi[a:b]
                if b > a and np.mean(voiced[a:b]) > .6 and np.nanstd(m) < 1.5: L = min(nxt - 1 - i, 4)
            out.append((i, l, L))
            prev = l
        return out

    report = []
    chorus1 = None
    last_chorus = max(k for k, s in enumerate(rng_) if s[1] == "chorus")
    for k, (name, kind, i0, i1) in enumerate(rng_):
        before = len(notes)
        if kind in ("intro", "outro"):  # 응원 구호: 박수 박자에 양손 번갈이 (마디마다 같은 모양)
            beat_slots = [i for i in range(i0, i1) if i % 2 == 0 and hit[i]]  # 실제 박수·드럼 소리가 있는 박만
            if len(beat_slots) < .25 * (i1 - i0) / 2:  # 타악 없는 구호(아카펠라 '오오오~')면 보컬이 시작되는 박
                beat_slots = sorted(i for i in top(i0, i1, 1.4, np.where(np.arange(len(vsc)) % 2 == 0, vsc, 0)))
            for n_, i in enumerate(beat_slots):
                pos = (i // 2 - p0) % 4
                frac = (i - i0) / max(i1 - i0, 1)
                if kind == "outro" and (frac > .66 and pos != 0 or .33 < frac <= .66 and pos % 2): continue  # 점점 줄이기
                add(i, {6: [2, 3, 1, 4], 5: [1, 3, 0, 4]}[KEYS][pos])  # 5키: S·D·Z·C
            desc = "구호 콜앤리스폰스: 4분 박마다 왼손(F·D)·오른손(J·K) 번갈이" + (", 뒤로 갈수록 반박→한 마디에 1개로 줄임" if kind == "outro" else "")
        elif kind in ("verse", "bridge", "inst"):
            notes.extend(melody(i0, i1, 2.6, False))
            desc = "보컬 리듬만 골라 초당 약 2.6개, 음높이 따라 레인 이동, 동시치기·롱노트 없음"
        elif kind == "pre":  # 빌드업: 앞 절반은 4분, 뒤 절반은 8분, 레인은 S→L로 올라가는 계단
            mid = (i0 + i1) // 2
            for n_, i in enumerate([i for i in range(i0, mid) if i % 2 == 0 and hit[i]] + [i for i in range(mid + mid % 2, i1) if hit[i]]):
                add(i, n_ % KEYS)  # 5키: Z-S-X-D-C 지그재그 계단
            desc = "빌드업: 앞 절반 4분음표 → 뒤 절반 8분음표, 레인 S→L 오르는 계단 반복"
        else:  # 후렴. 몸통은 첫 후렴 패턴을 그대로 복사(외워서 치기), 끝 2마디 이름 줄은 매번 같은 대칭 시그니처
            name_from = i1 - 2 * 8
            if chorus1 is None:
                body = [x for x in melody(i0, name_from, 4.2, True) if x[0] + x[2] < name_from]
                strong = (kk[i0:i1] >= np.percentile(kk[i0:i1], 85)) & (ss[i0:i1] >= np.percentile(ss[i0:i1], 85))
                body += [(i, R - l, 0) for i, l, L in body if strong[i - i0] and L == 0]  # 킥+스네어 동시 = 거울 레인 동시치기
                chorus1 = (i0, body)
                desc = "보컬 멜로디 따라(음높이↑ 오른쪽), 길게 끄는 음 롱노트, 킥+스네어 동시 박은 거울 동시치기"
            else:
                desc = "첫 후렴과 같은 패턴(외워서 치기)"
            c0, body = chorus1
            notes.extend((i - c0 + i0, l, L) for i, l, L in body if i - c0 + i0 + L < name_from)
            for n_, i in enumerate(range(name_from, i1, 2)):  # '마성민 오오오오~': F+J → D+K → S+L → D+K 대칭 동시치기
                l = [2, 1, 0, 1][n_ % 4]
                notes.extend([(i, l, 0), (i, R - l, 0)])
            desc += ", 끝 2마디 이름 줄은 F+J→D+K→S+L 대칭 동시치기"
            if k == last_chorus:  # 클라이맥스: 빈 8분 칸 중 타악 센 곳 채우기, 마디 첫 박 동시치기
                used = {i for i, _, _ in notes}
                thr = np.percentile(kk[i0:i1] + ss[i0:i1], 60)
                extra = [i for i in range(i0, name_from) if i not in used and hit[i] and kk[i] + ss[i] >= thr]
                for n_, i in enumerate(extra): add(i, [0, R, 1, R - 1][n_ % 4])
                for i in range(i0, name_from, 8):
                    if i in used: add(i, R - next(l for j, l, _ in notes if j == i))
                desc += "; 마지막 후렴(클라이맥스): 빈 8분 칸을 타악 따라 채우고 마디 첫 박마다 동시치기"
        # 드럼 필인: 구간 마지막 마디에 타악이 몰리면 레인을 쓸어 내려가는 계단
        if kind in ("verse", "pre", "bridge", "inst") and i1 - i0 >= 16:
            perc = [(kk[j:j + 8] + ss[j:j + 8]).sum() for j in range(i0, i1 - 7, 8)]
            if perc[-1] >= 1.3 * np.median(perc):
                f0_ = i1 - 8
                notes[before:] = [x for x in notes[before:] if x[0] < f0_ and x[0] + x[2] < f0_]
                for n_, i in enumerate(range(f0_, i1)): sw = (list(range(KEYS)) + list(range(KEYS - 2, 0, -1)))[n_]; add(i, sw if k % 2 else R - sw)
                desc += "; 끝 마디 드럼 필인 → 레인 쓸기 계단"
        cnt = len(notes) - before
        report.append((name, kind, ts[i0], ts[min(i1, N - 1)], cnt, desc))

    # 마지막 한 방: 마지막 1박 칸 전 레인 동시치기 (SPEC normal 동시치기 2개 예외, 팀장 요청)
    last = max(i for i in range(N) if i % 2 == 0 and hit[i])
    notes = [(i, l, min(L, last - 1 - i)) for i, l, L in notes if i < last] + [(last, l, 0) for l in range(KEYS)]

    # 정리: 같은 칸 같은 레인 중복 제거, 롱노트가 잡은 레인과 겹치면 같은 손 빈 레인으로, 동시치기 2개 상한
    out, busy = [], [-1] * KEYS
    for i in sorted({x[0] for x in notes}):
        group = []
        for _, l, L in sorted([x for x in notes if x[0] == i], key=lambda x: -x[2]):
            if i != last and len(group) >= 2: break
            free = [m for m in range(KEYS) if busy[m] < i and m not in [g[0] for g in group]]
            if not free: continue
            l = l if l in free else min(free, key=lambda m: ((2 * m > R) != (2 * l > R), abs(m - l)))
            group.append((l, L))
            busy[l] = i + L
        out += [{"t": round(ts[i] * 1000), "lane": l, **({"len": round(ts[i + L] * 1000) - round(ts[i] * 1000)} if L else {})} for l, L in group]
    chart = {"version": 1, "song": SID, "keys": KEYS, "difficulty": DIFF, "bpm": grid["bpm"], "notes": out}
    (ROOT / "charts" / SID / f"{KEYS}k-{DIFF}.json").write_text(json.dumps(chart, ensure_ascii=False), encoding="utf-8")
    sec_path.write_text(json.dumps([{"name": nm, "type": kd, "startBar": a, "endBar": z,
                                     "startMs": round(ts[r[2]] * 1000), "endMs": round(ts[min(r[3], N - 1)] * 1000)}
                                    for (nm, kd, a, z), r in zip(secs, rng_)], ensure_ascii=False, indent=1), encoding="utf-8")
    for name, kind, a, b, cnt, desc in report:
        print(f"{name:12} {a:6.1f}~{b:5.1f}s  노트 {cnt:4}  {cnt / max(b - a, .1):4.1f}/s  {desc}")
    print("총", len(out), "노트")


if __name__ == "__main__":
    for k in (6, 5): main(k)
