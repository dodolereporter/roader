"""Textures propres au décor : cordage toronné, filet de pêche et planche d'affiches. Lancer : python3 textures.py (Pillow, numpy). Tout est dessiné ici."""
import json
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ICI = os.path.dirname(os.path.abspath(__file__)); D = os.path.abspath(os.path.join(ICI, '../../../apps/client/public/models/habillage/textures')); os.makedirs(D, exist_ok=True); N = 512; g = np.random.default_rng(5)
v, u = np.mgrid[0:N, 0:N] / N


def bruit(f, seed=0):
    r = np.random.default_rng(seed); o = np.zeros((N, N)); a = 1.
    while f <= N // 2:
        t = r.random((f, f)); im = np.array(Image.fromarray((np.pad(t, 2, 'wrap') * 255).astype(np.uint8)).resize((N * (f + 4) // f,) * 2, Image.BICUBIC), float) / 255; k = 2 * N // f; o += a * (im[k:k + N, k:k + N] - .5); a *= .55; f *= 2
    return o


def sauve(nom, h, c, r, force):
    """h : hauteur 0..1, c : gris, r : rugosité. Normales au format OpenGL."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * force; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * force; n = np.stack([-dx, -dy, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True)
    for s, im in (('c', np.repeat(np.clip(c, 0, 1)[..., None], 3, 2)), ('n', n * .5 + .5), ('r', np.repeat(np.clip(r, 0, 1)[..., None], 3, 2))): Image.fromarray((im * 255).astype(np.uint8)).save(os.path.join(D, f'{nom}_{s}.jpg'), quality=86)


# cordage : quatre torons en hélice, fibres fines dans le sens contraire. u autour, v le long
p = (u * 2 + v * 4) % 1; toron = np.sqrt(np.clip(1 - (2 * p - 1) ** 2, 0, 1)); fib = np.sin(2 * np.pi * (u * 34 - v * 26 + p * 3)) * .5 + .5; b = bruit(8, 1); h = toron * .85 + fib * .10 + b * .08
sauve('cordage', h, .30 + .45 * toron ** .8 + .14 * fib + b * .22, np.full_like(h, .95), 9)
# filet : mailles en losange entassées sur trois épaisseurs
h = np.zeros((N, N)); c = np.full((N, N), .10); wx, wy = bruit(4, 2) * .06, bruit(4, 3) * .06
for k, (n, z) in enumerate(((9, .35), (10, .65), (11, 1.))):
    a, e = (u + wx * (k + 1)) * n + k * .37, (v + wy * (k + 1)) * n + k * .21; d = np.minimum(np.abs((a + e) % 1 - .5), np.abs((a - e) % 1 - .5)); f = np.clip(1 - d / .11, 0, 1) ** .6; m = f > .05; h = np.where(m, z * (.6 + .4 * f), h); c = np.where(m, (.30 + .5 * z) * (.6 + .4 * f) + bruit(64, 9) * .1, c)
sauve('filet', h, c, np.full_like(h, .95), 6)

# planche d'affiches : textes neutres, aucune marque
S = 1024; im = Image.new('RGB', (S, S), '#d8ccb0'); d = ImageDraw.Draw(im); R = {}; P = '/usr/share/fonts/liberation/LiberationSans-%s.ttf'; F = lambda t, s='Bold': ImageFont.truetype(P % s, t)
def cadre(nom, x, y, w, h, fond): R[nom] = [round(q, 5) for q in ((x + 2) / S, 1 - (y + h - 2) / S, (x + w - 2) / S, 1 - (y + 2) / S)]; d.rectangle([x, y, x + w - 1, y + h - 1], fill=fond); return x, y, w, h
def texte(x, y, t, s, c, k='Bold', a='mm'): d.text((x, y), t, c, F(s, k), a)
def monts(x, y, w, h, cs, soleil='#e07b39'):
    d.ellipse([x + w * .52, y + h * .1, x + w * .82, y + h * .1 + w * .3], fill=soleil)
    for i, c in enumerate(cs): q = np.cumsum(g.normal(0, .09, 14)); q -= q.min(); q = q / max(q.max(), .1); d.polygon([(x, y + h)] + [(x + w * j / 13, y + h * (.95 - .22 * (len(cs) - i) / len(cs) - q[j] * .32)) for j in range(14)] + [(x + w, y + h)], fill=c)
x, y, w, h = cadre('aff_bac', 0, 0, 256, 362, '#efe2c4'); monts(x + 14, y + 14, w - 28, 230, ['#8fb0ad', '#4e7f7c', '#24524f'], '#d9552b'); texte(x + w / 2, y + 285, 'LE GRAND LAC', 27, '#24524f'); texte(x + w / 2, y + 320, 'Traversées tous les jours', 15, '#5a4a3a', 'Regular')
x, y, w, h = cadre('aff_bal', 256, 0, 256, 362, '#b8402c'); [d.ellipse([x + 20 + i * 38, y + 26 + (i % 2) * 10, x + 38 + i * 38, y + 44 + (i % 2) * 10], fill='#f4d58a') for i in range(6)]; texte(x + w / 2, y + 120, 'GRAND', 50, '#f6e8c8'); texte(x + w / 2, y + 175, 'BAL', 74, '#f6e8c8'); texte(x + w / 2, y + 250, 'Place du Village', 22, '#f6e8c8', 'Regular'); texte(x + w / 2, y + 310, 'SAMEDI', 34, '#f4d58a')
x, y, w, h = cadre('aff_col', 512, 0, 256, 362, '#20475a'); monts(x, y + 40, w, 250, ['#7fa3b0', '#466f80', '#183543'], '#f0c25a'); texte(x + w / 2, y + 30, 'LA ROUTE DES COLS', 21, '#f4ead2'); texte(x + w / 2, y + 325, 'Ouverte de juin à octobre', 15, '#f4ead2', 'Regular')
x, y, w, h = cadre('aff_avis', 768, 0, 256, 362, '#f3efe2'); texte(x + w / 2, y + 34, 'AVIS', 40, '#22252b'); [d.line([x + 26, y + 76 + i * 17, x + w - 26 - (i % 4 == 3) * 90, y + 76 + i * 17], fill='#6d6a63', width=4) for i in range(14)]; d.ellipse([x + 160, y + 306, x + 206, y + 352], outline='#8a3b6b', width=4)
x, y, w, h = cadre('journal', 0, 362, 300, 210, '#e4dfd0'); texte(x + w / 2, y + 22, 'L’ÉCHO DES ROUTES', 25, '#26241f'); d.line([x + 8, y + 40, x + w - 8, y + 40], fill='#26241f', width=2); d.rectangle([x + 10, y + 50, x + 140, y + 130], fill='#97938a'); monts(x + 10, y + 50, 130, 80, ['#6f6c66', '#4b4944'], '#c9c5ba'); [d.line([x + 10 + 145 * (i % 2), y + (140 if i % 2 == 0 else 52) + (i // 2) * 7, x + 140 + 145 * (i % 2), y + (140 if i % 2 == 0 else 52) + (i // 2) * 7], fill='#8b877c', width=2) for i in range(42) if (140 if i % 2 == 0 else 52) + (i // 2) * 7 < 204]
x, y, w, h = cadre('menu', 300, 362, 170, 210, '#26302b'); texte(x + w / 2, y + 26, 'Ardoise', 26, '#e9e4d4'); [texte(x + 14, y + 62 + i * 27, t, 16, '#cfd6c9', 'Regular', 'lm') for i, t in enumerate(('Soupe du jour', 'Truite du lac', 'Tarte aux noix', 'Café'))]; texte(x + w / 2, y + 185, 'Fermé l’hiver', 18, '#e9b45a')
x, y, w, h = cadre('carte', 470, 362, 298, 210, '#e9e0c2'); [d.line([(x + w * j / 9, y + h * (.15 + .17 * i) + 16 * np.sin(j * .9 + i)) for j in range(10)], fill=c, width=2) for i, c in enumerate(('#b9c89a', '#9db58a', '#b9c89a', '#cfc49a', '#9db58a'))]; d.polygon([(x + 60, y + 60), (x + 120, y + 45), (x + 150, y + 100), (x + 110, y + 170), (x + 70, y + 140)], fill='#8fb6c4'); d.line([(x + 10, y + 190), (x + 90, y + 180), (x + 160, y + 130), (x + 200, y + 60), (x + 290, y + 30)], fill='#c5432d', width=5); d.ellipse([x + 194, y + 54, x + 206, y + 66], fill='#22252b')
x, y, w, h = cadre('rue', 768, 362, 256, 100, '#24476b'); d.rounded_rectangle([x + 6, y + 6, x + w - 7, y + h - 7], 10, outline='#e9efe9', width=4); texte(x + w / 2, y + h / 2, 'RUE DU PORT', 31, '#f1f3ee')
x, y, w, h = cadre('danger', 768, 462, 256, 110, '#d9a521'); [d.polygon([(x + i * 46, y + h), (x + i * 46 + 23, y + h), (x + i * 46 + 63, y), (x + i * 46 + 40, y)], fill='#22252b') for i in range(-2, 7)]
x, y, w, h = cadre('cafe', 0, 572, 256, 128, '#8a3b23'); texte(x + w / 2, y + h / 2, 'CAFÉ', 72, '#f3e4c2')
x, y, w, h = cadre('epicerie', 256, 572, 256, 128, '#2d5f50'); texte(x + w / 2, y + h / 2, 'ÉPICERIE', 48, '#f3e4c2')
x, y, w, h = cadre('hotel', 512, 572, 256, 128, '#e9dcbb'); texte(x + w / 2, y + h / 2, 'CHAMBRES', 44, '#8a3b23')
x, y, w, h = cadre('peche', 768, 572, 256, 128, '#2f5d78'); texte(x + w / 2, y + 44, 'PÊCHE', 48, '#f3ecd8'); texte(x + w / 2, y + 95, 'appâts · glace', 24, '#f3ecd8', 'Regular')
x, y, w, h = cadre('poste', 0, 700, 128, 128, '#d6a32c'); d.polygon([(x + 20, y + 40), (x + 108, y + 40), (x + 108, y + 92), (x + 20, y + 92)], outline='#23407a', width=6); d.line([(x + 20, y + 40), (x + 64, y + 72), (x + 108, y + 40)], fill='#23407a', width=6)
x, y, w, h = cadre('livres_', 128, 700, 256, 128, '#4a3b2c'); q = x + 4
while q < x + w - 12: e = int(g.integers(9, 22)); t = int(g.integers(4, 30)); d.rectangle([q, y + t, q + e - 2, y + h], fill=['#9b3c2c', '#2f5d50', '#d3b36a', '#33507a', '#e4d9c0', '#6c4a6d', '#b9652c'][int(g.integers(7))]); d.line([q + 2, y + t + 12, q + e - 4, y + t + 12], fill='#e9dcb0', width=2); q += e
x, y, w, h = cadre('jauge', 384, 700, 128, 128, '#efe9da'); d.ellipse([x + 8, y + 8, x + 119, y + 119], outline='#22252b', width=5); [d.line([x + 64 + 42 * np.cos(a), y + 64 + 42 * np.sin(a), x + 64 + 52 * np.cos(a), y + 64 + 52 * np.sin(a)], fill='#22252b', width=3) for a in np.linspace(2.4, 7, 11)]; d.line([x + 64, y + 64, x + 98, y + 44], fill='#b3261e', width=5)
x, y, w, h = cadre('prix', 512, 700, 128, 128, '#1c1f22'); [texte(x + 64, y + 34 + i * 34, t, 28, '#e9e4d4') for i, t in enumerate(('012,4', '008,6', '1,45'))]
x, y, w, h = cadre('boites', 640, 700, 384, 128, '#c9a071'); d.rectangle([x, y + 54, x + w, y + 72], fill='#bb8f5c'); texte(x + 90, y + 30, 'FRAGILE', 34, '#7d3a26'); texte(x + 290, y + 100, '↑ HAUT ↑', 30, '#5b4631')
x, y, w, h = cadre('sardines', 0, 828, 256, 64, '#c33f2e'); texte(x + 128, y + 32, 'À LA CRIÉE', 34, '#f3e6c4')
x, y, w, h = cadre('marelle', 256, 828, 256, 64, '#b9b4a6')
x, y, w, h = cadre('garage_', 512, 828, 512, 64, '#e4d9c0'); texte(x + 256, y + 33, 'MÉCANIQUE · PNEUS · SOUDURE', 30, '#8a3b23')
a = np.asarray(im, float); a = a * (1 + .10 * np.array(Image.fromarray(((bruit(4, 7) + 1) * 90).astype(np.uint8)).resize((S, S)), float)[..., None] / 90 - .10) + g.normal(0, 3, (S, S, 1)); Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(D, 'affiches_c.jpg'), quality=88)
json.dump(R, open(os.path.join(ICI, 'affiches.json'), 'w'), indent=0)
print({k: os.path.getsize(os.path.join(D, k)) // 1024 for k in os.listdir(D)})
