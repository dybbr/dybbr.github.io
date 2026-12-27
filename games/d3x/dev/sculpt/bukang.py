# 부캉이 — 원래 그림(join/img/bukang-*.webp · games/*/assets/bk-*.webp)에서 잰 비율대로 새로 빚기 [D57-02]
#   키 1 = 발바닥 ~ 헬멧 꼭대기. 머리가 온몸의 3/5, 볼이 가장 넓고 이마로 갈수록 좁아짐(물방울), 다리는 옷 밑으로 또렷이 보임
#   머리 · 헬멧은 머리 자리(턱 = CH0)에서, 옷 · 몸통 · 팔 · 꼬리는 몸 자리에서 빚은 뒤 put( ) 이 실제 자리에 놓음 → 비율은 HK · CH · UP 만 바꾸면 됨
#   옷 · 헬멧 · 단추도 몸에 맞춘 부캉이 것이 따로 있음(다른 친구들은 common 을 같이 씀)
#   /opt/bl/bin/python bukang.py      →  ../../assets/char/bukang.bin.gz · bukang_lo.bin.gz
#   뼈 자리(SH · NECK · HIP · TAIL)를 바꾸면 chars.js 의 RIG.bukang 도 같이 바꿀 것
import sys, multiprocessing as mp, numpy as np
from sdf import *; import build as B
mir = B.K.mir; AA = np.radians(50); AD = v(np.sin(AA), -np.cos(AA), 0)
UP = .034; HK, CH0, CH = .945, .349, .385                                                 # 몸통이 올라간 만큼(다리 길이) · 머리 크기 · 턱 높이(빚을 때 → 실제)
SH = v(.196, .3, -.006); HIP = v(.118, .172, 0)                                          # chars.js RIG.bukang: 어깨 y = SH + UP · 목 = CH + .015 · 엉덩이 = HIP · 꼬리 y = .125 + UP · 지느러미 = FIN
FIN = (.985, -.05)
def dn(P): return (P - v(0, UP, 0)).astype(F)
def put(p, head): p['V'] = (p['V'] * HK + v(0, CH - CH0 * HK, 0) if head else p['V'] + v(0, UP, 0)).astype(F)
def mis(P, e=.03): Q = P.copy(); Q[:, 0] = np.sqrt(Q[:, 0] ** 2 + e * e) - e * .6; return Q.astype(F)      # 가운데가 접히지 않는 부드러운 좌우 대칭
def arm(s): return SH + AD * s
def yaw(P, a, c=(0, 0, -.03)): q = P - np.asarray(c, F); s, k = np.sin(a), np.cos(a); return np.stack([q[:, 0] * k + q[:, 2] * s, q[:, 1], -q[:, 0] * s + q[:, 2] * k], 1).astype(F) + np.asarray(c, F)

# ---- 머리: 위는 둥글게 좁고 볼에서 가장 넓은 물방울 모양 · 살짝 들린 콧등 ----
def head0(M):
    d = ell(M, (0, .662, -.018), (.247, .286, .256)); d = smin(d, ell(M, (.075, .47, -.012), (.236, .13, .238)), .075); d = smin(d, ell(M, (.115, .55, .08), (.18, .13, .15)), .08); d = smin(d, ell(M, (0, .468, .1), (.205, .12, .172)), .06)      # 이마 · 뒤통수 아래 · 볼 · 턱
    d = smin(d, ell(M, (.012, .555, .212), (.078, .035, .082), (-.16, 0, 0)), .055); return smax(d, .349 - M[:, 1], .035)
