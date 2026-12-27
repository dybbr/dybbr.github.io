# [D58-02] 주루 던전 2D 그림: 경기장 판(바닥 + 담장) · 벽 덩어리 · 젖은 바닥 · 문 · 베이스를 Blender(Cycles, 광선 추적)로 찍기
#   /opt/bl/bin/python tiles.py plate|blocks|parts <테마> [표본수] [배율]   → /tmp/dg/*.png  (묶기는 pack.py)
#   테마: grass 동네 운동장 · rain 비 온 구장 · brick 더그아웃 · dome 결승 돔
#   카메라: 비스듬히(58도) 내려다보는 평행 투영. 한 칸이 화면에서 정사각형 54px 이 되도록 땅의 앞뒤를 1/sin(58도) 만큼 늘려 지음
import bpy, numpy as np, sys, os
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont
WHAT = sys.argv[1]; TH = sys.argv[2] if len(sys.argv) > 2 else 'grass'; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 64; K = float(sys.argv[4]) if len(sys.argv) > 4 else 2.5
HERE = os.path.dirname(os.path.abspath(__file__)); TX = HERE + '/../../d3x/assets/tex/'; OUT = '/tmp/dg/'; os.makedirs(OUT, exist_ok=True)
EL = np.radians(58); SI, CO = np.sin(EL), np.cos(EL); DY = 1 / SI; W, H = 6, 8; rng = np.random.default_rng({'grass': 3, 'rain': 8, 'brick': 12, 'dome': 21}[TH]); PI = np.pi
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
lin = lambda h: tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (1, 3, 5))
# ---------- 재질 ----------
def mat(n, c='#ffffff', r=.6, metal=0, coat=0, em=None, es=1, img=None, nrm=None, ns=.6, tint=None, scale=1, noise=0, vary=0, trans=0, spec=.5, bump=0, bs=8):
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; L = nt.links.new; b = nt.nodes['Principled BSDF']; c = lin(c) if isinstance(c, str) else c
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .06; b.inputs['Specular IOR Level'].default_value = spec; b.inputs['Transmission Weight'].default_value = trans
    if em: b.inputs['Emission Color'].default_value = (*lin(em), 1); b.inputs['Emission Strength'].default_value = es
    co = None
    if img:
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; L(tc.outputs['Object'], mp.inputs[0]); t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); t.projection = 'BOX'; t.projection_blend = .3; L(mp.outputs[0], t.inputs[0]); co = t.outputs[0]
        if nrm: t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = bpy.data.images.load(nrm); t2.image.colorspace_settings.name = 'Non-Color'; t2.projection = 'BOX'; t2.projection_blend = .3; L(mp.outputs[0], t2.inputs[0]); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = ns; L(t2.outputs[0], nm.inputs[1]); L(nm.outputs[0], b.inputs['Normal'])
    if tint or vary:                                            # 그림에 색 입히기 + 물건마다 조금씩 다른 밝기
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        if co: L(co, mx.inputs['A'])
        else: mx.inputs['A'].default_value = (*c, 1)
        t_ = lin(tint) if isinstance(tint, str) else (tint or (1, 1, 1))
        if vary: oi = nt.nodes.new('ShaderNodeObjectInfo'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - vary; mr.inputs['To Max'].default_value = 1 + vary; L(oi.outputs['Random'], mr.inputs[0]); cm = nt.nodes.new('ShaderNodeVectorMath'); cm.operation = 'SCALE'; cm.inputs[0].default_value = t_; L(mr.outputs[0], cm.inputs['Scale']); L(cm.outputs[0], mx.inputs['B'])
        else: mx.inputs['B'].default_value = (*t_, 1)
        L(mx.outputs['Result'], b.inputs['Base Color'])
    elif co: L(co, b.inputs['Base Color'])
    if bump: nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bs; nz.inputs['Detail'].default_value = 5; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .05; L(nz.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    return m
def add(me, M=None, m=None): o = bpy.data.objects.new(me.name, me); S.collection.objects.link(o); o.matrix_world = M or Matrix(); (m and not me.materials) and me.materials.append(m); return o
def mesh(n, V, F, smooth=False, uv=None):
    me = bpy.data.meshes.new(n); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); me.update()
    if uv is not None: u = me.uv_layers.new(); u.data.foreach_set('uv', np.array([uv[i] for f in F for i in f], 'f').ravel())
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return me
def box(x, y, z, sx, sy, sz, m, bev=.03, seg=3, rot=0, tilt=0):      # 가운데 (x,y), 바닥 z, 크기
    me = mesh('b', [(a * sx / 2, b * sy / 2, c * sz / 2) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); o = add(me, Matrix.Translation((x, y, z + sz / 2)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'X'), m)
    if bev: q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = seg; q.limit_method = 'NONE'; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False
    return o
def ball(x, y, z, r, m, seg=32): bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=(x, y, z)); o = bpy.context.object; o.data.materials.append(m); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o
def cyl(x, y, z, r, h, m, seg=40, r2=None, rot=None): bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z + h / 2)); o = bpy.context.object; o.data.materials.append(m); o.data.polygons.foreach_set('use_smooth', [len(p.vertices) == 4 for p in o.data.polygons]); (rot is not None) and setattr(o, 'rotation_euler', rot); return o
def baseball(x, y, z, r):                                          # 실밥이 있는 야구공
    ball(x, y, z, r, mat('bb', '#f6f3ea', .45, coat=.2)); t = np.linspace(0, 2 * PI, 97)[:-1]; a = .4; P = np.stack([np.cos(t) * (1 - a) + np.cos(3 * t) * a, np.sin(t) * (1 - a) - np.sin(3 * t) * a, 2 * np.sqrt(a * (1 - a)) * np.sin(2 * t)], 1); q = Matrix.Rotation(rng.random() * 6, 3, 'Z') @ Matrix.Rotation(rng.random() * 6, 3, 'X'); cu = bpy.data.curves.new('s', 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('POLY'); sp.points.add(len(P) - 1); sp.use_cyclic_u = True
    for i, p in enumerate(P): v = q @ Vector(p / np.linalg.norm(p) * r * 1.004); sp.points[i].co = (v.x + x, v.y + y, v.z + z, 1)
    cu.bevel_depth = r * .045; o = bpy.data.objects.new('s', cu); S.collection.objects.link(o); cu.materials.append(mat('stitch', '#d3202c', .5))
G, GN, D, DN = TX + 'grass.webp', TX + 'grass_n.webp', TX + 'dirt.webp', TX + 'dirt_n.webp'
for f in (G, GN, D, DN):                                             # webp → png (Blender 가 색공간을 헷갈리지 않게)
    p = OUT + os.path.basename(f).replace('.webp', '.png')
    if not os.path.exists(p): Image.open(f).convert('RGB').save(p)
G, GN, D, DN = [OUT + os.path.basename(f).replace('.webp', '.png') for f in (G, GN, D, DN)]
# 테마마다 다른 색: 바닥 두 가지(번갈아) · 틈 · 담장 · 담장 띠
T = dict(grass=dict(a=(1.0, .9, .82), b=(1.2, 1.07, .96), gap='#4a2510', pad='#1c6b3c', pad2='#165a31', rail='#ffc21f', txt='대연초 야구부', tc='#ffffff', sky=(1.0, .96, .92)),
         rain=dict(a=(.6, .62, .74), b=(.74, .75, .87), gap='#241814', pad='#2152b8', pad2='#1b459c', rail='#e8eef8', txt='비 와도 파이팅!', tc='#d8f0ff', sky=(.8, .92, 1.15)),
         brick=dict(a='#7d6a55', b='#927d64', gap='#1d1713', pad='#6b2f22', pad2='#57251b', rail='#d9b36a', txt='더그아웃 미로', tc='#ffe6b0', sky=(1.08, .95, .8)),
         dome=dict(a='#283a94', b='#3448ab', gap='#0b1030', pad='#3a2288', pad2='#2f1b72', rail='#ffd23f', txt='꿈의 돔구장', tc='#ffe27a', sky=(.9, .93, 1.15)))[TH]
def text_img(t, w, h, bg, fg, p):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); s = int(h * .72); f = ImageFont.truetype('/tmp/fonts/BlackHanSans-Regular.ttf', s); d.text((w / 2, h * .5), t, font=f, fill=fg, anchor='mm'); im.save(p); return p
# ---------- 판: 바닥 48칸 + 담장 ----------
def floor():
    if TH in ('grass', 'rain'):
        wet = TH == 'rain'; ma = mat('fa', img=D, nrm=DN, ns=.55, tint=T['a'], vary=.07, r=.62 if wet else .92, spec=.5 if wet else .25, scale=.42); mb = mat('fb', img=D, nrm=DN, ns=.55, tint=T['b'], vary=.07, r=.62 if wet else .92, spec=.5 if wet else .25, scale=.42)
    elif TH == 'brick': ma, mb = [mat(k, T[c], .7, vary=.09, bump=.35, bs=9) for k, c in (('fa', 'a'), ('fb', 'b'))]
    else: ma, mb = [mat(k, T[c], .38, vary=.05, coat=.35, bump=.06, bs=30) for k, c in (('fa', 'a'), ('fb', 'b'))]
    box(3, -4.2 * DY, -.4, 6.4, 8.4 * DY + .4, .36, mat('gap', T['gap'], .95), 0)
    for y in range(H):
        for x in range(W):
            o = box(x + .5, -(y + .5) * DY, -.1 + rng.random() * .012, .965, .965 * DY, .1, ma if (x + y) % 2 else mb, .032, 4, tilt=0); o.rotation_euler[2] += (rng.random() - .5) * .006
    if TH in ('grass', 'rain', 'brick'):                             # 굴러다니는 잔돌
        for k in range(90 if TH != 'brick' else 40): x, y = rng.random() * 6, -rng.random() * 8 * DY; r = .008 + .016 * rng.random() ** 3; o = ball(x, y, r * .4, r, mat('peb%d' % (k % 3), ['#a8703f', '#c69a6a', '#7a4a28'][k % 3] if TH != 'brick' else '#6f6255', .9), 10)
    if TH == 'dome':                                                 # 금빛 줄 (돔 바닥 무늬)
        gl = mat('gl', '#ffcf4a', .3, .9, em='#ffb21f', es=.25)
        for x in range(1, W): box(x, -4 * DY, -.012, .018, 8 * DY, .016, gl, 0)
        for y in range(1, H): box(3, -y * DY, -.012, 6, .02, .016, gl, 0)
