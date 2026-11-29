"""Rei da Castanha: objetos de cenário modelados no Blender (pontes, alavanca, tronco, jangada).

Uso:  blender -b -P tools/blender/props.py -- <pasta-de-saída>
Gera, para cada objeto, <nome>.png (cor) e <nome>_n.png (normal map no espaço da tela:
R = direita, G = para baixo, B = para quem olha), na resolução exata de pixel art do jogo
(1 texel = 2 px de mundo). Depois rode tools/blender/embutir_props.py para gerar js/sprites-props.js.
"""
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *  # noqa: F401,F403  cena, materiais, primitivas e render (fit_render enquadra sozinho)
import comum

comum.set_out(sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/props')
# cores em espaço linear (o Blender converte para sRGB): valores baixos = tons ricos, não lavados
# Direção de arte: nada de caixa dura. Madeira com quina arredondada, corda enrolada, musgo e folha,
# chapéu de cogumelo na alavanca (Mario) e silhuetas orgânicas (Silksong). Peças maiores, legíveis no jogo.
WOOD = (0.42, 0.2, 0.07); WOOD_D = (0.1, 0.045, 0.015)
ROPE = (0.62, 0.44, 0.18)
MOSS_D, MOSS_L = (0.03, 0.1, 0.02), (0.16, 0.36, 0.06)
CAP_RED = (0.62, 0.04, 0.03); CAP_GOLD = (0.9, 0.55, 0.05)


def rope_ring(x, y, z, r, rot=(0, 0, 0), mat=None, minor=0.055):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=minor, location=(x, y, z), rotation=rot, major_segments=24, minor_segments=8)
    t = bpy.context.active_object; bpy.ops.object.shade_smooth(); t.data.materials.append(mat or mat_flat('r', ROPE, 0.9)); return t


def lump(loc, r, mat, squash=0.8, seed=0, amt=0.25):
    """bolota orgânica (musgo, folha, pedra): icosfera com relevo de nuvem"""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=loc)
    o = bpy.context.active_object; o.scale = (1, 0.85, squash)
    tx = bpy.data.textures.new(f'n{seed}', 'CLOUDS'); tx.noise_scale = r * 0.6
    md = o.modifiers.new('d', 'DISPLACE'); md.texture = tx; md.strength = r * amt; md.mid_level = 0.5
    o.modifiers.new('s', 'SUBSURF').levels = 1
    bpy.ops.object.shade_smooth(); o.data.materials.append(mat); return o


def leaf_tuft(x, z, r, seed):
    m = mat_noise('folha', MOSS_D, MOSS_L, 10, 1.0)
    for k in range(4):
        a = k * 1.7 + seed
        lump((x + math.cos(a) * r * 0.5, -0.1, z + abs(math.sin(a)) * r * 0.35), r * (0.55 + 0.1 * (k % 2)), m, 0.75, seed * 10 + k)


def mushroom_cap(x, z, r, col):
    """chapéu de cogumelo com pintas brancas (a maçaneta da alavanca)"""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, 0, z), segments=24, ring_count=12)
    c = bpy.context.active_object; c.scale = (1, 1, 0.7); bpy.ops.object.shade_smooth()
    c.data.materials.append(mat_flat('cap', col, 0.3))
    white = mat_flat('pinta', (0.95, 0.92, 0.85), 0.4)
    for a, e in ((0.4, 0.5), (1.6, 0.55), (2.6, 0.45), (-0.6, 0.35)):
        px, pz = x + math.cos(a) * r * 0.62, z + r * 0.7 * e
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r * 0.2, location=(px, -r * 0.55, pz), segments=10, ring_count=6)
        d = bpy.context.active_object; d.scale = (1, 0.4, 1); bpy.ops.object.shade_smooth(); d.data.materials.append(white)


# ------------------------------------------------------------------ tábuas da ponte de corda (18x9): quina redonda, corda enrolada
for i, (b, d) in enumerate([(WOOD, WOOD_D), ((0.5, 0.26, 0.09), (0.12, 0.055, 0.02))]):
    reset()
    wood = mat_wood('w', b, d, scale=12 + i * 5)
    box('tabua', (1.6, 0.9, 0.42), (0, 0, 0), wood, 0.12)
    for x in (-0.6, 0.6): rope_ring(x, 0, 0, 0.3, (0, math.radians(90), 0), minor=0.07)
    render(f'prop_plank_{i + 1}', 18, 9)

# ------------------------------------------------------------------ poste de toco (14x32): casca, corda enrolada e tufo de folha no topo
reset()
bark = mat_wood('w', (0.32, 0.16, 0.06), (0.06, 0.03, 0.01), scale=8)
o = cyl('toco', 0.42, 2.4, (0, 0, -0.1), (0, 0, 0), bark, 16, 0.08)
o.modifiers.new('t', 'SIMPLE_DEFORM').deform_method = 'TAPER'; o.modifiers['t'].factor = -0.25
for z in (0.55, 0.7, 0.85): rope_ring(0, 0, z, 0.42, minor=0.065)
leaf_tuft(0, 1.25, 0.42, 1)
fit_render('prop_post', tilt=12, floor=False)

# ------------------------------------------------------------------ deck da ponte levadiça (18x9): tábuas amarradas com corda
reset()
wood = mat_wood('w', (0.4, 0.19, 0.07), (0.09, 0.04, 0.015), scale=14)
for k, x in enumerate((-0.55, 0.0, 0.55)):
    box('tabua', (0.52, 1.4, 0.5), (x, 0, 0.02 * (k % 2)), wood, 0.1)
