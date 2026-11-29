"""Rei da Castanha: objetos de cenário modelados no Blender (pontes, alavanca, tronco, jangada).

Uso:  blender -b -P tools/blender/props.py -- <pasta-de-saída>
Gera, para cada objeto, <nome>.png (cor) e <nome>_n.png (normal map no espaço da tela:
R = direita, G = para baixo, B = para quem olha), na resolução exata de pixel art do jogo
(1 texel = 2 px de mundo). Depois rode tools/blender/embutir_props.py para gerar js/sprites-props.js.
"""
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *  # noqa: F401,F403  cena, materiais, primitivas e render
import comum

comum.set_out(sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/props')
# cores em espaço linear (o Blender converte para sRGB): valores baixos = tons ricos, não lavados
WOOD = (0.34, 0.15, 0.05); WOOD_D = (0.07, 0.03, 0.01)
ROPE = (0.52, 0.36, 0.14); IRON = (0.06, 0.06, 0.075)

# ------------------------------------------------------------------ tábuas da ponte de corda (16x7)
for i, (b, d) in enumerate([(WOOD, WOOD_D), ((0.42, 0.2, 0.07), (0.1, 0.045, 0.015))]):
    reset()
    wood = mat_wood('w', b, d, scale=14 + i * 5)
    box('tabua', (1.5, 0.9, 0.36), (0, 0, 0), wood, 0.03)
    for x in (-0.56, 0.56):
        cyl('prego', 0.045, 0.05, (x, -0.46, 0.04), (math.radians(90), 0, 0), mat_flat('i', IRON, 0.4, 0.8), 8, 0)
    # corda amarrada passando por baixo
    for x in (-0.62, 0.62):
        box('corda', (0.1, 0.96, 0.42), (x, 0, 0), mat_flat('r', ROPE, 0.9), 0.02)
    render(f'prop_plank_{i + 1}', 16, 7)

# ------------------------------------------------------------------ poste com nó de corda (10x28)
reset()
wood = mat_wood('w', WOOD, WOOD_D, scale=10)
cyl('poste', 0.32, 2.5, (0, 0, 0), (0, 0, 0), wood, 14, 0.04)
cyl('topo', 0.36, 0.14, (0, 0, 1.27), (0, 0, 0), wood, 14, 0.03)
rope = mat_flat('r', ROPE, 0.9)
for z in (0.85, 0.98):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.34, minor_radius=0.06, location=(0, 0, z))
    t = bpy.context.active_object; t.data.materials.append(rope)
render('prop_post', 10, 28, 0, 0)

# ------------------------------------------------------------------ deck da ponte levadiça (16x8, emenda lado a lado)
reset()
wood = mat_wood('w', (0.3, 0.13, 0.045), (0.06, 0.025, 0.01), scale=16)
box('deck', (1.6, 1.4, 0.5), (0, 0, 0), wood, 0.03)
iron = mat_flat('i', IRON, 0.45, 0.85)
box('cinta', (0.16, 1.44, 0.54), (0.0, 0, 0), iron, 0.01)
for x in (-0.06, 0.06):
    cyl('rebite', 0.04, 0.04, (x, -0.73, 0.14), (math.radians(90), 0, 0), iron, 8, 0)
    cyl('rebite', 0.04, 0.04, (x, -0.73, -0.14), (math.radians(90), 0, 0), iron, 8, 0)
render('prop_deck', 16, 8)

# ------------------------------------------------------------------ torre da ponte levadiça com roda (16x46)
reset()
wood = mat_wood('w', WOOD, WOOD_D, scale=8)
box('pe', (0.5, 0.5, 4.2), (0, 0, -0.1), wood, 0.04)
box('trave', (1.2, 0.4, 0.3), (0.2, 0, 1.85), wood, 0.03)
iron = mat_flat('i', IRON, 0.4, 0.9)
cyl('roda', 0.42, 0.16, (0.2, -0.32, 1.3), (math.radians(90), 0, 0), iron, 16, 0.02)
for k in range(8):
    a = k * math.pi / 4
    box('dente', (0.12, 0.14, 0.12), (0.2 + math.cos(a) * 0.48, -0.32, 1.3 + math.sin(a) * 0.48), iron, 0.0)
cyl('eixo', 0.1, 0.24, (0.2, -0.38, 1.3), (math.radians(90), 0, 0), mat_flat('b', (0.75, 0.45, 0.08), 0.35, 1.0), 10, 0)
render('prop_tower', 16, 46, 0.15, 0)

# ------------------------------------------------------------------ alavanca: base de pedra (18x10) e haste (6x22, desligada/ligada)
reset()
stone = mat_noise('s', (0.08, 0.08, 0.1), (0.3, 0.29, 0.33), 22, 0.8)
box('base', (1.6, 0.9, 0.7), (0, 0, 0), stone, 0.08)
box('fenda', (0.9, 0.2, 0.08), (0, -0.1, 0.36), mat_flat('d', (0.08, 0.07, 0.09), 0.9), 0.0)
render('prop_lever_base', 18, 10)
for state, col in (('off', (0.75, 0.06, 0.03)), ('on', (0.1, 0.6, 0.06))):
    reset()
    wood = mat_wood('w', WOOD, WOOD_D, scale=12)
    cyl('haste', 0.1, 1.7, (0, 0, -0.15), (0, 0, 0), wood, 10, 0.02)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.26, location=(0, 0, 0.8), segments=16, ring_count=10)
    s = bpy.context.active_object; bpy.ops.object.shade_smooth(); s.data.materials.append(mat_flat('k', col, 0.25))
    render(f'prop_lever_{state}', 6, 22)

# ------------------------------------------------------------------ tronco seco: meio (16x13, emenda) e ponta cortada (9x13)
reset()
bark = mat_wood('b', (0.2, 0.1, 0.04), (0.035, 0.015, 0.006), scale=7, along_x=True)
cyl('tronco', 0.6, 1.62, (0, 0, 0), (0, math.radians(90), 0), bark, 24, 0)
render('prop_log_mid', 16, 13, 0, 0, tilt=6)
reset()
bark = mat_wood('b', (0.2, 0.1, 0.04), (0.035, 0.015, 0.006), scale=7, along_x=True)
o = cyl('tronco', 0.6, 0.9, (-0.4, 0, 0), (0, math.radians(90), 0), bark, 24, 0)
o.data.materials.append(mat_rings('rings'))
# a tampa da ponta (+X) leva os anéis
for p in o.data.polygons:
    if p.normal.x > 0.9: p.material_index = 1
render('prop_log_end', 9, 13, -0.4 + 0.45 - 0.45, 0, tilt=6)

# ------------------------------------------------------------------ jangada: troncos amarrados (16x9, emenda)
reset()
bark = mat_wood('b', (0.32, 0.15, 0.05), (0.06, 0.025, 0.008), scale=9, along_x=True)
for k, (y, z) in enumerate(((-0.3, 0.05), (0.3, -0.05))):
    cyl('tora', 0.34, 1.62, (0, y, z), (0, math.radians(90), 0), bark, 16, 0)
rope = mat_flat('r', ROPE, 0.9)
for x in (-0.45, 0.45):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.4, minor_radius=0.05, location=(x, -0.3, 0.05), rotation=(0, math.radians(90), 0))
    t = bpy.context.active_object; t.data.materials.append(rope)
render('prop_raft', 16, 9)

print('OK props ->', comum.OUT)
