# 관중 그림판: 응원하는 아이 · 동물 24명 × 자세 3가지를 광선 추적으로 찍어 한 장에 (게임에서는 판 한 장씩 세워 수천 명)
import bpy, numpy as np, blchar as B, sys
rng = np.random.default_rng(11); COL, ROW, CW, CH = 12, 6, 1.04, 1.3; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def mat(n, c, r=.5, coat=0, em=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*B.lin(c), 1); b.inputs['Roughness'].default_value = r; b.inputs['Coat Weight'].default_value = coat; return m
RED, NAVY, WH, YE, SKY = '#d81e2c', '#1b2c63', '#f4f4f0', '#ffc21f', '#38a6ea'; ST = {'r': mat('sr', '#f0202e', .25, 1), 'b': mat('sb', '#1f62f0', .25, 1), 'y': mat('sy', '#ffc81e', .25, 1), 'w': mat('sw', '#f6f6f2', .7), 'R': mat('tw', '#d01828', .9)}
def K(kind, **o): return {**B.KIND[kind], **o}
def kid(c, hat='cap', hc=None, sk='#ffd0a8', hr='#2a1810', hs=0, sl=None): hc = hc or '#15171d'; return K('kid', skin=sk, limb=sk, hair=hr, hairS=hs, jersey=c, sleeve=sl or c, trim=WH if c != WH else RED, hat=hat, hatC=hc, brimC=RED if c == RED else hc)
SK = ['#ffd0a8', '#f7c197', '#e9ad7e', '#ffdabb']; HR = ['#2a1810', '#17100e', '#3f2415', '#5a3520']; F = []
cols = [RED, RED, WH, RED, NAVY, RED, YE, WH, RED, SKY, RED, WH, RED, NAVY, RED, '#ff7fa8']
for i, c in enumerate(cols): F.append((kid(c, 'cap' if i % 4 != 2 else None, ['#15171d', RED, NAVY, '#15171d'][i % 4], SK[i % 4], HR[(i * 3 + i // 4) % 4], [0, 1, 0, 2, 0, 0, 1][i % 7], WH if i % 5 == 1 else None), ['stick', 'none', 'towel', 'stick', 'none', 'flag', 'stick', 'none'][i % 8], 'rbryrrbr'[i % 8]))
for k, c in (('bukang', None), ('dog', RED), ('cat', RED), ('rabbit', RED), ('otter', NAVY), ('raccoon', None), ('dog', '#2b5fd0'), ('rabbit', '#8a46d8')): F.append((K(k, **({} if c is None else dict(jersey=c, sleeve=c, trim=WH))), 'stick' if k != 'raccoon' else 'none', 'r' if c == RED or k == 'bukang' else 'b'))
def obj(me, M): o = bpy.data.objects.new('o', me); S.collection.objects.link(o); o.matrix_world = M; return o
from mathutils import Matrix
C = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])                          # 게임 축 → Blender 축
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1); sp = bpy.context.object; cap = sp.data; [setattr(v, 'co', (v.co.x * .034, v.co.y * .034, v.co.z * .034 + (.42 if v.co.z > 0 else 0))) for v in cap.vertices]; cap.polygons.foreach_set('use_smooth', [True] * len(cap.polygons)); S.collection.objects.unlink(sp)
def prop(me, m, M): q = me.copy(); q.materials.clear(); q.materials.append(m); return obj(q, M)
def place(i, f, pose, cell):
    Kc, pr, sc = f; x = (cell % COL + .5) * CW; z = -(cell // COL + 1) * CH + .035; me, BS = B.make(Kc, pose, lo=False); base = Matrix.Translation((x, 0, z)) @ Matrix.Scale(.84 if Kc['kind'] == 'rabbit' else .97, 4); obj(me, base); e = 'happy' if (i + cell) % 3 else 'open'; obj(B.eyes(Kc, BS, f"/tmp/qa/eye_{Kc['kind']}_{e}.png"), base); bn = B.bones(pose)
    H = lambda j, *off: base @ Matrix((C @ bn[j] @ B.Tm(*off) @ np.linalg.inv(C)).tolist())
    if pr == 'stick' or (pr == 'flag' and 0):
        for j in (12, 13): t = H(j, 0, -.035, .02).translation; up = pose['aL'][0] < -2; prop(cap, ST[sc], Matrix.Translation(t) @ Matrix.Rotation((.28 if j == 12 else -.28) * (1 if up else -.5), 4, 'Y') @ Matrix.Rotation(0 if up else .35, 4, 'X') @ Matrix.Translation((0, 0, -.05)))
    if pr == 'towel':
        a, b = [(base @ Matrix((C @ bn[j] @ B.Tm(0, -.03, .01)).tolist())).translation for j in (12, 13)]; me = bpy.data.meshes.new('t'); n = 12; V = []
        for q in range(n + 1): u = q / n; p = a.lerp(b, u); sag = -.05 * np.sin(u * np.pi); w = .012 * np.sin(u * 19); V += [(p.x, p.y + w - .3 * (pose['aL'][0] < -2), p.z + sag + .16 + .3 * (pose['aL'][0] < -2)), (p.x, p.y - w - .01 - .3 * (pose['aL'][0] < -2), p.z + sag - .0 + .3 * (pose['aL'][0] < -2))]
        me.from_pydata(V, [], [(2 * q, 2 * q + 1, 2 * q + 3, 2 * q + 2) for q in range(n)]); me.materials.append(ST['R']); obj(me, Matrix())
    if pr == 'flag':
        M = H(13, 0, -.03, .02); prop(cap, ST['w'], Matrix.Translation(M.translation + __import__('mathutils').Vector((0, -.03, 0))) @ Matrix.Diagonal((.35, .35, .9, 1))); me = bpy.data.meshes.new('f'); n = 8; V = []
        for q in range(n + 1): u = q / n; V += [(.02, .22 + 0 * u, 0)] * 0 + [(u * .3, -.05 + .02 * np.sin(u * 8), .42), (u * .3, -.05 + .02 * np.sin(u * 8 + .6), .42 - .2 * (1 - u * .75))]
        me.from_pydata(V, [], [(2 * q, 2 * q + 1, 2 * q + 3, 2 * q + 2) for q in range(n)]); me.materials.append(ST['r']); p = M.translation; obj(me, Matrix.Translation((p.x, p.y, p.z - .02)))
def poses(i, pr):
    r = lambda a: (rng.random() - .5) * 2 * a
    P0 = dict(b=(.04, r(.12), r(.04)), h=(r(.08), r(.35), r(.06)), aL=(-.95 + r(.15), .02), aR=(-.95 + r(.15), .02), eL=.95, eR=.95)
    P1 = dict(b=(-.04, r(.1), .05), h=(-.12, r(.2), .08), aL=(-2.75 + r(.15), .95), aR=(-2.45 + r(.15), 1.0), eL=.25, eR=.35, lL=(0, .12), lR=(0, .12))
    P2 = dict(b=(-.04, r(.1), -.05), h=(-.12, r(.2), -.08), aL=(-2.45 + r(.15), 1.0), aR=(-2.75 + r(.15), .95), eL=.35, eR=.25, lL=(0, .12), lR=(0, .12))
    if pr == 'towel': P0.update(aL=(-1.35, .25), aR=(-1.35, .25), eL=.2, eR=.2); P1.update(aL=(-2.8, .9), aR=(-2.8, .9), eL=.05, eR=.05); P2.update(aL=(-2.6, 1.0), aR=(-2.95, .8), eL=.05, eR=.05)
    return P0, P1, P2
for i, f in enumerate(F):
    for j, p in enumerate(poses(i, f[1])): place(i, f, p, i % 12 + (i // 12 * 3 + j) * COL)
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.62, .72, 1, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .55
for rot, e, c, an in (((.75, .35, .2), 2.6, (1, .95, .86), .2), ((.9, -.6, -.3), 1.1, (.85, .92, 1), .3), ((-1.9, .3, 0), 1.6, (.75, .88, 1), .2)): l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.color = c; l.angle = an; o = bpy.data.objects.new('l', l); o.rotation_euler = rot; S.collection.objects.link(o)
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = COL * CW; o = bpy.data.objects.new('c', c); o.location = (COL * CW / 2, -8, -ROW * CH / 2); o.rotation_euler = (np.pi / 2, 0, 0); S.collection.objects.link(o); S.camera = o; c.clip_end = 50
S.render.engine = 'CYCLES'; S.cycles.samples = int(sys.argv[1]) if len(sys.argv) > 1 else 48; S.cycles.use_denoising = True; S.render.film_transparent = True; S.render.resolution_x = 1920; S.render.resolution_y = 1200; S.view_settings.view_transform = 'Standard'; S.render.image_settings.color_mode = 'RGBA'; S.render.filepath = '/tmp/qa/fans.png'; bpy.ops.render.render(write_still=True)
