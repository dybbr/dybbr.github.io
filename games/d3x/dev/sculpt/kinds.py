# 캐릭터 빚기 — 키 1 = 발바닥 ~ 모자 꼭대기, 앞 +z, 왼손 +x. 팔은 50° 벌린 자세로 빚는다(어깨가 자연스럽게 접히게)
import numpy as np
from sdf import *
AA = np.radians(50); SH = v(.182, .418, -.005); AD = v(np.sin(AA), -np.cos(AA), 0); HIP = v(.1, .165, 0)
def arm(s): return SH + AD * s
def mir(P): Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); return Q

class Part:                                          # 한 조각: f 겉모양, n 재질 번호, paint 색 나눔(거리), lo/hi 범위, h 촘촘함, tri 삼각형 수
    def __init__(s, n, f, lo, hi, h, tri, paint=None, w='body', hide=None, name='', soft=None, lod=.25): s.__dict__.update(locals()); del s.__dict__['s']

def torso(P): return smin(ell(P, (0, .27, 0), (.19, .2, .16)), ell(P, (0, .185, .008), (.2, .125, .178)), .06)
def armS(P, r=(.055, .05, .046)): return smin(cone(P, arm(0), arm(.11), r[0], r[1]), cone(P, arm(.11), arm(.185), r[1], r[2]), .02)
def hand(P, r=.06):                                   # 벙어리장갑 손 + 엄지, 손가락 골 두 줄
    c = arm(.222); q = loc(P, c, (0, 0, AA)); a = ell(q, (0, 0, 0), (r * .92, r * 1.12, r * .98)); th = cone(q, v(-.012, .022, .04), v(-.03, -.012, .068), .023, .021); d = smin(a, th, .018)
    for z in (-.022, .012): d = smax(d, -(cone(q, v(.03, -.075, z), v(.078, -.02, z), .006, .004)), .012)
    return d
def leg(P, r=.082, knee=.0): return cone(P, HIP, v(.106, .06, 0), r, r * .9)
def foot(P, r=(.08, .054, .112), toes=True):
    d = ell(P, (.108, .046, .036), r)
    if toes:
        for x in (.086, .134): d = smax(d, -cone(P, v(x, .02, .165), v(x + (x - .11) * .1, .075, .118), .007, .004), .014)
    return smax(d, .002 - P[:, 1], .02)

# ---- 옷 주름: 겨드랑이에서 퍼지는 접힘 + 밑단 물결 ----
def folds(P):
    x, y, z = P.T; ax = np.stack([x - .165, y - .345, z * .8], 1); d = np.linalg.norm(ax, axis=1); an = np.arctan2(ax[:, 1], -ax[:, 0]); sg = np.where(z > 0, 1., -1.2)
    a = np.sin(an * 5 + sg * 1.1 + d * 16) * np.exp(-((d - .1) / .035) ** 2) * ss(.03, .08, d) * .0048
    th = np.arctan2(x, z); b = np.sin(th * 7 + .7 + 1.8 * np.sin(y * 21)) * .0045 * ss(.27, .1, y); c = np.sin(th * 3.1 + y * 34) * .0022 * ss(.4, .3, y)
    s = (P - SH) @ AD; e = np.sin(s * 92 + z * 30) * .0024 * ss(.02, .06, s)
    return a + b + c + e

def jersey_outer(P, fat=0, sl=(.079, .09)):
    t = smin(ell(P, (0, .3, 0), (.198 + fat, .2, .172 + fat)), ell(P, (0, .175, .006), (.226 + fat, .19, .2 + fat)), .05)
    return smin(t, cone(P, SH - AD * .02, arm(.12), sl[0], sl[1]), .045)
