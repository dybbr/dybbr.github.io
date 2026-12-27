# 게임용 캐릭터 파일(assets/char/*.bin.gz)을 Blender 로 읽어 자세를 잡고 색을 입힘 → 관중 · 배경 그림을 광선 추적으로 찍을 때 씀
import gzip, json, struct, re, numpy as np, bpy, os
HERE = os.path.dirname(os.path.abspath(__file__)); D = HERE + '/../../assets/char/'
def pack(n):
    b = gzip.open(D + n + '.bin.gz').read(); k = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4 + k]); o0 = 4 + k; R = {}
    for p in H['parts']:
        o = o0 + p['o']; v = p['v']; q = lambda t, c, w: np.frombuffer(b, t, v * c, w).reshape(v, c); e = dict(P=q('<i2', 4, o)[:, :3] / 16384, N=q('i1', 4, o + v * 8) / 127, si=q('u1', 4, o + v * 12), sw=q('u1', 4, o + v * 16) / 255)
        if p.get('uv'): e['uv'] = q('<u2', 2, o + v * 20) / 65535
        else: e['pt'] = q('i1', 4, o + v * 20) / 127
        e['I'] = np.frombuffer(b, '<u2', p['i'], o + v * 24).reshape(-1, 3); R[p['n']] = e
    return R
PK = {}
def pk(n): 
    if n not in PK: PK[n] = pack(n)
    return PK[n]
lin = lambda h: np.array([((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (1, 3, 5)])
_src = open(HERE + '/../../chars.js').read(); KIND = {}
for m in re.finditer(r"^    (\w+): (\{ kind: .*?\}),?$", _src, re.M):
    KIND[m[1]] = json.loads(re.sub(r"(\w+):", r'"\1":', m[2]).replace("'", '"').replace('.92', '0.92'))
def R(ax, a): c, s = np.cos(a), np.sin(a); M = np.eye(4); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]; M[i, i] = c; M[j, j] = c; M[i, j] = -s; M[j, i] = s; return M
def Tm(*t): M = np.eye(4); M[:3, 3] = t; return M
def E(x, y, z): return R('x', x) @ R('y', y) @ R('z', z)
SH = (.182, .418, -.005); AA = np.radians(50)
def bones(p, bind=False):
    q = lambda k, d=(0, 0, 0): p.get(k, d); B = {}; B[0] = E(*q('b')); B[1] = B[0] @ Tm(0, .47, 0) @ E(*q('h'))
    for s, a, f, h, l, sh, c in ((1, 2, 4, 12, 6, 8, 'L'), (-1, 3, 5, 13, 7, 9, 'R')):
        r = q('a' + c, (0, .5)); e = q('e' + c, .35); B[a] = B[0] @ Tm(s * SH[0], SH[1], SH[2]) @ E(r[0], 0, s * r[1]); B[f] = B[a] @ Tm(0, -.11, 0) @ R('x', -e); B[h] = B[f] @ Tm(0, -.075, 0); g = q('l' + c, (0, 0)); B[l] = Tm(s * .1, .165, 0) @ E(g[0], 0, s * g[1]); B[sh] = B[l] @ Tm(0, -.085, 0) @ R('x', q('k' + c, 0))
    t = q('tl', 0); B[10] = B[0] @ Tm(0, .2, -.13) @ R('y', t - (0 if bind else .75)); B[11] = B[10] @ Tm(0, 0, -.17); return np.stack([B[i] for i in range(14)])
INV = np.linalg.inv(bones(dict(aL=(0, AA), aR=(0, AA), eL=0, eR=0), True))
PAR = dict(skin=(.46, .42), fur=(.62, .1), face=(.52, .16), cloth=(.84, 0), cap=(.8, 0), gloss=(.2, 1), shoe=(.38, .5), hair=(.5, .24), tooth=(.18, 1), wet=(.3, .7))
def recipe(K):
    k = K['kind']; sk = {'bukang': 'skin', 'kid': 'face'}.get(k, 'fur'); g = lambda *a: next((K[x] for x in a if K.get(x)), '#ffffff'); L = [(k, 'skin', [K['skin'], g('muzzle', 'skin'), K.get('mask') if k == 'raccoon' else K['tailC'][1] if k == 'cat' else K.get('earIn') or K['skin'], '#7a1024'], sk), (k, 'tongue', ['#f2728c'], 'wet'), (k, 'teeth', ['#ffffff'], 'tooth')]
    if K.get('earIn'): L.append((k, 'earin', [K['earIn']], 'fur'))
    if K.get('nose'): L.append((k, 'nose', [K['nose']], 'wet'))
    if K.get('tailC'): L.append((k, 'tail', [K['tailC'][0], K['tailC'][-1]], 'fur'))
    stub = K.get('legs') == 'stub'; L.append(('common', 'jersey' if stub else 'jerseyT', [K['jersey'], K['sleeve'], g('trim', 'jersey')], 'cloth'))
    if K.get('hat') == 'helmet': L.append(('common', 'helmet', [K['hatC'], g('stripe', 'hatC')], 'gloss'))
    if K.get('hat') == 'cap': L.append(('common', 'cap', [K['hatC'], K['hatC'], g('brimC', 'hatC')], 'cap'))
    if K.get('hair'): L.append(('common', 'hair%d' % K.get('hairS', 0), [K['hair']], 'hair'))
    if not stub: L += [('common', 'pants', [K['pants'], K['jersey']], 'cloth'), ('common', 'belt', ['#1b1d24'], 'shoe'), ('common', 'shoe', [K['shoe'], K['sole'], '#ffffff'], 'shoe')]
    return L
def make(K, pose, lo=False, name='c'):               # → Blender 물체 (부품을 재질별로 한 그물에)
    S = bones(pose) @ INV; Vs, Ns, Is, Cs, Ms = [], [], [], [], []; n = 0; mats = []; me = bpy.data.meshes.new(name)
    for src, part, col, par in recipe(K):
        e = pk(src + ('_lo' if lo else '')).get(part)
        if e is None: continue
        M = (S[e['si']] * e['sw'][..., None, None]).sum(1); V = (M[:, :3, :3] @ e['P'][..., None])[..., 0] + M[:, :3, 3]; N = (M[:, :3, :3] @ e['N'][:, :3, None])[..., 0]; c = np.stack([lin(x) for x in (col + [col[0]] * 4)[:4]]); st = lambda d: np.clip(.5 - d * 2.2, 0, 1)[:, None]; t = e['pt']
        arm = np.isin(e['si'][:, 0], [2, 3, 4, 5, 12, 13])[:, None] & (part == 'skin'); C = np.where(arm, lin(K.get('limb', K['skin']))[None], c[0][None]); C = C + (c[1] - C) * st(t[:, 0]); 
        if part == 'skin': C = C + (np.array([1, .3, .4]) - C) * (np.clip(t[:, 3:4] * .5 + .5, 0, 1) * .55)
        C = C + (c[2] - C) * st(t[:, 1]); C = C + (c[3] - C) * st(t[:, 2]); Vs.append(V); Ns.append(N); Is.append(e['I'] + n); Cs.append(C); n += len(V)
        if par not in mats: mats.append(par)
        Ms.append(np.full(len(e['I']), mats.index(par)))
    V = np.concatenate(Vs); N = np.concatenate(Ns); I = np.concatenate(Is); to = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1); me.from_pydata(to(V).tolist(), [], I.tolist()); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.concatenate(Cs), np.ones(n)].astype('f').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(I)); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    for p in mats: me.materials.append(bmat(p))
    me.polygons.foreach_set('material_index', np.concatenate(Ms)); me.normals_split_custom_set_from_vertices(to(N).tolist()); return me, S
