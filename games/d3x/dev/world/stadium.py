# 야구장 한 채를 짓고 광선 추적(Cycles)으로 찍기 → 게임 뒤 배경(bg_*.webp · 깊이 bgz_*.webp) · 반사용 하늘(env_*.webp)
#   /opt/bl/bin/python stadium.py night|day|dusk [bg|env|both] [표본수] [너비]
import bpy, numpy as np, sys, os, blchar as B
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont, ImageFilter
MOOD = sys.argv[1] if len(sys.argv) > 1 else 'night'; WHAT = sys.argv[2] if len(sys.argv) > 2 else 'both'; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 64; WD = int(sys.argv[4]) if len(sys.argv) > 4 else 1600
HERE = os.path.dirname(os.path.abspath(__file__)); TX = HERE + '/../../assets/tex/'; HR = HERE + '/../../../hr3d/assets/'; TMP = '/tmp/qa/'; rng = np.random.default_rng(5); PI = np.pi
CZ, RW, BD = 24, 42, 20; H = BD / np.sqrt(2)                                                       # 담장 원 가운데 y=24 · 반지름 42 (게임과 같은 자리: 홈이 원점, 가운데 담장이 +y)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; NIGHT = MOOD != 'day'
def pmat(n, c=(1, 1, 1), r=.6, metal=0, coat=0, em=None, es=1, img=None, alpha=False, emimg=False, spec=.5):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = B.lin(c) if isinstance(c, str) else c; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Specular IOR Level'].default_value = spec
    if em is not None: b.inputs['Emission Color'].default_value = (*(B.lin(em) if isinstance(em, str) else em), 1); b.inputs['Emission Strength'].default_value = es
    if img: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); (m.node_tree.links.new(t.outputs[0], b.inputs['Emission Color']), setattr(b.inputs['Emission Strength'], 'default_value', es)) if emimg else None; m.node_tree.links.new(t.outputs[1], b.inputs['Alpha']) if alpha else None
    return m
def add(me, M=None): o = bpy.data.objects.new(me.name, me); S.collection.objects.link(o); o.matrix_world = M or Matrix(); return o
def mesh(n, V, F, mat, uv=None, smooth=False):
    me = bpy.data.meshes.new(n); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); me.materials.append(mat)
    if uv is not None: u = me.uv_layers.new(); u.data.foreach_set('uv', np.array([uv[i] for f in F for i in f], 'f').ravel())
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(F))
    return me
def box(n, sx, sy, sz, mat, bev=.0):
    x, y, z = sx / 2, sy / 2, sz / 2; me = mesh(n, [(a, b, c) for a in (-x, x) for b in (-y, y) for c in (-z, z)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat); return me
def lathe(n, prof, a0, a1, seg, mat, urep=1):                                                       # prof: (반지름, 높이). 각 0 = 가운데 담장(+y)
    A = np.linspace(a0, a1, seg + 1); V = []; UV = []; F = []; k = len(prof); L = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(prof), axis=0).T))]
    for i, a in enumerate(A):
        for j, (r, z) in enumerate(prof): V.append((np.sin(a) * r, CZ + np.cos(a) * r, z)); UV.append((i / seg * urep, L[j] / L[-1]))
    for i in range(seg):
        for j in range(k - 1): p = i * k + j; F.append((p, p + k, p + k + 1, p + 1))
    return mesh(n, V, F, mat, UV)
