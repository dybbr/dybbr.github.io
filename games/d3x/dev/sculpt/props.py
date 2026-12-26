# 야구 물건 빚기: 트로피 · 메달 · 확성기 · 가방 · 보랭통 · 베이스 … → games/d3x/assets/char/props.bin.gz (+ _lo)
#   /opt/bl/bin/python props.py        크기: 반지름 1 안, 앞이 +z. 색 나눔은 m1 · m2 · m3 (음수인 곳이 그 색), 진짜 색은 props.js 에서
import numpy as np
from sdf import *; import build as B, kinds as K
ONE = lambda V: np.eye(14, dtype=F)[np.zeros(len(V), int)]
def poly2(q, p):                                      # 다각형까지 거리 (안쪽이 음수)
    p = np.asarray(p, F); d = np.full(len(q), 9e9, F); s = np.ones(len(q), F); n = len(p)
    for i in range(n):
        a, b = p[i], p[i - 1]; e = b - a; w = q - a; t = np.clip((w @ e) / (e @ e), 0, 1); d = np.minimum(d, ((w - t[:, None] * e) ** 2).sum(1))
        c = np.stack([q[:, 1] >= a[1], q[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]]); s = np.where(c.all(0) | (~c).all(0), -s, s)
    return s * np.sqrt(d)
def ext(d2, z, h, r=0): a, b = d2 + r, np.abs(z) - h + r; return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - r
def lathe(P, p, r=0): return poly2(np.stack([np.hypot(P[:, 0], P[:, 2]), P[:, 1]], 1), p) - r
def cyl(P, c, rad, h, ax=2, r=0): q = P - np.asarray(c, F); i, j = [k for k in range(3) if k != ax]; return ext(np.hypot(q[:, i], q[:, j]) - rad, q[:, ax], h, r)
def tor(P, c, R, r, ax=2): q = P - np.asarray(c, F); i, j = [k for k in range(3) if k != ax]; return np.hypot(np.hypot(q[:, i], q[:, j]) - R, q[:, ax]) - r
def star(n=5, R=1, r=.5): return [(np.sin(i * np.pi / n) * (r if i % 2 else R), np.cos(i * np.pi / n) * (r if i % 2 else R)) for i in range(n * 2)]
XY = lambda P: P[:, :2]
def gem(P, pts, h, w):                                # 모서리 능선이 살아 있는 도톰한 판 (별 · 번개)
    d = poly2(XY(P), pts); k = np.clip(-d / w, 0, 1); hz = h * (k * .82 + .18 * np.sqrt(1 - (1 - k) ** 2)) + .05; return np.where(d < 0, (np.abs(P[:, 2]) - hz) * .7, np.hypot(np.maximum(d, 0), np.maximum(np.abs(P[:, 2]) - .05, 0)))
R = []
def split_paint(V, I, f, gs, it=2, L=.05):            # 색 경계를 지나는 긴 변을 딱 경계에서 쪼갬 → 색 테두리가 톱니 없이 또렷
    for k_ in range(it + 2):
        for g in gs:
            if k_ < 2:                                 # 변 가운데에 다른 색 띠가 숨어 있으면 먼저 반으로
                E = np.unique(np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1), axis=0); d = chunk(g, V); s0 = np.sign(d[E[:, 0]]); m = np.zeros(len(E), bool); ln = np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1)
                for u in (.2, .4, .6, .8): m |= (np.sign(chunk(g, V[E[:, 0]] * (1 - u) + V[E[:, 1]] * u)) != s0) & (s0 == np.sign(d[E[:, 1]]))
                E = E[m & (ln > .1)]
                if len(E): V, I = cut(V, I, f, E, np.full(len(E), .5, F))
                continue
            d = chunk(g, V); E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1); E = np.unique(E, axis=0); a, b = d[E[:, 0]], d[E[:, 1]]; ln = np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1); m = (a * b < 0) & (ln > L); E = E[m]
            if not len(E): continue
            A, C = V[E[:, 0]].copy(), V[E[:, 1]].copy(); lo, hi = np.zeros(len(E), F), np.ones(len(E), F); sa = np.sign(a[m])
            for _ in range(12): t = (lo + hi) / 2; q = chunk(g, A + (C - A) * t[:, None]); up = np.sign(q) == sa; lo = np.where(up, t, lo); hi = np.where(up, hi, t)
            V, I = cut(V, I, f, E, np.clip((lo + hi) / 2, .08, .92))
    return V, I
