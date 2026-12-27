# [D58-02] 불공 그림에서 공을 지우고 불만 남김 (3D 공 앞에 겹쳐 세우는 그림)
#   python3 blaze.py ../../catch/assets/fire.webp ../assets/blaze.webp      (numpy · pillow 필요)
import sys
import numpy as np
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
CX, CY, R = 123, 100, 98                      # 그림 속 공의 가운데 · 반지름 (view3d.js 의 blaze() 도 같은 값)
ss = lambda lo, hi, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - lo) / (hi - lo), 0, 1))


def blur(v, s):
    p = int(s * 3) + 1
    k = np.exp(-np.arange(-p, p + 1) ** 2 / (2 * s * s))
    k /= k.sum()
    v = np.pad(v, p, mode='edge')
    for ax in (0, 1):
        v = np.apply_along_axis(lambda q: np.convolve(q, k, 'valid'), ax, v)
    return v


a = np.asarray(Image.open(SRC).convert('RGBA')).astype(np.float32)
r, g, b, al = [a[..., i] for i in range(4)]
yy, xx = np.mgrid[0:al.shape[0], 0:al.shape[1]].astype(np.float32)
rr = np.hypot(xx - CX, yy - CY)
inn = 1 - ss(R - 2, R + 2, rr)                # 공 안쪽
fire = ss(.4, .7, (r - b) / np.maximum(r, 1)) * ss(.26, .42, g / np.maximum(r, 1)) * ss(120, 200, r) * (al / 255)      # 불 색인 화소(실밥 · 흰 가죽 빼고)
w = blur(fire, 3) + 1e-4
fill = [blur(c * fire, 3) / w for c in (r, g, b)]                                       # 불 색만 모아 옆으로 번지게
low = ss(118, 175, yy + np.abs(xx - CX) * .12)                                          # 불이 핥는 자리: 공 아래쪽
rim = ss(R - 17, R - 3, rr) * ss(10, 70, yy)                                            #                 · 옆 테두리
keep = np.maximum(np.maximum(low, rim) * ss(.3, .72, blur(fire, 5)), ss(166, 182, yy))
na = (al * (1 - inn) + 255 * inn * keep) * (1 - (1 - ss(24, 70, yy)) * (rr < R + 12))    # 꼭대기에 남는 흰 테 지우기
m = inn * (1 - fire)
out = [c * (1 - m) + f * m for c, f in zip((r, g, b), fill)]
Image.fromarray(np.dstack([*out, na]).clip(0, 255).astype(np.uint8), 'RGBA').save(OUT, quality=90, method=6)
