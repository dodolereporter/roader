"""Écorces calculées, sans photo : bouleau, palmier, bois mort, peau de cactus. Python ordinaire, numpy et Pillow.

    VEG_SOURCES=... VEG_TRAVAIL=... python3 -I ecorces_dessin.py

Images de 1024 px répétables dans les deux sens, écrites dans <travail>/dessin_<nom>.png.
"""
import os
import numpy as np
from PIL import Image

TR, SRC = os.environ['VEG_TRAVAIL'], os.environ['VEG_SOURCES']
N = 1024


def bruit(g, fx, fy, octaves=4):
    """Bruit de valeurs répétable, étirable : fx, fy = nombre de mailles sur l'image."""
    r, out, amp, tot = np.random.default_rng(g), np.zeros((N, N), np.float32), 1.0, 0
    for _ in range(octaves):
        t = r.random((fy, fx), np.float32)
        y, x = np.arange(N) * fy / N, np.arange(N) * fx / N
        j, i = y.astype(int), x.astype(int)
        v, u = (y - j)[:, None], (x - i)[None]
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        c = lambda a, b: t[(j + a) % fy][:, (i + b) % fx]
        out += amp * ((c(0, 0) * (1 - u) + c(0, 1) * u) * (1 - v) + (c(1, 0) * (1 - u) + c(1, 1) * u) * v)
        tot += amp
        amp, fx, fy = amp * .5, min(N, fx * 2), min(N, fy * 2)
    return out / tot


def ecrire(nom, c):
    Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(TR, f'dessin_{nom}.png'))


def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mele(a, b, k):
    return a * (1 - k[..., None]) + np.array(b, np.float32) * k[..., None]


def photo(nom):
    im = np.asarray(Image.open(os.path.join(SRC, 'ecorces', nom + '_diff.jpg')).convert('RGB').resize((N, N))).astype(np.float32) / 255
    return im


def bouleau():
    fond = np.array((.80, .775, .72), np.float32) * (.86 + .22 * bruit(1, 5, 9))[..., None] * (.93 + .12 * bruit(2, 6, 160, 3))[..., None]
    fond = mele(fond, (.66, .50, .38), lisse(.60, .80, bruit(3, 4, 14)) * .55)      # pellicules rosées
    k = np.zeros((N, N), np.float32)
    r = np.random.default_rng(5)
    Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
    ec = lambda a, b: np.abs((a - b + N / 2) % N - N / 2)
    for _ in range(210):                                                             # lenticelles : tirets couchés
        x, y, l, h = r.random() * N, r.random() * N, r.uniform(14, 90), r.uniform(1.4, 4.2)
        k = np.maximum(k, np.clip(1.25 - np.sqrt((ec(X, x) / l) ** 2 + (ec(Y, y + 3 * np.sin(X / 23)) / h) ** 2), 0, 1) * r.uniform(.5, 1))
    c = mele(fond, (.17, .15, .13), np.clip(k * 1.6, 0, 1))
    t = np.zeros((N, N), np.float32)
    for _ in range(9):                                                               # cicatrices de branches : losanges noirs crevassés
        x, y, l, h = r.random() * N, r.random() * N, r.uniform(45, 120), r.uniform(26, 60)
        t = np.maximum(t, 1.2 - (ec(X, x) / l + ec(Y, y) / h))
    t = lisse(.15, .55, t + (bruit(8, 24, 40) - .5) * 1.1)
    ecrire('bouleau', mele(c, (.10, .092, .085), t * .92) * (.90 + .2 * bruit(9, 90, 90, 2))[..., None])


def palmier():
    """Bagues : bases de palmes coupées, en losanges serrés, fibre brune entre elles."""
    Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N
    o = (bruit(11, 8, 8) - .5) * .22
    a, b = X * 5 + Y * 5 + o, X * 5 - Y * 5 - o
    fa, fb = a - np.floor(a), b - np.floor(b)
    haut = (1 - fa + fb) / 2                                                         # 0 au bas de l'écaille, 1 à sa pointe
    bord = np.minimum(np.minimum(fa, 1 - fa), np.minimum(fb, 1 - fb))
    fib = bruit(12, 130, 9, 4)
    ec = lisse(.02, .13, bord + (bruit(13, 40, 40) - .5) * .10)
    c = np.array((.385, .325, .25), np.float32) * (.60 + .80 * fib)[..., None] * (.52 + .75 * haut)[..., None]
    c = mele(c, (.13, .10, .07), (1 - ec) * .85)
    ecrire('palmier', c * (.85 + .3 * bruit(14, 7, 7))[..., None])


def mort():
    f, g = bruit(21, 90, 5, 5), bruit(22, 14, 3, 4)
    b = photo('chinese_cedar_bark').mean(2)
    b = b / b.mean()
    c = np.array((.50, .475, .44), np.float32) * (.52 + .85 * f)[..., None] * (.70 + .30 * b)[..., None]
    fente = lisse(.655, .72, bruit(23, 46, 3, 4))
    c = mele(c, (.14, .12, .10), fente * .85)
    ecrire('mort', mele(c, (.34, .235, .16), lisse(.60, .72, g) * .55))


def cactus():
    """Une côte par largeur d'image : arête claire garnie d'aréoles et d'épines, creux sombre."""
    Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N
    d = np.abs(X - .5) * 2
    c = np.array((.285, .345, .215), np.float32) * (1.10 - .62 * lisse(.25, 1, d))[..., None] * (.86 + .28 * bruit(31, 9, 9))[..., None]
    c = mele(c, (.40, .36, .25), lisse(.62, .80, bruit(32, 5, 7)) * .35)
    n, r = 14, np.random.default_rng(33)
    fy = (Y * n) % 1 - .5
    a = np.exp(-((d / .13) ** 2 + (fy / .17) ** 2) * 1.2)
    c = mele(c, (.74, .68, .54), np.clip(a * 1.3, 0, 1))
    ep = np.zeros((N, N), np.float32)
    for k in range(n):
        for _ in range(8):
            an, l, y0 = r.uniform(0, 6.283), r.uniform(.12, .36), (k + .5) / n
            for t in np.linspace(0, 1, 160):
                px, py = int((.5 + np.cos(an) * l * t) * N) % N, int((y0 + np.sin(an) * l * t * .22) * N) % N
                ep[py:py + 3, max(0, px - 3):px + 3] = np.maximum(ep[py:py + 3, max(0, px - 3):px + 3], 1 - .3 * t)
    ecrire('cactus', mele(c, (.86, .80, .66), ep * .9))


if __name__ == '__main__':
    bouleau()
    palmier()
    mort()
    cactus()