def cut(V, I, f, E, t):                                # 변 E 를 t 자리에서 쪼개고 둘레 삼각형을 다시 엮음
    A, C = V[E[:, 0]], V[E[:, 1]]; N = project(f, (A + (C - A) * t[:, None]).astype(F), 2, .006); key = {(int(x), int(y)): len(V) + i for i, (x, y) in enumerate(E)}; V = np.concatenate([V, N]); O = []
    for t3 in I.tolist():
        e = [key.get((min(t3[i], t3[(i + 1) % 3]), max(t3[i], t3[(i + 1) % 3]))) for i in range(3)]; k = [i for i in range(3) if e[i] is not None]
        if not k: O.append(t3)
        elif len(k) == 1: i = k[0]; x, y, z = t3[i], t3[(i + 1) % 3], t3[(i + 2) % 3]; O += [[x, e[i], z], [e[i], y, z]]
        elif len(k) == 2:
            i = [j for j in range(3) if e[j] is None][0]; x, y, z = t3[i], t3[(i + 1) % 3], t3[(i + 2) % 3]; p, q = e[(i + 1) % 3], e[(i + 2) % 3]; O += [[z, q, p], [q, x, y], [q, y, p]]
        else: O += [[t3[0], e[0], e[2]], [e[0], t3[1], e[1]], [e[2], e[1], t3[2]], [e[0], e[1], e[2]]]
    I = np.array(O, np.int32)
    return V, I.astype(np.int32)
def sharp(V, I, deg):                                  # 꺾인 각이 큰 모서리는 법선을 나눔 → 평평한 면은 평평하게, 모서리는 또렷하게
    n = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); u = n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12); C = np.cos(np.radians(deg)); at = [[] for _ in V]
    for f, t in enumerate(I.tolist()):
        for k in range(3): at[t[k]].append((f, k))
    J = I.copy(); W, N, src = [], [], []
    for i, l in enumerate(at):
        G = []
        for f, k in l:
            for g in G:
                if any(u[f] @ u[h] > C for h, _ in g): g.append((f, k)); break
            else: G.append([(f, k)])
        done = True
        while done and len(G) > 1:                      # 이어지는 무리 합치기
            done = False
            for a in range(len(G)):
                for b in range(a + 1, len(G)):
                    if any(u[f] @ u[h] > C for f, _ in G[a] for h, _ in G[b]): G[a] += G.pop(b); done = True; break
                if done: break
        for g in G:
            m = sum(n[f] for f, _ in g); m = m / (np.linalg.norm(m) + 1e-12)
            for f, k in g: J[f, k] = len(W)
            W.append(V[i]); N.append(m); src.append(i)
    return np.array(W, F), J, np.array(N, F)
CL = .1
def add(name, f, lo, hi, tri, h=.018, deg=0, m1=None, m2=None, m3=None, flip=False):
    V, I = mc(f, lo, hi, h); V = project(f, V, 2); r = []; gs = [g for g in (m1, m2, m3) if g is not None]
    for t in (tri, max(60, int(tri * .24))):
        A, T = B.decimate(V, I, t); A = project(f, A, 3, .006)
        if gs: A, T = split_paint(A, T, f, gs, 1 if t < tri else 2, .1 if t < tri else .05)
        q = np.cross(A[T[:, 1]] - A[T[:, 0]], A[T[:, 2]] - A[T[:, 0]]); T = T[np.linalg.norm(q, axis=1) > 1e-9]
        if deg:
            A, T, N = sharp(A, T, deg); g = normals(f, A[T[:, 0]]); N = N if np.sign((N[T[:, 0]] * g).sum(1)).mean() > 0 else -N
        else: N = normals(f, A)
        sd = lambda g: np.full(len(A), 1., F) if g is None else np.clip(chunk(g, A) / CL, -1, 1)
        r.append(dict(name=name, V=A, I=T, N=N, P=np.stack([sd(m1), sd(m2), sd(m3), np.zeros(len(A), F)], 1), W=ONE(A), pid=0))
    B.log(name, len(V), '→', [len(q['I']) for q in r], [len(q['V']) for q in r]); R.append(r)