def jout(P, fat=0): M = mir(P); return jersey_outer(M, fat) - folds(M) - .0035 * ss(.026, .02, M[:, 0]) * ss(0, .06, M[:, 2])   # 옷 겉면 (단추 단까지)
def slv(P): M = mir(P); s = (M - SH) @ AD; return s, np.linalg.norm(M - SH - s[:, None] * AD, axis=1)      # 소매 안쪽 자리, 축에서 떨어진 거리
def jersey(P, hem=.1, neck=.462, slv=.112, fat=0, th=.011):
    M = mir(P); x, y, z = M.T; j = jout(P, fat)
    s = (M - SH) @ AD; hy = hem + .012 * np.cos(np.arctan2(x, z) * 2)
    rad = np.linalg.norm(M - SH - s[:, None] * AD, axis=1)
    for q in (np.abs(y - hy - .016), np.abs(s - slv + .014) + 9 * (rad > .1)): j = j + .0022 * np.exp(-(q / .0022) ** 2)   # 박음질 골
    d = smax(j, -(j + th), .003); d = smax(d, hy - y, .006); d = smax(d, y - neck, .006); return smax(d, -smax(slv - s, rad - .108, .004), .006)

# ---- 헬멧 ----
HC = v(0, .728, -.012)
def helmet(P, r=(.284, .275, .282), ears=0):
    M = mir(P); x, y, z = M.T; o = ell(M, HC, r); yc = .665 + .15 * ss(-.03, .2, z) - .03 * ss(-.06, .02, z) * ss(.22, .05, z)
    pad = ell(M, (.272, .655, -.012), (.042, .098, .088)); o = smin(o, pad, .03)
    ring = np.sqrt((np.linalg.norm((M - v(.306, .64, -.012))[:, 1:], axis=1) - .037) ** 2 + (x - .306) ** 2) - .009; o = smin(o, ring, .008)
    d = smax(o, -(o + .024), .008); cut = np.minimum(y - yc, 9)                                   # 아래쪽 자르기 (귀 덮개는 남김)
    keep = smin(-(y - yc), np.sqrt(((y - .652) / 1.1) ** 2 + (z + .012) ** 2) - .092, .03); d = smax(d, keep, .012)
    rim = np.sqrt((o + .008) ** 2 + keep ** 2) - .0105; d = smin(d, rim, .006)
    d = smax(d, -(np.linalg.norm((M - v(.318, .64, -.012)) * v(1, 1, 1), axis=1) - .026), .006)   # 귀 구멍
    ys = .826 - 1.45 * x * x - .22 * (z - .24) ; pl = ell(np.stack([x, z * 0, z], 1), (0, 0, .085), (.272, .272, .285))
    b = smax(np.abs(y - ys) * .92 - .011, pl, .012); b = smax(b, .1 - z, .02); b = smax(b, -(ell(M, HC, r) + .012), .01); return smin(d, b, .018)
def cap(P, r=(.283, .262, .278)):
    M = mir(P); x, y, z = M.T; th = np.arctan2(x, z); o = ell(M, HC + v(0, .006, 0), r); y0 = .752 + .035 * ss(-.02, .2, z)
    o = o + .0024 * np.exp(-((np.sin(th * 3)) / .05) ** 2) * ss(.76, .8, y)                       # 여섯 폭 박음질
    d = smax(o, -(o + .016), .006); d = smax(d, y0 - y, .008); d = smin(d, ell(M, HC + v(0, r[1] + .008, 0), (.024, .013, .024)), .006)
    ys = .795 - 1.25 * x * x - .1 * (z - .2); pl = ell(np.stack([x, z * 0, z], 1), (0, 0, .11), (.235, .235, .315)); b = smax(np.abs(y - ys) * .95 - .0085, pl, .009); b = smax(b, .12 - z, .02); b = smax(b, -(ell(M, HC, r) + .01), .008); return smin(d, b, .01)

# ---- 부캉이 ----
def bk_head(M):
    d = ell(M, (0, .672, -.004), (.264, .25, .25)); d = smin(d, ell(M, (.085, .572, .02), (.21, .152, .205)), .06); d = smin(d, ell(M, (0, .578, .15), (.18, .095, .13)), .07)
    d = smin(d, ell(M, (0, .612, .21), (.1, .042, .085)), .06); return d
