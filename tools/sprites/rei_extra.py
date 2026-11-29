"""Rei da Castanha: quadros novos do Rei, feitos pixel a pixel a partir do esquilo original.

Uso:  python3 tools/sprites/rei_extra.py [pasta-de-saída] [--previa pasta]
      saída padrão: jogo/assets/rei/extra/   (um PNG 90×58 por quadro + ancoras.json)

Fonte: jogo/assets/woods/SPRITES/player/ (Sunny Land Woods, Ansimuz, CC0). Nada aqui é filtrado nem
reamostrado: os quadros novos saem de operações exatas sobre os pixels originais
  - copiar um quadro, deslocar fileiras inteiras (inclinar o tronco), apagar uma parte (a patinha);
  - girar 90° (sem perda: cada pixel vai para outro lugar, nenhum é inventado);
  - deslocar colunas da cauda em ±1 px (ondulação);
  - desenhar membros e punhos só com as 8 cores do esquilo, no mesmo traço da patinha original
    (contorno preto, miolo médio com brilho claro em cima e sombra escura embaixo).
As âncoras da coroa acompanham cada deslocamento (mesmo formato de RC.PLAYER_ANCHORS).
"""
import os, sys, json
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'jogo', 'assets', 'woods', 'SPRITES', 'player')
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(ROOT, 'jogo', 'assets', 'rei', 'extra')
PREVIA = sys.argv[sys.argv.index('--previa') + 1] if '--previa' in sys.argv else None

# as 8 cores do esquilo
PAL = {'K': (0, 0, 0), 'D': (0x4f, 0x15, 0x07), 'M': (0xad, 0x4e, 0x1a), 'L': (0xf6, 0x8f, 0x37),
       'T': (0xae, 0x6c, 0x37), 'C': (0xf5, 0xb7, 0x84), 'W': (255, 255, 255)}
FW, FH = 90, 58
# âncora da coroa (cabeça) nos quadros originais, de jogo/assets/player-anchors.json
ANC = json.load(open(os.path.join(ROOT, 'jogo', 'assets', 'player-anchors.json')))


def load(kind, i):
    return np.array(Image.open(os.path.join(SRC, kind, f'player-{kind}-{i}.png')).convert('RGBA'))


def anchor(kind, i):
    a = ANC[kind][i - 1]; return [a[0], a[1]]


class Q:
    """um quadro em construção: pixels + âncora da cabeça"""
    def __init__(self, kind, i):
        self.a = load(kind, i); self.h = anchor(kind, i)

    # ---- operações de pixel
    def px(self, x, y, c):
        if 0 <= x < self.a.shape[1] and 0 <= y < self.a.shape[0]:
            self.a[y, x] = (0, 0, 0, 0) if c == '.' else (*PAL[c], 255)

    def get(self, x, y):
        p = self.a[y, x]
        if p[3] < 128: return '.'
        for k, v in PAL.items():
            if tuple(p[:3]) == v: return k
        return '?'

    def patch(self, x0, y0, art):
        """desenha um bloco de texto: letra = cor da paleta, '.' = apaga, ' ' = mantém"""
        for dy, row in enumerate(art.strip('\n').split('\n')):
            for dx, c in enumerate(row):
                if c != ' ': self.px(x0 + dx, y0 + dy, c)
        return self

    def shift_rows(self, y0, y1, dx):
        """desloca as fileiras y0..y1 (inclusive) dx pixels na horizontal (inclinar o tronco)"""
        band = self.a[y0:y1 + 1].copy(); self.a[y0:y1 + 1] = 0
        if dx >= 0: self.a[y0:y1 + 1, dx:] = band[:, :FW - dx] if dx else band
        else: self.a[y0:y1 + 1, :dx] = band[:, -dx:]
        if self.h[1] <= y1: self.h[0] += dx
        return self

    def shift_all(self, dx, dy):
        self.a = np.roll(np.roll(self.a, dy, 0), dx, 1); self.h = [self.h[0] + dx, self.h[1] + dy]; return self

    def erase(self, pts):
        for x, y in pts: self.px(x, y, '.')
        return self

    def tail_wave(self, x0, x1, y0, y1, phase, amp=1, wl=10):
        """ondula a cauda: cada coluna x0..x1 (só as fileiras y0..y1) sobe/desce ±amp conforme uma onda"""
        for x in range(x0, x1 + 1):
            d = int(round(amp * np.sin(2 * np.pi * (x / wl + phase)) * (x1 - x) / max(1, x1 - x0)))
            if d:
                col = self.a[y0:y1 + 1, x].copy(); self.a[y0:y1 + 1, x] = 0
                if d > 0: self.a[y0 + d:y1 + 1, x] = col[:-d]
                else: self.a[y0:y1 + 1 + d, x] = col[-d:]
        return self

    def rot90(self, k=1):
        """giro exato de 90° (k=1 anti-horário). O quadro vira 58×90; a âncora gira junto."""
        h, w = self.a.shape[:2]; x, y = self.h
        self.a = np.rot90(self.a, k).copy()
        for _ in range(k % 4): x, y = y, w - 1 - x; w, h = h, w
        self.h = [x, y]; return self

    def copy(self):
        q = Q.__new__(Q); q.a = self.a.copy(); q.h = list(self.h); return q


