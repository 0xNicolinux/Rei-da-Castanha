"""Embute os quadros do Ogro (Gothicvania, Ansimuz, Legacy Collection) em jogo/js/sprites-ogre.js.
Todos os quadros saem recortados pela MESMA caixa (união de todos), para o boneco não tremer entre animações.
Uso: python3 tools/sprites/ogre_embed.py"""
import base64, glob, io, json, os
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'jogo', 'assets', 'gothicvania', 'ogre')
files = sorted(glob.glob(os.path.join(SRC, 'ogre-*.png')))
box = None
for f in files:
    b = Image.open(f).convert('RGBA').getbbox()
    box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
out = {}
for f in files:
    im = Image.open(f).convert('RGBA').crop(box)
    buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True)
    out[os.path.basename(f)[:-4]] = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
js = ('/* gerado por tools/sprites/ogre_embed.py — Ogro de Gothicvania (Ansimuz, Legacy Collection, uso livre) */\n'
      'window.RC = window.RC || {};\nRC.SPRITE_CC0 = Object.assign(RC.SPRITE_CC0 || {}, ' + json.dumps(out) + ');\n')
open(os.path.join(ROOT, 'jogo', 'js', 'sprites-ogre.js'), 'w').write(js)
print(len(out), 'quadros, caixa', box, len(js) // 1024, 'KB')