def bmat(p):
    if 'B_' + p in bpy.data.materials: return bpy.data.materials['B_' + p]
    m = bpy.data.materials.new('B_' + p); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; m.node_tree.links.new(a.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = PAR[p][0]; b.inputs['Coat Weight'].default_value = PAR[p][1]; b.inputs['Coat Roughness'].default_value = .08
    if p in ('fur', 'face', 'skin'): b.inputs['Subsurface Weight'].default_value = .25; b.inputs['Subsurface Radius'].default_value = (.05, .02, .012); b.inputs['Subsurface Scale'].default_value = .5
    return m
def eyes(K, S, tex, lo=False, part='eyes'):          # 눈 그림판 (게임에서 뽑은 그림)
    e = pk(K['kind'] + ('_lo' if lo else ''))[part]; M = (S[e['si']] * e['sw'][..., None, None]).sum(1); V = (M[:, :3, :3] @ e['P'][..., None])[..., 0] + M[:, :3, 3]; N = (M[:, :3, :3] @ e['N'][:, :3, None])[..., 0]; V = V + N * .0015; me = bpy.data.meshes.new('eye'); me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], e['I'].tolist()); uv = me.uv_layers.new(); uv.data.foreach_set('uv', e['uv'][e['I'].ravel()].astype('f').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(e['I']))
    k = 'E_' + os.path.basename(tex)
    if k not in bpy.data.materials:
        m = bpy.data.materials.new(k); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex); m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); m.node_tree.links.new(t.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .3; b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .04
    me.materials.append(bpy.data.materials[k]); return me