add('star', lambda P: gem(P, star(5, .97, .5), .3, .46) - .025, (-1.05, -1, -.45), (1.05, 1.05, .45), 1600, deg=28)
BT = [(.2, .98), (-.56, -.1), (-.06, -.1), (-.26, -.98), (.62, .24), (.1, .24), (.52, .98)]
add('bolt', lambda P: gem(P, BT, .22, .3) - .025, (-.7, -1.05, -.4), (.75, 1.05, .4), 1300, deg=28)
def heart(P): x, y, z = (P / .8).T; y = y + .1; return (x * x + 2.0 * z * z + y * y - 1 - y * np.cbrt(x * x + .09 * z * z + 1e-5)) * .38
add('heart', heart, (-1.02, -1, -.7), (1.02, 1.02, .7), 1900)

def coin(P, rim=.86, h=.11):
    x, y, z = P.T; r = np.hypot(x, y); th = np.arctan2(y, x); d = ext(r - rim - .009 * np.cos(th * 72) * ss(h, h - .035, np.abs(z)), z, h, .03)
    d = smax(d, -np.maximum(r - rim * .83, h - .028 - np.abs(z)), .015); s = poly2(np.stack([x, y], 1), np.array(star(5, rim * .62, rim * .3))); k = np.clip(-s / .2, 0, 1); e = np.where(s < 0, (np.abs(z) - (h - .02 + .05 * k)) * .8, np.hypot(np.maximum(s, 0), np.maximum(np.abs(z) - h + .03, 0))); d = smin(d, e, .012)
    b = np.hypot(r - rim * .76, ((th * 36 / 2 / np.pi) % 1 - .5) * 2 * np.pi * rim * .76 / 36); return smin(d, np.hypot(b, np.abs(z) - h + .026) - .02, .008)
add('coin', coin, (-.95, -.95, -.2), (.95, .95, .2), 5200, .0135, m1=lambda P: np.minimum(np.hypot(P[:, 0], P[:, 1]) * -1 + .73, poly2(XY(P), np.array(star(5, .53, .26))) - .005), deg=32)
MC = v(0, -.3, 0); add('medal', lambda P: np.minimum(smin(coin((P - MC) / .74) * .74, cyl(P, (0, .36, 0), .07, .05, 2, .02), .03), tor(P, (0, .46, 0), .1, .024)), (-.72, -1.02, -.16), (.72, .62, .16), 3600, .0125, m1=lambda P: np.minimum(np.hypot(P[:, 0], P[:, 1] + .3) * -1 + .54, poly2(XY(P - MC) / .74, np.array(star(5, .53, .26))) * .74), deg=32)
def ribbon(P): x, y, z = P.T; a = box(P, (.2, .76, .02), (.15, .36, .022), .012, (0, 0, -.42)); b = box(P, (-.2, .76, -.03), (.15, .36, .022), .012, (0, 0, .42)); return np.maximum(np.minimum(a, b), y - 1.02 + .0 * x)
add('ribbon', ribbon, (-.6, .3, -.12), (.6, 1.1, .12), 700, .012, m1=lambda P: np.minimum(np.abs(((P - v(.2, .76, .02)) @ rotm(0, 0, -.42))[:, 0]) - .06 + 9 * (P[:, 2] < -.005), np.abs(((P - v(-.2, .76, -.03)) @ rotm(0, 0, .42))[:, 0]) - .06 + 9 * (P[:, 2] >= -.005)), deg=30)