# ---- 바닥 그림 (잔디 줄무늬 · 흙 · 분필) ----
def field():
    p = TMP + f'field_{MOOD}.png'
    n = 4096; SZ = 104.; Y0 = -16.; g = np.asarray(Image.open(TX + 'grass.webp').convert('RGB'), 'f') / 255; d = np.asarray(Image.open(TX + 'dirt.webp').convert('RGB'), 'f') / 255; tl = lambda t, m: np.tile(np.asarray(Image.fromarray((t * 255).astype('u1')).resize((m, m), Image.LANCZOS), 'f') / 255, (n // m + 1, n // m + 1, 1))[:n, :n]
    y, x = np.mgrid[0:n, 0:n].astype('f'); x = (x + .5) / n * SZ - SZ / 2; y = SZ + Y0 - (y + .5) / n * SZ; from scipy.ndimage import gaussian_filter as gf
    ns = gf(rng.standard_normal((n // 4, n // 4)), 5); ns = np.kron(ns / ns.std(), np.ones((4, 4))) * .1; G = tl(g, 128) ** 2.2; D = tl(d, 256) ** 2.2 * np.array([.92, .8, .66])
    a = np.arctan2(x, y - CZ + 0); s1 = np.sign(np.sin(x * PI / 3.2)); s2 = np.sign(np.sin(y * PI / 3.2)); st = 1 + .17 * s1 + .06 * s2; G = G * st[..., None] * (1 + ns * .5)[..., None]
    dl = lambda x0, y0, x1, y1: np.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / np.hypot(x1 - x0, y1 - y0); dist = np.hypot
    dirt = np.minimum(dist(x, y - H * .97) - BD * 1.06, 99); dirt = np.maximum(dirt, np.abs(x) - (y + 1.4)); q = (np.abs(x) + np.abs(y - H) - H) / np.sqrt(2) + 1.7; dirt = np.maximum(dirt, -q)
    for cx, cy, r in ((0, 0, 4), (H, H, 2.9), (0, 2 * H, 2.9), (-H, H, 2.9), (0, H * .95, 2.9)): dirt = np.minimum(dirt, dist(x - cx, y - cy) - r)
    dirt = np.minimum(dirt, -(dist(x, y - CZ) - (RW - 4.4))); m = np.clip(.5 - (dirt + ns * .5) / .12, 0, 1)[..., None]; C = G * (1 - m) + D * 1.02 * (1 + ns * .7)[..., None] * m
    fair = (y > .4) & (np.abs(np.abs(x) - y) < .085 * 1.4) & (dist(x, y - CZ) < RW); box_ = np.zeros_like(fair)
    for sx in (-1, 1):
        u = x * sx; inb = (u > .7) & (u < 2.1) & (np.abs(y) < 1.1); core = (u > .78) & (u < 2.02) & (np.abs(y) < 1.02); box_ |= inb & ~core
    ch = gf((fair | box_).astype('f'), .8)[..., None] * (.82 + .3 * np.clip(ns, -1, 1))[..., None]; C = C * (1 - ch) + .86 * ch; Image.fromarray((np.clip(C, 0, 1) ** (1 / 2.2) * 255).astype('u1')).save(p); m2 = pmat('field', r=.92, img=p, spec=.12); me = mesh('field', [(-SZ / 2, Y0, 0), (SZ / 2, Y0, 0), (SZ / 2, Y0 + SZ, 0), (-SZ / 2, Y0 + SZ, 0)], [(0, 1, 2, 3)], m2, [(0, 0), (1, 0), (1, 1), (0, 1)]); add(me); add(mesh('out', [(-300, -300, -.05), (300, -300, -.05), (300, 300, -.05), (-300, 300, -.05)], [(0, 1, 2, 3)], pmat('outg', '#20262e', .9)))
FT = '/tmp/fonts/BlackHanSans-Regular.ttf'; RU = HERE + '/../../../crossing/assets/russo-one-latin.woff2'
def font(t, s):
    if any('가' <= c <= '힣' for c in t): return ImageFont.truetype(FT, s)
    p = TMP + 'russo.ttf'
    if not os.path.exists(p):
        from fontTools.ttLib import TTFont; f = TTFont(RU); f.flavor = None; f.save(p)
    return ImageFont.truetype(p, s)
def text(d, x, y, t, s, c, w=9999):
    f = font(t, s)
    while f.getlength(t) > w and s > 8: s -= 2; f = font(t, s)
    d.text((x, y), t, font=f, fill=c, anchor='mm')
def wallimg():
    it = [('대연초 야구부', '#a51222', '#ffffff'), ('GO! 부캉이', '#0e3aa8', '#ffe14a'), ('DAEYEON', '#0b1a3c', '#ffffff'), ('홈런!', '#c8780a', '#ffffff'), ('BUSAN', '#0c5a35', '#ffffff'), ('파이팅!', '#5a1690', '#ffe14a'), ('PLAY BALL', '#0b1a3c', '#8df0ff'), ('부캉이와 홈까지', '#a51222', '#ffffff')]; im = Image.new('RGB', (4096, 200)); d = ImageDraw.Draw(im); w = 512
    for i, (t, b, c) in enumerate(it): d.rectangle((i * w, 0, i * w + w, 200), b); d.line((i * w, 0, i * w, 200), '#05070c', 5); text(d, i * w + w / 2, 102, t, 118, c, w - 50)
    im.save(TMP + 'wall.png'); r = Image.new('RGB', (4096, 96), '#02040c'); d = ImageDraw.Draw(r)
    for i, (t, c) in enumerate([('DAEYEON ELEMENTARY BASEBALL', '#ffffff'), ('부캉이 파이팅!', '#ffd23f'), ('BUSAN DAEYEON', '#7ff3ff'), ('날려버려 대연초!', '#ff5a6a')] * 1): text(d, i * 1024 + 512, 48, t, 62, c, 960)
    r.save(TMP + 'ribbon.png')
    b = Image.new('RGB', (1536, 640), '#04081a'); d = ImageDraw.Draw(b)
    for x in range(1536): d.line((x, 0, x, 112), tuple(int(p + (q - p) * x / 1536) for p, q in zip((200, 24, 42), (21, 70, 200))))
    text(d, 768, 58, '부산 대연초등학교 야구부', 78, '#ffffff'); text(d, 768, 250, 'DAEYEON', 230, '#ffd23f', 1400)
    for i in range(10): x = 150 + i * 118; d.rounded_rectangle((x, 400, x + 100, 500), 10, '#0d1838'); text(d, x + 50, 450, str([0, 1, 0, 2, 0, 3, 0, 1, 0, 7][i]), 70, '#ffffff' if i < 9 else '#ffd23f')
    text(d, 768, 575, 'PLAY BALL !', 74, '#7ff3ff'); b.save(TMP + 'board.png')
A0, A1 = -2.62, 2.62
def stands():
    wallimg(); wm = pmat('wall', r=.45, img=TMP + 'wall.png', emimg=True, es=.10 if NIGHT else 0, coat=.15); add(lathe('wall', [(RW, 0), (RW, 2.7)], A0, A1, 160, wm, 5)); add(lathe('cap', [(RW - .14, 2.6), (RW - .14, 2.82), (RW + .4, 2.82), (RW + .4, 2.6)], A0, A1, 160, pmat('yel', '#ffc21f', .4, coat=.3)))
    con = pmat('con', '#8d95a6' if not NIGHT else '#767f94', .85); con2 = pmat('con2', '#3a4460', .8); rail = pmat('rail', '#c8d2e2', .3, .9); seat = pmat('seat', '#1c4fb8', .42, coat=.2); seatR = pmat('seatR', '#b81c2a', .42, coat=.2)
    fan = []                                                                                           # 관중 원본: 24명 × 2자세
    import importlib.util, types
    src = open(HERE + '/fans.py').read().split("def obj(me, M)")[0].replace("bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene", 'S = bpy.context.scene'); ns = {}; exec(compile(src, 'fans', 'exec'), ns)
    for i, (K, pr, sc) in enumerate(ns['F']):
        for up in (0, 1):
            r = lambda a: (rng.random() - .5) * 2 * a; ps = dict(b=(.04, r(.1), r(.04)), h=(0, r(.3), 0), aL=(-.95, .02), aR=(-.95, .02), eL=.95, eR=.95) if not up else dict(b=(-.04, 0, r(.06)), h=(-.1, 0, 0), aL=(-2.75, .95), aR=(-2.5, 1.), eL=.25, eR=.3)
            K = {**K}; me, BS = B.make(K, ps, lo=True, name=f'fan{i}{up}'); e = B.eyes(K, BS, TMP + f"eye_{K['kind']}_{'happy' if (i + up) % 2 else 'open'}.png", lo=True); o1 = add(me); o2 = add(e); bpy.ops.object.select_all(action='DESELECT'); o2.select_set(True); o1.select_set(True); bpy.context.view_layer.objects.active = o1; bpy.ops.object.join(); m = o1.data; bpy.data.objects.remove(o1); fan.append((m, 1.18 if K['kind'] == 'rabbit' else 1.36))
    st = box('seat', .62, .1, .5, seat); st2 = box('seat2', .62, .1, .5, seatR); n = 0
    for r0, y0, rows, dr, dy, fill in ((RW + 1.4, 3.3, 11, 1.25, .78, .93), (RW + 16.2, 15.2, 10, 1.25, 1.02, .9)):
        pr = [(r0, y0 - 1.4)]
        for i in range(rows): pr += [(r0 + i * dr, y0 + i * dy), (r0 + (i + 1) * dr, y0 + i * dy)]
        pr += [(r0 + rows * dr, y0 + rows * dy + 1.2)]; add(lathe('deck', pr, A0, A1, 160, con)); add(lathe('rail', [(r0 - .02, y0 + .95), (r0 + .03, y0 + 1.02), (r0 + .08, y0 + .95)], A0, A1, 160, rail)); add(lathe('rail2', [(r0 - .01, y0 + .5), (r0 + .02, y0 + .53), (r0 + .05, y0 + .5)], A0, A1, 160, rail))
        for i in range(rows):
            R_ = r0 + i * dr + .72; cnt = int(R_ * (A1 - A0) / .98)
            for k in range(cnt):
                a = A0 + (k + .5) / cnt * (A1 - A0); sec = (a + 10) % .21
                if sec < .017: continue
                back = Matrix.Translation((np.sin(a) * (R_ + .2), CZ + np.cos(a) * (R_ + .2), y0 + i * dy + .55)) @ Matrix.Rotation(-a, 4, 'Z'); add(st if int((a + 10) / .21) % 3 else st2, back)
                if rng.random() < fill:
                    m, sc = fan[int(rng.integers(len(fan) // 2)) * 2 + (rng.random() < .42)]; add(m, Matrix.Translation((np.sin(a) * (R_ - .12), CZ + np.cos(a) * (R_ - .12), y0 + i * dy + .02 + rng.random() * .1)) @ Matrix.Rotation(-a + (rng.random() - .5) * .3, 4, 'Z') @ Matrix.Scale(sc * (.92 + rng.random() * .14), 4)); n += 1
    print('fans', n, flush=True)
    add(lathe('fas', [(RW + 15.2, 12.6), (RW + 15.2, 14.9), (RW + 16.4, 14.9)], A0, A1, 160, con2)); add(lathe('rib', [(RW + 15.12, 13.0), (RW + 15.12, 14.5)], A0, A1, 160, pmat('rib', r=.4, img=TMP + 'ribbon.png', emimg=True, es=5 if NIGHT else 1.2), 4)); add(lathe('soff', [(RW + 15.2, 12.6), (RW + 29, 11.4)], A0, A1, 160, con2)); add(lathe('back', [(RW + 29, 0), (RW + 29, 27.5)], A0, A1, 160, con2))
    for a in np.linspace(A0, A1, 44): add(box('col', .5, .5, 12, con2), Matrix.Translation((np.sin(a) * (RW + 16.4), CZ + np.cos(a) * (RW + 16.4), 6)) @ Matrix.Rotation(-a, 4, 'Z'))
    strip = pmat('strip', em='#ffeccc', es=9 if NIGHT else 1.); add(lathe('undl', [(RW + 17.5, 12.35), (RW + 18.0, 12.3)], A0, A1, 160, strip))      # 2층 밑 조명
    # 지붕: 하얀 막 + 뼈대
    roof = pmat('roof', '#e8edf6', .5); lip = pmat('lip', em='#3f9dff' if NIGHT else '#ffffff', es=6 if NIGHT else .3)
    for a0, a1 in ((A0, -.36), (.36, A1)): add(lathe('roof', [(RW + 12.5, 30.5), (RW + 20, 32.4), (RW + 31, 31.2)], a0, a1, 60, roof)); add(lathe('rooflip', [(RW + 12.4, 30.0), (RW + 12.4, 30.9)], a0, a1, 60, lip))
    for a in [q for q in np.linspace(A0, A1, 66) if abs(q) > .36]: add(box('truss', .28, 18.4, .5, pmat('tr', '#9aa6ba', .4, .6) if 'tr' not in bpy.data.materials else bpy.data.materials['tr']), Matrix.Translation((np.sin(a) * (RW + 21.6), CZ + np.cos(a) * (RW + 21.6), 30.9)) @ Matrix.Rotation(-a, 4, 'Z') @ Matrix.Rotation(-.02, 4, 'X'))
    bulb = pmat('bulb', em='#fff4e0', es=70 if NIGHT else 2); bz = box('lampb', 1.5, .3, .9, pmat('lb', '#20242e', .5)); bl = mesh('lampf', [(-.68, 0, -.38), (.68, 0, -.38), (.68, 0, .38), (-.68, 0, .38)], [(0, 1, 2, 3)], bulb)
    for a in np.linspace(A0, A1, 96):                                                                 # 지붕 끝 조명 줄
        if abs(a) < .37: continue
        M = Matrix.Translation((np.sin(a) * (RW + 12.7), CZ + np.cos(a) * (RW + 12.7), 29.5)) @ Matrix.Rotation(-a, 4, 'Z') @ Matrix.Rotation(.75, 4, 'X'); add(bz, M @ Matrix.Translation((0, .16, 0))); add(bl, M)
def board():
    M = Matrix.Translation((0, CZ + RW + 15.5, 32.5)) @ Matrix.Rotation(.06, 4, 'X'); add(box('bd', 41, 2.4, 18.4, pmat('bdm', '#10162c', .5, .3)), M); s = mesh('scr', [(-19.4, -1.25, -8.1), (19.4, -1.25, -8.1), (19.4, -1.25, 8.1), (-19.4, -1.25, 8.1)], [(0, 1, 2, 3)], pmat('scr', r=.3, img=TMP + 'board.png', emimg=True, es=4.2 if NIGHT else 1.5), [(0, 0), (1, 0), (1, 1), (0, 1)]); add(s, M)
    for x in (-21.2, 21.2): add(box('bs', .5, 2.7, 18.8, pmat('bsm' + str(x), em='#ff2f45' if x < 0 else '#2f7bff', es=7 if NIGHT else .5)), M @ Matrix.Translation((x, 0, 0)))
TW = (-1.62, -.98, -.46, .46, .98, 1.62)
def towers():
    pole = pmat('pole', '#8b97ab', .4, .7); hd = pmat('hd', '#171c28', .5); b = pmat('bl', em='#fff6e6', es=260 if NIGHT else 4); lamp = None
    for a in TW:
        x, y = np.sin(a) * (RW + 36), CZ + np.cos(a) * (RW + 36); M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(-a, 4, 'Z'); add(box('pl', 1.1, 1.1, 54, pole), M @ Matrix.Translation((0, 0, 27))); T_ = M @ Matrix.Translation((0, -.4, 55)) @ Matrix.Rotation(.42, 4, 'X'); add(box('hb', 15, .8, 10.4, hd), T_)
        if lamp is None: bpy.ops.mesh.primitive_circle_add(vertices=16, radius=.78, fill_type='NGON'); o = bpy.context.object; lamp = o.data; lamp.materials.append(b); S.collection.objects.unlink(o)
        for i in range(7):
            for j in range(5): add(lamp, T_ @ Matrix.Translation(((i - 3) * 2.05, -.45, (j - 2) * 1.98)) @ Matrix.Rotation(PI / 2, 4, 'X'))
        l = bpy.data.lights.new('fl', 'AREA'); l.shape = 'RECTANGLE'; l.size = 14; l.size_y = 9; l.energy = {'night': 62000, 'dusk': 40000, 'day': 0}[MOOD]; l.color = (1, .955, .87); l.use_shadow = True; o = bpy.data.objects.new('fl', l); S.collection.objects.link(o); p = T_ @ Vector((0, -1.2, 0)); o.location = p; o.rotation_euler = (Vector((0, 14, 0)) - p).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
def props():
    wh = pmat('base', '#f6f4ec', .5, coat=.2)
    for x, y in ((H, H), (0, 2 * H), (-H, H)): add(box('bs_', 1.1, 1.1, .16, wh), Matrix.Translation((x, y, .08)) @ Matrix.Rotation(PI / 4, 4, 'Z'))
    add(mesh('home', [(-.5, .3, .03), (.5, .3, .03), (.5, -.2, .03), (0, -.7, .03), (-.5, -.2, .03)], [(0, 1, 2, 3, 4)], wh)); bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=(0, H * .95, -.1)); o = bpy.context.object; o.scale = (2.9, 2.9, .46); o.data.materials.append(pmat('mnd', r=.95, c='#a8683c')); [p.__setattr__('use_smooth', True) for p in o.data.polygons]; add(box('rub', 1, .24, .1, wh), Matrix.Translation((0, H * .95, .38)))
def sky():
    W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes['Background']
    if MOOD == 'day':
        from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc_                      # 파란 하늘 + 뭉게구름 (둥근 하늘에 맞춰 늘임)
        w, h = 2048, 1024; el = (.5 - (np.arange(h) + .5) / h) * PI; az = (np.arange(w) + .5) / w * 2 * PI; E_, A_ = np.meshgrid(el, az, indexing='ij'); up = np.clip(np.sin(E_), 0, 1); base = np.array([.055, .20, .62]) + (np.array([.42, .66, .95]) - np.array([.055, .20, .62])) * (np.exp(-up * 3.2))[..., None]
        N = 1024; f = np.hypot(np.fft.fftfreq(N)[:, None], np.fft.fftfreq(N)[None]); f[0, 0] = 1; z = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) / f ** 1.75 * (f > .004)).real; z /= z.std(); k = 190 / (up + .16); u = (np.cos(A_) * k + 300) % N; v_ = (np.sin(A_) * k + 300) % N; d = mc_(z, [v_, u], order=1, mode='wrap'); d2 = mc_(z, [(v_ - 7 * np.sin(A_)) % N, (u - 7 * np.cos(A_)) % N], order=1, mode='wrap'); cv = np.clip((d - .35) / .9, 0, 1) ** .7 * np.clip(up * 9, 0, 1); sh = np.clip(.78 + (d - d2) * .5, .5, 1.12); C = base * (1 - cv[..., None]) + np.array([1.05, 1.03, 1.0]) * sh[..., None] * cv[..., None]; C[E_ < 0] = (.25, .28, .3)
        Image.fromarray((np.clip(C, 0, 1) ** (1 / 2.2) * 255).astype('u1')).save(TMP + 'sky_day.png'); t = nt.nodes.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(TMP + 'sky_day.png'); nt.links.new(t.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.15; l = bpy.data.lights.new('sun', 'SUN'); l.energy = 5.2; l.color = (1, .95, .86); l.angle = .02; o = bpy.data.objects.new('sun', l); o.rotation_euler = (.72, .2, -.7); S.collection.objects.link(o)
    else:
        im = Image.open(HR + f'sky_{MOOD}.jpg').convert('RGB'); w, h = im.size; E = Image.new('RGB', (2048, 1024), (3, 5, 14)); a = im.resize((1024, 470), Image.LANCZOS); E.paste(a, (0, 60)); E.paste(a.transpose(Image.FLIP_LEFT_RIGHT), (1024, 60)); top = np.asarray(E).copy(); r = top[60:61]
        for i in range(60): top[59 - i] = (r[0] * (1 - i / 60 * .5)).astype('u1')
        top = (top * np.array([.42, .62, 1.25] if MOOD == 'night' else [1, 1, 1])).clip(0, 255).astype('u1'); Image.fromarray(top).save(TMP + f'sky_{MOOD}.png'); t = nt.nodes.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(TMP + f'sky_{MOOD}.png'); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value = (0, 0, PI / 2 + (0 if MOOD == 'night' else .0)); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .85 if MOOD == 'night' else 1.25
        if MOOD == 'dusk': l = bpy.data.lights.new('sun', 'SUN'); l.energy = 2.2; l.color = (1, .55, .3); l.angle = .05; o = bpy.data.objects.new('sun', l); o.rotation_euler = (1.35, 0, 2.7); S.collection.objects.link(o)
field(); stands(); board(); towers(); props(); sky()
R = S.render; R.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.cycles.diffuse_bounces = 3; S.cycles.sample_clamp_indirect = 6; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .03; S.cycles.light_sampling_threshold = .02; R.use_persistent_data = True
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; c.clip_end = 900
import time; t0 = time.time()
if WHAT in ('bg', 'both'):
    c.sensor_fit = 'VERTICAL'; c.angle_y = np.radians(56); co.location = (0, -19, 7.6); co.rotation_euler = (Vector((0, 40, 13.2)) - co.location).to_track_quat('-Z', 'Y').to_euler(); R.resolution_x = WD; R.resolution_y = int(WD * .625); S.view_layers[0].use_pass_z = True
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = {'night': -.75, 'dusk': -.75, 'day': -.55}[MOOD]; R.image_settings.file_format = 'PNG'; R.filepath = TMP + f'bg_{MOOD}.png'; bpy.ops.render.render(write_still=True); print('bg', time.time() - t0, flush=True)
if WHAT in ('env', 'both'):
    t0 = time.time(); c.type = 'PANO'; 
    try: c.panorama_type = 'EQUIRECTANGULAR'
    except Exception: c.cycles.panorama_type = 'EQUIRECTANGULAR'
    co.location = (0, 8, 2.2); co.rotation_euler = (PI / 2, 0, 0); R.resolution_x = 1024; R.resolution_y = 512; S.cycles.samples = max(64, SPP); R.image_settings.file_format = 'OPEN_EXR'; R.image_settings.color_depth = '16'; R.filepath = TMP + f'env_{MOOD}.exr'; bpy.ops.render.render(write_still=True); print('env', time.time() - t0, flush=True)