def mouth2(M, cy=.57, w=.112, h=.104, up=1.7, cx=0):
    x, y = M[:, 0], M[:, 1]; k = np.sqrt((x / w) ** 2 + ((y - cy - .008) / h) ** 2); e = (k - 1) * min(w, h) * .95; return smax(e, y - cy - up * x * x, .012)
def bk_fin(M): return tube(M, [(0, .92, -.035), (0, 1.0, -.055), (0, 1.075, -.115), (0, 1.125, -.205)], [.056, .048, .031, .009], [.15, .118, .066, .014])
def bk_tail(M):
    a = tube(M, [(0, .23, -.08), (0, .185, -.19), (0, .2, -.29), (0, .235, -.34)], [.1, .072, .043, .03], [.1, .075, .05, .045]); u = tube(M, [(0, .205, -.315), (0, .28, -.365), (0, .355, -.415), (0, .405, -.475)], [.032, .028, .019, .006], [.055, .062, .045, .012])
    l = tube(M, [(0, .235, -.325), (0, .175, -.365), (0, .115, -.395), (0, .075, -.435)], [.03, .026, .017, .006], [.05, .055, .038, .01]); return smin(smin(a, u, .03), l, .03)
def bk_body(M): return smin(torso(M), smin(leg(M), foot(M), .03), .035)
def bk_arm(M): return smin(armS(M), hand(M), .022)
def bk_solid(P): M = mir(P); return smin(smin(smin(bk_head(M), bk_body(M), .03), bk_arm(M), .04), bk_tail(M), .05)
def bk_mouth(P, d0): M = mir(P); return smax(smax(mouth2(M), -(d0 + .105), .02), .1 - M[:, 2], .01)
def bk_skin(P): M = mir(P); d = bk_solid(P); return smax(smin(d, bk_fin(M), .012), -bk_mouth(P, d), .011)
def bk_white(P):                                      # 하얀 주둥이 · 배 (음수 = 흰색)
    M = mir(P); x, y, z = M.T
    top = .628 - 2.2 * np.maximum(0, x - .03) ** 2 - .012 * np.exp(-(x / .03) ** 2) - .9 * np.maximum(0, x - .2)
    face = smax(smax(y - top, .06 - z, .03), .44 - y, .01); bel = smax(ell(M, (0, .16, .08), (.155, .155, .16)), y - .4, .02); sole = y - .011; return np.minimum(np.minimum(face, bel), sole)

# ---- 다른 친구들 ----
def hd(M, w=.262, cheek=(.2, .15, .2), muz=None):
    d = ell(M, (0, .672, -.004), (w, .248, .248)); d = smin(d, ell(M, (.08, .575, .015), cheek), .06)
    if muz: d = smin(d, ell(M, muz[0], muz[1]), muz[2])
    return d
def nose(M, c, r): return smin(ell(M, c, r), ell(M, (c[0], c[1] + r[1] * .35, c[2] - .004), (r[0] * 1.15, r[1] * .6, r[2] * .8)), .012)
def ear_round(M, c=(.2, .875, -.03), r=(.082, .086, .04), t=.42): return smax(ell(M, c, r, (0, 0, -t)), -ell(M, (c[0] - .004, c[1] + .002, c[2] + .044), (r[0] * .68, r[1] * .68, .034), (0, 0, -t)), .012)
def ear_point(M, h=.2, w=.082, x=.17, t=.34):
    a = v(x, .84, -.04); d = v(np.sin(t), np.cos(t), -.05); e = tube(M, [a, a + d * h * .4, a + d * h * .75, a + d * h], [w, w * .82, w * .45, w * .1], [.04, .036, .024, .008], side=(np.cos(t), -np.sin(t), 0)); q = tube(M, [a + v(0, 0, .036), a + d * h * .4 + v(0, 0, .034), a + d * h * .78 + v(0, 0, .024)], [w * .62, w * .48, w * .14], [.022, .02, .01], side=(np.cos(t), -np.sin(t), 0)); return smax(e, -q, .012)
