"""Finition des atlas (Python ordinaire, numpy et Pillow) : cases isolées, couleur étalée sous le vide, gabarits de découpe, WebP.

    VEG_SOURCES=... VEG_TRAVAIL=... python3 -I atlas.py [un seul atlas]

Les cartes suivent ensuite le contour réel des rameaux (gabarit gauche/droite par rangée) : moins de pixels vides, moins de surdessin.
"""
import json
import os
import sys
import numpy as np
from PIL import Image

TR, SRC = os.environ['VEG_TRAVAIL'], os.environ['VEG_SOURCES']
TAILLE = 2048
RANGS = 12
K_ALPHA = .72  # alpha enregistré = couverture × 0,72 : le seuil du jeu (0,36) tombe à mi-couverture, la densité tient à toutes les distances


def etaler(rvb, a):
    """Remplit les zones vides par la couleur voisine (pyramide) : pas de liseré sombre dans les mip-maps."""
    if min(rvb.shape[:2]) <= 1:
        return np.where(a[..., None] > 0, rvb / np.maximum(a, 1e-6)[..., None], rvb)
    c, w = rvb * a[..., None], a
    pc = (c[0::2, 0::2] + c[1::2, 0::2] + c[0::2, 1::2] + c[1::2, 1::2])
    pw = (w[0::2, 0::2] + w[1::2, 0::2] + w[0::2, 1::2] + w[1::2, 1::2])
    bas = etaler(pc / np.maximum(pw, 1e-6)[..., None], np.minimum(pw, 1))
    haut = np.repeat(np.repeat(bas, 2, 0), 2, 1)
    k = np.minimum(a * 4 / K_ALPHA, 1)[..., None]
    return rvb * k + haut * (1 - k)


def enregistrer(nom, rvb, a, n):
    # couleur : le rendu est prémultiplié par la couverture des bords ; Blender écrit déjà une couleur droite
    p = 2 ** int(np.ceil(np.log2(n)))
    rvb = etaler(np.pad(rvb, ((0, p - n), (0, p - n), (0, 0))), np.pad(a, ((0, p - n), (0, p - n))))[:n, :n]
    out = Image.fromarray((np.dstack([rvb, a]).clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    if n != TAILLE:
        out = out.resize((TAILLE, TAILLE), Image.LANCZOS)
    out.save(os.path.join(TR, nom + '.webp'), quality=84, alpha_quality=80, exact=True, method=6)
    print(nom, os.path.getsize(os.path.join(TR, nom + '.webp')) // 1000, 'ko')


def atlas(nom):
    im = Image.open(os.path.join(TR, nom + '_brut.png')).convert('RGBA')
    x = np.asarray(im).astype(np.float32) / 255
    n = x.shape[0]
    if nom == 'lointains':
        return enregistrer(nom, x[..., :3], x[..., 3], n)
    d = json.load(open(os.path.join(TR, nom + '.json')))
    k = n / d['taille']
    masque = np.zeros((n, n), np.float32)
    for c in d['cases'].values():
        X, Y, L, H = [int(round(v * k)) for v in c['px']]
        masque[Y:Y + H, X:X + L] = 1
    a = x[..., 3] * masque
    for nomc, c in d['cases'].items():
        if nomc.startswith('ecorce'):
            continue
        X, Y, L, H = [int(round(v * k)) for v in c['px']]
        s = a[Y:Y + H, X:X + L] > 0.3
        s[:, :2] = s[:, -2:] = False
        lig = np.where(s.any(1))[0]
        haut = lig[0] / H if nomc not in ('lierre', 'falaise') else 0
        bas = 1 if nomc not in ('lierre', 'falaise') else (lig[-1] + 1) / H
        c['bornes'] = [haut, bas]
        g = []
        for i in range(RANGS):  # rangée 0 en bas
            y1, y0 = bas - (bas - haut) * i / RANGS, bas - (bas - haut) * (i + 1) / RANGS
            col = np.where(s[int(y0 * H):max(int(y0 * H) + 1, int(np.ceil(y1 * H)))].any(0))[0]
            g.append([col[0] / L, (col[-1] + 1) / L] if len(col) else [.49, .51])
        c['gabarit'] = g
        c['couvert'] = float(s.mean())
    enregistrer(nom, x[..., :3], a * K_ALPHA, n)
    json.dump(d, open(os.path.join(TR, nom + '_cases.json'), 'w'))
    print({q: round(c.get('couvert', 1), 2) for q, c in d['cases'].items()})


# bandes d'écorce : tiers de texture d'origine, répétables en hauteur ; (fichier, départ u, saturation, valeur, teinte rvb)
ECORCES = [('epicea', 'bark_brown_02', .30, .50, .80, (1, .97, .95)), ('pin', 'pine_bark', .05, .95, 1.10, (1.05, 1, .95)), ('cypres', 'chinese_cedar_bark', .10, .7, 1.15, (1, 1, 1)),
           ('hetre', 'sakura_bark', .28, .25, .98, (1, 1, .95)), ('chene', 'jolcham_oak_bark_01', .30, .55, 1.0, (1, 1, 1)), ('platane', 'japanese_sycamore', .05, .95, .82, (1, 1, .97)),
           ('bouleau', '*bouleau', 0, 1, 1, (1, 1, 1)), ('palmier', '*palmier', 0, 1, 1, (1, 1, 1)), ('saule', 'bark_willow', .1, .55, 1.6, (1, 1, 1)), ('mort', '*mort', 0, 1, 1, (1, 1, 1))]


def ecorces():
    H, L = 1024, 4096
    w = L // len(ECORCES)
    c, m = np.zeros((H, L, 3), np.float32), np.zeros((H, L, 3), np.float32)
    m[...] = (.5, .5, 1)
    info = {}
    for i, (nom, f, u0, sat, val, t) in enumerate(ECORCES):
        for cible, suf in ((c, 'diff'), (m, 'nor')):
            if f[0] == '*' and suf == 'nor':
                continue
            im = np.asarray(Image.open(os.path.join(TR, f'dessin_{f[1:]}.png') if f[0] == '*' else os.path.join(SRC, 'ecorces', f'{f}_{suf}.jpg')).convert('RGB').resize((1024, 1024))).astype(np.float32) / 255
            b = np.take(im, (np.arange(w) + int(u0 * 1024)) % 1024, axis=1)
            if suf == 'diff':
                g = b.mean(2, keepdims=True)
                b = (g + (b - g) * sat) * val * np.array(t, np.float32)
            cible[:, i * w:(i + 1) * w] = b
        info[nom] = [(i * w + 3) / L, ((i + 1) * w - 3) / L]
    for arr, nom, q in ((c, 'ecorces', 82), (m, 'ecorces_nor', 80)):
        Image.fromarray((arr.clip(0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(TR, nom + '.webp'), quality=q, method=6)
        print(nom, os.path.getsize(os.path.join(TR, nom + '.webp')) // 1000, 'ko')
    json.dump(info, open(os.path.join(TR, 'ecorces.json'), 'w'))


if __name__ == '__main__':
    if len(sys.argv) > 1:
        atlas(sys.argv[1])
    else:
        for a in ('coniferes', 'feuillus', 'sol', 'divers'):
            atlas(a)
        ecorces()
