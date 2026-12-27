# 빚기 → 삼각형 줄이기 → 정확한 겉면 · 법선 → 뼈 무게 · 색 나눔 · 그늘(AO) → games/d3x/assets/char/<종류>.bin.gz
#   /opt/bl/bin/python build.py [종류 …]      (bpy · scikit-image 필요)
import sys, json, gzip, time, struct, numpy as np, bpy
from mathutils.bvhtree import BVHTree
from sdf import *; import kinds as K
OUT = '../../assets/char/'; T0 = time.time()
BONE = ['body', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR', 'tail', 'tail2', 'handL', 'handR']
def log(*a): print(round(time.time() - T0, 1), *a, flush=True)

def decimate(V, I, tri):
    if len(I) <= tri: return V, I
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], I.tolist()); o = bpy.data.objects.new('o', me); bpy.context.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tri / len(I); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    A = np.empty(len(e.vertices) * 3, 'f'); e.vertices.foreach_get('co', A); B = np.empty(len(e.loop_triangles) * 3, 'i'); e.loop_triangles.foreach_get('vertices', B); return A.reshape(-1, 3), B.reshape(-1, 3)
def compact(V, I, keep):                              # keep = 남길 점
    I = I[keep[I].any(1)]; u = np.unique(I); m = np.full(len(V), -1); m[u] = np.arange(len(u)); return V[u], m[I]

# ---- 뼈 무게 ----
def weights(kind, V):
    M = K.mir(V); x, y, z = M.T; n = len(V); W = np.zeros((n, 14), F); L = V[:, 0] >= 0
    if kind == 'head': W[:, 1] = 1; return W
    if kind == 'body': W[:, 0] = 1; return W
    if kind == 'tail': t = ss(-.1, -.2, z); t2 = ss(-.24, -.36, z); W[:, 0] = 1 - t; W[:, 10] = t * (1 - t2); W[:, 11] = t * t2; return W
    s = (M - K.SH) @ K.AD; da = np.linalg.norm(M - K.SH - np.clip(s, 0, .24)[:, None] * K.AD, axis=1) - .06; dt = K.torso(M) if kind != 'cloth' else K.torso(M) - .012
    a = ss(-.045, .05, dt - da) * ss(-.06, .055, s) * ss(.6, .5, y); f = ss(.085, .145, s) * a; hn = ss(.155, .2, s) * f; hd = ss(.445, .505, y) * (1 - a)
    dl = np.linalg.norm(M - np.stack([np.full(n, .106), np.clip(y, .0, .165), 0 * x], 1), axis=1) - .08; lg = ss(.185, .1, y) * ss(-.02, .055, x) if kind in ('skin', 'legs') else 0 * x; sh = lg * ss(.105, .06, y); tl = ss(-.135, -.215, z) * np.maximum(ss(.42, .36, y), ss(-.27, -.29, z)) * ss(.09, .05, x) if kind == 'skin' else 0 * x; t2 = ss(-.27, -.38, z) * tl
    if kind == 'cloth': hd = hd * 0
    r = 1 - np.clip(a + hd + lg + tl, 0, 1); W[:, 0] = r; W[:, 1] = hd; W[:, 10] = tl - t2; W[:, 11] = t2
    for i, w in ((2, a - f), (4, f - hn), (6, lg - sh), (8, sh), (12, hn)): W[L, i] = w[L]; W[~L, i + 1] = w[~L]
    return W

# ---- 한 조각 만들기 ----
def part(name, f, lo, hi, h, tri, wk, pid, m1=None, m2=None, m3=None, soft=None, drop=None, rng=.04):     # rng: 색 나눔 거리값을 담는 폭 (넓을수록 큰 세모 위에서도 경계가 매끈)
    V, I = mc(f, lo, hi, h); V = project(f, V, 2)
    if drop is not None: V, I = compact(V, I, ~drop(V))
    r = []
    for t in (tri, max(60, int(tri * .24))):
        A, B = decimate(V, I, t); A = project(f, A, 3, .006); N = normals(f, A)
        q = np.cross(A[B[:, 1]] - A[B[:, 0]], A[B[:, 2]] - A[B[:, 0]]); B = B[np.linalg.norm(q, axis=1) > 1e-9]
        sd = lambda g: np.full(len(A), 1., F) if g is None else np.clip(chunk(g, A) / rng, -1, 1)
        P = np.stack([sd(m1), sd(m2), sd(m3), np.zeros(len(A), F) if soft is None else np.clip(soft(A), 0, 1)], 1); W = weights(wk, A) if isinstance(wk, str) else wk(A)
        r.append(dict(name=name, V=A, I=B, N=N, P=P, W=W, pid=pid))
    log(name, len(V), '→', [len(q['I']) for q in r], 'tri'); return r