CUP = [(0, -.46), (.34, -.46), (.35, -.41), (.24, -.36), (.1, -.24), (.075, -.12), (.13, -.075), (.13, -.045), (.075, 0), (.19, .05), (.38, .18), (.5, .4), (.545, .7), (.6, .86), (.585, .885), (.545, .87), (.49, .7), (.44, .42), (.33, .24), (0, .13)]
def trophy(P):
    M = K.mir(P); x, y, z = P.T; th = np.arctan2(x, z); r = np.hypot(x, z); q = np.stack([r - .016 * np.cos(th * 18) * ss(.42, .3, y) * ss(.05, .12, y), y], 1); d = poly2(q, CUP) - .012
    h = tube(M, [(.5, .72, 0), (.72, .8, 0), (.88, .62, 0), (.8, .34, 0), (.58, .22, 0), (.44, .26, 0)], [.045, .05, .056, .05, .042, .03], [.045] * 6); d = smin(d, h, .035); d = smin(d, ell(M, (.75, .84, 0), (.05, .06, .05)), .03)
    return smin(d, tor(P, (0, .62, 0), .535, .016, 1), .012)
add('trophy', trophy, (-1, -.52, -.68), (1, .95, .68), 5600, .0155)
add('trophyB', lambda P: smin(box(P, (0, -.6, 0), (.36, .13, .32), .025), box(P, (0, -.82, 0), (.46, .11, .41), .03), .03), (-.52, -.96, -.47), (.52, -.44, .47), 900, .016, m1=lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - .24, np.abs(P[:, 1] + .82) - .06), .39 - P[:, 2]), deg=35)

MG = [(0, -.98), (.19, -.98), (.23, -.92), (.21, -.8), (.16, -.72), (.17, -.5), (.22, -.28), (.33, .06), (.5, .42), (.7, .74), (.66, .77), (.45, .45), (.28, .08), (.15, -.26), (0, -.4)]
def mega(P): x, y, z = P.T; r = np.hypot(x, z); d = lathe(P, MG, .018); d = smin(d, tor(P, (0, .77, 0), .7, .055, 1), .02); d = smin(d, tor(P, (0, .1, 0), .355, .018, 1), .02); h = tube(P, [(-.2, -.42, 0), (-.46, -.5, 0), (-.62, -.3, 0), (-.6, .06, 0), (-.34, .12, 0)], [.05, .058, .062, .058, .05], [.05] * 5); return smin(d, h, .035)
add('megaphone', mega, (-.8, -1.05, -.8), (.8, .9, .8), 4200, .0165, m1=lambda P: np.minimum(np.minimum(.72 - P[:, 1], P[:, 1] + .7), np.maximum(P[:, 0] + .22 + .28 * np.maximum(P[:, 1] + .3, 0), P[:, 1] - .5)))

def bomb(P):
    x, y, z = P.T; A = v(.32, .5, 0); n = v(.44, .9, 0) / np.hypot(.44, .9); q = P - A; t = q @ n; rr = np.linalg.norm(q - t[:, None] * n, axis=1); c = ext(rr - .23, t, .1, .035); d = smin(ell(P, (0, -.14, 0), .76), c, .03); f0 = [(.38, .64, 0), (.45, .82, .02), (.58, .9, .04), (.72, .86, .03), (.8, .94, .0)]
    f = tube(P, f0, [.055] * 5) - .011 * np.sin((x * 1.1 + y * .9) * 60 + np.arctan2(z, x - .55) * 2); return np.minimum(d, f)
