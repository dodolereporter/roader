"""Planche des imprimés du village : les seuls textes que portent les objets de rue, tirés de la planche du catalogue et resserrés. Lancer : python3 planche_village.py (Pillow)."""
import json
import os

from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(ICI))), 'apps', 'client', 'public', 'models'); S = 1024
SRC = Image.open(os.path.join(P, 'catalogue', 'textures', 'imprimes_c.jpg')).convert('RGB'); I = json.load(open(os.path.join(ICI, '..', 'catalogue', 'imprimes.json'))); W, H = SRC.size
# imprimé : importance de sa lecture dans la rue
POIDS = {'departs': 1.5, 'tableau': 1.1, 'ardoise': 1.5, 'ens_gare': 1.4, 'ens_cafe': 1.4, 'ens_marche': 1.4, 'ens_boulangerie': 1, 'ens_epicerie': 1, 'ens_camping': 1.4, 'avis': 1.4, 'affiche_chien': 1.4, 'tarifs': 1.3, 'horloge': 1, 'eau': 1.2, 'livres': .6, 'carte': .55, 'barometre': .5, 'pastille': .8, 'disque': .5, 'boite_2': .5,
         'timbre': 1, 'prod_1': .8, 'prod_2': .8, 'prod_3': .8, 'prod_4': .8, 'prod_5': .8, 'prod_6': .8, 'lettres': 1.2, 'n221': 1, 'sans_plomb': 1.2, 'gazole': 1.2, 'tel': 1.2, 'guichet': .9, 'trouves': 1, 'prix': 1.2}


def range_(k):
    """Rangées par hauteur décroissante ; None si tout ne tient pas."""
    T = sorted(((n, max(12, round((I[n][2] - I[n][0]) * W * p * k)), max(12, round((I[n][3] - I[n][1]) * H * p * k))) for n, p in POIDS.items()), key=lambda t: -t[2]); x = y = h = 0; o = {}
    for n, w, z in T:
        if x + w + 4 > S: x, y, h = 0, y + h + 4, 0
        if y + z + 4 > S or w + 4 > S: return None
        o[n] = (x + 2, y + 2, w, z); x += w + 4; h = max(h, z)
    return o


k = 1.5
while not (o := range_(k)): k *= .985
im = Image.new('RGB', (S, S), (205, 190, 160)); R = {}
for n, (x, y, w, h) in o.items():
    u0, v0, u1, v1 = I[n]; c = SRC.crop((round(u0 * W), round((1 - v1) * H), round(u1 * W), round((1 - v0) * H))).resize((w, h), Image.LANCZOS)
    im.paste(c.resize((w + 4, h + 4)), (x - 2, y - 2)); im.paste(c, (x, y)); R[n] = [round(x / S, 5), round(1 - (y + h) / S, 5), round((x + w) / S, 5), round(1 - y / S, 5)]  # bord étiré : pas de filet au loin
im.save(os.path.join(P, 'habillage', 'textures', 'village_c.jpg'), quality=88); json.dump(R, open(os.path.join(ICI, 'village.json'), 'w'), indent=0); print('échelle', round(k, 3), len(R))