# ------------------------------------------------------------------ peças desenhadas no traço do original
def arm(q, x0, y0, x1, far=False):
    """braço esticado na horizontal de x0 a x1, com 2 px de miolo (brilho em cima, sombra embaixo) e contorno"""
    top, mid, low = ('D', 'D', 'K') if far else ('M', 'M', 'D')
    for x in range(x0, x1 + 1):
        q.px(x, y0, 'K'); q.px(x, y0 + 1, top); q.px(x, y0 + 2, low); q.px(x, y0 + 3, 'K')
    return q


FIST = """
.KKK.
KLLMK
KMMMK
KMDDK
.KKK.
"""
FIST_FAR = """
.KKK.
KMMDK
KMDDK
KDDDK
.KKK.
"""
FIST_BIG = """
.KKKK.
KLLLMK
KLMMMK
KMMMDK
KMDDDK
.KKKK.
"""


def fist(q, x, y, far=False, big=False):
    return q.patch(x, y, FIST_BIG if big else FIST_FAR if far else FIST)


# patinha da frente no idle_1 (o braço que cai na frente da barriga) e o que fica por baixo dela
PAW1 = [(46, 37), (47, 37), (48, 37), (49, 37), (48, 38), (49, 38), (50, 38), (48, 39), (49, 39), (50, 39), (51, 39),
        (48, 40), (49, 40), (50, 40), (51, 40), (48, 41), (49, 41), (50, 41), (51, 41), (50, 42), (51, 42)]


def no_paw(q):
    """tira a patinha do idle_1 e fecha a borda da barriga como nas fileiras de baixo"""
    q.erase(PAW1)
    q.px(46, 37, 'T'); q.px(47, 37, 'D')
    for y in range(38, 42): q.px(48, y, 'D')
    return q


# ------------------------------------------------------------------ animações
F = {}          # nome -> Q


def socos():
    # 1º golpe (jab, braço da frente): guarda puxada para trás -> braço esticado -> volta
    a = Q('idle', 2).shift_rows(0, 43, -1)                       # idle_2 já tem a patinha erguida em guarda
    F['soco_1'] = a
    b = no_paw(Q('idle', 1)).shift_rows(0, 43, 1)
    arm(b, 49, 37, 54); fist(b, 54, 36)
    F['soco_2'] = b
    c = no_paw(Q('idle', 1)).shift_rows(0, 43, 1)
    arm(c, 49, 37, 51); fist(c, 51, 36)
    F['soco_3'] = c
    # 2º golpe (direto, braço de trás): passa por trás da patinha da frente, mais escuro (está na sombra)
    d = Q('idle', 2).shift_rows(0, 43, -2)
    F['soco_4'] = d
    e = Q('idle', 1).shift_rows(0, 43, 2)
    paw = [(x + 2, y, e.get(x + 2, y)) for x, y in PAW1]
    arm(e, 50, 37, 56, far=True); fist(e, 56, 36, far=True)
    for x, y, c in paw: e.px(x, y, c)                            # a patinha da frente fica por cima
    F['soco_5'] = e
    f = Q('idle', 1).shift_rows(0, 43, 1)
    paw = [(x + 1, y, f.get(x + 1, y)) for x, y in PAW1]
    arm(f, 49, 37, 52, far=True); fist(f, 52, 36, far=True)
    for x, y, c in paw: f.px(x, y, c)
    F['soco_6'] = f
    # 3º golpe (finalizador): agacha e bota o corpo todo no soco, punho maior
    g = Q('crouch', 1).shift_rows(0, 45, -1)
    F['soco_7'] = g
    h = no_paw(Q('idle', 1)).shift_rows(0, 43, 3).shift_rows(44, 45, 1)
    arm(h, 51, 37, 58); fist(h, 58, 35, big=True)
    F['soco_8'] = h
    i = no_paw(Q('idle', 1)).shift_rows(0, 43, 2)
    arm(i, 50, 37, 53); fist(i, 53, 36)
    F['soco_9'] = i


def cluster(q, x0, x1, y0, y1):
    """pixels não transparentes de um retângulo (uma perna, a ponta da cauda...)"""
    return [(x, y, q.get(x, y)) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if q.get(x, y) != '.']


def move(q, pts, dx, dy):
    """move um grupo de pixels (apaga de onde saiu, desenha onde chegou)"""
    for x, y, c in pts: q.px(x, y, '.')
    for x, y, c in pts: q.px(x + dx, y + dy, c)
    return q


