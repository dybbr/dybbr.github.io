# [D37-01] 힉스필드(Mirelo 효과음 생성)로 만든 소리 → 게임용으로 자르기 · 크기 맞추기 · 작은 mp3 (assets/sfx)
#   python3 make_sfx.py <받은 mp3 폴더> <assets/sfx>   — 원본 이름: 00_crack_hr · 01_crack · 02_ping · 03_whiz · 04_mitt · 06_land · 07_wall · 08_ooh · 09_aww · 10_amb · 12_throw · 14_batdrop · 15_tip · 16_glove · 17_grounder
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
C['ooh'] = cut(load('08_ooh'), 0.0, 4.0, fin=0.3, fout=0.8, peak=-2)
C['aww'] = cut(load('09_aww'), 0.0, 3.0, fin=0.05, fout=0.8, peak=-2)
for k, v in C.items(): save(v, k, '64k' if k in ('ooh', 'aww') else '96k')
# 관중 웅성임: 9초를 1.5초 겹쳐 이어 끝없이 돌게 (이음매 없음)
a = load('10_amb'); L = int(8.5 * SR); X = int(1.5 * SR)
body = a[:L].copy(); tail = a[L:L + X]
f = np.linspace(0, 1, X); body[:X] = body[:X] * np.sqrt(f) + tail * np.sqrt(1 - f)
body = body / np.sqrt((body ** 2).mean()) * 10 ** (-20 / 20)
save(body, 'crowd_loop', '64k')