def fence():
    t = .3; pad = mat('pad', T['pad'], .42, coat=.25, bump=.05, bs=40); pad2 = mat('pad2', T['pad2'], .42, coat=.25, bump=.05, bs=40); rail = mat('rail', T['rail'], .32, .3 if TH in ('dome', 'brick') else 0, coat=.4); hB, hF = 1.02, .5; y0, y1 = 0, -8 * DY - hF * CO / SI - .02; brick = TH == 'brick'
    if brick: pad = pad2 = mat('padB', '#9a4530', .85, vary=.16, bump=.4, bs=18)
    def run(ax, a, b, c, h):                                         # 패드를 이어 붙인 담장 한 줄 (바깥 두께 t)
        n = max(1, round(abs(b - a) / (.98 if not brick else .5)))
        for i in range(n):
            u0, u1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; m = (u0 + u1) / 2; L = abs(u1 - u0) - .012
            if brick:
                k = max(2, round(h / .2))
                for j in range(k): z = j * h / k; q = (j % 2) * .25; (box(m + q, c, z, L, t, h / k - .014, pad, .02, 2) if ax == 'x' else box(c, m + q * .5, z, t, L, h / k - .014, pad, .02, 2))
            else: box(m, c, 0, L, t, h, pad if i % 2 else pad2, .06, 5) if ax == 'x' else box(c, m, 0, t, L, h, pad if i % 2 else pad2, .06, 5)
        (box((a + b) / 2, c, h - .012, abs(b - a) + .02, t * .3, .05, rail, .02, 4) if ax == 'x' else box(c, (a + b) / 2, h - .012, t * .3, abs(b - a) + .02, .05, rail, .02, 4))
    e = t / 2 + .012; run('x', -t, 6 + t, y0 + e, hB)
    for sx in (-e, 6 + e): run('y', y0, y1, sx, hF)
    run('x', -t, 6 + t, y1 - e, hF)
    # 뒤 담장 글자판 (비스듬히 보이므로 글자를 그만큼 세워 둠)
    w, zz = 3.9, (.14, .90); p = text_img(T['txt'], 1560, round(1560 / w * (zz[1] - zz[0]) * CO), '#%02x%02x%02x' % tuple(int(int(T['pad2'][i:i + 2], 16) * .55) for i in (1, 3, 5)), T['tc'], OUT + f'txt_{TH}.png'); m = bpy.data.materials.new('txt'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; ti = m.node_tree.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(p); m.node_tree.links.new(ti.outputs[0], b.inputs['Base Color']); m.node_tree.links.new(ti.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .55; b.inputs['Roughness'].default_value = .4
    add(mesh('t', [(3 - w / 2, 0, zz[0]), (3 + w / 2, 0, zz[0]), (3 + w / 2, 0, zz[1]), (3 - w / 2, 0, zz[1])], [(0, 1, 2, 3)], uv=[(0, 0), (1, 0), (1, 1), (0, 1)]), Matrix.Translation((0, y0 - .012, 0)), m)
    fr = mat('txf', T['rail'], .3, .4, coat=.4); [box(3, y0 - .012, z, w + .06, .03, .03, fr, .008, 2) for z in (zz[0] - .03, zz[1])]; [box(3 + q * (w / 2 + .015), y0 - .012, zz[0], .03, .03, zz[1] - zz[0], fr, .008, 2) for q in (-1, 1)]
    for x, y, h in ((-e, y0 + e, hB), (6 + e, y0 + e, hB), (-e, y1 - e, hF), (6 + e, y1 - e, hF)):       # 네 귀퉁이 조명
        cyl(x, y, 0, .165, h + .06, mat('post', '#2a3042', .4, .6), 28); cyl(x, y, h + .05, .185, .05, rail, 28); ball(x, y, h + .15, .115, mat('lamp', '#fff2d0', .3, em='#ffd890' if TH != 'rain' else '#cfe6ff', es=2.2))
# ---------- 벽 덩어리 ----------
def blades(cx, cy, sx, sy, z, n, ln, col=None):                       # 진짜 풀잎
    c = np.c_[(rng.random(n) - .5) * sx + cx, (rng.random(n) - .5) * sy + cy]; l = ln * (.6 + .7 * rng.random(n)); w = .0125 + .008 * rng.random(n); yaw = rng.random(n) * 2 * PI; lean = .25 + .75 * rng.random(n) ** 1.3; d = np.c_[np.cos(yaw), np.sin(yaw)] * lean[:, None]; s = np.c_[-np.sin(yaw), np.cos(yaw)]; V = []
    for t, k in ((0, 1), (.38, .92), (.74, .6), (1, .03)):
        p = c + d * (l * t * t)[:, None]; hh = z + l * (t - .28 * t * t * lean)
        for q in (-1, 1): V.append(np.c_[p + s * (w * k * q)[:, None], hh])
    V = np.stack(V, 1).reshape(-1, 3); F = (np.arange(n)[:, None, None] * 8 + np.array([[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6]])[None]).reshape(-1, 4); me = mesh('gr', V, F, True); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); hue = rng.random(n); A, B_ = np.array([.05, .22, .025]), np.array([.22, .55, .05]); tip = A * (1 - hue[:, None]) + B_ * hue[:, None]; tip[rng.random(n) < .05] = (.42, .5, .1)
    C = np.stack([tip * f for f in (.4, .4, .8, .8, 1.05, 1.05, 1.25, 1.25)], 1).reshape(-1, 3); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].astype('f').ravel()); m = bpy.data.materials.get('blade')
    if not m: m = bpy.data.materials.new('blade'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'c'; nt.links.new(v.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .55; b.inputs['Subsurface Weight'].default_value = .2
    return add(me, None, m)
def star(x, y, z, r, m, th=.06): 
    V = []; n = 10
    for k in (0, 1):
        for i in range(n): a = PI / 2 + i * PI / 5; q = r if i % 2 == 0 else r * .46; V.append((x + np.cos(a) * q, y + np.sin(a) * q * DY, z + k * th))
    V.append((x, y, z + th * 2.1)); F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)]; add(mesh('st', V, F), None, m)