def nadar():
    """corpo esticado do run_3 (cabeça para fora d'água); braçada: a pata da frente vai e volta;
    a cauda ondula boiando atrás"""
    for i, (pdx, pdy) in enumerate(((0, 0), (-2, -1), (-4, -1), (-2, 0))):
        q = Q('run', 3)
        move(q, cluster(q, 49, 57, 39, 42), pdx, pdy)
        q.tail_wave(9, 29, 29, 47, i / 4, amp=1, wl=12)
        F[f'nadar_{i + 1}'] = q


def escalar():
    """subindo cipó/corda: o galope do run girado 90° (cabeça para cima, barriga virada para a corda)"""
    for k, i in enumerate((3, 4, 5, 6)):                         # os quadros mais esticados (1 e 2 parecem queda)
        F[f'escalar_{k + 1}'] = Q('run', i).rot90(1)


def pendurado():
    """pendurado no cipó: o braço da frente sobe na diagonal, rente ao focinho, até o punho acima da cabeça;
    os pés soltos balançam"""
    for i, (src, fdx) in enumerate(((1, 0), (3, -1), (1, 1))):
        q = no_paw(Q('idle', src))
        if fdx: q.shift_rows(44, 47, fdx)
        for y in range(38, 22, -1):
            cx = 50 + (38 - y) // 3                              # degraus regulares de 3 px
            q.px(cx - 1, y, 'K'); q.px(cx, y, 'M'); q.px(cx + 1, y, 'D'); q.px(cx + 2, y, 'K')   # 2 px de miolo, como no soco
        q.patch(53, 18, FIST)
        F[f'pendurado_{i + 1}'] = q


def freada():
    """freando a corrida: tronco jogado para trás, pés escorregando à frente"""
    for i, (up, feet) in enumerate(((-2, 2), (-1, 1))):
        q = Q('idle', 1).shift_rows(0, 43, up).shift_rows(44, 47, feet)
        F[f'freada_{i + 1}'] = q

def build():
    socos(); nadar(); escalar(); pendurado(); freada()


def save_all():
    os.makedirs(OUT, exist_ok=True)
    anc = {}
    for n, q in F.items():
        Image.fromarray(q.a, 'RGBA').save(os.path.join(OUT, n + '.png'))
        anc[n] = [int(q.h[0]), int(q.h[1]), 0, 'head']
        bad = [(x, y) for y in range(q.a.shape[0]) for x in range(q.a.shape[1]) if q.get(x, y) == '?']
        assert not bad, (n, bad[:5])                          # só as 8 cores do esquilo
    json.dump(anc, open(os.path.join(OUT, 'ancoras.json'), 'w'), indent=0)
    print('OK', len(F), 'quadros ->', OUT)


def preview(folder):
    """folha com todos os quadros ampliados (com o contorno de 1 px que o jogo põe) e um GIF por animação"""
    os.makedirs(folder, exist_ok=True)
    def outlined(a):
        a = a.copy(); al = a[..., 3] > 0; pad = np.pad(al, 1)
        ring = ~al & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]); a[ring] = (0, 0, 0, 255); return a
    groups = {}
    for n in F: groups.setdefault(n.rsplit('_', 1)[0], []).append(n)
    bg = (72, 84, 120, 255); k = 5
    for g, names in groups.items():
        W = max(F[n].a.shape[1] for n in names); H = max(F[n].a.shape[0] for n in names)
        frames = []
        for n in names:
            im = Image.new('RGBA', (W, H), bg); im.alpha_composite(Image.fromarray(outlined(F[n].a), 'RGBA'))
            frames.append(im.resize((W * k, H * k), Image.NEAREST).convert('P', palette=Image.ADAPTIVE))
        frames[0].save(os.path.join(folder, g + '.gif'), save_all=True, append_images=frames[1:], duration=120, loop=0)
    # folha: uma linha por animação, com o idle_1 original no começo para comparar
    rows = list(groups.items())
    W = max(F[n].a.shape[1] for n in F) + 2; H = max(F[n].a.shape[0] for n in F) + 2
    cols = 1 + max(len(v) for _, v in rows)
    sheet = Image.new('RGBA', (cols * W, len(rows) * H), bg)
    ref = Image.fromarray(outlined(load('idle', 1)), 'RGBA')
    for r, (g, names) in enumerate(rows):
        sheet.alpha_composite(ref, (0, r * H))
        for c, n in enumerate(names): sheet.alpha_composite(Image.fromarray(outlined(F[n].a), 'RGBA'), ((c + 1) * W, r * H))
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(os.path.join(folder, 'folha.png'))


if __name__ == '__main__':
    build(); save_all()
    if PREVIA: preview(PREVIA)
