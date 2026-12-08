# [D37-01] 힉스필드 질감 사진 → 이어붙여도 티 안 나는 '디테일' 타일 (평균 대비 밝기·색 비율, 0.5 = 1배)
#   python3 make_ground_tex.py <원본.png> <출력.jpg> [크기 512] [큰 얼룩 빼기 0~1] [대비 감마] [얼룩 흐림 N/?]
#   잔디: 512 0.85 0.62 · 흙: 512 1 1 24 · 트랙: 512 0.85 0.62 (원본 /mnt/project-files/hr3d-proto/ground-src/)
import sys, numpy as np
from PIL import Image, ImageFilter
src, dst = sys.argv[1], sys.argv[2]
def s2l(a): return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
def blur_wrap(a, sig):
    # 주기적 가우시안 (FFT)
    N = a.shape[0]; f = np.fft.fftfreq(N)
    k = np.exp(-2 * (np.pi * sig) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.stack([np.real(np.fft.ifft2(np.fft.fft2(a[..., c]) * k)) for c in range(a.shape[2])], -1)
OUT = int(sys.argv[3]) if len(sys.argv) > 3 else 512
flat = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
im = Image.open(src).convert('RGB')
a = s2l(np.asarray(im).astype(np.float64) / 255)
N = a.shape[0]
mu = a.reshape(-1, 3).mean(0)
# 1) 이음매 없애기: 반 칸 민 그림과 분산 보존 섞기 (가운데는 원본, 가장자리는 민 그림)
x = np.linspace(0, 1, N, endpoint=False) + 0.5 / N
w1 = np.clip(1 - np.abs(x - 0.5) * 2, 0, 1); w1 = w1 * w1 * (3 - 2 * w1)
w = (w1[:, None] * w1[None, :])[..., None]
b = np.roll(np.roll(a, N // 2, 0), N // 2, 1)
t = (w * (a - mu) + (1 - w) * (b - mu)) / np.sqrt(w * w + (1 - w) ** 2) + mu
t = np.clip(t, 0, None)
# 2) 큰 얼룩 빼기 (큰 무늬는 구장 그림이 맡음) — flat 만큼
SG = float(sys.argv[6]) if len(sys.argv) > 6 else 10
lo = blur_wrap(t, N / SG)
t = t / np.maximum(lo, 1e-4) * (lo * (1 - flat) + mu * flat)
# 3) 평균 대비 비율 → 0.5 기준으로 저장
f = t / t.reshape(-1, 3).mean(0)
G = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
f = f ** G; f = f / f.reshape(-1, 3).mean(0)
sc = np.ones(3)
for _ in range(6):  # 잘린 밝은 곳 때문에 평균이 내려가지 않게 다시 맞춤
    m = np.clip(f * 0.5 * sc, 0, 1).reshape(-1, 3).mean(0); sc *= 0.5 / m
v = np.clip(f * 0.5 * sc, 0, 1)
img = Image.fromarray((v * 255 + 0.5).astype(np.uint8))
if OUT != N: img = img.resize((OUT, OUT), Image.LANCZOS)
img.save(dst, quality=90, optimize=True)
q = np.asarray(img).astype(float) / 255 * 2
print(dst, 'mean', q.reshape(-1, 3).mean(0).round(3), 'clip%', round(float((f * 0.5 > 1).mean() * 100), 2), 'p5/p95', np.percentile(q, [5, 95]).round(2))
