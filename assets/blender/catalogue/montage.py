"""Assemble les vignettes d'une famille en planche JPEG. Lancer : python3 montage.py famille [...]"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.abspath(os.path.join(ICI, '../../../docs/captures/catalogue')); TRAVAIL = os.environ.get('ROADER_TRAVAIL', os.path.expanduser('~/.cache/roader-travail/catalogue')); suf = '_l' + os.environ['ROADER_LOD'] if os.environ.get('ROADER_LOD') else ''
f1, f2 = (ImageFont.truetype(f'/usr/share/fonts/liberation/LiberationSans-{s}.ttf', t) for s, t in (('Bold', 17), ('Regular', 14)))
os.makedirs(SORTIE, exist_ok=True)
for fam in sys.argv[1:]:
    F = json.load(open(os.path.join(TRAVAIL, 'fiches', fam + '.json'))); V = []
    for f in F['objets']:
        for e in ('ferme', 'ouvert', 'garni', 'allume'):
            p = os.path.join(TRAVAIL, 'rendus', fam, f'{f["cle"]}-{e}{suf}.png')
            if os.path.exists(p): V.append((p, f['label'] + {'ferme': '', 'ouvert': ' (ouvert)', 'garni': ' (garni, exemple)', 'allume': ' (allumé)'}[e], '%s cm, %s kg, %s tri.' % (' × '.join(f'{v * 100:g}' for v in f['size']), f'{f["mass"]:g}', f['triangles'][int(suf[-1]) if suf else 0])))
    W, H, C = 400, 350, 5 if len(V) > 12 else 4; L = -(-len(V) // C); im = Image.new('RGB', (C * W, L * (H + 44)), '#efe8d8'); d = ImageDraw.Draw(im)
    for i, (p, a, b) in enumerate(V): x, y = i % C * W, i // C * (H + 44); im.paste(Image.open(p).convert('RGB').resize((W - 6, H)), (x + 3, y)); d.text((x + 8, y + H + 3), a, '#2b2622', f1); d.text((x + 8, y + H + 23), b, '#6a5f50', f2)
    im.save(os.path.join(SORTIE if not suf else os.path.join(TRAVAIL, 'rendus'), fam + suf + '.jpg'), quality=86); print(fam, im.size, len(V))