MY, MW, MH = .532, .118, .111                                                             # 입: 윗입술 높이 · 반너비 · 깊이
def mouth(M): x, y = M[:, 0], M[:, 1]; k = np.sqrt((x / MW) ** 2 + ((y - MY - .006) / MH) ** 2); return smax((k - 1) * MW * .95, y - MY - .75 * x * x, .012)
def cav(P, d0): M = mir(P); return smax(smax(mouth(M), -(d0 + .105), .02), .09 - M[:, 2], .01)
def fin(P): M = yaw(P, -.55, (0, 0, -.05)); return tube(M, [(0, .88, -.035), (0, .99, -.062), (0, 1.072, -.122), (0, 1.12, -.215)], [.06, .052, .038, .018], [.146, .118, .072, .026], n=72)
def head(P): M = mir(P); d = head0(mis(P)); return smax(smin(d, fin(P), .012), -cav(P, d), .009)
# 하얀 주둥이: (옆으로 돈 각도, 높이) 위에 그린 곡선 안쪽
_MZ = catmull([(a * np.pi / 180 * .29, y, 0) for a, y in ((-16, .588), (0, .604), (9, .601), (17, .586), (25, .56), (32, .542), (39, .544), (47, .56), (55, .565), (63, .551), (70, .52), (75, .48), (77, .44), (75, .4), (69, .365), (58, .338), (40, .315), (0, .305))], 150)[:, :2]
def white(P):
    M = mir(P); u = np.stack([np.arctan2(M[:, 0], M[:, 2] + .02) * .29, M[:, 1]], 1); A = _MZ; Bq = np.roll(_MZ, -1, 0); A = A[:-1]; Bq = Bq[:-1]; bd = np.full(len(P), 9e9); sg = np.zeros(len(P), int)
    for a, b in zip(A, Bq):
        e = b - a; w = u - a; t = np.clip((w @ e) / (e @ e), 0, 1); q = w - t[:, None] * e; bd = np.minimum(bd, (q * q).sum(1)); c = ((a[1] <= u[:, 1]) != (b[1] <= u[:, 1])) & (u[:, 0] < a[0] + (u[:, 1] - a[1]) * e[0] / (e[1] + 1e-12)); sg += c
    ins = sg % 2 == 1; return np.where(ins, -1, 1) * np.sqrt(bd)
def blush(P): M = mir(P); u = np.arctan2(M[:, 0], M[:, 2] + .02) * .29; return np.exp(-(((u - .256) / .066) ** 2 + ((M[:, 1] - .508) / .039) ** 2) ** 3.2)

# ---- 몸 · 팔 · 다리 · 꼬리 ----
def torso(M): return smin(smin(ell(M, (0, .205, 0), (.2, .185, .172)), ell(M, (0, .14, .008), (.224, .112, .196)), .06), cone(M, v(0, .3, 0), v(0, .42, 0), .13, .12), .04)
def armS(M): return smin(cone(M, arm(0), arm(.095), .066, .06), cone(M, arm(.095), arm(.17), .06, .056), .02)
def hand(M):                                              # 벙어리장갑 손: 엄지는 작게 붙고 손가락 골 두 줄
    q = loc(M, arm(.206), (0, 0, AA)); a = ell(q, (0, 0, 0), (.06, .066, .063)); th = cone(q, v(-.014, .03, .036), v(-.022, .0, .061), .023, .018); d = smin(a, th, .02)
    for z in (-.02, .012): d = smax(d, -cone(q, v(.03, -.078, z), v(.07, -.026, z), .0045, .003), .012)
    return d
def leg(M): return cone(M, HIP, v(.132, .055, 0), .082, .074)
def foot(M):
    d = ell(M, (.135, .046, .034), (.087, .051, .12)); d = smin(d, ell(M, (.135, .05, .098), (.076, .046, .055)), .03)
    for x in (.112, .16): d = smax(d, -cone(M, v(x, .026, .172), v(x + (x - .135) * .06, .085, .136), .0055, .003), .013)
    return smax(smin(leg(M), d, .03), .001 - M[:, 1], .012)      # 발바닥은 평평하게
