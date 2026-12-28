"""Textures des bâtiments : télécharge les sources CC0 (Poly Haven), les réduit à deux images par couche, et dessine les écriteaux.

Lancer : python3 -I assets/blender/batiments/textures.py   (Pillow et numpy)
  <couche>_c.jpg  1024 px, couleur, occlusion comprise
  <couche>_n.jpg   512 px, normale x, normale y (sens de l'image), rugosité
Les fichiers téléchargés restent dans un dossier vide dédié, hors du projet, et ne sont lus que comme images.
"""
import hashlib
import json
import os
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.abspath(os.path.join(ICI, '../../..')); PUB = os.path.join(RAC, 'apps/client/public')
SORTIE = os.path.join(PUB, 'models/batiments/textures'); CACHE = os.path.expanduser('~/.cache/roader-travail/batiments/sources'); os.makedirs(SORTIE, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
DEJA = {'enduit': 'enduit', 'moellons': 'moellons', 'tuiles': 'tuiles', 'planches': 'planches', 'gravier': 'gravier'}      # textures du monde, déjà dans le projet
CATAL = {k: k for k in ('patine', 'rouille', 'chene', 'grain')}                                                           # dessinées par le catalogue
PH = {'pierre': 'yellow_stone_wall', 'ardoise': 'roof_slates_03', 'tole': 'corrugated_iron_02', 'bardage': 'weathered_brown_planks', 'beton': 'dirty_concrete', 'brique': 'brick_wall_006', 'terre': 'brown_mud_dry', 'carrelage': 'floor_tiles_06'}
Image.MAX_IMAGE_PIXELS = 5000 * 5000


def lit(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch'}), timeout=60) as r: return r.read()


def source(res):
    f = json.loads(lit(f'https://api.polyhaven.com/files/{res}')); o = {}
    for k, carte in (('d', 'Diffuse'), ('n', 'nor_gl'), ('a', 'arm')):
        e = f[carte]['1k']['jpg']; ch = os.path.join(CACHE, f'{res}_{k}.jpg')
        if not os.path.exists(ch) or hashlib.md5(open(ch, 'rb').read()).hexdigest() != e['md5']:
            b = lit(e['url']); assert hashlib.md5(b).hexdigest() == e['md5'], res; open(ch, 'wb').write(b)
        o[k] = ch
    a = json.loads(lit(f'https://api.polyhaven.com/info/{res}')); return o, ', '.join(str(x) for x in a['authors'])


def image(ch, n): return np.asarray(Image.open(ch).convert('RGB').resize((n, n), Image.LANCZOS), np.float32) / 255


def range_(nom, c, n, r, ao=None):
    if ao is not None: c = c * (ao[..., None] ** .8)
    Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(os.path.join(SORTIE, nom + '_c.jpg'), quality=86)
    Image.fromarray((np.clip(np.stack([n[..., 0], 1 - n[..., 1], r], 2), 0, 1) * 255).astype(np.uint8)).save(os.path.join(SORTIE, nom + '_n.jpg'), quality=88, subsampling=0)


credits = {}
for nom in DEJA: b = os.path.join(PUB, 'textures', nom); a = image(b + '_arm.jpg', 1024); range_(nom, image(b + '_diff.jpg', 1024), image(b + '_nor.jpg', 512), image(b + '_arm.jpg', 512)[..., 1], a[..., 0])
for nom in CATAL: b = os.path.join(PUB, 'models/catalogue/textures', nom); range_(nom, image(b + '_c.jpg', 1024), image(b + '_n.jpg', 512), image(b + '_r.jpg', 512)[..., 0])
for nom, res in PH.items(): s, credits[nom] = source(res); range_(nom, image(s['d'], 1024), image(s['n'], 512), image(s['a'], 512)[..., 1], image(s['a'], 1024)[..., 0]); print(nom, res, credits[nom])

import subprocess, sys
subprocess.run([sys.executable, '-I', os.path.join(ICI, 'ardoise.py')], check=True)  # après coup : l'ardoise se répète sans bandes

# ------------------------------------------------------------------ écriteaux : mots génériques, aucune marque
S = 1024; g = np.random.default_rng(3); im = Image.new('RGB', (S, S), '#cfc6b0'); d = ImageDraw.Draw(im); R = {}
P = '/usr/share/fonts/liberation/LiberationSans-%s.ttf'; Pn = '/usr/share/fonts/liberation/LiberationSansNarrow-%s.ttf'; F = lambda t, s='Bold': ImageFont.truetype((Pn if s == 'Etroit' and os.path.exists(Pn % 'Bold') else P) % ('Bold' if s == 'Etroit' else s), t)
def T(x, y, t, s, c, k='Bold', a='mm'): d.text((x, y), t, c, F(s, k), a)
def cadre(nom, x, y, w, h, fond, liser=None, ep=6):
    R[nom] = [round(q, 5) for q in ((x + 2) / S, 1 - (y + h - 2) / S, (x + w - 2) / S, 1 - (y + 2) / S)]; d.rectangle([x, y, x + w - 1, y + h - 1], fill=fond)
    if liser: d.rectangle([x + 10, y + 10, x + w - 11, y + h - 11], outline=liser, width=ep)
    return x, y, w, h
x, y, w, h = cadre('casse', 0, 0, 640, 200, '#e2b93b', '#22252b', 7); T(x + w / 2, y + 82, 'CASSE AUTO', 92, '#22252b'); T(x + w / 2, y + 156, 'PIÈCES D’OCCASION · DÉMONTAGE', 32, '#8a2a1e')
x, y, w, h = cadre('entree', 640, 0, 192, 96, '#2d5f50', '#ece3cb', 4); T(x + w / 2, y + h / 2, 'ENTRÉE', 40, '#ece3cb')
x, y, w, h = cadre('sortie', 832, 0, 192, 96, '#8a2a1e', '#ece3cb', 4); T(x + w / 2, y + h / 2, 'SORTIE', 40, '#ece3cb')
x, y, w, h = cadre('bureau', 640, 96, 192, 104, '#ece3cb', '#22252b', 4); T(x + w / 2, y + h / 2, 'BUREAU', 38, '#22252b')
x, y, w, h = cadre('pas', 832, 96, 192, 104, '#ece3cb', '#22252b', 4); T(x + w / 2, y + 38, 'ROULEZ', 32, '#22252b'); T(x + w / 2, y + 72, 'AU PAS', 32, '#8a2a1e')
x, y, w, h = cadre('reglement', 0, 200, 200, 280, '#ece3cb', '#22252b', 4); T(x + 100, y + 44, 'DÉMONTEZ', 27, '#22252b'); T(x + 100, y + 76, 'VOUS-MÊME', 27, '#22252b'); [d.line([x + 28, y + 112 + i * 17, x + 172 - (i % 3 == 2) * 50, y + 112 + i * 17], fill='#6d6a63', width=5) for i in range(8)]
x, y, w, h = cadre('garage', 200, 200, 640, 120, '#d8c7a4'); T(x + w / 2, y + 62, 'GARAGE', 104, '#8a3b23')
x, y, w, h = cadre('mecanique', 200, 320, 640, 64, '#2f4d5d'); T(x + w / 2, y + 33, 'MÉCANIQUE · CARROSSERIE · PNEUS', 32, '#efe4c8')
x, y, w, h = cadre('station', 200, 384, 640, 96, '#a8321f'); T(x + w / 2, y + 50, 'STATION', 80, '#f3e6c4')
x, y, w, h = cadre('tension', 840, 200, 184, 184, '#e2b93b', '#22252b', 6); d.polygon([(x + 104, y + 28), (x + 58, y + 100), (x + 88, y + 100), (x + 72, y + 152), (x + 128, y + 80), (x + 96, y + 80)], fill='#22252b')
x, y, w, h = cadre('prix', 840, 384, 184, 96, '#1c1f22'); [T(x + 92, y + 28 + i * 40, t, 34, '#e9e4d4') for i, t in enumerate(('GAZOLE 1,42', 'SUPER 1,58'))]
x, y, w, h = cadre('motel', 0, 480, 300, 420, '#1f4e55', '#f2b35d', 7); [T(x + w / 2, y + 60 + i * 62, t, 62, '#f6e6c0') for i, t in enumerate('MOTEL')]; T(x + w / 2, y + 376, 'CHAMBRES', 36, '#f2b35d')
x, y, w, h = cadre('libre', 300, 480, 340, 110, '#22252b', '#f2b35d', 4); T(x + w / 2, y + h / 2, 'CHAMBRES LIBRES', 33, '#f2b35d')
x, y, w, h = cadre('pension', 300, 590, 340, 130, '#ece3cb', '#2d5f50', 5); T(x + w / 2, y + h / 2, 'PENSION', 66, '#2d5f50')
x, y, w, h = cadre('cafe', 640, 480, 384, 130, '#6e2a1c'); T(x + w / 2, y + h / 2, 'CAFÉ', 104, '#f3e4c2')
x, y, w, h = cadre('relais', 640, 610, 384, 110, '#2d5f50'); T(x + w / 2, y + h / 2, 'RELAIS ROUTIER', 44, '#f3e4c2')
x, y, w, h = cadre('bac', 300, 720, 340, 180, '#24476b', '#ece3cb', 5); T(x + w / 2, y + 56, 'EMBARCADÈRE', 40, '#ece3cb'); T(x + w / 2, y + 104, 'BAC · CONVOIS 25 m', 27, '#f2c86a'); T(x + w / 2, y + 142, 'Attendez la barrière', 21, '#ece3cb', 'Regular')
[(lambda c: T(c[0] + 32, c[1] + 32, str(i + 1), 44, '#e8d9b5'))(cadre(f'n{i + 1}', 640 + (i % 6) * 64, 720 + (i // 6) * 64, 64, 64, '#6e2a1c')) for i in range(12)]
x, y, w, h = cadre('vente', 640, 848, 384, 52, '#ece3cb'); T(x + w / 2, y + 27, 'ŒUFS · MIEL · POMMES DE TERRE', 22, '#5b4631')
x, y, w, h = cadre('danger', 0, 900, 512, 60, '#d9a521'); [d.polygon([(x + i * 60, y + h), (x + i * 60 + 30, y + h), (x + i * 60 + 74, y), (x + i * 60 + 44, y)], fill='#22252b') for i in range(-1, 9)]; d.rectangle([512, 900, 1023, 1023], fill='#cfc6b0')
x, y, w, h = cadre('atelier', 512, 900, 256, 60, '#ece3cb', '#22252b', 3); T(x + w / 2, y + 31, 'ATELIER', 36, '#22252b')
x, y, w, h = cadre('type_pneus', 768, 900, 128, 62, '#ece3cb', '#22252b', 3); T(x + 64, y + 31, 'PNEUS', 26, '#22252b')
x, y, w, h = cadre('type_moteurs', 896, 900, 128, 62, '#ece3cb', '#22252b', 3); T(x + 64, y + 31, 'MOTEURS', 20, '#22252b')
x, y, w, h = cadre('type_jantes', 768, 962, 128, 62, '#ece3cb', '#22252b', 3); T(x + 64, y + 31, 'JANTES', 25, '#22252b')
x, y, w, h = cadre('type_portes', 896, 962, 128, 62, '#ece3cb', '#22252b', 3); T(x + 64, y + 31, 'PORTES', 25, '#22252b')
x, y, w, h = cadre('plaque', 0, 960, 256, 64, '#e8e6dc', '#22252b', 2); T(x + w / 2, y + 33, 'RIVES 24', 44, '#22252b')
x, y, w, h = cadre('peser', 256, 960, 256, 64, '#ece3cb', '#22252b', 3); T(x + w / 2, y + 32, 'PONT-BASCULE', 28, '#22252b')
a = np.asarray(im, float); t = np.asarray(Image.fromarray((g.random((24, 24)) * 255).astype(np.uint8)).resize((S, S), Image.BICUBIC), float)[..., None] / 255
Image.fromarray(np.clip(a * (.86 + .2 * t) + g.normal(0, 3, (S, S, 1)), 0, 255).astype(np.uint8)).save(os.path.join(SORTIE, 'ecriteaux_c.jpg'), quality=90, subsampling=0)
json.dump(R, open(os.path.join(ICI, 'ecriteaux.json'), 'w'), separators=(',', ':'))

with open(os.path.join(ICI, 'LICENCES.md'), 'w') as f:
    f.write('# Licences des bâtiments\n\nModèles : générés par les scripts de ce dossier, aucune ressource extérieure. Les épaves reprennent les véhicules du projet (`assets/blender/garage`).\n\n'
            'Textures : dossier `apps/client/public/models/batiments/textures/`. Source : Poly Haven, licence **CC0 1.0** (domaine public, https://polyhaven.com/license). Réduites et recombinées (couleur × occlusion ; normale et rugosité).\n\n| Couche | Ressource | Auteurs | Page |\n|---|---|---|---|\n')
    for k, res in PH.items(): f.write(f'| `{k}` | {res} | {credits[k]} | https://polyhaven.com/a/{res} |\n')
    f.write('| `enduit`, `moellons`, `tuiles`, `planches`, `gravier` | déjà dans `apps/client/public/textures/` | voir `assets/LICENCES.md` | |\n| `patine`, `rouille`, `chene`, `grain` | textures du catalogue | voir `assets/blender/catalogue/LICENCES.md` | |\n| `ecriteaux` | dessinée par `textures.py` | ROADER | |\n')
print(sum(os.path.getsize(os.path.join(SORTIE, k)) for k in os.listdir(SORTIE)) // 1024, 'Kio')
