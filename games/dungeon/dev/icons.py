# [D58-02] 주루 던전 도구 · 능력 카드 그림: 3D 화면과 같은 모델(d3x/assets/char/props.bin.gz)에 새 물건 몇 개를 더해 광선 추적으로 찍기
#   /opt/bl/bin/python icons.py [표본수] [한 칸 px]  → /tmp/dg/icons.png (가로로 한 줄, 순서는 NAMES)
import bpy, numpy as np, sys, os
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../../d3x/dev/world')
import blchar as B
SPP = int(sys.argv[1]) if len(sys.argv) > 1 else 48; PX = int(sys.argv[2]) if len(sys.argv) > 2 else 192; OUT = '/tmp/dg/'; PI = np.pi
NAMES = ['shoe', 'ice', 'helm', 'mag', 'gbat', 'clock', 'vault', 'heart', 'moon', 'fire', 'bino', 'hour', 'trophy', 'star']
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; lin = lambda h: tuple(B.lin(h))
def mat(n, c='#ffffff', r=.4, metal=0, coat=0, em=None, es=1, trans=0, ior=1.45, vc=False, sss=0):
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin(c), 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .05; b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior; b.inputs['Subsurface Weight'].default_value = sss
    if em: b.inputs['Emission Color'].default_value = (*lin(em), 1); b.inputs['Emission Strength'].default_value = es
    if vc: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
    return m
def add(me, M=None, m=None): o = bpy.data.objects.new(me.name, me); S.collection.objects.link(o); o.matrix_world = M or Matrix(); (m and not me.materials) and me.materials.append(m); return o
def mesh(n, V, F, smooth=False):
    me = bpy.data.meshes.new(n); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); me.update(); smooth and me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return me
def part(src, name, cols, r, coat, metal, M, keep=None):               # 게임 조각 → 물체 (점마다 색)
    e = B.pk(src)[name]; P = e['P'].copy(); I = e['I']; t = e['pt']; c = np.stack([B.lin(x) for x in (cols + [cols[0]] * 4)[:4]]); st = lambda d: np.clip(.5 - d * 2.2, 0, 1)[:, None]; C = np.repeat(c[:1], len(P), 0)
    for k in range(3): C = C + (c[k + 1] - C) * st(t[:, k]) if len(cols) > k + 1 else C
    if keep is not None: ok = keep(P); I = I[ok[I].all(1)]
    V = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); N = e['N'][:, :3]; N = np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1); N = N / (np.linalg.norm(N, axis=1)[:, None] + 1e-9); me = mesh(name, V, I, True); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].astype('f').ravel()); me.normals_split_custom_set_from_vertices(N.tolist()); return add(me, M, mat(f'v{r}{coat}{metal}', r=r, coat=coat, metal=metal, vc=True))
def lathe(prof, m, M, seg=56):
    V = []; k = len(prof)
    for i in range(seg): a = i / seg * 2 * PI; V += [(np.cos(a) * r, np.sin(a) * r, z) for r, z in prof]
    F = [(i * k + j, ((i + 1) % seg) * k + j, ((i + 1) % seg) * k + j + 1, i * k + j + 1) for i in range(seg) for j in range(k - 1)]; return add(mesh('l', V, F, True), M, m)
def rbox(sx, sy, sz, m, M, bev=.08, seg=5):
    me = mesh('b', [(a * sx / 2, b * sy / 2, c * sz / 2) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], True); o = add(me, M, m); q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = seg; q.limit_method = 'NONE'; o.modifiers.new('w', 'WEIGHTED_NORMAL').keep_sharp = False; return o
def sph(r, m, M, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r); o = bpy.context.object; o.data.materials.append(m); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.matrix_world = M; return o
def tube(P, r, m, M, taper=None):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('POLY'); sp.points.add(len(P) - 1)
    for i, p in enumerate(P): sp.points[i].co = (*p, 1); sp.points[i].radius = taper(i / (len(P) - 1)) if taper else 1
    cu.bevel_depth = r; cu.bevel_resolution = 6; cu.use_fill_caps = True; o = bpy.data.objects.new('t', cu); S.collection.objects.link(o); cu.materials.append(m); o.matrix_world = M; return o