def tail(M):
    a = tube(M, [(0, .15, -.06), (0, .104, -.19), (0, .112, -.315), (0, .15, -.4)], [.105, .074, .046, .03], [.105, .08, .056, .05], n=48)
    u = tube(M, [(0, .122, -.365), (0, .212, -.424), (0, .297, -.456), (0, .362, -.464)], [.034, .031, .021, .009], [.055, .066, .047, .014], n=60)
    l = tube(M, [(0, .162, -.37), (0, .108, -.428), (0, .075, -.486), (0, .064, -.548)], [.032, .028, .019, .008], [.05, .054, .038, .012], n=60); return smin(smin(a, u, .028), l, .028)
def body(P): M = mir(P); B_ = dn(M); return smin(smin(smin(torso(B_), foot(M), .03), smin(armS(B_), hand(B_), .022), .035), tail(B_), .045)
def belly(P): M = mir(P); return np.minimum(smax(ell(M, (0, .165, .1), (.112, .15, .15)), -.03 - M[:, 2], .02), M[:, 1] - .011)      # 하얀 배 · 발바닥

# ---- 유니폼 ----
def folds(M, P):                                          # 겨드랑이에서 퍼지는 접힘 · 배 옆 가로 주름 · 밑단 물결 · 소매 주름 (왼쪽 오른쪽이 조금 다르게)
    x, y, z = M.T; sx = np.where(P[:, 0] > 0, 1., 1.35); ax = np.stack([x - .172, y - .235, z * .8], 1); d = np.linalg.norm(ax, axis=1); an = np.arctan2(ax[:, 1], -ax[:, 0]); sg = np.where(z > 0, 1., -1.2)
    a = np.sin(an * 5 + sg * 1.1 * sx + d * 17) * np.exp(-((d - .085) / .032) ** 2) * ss(.025, .065, d) * .0052
    th = np.arctan2(P[:, 0], z); b = np.sin(th * 7 + .7 + 1.8 * np.sin(y * 23)) * .0052 * ss(.21, .075, y); c = np.sin(th * 3.1 + y * 40) * .0026 * ss(.33, .26, y); e = np.sin(y * 62 + 1.6 * np.sin(th * 2.3) + sx) * .0024 * ss(.12, .2, x) * ss(.05, .1, y) * ss(.22, .16, y)
    s = (M - SH) @ AD; f = np.sin(s * 88 + z * 30 + sx * 2) * .0028 * ss(.02, .06, s); ch = 1 - .9 * ss(.245, .2, x) * ss(.05, .11, z) * ss(.115, .14, y) * ss(.33, .3, y); return (a + b + c + e) * ch + f        # 글자가 붙는 가슴은 팽팽하게
def jb(M): return smin(ell(M, (0, .225, 0), (.217, .18, .19)), ell(M, (0, .125, .006), (.25, .158, .222)), .05)      # 소매 뺀 몸판
CUFF = .118
def slc(M): return smax(cone(M, SH - AD * .02, arm(.125), .078, .09), (M - SH) @ AD - CUFF, .006)      # 소매: 끝을 먼저 자른 뒤 몸판에 이어 붙임(겨드랑이 아래 몸판에 구멍이 안 나게)
def jo0(M): return smin(jb(M), slc(M), .004 + .038 * ss(.095, .045, (M - SH) @ AD))
def jo(P): M = mir(P); y = M[:, 1]; return jo0(M) - folds(M, P) - .0036 * ss(.027, .0225, M[:, 0]) * ss(0, .06, M[:, 2])       # 단추 단은 살짝 도톰
def sl(P): M = mir(P); s = (M - SH) @ AD; return s, np.linalg.norm(M - SH - s[:, None] * AD, axis=1)
HEM = lambda P: .078 + .009 * np.cos(np.arctan2(np.abs(P[:, 0]), P[:, 2]) * 2)
def jersey(P, th=.0115):
    M = mir(P); x, y, z = M.T; j = jo(P); s, rad = sl(P); hy = HEM(P); g = 0
    for q, w in ((np.abs(y - hy - .0165), 1), (np.abs(s - CUFF + .0275) + 9 * (rad > .1), 1), (np.abs(x - .0232) + 9 * (z < .05), .8), (np.abs(s - .004 + 1.6 * (rad - .08) ** 2) + 9 * ((rad > .125) | (y < .19)), 1.25)): g = g + w * .0024 * np.exp(-(q / .0023) ** 2)     # 박음질: 밑단 · 소매 · 단추 단 · 어깨
    j = j + g; d = smax(j, -(j + th), .003); d = smax(d, hy - y, .006); d = smax(d, y - .4, .006); return smax(d, -smax(smax(CUFF - .013 - s, rad - .104, .003), .005 - jb(M), .003), .004)      # 소매 구멍 (몸판은 안 뚫리게)