add('bomb', bomb, (-.8, -.95, -.8), (.95, 1.05, .8), 4200, .0165, m1=lambda P: .36 - (P - v(.32, .5, 0)) @ (v(.44, .9, 0) / np.hypot(.44, .9)) - .36 - .07, m2=lambda P: .125 - (P - v(.32, .5, 0)) @ (v(.44, .9, 0) / np.hypot(.44, .9)))
def flame(P): a = tube(P, [(0, -.8, 0), (.02, -.35, 0), (.12, .08, 0), (-.06, .5, 0), (.12, .99, 0)], [.26, .5, .42, .21, .015], [.24, .42, .36, .18, .015]); b = tube(P, [(-.18, -.6, 0), (-.5, -.28, .05), (-.44, .1, .05), (-.62, .5, .02)], [.24, .27, .16, .012]); c = tube(P, [(.2, -.6, 0), (.52, -.3, 0), (.5, .04, .04), (.7, .32, .02)], [.24, .26, .15, .012]); return smin(smin(a, b, .1), c, .1)
add('fire', flame, (-.85, -1.05, -.6), (.9, 1.05, .6), 1500, .022)

def clock(P):
    M = K.mir(P); x, y, z = P.T; c = (0, -.1, 0); r = np.hypot(x, y + .1); d = cyl(P, c, .74, .2, 2, .07); d = smax(d, -np.maximum(r - .6, .115 - z), .03); d = smin(d, tor(P, (0, -.1, .17), .665, .05), .02)
    A = v(.46, .66, 0); n = v(.5, .86, 0) / np.hypot(.5, .86); q = M - A; t = q @ n; bell = smax(ell(M, A, .25), .02 - t, .02); bell = smin(bell, ell(M, A + n * .25, .05), .02); st = cone(M, (.36, .5, 0), A, .04, .04); hm = smin(cone(M, (0, .6, 0), (0, .86, 0), .028, .028), ell(M, (0, .9, 0), (.12, .06, .06)), .02); ft = cone(M, (.4, -.7, 0), (.54, -.94, .02), .06, .075)
    return np.minimum(smin(d, np.minimum(st, ft), .03), np.minimum(bell, hm))
add('clock', clock, (-.85, -1.05, -.35), (.85, 1.02, .35), 4400, .0155, m1=lambda P: np.minimum(.545 - P[:, 1] + .2 * np.minimum(np.abs(P[:, 0]), .3) * 0, np.maximum(np.hypot(P[:, 0], P[:, 1] + .1) * -1 + .77, P[:, 1] + .5)), m2=lambda P: np.maximum(np.hypot(P[:, 0], P[:, 1] + .1) - .598, .06 - P[:, 2]))
def magnet(P):
    x, y, z = P.T; yy = y - .2; d2 = np.where(yy > 0, np.abs(np.hypot(x, yy) - .56), np.abs(np.abs(x) - .56)) - .235; d = ext(d2, z, .2, .07); d = np.maximum(d, -.9 - y); return smax(d, -.86 - y, .05) + .012 * np.exp(-((y + .42) / .012) ** 2)
add('magnet', magnet, (-.85, -.95, -.25), (.85, 1.02, .25), 1900, .017, m1=lambda P: P[:, 1] + .42, deg=34)
def cone3(P):
    x, y, z = P.T; r = np.hypot(x, z); k = np.clip((y + .72) / 1.62, 0, 1); rr = .5 + (.095 - .5) * k; b = np.maximum(ss(-.24, -.21, y) * ss(.13, .1, y), ss(.34, .37, y) * ss(.58, .55, y)); d = np.maximum((r - rr + .012 * b) * .96, np.maximum(y - .9, -.76 - y)); d = smax(d, -(np.maximum(r - .06, .8 - y)), .012)
    return smin(d, smin(box(P, (0, -.8, 0), (.68, .055, .68), .045), cyl(P, (0, -.74, 0), .55, .045, 1, .02), .03), .03)
