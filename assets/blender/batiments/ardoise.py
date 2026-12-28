"""Retouche de l'ardoise (roof_slates_03) pour qu'elle se répète sans bandes : la photo commence par un rang de faîtage et son relief dérive du haut
vers le bas, ce qui éclairait chaque carreau de 2 m en dégradé. Lancer seul : python3 -I assets/blender/batiments/ardoise.py  (sources déjà en cache)."""
import os

import numpy as np
from PIL import Image

RANG = 1024 / 29  # hauteur d'un rang d'ardoises, en pixels


def flou(a, s):
    """Moyenne gaussienne d'une image qui se répète."""
    n, m = a.shape[:2]; k = np.exp(-2 * (np.pi * s) ** 2 * (np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(m)[None] ** 2))
    return np.stack([np.fft.irfft2(np.fft.rfft2(a[..., c]) * k, (n, m)) for c in range(a.shape[2])], 2)


def sans_bandes(a, relief=False):
    """a : 0 à 1. Le rang de faîtage cède la place à deux rangs courants, puis les grandes variations disparaissent."""
    n = a.shape[0]; e = n / 1024; a = a.copy(); a[:round(68 * e)] = a[round(320 * e):round(320 * e) + round(68 * e)]
    y, h, x, w = (round(v * e) for v in (103, 71, 150, 90)); a[y:y + h, x:x + w] = a[y + round(6 * RANG * e):y + round(6 * RANG * e) + h, x:x + w]  # ardoise cassée, trop reconnaissable
    if relief: a[..., :2] = .5 + a[..., :2] - flou(a[..., :2], 34 * e)
    else: b = flou(a, 60 * e); a = a * (1 + .9 * (b.mean((0, 1)) / b - 1))
    return np.clip(a, 0, 1)


if __name__ == '__main__':
    ici = os.path.dirname(os.path.abspath(__file__)); src = os.path.expanduser('~/.cache/roader-travail/batiments/sources/roof_slates_03_%s.jpg'); des = os.path.join(ici, '../../../apps/client/public/models/batiments/textures/ardoise_%s.jpg')
    lit = lambda k, n: np.asarray(Image.open(src % k).convert('RGB').resize((n, n), Image.LANCZOS), np.float32) / 255
    c = sans_bandes(np.clip(lit('d', 1024) * lit('a', 1024)[..., :1] ** .8, 0, 1)); n = lit('n', 512); r = lit('a', 512)[..., 1]; m = sans_bandes(np.stack([n[..., 0], 1 - n[..., 1], r], 2), True)
    Image.fromarray((c * 255).astype(np.uint8)).save(des % 'c', quality=86); Image.fromarray((m * 255).astype(np.uint8)).save(des % 'n', quality=88, subsampling=0)