BT = (.306, .136, .092)
def button(P):
    d = np.full(len(P), 9., F)
    for y in BT:
        z = B.zf(jo, 0, y); e = np.maximum(1e-4, np.linalg.norm(P[:, :2] - v(0, y), axis=1)); ring = np.sqrt((e - .0105) ** 2 + (P[:, 2] - z - .0025) ** 2) - .0036; q = P[:, 2] - z - .0018; disc = np.maximum(e - .0108, np.abs(q) - .0024); r = smin(ring, disc, .0015)
        for a, b in ((.0034, .0034), (-.0034, .0034), (.0034, -.0034), (-.0034, -.0034)): r = np.maximum(r, -(np.linalg.norm(P[:, :2] - v(a, y + b), axis=1) - .0015))
        d = np.minimum(d, r)
    return d

# ---- 헬멧: 짧은 챙 · 크고 둥근 귀 덮개 · 귀 구멍 ----
HC = v(0, .7, -.022); HR = (.277, .3, .295); EF = (.634, -.062); FR = .086                      # 가운데 · 반지름 · 귀 덮개 자리와 크기
def ho(M):                                                # 헬멧 겉면: 둥근 껍데기 + 머리를 감싸는 살(어디서도 머리가 안 비집고 나옴) + 도톰한 귀 덮개
    x, y, z = M.T; h = head0(M); o = smin(ell(M, HC, HR), h - .022, .02); fc = np.sqrt((y - EF[0]) ** 2 + (z - EF[1]) ** 2); return smin(o, smax(h - .033, fc - FR - .01, .03), .022), fc
def yf(ph): return .832 - .1 * ss(.3, 1.45, ph)           # 앞 테두리 높이: 이마는 높고 옆으로 가며 내려옴
def hel(P):
    M = mir(P); x, y, z = M.T; o, fc = ho(mis(P)); ph = np.arctan2(x, z); yr = yf(ph); yc = .615 + (yr - .615) * ss(-.02, .09, z)
    ear = ss(FR + .03, FR - .02, fc); o = smin(o, np.sqrt((fc - .041) ** 2 + o ** 2) - .0085, .006); d = smax(o, -(o + .022 + .009 * ear), .008)        # 귀 구멍 테 · 귀 쪽은 조금 두껍게
    keep = smin(-(y - yc), fc - FR, .045); d = smax(d, keep, .012); d = smin(d, np.sqrt((o + .008) ** 2 + keep ** 2) - .0105, .006)        # 말린 테두리
    d = smax(d, -np.maximum(fc - .0315, -.0155 - o), .004)        # 귀 구멍: 겉만 파서 속은 막힘
    rr = np.sqrt(x * x + z * z); ed = 1 / np.sqrt((np.sin(ph) / .27) ** 2 + (np.cos(ph) / .262) ** 2); ln = .09 * np.maximum(0, np.cos(ph * .98)) ** .8 * ss(1.62, 1.2, ph)      # 앞 테두리 줄을 따라 밖으로 뻗은 챙: 앞이 가장 길고 옆으로 가며 사라짐
    ot = rr - ed; ys = yr - .17 * ot - .9 * np.maximum(0, ot) ** 2; b = smax(np.abs(y - ys) * .95 - .0105, ot - ln, .013); b = smax(b, np.maximum(-.02 - ot, -z), .01); b = smax(b, -(o + .012), .01)
    b = smin(b, np.sqrt((y - ys) ** 2 + (ot - ln + .004) ** 2) - .0125 * ss(0, .045, ln) + 9 * (z < .0), .006); return smin(d, b, .028)      # 챙 끝 테두리