def block(x, y, v):                                                   # 칸 가운데 (x, y) 에 벽 하나. v = 모양 번호
    BH = .66; s = .95
    if TH == 'grass':
        box(x, y, 0, s, s * DY, BH - .1, mat('soil', img=D, nrm=DN, ns=1.0, tint=(1.05, .92, .85), r=.95, scale=.55), .06, 4); box(x, y, BH - .16, s + .012, (s + .012) * DY, .13, mat('turf', img=G, nrm=GN, ns=.7, tint=(1.35, 1.45, 1.2), r=.9, scale=.6), .055, 4); blades(x, y, s * .97, s * .97 * DY, BH - .035, 2600, .105)
        for k in range(26): u = rng.random(); a = int(rng.random() * 2); blades(x + (u - .5) * s, y - s * DY / 2 - .004, .05, .012, BH - .13, 7, .07) if a else None
        if v == 1: baseball(x + .1, y - .06, BH + .14, .17)
        if v == 2:
            for k in range(9): q = [(-.28, .2), (.22, .28), (.3, -.18), (-.2, -.3), (0, .02), (-.34, -.05), (.1, -.36), (.36, .1), (-.1, .36)][k]; X, Y = x + q[0], y + q[1] * DY; cyl(X, Y, BH - .04, .006, .1, mat('stem', '#3c7a22', .7), 6); [ball(X + np.cos(a) * .03, Y + np.sin(a) * .03, BH + .065, .02, mat('pet%d' % (k % 2), '#ffffff' if k % 2 else '#ffe14a', .6), 10) for a in np.linspace(0, 2 * PI, 7)[:-1]]; ball(X, Y, BH + .072, .02, mat('cen', '#ffb21a' if k % 2 else '#ff8a1f', .6), 10)
    elif TH == 'rain':
        if v == 1:                                                    # 모래주머니 더미
            sm = [mat('bag%d' % i, c, .92, bump=.55, bs=30) for i, c in enumerate(('#cfae80', '#bf9c6c', '#dabd92'))]
            def bag(cx, cy, cz, lx, ly, lz, yaw):                     # 네모난 베개 모양 (초타원체) + 묶은 귀
                n = 44; th = np.linspace(-PI / 2, PI / 2, n); ph = np.linspace(-PI, PI, n * 2); A, B_ = np.meshgrid(th, ph, indexing='ij'); f = lambda q, e: np.sign(q) * np.abs(q) ** e; X = f(np.cos(A), .75) * f(np.cos(B_), .38); Y = f(np.cos(A), .75) * f(np.sin(B_), .38); Z = f(np.sin(A), .8); sq = 1 - .16 * np.abs(X) ** 3; Z = Z * (1 + .07 * np.sin(X * 7 + cx * 9) * np.cos(Y * 5)) * sq
                V = np.stack([X * lx / 2, Y * ly / 2, Z * lz / 2], -1).reshape(-1, 3); m = 2 * n; F = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]; add(mesh('bag', V, F, True), Matrix.Translation((cx, cy, cz + lz / 2)) @ Matrix.Rotation(yaw, 4, 'Z'), sm[int(rng.random() * 3)])
            for j in range(3):
                for q in (-1, 1):
                    if j % 2 == 0: bag(x, y + q * .235 * DY, j * .215, .95, .5 * DY, .25, (rng.random() - .5) * .05)
                    else: bag(x + q * .235, y, j * .215, .49, .96 * DY, .25, (rng.random() - .5) * .05)
        else:                                                         # 파란 방수포를 씌운 짐
            n = 60; u = np.linspace(-1, 1, n); X, Y = np.meshgrid(u, u, indexing='ij'); q = np.maximum(np.abs(X), np.abs(Y)); Z = BH * np.clip((1 - q) / .16, 0, 1) ** .55; ph = rng.random(4) * 6; Z += (np.sin(X * 9 + ph[0]) * np.cos(Y * 7 + ph[1]) * .012 + np.sin(X * 17 + Y * 11 + ph[2]) * .007) * (Z > .02); fold = np.sin(np.arctan2(Y, X) * 14 + ph[3]) * .018 * np.clip((q - .8) / .2, 0, 1); V = np.c_[(x + X * (s / 2 + fold)).ravel(), (y + Y * (s / 2 + fold) * DY).ravel(), np.maximum(Z, .005).ravel()]; F = [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(n - 1) for j in range(n - 1)]
            add(mesh('tarp', V, F, True), None, mat('tarp%d' % (v // 2), '#1f63e8' if v == 0 else '#1b56cf', .22, coat=.8)); rp = mat('rope', '#f2f4f8', .6)
            for a in (-1, 1): box(x + a * .2, y, BH * .985, .03, s * DY * .86, .02, rp, .008, 2); box(x + a * .2, y - s * DY / 2 * .93, .05, .03, .05, BH * .9, rp, .008, 2)
            for k in range(26): r = .008 + .014 * rng.random(); ball(x + (rng.random() - .5) * .74, y + (rng.random() - .5) * .74 * DY, BH + r * .5, r, mat('drop', '#e8f6ff', .02, coat=1, spec=1), 10)
    elif TH == 'brick':
        if v == 1:                                                    # 공이 가득한 나무 상자
            wd = mat('wood', '#b57a3d', .6, vary=.14, bump=.25, bs=14); wd2 = mat('wood2', '#8f5a28', .6, bump=.25, bs=14)
            for j in range(3): z = .02 + j * .2; [box(x, y + a * (s / 2 - .03) * DY, z, s, .055, .175, wd, .012, 2) for a in (-1, 1)]; [box(x + a * (s / 2 - .03), y, z, .055, s * DY - .1, .175, wd, .012, 2) for a in (-1, 1)]
            for a in (-1, 1): box(x + a * (s / 2 - .07), y - s * DY / 2 - .008, .0, .09, .04, .63, wd2, .012, 2)
            box(x, y, .1, s - .1, s * DY - .1, .25, mat('dk', '#1a120c', 1), 0)
            for k in range(13): q = [(-.27, -.26), (0, -.29), (.27, -.26), (-.28, .02), (.01, .0), (.28, .03), (-.26, .29), (.02, .3), (.27, .28), (-.13, -.14), (.14, -.13), (-.13, .16), (.15, .16)][k]; baseball(x + q[0], y + q[1] * DY, .47 + (.15 if k > 8 else 0) + rng.random() * .02, .145)
        else:
            br = mat('br', '#a8452e', .82, vary=.22, bump=.45, bs=20); mo = mat('mortar', '#5a4a40', .95); box(x, y, 0, s - .03, (s - .03) * DY, BH - .11, mo, .01, 2); rows = 4; h = (BH - .11) / rows
            for j in range(rows):
                off = (j % 2) * .16
                for a in (-1, 1):
                    for k in range(4): u0 = max(-.5, -.5 + k * .32 - off), min(.5, -.5 + (k + 1) * .32 - off); L_ = u0[1] - u0[0]; (L_ > .05) and (box(x + (u0[0] + u0[1]) / 2 * s, y + a * (s / 2 - .03) * DY, j * h + .006, L_ * s - .014, .07, h - .012, br, .012, 2), box(x + a * (s / 2 - .03), y + (u0[0] + u0[1]) / 2 * s * DY, j * h + .006, .07, (L_ * s - .014) * DY, h - .012, br, .012, 2))
            box(x, y, BH - .11, s + .02, (s + .02) * DY, .11, mat('cap', '#cbb79a', .7, bump=.25, bs=12), .03, 3)
            if v == 2: box(x, y, BH, .7, .7 * DY, .02, mat('capin', '#b39d7e', .75, bump=.2, bs=12), .01, 2); o = cyl(x - .02, y + .02, BH + .04, .035, .62, mat('batw', '#d9a55c', .4, coat=.5), 24, .062); o.rotation_euler = (PI / 2, 0, .85); o.location = (x - .02, y + .02, BH + .085); baseball(x + .24, y - .22, BH + .14, .13)
    else:
        nv = mat('nv', '#27309a', .36, coat=.4, bump=.05, bs=36); nv2 = mat('nv2', '#1b2274', .36, coat=.4, bump=.05, bs=36); go = mat('go', '#ffc93a', .22, .95); box(x, y, 0, s, s * DY, BH - .08, nv, .07, 5)
        for a in (-1, 1): box(x + a * (s / 2 - .09), y - s * DY / 2 - .004, .04, .05, .03, BH - .16, go, .012, 3)
        box(x, y, BH - .115, s + .018, (s + .018) * DY, .05, go, .022, 4); box(x, y, BH - .075, s - .05, (s - .05) * DY, .075, nv2, .035, 4)
        if v == 1: star(x, y, BH, .3, go, .05)
        if v == 2: box(x, y - s * DY / 2 - .012, .2, .56, .02, .1, mat('neon', '#7ff3ff', .3, em='#38e8ff', es=7), .01, 2); box(x, y, BH - .005, .5, .5 * DY, .02, mat('neon2', '#7ff3ff', .3, em='#38e8ff', es=5), .02, 3); box(x, y, BH - .002, .4, .4 * DY, .025, nv2, .02, 3)
        if v == 0: box(x, y, BH - .004, .5, .5 * DY, .018, nv, .02, 3)
# ---------- 젖은 바닥 · 문 · 베이스 ----------
def wet(x, y):                                                       # 물이 고인 파란 방수포 (이어 붙여도 어색하지 않게 칸을 꽉 채움)
    n = 72; u = np.linspace(-.5, .5, n); X, Y = np.meshgrid(u, u, indexing='ij'); f = lambda a, b, c: np.sin(a * 2 * PI * X + b * 2 * PI * Y + c); Z = .012 + .009 * f(1, 2, .4) + .006 * f(3, -1, 1.7) + .004 * f(2, 5, .2); V = np.c_[(x + X * .992).ravel(), (y + Y * .992 * DY).ravel(), Z.ravel()]; F = [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(n - 1) for j in range(n - 1)]; add(mesh('wet', V, F, True), None, mat('wt', '#2272e8', .3, coat=.5))
    m = mat('water', '#bfe4ff', .02, trans=.96, spec=1); m.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.33; w = mesh('w', [(x + a * .496, y + b * .496 * DY, .022) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)]); add(w, None, m)
    for a in (-1, 1):
        for b in (-1, 1): cyl(x + a * .42, y + b * .42 * DY, .014, .035, .012, mat('eye', '#e6edf6', .25, .9), 20)
def ice(x, y):
    m = mat('ic', '#c9f2ff', .08, coat=1, spec=1, bump=.12, bs=5); box(x, y, -.03, .985, .985 * DY, .055, m, .03, 4); w = mat('ics', '#ffffff', .5)
    for k in range(7): u, v_, L_, a = rng.random() - .5, rng.random() - .5, .1 + .22 * rng.random(), rng.random() * PI; box(x + u * .62, y + v_ * .62 * DY, .0245, L_, .008, .002, w, 0, rot=a)
def door(x, y):                                                      # 더그아웃으로 내려가는 계단
    dk = mat('dk2', '#0a1030', .8); st = mat('stp', '#5d6b94', .6, bump=.15, bs=20); fr = mat('frm', '#ffb21a', .35, coat=.5); fr2 = mat('frm2', '#1c2030', .4)
    for a, b, sx, sy in ((-1, 0, .1, .92), (1, 0, .1, .92), (0, 1, .92, .1), (0, -1, .92, .1)): box(x + a * .41, y + b * .41 * DY, -.02, sx, sy * DY if a else sy * DY, .085, fr2, .02, 3)
    n = 0
    for a, b in ((-1, 0), (1, 0), (0, 1), (0, -1)):                    # 노랑 · 검정 줄무늬 테
        for k in range(6): u = -.36 + k * .144; box(x + (a * .41 if a else u), y + (b * .41 if b else u) * DY, .062, .088 if a else .07, (.07 if a else .088) * DY, .012, fr, .006, 2); n += 1
    for k in range(5): box(x, y + (.27 - k * .135) * DY, -.12 - .17 * (4 - k) if False else -.1 - .16 * k, .68, .14 * DY, .1, st, .012, 2)
    box(x, y, -1.1, .74, .74 * DY, .04, dk, 0)
    for a, b, sx, sy in ((-1, 0, .02, .72), (1, 0, .02, .72), (0, 1, .72, .02), (0, -1, .72, .02)): box(x + a * .36, y + b * .36 * DY, -1.1, sx, sy * DY, 1.12, dk, 0)
    box(x, y + .33 * DY, -.5, .5, .02, .12, mat('exit', '#7ff3ff', .3, em='#38e8ff', es=14), .01, 2); l = bpy.data.lights.new('dl', 'POINT'); l.energy = 9; l.color = (.3, .85, 1); l.shadow_soft_size = .1; o = bpy.data.objects.new('dl', l); o.location = (x, y - .05, -.42); S.collection.objects.link(o)
def chalk():
    if 'wh' in bpy.data.materials: return bpy.data.materials['wh']
    m = mat('wh', '#f1ece0', .55, coat=.1, bump=.18, bs=14); nt = m.node_tree; b = nt.nodes['Principled BSDF']; nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 4.5; nz.inputs['Detail'].default_value = 8; cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .52; cr.color_ramp.elements[0].color = (.80, .77, .70, 1); cr.color_ramp.elements[1].position = .78; cr.color_ramp.elements[1].color = (.42, .25, .13, 1); nt.links.new(nz.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Base Color']); return m
def base(x, y, z=0):
    wh = chalk(); o = box(x, y, z, .62, .62, .13, wh, .05, 5, rot=PI / 4); o.scale = (1, 1, 1); o.matrix_world = Matrix.Translation((x, y, z + .065)) @ Matrix.Diagonal((1, DY * .96, 1, 1)) @ Matrix.Rotation(PI / 4, 4, 'Z')
def home(x, y):
    P = [(-.36, .3), (.36, .3), (.36, -.06), (0, -.38), (-.36, -.06)]; bk = [(p[0] * 1.17, p[1] * 1.17 * DY) for p in P]; V = [(x + p[0], y + p[1], z) for z in (0, .05) for p in bk]; F = [(5, 6, 7, 8, 9)] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)]; add(mesh('hb', V, F), None, mat('blk', '#15171d', .5, coat=.3)); V = [(x + p[0] * s, y + p[1] * s * DY, z) for z, s in ((.05, 1), (.075, .985)) for p in P]; add(mesh('hp', V, F), None, chalk())
# ---------- 빛 · 카메라 ----------
def sun(rot, e, c, an): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = an; o = bpy.data.objects.new('s', l); o.rotation_euler = rot; S.collection.objects.link(o)
def shoot(x0, x1, y0, y1, name, ppu):                                  # 화면 좌표(칸 단위: x 오른쪽, y 아래)로 자를 네모
    w, h = x1 - x0, y1 - y0; c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = w; c.clip_end = 100; o = bpy.data.objects.new('c', c); f = Vector((0, CO, -SI)); up = Vector((0, SI, CO)); ctr = Vector(((x0 + x1) / 2, 0, 0)) + up * (-(y0 + y1) / 2); o.location = ctr - f * 40; o.rotation_euler = (PI / 2 - EL, 0, 0); S.collection.objects.link(o); S.camera = o
    S.world = S.world or bpy.data.worlds.new('w'); S.world.use_nodes = True; bg = S.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (*T['sky'], 1); bg.inputs[1].default_value = .5
    R = S.render; R.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 6; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .03; R.film_transparent = True; R.resolution_x = round(w * ppu); R.resolution_y = round(h * ppu); S.view_settings.view_transform = 'Standard'; R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'; R.filepath = OUT + name + '.png'; bpy.ops.render.render(write_still=True); print(name, R.resolution_x, R.resolution_y, flush=True)
sun((.62, -.46, 0), 2.15, (1, .95, .86), .05); sun((.95, .95, .4), .5, (.72, .85, 1), .5)
for i in range(5):                                                   # 반사로만 보이는 조명판
    o = box(-1 + i * 2.1, 9 + (i % 2) * 2, 15, 1.3, .1, 1.0, mat('panel', '#ffffff', em='#fff4e0', es=14), 0); o.visible_camera = False; o.visible_diffuse = False; o.visible_shadow = False
if WHAT == 'plate': floor(); fence(); shoot(-1 / 3, 6 + 1 / 3, -36 / 54, 8 + 30 / 54, f'plate_{TH}', 54 * K)
if WHAT == 'blocks':
    for v in range(3): block(v * 2 + .5, -.5 * DY, v)
    shoot(-.25, 5.25 + .0, -.6, 1.15, f'blocks_{TH}', 54 * K)
if WHAT == 'parts': wet(.5, -.5 * DY); door(2.5, -.5 * DY); base(4.5, -.5 * DY); home(6.5, -.5 * DY); ice(8.5, -.5 * DY); shoot(-.25, 9.25, -.35, 1.15, 'parts', 54 * K)
