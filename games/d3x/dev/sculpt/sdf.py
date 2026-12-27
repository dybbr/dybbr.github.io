# 거리함수(SDF)로 빚는 도구 — 덩어리를 부드럽게 이어 붙이고, 깎고, 옷 주름을 넣은 뒤 그물(mesh)로 뽑는다
import numpy as np
from skimage import measure
F = np.float32

def v(*a): return np.array(a, F)

def rotm(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (X @ Y @ Z).astype(F)

def loc(P, c, rot=None):
    q = P - np.asarray(c, F)
    return q if rot is None else q @ rotm(*rot)

def ell(P, c, r, rot=None):
    q = loc(P, c, rot); r = np.asarray(r, F) * np.ones(3, F)
    k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1) + 1e-6
    return np.where(k0 < .02, -r.min(), k0 * (k0 - 1) / k1)

def cone(P, a, b, ra, rb):                        # 굵기가 변하는 둥근 막대
    a, b = np.asarray(a, F), np.asarray(b, F); d = b - a; t = np.clip((P - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)

def box(P, c, h, r=0, rot=None):
    q = np.abs(loc(P, c, rot)) - (np.asarray(h, F) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r

def catmull(pts, n=48):
    p = np.asarray(pts, F); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []; m = len(p) - 3
    for t in np.linspace(0, m, n):
        i = min(int(t), m - 1); u = t - i; a, b, c, d = p[i:i + 4]
        o.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(o, F)

def tube(P, pts, ra, rb=None, side=(1, 0, 0), n=26):   # 굽은 관. ra = side 쪽 반지름, rb = 그와 직각인 쪽(납작하게)
    c = catmull(pts, n); k = np.linspace(0, 1, n); A = np.interp(k, np.linspace(0, 1, len(ra)), ra).astype(F); B = A if rb is None else np.interp(k, np.linspace(0, 1, len(rb)), rb).astype(F)
    T = np.gradient(c, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; s0 = np.asarray(side, F); bd = np.full(len(P), 9e9, F); bi = np.zeros(len(P), F)
    for i in range(n - 1):                         # 가장 가까운 가운뎃줄 자리
        d = c[i + 1] - c[i]; t = np.clip((P - c[i]) @ d / (d @ d), 0, 1); q = P - c[i] - t[:, None] * d; e = (q * q).sum(1); m = e < bd; bd[m] = e[m]; bi[m] = (i + t)[m]
    i0 = np.minimum(bi.astype(int), n - 2); f = (bi - i0)[:, None]; C = c[i0] * (1 - f) + c[i0 + 1] * f; t = T[i0] * (1 - f) + T[i0 + 1] * f; t /= np.linalg.norm(t, axis=1)[:, None]
    sd = s0 - t * (t @ s0)[:, None]; sd /= np.linalg.norm(sd, axis=1)[:, None] + 1e-9; u = np.cross(t, sd); f = f[:, 0]; a_ = np.maximum(A[i0] * (1 - f) + A[i0 + 1] * f, 2e-3); b_ = np.maximum(B[i0] * (1 - f) + B[i0 + 1] * f, 2e-3)
    q = P - C; z = np.stack([(q * sd).sum(1), (q * u).sum(1), (q * t).sum(1)], 1); r = np.stack([a_, b_, np.minimum(a_, b_)], 1); k0 = np.linalg.norm(z / r, axis=1); k1 = np.linalg.norm(z / (r * r), axis=1) + 1e-6
    return np.where(k0 < .02, -np.minimum(a_, b_), k0 * (k0 - 1) / k1)

def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def grad(f, P, e=.0015):
    g = np.zeros_like(P)
    for i in range(3):
        d = np.zeros(3, F); d[i] = e; g[:, i] = (f(P + d) - f(P - d)) / (2 * e)
    return g

def chunk(f, P, n=600000):
    return np.concatenate([f(P[i:i + n]) for i in range(0, len(P), n)]) if len(P) > n else f(P)

def project(f, P, it=4, mx=.012):
    for _ in range(it):
        d = chunk(f, P); g = grad(lambda q: chunk(f, q), P); s = (g * g).sum(1) + 1e-6; st = (d / s)[:, None] * g; l = np.linalg.norm(st, axis=1)[:, None] + 1e-9; P = P - st * np.minimum(1, mx / l)
    return P.astype(F)

def normals(f, P, e=.0015):
    g = grad(lambda q: chunk(f, q), P, e); return (g / (np.linalg.norm(g, axis=1)[:, None] + 1e-9)).astype(F)

def mc(f, lo, hi, h):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3).astype(F)
    # 굵게 한 번 → 겉 가까운 칸만 촘촘히
    D = chunk(f, G).reshape(n); V, I, _, _ = measure.marching_cubes(D, 0, spacing=(h,) * 3); V = V + lo
    return V.astype(F), I.astype(np.int32)