def ear_long(M):
    p = [(.105, .86, -.05), (.125, 1.03, -.075), (.15, 1.2, -.08), (.185, 1.345, -.05)]; e = tube(M, p, [.045, .062, .06, .018], [.034, .032, .028, .014]); q = tube(M, [(a, b, c + .034) for a, b, c in p[:3]] + [(.176, 1.29, -.03)], [.024, .038, .036, .01], [.02, .02, .02, .008]); return smax(e, -q, .012)
def legs_pants(P):                                    # 바지: 무릎께 살짝 부풀고 발목에서 모임
    M = mir(P); d = smin(ell(M, (0, .165, 0), (.196, .085, .168)), smin(cone(M, HIP + v(0, .01, 0), v(.106, .09, 0), .094, .09), cone(M, v(.106, .09, 0), v(.107, .062, .0), .09, .068), .02), .03); x, y, z = M.T
    d = d + np.sin(y * 150 + np.sin(np.arctan2(x - .105, z) * 2) * 1.5) * .0022 * ss(.13, .085, y); return smax(d, .058 - y, .01)
def shoe(P):
    M = mir(P); d = ell(M, (.108, .046, .03), (.074, .056, .112)); d = smin(d, cone(M, v(.107, .05, -.02), v(.107, .082, -.012), .058, .052), .02); d = smin(d, ell(M, (.108, .02, .036), (.083, .024, .122)), .008); d = smax(d, .002 - M[:, 1], .008); d = smax(d, M[:, 1] - .092, .006)
    for i in range(3): z = .062 + i * .02; y = .088 - i * .011; d = smin(d, cone(M, v(.082, y, z), v(.134, y, z), .005, .005), .004)
    return d
def sock(P): M = mir(P); d = cone(M, v(.107, .075, -.004), v(.107, .125, -.002), .054, .062); return d
def belt(P):
    M = mir(P); q = np.sqrt((M[:, 0] / 1.13) ** 2 + M[:, 2] ** 2) - .181; d = np.maximum(np.abs(q) - .008, np.abs(M[:, 1] - .158) - .016) ; return smin(d, box(M, (0, .158, .184), (.026, .019, .009), .006), .003)
def limb(P, h=.06): M = mir(P); return smin(armS(M), hand(M, h), .022)

def kid_head(M): d = ell(M, (0, .672, -.006), (.252, .25, .242)); d = smin(d, ell(M, (.07, .578, .02), (.178, .135, .188)), .07); d = smin(d, ell(M, (0, .612, .232), (.024, .021, .026)), .014); e = ell(M, (.262, .632, -.02), (.034, .054, .04), (0, .5, 0)); e = smax(e, -ell(M, (.282, .632, .004), (.02, .034, .026)), .01); return smin(d, e, .012)
def hair(style):
    def f(P):
        M = P if style == 2 else mir(P); x, y, z = M.T; th = np.arctan2(x, z); o = ell(M, (0, .685, -.014), (.277, .262, .268)); o = o - .006 * np.abs(np.sin(th * 9 + y * 6)) * ss(.9, .6, y)
        base = .745 if style != 1 else .56; front = .765 + .018 * np.sin(x * 60); side = {0: .655, 1: .5, 2: .62}[style]; back = {0: .545, 1: .44, 2: .56}[style]
        yc = back + (side - back) * ss(-.13, -.02, z) + (front - side) * ss(.03, .16, z) + .016 * np.sin(th * 13); d = smax(o, -(o + .05), .01); d = smax(d, yc - y, .02)
        if style == 0: d = smin(d, cone(M, v(.246, .75, .045), v(.252, .635, .035), .026, .01), .02)
        if style == 1: d = smin(d, tube(M, [(.215, .74, .08), (.262, .62, .06), (.262, .5, .045), (.235, .43, .06)], [.03, .042, .045, .016], [.05, .07, .075, .02], side=(1, 0, 0)), .03)
        if style == 2: d = smin(d, tube(mir(P), [(0, .64, -.25), (0, .66, -.33), (0, .55, -.39), (0, .4, -.375)], [.034, .06, .066, .012], [.034, .055, .055, .012]), .012); d = smin(d, cone(mir(P), v(.246, .75, .045), v(.252, .6, .03), .026, .01), .02)
        return d
    return f