# ---- 이 · 혀 ----
D0 = lambda P: head0(mis(P))
def fangs(P): return np.minimum.reduce([cone(P, v(s * .066, MY + .012, B.zf(D0, s * .066, MY + .012) - .021), v(s * .0635, MY - .0225, B.zf(D0, s * .064, MY - .015) - .018), .0205, .0052) for s in (-1, 1)])
def tongue(P):
    zt = B.zf(D0, 0, MY - MH * .8); return ell(P, (0, MY - MH * .74, zt - .068), (.08, .05, .066))

# ---- 뼈 무게 ----
def w_body(V):
    G = mir(V); M = dn(G); x, y, z = M.T; n = len(V); W = np.zeros((n, 14), F); L = V[:, 0] >= 0; s = (M - SH) @ AD; da = np.linalg.norm(M - SH - np.clip(s, 0, .24)[:, None] * AD, axis=1) - .06; dt = torso(M)
    a = ss(-.045, .05, dt - da) * ss(-.06, .055, s) * ss(.44, .38, y) * ss(.05, .1, y - .02 + x * .2); f = ss(.08, .14, s) * a; hn = ss(.155, .2, s) * f; yg = G[:, 1]
    lg = ss(-.03, .035, dt - np.minimum(leg(G), foot(G))) * ss(.22, .13, yg) * ss(0, .05, x) * (1 - a); sh = lg * ss(.115, .065, yg); tl = ss(-.14, -.215, z) * ss(.1, .055, x); tl = tl * (1 - a); lg = lg * (1 - tl); sh = sh * (1 - tl); t2 = ss(-.28, -.4, z) * tl; W[:, 0] = 1 - np.clip(a + lg + tl, 0, 1); W[:, 10] = tl - t2; W[:, 11] = t2
    for i, w in ((2, a - f), (4, f - hn), (6, lg - sh), (8, sh), (12, hn)): W[L, i] = w[L]; W[~L, i + 1] = w[~L]
    return W
def w_cloth(V):
    M = mir(V); n = len(V); W = np.zeros((n, 14), F); L = V[:, 0] >= 0; s = (M - SH) @ AD; a = ss(-.03, .035, jb(M) - slc(M)) * ss(-.05, .045, s); f = ss(.07, .13, s) * a * .7
    W[:, 0] = 1 - a; W[L, 2] = (a - f)[L]; W[~L, 3] = (a - f)[~L]; W[L, 4] = f[L]; W[~L, 5] = f[~L]; return W

def w_head(V): W = np.zeros((len(V), 15), F); f = ss(.9, .95, V[:, 1]); W[:, 1] = 1 - f; W[:, 14] = f; return W      # 지느러미는 따로 돎(보는 쪽에 넓은 면이 오게)