add('cone', cone3, (-.74, -.9, -.74), (.74, .95, .74), 3000, .0165, m1=lambda P: np.minimum(np.maximum(-.225 - P[:, 1], P[:, 1] - .115), np.maximum(.355 - P[:, 1], P[:, 1] - .565)), deg=38)
def cooler(P):
    M = K.mir(P); x, y, z = P.T; d = lathe(P, [(0, -.82), (.56, -.82), (.585, -.76), (.6, -.66), (.625, .5), (0, .5)], .03); d = d + .012 * np.maximum(np.exp(-((y - .34) / .016) ** 2), np.exp(-((y + .56) / .016) ** 2)); lid = lathe(P, [(0, .52), (.66, .52), (.68, .56), (.68, .66), (.63, .7), (.3, .74), (0, .74)], .025); d = np.minimum(d, lid)
    h = tube(M, [(0, .93, 0), (.2, .93, 0), (.3, .86, 0), (.34, .72, 0)], [.045] * 4, [.06] * 4); d = smin(d, h, .02); s = np.minimum(box(M, (.71, .3, 0), (.05, .09, .15), .03), 9); d = smin(d, s, .03); t = smin(cyl(P, (0, -.58, .68), .055, .12, 2, .02), cyl(P, (0, -.62, .76), .045, .1, 1, .015), .02); t = np.minimum(t, box(P, (0, -.49, .77), (.035, .06, .04), .015)); return np.minimum(d, t)
add('cooler', cooler, (-.82, -.9, -.75), (.82, 1.02, .92), 3800, .0165, m1=lambda P: np.minimum(np.minimum(.505 - P[:, 1], P[:, 1] + .765), .675 - np.abs(P[:, 0])), m2=lambda P: np.maximum(.665 - P[:, 2], P[:, 1] + .3), deg=38)
def hurdle(P):
    M = K.mir(P); f = tube(M, [(.82, -.8, 0), (.82, -.2, 0), (.82, .38, 0), (.78, .56, 0), (.6, .62, 0), (.3, .62, 0), (-.1, .62, 0)], [.062] * 7); b = cone(M, (.82, -.84, -.42), (.82, -.84, .42), .062, .062); c = smin(cyl(M, (.82, -.84, -.42), .085, .09, 2, .02), 9, .01); c = np.minimum(c, cyl(M, (.82, -.84, .42), .085, .09, 2, .02)); j = np.minimum(cyl(M, (.82, -.1, 0), .082, .07, 1, .02), cyl(M, (.82, -.72, 0), .09, .07, 1, .02)); bd = box(P, (0, .3, .02), (.74, .15, .032), .02); return np.minimum(np.minimum(smin(f, b, .03), np.minimum(c, j)), bd)
add('hurdle', hurdle, (-.95, -.95, -.55), (.95, .72, .55), 3600, .0165, m1=lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - .735, np.abs(P[:, 1] - .3) - .152), np.abs(P[:, 2] - .02) - .04), m2=lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - .735, np.abs(P[:, 1] - .3) - .148), .3 - np.abs(P[:, 0])), m3=lambda P: np.minimum(np.maximum(.345 - np.abs(P[:, 2]), P[:, 1] + .7), np.minimum(np.maximum(np.abs(P[:, 1] + .1) - .072, .72 - np.abs(P[:, 0])), np.maximum(np.maximum(np.abs(P[:, 1] + .72) - .072, .72 - np.abs(P[:, 0])), np.abs(P[:, 2]) - .1))), deg=38)
def rack(P):
    M = K.mir(P); p = box(M, (.84, -.04, 0), (.06, .84, .085), .025); ft = box(M, (.84, -.86, 0), (.075, .06, .4), .03); lo = box(P, (0, -.7, 0), (.84, .05, .24), .02); hi = box(P, (0, .34, 0), (.84, .045, .17), .02); br = box(M, (.72, .2, 0), (.028, .15, .05), .01, (0, 0, .75))
    for i in range(4): hi = np.maximum(hi, -cyl(P, (-.57 + i * .38, .34, .06), .075, .2, 1)); lo = np.maximum(lo, -cyl(P, (-.57 + i * .38, -.64, .06), .1, .04, 1))
    return np.minimum.reduce([smin(p, ft, .02), lo, hi, br])
