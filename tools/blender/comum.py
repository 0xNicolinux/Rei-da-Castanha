"""Rei da Castanha: base comum dos scripts de Blender (cena, materiais, primitivas e render em pixel art).

Importe com  sys.path.insert(0, os.path.dirname(__file__)); from comum import *
render() grava <nome>.png (cor) e <nome>_n.png (normal map no espaço da tela: R = direita,
G = para baixo, B = para quem olha), na resolução exata de pixel art do jogo (1 texel = 2 px de mundo).
"""
import bpy, math, os
from mathutils import Vector

OUT = '/tmp/props'
U = 0.1          # 1 texel = 0.1 unidade do Blender


def set_out(path):
    """pasta padrão dos renders"""
    global OUT
    OUT = path; os.makedirs(OUT, exist_ok=True)


# ------------------------------------------------------------------ cena base
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 48
    sc.cycles.use_denoising = False
    sc.cycles.pixel_filter_type = 'BOX'
    sc.cycles.filter_width = 0.01          # sem antisserrilhado: pixels nítidos
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.dither_intensity = 0
    w = bpy.data.worlds.new('w'); sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.5, 0.48, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.22
    # sol vindo do alto à esquerda, como a luz principal das fases
    sun = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sun.data.energy = 5.0; sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), math.radians(-35), math.radians(-20))
    sc.collection.objects.link(sun)
    return sc


def mat_wood(name, base, dark, scale=18.0, rough=0.75, along_x=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']; bsdf.inputs['Roughness'].default_value = rough
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale * 0.25, scale, scale)
    wave = N.new('ShaderNodeTexWave'); wave.inputs['Scale'].default_value = 2.2; wave.inputs['Distortion'].default_value = 6.0; wave.inputs['Detail'].default_value = 3
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*dark, 1); ramp.color_ramp.elements[1].color = (*base, 1)
    ramp.color_ramp.elements[0].position = 0.25; ramp.color_ramp.elements[1].position = 0.7
    if along_x: mp.inputs['Scale'].default_value = (scale * 0.08, scale, scale)
    L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], wave.inputs['Vector'])
    L.new(wave.outputs['Fac'], ramp.inputs['Fac']); L.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.6
    L.new(wave.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def mat_flat(name, col, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m


def mat_noise(name, a, b, scale=30.0, bump=0.6, rough=0.85):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']; bsdf.inputs['Roughness'].default_value = rough
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 6
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (*a, 1); ramp.color_ramp.elements[1].color = (*b, 1)
    L.new(nz.outputs['Fac'], ramp.inputs['Fac']); L.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
    L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def mat_rings(name):
    """face cortada do tronco: anéis claros e escuros"""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.8
    tc = N.new('ShaderNodeTexCoord'); wave = N.new('ShaderNodeTexWave')
    wave.wave_type = 'RINGS'; wave.inputs['Scale'].default_value = 3.0; wave.inputs['Distortion'].default_value = 1.5
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (0.22, 0.1, 0.035, 1); ramp.color_ramp.elements[1].color = (0.62, 0.38, 0.14, 1)
    L.new(tc.outputs['Object'], wave.inputs['Vector']); L.new(wave.outputs['Fac'], ramp.inputs['Fac']); L.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def box(name, size, loc, mat, bevel=0.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 2
    o.data.materials.append(mat); return o


def cyl(name, r, depth, loc, rot, mat, verts=20, bevel=0.01):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=verts)
    o = bpy.context.active_object; o.name = name
    if bevel:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 2
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat); return o


def render(name, w, h, cx=0.0, cz=0.0, tilt=12.0, out=None):
    """câmera ortográfica de frente (olhando +Y), levemente de cima; w×h texels centrados em (cx, cz)"""
    sc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(w, h) * U
    t = math.radians(tilt)
    cam.location = (cx, -10 * math.cos(t), cz + 10 * math.sin(t))
    cam.rotation_euler = (math.radians(90) - t, 0, 0)
    sc.camera = cam
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    if w >= h: cam.data.sensor_fit = 'HORIZONTAL'
    else: cam.data.sensor_fit = 'VERTICAL'
    sc.view_layers[0].material_override = None
    sc.render.filepath = os.path.join(out or OUT, name + '.png'); bpy.ops.render.render(write_still=True)
    # passe de normais: emissão com a normal em espaço de câmera (R direita, G para baixo, B para a câmera)
    nm = bpy.data.materials.get('__normal') or make_normal_mat()
    sc.view_layers[0].material_override = nm
    keep = sc.cycles.samples; sc.cycles.samples = 8
    # 'Raw': grava a normal como dado, sem a curva sRGB. Com 'Standard' 0,5 virava 188 e todo normal map
    # saía inclinado para a direita/baixo e com o azul baixo (o caminhão lavado vinha daí).
    view = sc.view_settings.view_transform; sc.view_settings.view_transform = 'Raw'
    sc.render.filepath = os.path.join(out or OUT, name + '_n.png'); bpy.ops.render.render(write_still=True)
    sc.view_settings.view_transform = view
    sc.cycles.samples = keep; sc.view_layers[0].material_override = None
    bpy.data.objects.remove(cam)


def make_normal_mat():
    m = bpy.data.materials.new('__normal'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N): N.remove(n)
    geo = N.new('ShaderNodeNewGeometry'); vt = N.new('ShaderNodeVectorTransform')
    vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], vt.inputs['Vector']); L.new(vt.outputs['Vector'], sep.inputs['Vector'])
    def remap(sock, sign):
        mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY_ADD'; mul.inputs[1].default_value = 0.5 * sign; mul.inputs[2].default_value = 0.5
        L.new(sock, mul.inputs[0]); return mul.outputs[0]
    comb = N.new('ShaderNodeCombineXYZ')
    # espaço de câmera do Blender: X direita, Y cima; a face voltada para a câmera tem Z negativo aqui, por isso -1
    L.new(remap(sep.outputs['X'], 1), comb.inputs['X']); L.new(remap(sep.outputs['Y'], -1), comb.inputs['Y']); L.new(remap(sep.outputs['Z'], -1), comb.inputs['Z'])
    em = N.new('ShaderNodeEmission'); out = N.new('ShaderNodeOutputMaterial')
    L.new(comb.outputs['Vector'], em.inputs['Color']); L.new(em.outputs['Emission'], out.inputs['Surface'])
    return m


def fit_render(name, tilt=10, pad=2, floor=True):
    """enquadra a câmera no tamanho do modelo (bbox X×Z, com folga) e renderiza; devolve (w, h) em texels"""
    xs, zs = [], []
    dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        ev = o.evaluated_get(dg)
        for c in ev.bound_box:
            w = ev.matrix_world @ Vector(c); xs.append(w.x); zs.append(w.z)
    x0, x1, z1 = min(xs), max(xs), max(zs)
    z0 = max(0.0, min(zs)) if floor else min(zs)          # floor: o modelo nasce no chão (z = 0) e nada abaixo dele aparece
    z1 += (z1 - z0) * math.sin(math.radians(tilt)) * 0.25         # a câmera levemente de cima vê um pouco do topo
    w = int(math.ceil((x1 - x0) / U)) + pad * 2; h = int(math.ceil((z1 - z0) / U)) + pad
    render(name, w, h, (x0 + x1) / 2, z0 + h * U / 2 - pad * U * 0.5, tilt=tilt)
    return w, h


