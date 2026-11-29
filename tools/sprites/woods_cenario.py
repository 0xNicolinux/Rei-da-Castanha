"""Rei da Castanha: cenário montado com a arte do pacote Sunny Land Woods (Ansimuz, CC0), o mesmo do esquilo.

Uso:  python3 tools/sprites/woods_cenario.py [--previa pasta]
Saída: jogo/js/sprites-woods.js (data URIs em RC.SPRITE_BLENDER, com os mesmos nomes que o jogo já usa).

Nada é redesenhado nem reamostrado: cada sprite é uma colagem exata de peças do pacote, na mesma escala de
pixel do Rei (1 pixel do pacote = 1 texel = 2 px na tela). As peças vêm de
jogo/assets/woods/ENVIRONMENT/tileset.png e props.png, recortadas pelas coordenadas abaixo.
Os normal maps desses sprites são gerados pelo próprio jogo (js/art.js, normalFrom), como os outros sprites
desenhados à mão; os normal maps antigos dos modelos de Blender com o mesmo nome são descartados.
"""
import os, sys, json, base64, io
from PIL import Image, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ENV = os.path.join(ROOT, 'jogo', 'assets', 'woods', 'ENVIRONMENT')
OUT = os.path.join(ROOT, 'jogo', 'js', 'sprites-woods.js')
PREVIA = sys.argv[sys.argv.index('--previa') + 1] if '--previa' in sys.argv else None

TS = Image.open(os.path.join(ENV, 'tileset.png')).convert('RGBA')
PR = Image.open(os.path.join(ENV, 'props.png')).convert('RGBA')
INK = (31, 15, 11, 255)                     # tinta escura dos contornos do pacote

# peças do tileset (x, y, w, h), medidas por componentes conectados
T = {
    'casca': (241, 96, 95, 48), 'casca_no': (241, 32, 95, 48), 'casca_racha': (241, 160, 95, 48), 'casca_buraco': (240, 224, 95, 48),
    'oco': (241, 144 + 0, 95, 48),
    'galho_ponta_e': (16, 224, 48, 29), 'galho_a': (80, 224, 32, 30), 'galho_b': (128, 224, 32, 32), 'galho_ponta_d': (512, 224, 48, 29),
    'toco': (16, 128, 32, 45), 'toco_d': (64, 128, 32, 45), 'no_folhas': (176, 128, 32, 47), 'no_folhas_e': (128, 129, 32, 47),
    'graveto': (432, 23, 32, 23), 'madeira_1': (352, 96, 16, 16), 'madeira_2': (384, 96, 16, 16),
}
T['oco'] = (353, 144, 95, 48)
# peças do props.png
P = {'copa': (15, 15, 150, 103), 'moita': (205, 48, 55, 56), 'galho_folhas': (295, 45, 81, 51), 'galho_folhas_longo': (395, 44, 94, 51),
     'galho_grande': (40, 160, 136, 88)}


def piece(src, box):
    x, y, w, h = box
    return src.crop((x, y, x + w, y + h))


def tpc(n): return piece(TS, T[n])
def ppc(n): return piece(PR, P[n])


def outline_sides(im):
    """contorno de 1 px nas laterais de um recorte de casca (o corte reto ficaria sem a tinta do pacote)"""
    im = im.copy(); px = im.load(); w, h = im.size
    for y in range(h):
        for x in (0, w - 1):
            if px[x, y][3] > 0: px[x, y] = INK
    return im


def trunk(tiles, x0, w):
    """coluna de tronco: peças de casca empilhadas, recortadas na largura w a partir da coluna x0"""
    parts = [tpc(n).crop((x0, 0, x0 + w, 48)) for n in tiles]
    im = Image.new('RGBA', (w, 48 * len(parts)))
    for i, p in enumerate(parts): im.alpha_composite(p, (0, i * 48))
    return outline_sides(im)


def canvas(w, h): return Image.new('RGBA', (w, h))


def trim(im):
    bb = im.getbbox(); return im.crop(bb) if bb else im


def gold(im):
    """folhas douradas (alavanca ligada): troca o verde por ouro, mantém a madeira"""
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and g > r and g > b: px[x, y] = (min(255, g + 70), min(255, int(g * 0.85)), max(0, b - 30), a)
    return im


S = {}

# ---------------------------------------------------------------- árvores de fundo
# pontos de encaixe medidos nos pixels: galho_folhas tem o caule terminando em (65, 47); galho_grande tem a
# base cortada reta na coluna da direita, linhas 24..79 (no pacote ela encosta num tronco). Galhos são colados
# ANTES do tronco, para nascerem por trás dele; a copa vai por cima de tudo.
STEM = (65, 47); BIG_BASE = (24, 79)


def branch_left(im, trunk_x, y):
    """galho folhoso à esquerda do tronco: o fim do caule entra 3 px no tronco"""
    im.alpha_composite(ppc('galho_folhas'), (trunk_x - STEM[0] + 3, y - STEM[1]))


def branch_right(im, trunk_x1, y):
    g = ImageOps.mirror(ppc('galho_folhas')); sx = g.width - 1 - STEM[0]
    im.alpha_composite(g, (trunk_x1 - sx - 3, y - STEM[1]))


