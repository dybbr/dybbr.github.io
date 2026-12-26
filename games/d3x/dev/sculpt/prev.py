# 빚은 모양 미리 보기 (Cycles)
import sys, numpy as np, bpy, math
def scene(objs, out, cam=((0, .95, 3.2), (0, .55, 0)), res=(700, 800), lens=70, samples=48, extra=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = samples; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = res; S.render.film_transparent = False
    W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .8, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .7
    to = lambda p: (p[0], -p[2], p[1])
    for V, I, N, cols, rough, coat in objs:
        me = bpy.data.meshes.new('m'); me.from_pydata([to(p) for p in V.tolist()], [], I.tolist()); 
        ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[cols, np.ones(len(V))].astype('f').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(I))
        if N is not None: me.normals_split_custom_set_from_vertices([to(p) for p in N.tolist()])
        o = bpy.data.objects.new('o', me); S.collection.objects.link(o); m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; m.node_tree.links.new(a.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08; me.materials.append(m)
    def area(p, t, size, e, c=(1, 1, 1)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = c; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = to(p); look(o, t)
    from mathutils import Vector
    def look(o, t): d = Vector(to(t)) - Vector(o.location); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    area((-1.8, 2.6, 2.4), (0, .5, 0), 1.4, 90); area((2.4, 1.4, 1.2), (0, .5, 0), 1.2, 26, (.75, .85, 1)); area((1, 2.2, -2.4), (0, .6, 0), 1.2, 70, (.8, .9, 1))
    bpy.ops.mesh.primitive_plane_add(size=20); c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); o.location = to(cam[0]); look(o, cam[1]); S.camera = o
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.render.filepath = out; bpy.ops.render.render(write_still=True)
