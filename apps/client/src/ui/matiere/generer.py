"""Fabrique les matières de l'interface (toile, papier, kraft, tôle), raccordables bord à bord. Aucune image extérieure.
Usage : python3 generer.py   (demande numpy et Pillow)"""
import os
import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(17)
def flou(a, sx, sy=None):
    """Flou gaussien périodique, par Fourier : la matière se raccorde toute seule."""
    sy = sx if sy is None else sy; h, w = a.shape; fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None]
    return np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * np.pi**2 * ((fx * sx)**2 + (fy * sy)**2))))
def norme(a): a = a - a.mean(); return a / (a.std() + 1e-9)
def bruit(n, sx, sy=None): return norme(flou(R.standard_normal((n, n)), sx, sy))
def sortir(nom, l, teinte, q=82):
    Image.fromarray(np.clip(np.array(teinte)[None, None] * (1 + l[..., None]), 0, 255).astype('uint8')).save(os.path.join(ICI, nom), quality=q, method=6)

# toile de pochette : armure croisée, fils irréguliers, usure en nuages
n = 256; y, x = np.mgrid[0:n, 0:n]; p = 4; dessus = ((x // p + y // p) % 2 == 0)
fil = np.where(dessus, np.sin(np.pi * ((y % p) + .5) / p), np.sin(np.pi * ((x % p) + .5) / p)) - .6
epais = np.where(dessus, bruit(n, 9, .7), bruit(n, .7, 9))
sortir('toile.webp', fil * .3 + epais * .06 + bruit(n, 28) * .04, (21, 56, 53))
# papier : fibres couchées, grain, taches de thé très pâles
n = 512; fibres = bruit(n, 5, .6) + bruit(n, .6, 6) * .7; taches = np.clip(bruit(n, 34) - 1.1, 0, 2)
sortir('papier.webp', fibres * .012 + bruit(n, .6) * .01 + bruit(n, 46) * .016 - taches * .035, (240, 227, 196), 78)
# kraft et carton du dos : grain plus gros, brins sombres
n = 256; brins = np.clip(bruit(n, 4, .5) - 2.1, 0, 2) + np.clip(bruit(n, .5, 4) - 2.1, 0, 2)
sortir('kraft.webp', bruit(n, 1) * .04 + bruit(n, 20) * .03 - brins * .16, (176, 137, 92))
# tôle peinte du poste : peau d'orange et micro-rayures
rayures = np.clip(bruit(n, 26, .4) - 2.2, 0, 2)
sortir('tole.webp', bruit(n, 1.6) * .05 + bruit(n, 30) * .04 + rayures * .28, (45, 56, 54))
