"""Masques d'usure partagés par tous les véhicules : apps/client/public/models/garage/textures/.

masques.png (1024², répétable, linéaire) : R délavage et taches larges, V poussière et grain, B écaille puis rouille.
relief_nor.png (512², répétable) : normale fine (peau d'orange, grain de fonderie, cuir) à mêler faiblement.
Usage : python3 masques.py   (Python système : numpy et Pillow)
"""
import os
import numpy as np
from PIL import Image

D = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../apps/client/public/models/garage/textures'))


def bruit(n, p, g):
    """Bruit de gradient périodique, p périodes sur n pixels."""
    a = g.random((p, p)) * 2 * np.pi
    gx, gy = np.cos(a), np.sin(a)
    t = np.arange(n) * p / n
    i = t.astype(int)
    f = t - i
    X, Y = np.meshgrid(i, i, indexing='ij')
    fx, fy = np.meshgrid(f, f, indexing='ij')
    u, v = (q * q * q * (q * (q * 6 - 15) + 10) for q in (fx, fy))

    def c(dx, dy):
        x, y = (X + dx) % p, (Y + dy) % p
        return gx[x, y] * (fx - dx) + gy[x, y] * (fy - dy)
    return (c(0, 0) * (1 - u) + c(1, 0) * u) * (1 - v) + (c(0, 1) * (1 - u) + c(1, 1) * u) * v


def fbm(n, p, o, g, k=0.5):
    s, a = 0, 1
    for _ in range(o):
        s = s + a * bruit(n, p, g)
        a *= k
        p *= 2
    return s


def egal(x):
    """Répartition uniforme de 0 à 1 : les seuils correspondent alors à des surfaces."""
    r = np.empty(x.size)
    r[np.argsort(x.ravel())] = np.linspace(0, 1, x.size)
    return r.reshape(x.shape)


def deformer(x, dx, dy, k):
    n = len(x)
    i, j = np.meshgrid(np.arange(n), np.arange(n), indexing='ij')
    return x[(i + dx * k).astype(int) % n, (j + dy * k).astype(int) % n]


if __name__ == '__main__':
    os.makedirs(D, exist_ok=True)
    g = np.random.default_rng(11)
    N = 1024
    dx, dy = fbm(N, 6, 5, g), fbm(N, 6, 5, g)
    r = egal(deformer(fbm(N, 3, 6, g), dx, dy, 60))
    v = egal(fbm(N, 14, 6, g, 0.72))
    # écaille : îlots à bord déchiqueté, avec éclats isolés
    gros = deformer(fbm(N, 5, 7, g, 0.58), dx, dy, 45)
    eclats = np.clip(deformer(fbm(N, 34, 4, g), dy, dx, 14) - 0.42, 0, None) * 1.6
    b = egal(gros + eclats) ** 1.6
    Image.fromarray((np.stack([r, v, b], 2) * 255).astype(np.uint8)).save(os.path.join(D, 'masques.png'), optimize=True)
    n = 512
    h = fbm(n, 20, 5, g, 0.7)
    gx, gy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)
    q = np.stack([-gx * 5, -gy * 5, np.ones_like(h)], 2)
    q /= np.linalg.norm(q, axis=2, keepdims=True)
    Image.fromarray(((q * 0.5 + 0.5) * 255).astype(np.uint8)).save(os.path.join(D, 'relief_nor.png'), optimize=True)
