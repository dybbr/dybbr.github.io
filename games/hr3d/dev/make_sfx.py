# [D37-01] 힉스필드(Mirelo 효과음 생성)로 만든 소리 → 게임용으로 자르기 · 크기 맞추기 · 작은 mp3 (assets/sfx)
#   python3 make_sfx.py <받은 mp3 폴더> <assets/sfx>   — 원본 이름: 00_crack_hr · 01_crack · 02_ping · 18_crack_jam · 23_ping_weak · 03_whiz · 04_mitt · 06_land · 07_wall · 08_ooh · 09_aww · 10_amb · 12_throw · 14_batdrop · 15_tip · 16_glove · 17_grounder
#   원본은 /mnt/project-files/hr3d-proto/sfx-src/ 에 보관
import subprocess, numpy as np, sys, os
SRC, DST = sys.argv[1], sys.argv[2]
SR = 44100
def load(n):
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f'{SRC}/{n}.mp3', '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float64) / 32768
def save(a, name, br='96k'):
    a = np.clip(a, -1, 1); raw = (a * 32767).astype(np.int16).tobytes()
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{DST}/{name}.mp3'], input=raw, check=True)
    print(name, f'{len(a)/SR:.2f}s', os.path.getsize(f'{DST}/{name}.mp3'), 'B')
def cut(a, t0, t1, fin=0.004, fout=0.08, peak=-1.0, hp=0):
    s = a[int(t0 * SR):int(t1 * SR)].copy()
    if hp:  # 낮은 웅웅거림 빼기 (1차 고역 통과)
        k = np.exp(-2 * np.pi * hp / SR); y = np.zeros_like(s); px = py = 0.0
        for i, x in enumerate(s): py = k * (py + x - px); px = x; y[i] = py
        s = y
    n1, n2 = int(fin * SR), int(fout * SR)
    if n1: s[:n1] *= np.linspace(0, 1, n1)
    if n2: s[-n2:] *= np.linspace(1, 0, n2) ** 2
    return s / (np.abs(s).max() + 1e-9) * 10 ** (peak / 20)
def shape(s, pts):   # 손으로 소리 크기 곡선 (시간, 배수)
    t = np.arange(len(s)) / SR; ts, vs = zip(*pts); return s * np.interp(t, ts, vs)
C = {}
C['crack_hr'] = cut(load('00_crack_hr'), 0.0, 1.0, fout=0.35, hp=60)
C['crack'] = cut(load('01_crack'), 0.15, 0.62, fout=0.2, hp=60)
C['ping'] = cut(load('02_ping'), 0.0, 0.7, fout=0.3, hp=80)
w = cut(load('03_whiz'), 0.2, 0.72, fin=0.0, fout=0.0, hp=120)
C['whiz'] = shape(w, [(0, 0), (0.17, 0.35), (0.25, 1.0), (0.31, 0.5), (0.52, 0)]); C['whiz'] /= np.abs(C['whiz']).max() / 0.85
C['mitt'] = cut(load('04_mitt'), 0.02, 0.5, fout=0.2, hp=50)
C['land'] = cut(load('06_land'), 0.57, 1.25, fout=0.3, hp=40)
C['wall'] = cut(load('07_wall'), 1.02, 1.5, fout=0.2, hp=40)
C['throw'] = cut(load('12_throw'), 0.55, 0.95, fin=0.01, fout=0.15, hp=80)
C['batdrop'] = cut(load('14_batdrop'), 0.0, 1.4, fout=0.25, hp=60)
C['tip'] = cut(load('15_tip'), 0.02, 0.45, fout=0.15, hp=60)
C['glove'] = cut(load('16_glove'), 0.0, 0.4, fout=0.15, hp=60)
C['grounder'] = cut(load('17_grounder'), 0.9, 1.5, fout=0.2, hp=40)
# 12-08 마무리: 맞는 자리별 타격음 — 손잡이에 먹힌 「퍽」(나무) · 알루미늄 빗맞음 「텅」 (같이 만든 배트 끝 · 정타2 · 알루미늄 정타는 잡음이 많거나 소리가 아니라서 뺌)
C['crack_jam'] = cut(load('18_crack_jam'), 0.0, 0.5, fout=0.25, hp=60)
C['ping_weak'] = cut(load('23_ping_weak'), 0.0, 0.45, fout=0.2, hp=80)
C['ooh'] = cut(load('08_ooh'), 0.0, 4.0, fin=0.3, fout=0.8, peak=-2)
C['aww'] = cut(load('09_aww'), 0.0, 3.0, fin=0.05, fout=0.8, peak=-2)
# 12-08 마무리: 크기를 「귀로 느끼는 크기」로 맞춤 (A 가중 · 가장 큰 0.1초) → 게임 코드의 배수가 곧 소리 차이
#   짧고 뾰족한 소리(알루미늄 「깡」 · 「딱」)는 봉우리만 커서 작게 들림 → 앞을 내다보는 리미터로 봉우리만 눌러 찢어지지 않게
def aweight(a):
    A = np.fft.rfft(a); f = np.maximum(np.fft.rfftfreq(len(a), 1 / SR), 1); f2 = f * f
    ra = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)); ra /= 0.7943
    return np.fft.irfft(A * ra, len(a))
def loud(a):
    b = aweight(a); w = int(0.1 * SR); return 20 * np.log10(max(np.sqrt((b[i:i + w] ** 2).mean()) for i in range(0, max(1, len(b) - w), w // 4)) + 1e-12)
def limit(a, ceil_db=-0.8, look_ms=1.5, rel_ms=70):
    from numpy.lib.stride_tricks import sliding_window_view
    c = 10 ** (ceil_db / 20); n = len(a); la = max(2, int(look_ms * SR / 1000))
    need = np.minimum(1.0, c / (np.abs(a) + 1e-12))
    g = sliding_window_view(np.concatenate([need, np.ones(la)]), la + 1).min(axis=1)[:n]
    g = np.convolve(np.concatenate([np.ones(la), g]), np.ones(la) / la, 'valid')[:n]   # 부드럽게 줄임
    r = np.exp(-1 / (rel_ms * SR / 1000)); out = np.empty(n); cur = 1.0
    for i in range(n): cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * r; out[i] = cur
    return a * out
LOUD = -20.0   # 효과음 기준 크기 (dBA, 0.1초)
for k in ['crack_hr', 'crack', 'crack_jam', 'ping', 'ping_weak', 'tip', 'mitt', 'whiz', 'throw', 'glove', 'wall', 'land', 'grounder', 'batdrop']:
    v = C[k]
    for _ in range(4):   # 눌러서 작아진 만큼 다시 키움 (뾰족한 소리는 몇 번)
        v = limit(v * 10 ** ((LOUD - loud(v)) / 20), rel_ms=30)
        if abs(loud(v) - LOUD) < 0.6: break
    C[k] = v
    print(f'  크기 맞춤 {k:10s} → {loud(C[k]):6.1f} dBA · 봉우리 {20 * np.log10(np.abs(C[k]).max()):5.1f} dB')
for k, v in C.items(): save(v, k, '64k' if k in ('ooh', 'aww') else '96k')
# 관중 웅성임: 9초를 1.5초 겹쳐 이어 끝없이 돌게 (이음매 없음)
a = load('10_amb'); L = int(8.5 * SR); X = int(1.5 * SR)
body = a[:L].copy(); tail = a[L:L + X]
f = np.linspace(0, 1, X); body[:X] = body[:X] * np.sqrt(f) + tail * np.sqrt(1 - f)
body = body / np.sqrt((body ** 2).mean()) * 10 ** (-20 / 20)
save(body, 'crowd_loop', '64k')