# ---- 종류마다: 살갗(머리 · 팔 · 꼬리 …) 모양과 색 나눔 ----
#   skin(P) 겉모양, m1 주둥이 · 배 등 두 번째 색, m2 눈가 · 귀 안쪽 등 세 번째 색 (음수 = 그 색)
def _stub(M): return smin(torso(M), smin(leg(M), foot(M), .03), .035)
KINDS = {}
def reg(name, **k): KINDS[name] = k
def _mk(name, head, tail=None, ears=None, stub=True, arms=limb, m1=None, m2=None, mouth=True, my=.57, mw=.1, mh=.092, tw='tail', depth=.095, earw=None):
    def solid(P): M = mir(P); d = head(M); d = smin(d, _stub(M) if stub else torso(M), .03); return smin(d, smin(armS(M), hand(M), .022), .04)
    def cav(P, d0): M = mir(P); return smax(smax(mouth2(M, my, mw, mh), -(d0 + depth), .02), .1 - M[:, 2], .01)
    def skin(P):
        d = solid(P); M = mir(P); s = d
        if ears: s = smin(s, ears(M), .012)
        if tail and tail[1]: s = smin(s, tail[0](M), .04)
        return smax(s, -cav(P, d), .011) if mouth else s
    reg(name, solid=solid, skin=skin, cav=cav, m1=m1, m2=m2, mouth=mouth, my=my, mw=mw, mh=mh, stub=stub, tail=tail, ears=ears)

def w_top(M, a, b, c, d=.06): x, y, z = M[:, 0], M[:, 1], M[:, 2]; return smax(smax(y - (a - b * x * x - c * np.exp(-(x / .03) ** 2)), d - z, .03), .44 - y, .01)
def w_bel(M): return smax(smax(ell(M, (0, .16, .08), (.15, .15, .16)), M[:, 1] - .4, .02), .088 - .5 * np.maximum(0, .06 - M[:, 0]) - M[:, 1], .01)

# 부캉이: 상어 (지느러미가 헬멧을 뚫고 나옴)
def _bkm1(P):
    M = mir(P); x, y, z = M.T; top = .634 - 3.2 * np.maximum(0, x - .04) ** 2 - .016 * np.exp(-(x / .028) ** 2) - 1.1 * np.maximum(0, x - .19); return np.minimum(np.minimum(smax(smax(y - top, .06 - z, .03), .44 - y, .01), w_bel(M)), y - .011)
_mk('bukang', bk_head, tail=(bk_tail, True), ears=bk_fin, m1=_bkm1, my=.568, mw=.112, mh=.106)

# 너구리: 뾰족한 볼털 · 눈가 얼룩 · 줄무늬 꼬리
def _rh(M): return smin(hd(M, .262, (.215, .14, .185), ((0, .578, .165), (.125, .078, .135), .05)), tube(M, [(.2, .6, .02), (.27, .565, .02), (.312, .515, .02)], [.05, .04, .008], [.075, .055, .01], side=(0, 0, 1)), .04)
def _rm2(P): M = mir(P); x, y, z = M.T; e = ell(M, (.165, .642, .16), (.15, .092, .2), (0, 0, -.5)); return smax(smax(e, .02 - z, .02), .003 - x, .01)
def _rm1(P): M = mir(P); x, y, z = M.T; f = smax(ell(M, (0, .56, .2), (.155, .098, .2)), .05 - z, .02); b = smax(ell(M, (.12, .76, .18), (.1, .03, .1), (0, 0, -.35)), .05 - z, .02); return np.minimum(f, b)
def _rt(M): return tube(M, [(0, .2, -.13), (0, .2, -.25), (0, .3, -.35), (0, .44, -.385), (0, .53, -.35)], [.05, .078, .094, .088, .02])
_mk('raccoon', _rh, tail=(_rt, False), ears=lambda M: ear_round(M), stub=False, m1=_rm1, m2=_rm2, my=.548, mw=.074, mh=.068)