def patch(name, f, cx, cy, hx, hy, nx, ny, wk, off, z0=.6, back=False, bulge=None, uv=(0, 0, 1, 1), mirror=False, az=0, dome=None):   # 겉면에 딱 붙는 그림판 (az: 옆으로 돌아간 자리에서 똑바로 붙이기)
    out = []
    for sg in ((1, -1) if mirror else (1,)):
        u, w = np.meshgrid(np.linspace(0, 1, nx), np.linspace(0, 1, ny)); u, w = u.ravel(), w.ravel(); x = cx * sg + (u * 2 - 1) * hx * (-1 if back else 1); y = cy + (w * 2 - 1) * hy; P = np.stack([x, y, np.full_like(x, -z0 if back else z0)], 1).astype(F); D = v(0, 0, 1 if back else -1)
        if az: a = az * sg; e = v(np.cos(a), 0, -np.sin(a)); D = v(-np.sin(a), 0, -np.cos(a)); C = v(cx * sg, cy, zf(f, cx * sg, cy)); P = (C - D * .2 + e * ((u * 2 - 1) * hx)[:, None] + v(0, 1, 0) * ((w * 2 - 1) * hy)[:, None]).astype(F)
        for _ in range(90): d = chunk(f, P); P += (np.clip(d, -.01, .03) * .85)[:, None] * D
        if dome:                                      # 눈알: 울퉁불퉁한 살을 따라가지 않고 매끈한 볼록면으로 (dome = 눈 타원 안 0 ~ 1 ~ 밖). 눈 밖(눈썹)은 살에 붙임
            q = dome(u * 2 - 1, w * 2 - 1); X = np.stack([np.ones_like(u), u, w, u * u, u * w, w * w], 1); t = (P - (C - D * .2)) @ D; m = q < 1.05; k = np.linalg.lstsq(X[m], t[m], rcond=None)[0]; t2 = X @ k; t2 -= max(0, (t2 - t)[m].max()) * .8; t3 = np.where(q < 2, t2 + (t - t2) * ss(1.02, 1.3, q), t); S = P + D * (t2 - t)[:, None]; P = (P + D * (t3 - t)[:, None]).astype(F)
        N = normals(f, P, .004); o = off + (bulge(u * 2 - 1, w * 2 - 1) if bulge else 0); P = P + ((N - (N + D) * ss(1.5, 1.1, q)[:, None]) if dome else N) * np.reshape(o, (-1, 1)) * np.ones((len(P), 1), F)
        if bulge:                                     # 볼록하게 만든 뒤의 법선
            G = (S - D * np.reshape(o, (-1, 1)) if dome else P).reshape(ny, nx, 3); N0 = N; du = np.gradient(G, axis=1); dw = np.gradient(G, axis=0); N = np.cross(du, dw).reshape(-1, 3); N /= np.linalg.norm(N, axis=1)[:, None]
            if back: N = -N
            if dome: N = N + (N0 - N) * ss(1.25, 1.7, q)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]      # 눈 안쪽은 매끈한 눈알의 법선, 눈썹 쪽은 살의 법선
        i = np.arange((nx - 1) * (ny - 1)); a = i // (nx - 1) * nx + i % (nx - 1); I = np.concatenate([np.stack([a, a + 1, a + nx], 1), np.stack([a + 1, a + nx + 1, a + nx], 1)]); q = uv[0] + u * uv[2], uv[1] + w * uv[3]
        if mirror: q = ((q[0] * .5) + (.5 if sg > 0 else 0), q[1])
        out.append((P.astype(F), I, N.astype(F), np.stack(q, 1).astype(F)))
    n = 0; Is = []
    for o in out: Is.append(o[1] + n); n += len(o[0])
    V = np.concatenate([o[0] for o in out]); d = dict(name=name, V=V, I=np.concatenate(Is), N=np.concatenate([o[2] for o in out]), UV=np.concatenate([o[3] for o in out]), W=weights(wk, V), pid=0); return [d, d]