rope_ring(0, -0.55, 0, 0.32, (math.radians(90), 0, 0), minor=0.07)
render('prop_deck', 18, 9)

# ------------------------------------------------------------------ torre da ponte levadiça (24x52): tronco grosso com raízes,
# roda de madeira com raios e um tufo de folhas no alto
reset()
bark = mat_wood('w', (0.3, 0.15, 0.06), (0.06, 0.03, 0.012), scale=6)
o = cyl('tronco', 0.62, 4.6, (0, 0, 0.1), (0, 0, 0), bark, 18, 0.1)
o.modifiers.new('t', 'SIMPLE_DEFORM').deform_method = 'TAPER'; o.modifiers['t'].factor = -0.35
for s_ in (-1, 1): lump((s_ * 0.62, 0.05, -2.0), 0.42, bark, 0.55, 30 + s_, 0.12)     # raízes
wheel = mat_wood('roda', (0.55, 0.3, 0.1), (0.14, 0.07, 0.02), scale=10)
rope_ring(0.1, -0.62, 1.3, 0.55, (math.radians(90), 0, 0), wheel, minor=0.1)
cyl('eixo', 0.14, 0.3, (0.1, -0.7, 1.3), (math.radians(90), 0, 0), mat_flat('b', (0.85, 0.55, 0.12), 0.35, 0.6), 12, 0)
leaf_tuft(0, 2.65, 0.75, 2)
fit_render('prop_tower', tilt=12, floor=False)

# ------------------------------------------------------------------ alavanca: pedra com musgo (20x12) e haste com chapéu de cogumelo (8x24)
reset()
stone = mat_noise('s', (0.1, 0.1, 0.12), (0.38, 0.36, 0.4), 18, 0.9)
lump((0, 0, 0), 0.85, stone, 0.6, 3, 0.18)
lump((0, -0.05, 0.38), 0.6, mat_noise('m', MOSS_D, MOSS_L, 12, 0.9), 0.35, 4, 0.3)
fit_render('prop_lever_base', tilt=12, floor=False)
for state, col in (('off', CAP_RED), ('on', CAP_GOLD)):
    reset()
    wood = mat_wood('w', WOOD, WOOD_D, scale=12)
    cyl('haste', 0.13, 1.6, (0, 0, -0.2), (0, 0, 0), wood, 12, 0.03)
    mushroom_cap(0, 0.72, 0.46, col)
    fit_render(f'prop_lever_{state}', tilt=12, pad=1, floor=False)

# ------------------------------------------------------------------ árvore que vira ponte: tronco (16x15, emenda) com musgo e copa na ponta (30x30)
reset()
bark = mat_wood('b', (0.3, 0.15, 0.055), (0.05, 0.022, 0.008), scale=6, along_x=True)
cyl('tronco', 0.66, 1.62, (0, 0, 0), (0, math.radians(90), 0), bark, 24, 0)
moss = mat_noise('m', MOSS_D, MOSS_L, 12, 0.9)
for k, x in enumerate((-0.45, 0.35)): lump((x, -0.2, 0.55), 0.32, moss, 0.4, 20 + k, 0.3)
lump((0.1, -0.62, -0.05), 0.16, bark, 0.8, 25, 0.1)                                     # nó na casca
render('prop_log_mid', 16, 15, 0, 0, tilt=6)
reset()
leaf = mat_noise('copa', MOSS_D, (0.2, 0.42, 0.08), 9, 1.0)
for k, (x, z, r) in enumerate(((0.3, 0.0, 1.5), (1.3, 0.8, 1.05), (1.35, -0.75, 1.0), (0.1, 1.25, 0.95), (0.0, -1.2, 0.9), (2.0, 0.0, 0.9), (0.9, 1.6, 0.7))):
    lump((x, 0.1 * (k % 2), z), r, leaf, 0.85, 40 + k, 0.3)                              # copa grande: a árvore lê como árvore
bark = mat_wood('b', (0.3, 0.15, 0.055), (0.05, 0.022, 0.008), scale=6, along_x=True)
cyl('ponta', 0.55, 1.2, (-1.1, 0, 0), (0, math.radians(90), 0), bark, 20, 0)
fit_render('prop_log_end', tilt=6, floor=False)

# ------------------------------------------------------------------ jangada (48x14): toras com a ponta (anéis) para a câmera, cinta de corda
reset()
bark = mat_wood('b', (0.36, 0.17, 0.06), (0.07, 0.03, 0.01), scale=8)
rings = mat_rings('aneis')
for k in range(6):
    x = -2.0 + k * 0.8
    o = cyl('tora', 0.4 + 0.03 * (k % 2), 1.2, (x, 0.2, 0.03 * ((k * 7) % 3)), (math.radians(90), 0, 0), bark, 18, 0.03)
    o.data.materials.append(rings)
    for p in o.data.polygons:
        if p.normal.z < -0.9 or p.normal.y < -0.9: p.material_index = 1      # face voltada para a câmera = anéis
box('cinta', (4.6, 0.12, 0.16), (0, -0.44, 0.0), mat_flat('r', ROPE, 0.9), 0.04)
render('prop_raft', 48, 14)

print('OK props ->', comum.OUT)