JOB = None
def run(i): return JOB[i]()
def parts():
    cavf = lambda P: cav(P, D0(P)) - .0045
    inh = lambda V: (ho(mis(V))[0] < -.012) & (V[:, 1] > .87) & (fin(V) > .02) | ((V[:, 1] < .375) & (np.linalg.norm(V[:, [0, 2]], axis=1) < .1))
    def inb(V): V = dn(V); return ((jb(mir(V)) < -.02) & (V[:, 1] > .19) & (V[:, 1] < .36)) | ((jo0(mir(V)) < -.02) & (V[:, 1] > .2) & (sl(V)[0] < .07) & (V[:, 1] < .36)) | (V[:, 1] > .41)      # 허벅지 위쪽은 남김(다리를 크게 들어도 빈 속이 안 보이게)
    inj = lambda V: (jo(V) < -.0085) & (V[:, 1] > .115) & (sl(V)[0] < .07)
    J = [lambda: B.part('head', head, (-.36, .32, -.42), (.36, 1.16, .37), .0052, 10400, w_head, 0, m1=white, m3=cavf, soft=blush, drop=inh, rng=.12),
         lambda: B.part('body', body, (-.5, -.02, -.6), (.5, .49, .24), .0062, 8000, w_body, 0, m1=belly, drop=inb, rng=.12),
         lambda: B.part('jersey', jersey, (-.4, .04, -.27), (.4, .43, .27), .0056, 6400, w_cloth, 1, m1=lambda P: (lambda s, r: np.maximum(.03 - s, r - .122))(*sl(P)), m2=lambda P: (lambda s, r: np.minimum(np.abs(P[:, 1] - HEM(P)) - .0145, np.maximum(np.maximum(CUFF - .0275 - s, r - .112), .01 - jb(mir(P)))))(*sl(P)), drop=inj),
         lambda: B.part('helmet', hel, (-.37, .46, -.36), (.37, 1.03, .43), .0052, 10400, 'head', 2, m1=lambda P: np.maximum(np.abs(P[:, 0]) - .036, .8 - P[:, 1]), drop=lambda V: (ho(mis(V))[0] < -.018) & (V[:, 1] > .85) & (V[:, 2] < .25)),
         lambda: B.part('button', button, (-.03, .06, .1), (.03, .34, .27), .0017, 1500, 'body', 8), lambda: B.part('tongue', tongue, (-.12, .36, .05), (.12, .6, .4), .0045, 520, 'head', 7), lambda: B.part('teeth', fangs, (-.13, .4, .05), (.13, .66, .4), .004, 460, 'head', 6)]
    global JOB; JOB = J
    with mp.get_context('fork').Pool(4) as p: R = p.map(run, range(len(J)), chunksize=1)
    EX, EY, RX, RY = .161, .645, .096, .112; ec = -.27                                    # 눈 그림판: 눈 가운데는 판 가운데보다 조금 아래(눈썹 자리)
    bul = lambda u, w: .0036 + .0105 * np.clip(1 - (u / .75) ** 2 - ((w - ec) / .66) ** 2, 0, 1) ** 2      # 가장자리가 꺾이지 않는 볼록면(꺾이면 비친 빛이 톱니처럼 보임)
    pt = [B.patch('eyes', D0, EX, EY, RX, RY, 21, 25, 'head', 0, bulge=bul, mirror=True, az=.38, dome=lambda u, w: np.sqrt((u / .73) ** 2 + ((w - ec) / .66) ** 2)), B.patch('mouth', D0, 0, MY - MH * .4, MW * 1.5, MH * 1.05, 25, 17, 'head', .0035),
          B.patch('chest', jo, 0, .216, .212, .078, 45, 17, w_cloth, .0044, z0=.4), B.patch('back', jo, 0, .225, .15, .115, 23, 17, w_cloth, .0024, z0=.4, back=True), B.patch('logoH', lambda P: ho(mis(P))[0], 0, .916, .072, .072, 15, 15, 'head', .0024)]
    for p in R + pt:
        for q in p[:1] if p[0] is p[1] else p:
            if q['name'] != 'body': put(q, q['name'] not in ('jersey', 'button', 'chest', 'back'))
    return R, pt, {'eye': [EX, EY, RX, RY], 'mouth': [MY, MW, MH], 'own': 1}

if __name__ == '__main__':
    R, PT, meta = parts()
    for l in (0, 1): B.ao([p[l] for p in R]); B.log('ao', l)
    for p in [p for r in R for p in r if p['name'] == 'body']: k = ss(.03, .008, p['V'][:, 1]); p['AO'] = np.maximum(p['AO'], .82 * k)      # 발바닥은 발을 들었을 때 보이므로 바닥 그늘을 뺌
    B.pack(B.OUT + 'bukang.bin.gz', [p[0] for p in R] + [p[0] for p in PT], meta); B.pack(B.OUT + 'bukang_lo.bin.gz', [p[1] for p in R] + [p[1] for p in PT], meta)