# 강아지: 접힌 귀 · 짧은 주둥이 · 말린 꼬리
def _dear(M): return tube(M, [(.2, .85, -.03), (.275, .84, -.02), (.32, .74, .0), (.318, .62, .01)], [.05, .058, .066, .03], [.03, .03, .028, .018], side=(0, 0, 1))
def _dh(M): return hd(M, .26, (.2, .145, .19), ((0, .572, .165), (.135, .088, .15), .05))
def _dm1(P): M = mir(P); x, y, z = M.T; f = smax(ell(M, (0, .54, .2), (.165, .118, .22)), .04 - z, .02); st = smax(smax(x - .022 - .3 * np.maximum(0, y - .7), .1 - z, .01), .6 - y, .01); return np.minimum(np.minimum(np.minimum(f, st), w_bel(M)), y - .06 * (1 + 0 * x) - 9 * (z < -.09))
def _dt(M): return tube(M, [(0, .2, -.13), (0, .24, -.22), (0, .34, -.25), (0, .4, -.19), (0, .36, -.14)], [.042, .058, .062, .052, .014])
_mk('dog', _dh, tail=(_dt, False), ears=_dear, m1=_dm1, my=.545, mw=.085, mh=.082)

# 고양이: 뾰족 귀 · 줄무늬 · 가는 꼬리
def _ch(M): return hd(M, .262, (.215, .14, .19), ((.035, .565, .185), (.075, .055, .09), .045))
def _cm1(P): M = mir(P); f = smax(ell(M, (0, .54, .2), (.15, .092, .2)), .04 - M[:, 2], .02); return np.minimum(np.minimum(f, w_bel(M)), M[:, 1] - .05 - 9 * (M[:, 2] < -.09))
def _cm2(P): M = mir(P); x, y, z = M.T; o = [smax(ell(M, (.285, .62 - i * .052, .02), (.075, .012, .11), (0, 0, .15)), -9 * np.ones_like(x), .001) for i in range(3)]; return np.minimum.reduce(o)
def _ct(M): return tube(M, [(0, .19, -.13), (0, .16, -.26), (0, .24, -.36), (0, .4, -.36), (0, .5, -.42)], [.042, .04, .038, .038, .03])
_mk('cat', _ch, tail=(_ct, False), ears=lambda M: ear_point(M, .235, .095, .18, .36), m1=_cm1, m2=_cm2, my=.545, mw=.072, mh=.062)

# 토끼: 긴 귀 · 앞니 · 솜 꼬리
def _bh(M): return hd(M, .258, (.212, .15, .19), ((.032, .572, .18), (.07, .055, .09), .045))
def _bt(M): x, y, z = M.T; return ell(M, (0, .2, -.195), (.07, .07, .066)) - .006 * np.sin(x * 90) * np.sin(y * 90) * np.sin(z * 90)
_mk('rabbit', _bh, tail=(_bt, False), ears=ear_long, my=.545, mw=.066, mh=.064)

# 수달: 넓적한 주둥이 · 작은 귀 · 굵은 꼬리
def _oh(M): return hd(M, .264, (.222, .15, .195), ((.03, .578, .17), (.115, .075, .13), .05))
def _om1(P): M = mir(P); x, y, z = M.T; f = smax(ell(M, (0, .535, .17), (.205, .125, .26)), -.02 - z, .03); return f
def _ot(M): return tube(M, [(0, .2, -.1), (0, .13, -.24), (0, .1, -.37), (0, .13, -.5)], [.085, .066, .046, .016], [.07, .05, .034, .012])
_mk('otter', _oh, tail=(_ot, False), ears=lambda M: ear_round(M, (.255, .8, -.03), (.052, .052, .034), .9), stub=False, m1=_om1, my=.548, mw=.082, mh=.07)

# 어린이 선수
_mk('kid', kid_head, stub=False, my=.545, mw=.076, mh=.062, depth=.08)