def shape(pts, th, m, M, bev=.05):                                       # 납작한 모양을 두껍게
    cu = bpy.data.curves.new('s', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
    for i, p in enumerate(pts): sp.points[i].co = (p[0], p[1], 0, 1)
    cu.extrude = th / 2; cu.bevel_depth = bev; cu.bevel_resolution = 5; o = bpy.data.objects.new('s', cu); S.collection.objects.link(o); cu.materials.append(m); o.matrix_world = M; return o
def word(t, size, m, M):
    cu = bpy.data.curves.new('w', 'FONT'); cu.body = t; cu.font = bpy.data.fonts.load('/tmp/fonts/BlackHanSans-Regular.ttf'); cu.size = size; cu.extrude = .05; cu.bevel_depth = .02; cu.bevel_resolution = 3; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; o = bpy.data.objects.new('w', cu); S.collection.objects.link(o); cu.materials.append(m); o.matrix_world = M; return o
def baseball(c, r, M0=Matrix()):
    sph(r, mat('bb', '#f7f4ea', .4, coat=.3), M0 @ Matrix.Translation(c)); t = np.linspace(0, 2 * PI, 121); a = .4; P = np.stack([np.cos(t) * (1 - a) + np.cos(3 * t) * a, np.sin(t) * (1 - a) - np.sin(3 * t) * a, 2 * np.sqrt(a * (1 - a)) * np.sin(2 * t)], 1); P = P / np.linalg.norm(P, axis=1)[:, None] * r * 1.004; tube([tuple(p) for p in P], r * .035, mat('st', '#d3202c', .5), M0 @ Matrix.Translation(c) @ Matrix.Rotation(.9, 4, 'X') @ Matrix.Rotation(.5, 4, 'Y'))
Rx, Ry, Rz = [lambda a, ax=ax: Matrix.Rotation(a, 4, ax) for ax in 'XYZ']; Tr = lambda x=0, y=0, z=0: Matrix.Translation((x, y, z)); Sc = lambda s: Matrix.Scale(s, 4); UP = Rx(PI / 2)            # UP: 눕힌 모양(xy)을 카메라 쪽으로 세움
def draw(n, O):
    if n == 'shoe':                                                       # 통통한 운동화 (옆모습을 두껍게) + 번개
        def sm(P, k=8): P = np.array(P, float); m = len(P); return [tuple(.5 * ((2 * P[i]) + (P[(i + 1) % m] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[(i + 1) % m] - P[(i + 2) % m]) * t * t + (3 * P[i] - P[i - 1] - 3 * P[(i + 1) % m] + P[(i + 2) % m]) * t ** 3)) for i in range(m) for t in np.arange(k) / k]
        M = O @ Rx(.2) @ Rz(.42) @ Ry(.16) @ Tr(.02, 0, .04); F = M @ UP; red = mat('rd', '#ea2030', .28, coat=.7); wh = mat('sl', '#ffffff', .35, coat=.4); up = sm([(-.7, -.3), (-.79, .02), (-.72, .4), (-.62, .5), (-.4, .37), (-.16, .42), (-.05, .6), (.08, .52), (.3, .26), (.58, .08), (.82, -.06), (.88, -.22), (.8, -.3), (0, -.31)])
        shape(up, .36, red, F, .13); shape(sm([(-.82, -.3), (0, -.27), (.9, -.29), (.97, -.36), (.88, -.47), (0, -.47), (-.76, -.47), (-.86, -.39)]), .5, wh, F, .07); [rbox(.12, .5, .12, mat('stud', '#23283a', .5), M @ Tr(x, 0, -.58), .03) for x in (-.62, -.3, .1, .42, .7)]
        for k in range(3): t = k / 2; tube([(.1 + t * .3, -.24, .5 - t * .28), (.17 + t * .3, 0, .59 - t * .28), (.1 + t * .3, .24, .5 - t * .28)], .042, wh, M)
        shape([(-.05, .32), (-.3, -.06), (-.12, -.06), (-.22, -.32), (.12, .04), (-.06, .04), (.1, .32)], .05, mat('ylw', '#ffd21f', .25, coat=.8), M @ Tr(-.12, -.335, .02) @ UP, .02); shape(sm([(-.6, .47), (-.4, .4), (-.2, .44), (-.3, .3), (-.5, .3)]), .3, mat('in', '#5a0c14', .9), F @ Tr(0, .035, 0), .03)
    if n == 'ice':
        M = O @ Rx(.32) @ Rz(.62); rbox(1.22, 1.22, 1.16, mat('ice', '#d8f6ff', .06, trans=1, ior=1.18, coat=.4), M, .14, 6); baseball((0, 0, 0), .36, M)
        for q in ((.42, -.55, .52, .12), (-.5, -.5, -.4, .09), (-.55, -.3, .5, .07)): sph(q[3], mat('drop', '#eafcff', .03, trans=1, ior=1.3), M @ Tr(*q[:3]), 20)
        for x, z, s in ((.86, .62, .16), (-.86, .42, .11), (.78, -.52, .1)): shape([(np.cos(a) * s * (1 if i % 2 == 0 else .3), np.sin(a) * s * (1 if i % 2 == 0 else .3)) for i, a in enumerate(np.linspace(0, 2 * PI, 9)[:-1])], .02, mat('spk', '#ffffff', em='#bff4ff', es=3), O @ Tr(x, -.6, z) @ UP, .008)
    if n == 'helm': part('common', 'helmet', ['#1d2f9c', '#ffd23f'], .16, 1, 0, O @ Rx(.2) @ Rz(.55) @ Sc(2.75) @ Tr(0, .03, -.79))
    if n == 'mag': part('props', 'magnet', ['#e8202e', '#e8edf5'], .24, .9, 0, O @ Rx(.1) @ Ry(.5) @ Rz(.35) @ Sc(.92)); [tube([(x + .1 * np.sin(k * 1.3), 0, .98 + k * .07) for k in range(5)], .028, mat('zap', '#ffe14a', em='#ffd23f', es=3), O @ Ry(.5) @ Tr(0, -.2, -.1)) for x in (-.5, .5)]
    if n == 'gbat': lathe([(0, -1.02), (.17, -1.02), (.18, -.97), (.12, -.92), (.09, -.86), (.085, -.5), (.1, -.2), (.16, .2), (.225, .55), (.235, .86), (.2, .97), (.1, 1.0), (0, 1.0)], mat('gold', '#ffc02a', .16, .95), O @ Ry(.72) @ Rx(.1) @ Sc(.98)); [tube([(np.cos(a) * .1, np.sin(a) * .1, -.86 + a * .0195) for a in np.linspace(0, 6 * PI, 120)], .016, mat('grip', '#7a2a12', .6), O @ Ry(.72) @ Rx(.1) @ Sc(.98)) for _ in (0,)]; [shape([(np.cos(a) * s * (1 if i % 2 == 0 else .28), np.sin(a) * s * (1 if i % 2 == 0 else .28)) for i, a in enumerate(np.linspace(0, 2 * PI, 9)[:-1])], .02, mat('spk2', '#ffffff', em='#fff0b0', es=3), O @ Tr(x, -.6, z) @ UP, .008) for x, z, s in ((.08, .62, .2), (.7, -.05, .13), (-.5, .1, .1))]
    if n == 'clock':
        M = O @ Rx(.06) @ Rz(.22); part('props', 'clock', ['#1fa85a', '#d5dce8', '#ffffff'], .24, .9, 0, M @ Sc(.92)); f = M @ Sc(.92) @ Tr(0, -.262, -.1); lathe([(0, 0), (.585, 0)], mat('face', '#fffdf6', .4), f @ UP @ Tr(0, 0, .13 - .13 + .125 - .125)); k = mat('ink', '#23262f', .5)
        for i in range(12): a = i * PI / 6; tube([(np.cos(a) * .44, -.005, np.sin(a) * .44), (np.cos(a) * .52, -.005, np.sin(a) * .52)], .022, k, f)
        tube([(0, -.02, 0), (0, -.02, .4)], .032, k, f); tube([(0, -.02, 0), (.3, -.02, .12)], .032, mat('hand', '#e8202e', .4), f); sph(.055, mat('hand', '#e8202e', .4), f, 20)
    if n == 'vault':
        gr = mat('pd', '#1f7a43', .4, coat=.4); gr2 = mat('pd2', '#19663a', .4, coat=.4); M = O @ Rx(.12) @ Rz(.35) @ Tr(0, 0, -.5); [rbox(.58, .3, .82, gr if i % 2 else gr2, M @ Tr((i - 1) * .6, 0, 0), .07) for i in range(3)]; rbox(1.84, .22, .1, mat('yr', '#ffc21f', .3, coat=.6), M @ Tr(0, 0, .43), .04)
        A = [(np.cos(a) * .66, 0, np.sin(a) * .86) for a in np.linspace(PI * 1.0, PI * .12, 40)]; w = mat('arr', '#ffffff', .3, coat=.5, em='#ffffff', es=.35); tube(A, .085, w, O @ Tr(0, -.3, -.02)); e = Vector(A[-1]); d = (Vector(A[-1]) - Vector(A[-3])).normalized(); an = np.arctan2(d.z, d.x); shape([(.34, 0), (-.06, .26), (-.06, -.26)], .08, w, O @ Tr(e.x, -.3, e.z - .02) @ UP @ Rz(an), .03)
    if n == 'heart': part('props', 'heart', ['#ff2f55'], .16, 1, 0, O @ Ry(.12) @ Rx(-.05) @ Rz(.3) @ Sc(.98)); word('+1', .62, mat('w1', '#ffffff', .35, coat=.4, em='#ffffff', es=.25), O @ Tr(.02, -.72, .02) @ UP @ Rz(-.12))
    if n == 'moon':
        a = np.linspace(.62, 2 * PI - .62, 60); o_ = [(np.cos(t) * .84, np.sin(t) * .84) for t in a]; b = np.linspace(2 * PI - 1.02, 1.02, 50); i_ = [(np.cos(t) * .72 + .31, np.sin(t) * .72) for t in b]; shape(o_ + i_, .16, mat('mn', '#ffd23f', .28, coat=.8), O @ Ry(.42) @ Tr(-.02, 0, -.06) @ UP, .075); z = mat('zz', '#8df0ff', .3, coat=.5, em='#38c8ff', es=.9); [word('Z', s, z, O @ Tr(x, -.4, y) @ UP @ Rz(r)) for x, y, s, r in ((.28, -.05, .5, .1), (.56, .36, .4, -.1), (.8, .7, .3, .1))]
    if n == 'fire':
        part('props', 'fire', ['#ff4a12'], .5, 0, 0, O @ Sc(.98)); f = S.collection.objects[-1]; m = bpy.data.materials.new('flm'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); ou = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs[1].default_value = 1.15; lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; cr = nt.nodes.new('ShaderNodeValToRGB'); E = cr.color_ramp.elements; E[0].position = .02; E[0].color = (1, .88, .3, 1); E[1].position = .8; E[1].color = (.7, .015, .01, 1); q = E.new(.12); q.color = (1, .6, .05, 1); q = E.new(.3); q.color = (1, .2, .01, 1); q = E.new(.55); q.color = (.95, .06, .01, 1); nt.links.new(lw.outputs['Facing'], cr.inputs[0]); nt.links.new(cr.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], ou.inputs[0]); f.data.materials.clear(); f.data.materials.append(m)
    if n == 'bino':
        M = O @ Rx(.42) @ Rz(.5) @ Sc(.98); bk = mat('bk', '#27345e', .36, coat=.5); rg = mat('rg', '#ffc21f', .25, .7); gl = mat('lens', '#38e8ff', .02, coat=1, em='#1aa8ff', es=.8)
        for s in (-1, 1): A = M @ Tr(s * .4, 0, 0) @ Rx(PI / 2); lathe([(0, .72), (.36, .72), (.39, .68), (.39, .32), (.33, .2), (.27, -.2), (.25, -.62), (.21, -.7), (0, -.7)], bk, A); lathe([(.4, .7), (.425, .66), (.425, .58), (.4, .54)], rg, A); lathe([(.27, -.44), (.285, -.48), (.285, -.56), (.262, -.6)], rg, A); lathe([(0, .765), (.16, .755), (.31, .73), (.33, .722)], gl, A)
        rbox(.34, .5, .2, bk, M, .06); lathe([(0, .3), (.1, .3), (.1, -.3), (0, -.3)], rg, M @ Tr(0, 0, .13) @ Rx(PI / 2))
    if n == 'hour':
        M = O @ Ry(.24) @ Rx(.14); gd = mat('gd', '#ffc21f', .24, .85); lathe([(.0, .02), (.05, .03), (.09, .1), (.32, .36), (.4, .56), (.4, .74)], mat('gls', '#eaf8ff', .02, trans=1, ior=1.1), M); lathe([(.0, -.02), (.05, -.03), (.09, -.1), (.32, -.36), (.4, -.56), (.4, -.74)], mat('gls', '#eaf8ff', .02, trans=1, ior=1.1), M); sa = mat('sand', '#ff9f43', .8); lathe([(0, .06), (.05, .1), (.27, .37), (.31, .44), (0, .4)], sa, M); lathe([(0, -.34), (.12, -.42), (.3, -.56), (.36, -.66), (.36, -.73), (0, -.73)], sa, M); tube([(0, 0, .1), (0, 0, -.4)], .018, sa, M)
        for z in (-.8, .8): lathe([(0, z - .07), (.5, z - .07), (.53, z - .03), (.53, z + .03), (.5, z + .07), (0, z + .07)], gd, M)
        for k in range(4): a = k * PI / 2 + .5; tube([(np.cos(a) * .45, np.sin(a) * .45, -.75), (np.cos(a) * .45, np.sin(a) * .45, .75)], .035, gd, M)
    if n == 'trophy': part('props', 'trophy', ['#ffc83a'], .16, .3, .9, O @ Rz(.2) @ Sc(.95)); part('props', 'trophyB', ['#23283a', '#e8b83a'], .24, .8, 0, O @ Rz(.2) @ Sc(.95))
    if n == 'star': part('props', 'star', ['#ffc21f'], .18, .9, .15, O @ Ry(.1) @ Rx(-.05) @ Rz(.25) @ Sc(.98))