# ---- 그늘(AO): 온몸을 같이 놓고 점마다 빛이 얼마나 드는지 광선 64개로 잼 ----
RY = None
def ao(parts, others=(), n=64, R=.34):
    global RY
    if RY is None:
        i = np.arange(n) + .5; ph = i * 2.399963; r = np.sqrt(i / n); RY = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)], 1)
    al = list(parts) + list(others); off = np.cumsum([0] + [len(p['V']) for p in al]); V = np.concatenate([p['V'] for p in al]); I = np.concatenate([p['I'] + o for p, o in zip(al, off)]); g = np.array([[-3, 0, -3], [3, 0, -3], [3, 0, 3], [-3, 0, 3]], F); k = len(V); V = np.concatenate([V, g]); I = np.concatenate([I, [[k, k + 2, k + 1], [k, k + 3, k + 2]]]); t = BVHTree.FromPolygons(V.tolist(), I.tolist(), all_triangles=True)
    for p in parts:
        A = np.empty(len(p['V']), F)
        for j, (q, m) in enumerate(zip(p['V'], p['N'])):
            a = np.array([0, 1, 0.]) if abs(m[1]) < .9 else np.array([1., 0, 0]); tx = np.cross(a, m); tx /= np.linalg.norm(tx) + 1e-9; ty = np.cross(m, tx); D = RY @ np.stack([tx, ty, m]); o = q + m * .003; s = 0.
            for d in D:
                h = t.ray_cast(o.tolist(), d.tolist(), R)[3]; s += 1 if h is None else min(1, (h / R) ** .7) * .9
            A[j] = s / n
        p['AO'] = A

