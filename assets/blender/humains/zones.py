"""Zones du corps décrites dans l'espace du personnage de référence (décimètres, x = gauche du personnage, y haut, z devant)."""
import numpy as np

ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
TETE = np.array([0, 7.55, .5])

def azimut(p): return np.degrees(np.arctan2(np.abs(p[..., 0]), p[..., 2] - TETE[2]))
def ligne_cheveux(p, recul=0.):
    a = azimut(p); y = np.interp(a, [0, 22, 40, 52, 60, 66, 76, 82, 106, 116, 135, 180], [8.2, 8.18, 8.1, 7.95, 7.72, 7.42, 7.32, 7.66, 7.62, 7.2, 6.84, 6.72])
    return y + recul * np.interp(a, [0, 60, 80, 180], [.45, .25, 0, 0])
def cuir_chevelu(p, flou=.07, recul=0.): return ss(-flou, flou, p[..., 1] - ligne_cheveux(p, recul)) * (p[..., 1] > 6.55)
def barbe(p, flou=.07):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; a = azimut(p)
    haut = np.interp(a, [0, 8, 17, 30, 50, 63, 72, 78], [6.71, 6.71, 6.98, 6.9, 6.93, 7.1, 7.34, 7.4]); bas = np.interp(a, [0, 30, 60, 80], [6.3, 6.28, 6.45, 6.75])
    return ss(-flou, flou, haut - y) * ss(-flou * 1.6, flou * 1.6, y - bas) * ss(.45, .6, z) * ss(82, 76, a)
def moustache(p, flou=.025):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    return ss(.36, .28, x) * ss(-flou, flou, y - (6.925 - x * .12)) * ss(-flou, flou, np.interp(x, [0, .1, .2, .36], [7.04, 7.03, 7.05, 6.99]) - y) * (z > 1.2)
def maillot(p):
    """Sous-vêtement intégré, haut : maillot sans manches."""
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    # encolure en ovale vue de face : le bord des bretelles ne dépend plus de la pente de l'épaule, il reste lisse
    prof = .92 - .5 * ss(.55, -.15, z); enc = np.hypot(x / 1.02, np.clip(5.62 - y, 0, None) / prof) - 1
    bras = np.interp(y, [3.4, 4.2, 4.8, 6], [2.3, 1.95, 1.6, 1.5])
    return ss(-.07, .07, enc) * ss(-.07, .07, bras - x) * (y > .9) * (y < 6.3)
def calecon(p):
    x, y = np.abs(p[..., 0]), p[..., 1]
    return ss(-.07, .07, 1.42 - y) * ss(-.07, .07, y + 1.05) * (x < 2.4)
