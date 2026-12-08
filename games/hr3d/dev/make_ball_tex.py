# [D37-01] 홈런 더비 3D — 진짜 야구공 실밥 질감 만들기 (12-08 마무리)
#   솔기 곡선(단위 구): p(t) = (a cos t + b cos 3t, a sin t - b sin 3t, 2 sqrt(ab) sin 2t), a + b = 1  (테니스공 · 야구공 곡선)
#   빨간 실밥 108땀이 솔기 양쪽에 「V」 모양으로. 지도 = three.js SphereGeometry 의 uv (가로 = 경도 φ, 세로 = 위도 θ)
#   공 모델 축: z 축으로 돌면 실밥 4줄(포심) · (0.707, 0.707, 0) 축으로 돌면 2줄(투심) → game.js SEAM2
#   쓰는 법: python3 dev/make_ball_tex.py  → assets/ball.jpg (색) · assets/ball_h.jpg (높낮이)
import numpy as np, os
from PIL import Image, ImageFilter
W, H = 1024, 512
B = 0.33; A = 1 - B; C = 2 * np.sqrt(A * B)
N = 24000
t = np.linspace(0, 2 * np.pi, N, endpoint=False)
P = np.stack([A * np.cos(t) + B * np.cos(3 * t), A * np.sin(t) - B * np.sin(3 * t), C * np.sin(2 * t)], 1)
dP = np.stack([-A * np.sin(t) - 3 * B * np.sin(3 * t), A * np.cos(t) - 3 * B * np.cos(3 * t), 2 * C * np.cos(2 * t)], 1)
seg = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1); S = np.concatenate([[0], np.cumsum(seg)[:-1]]); L = seg.sum()
Nn = np.cross(P, dP); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
# 화소 → 구 위의 점 (three.js SphereGeometry: x = -cos φ sin θ, y = cos θ, z = sin φ sin θ)
u = (np.arange(W) + 0.5) / W; v = (np.arange(H) + 0.5) / H
phi, th = np.meshgrid(u * 2 * np.pi, v * np.pi)
X = np.stack([-np.cos(phi) * np.sin(th), np.cos(th), np.sin(phi) * np.sin(th)], -1).reshape(-1, 3).astype(np.float32)
# 가장 가까운 솔기 점: 거친 표(1/24) → 주변 정밀
coarse = P[::24].astype(np.float32)
idx = np.empty(len(X), np.int64)
for i in range(0, len(X), 8192):
    d2 = ((X[i:i + 8192, None, :] - coarse[None]) ** 2).sum(-1); idx[i:i + 8192] = d2.argmin(1) * 24
best = idx.copy(); bd = np.full(len(X), 1e9, np.float32)
for o in range(-30, 31):
    j = (idx + o) % N; d2 = ((X - P[j]) ** 2).sum(-1)
    m = d2 < bd; bd[m] = d2[m]; best[m] = j[m]
s = S[best]; d = ((X - P[best]) * Nn[best]).sum(-1)          # s = 솔기 따라 거리 · d = 솔기에서 옆으로(부호 있음)
s = s.reshape(H, W); d = d.reshape(H, W)
rng = np.random.default_rng(7)
def blur(a, r):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)); return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
# 가죽: 미색 + 얼룩(손때) + 잔결
n1 = blur(rng.random((H, W)), 6); n2 = blur(rng.random((H, W)), 1.2); n3 = rng.random((H, W))
col = np.zeros((H, W, 3), np.float32)
base = np.array([0.955, 0.94, 0.905]); dirt = np.array([0.86, 0.82, 0.74])
k = np.clip((n1 - 0.45) * 3, 0, 1) * 0.35 + np.exp(-(np.abs(d) / 0.07) ** 2) * 0.45   # 솔기 둘레가 조금 더 때 탐
col[:] = base; col = col * (1 - k[..., None]) + dirt * k[..., None]
col *= (0.985 + 0.03 * n2)[..., None]; col *= (0.99 + 0.02 * n3)[..., None]
hgt = 0.5 + 0.06 * (n2 - 0.5) + 0.03 * (n3 - 0.5)
# 솔기 홈 (가죽 두 장이 맞물린 줄)
g = np.exp(-(np.abs(d) / 0.009) ** 2)
col *= (1 - 0.32 * g)[..., None]; hgt -= 0.22 * g
# 실밥 108땀: 양쪽에 같은 쪽으로 기운 다리 → V(셰브런). (s, |d|) 평면에서 선분까지 거리
NS = 108; sp = L / NS; D_IN, D_OUT, SKEW, TW = 0.016, 0.082, 0.05, 0.0105
ad = np.abs(d)
sk = (s / sp) % 1.0 * sp                       # 땀 안에서 위치
best_r = np.full((H, W), 1e9, np.float32)
for shift in (-sp, 0.0, sp):
    ax, ay = shift, D_IN; bx, by = shift + SKEW, D_OUT
    px, py = sk, ad; vx, vy = bx - ax, by - ay
    tt = np.clip(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1)
    r = np.hypot(px - (ax + tt * vx), py - (ay + tt * vy)); best_r = np.minimum(best_r, r)
thread = np.clip(1 - best_r / TW, 0, 1)                         # 실 단면 (가운데 1)
prof = np.sqrt(np.clip(1 - (best_r / TW) ** 2, 0, 1))
sh = np.clip(1 - best_r / (TW * 2.2), 0, 1) * 0.25              # 실 아래 그늘
col *= (1 - sh)[..., None]
red = np.array([0.80, 0.10, 0.12]) * (0.8 + 0.25 * prof)[..., None]
a = np.clip(thread * 2.2, 0, 1)[..., None]
col = col * (1 - a) + red * a
hgt += 0.38 * prof - 0.08 * sh
# 실 들어가는 구멍 (다리 양 끝 짙은 점)
for shift in (-sp, 0.0, sp):
    for (hx, hy) in ((shift, D_IN), (shift + SKEW, D_OUT)):
        r = np.hypot(sk - hx, ad - hy); hole = np.exp(-(r / 0.006) ** 2) * (1 - thread)
        col *= (1 - 0.35 * hole)[..., None]; hgt -= 0.1 * hole
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
Image.fromarray(np.clip(col * 255, 0, 255).astype(np.uint8)).save(os.path.join(out, 'ball.jpg'), quality=90)
Image.fromarray(np.clip(hgt * 255, 0, 255).astype(np.uint8)).save(os.path.join(out, 'ball_h.jpg'), quality=90)
print('솔기 길이', round(L, 3), '땀 간격', round(sp, 4), '→ assets/ball.jpg · ball_h.jpg')
