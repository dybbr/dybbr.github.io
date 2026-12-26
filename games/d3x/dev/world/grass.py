# 잔디 결: 풀잎 수만 가닥을 진짜로 심고 위에서 광선 추적(Cycles)으로 찍어, 이어 붙는 그림(색 · 법선)으로 만든다
import bpy, numpy as np, sys
rng = np.random.default_rng(7); N = int(sys.argv[1]) if len(sys.argv) > 1 else 30000; RES = 1024
def blades(n):
    c = rng.random((n, 2)); ln = .045 + .035 * rng.random(n); w = .0024 + .0018 * rng.random(n); yaw = rng.random(n) * 6.283; lean = .35 + .75 * rng.random(n) ** 1.2; hue = rng.random(n); V = []; C = []
    d = np.stack([np.cos(yaw), np.sin(yaw)], 1) * lean[:, None] + np.array([0, .18]); s = np.stack([-np.sin(yaw), np.cos(yaw)], 1)
    for t, k in ((0, 1.), (.38, .95), (.72, .62), (1., .02)):
        h = ln * (t - .28 * t * t * lean); p = c + d * (ln * t * t)[:, None]
        for q in (-1, 1): V.append(np.c_[p + s * (w * k * q)[:, None], h])
        C.append(t)
    V = np.stack(V, 1); a = np.array([.028, .115, .014]); b = np.array([.115, .30, .035]); y = np.array([.26, .33, .06]); tip = (a[None] * (1 - hue[:, None]) + b[None] * hue[:, None]); dry = rng.random(n) < .07; tip[dry] = y * (.6 + .5 * rng.random((dry.sum(), 1)))
    col = np.stack([tip * f for f in (.35, .35, .72, .72, 1, 1, 1.18, 1.18)], 1); return c, V, col
c, V, col = blades(N); Vs = [V]; Cs = [col]
for dx in (-1, 0, 1):
    for dy in (-1, 0, 1):
        if dx or dy: m = ((c[:, 0] + dx > -.1) & (c[:, 0] + dx < 1.1) & (c[:, 1] + dy > -.1) & (c[:, 1] + dy < 1.1)); Vs.append(V[m] + np.array([dx, dy, 0])); Cs.append(col[m])
V = np.concatenate(Vs); col = np.concatenate(Cs); n = len(V); F = np.concatenate([[[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6]]] * 1); I = (np.arange(n)[:, None, None] * 8 + F[None]).reshape(-1, 4)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; me = bpy.data.meshes.new('g'); me.from_pydata(V.reshape(-1, 3).tolist(), [], I.tolist()); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[col.reshape(-1, 3), np.ones(n * 8)].astype('f').ravel()); o = bpy.data.objects.new('g', me); S.collection.objects.link(o)
def mat(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'c'
    if kind == 'col': d = nt.nodes.new('ShaderNodeBsdfDiffuse'); t = nt.nodes.new('ShaderNodeBsdfTranslucent'); x = nt.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = .35; nt.links.new(vc.outputs[0], d.inputs[0]); nt.links.new(vc.outputs[0], t.inputs[0]); nt.links.new(d.outputs[0], x.inputs[1]); nt.links.new(t.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], out.inputs[0])
    else:
        g = nt.nodes.new('ShaderNodeNewGeometry'); mm = nt.nodes.new('ShaderNodeVectorMath'); mm.operation = 'MULTIPLY_ADD'; mm.inputs[1].default_value = (.5, .5, .5); mm.inputs[2].default_value = (.5, .5, .5); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(g.outputs['Normal'], mm.inputs[0]); nt.links.new(mm.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], out.inputs[0])
    return m
bpy.ops.mesh.primitive_plane_add(size=4, location=(.5, .5, -.001)); soil = bpy.context.object; ms = bpy.data.materials.new('s'); ms.use_nodes = True; ms.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.022, .03, .008, 1); soil.data.materials.append(ms)
c_ = bpy.data.cameras.new('c'); c_.type = 'ORTHO'; c_.ortho_scale = 1; co = bpy.data.objects.new('c', c_); co.location = (.5, .5, 2); S.collection.objects.link(co); S.camera = co
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[1].default_value = 1.9
l = bpy.data.lights.new('l', 'SUN'); l.energy = 2.2; l.angle = .5; lo = bpy.data.objects.new('l', l); lo.rotation_euler = (.5, .25, 0); S.collection.objects.link(lo)
S.render.engine = 'CYCLES'; S.cycles.samples = 40; S.cycles.use_denoising = False; S.render.resolution_x = S.render.resolution_y = RES; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'
me.materials.append(mat('col')); S.render.filepath = '/tmp/qa/grass_c.png'; bpy.ops.render.render(write_still=True)
me.materials[0] = mat('nrm'); W.node_tree.nodes['Background'].inputs[1].default_value = 0; S.view_settings.view_transform = 'Raw'; S.cycles.samples = 12; S.render.filepath = '/tmp/qa/grass_n.png'; bpy.ops.render.render(write_still=True)