for i, n in enumerate(NAMES): draw(n, Tr(i * 2.5, 0, 0))
def area(x, y, z, sx, sy, e, c, tgt): l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = e; l.color = c; o = bpy.data.objects.new('a', l); o.location = (x, y, z); o.rotation_euler = (Vector(tgt) - o.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
def sun(rot, e, c, an): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = an; o = bpy.data.objects.new('s', l); o.rotation_euler = rot; S.collection.objects.link(o)
sun((.85, -.5, 0), 2.7, (1, .96, .9), .25); sun((1.2, .9, .3), .8, (.7, .85, 1), .6); sun((-1.9, .4, 0), 2.2, (.75, .88, 1), .3); w = (len(NAMES)) * 2.5
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sx.inputs[0]); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; nt.links.new(sx.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], cr.inputs[0]); E = cr.color_ramp.elements; E[0].position = .3; E[0].color = (.12, .14, .3, 1); E[1].position = .95; E[1].color = (1, 1, 1, 1)
for p, c in ((.52, (.4, .5, .85, 1)), (.62, (.55, .66, 1, 1)), (.72, (1.4, 1.35, 1.25, 1))): E.new(p).color = c
nt.links.new(cr.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .75
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = w; o = bpy.data.objects.new('c', c); o.location = (w / 2 - 1.25, -20 * np.cos(.1), 20 * np.sin(.1)); o.rotation_euler = (PI / 2 - .1, 0, 0); S.collection.objects.link(o); S.camera = o; R = S.render; R.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 10; S.cycles.transmission_bounces = 10; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .02; S.cycles.film_transparent_glass = True; R.film_transparent = True; R.resolution_x = PX * len(NAMES); R.resolution_y = PX; S.view_settings.view_transform = 'Standard'; R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'; R.filepath = OUT + 'icons.png'; bpy.ops.render.render(write_still=True); print('icons', R.resolution_x, flush=True)
