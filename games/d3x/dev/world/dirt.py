# 흙 결: 물결 잡음 + 자갈 + 갈퀴 자국으로 높이를 만들고, 거기서 색 · 법선 · 그늘을 뽑는다 (사방이 이어짐)
import numpy as np
from scipy.ndimage import gaussian_filter as gf
from PIL import Image
rng = np.random.default_rng(3); n = 1024; fx = np.fft.fftfreq(n)[:, None]; fy = np.fft.fftfreq(n)[None]; f = np.hypot(fx, fy); f[0, 0] = 1
def noise(b, lo=0, hi=1): z = np.fft.fft2(rng.standard_normal((n, n))) / f ** b * ((f > lo) & (f < hi)); z = np.fft.ifft2(z).real; return (z - z.mean()) / z.std()
h = noise(1.5, .002, .12) * 1.6 + noise(.7, .04, .5) * .55; yy, xx = np.mgrid[0:n, 0:n]
h += noise(1.1, .012, .09) * 1.1                                                      # 발에 다져진 잔 굴곡 (갈퀴 자국은 게임 셰이더가 줄 방향대로)
g = np.zeros((n, n)); tint = np.zeros((n, n))
for k in range(15000):                                                                          # 굵은 모래 · 자갈
    r = 1.1 + 4.4 * rng.random() ** 11; x, y = rng.random(2) * n; R = int(r * 1.6) + 1; ix = np.arange(int(x) - R, int(x) + R + 1); iy = np.arange(int(y) - R, int(y) + R + 1); a = rng.random() * 3.14; X, Y = np.meshgrid(ix - x, iy - y); u = (X * np.cos(a) + Y * np.sin(a)) / r; w = (-X * np.sin(a) + Y * np.cos(a)) / (r * (.6 + .4 * rng.random())); d = 1 - u * u - w * w; m = d > 0; b = np.sqrt(np.maximum(d, 0)) * r * .85; I = np.ix_(iy % n, ix % n); s = g[I]; q = m & (b > s); s[q] = b[q]; g[I] = s; t = tint[I]; t[q] = rng.random() * 2 - .7; tint[I] = t
h = gf(h, .6, mode='wrap') + g; gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0); N = np.stack([-gx * .42, gy * .42, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=-1)[..., None]
ao = np.clip(1 + (h - gf(h, 5, mode='wrap')) * .055, .55, 1.15); sun = np.clip(N @ np.array([-.45, .5, .74]), 0, 1) / .74
big = noise(2.2, .001, .02); base = np.array([.44, .205, .095]); c = base[None, None] * (1 + .045 * big[..., None] + .05 * noise(.6, .1, .5)[..., None] + .07 * noise(1.3, .01, .1)[..., None]); c = c * (1 + np.where(g > 0, tint * .26, 0)[..., None]); c[..., 2] += np.where((g > 0) & (tint > .6), .03, 0); c = np.clip(c * (ao * (.72 + .28 * sun))[..., None], 0, 1)
sr = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); Image.fromarray((sr * 255).astype('u1')).save('/tmp/qa/dirt_c.png'); Image.fromarray(((N * .5 + .5) * 255).astype('u1')).save('/tmp/qa/dirt_n.png')
