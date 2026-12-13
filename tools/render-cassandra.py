# Рендер Кассандры из модели человека (CATblenton.blend + две пиксельные текстуры) в три четверти. Сейчас не используется: в игре спрайтшит Skav (13.12, 22:20).
# pip install bpy; положить cat.blend, CatHead-PixelArt.png, CatBody-PixelArt.png в /tmp/cat;
# python3 -I tools/render-cassandra.py -- yaw=35 mode=bust cy=10.3 os=10.4 out=src/assets/mascot/cassandra.png w=600 h=800
# Голова/тело разделены по высоте грани (t=1.3, шея): в файле Blender 2.71 текстуры висели на гранях, новые версии это не читают.
import bpy, math, sys
args = dict(a.split('=') for a in sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else {}
YAW = float(args.get('yaw', 35)); T = float(args.get('t', 1.3)); OUT = args.get('out', '/tmp/cat/r.png')
W = int(args.get('w', 480)); H = int(args.get('h', 640)); MODE = args.get('mode', 'bust')
bpy.ops.wm.open_mainfile(filepath='/tmp/cat/cat.blend')
sc = bpy.context.scene
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
o = bpy.data.objects['Cube']; me = o.data
def mat(name, img):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(img); tex.interpolation = 'Closest'
    em = nt.nodes.new('ShaderNodeEmission'); outn = nt.nodes.new('ShaderNodeOutputMaterial')
    # мягкий объём: смесь плоского цвета и диффуза
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse'); mix = nt.nodes.new('ShaderNodeMixShader'); mix.inputs[0].default_value = float(args.get('flat', 0.55))
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mix2 = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(tex.outputs['Color'], em.inputs['Color']); nt.links.new(tex.outputs['Color'], dif.inputs['Color'])
    nt.links.new(dif.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(tex.outputs['Alpha'], mix2.inputs[0]); nt.links.new(tr.outputs[0], mix2.inputs[1]); nt.links.new(mix.outputs[0], mix2.inputs[2])
    nt.links.new(mix2.outputs[0], outn.inputs['Surface'])
    return m
me.materials.append(mat('body', '/tmp/cat/CatBody-PixelArt.png'))
me.materials.append(mat('head', '/tmp/cat/CatHead-PixelArt.png'))
for p in me.polygons: p.material_index = 1 if p.center.z > T else 0
o.rotation_euler = (0, 0, math.radians(YAW))
# камера: ортографическая, бюст или во весь рост
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'
co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
if MODE == 'bust': cy, scale = float(args.get('cy', 4.0)), float(args.get('os', 10.5))
else: cy, scale = 7.8, 16.5
cam.ortho_scale = scale
co.location = (0, -40, cy); co.rotation_euler = (math.radians(90), 0, 0)
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.5; so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
so.rotation_euler = (math.radians(50), math.radians(-25), math.radians(-30))
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']; bg.inputs[1].default_value = 0.6
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 64
sc.render.film_transparent = True
sc.render.resolution_percentage = 100; sc.render.resolution_x = W; sc.render.resolution_y = H; sc.render.filepath = OUT
sc.view_settings.view_transform = 'Standard'
bpy.ops.render.render(write_still=True)