add('batrack', rack, (-.98, -.98, -.45), (.98, .86, .45), 3600, .0165, deg=32)
def bag(P):
    M = K.mir(P); x, y, z = P.T; q = np.stack([y + .28, z], 1); r = np.linalg.norm(q / v(.46, .43), axis=1) * .44; fo = .012 * np.sin(np.abs(x) * 26 + y * 7) * ss(.3, .8, np.abs(x)) + .01 * np.sin(np.arctan2(z, y + .28) * 9 + x * 4) * ss(.5, .85, np.abs(x)); d = ext(r - .44 + fo, x, .9, .15) * .9; d = smax(d, -.7 - y, .06)
    d = smin(d, tor(P * v(1, 1, 1) - v(0, -.28, 0), (0, 0, 0), 9, 0, 0), .001) if False else d; pp = np.hypot(np.abs(x) - .78, r - .425) - .022; d = smin(d, pp, .015); st = np.maximum(np.maximum(np.abs(np.abs(x) - .38) - .075, r - .466), -.715 - y); d = smin(d, st, .012); pk = box(P, (0, -.34, .4), (.25, .19, .06), .05); d = smin(d, pk, .03); zp = box(P, (0, .175, 0), (.66, .012, .035), .008); d = smin(d, zp, .008)
    s = np.abs(z); H = np.stack([M[:, 0], y, s], 1); h = tube(H, [(.38, .1, .24), (.36, .36, .2), (.26, .54, .13), (.1, .6, .1), (-.05, .6, .1)], [.055] * 5, [.02] * 5, (0, 0, 1)); g = cone(H, (0, .6, .1), (.11, .6, .1), .045, .045); return np.minimum(d, np.minimum(h, g))
add('bag', bag, (-1.0, -.82, -.56), (1.0, .72, .62), 5200, .0165, m1=lambda P: np.minimum(np.maximum(np.maximum(np.abs(np.abs(P[:, 0]) - .38) - .078, .452 - np.linalg.norm(np.stack([P[:, 1] + .28, P[:, 2]], 1) / v(.46, .43), axis=1) * .44), P[:, 1] - 9), .24 - P[:, 1]), m2=lambda P: np.minimum(np.maximum(np.abs(np.abs(P[:, 0]) - .78) - .026, .43 - np.linalg.norm(np.stack([P[:, 1] + .28, P[:, 2]], 1) / v(.46, .43), axis=1) * .44), np.minimum(np.maximum(np.abs(P[:, 2]) - .035, np.maximum(np.abs(P[:, 1] - .18) - .03, np.abs(P[:, 0]) - .66)), np.maximum(np.maximum(np.abs(P[:, 1] + .23) - .012, np.abs(P[:, 0]) - .22), .44 - P[:, 2]))))
# 베이스 (1 × .2 × 1, 가운데 원점) · 홈플레이트 (바닥 y=0)
def base(P): x, y, z = P.T; m = np.maximum(np.abs(x), np.abs(z)); d = box(P, (0, 0, 0), (.5, .1, .5), .04) - .012 * np.exp(-((m - 0) / .34) ** 4) * ss(0, .08, y); d = d + .008 * np.exp(-((m - .425) / .009) ** 2) * ss(0, .08, y) + .006 * np.exp(-((y - .015) / .008) ** 2) * ss(.45, .48, m); return d
add('base', base, (-.55, -.13, -.55), (.55, .15, .55), 2600, .0085, m1=lambda P: P[:, 1] + .055, deg=38)
PL = [(-.5, -.5), (.5, -.5), (.5, 0), (0, .5), (-.5, 0)]
def plate(P): d2 = poly2(P[:, [0, 2]], PL); y = P[:, 1]; d = ext(d2, y - .07, .07, .008); return smax(d, (y - .14 + (d2 + .055) * .8) * .78, .006)
add('plate', plate, (-.55, -.02, -.55), (.55, .17, .55), 900, .0085, m1=lambda P: -.052 - poly2(P[:, [0, 2]], PL), deg=25)
for i, sfx in ((0, ''), (1, '_lo')):
    L = [p[i] for p in R]
    for p in L: B.ao([p], R=.7)
    B.pack(B.OUT + 'props' + sfx + '.bin.gz', L, {})
