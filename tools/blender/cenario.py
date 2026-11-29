"""Rei da Castanha: cenário modelado no Blender (arbustos e árvores de fundo).

Uso:  python3 tools/blender/cenario.py -- <pasta-de-saída>      (ou  blender -b -P tools/blender/cenario.py -- <pasta>)
Depois:  python3 tools/blender/embutir_props.py -- <pasta> jogo/js/sprites-cenario.js

Direção de arte (mistura do jogo): silhueta legível e massas grandes como em Silksong, contorno escuro e
volume de pixel art como em Metal Slug, formas redondas e amigáveis como em Mario. Por isso: copas em
lóbulos redondos com miolo escuro, poucos tons por material (o embutir reduz a paleta) e luz do alto à
esquerda, a mesma das fases. A cor é neutra/clara: o jogo tinge com a luz de cada hora do dia.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import reset, mat_noise, mat_wood, render, U  # noqa: E402
import comum  # noqa: E402

comum.set_out(sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/cenario')

LEAF_D, LEAF_L = (0.035, 0.11, 0.025), (0.2, 0.42, 0.07)          # verde (linear): sombra e luz
BARK_D, BARK_L = (0.06, 0.03, 0.015), (0.24, 0.13, 0.06)
BERRY = (0.55, 0.04, 0.03)


def clear_meshes():
    for o in list(bpy.data.objects):
        if o.type == 'MESH': bpy.data.objects.remove(o)


def leaf_mat(name, dark=LEAF_D, light=LEAF_L):
    """folhagem: ruído em dois tons e relevo forte, lê como tufos de folha na resolução de pixel"""
    return mat_noise(name, dark, light, scale=9.0, bump=1.0, rough=0.9)


def blob(loc, r, mat, squash=0.85, seed=0, lump=0.28):
    """lóbulo de folhagem: icosfera deformada por nuvens (o contorno fica irregular, como folhas)"""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=loc)
    o = bpy.context.active_object; o.scale = (1, 0.8, squash)
    tex = bpy.data.textures.new(f'nuvem{seed}', 'CLOUDS'); tex.noise_scale = r * 0.55; tex.noise_depth = 2
    md = o.modifiers.new('lump', 'DISPLACE'); md.texture = tex; md.strength = r * lump; md.mid_level = 0.5
    tex.intensity = 1.0
    o.modifiers.new('sub', 'SUBSURF').levels = 1
    bpy.ops.object.shade_smooth(); o.data.materials.append(mat)
    return o


def trunk(base, top, r0, r1, mat, verts=14):
    """tronco/galho afunilado de base→top (pontos 3D), com raízes abertas embaixo"""
    bx, by, bz = base; tx, ty, tz = top
    L = math.dist(base, top)
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r0, radius2=r1, depth=L,
                                    location=((bx + tx) / 2, (by + ty) / 2, (bz + tz) / 2))
    o = bpy.context.active_object
    dx, dz = tx - bx, tz - bz
    o.rotation_euler = (0, math.atan2(dx, dz), 0)
    o.modifiers.new('bv', 'BEVEL').width = r1 * 0.3
    bpy.ops.object.shade_smooth(); o.data.materials.append(mat)
    return o


def fit_render(name, tilt=10, pad=2):
    """enquadra a câmera no tamanho do modelo (bbox X×Z) e renderiza com a base no chão"""
    xs, zs = [], []
    dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        ev = o.evaluated_get(dg)
        for c in ev.bound_box:
            w = ev.matrix_world @ Vector(c); xs.append(w.x); zs.append(w.z)
    x0, x1, z0, z1 = min(xs), max(xs), max(0.0, min(zs)), max(zs)
    z1 += (z1 - z0) * math.sin(math.radians(tilt)) * 0.25         # a câmera levemente de cima vê um pouco do topo
    w = int(math.ceil((x1 - x0) / U)) + pad * 2; h = int(math.ceil((z1 - z0) / U)) + pad
    render(name, w, h, (x0 + x1) / 2, z0 + h * U / 2 - pad * U * 0.5, tilt=tilt)
    return w, h


def cluster(cx, cz, R, mat, n, seed, squash=0.85, small=(0.3, 0.45), y=0.0):
    """massa de folhagem estilo couve-flor: um lóbulo grande + n lóbulos menores na borda de cima e dos lados"""
    rnd = random.Random(seed)
    blob((cx, y, cz), R, mat, squash=squash, seed=seed, lump=0.18)
    for k in range(n):
        a = math.pi * (0.05 + 0.9 * k / max(1, n - 1)) + rnd.uniform(-0.15, 0.15)   # arco de cima (0..180°)
        r = R * rnd.uniform(*small)
        blob((cx + math.cos(a) * R * 0.88, y - 0.25 - rnd.uniform(0, 0.3), cz + math.sin(a) * R * squash * 0.86), r, mat,
             squash=0.9, seed=seed * 31 + k, lump=0.15)


# ------------------------------------------------------------------ arbustos (3 variações)
def bush(i):
    reset(); clear_meshes(); random.seed(10 + i)
    leaf = leaf_mat(f'folha{i}')
    spans = [(-1.3, 1.0), (0.0, 1.25), (1.35, 0.95)] if i != 1 else [(-1.6, 0.9), (-0.4, 1.15), (0.8, 1.1), (1.9, 0.8)]
    for k, (x, R) in enumerate(spans):
        cluster(x, R * 0.62, R, leaf, 6, seed=i * 100 + k, squash=0.8)
    if i == 2:                                                 # frutinhas vermelhas no 3º (toque de Mario)
        berry = mat_noise('fruta', (0.25, 0.01, 0.01), BERRY, scale=40, bump=0.1, rough=0.35)
        for k in range(9):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(random.uniform(-1.8, 1.8), -1.2, random.uniform(0.35, 1.3)))
            o = bpy.context.active_object; bpy.ops.object.shade_smooth(); o.data.materials.append(berry)
    fit_render(f'bush_{i + 1}', tilt=10)


# ------------------------------------------------------------------ árvores de fundo (2 silhuetas bem diferentes)
def tree_round():
    """árvore copada (oiti/mangueira): tronco grosso com raízes, copa larga em massas redondas"""
    reset(); clear_meshes(); random.seed(41)
    bark = mat_wood('casca1', BARK_L, BARK_D, scale=6.0, rough=0.85)
    leaf = leaf_mat('copa1', (0.025, 0.08, 0.03), (0.16, 0.36, 0.08))
    trunk((0, 0, -0.2), (-0.2, 0, 6.2), 0.95, 0.45, bark)
    for s, d in ((-1, 1.6), (1, 1.4), (0.3, 0.8)):
        trunk((s * 0.2, 0.15, 0.7), (s * d, 0.25, -0.25), 0.4, 0.14, bark, verts=10)
    trunk((-0.1, 0, 4.6), (-2.6, 0, 6.6), 0.32, 0.12, bark, verts=8)
    trunk((-0.15, 0, 5.0), (2.5, 0, 6.9), 0.3, 0.1, bark, verts=8)
    for k, (x, z, R) in enumerate([(-2.6, 7.0, 1.7), (2.5, 7.3, 1.7), (-0.1, 7.9, 2.2), (-1.3, 9.4, 1.6), (1.3, 9.5, 1.5), (0.0, 10.4, 1.2)]):
        cluster(x, z, R, leaf, 7, seed=500 + k, squash=0.8, y=0.2 * (k % 2))
    fit_render('tree_1', tilt=8)


def tree_tall():
    """árvore alta em andares (ipê/guapuruvu): tronco fino e longo, copas achatadas em camadas"""
    reset(); clear_meshes(); random.seed(42)
    bark = mat_wood('casca2', (0.3, 0.2, 0.12), (0.07, 0.04, 0.02), scale=5.0, rough=0.85)
    leaf = leaf_mat('copa2', (0.03, 0.07, 0.035), (0.2, 0.33, 0.1))
    trunk((0, 0, -0.2), (0.5, 0, 12.5), 0.6, 0.22, bark)
    for s in (-1, 1): trunk((s * 0.1, 0.1, 0.5), (s * 1.1, 0.2, -0.25), 0.28, 0.1, bark, verts=10)
    tiers = [(7.0, 2.9, -1), (9.6, 2.3, 1), (12.2, 1.7, -1)]
    for k, (z, half, side) in enumerate(tiers):
        x = 0.5 * z / 12.5
        trunk((x, 0, z - 1.4), (x + side * half * 0.8, 0, z - 0.3), 0.18, 0.07, bark, verts=8)
        for j in range(5):                                         # andar achatado: lóbulos lado a lado
            u = (j / 4) * 2 - 1
            cluster(x + u * half + side * 0.4, z - abs(u) * 0.35, 0.95 - abs(u) * 0.25, leaf, 4, seed=700 + k * 10 + j, squash=0.55, small=(0.3, 0.42))
    fit_render('tree_2', tilt=8)


for i in range(3): bush(i)
tree_round(); tree_tall()
print('OK cenário ->', comum.OUT)