def pack(path, parts, meta):
    head = []; blob = b''
    for p in parts:
        n = len(p['V']); I = p['I'].astype(np.uint16 if n < 65535 else np.uint32); w = p['W']; ix = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, ix, 1); ww /= ww.sum(1)[:, None]; wq = np.round(ww * 255).astype(int); wq[:, 0] += 255 - wq.sum(1); ix = np.where(wq > 0, ix, 0)
        A = p.get('AO'); A = np.ones(n) if A is None else A; o = {'n': p['name'], 'v': n, 'i': int(I.size), 'p': p['pid'], 'o': len(blob)}
        blob += np.round(np.c_[p['V'], np.zeros(n)] * 16384).astype('<i2').tobytes() + np.round(np.c_[p['N'], A * 2 - 1] * 127).astype('i1').tobytes() + ix.astype('u1').tobytes() + wq.astype('u1').tobytes()
        if 'UV' in p: blob += np.round(p['UV'] * 65535).astype('<u2').tobytes(); o['uv'] = 1
        else: blob += np.round(np.c_[p['P'][:, :3], p['P'][:, 3] * 2 - 1] * 127).astype('i1').tobytes()
        blob += I.tobytes(); blob += b'\0' * (-len(blob) % 4); head.append(o)
    h = json.dumps({'parts': head, **meta}, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); raw = struct.pack('<I', len(h)) + h + blob; z = gzip.compress(raw, 9); open(path, 'wb').write(z); log(path, len(raw) // 1024, 'KB →', len(z) // 1024, 'KB')

LOHI = ((-.45, -.02, -.56), (.45, 1.17, .4))
PID = dict(skin=0, jersey=1, hat=2, pants=3, shoe=4, hair=5, teeth=6, tongue=7, button=8, tail=9, belt=10, nose=11, sock=12, dark=13)
def zfront(f, x, y): P = np.array([[x, y, .6]], F); 
def zf(f, x, y):
    P = np.array([[x, y, .6]], F)
    for _ in range(80): P[:, 2] -= f(P) * .85
    return float(P[0, 2])

def common():                                         # 같이 쓰는 옷 · 모자 · 바지 · 신발
    R = []; inner = lambda V: (K.jersey_outer(K.mir(V)) - K.folds(K.mir(V)) < -.007) & (V[:, 1] > .14) & (V[:, 1] < .42) & (((K.mir(V) - K.SH) @ K.AD) < .075)
    R.append(part('jersey', K.jersey, (-.36, .06, -.28), (.36, .5, .28), .0062, 4600, 'cloth', 1, m1=lambda P: (lambda s, r: np.maximum(.03 - s, r - .118))(*K.slv(P)), m2=lambda P: np.minimum(np.abs(P[:, 1] - .1 - .012 * np.cos(np.arctan2(np.abs(P[:, 0]), P[:, 2]) * 2)) - .0145 + 9 * (np.abs(P[:, 0]) > 5), (lambda s, r: np.maximum(.098 - s, r - .106))(*K.slv(P))), drop=inner))
    R.append(part('jerseyT', lambda P: K.jersey(P, hem=.166, fat=-.006), (-.36, .1, -.28), (.36, .5, .28), .0062, 4400, 'cloth', 1, m1=lambda P: (lambda s, r: np.maximum(.03 - s, r - .118))(*K.slv(P)), m2=lambda P: (lambda s, r: np.maximum(.098 - s, r - .106))(*K.slv(P)), drop=lambda V: inner(V) & (V[:, 1] > .2)))
    R.append(part('helmet', K.helmet, (-.37, .5, -.34), (.37, 1.03, .42), .0062, 6400, 'head', 2, m1=lambda P: np.maximum(np.abs(P[:, 0]) - .036, .8 - P[:, 1]), drop=lambda V: (ell(V, K.HC, (.284, .275, .282)) < -.02) & (V[:, 1] > .8)))
    R.append(part('cap', K.cap, (-.33, .7, -.33), (.33, 1.03, .46), .0062, 3600, 'head', 2, m2=lambda P: np.minimum(np.maximum(.012 - ell(P, K.HC + v(0, .006, 0), (.283, .262, .278)), .12 - P[:, 2]), .994 - P[:, 1]), drop=lambda V: (ell(V, K.HC + v(0, .006, 0), (.283, .262, .278)) < -.013) & (V[:, 1] > .84)))
    R.append(part('pants', K.legs_pants, (-.24, .03, -.24), (.24, .27, .24), .0075, 1800, 'legs', 3, m1=lambda P: np.maximum(np.abs(P[:, 2] - .0) - .011, .17 - np.abs(P[:, 0])), drop=lambda V: V[:, 1] > .2))
    R.append(part('sock', K.sock, (-.2, .01, -.1), (.2, .2, .1), .008, 360, 'legs', 12, drop=lambda V: (V[:, 1] > .11) | (V[:, 1] < .06)))
    R.append(part('shoe', K.shoe, (-.24, -.02, -.12), (.24, .12, .2), .0062, 2000, 'legs', 4, m1=lambda P: P[:, 1] - .027, m2=lambda P: np.maximum(np.maximum(np.abs(P[:, 2] - .08) - .032, .052 - P[:, 1]), np.abs(np.abs(P[:, 0]) - .108) - .034)))
    R.append(part('belt', K.belt, (-.24, .12, -.2), (.24, .2, .22), .0062, 700, 'body', 10, m1=lambda P: np.maximum(np.abs(P[:, 0]) - .028, .17 - P[:, 2])))
    jo = K.jout
    b = [(0, y, zf(jo, 0, y)) for y in (.17, .255, .34, .42)]; R.append(part('button', lambda P: np.minimum.reduce([ell(P, c, (.0115, .0115, .0062)) for c in b]), (-.03, .14, .1), (.03, .45, .26), .0035, 520, 'body', 8))
    for s in range(3): R.append(part(f'hair{s}', K.hair(s), (-.36, .34, -.46), (.36, .98, .32), .0078, 2600, 'head', 5, drop=lambda V: (ell(V, (0, .685, -.014), (.277, .262, .268)) < -.035) & (V[:, 1] > .72)))
    pt = [patch('chest', jo, 0, .272, .178, .089, 25, 13, 'cloth', .0022, z0=.4), patch('back', jo, 0, .29, .15, .13, 21, 17, 'cloth', .0022, z0=.4, back=True), patch('logoH', lambda P: ell(P, K.HC, (.284, .275, .282)), 0, .905, .078, .078, 13, 13, 'head', .0022), patch('logoC', lambda P: ell(P, K.HC + v(0, .006, 0), (.283, .262, .278)), 0, .9, .078, .078, 13, 13, 'head', .0026)]
    return R, pt

def kind(name):
    k = K.KINDS[name]; f = k['skin']; R = []; M = K.mir
    def drop(V):
        m = M(V); s = (m - K.SH) @ K.AD; jo = K.jersey_outer(m) - K.folds(m); a = (jo < -.017) & (V[:, 1] > (.135 if k['stub'] else -1)) & (V[:, 1] < .425) & (s < .088); b = (ell(V, K.HC, (.27, .26, .266)) < 0) & (V[:, 1] > .87) & ((k['ears'](m) > .02) if k['ears'] else True); return a | b | ((V[:, 1] < .205) & (not k['stub']) & (np.abs(V[:, 0]) < .25))
    cavf = lambda P: np.where(P[:, 1] > .4, k['cav'](P, k['solid'](P)), 1.) - .0045 if k['mouth'] else None
    cheek = lambda V: np.exp(-(((M(V)[:, 0] - .2) / .052) ** 2 + ((V[:, 1] - .592) / .036) ** 2) ** 1.5) * (V[:, 2] > 0)
    m2 = k['m2']; ear = k['ears']
    if name in ('raccoon', 'dog', 'cat', 'rabbit', 'otter'):                                       # 귀 안쪽
        inn = {'raccoon': lambda P: ell(M(P), (.196, .877, .012), (.062, .062, .03), (0, 0, -.42)), 'otter': lambda P: ell(M(P), (.251, .802, .012), (.04, .04, .03), (0, 0, -.9)), 'cat': lambda P: tube(M(P), [v(.18, .84, -.006), v(.18, .84, -.006) + v(.352, .936, -.05) * .19], [.062, .012], [.024, .012], side=(.936, -.352, 0)), 'dog': None, 'rabbit': lambda P: tube(M(P), [(.105, .86, -.016), (.125, 1.03, -.041), (.15, 1.2, -.046), (.176, 1.29, -.03)], [.026, .041, .039, .012], [.022, .022, .022, .01])}[name]
        k['inn'] = inn
    if name == 'raccoon': m2x = m2
    else: m2x = m2 or (k.get('inn'))
    if name == 'cat': c2, i2 = m2, k['inn']; m2x = c2
    R.append(part('skin', f, *LOHI if name != 'rabbit' else ((-.45, -.02, -.3), (.45, 1.42, .4)), .0072, 9200 if k['stub'] else 7000, 'skin', 0, m1=k['m1'], m2=m2x, m3=cavf, soft=cheek, drop=drop))
    if name in ('raccoon', 'cat', 'otter'): R.append(part('earin', lambda P: k['inn'](P) , (-.4, .7, -.1), (.4, 1.15, .08), .006, 420, 'head', 7, drop=lambda V: V[:, 2] < (-.03)))
    if k['tail'] and not k['tail'][1]:
        t = k['tail'][0]; C = catmull([(0, .2, -.13), (0, .2, -.25), (0, .3, -.35), (0, .44, -.385), (0, .53, -.35)], 60)
        ring = (lambda P: .5 * .046 - np.abs(((np.argmin(((P[:, None] - C[None]) ** 2).sum(2), 1) / 59 * .55) % .092) - .046)) if name == 'raccoon' else (lambda P: .37 - P[:, 1] if name == 'cat' else 9 + 0 * P[:, 1]) if name == 'cat' else (lambda P: P[:, 1] * 0 + 1 if name != 'dog' else .37 - P[:, 1])
        R.append(part('tail', lambda P: t(M(P)), (-.13, .02, -.58), (.13, .62, -.04), .0072, 1300, 'tail', 9, m1=ring, drop=lambda V: V[:, 2] > -.12))
    d0 = k['solid']; my, mw, mh = k['my'], k['mw'], k['mh']; zc = zf(d0, 0, my - mh * .45); zt = zf(d0, 0, my - mh * .8)
    if k['mouth']:
        R.append(part('tongue', lambda P: smax(ell(P, (0, my - mh * .74, zt - .066), (mw * .62, mh * .36, .06)), -cone(P, v(0, my - mh * .32, zc + .02), v(0, my - mh * .36, zc - .1), .004, .004), .012), (-.12, .4, .05), (.12, .62, .4), .0045, 420, 'head', 7))
        if name == 'bukang': tt = [(s * mw * .56, my + .012, .021, .05) for s in (-1, 1)]; tf = lambda P: np.minimum.reduce([cone(P, v(x, y, zf(d0, x, y) - .022), v(x * .93, y - l, zf(d0, x, y - l * .6) - .019), r, .0035) for x, y, r, l in tt])
        elif name == 'cat': tt = [(s * mw * .5, my + .008, .012, .028) for s in (-1, 1)]; tf = lambda P: np.minimum.reduce([cone(P, v(x, y, zc - .012), v(x * .95, y - l, zc - .012), r, .003) for x, y, r, l in tt])
        elif name == 'rabbit': tf = lambda P: box(M(P), (.0145, my - .004, zc - .004), (.0135, .024, .008), .006)
        else: tf = lambda P: smax(ell(M(P), (0, my + .004, zc - .05), (mw * .8, .03, .052)), -(P[:, 1] - my + .02), .006)
        R.append(part('teeth', tf, (-.13, .4, .05), (.13, .66, .4), .004, 420, 'head', 6))
    if name in ('raccoon', 'dog', 'cat', 'rabbit', 'otter'):
        ny = {'raccoon': .612, 'dog': .622, 'cat': .594, 'rabbit': .602, 'otter': .628}[name]; nr = {'raccoon': (.034, .025, .022), 'dog': (.04, .029, .026), 'cat': (.02, .014, .014), 'rabbit': (.021, .015, .014), 'otter': (.04, .026, .022)}[name]; nz = zf(d0, 0, ny); R.append(part('nose', lambda P: K.nose(P, (0, ny, nz + .002), nr), (-.07, .5, .1), (.07, .7, .42), .0042, 420, 'head', 11))
    ex, ey, rx, ry = {'bukang': (.132, .672, .098, .118), 'kid': (.108, .652, .082, .1), 'raccoon': (.12, .665, .084, .102), 'rabbit': (.122, .668, .09, .11), 'cat': (.124, .664, .092, .108), 'dog': (.12, .672, .088, .106), 'otter': (.128, .678, .082, .1)}[name]
    bul = lambda u, w: .003 + .0095 * np.sqrt(np.clip(1 - (u / .74) ** 2 - ((w + .16) / .78) ** 2, 0, 1))
    pt = [patch('eyes', d0, ex, ey, rx, ry, 17, 19, 'head', 0, bulge=bul, mirror=True), patch('mouth', d0, 0, my - mh * .4, mw * 1.5, mh * 1.05, 21, 15, 'head', .0035)]
    return R, pt, {'eye': [ex, ey, rx, ry], 'mouth': [my, mw, mh]}

if __name__ == '__main__':
    import os, pickle; os.makedirs(OUT, exist_ok=True); names = [n for n in sys.argv[1:] or ['common'] + list(K.KINDS) if n != 'bukang']      # 부캉이는 bukang.py 가 따로 만듦
    cf = '/tmp/d3x_common.pkl'
    if 'common' in names or not os.path.exists(cf): CR, CP = common(); pickle.dump((CR, CP), open(cf, 'wb'))
    CR, CP = pickle.load(open(cf, 'rb')); by = {p[0]['name']: p for p in CR}
    if 'common' in names:
        body = K.KINDS['kid']['solid']; 
        for l in (0, 1):
            ps = [p[l] for p in CR if p[l]['name'] not in ('cap', 'hair1', 'hair2', 'jerseyT', 'belt')]; ao(ps)
            for n in ('cap',): ao([by[n][l]], [by[q][l] for q in ('jersey', 'hair0')])
            for n in ('hair1', 'hair2'): ao([by[n][l]], [by[q][l] for q in ('jersey', 'cap')])
            ao([by['jerseyT'][l], by['belt'][l]], [by[q][l] for q in ('pants', 'shoe', 'cap')]); log('ao', l)
        pack(OUT + 'common.bin.gz', [p[0] for p in CR] + [p[0] for p in CP], {'bones': BONE}); pack(OUT + 'common_lo.bin.gz', [p[1] for p in CR] + [p[1] for p in CP], {'bones': BONE})
    for n in names:
        if n == 'common': continue
        R, PT, meta = kind(n); oth = ['jersey', 'helmet' if n in ('bukang', 'dog', 'cat', 'rabbit') else 'cap'] + ([] if K.KINDS[n]['stub'] else ['pants', 'shoe'])
        for l in (0, 1): ao([p[l] for p in R], [by[q][l] for q in oth]); log('ao', l)
        pack(OUT + n + '.bin.gz', [p[0] for p in R] + [p[0] for p in PT], meta); pack(OUT + n + '_lo.bin.gz', [p[1] for p in R] + [p[1] for p in PT], meta)