# emendas verticais medidas: casca_no só emenda bem em cima de outra peça; casca/racha/buraco emendam entre si
t1 = trunk(['casca_no', 'casca', 'casca_racha'], 28, 40)              # árvore copada
im = canvas(230, 250)
tx = 95; ty = 250 - t1.height
branch_right(im, tx + t1.width, ty + 64)
branch_left(im, tx, ty + 92)
im.alpha_composite(t1, (tx, ty))
im.alpha_composite(ppc('copa'), (tx + t1.width // 2 - 75, ty - 66))   # copa centrada, esconde o topo reto do tronco
S['tree_1'] = trim(im)

t2 = trunk(['casca_no', 'casca_buraco', 'casca'], 26, 52)             # árvore do nó: galho grosso para a esquerda
im = canvas(300, 260)
tx = 150; ty = 260 - t2.height
mid = (BIG_BASE[0] + BIG_BASE[1]) // 2
im.alpha_composite(ppc('galho_grande'), (tx + 10 - P['galho_grande'][2], ty + 30 - mid))
branch_right(im, tx + t2.width, ty + 76)
im.alpha_composite(t2, (tx, ty))
im.alpha_composite(ImageOps.mirror(ppc('copa')), (tx + t2.width // 2 - 60, ty - 70))
S['tree_2'] = trim(im)

# ---------------------------------------------------------------- arbustos (moitas do pacote)
S['bush_1'] = ppc('moita')
im = canvas(92, 58); im.alpha_composite(ImageOps.mirror(ppc('moita')), (0, 2)); im.alpha_composite(ppc('moita'), (36, 0)); S['bush_2'] = trim(im)
im = canvas(120, 58)
for k, x in enumerate((0, 32, 64)): im.alpha_composite(ppc('moita') if k % 2 else ImageOps.mirror(ppc('moita')), (x, 2 - (k == 1) * 2))
S['bush_3'] = trim(im)

# ---------------------------------------------------------------- árvore que vira ponte: tronco (emenda) e ponta com moita
S['prop_log_mid'] = tpc('galho_b')                                     # 32x32, emenda com galho_a/galho_ponta_d
tip = tpc('galho_ponta_d')
im = canvas(80, 60)
im.alpha_composite(tip, (0, (60 - tip.height) // 2))                   # ponta centrada na vertical (alinha com o meio)
im.alpha_composite(ppc('moita'), (24, 2))                              # copa na ponta: em pé lê como árvore
S['prop_log_end'] = im

# ---------------------------------------------------------------- jangada: tora curta (as duas pontas do pacote encaixam sem emenda)
im = canvas(96, 29); im.alpha_composite(tpc('galho_ponta_e'), (0, 0)); im.alpha_composite(tpc('galho_ponta_d'), (48, 0)); S['prop_raft'] = im

# ---------------------------------------------------------------- ponte de corda: tábuas e postes
S['prop_plank_1'] = tpc('madeira_1').crop((0, 4, 16, 12))
S['prop_plank_2'] = tpc('madeira_2').crop((0, 4, 16, 12))
S['prop_post'] = tpc('graveto').rotate(90, expand=True)                # poste: graveto com cipó enrolado (o toco parecia uma pedra)
S['prop_deck'] = tpc('madeira_1').crop((0, 3, 16, 13))

# ---------------------------------------------------------------- torre da ponte levadiça: coluna de casca com nó folhoso no alto
tw = trunk(['casca_no', 'casca'], 30, 32)
nf = tpc('no_folhas')
im = canvas(32, tw.height + nf.height - 8)
im.alpha_composite(tw, (0, nf.height - 8)); im.alpha_composite(nf, (0, 0))
S['prop_tower'] = im

# ---------------------------------------------------------------- alavanca: toco e graveto de folhas (dourado quando ligada)
S['prop_lever_base'] = tpc('toco_d').crop((0, 21, 32, 45))
handle = tpc('graveto').rotate(90, expand=True)                        # folhas para cima
S['prop_lever_off'] = handle
S['prop_lever_on'] = gold(handle)


def uri(im):
    b = io.BytesIO(); im.save(b, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()


with open(OUT, 'w') as fh:
    fh.write('/* Gerado por tools/sprites/woods_cenario.py: cenário montado com peças do pacote Sunny Land Woods (Ansimuz, CC0),\n'
             '   a mesma arte do esquilo. Substitui os modelos de Blender com o mesmo nome e descarta os normal maps deles. */\n')
    fh.write('window.RC = window.RC || {};\n')
    fh.write('RC.SPRITE_BLENDER = Object.assign(RC.SPRITE_BLENDER || {}, ' + json.dumps({k: uri(v) for k, v in S.items()}) + ');\n')
    fh.write('if (RC.SPRITE_NORMALS) for (const k of ' + json.dumps(list(S)) + ') delete RC.SPRITE_NORMALS[k];\n')
print('OK', len(S), 'sprites ->', OUT, {k: v.size for k, v in S.items()})

if PREVIA:
    os.makedirs(PREVIA, exist_ok=True)
    k = 3; ims = list(S.items())
    Wt = sum(v.width * k + 16 for _, v in ims) + 16; Ht = max(v.height for _, v in ims) * k + 32
    sheet = Image.new('RGBA', (Wt, Ht), (88, 102, 136, 255)); x = 16
    for _, v in ims:
        sheet.alpha_composite(v.resize((v.width * k, v.height * k), Image.NEAREST), (x, Ht - 16 - v.height * k)); x += v.width * k + 16
    sheet.save(os.path.join(PREVIA, 'woods_cenario.png'))
