"""Textures partagées du catalogue. Lancer : python3 textures.py DOSSIER_POLYHAVEN
Écrit apps/client/public/models/catalogue/textures/*.jpg et la table des imprimés imprimes.json (à côté de ce script)."""
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.abspath(os.path.join(ICI, '../../../apps/client/public/models/catalogue/textures'))
N = 512
# nom : (source, quart de tour pour mettre le fil du bois selon U)
SETS = {'chene': ('oak_veneer_01', 1), 'noyer': ('walnut_veneer_02', 0), 'velours': ('ribbed_corduroy', 0), 'lin': ('rough_linen', 0),
        'laine': ('poly_wool_herringbone', 0), 'cuir': ('brown_leather', 0), 'fleuri': ('floral_jacquard', 0), 'carreaux': ('gingham_check', 0), 'eponge': ('terry_cloth', 0),
        'ras': ('velour_velvet', 0), 'jute': ('hessian_230', 0), 'rouille': ('rust_coarse_01', 0), 'pierre': ('worn_rock_natural_01', 0), 'ciment': ('granular_concrete', 0),
        'peinture': ('green_metal_rust', 0), 'vieux': ('wood_table_worn', 0)}
# série commune chargée par le jeu : une couche par matière, dans cet ordre (le même que COUCHES dans render/entities/etoffes.ts)
COUCHES = ['chene', 'noyer', 'velours', 'lin', 'laine', 'cuir', 'fleuri', 'carreaux', 'eponge', 'ras', 'rouille', 'jute', 'patine', 'maille', 'tresse', 'grain', 'pierre', 'ciment', 'peinture', 'vieux']


def sauve(a, nom, q=84):
    Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8)).save(os.path.join(SORTIE, nom + '.jpg'), quality=q, optimize=True, subsampling=0 if nom.endswith('_n') else 2)


def normale(h, force):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * force; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * force
    v = np.stack([-dx, dy, np.ones_like(h)], -1); return v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5


def bruit(n, octaves, graine, sx=1, sy=1):
    r = np.random.default_rng(graine); out = np.zeros((n, n)); amp = 1; tot = 0
    for o in octaves:
        fx, fy = max(1, int(o * sx)), max(1, int(o * sy)); g = r.random((fy, fx)); x, y = np.arange(n) * fx / n, np.arange(n) * fy / n
        x0, y0 = x.astype(int), y.astype(int); u, v = x - x0, y - y0; u, v = u * u * (3 - 2 * u), (v * v * (3 - 2 * v))[:, None]
        a, b, c, d = g[y0 % fy][:, x0 % fx], g[y0 % fy][:, (x0 + 1) % fx], g[(y0 + 1) % fy][:, x0 % fx], g[(y0 + 1) % fy][:, (x0 + 1) % fx]
        out += amp * ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v); tot += amp; amp *= .55
    return out / tot


def matieres(src):
    for nom, (s, tour) in SETS.items():
        c, n, r = (np.asarray(Image.open(os.path.join(src, f'{s}_{k}.jpg')).convert('RGB').resize((N, N), Image.LANCZOS)).astype(float) / 255 for k in ('diff', 'nor', 'rug'))
        if tour:
            c, r, n = np.rot90(c).copy(), np.rot90(r).copy(), np.rot90(n).copy(); x, y = n[..., 0].copy(), n[..., 1].copy(); n[..., 0], n[..., 1] = 1 - y, x
        # teinte neutre : la couleur vient du matériau
        if nom == 'carreaux': g = c.mean(-1); c = np.repeat(((g - g.min()) / (g.max() - g.min()) * .72 + .28)[..., None], 3, 2)
        elif nom == 'peinture':  # la rouille des éclats se reconnaît à sa teinte : elle devient un creux sombre, que le jeu colore en rouille
            l = (c ** 2.2).mean(-1); l = np.clip(l / np.percentile(l, 50) * .78, .5, 1); ec = np.clip((c[..., 0] - c[..., 1] * 1.02 + .03) * 14, 0, 1); c = np.repeat((l * (1 - ec) + .10 * ec)[..., None], 3, 2) ** (1 / 2.2)
        else:
            l = c ** 2.2; l = l / l.mean((0, 1)); l /= np.percentile(l, 98); l = l if nom in ('chene', 'noyer') else np.repeat(l.mean(-1)[..., None], 3, 2); k = {'vieux': .5, 'eponge': .5}.get(nom, 0); c = (np.clip(l, 0, 1) * (1 - k) + k) ** (1 / 2.2)
        sauve(c, nom + '_c'); sauve(n, nom + '_n'); g = r.mean(-1); g = np.clip(.80 + (g - g.mean()) * 2.5 + (.2 * ec if nom == 'peinture' else 0), 0, 1) if nom == 'peinture' else g; sauve(np.stack([np.ones_like(g), g, np.zeros_like(g)], -1), nom + '_r', 78)
    y, x = np.mgrid[0:N, 0:N] / N
    # peinture et métal marqués par l'usage : voile, rayures fines, piqûres
    r = random.Random(5); im = Image.new('L', (N * 2, N * 2), 0); d = ImageDraw.Draw(im)
    for _ in range(120):
        a, b, l, t = r.random() * N * 2, r.random() * N * 2, r.random() ** 3 * 260 + 14, r.gauss(0, .5); v = r.randint(40, 170)
        for ox in (-2 * N, 0, 2 * N):
            for oy in (-2 * N, 0, 2 * N): d.line([(a + ox, b + oy), (a + ox + l * math.cos(t), b + oy + l * math.sin(t))], fill=v, width=r.choice((1, 1, 2)))
    ray = np.asarray(im.resize((N, N), Image.LANCZOS)) / 255.; voile = bruit(N, [3, 7, 15, 40], 2); piq = np.clip((bruit(N, [150, 240], 8) - .90) * 9, 0, 1)
    sauve(np.repeat(np.clip(.90 + .14 * (voile - .5) - .07 * ray - .12 * piq + .05 * (bruit(N, [1, 2, 4], 12) - .5), 0, 1)[..., None], 3, 2), 'patine_c')
    sauve(normale(bruit(N, [90, 200], 3) * .10 - ray * .25 - piq * .15, 1.0), 'patine_n'); g = np.clip(.62 + .55 * (voile - .45) + .30 * ray + .15 * piq, 0, 1); sauve(np.stack([np.ones_like(g), g, np.ones_like(g)], -1), 'patine_r', 78)
    # maille épaisse en torsades
    u = (x * 6) % 1 - .5; k = (y * 12 + np.abs(u) * 1.2) % 1 - .5; h = np.sqrt(np.clip(1 - (k * 2.05) ** 2, 0, 1)) * np.sqrt(np.clip(1 - ((np.abs(u) - .25) * 4.1) ** 2, 0, 1)); fil = bruit(N, [120, 220], 4)
    sauve(np.repeat(np.clip(.40 + .55 * h + .14 * (fil - .5), 0, 1)[..., None], 3, 2), 'maille_c'); sauve(normale(h * 1.0 + fil * .12, 5), 'maille_n'); sauve(np.stack([h * .6 + .4, np.full_like(h, .95), h * 0], -1), 'maille_r', 70)
    # rotin et paille tressés
    p, q = x * 8, y * 8; c = (np.floor(p) + np.floor(q)) % 2; brin = lambda s: .75 + .25 * np.abs(np.sin(math.pi * s * 4)); H = np.where(c > .5, np.sin(math.pi * (p % 1)) ** .5 * brin(q), np.sin(math.pi * (q % 1)) ** .5 * brin(p))
    sauve(np.repeat(np.clip(.34 + .62 * H + .12 * (bruit(N, [30, 90], 6) - .5), 0, 1)[..., None], 3, 2), 'tresse_c'); sauve(normale(H, 5), 'tresse_n'); sauve(np.stack([H * .5 + .5, np.full_like(H, .8), H * 0], -1), 'tresse_r', 70)
    g = bruit(N, [8, 30, 100, 200], 9); sauve(np.repeat(np.clip(.78 + .4 * (g - .5), 0, 1)[..., None], 3, 2), 'grain_c'); sauve(normale(g, 3), 'grain_n'); sauve(np.stack([np.ones_like(g), np.clip(.7 + .5 * (g - .5), 0, 1), np.ones_like(g)], -1), 'grain_r', 70)


def paquets():
    """Une image grise de 1024 par matière : clarté (racine), rugosité / relief x, relief y. Le jeu la redécoupe en une couche RVBA de 512."""
    for nom in COUCHES:
        c, n, r = (np.asarray(Image.open(os.path.join(SORTIE, f'{nom}_{k}.jpg')).convert('RGB')).astype(float) / 255 for k in 'cnr')
        l = np.sqrt((c ** 2.2) @ (.3, .55, .15)); x, y = n[..., 0], n[..., 1]
        if nom == 'velours': x, y = (np.clip((v - .5) * 1.8 + .5, 0, 1) for v in (x, y))
        rug = np.clip(r[..., 1] * (1.35 if nom in ('patine', 'grain') else 1.2) / 2, 0, 1)
        Image.fromarray(np.clip(np.block([[l, rug], [x, y]]) * 255 + .5, 0, 255).astype(np.uint8), 'L').save(os.path.join(SORTIE, nom + '_p.jpg'), quality=86, optimize=True)


# ------------------------------------------------------------------ imprimés
VERT, NUIT, CREME, ORANGE, OCRE, ROUGE, BRUN, ENCRE = '#1f5a50', '#17332f', '#ecdcba', '#d8562a', '#dd9c30', '#b8402a', '#6a4327', '#2b2622'
F = '/usr/share/fonts/liberation/LiberationS%s.ttf'
def police(t, style='ans-Bold'): return ImageFont.truetype(F % style, int(t))
def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def neuf(w, h, fond, k=2): im = Image.new('RGB', (w * k, h * k), fond); return im, ImageDraw.Draw(im), w * k, h * k


def titre(d, x, y, s, t, coul, style='ans-Bold', esp=0):
    f = police(t, style); L = sum(d.textlength(c, f) + esp for c in s) - esp; x -= L / 2
    for c in s: d.text((x, y), c, coul, f, anchor='lm'); x += d.textlength(c, f) + esp


def crete(n, graine, rug=.55, base=.5, amp=.3):
    r = np.random.default_rng(graine); p = np.array([r.random(), r.random()])
    k = 1.
    while len(p) < n: m = (p[1:] + p[:-1]) / 2 + (r.random(len(p) - 1) - .5) * k; q = np.empty(len(p) * 2 - 1); q[::2] = p; q[1::2] = m; p = q; k *= rug
    p = p[:n]; p = (p - p.min()) / (np.ptp(p) + 1e-9); return base + (p - .5) * amp


def paysage(w, h, sorte, g):
    """Photo de voyage : ciel dégradé, plans de montagnes dans la brume, eau, route ou village."""
    k = 2; W, H = w * k, h * k; y = np.linspace(0, 1, H)[:, None]; r = np.random.default_rng(g)
    P = {'lac': ('#6d86b8', '#f0a878', '#31506a'), 'route': ('#8fb2d0', '#dfe6e0', '#4d6d4a'), 'village': ('#48568c', '#e88c62', '#28405a'), 'soir': ('#2f3d70', '#f2923e', '#3b3040'), 'mer': ('#79aacb', '#dcebec', '#2b6f86'), 'neige': ('#5f8fc4', '#dbe7f0', '#7f97ad')}[sorte]
    a, b, c = (np.array(rgb(v)) / 255. for v in P); t = np.clip(y / .6, 0, 1) ** 1.3; im = np.repeat((a * (1 - t) + b * t)[:, None], W, 1)
    nu = bruit(1024, [3, 6, 14, 30], g, 1, 4)[:H, :W] if H <= 1024 and W <= 1024 else 0; im = im + np.clip(nu - .52, 0, 1)[..., None] * (1 - t)[:, None] * 1.6
    yy = np.arange(H)[:, None] / H; tx = bruit(1024, [12, 30, 70, 150], g + 5)[:H, :W]
    for i in range(4):
        cr = crete(W, g * 7 + i, .52, .42 + .07 * i, .30 - .055 * i); m = yy > cr[None]; f = i / 3; col = (b * .55 + c * .45) * (1 - f) + c * f * .8; lis = np.convolve(np.pad(cr, 12, mode='edge'), np.ones(25) / 25, 'valid'); ombre = np.gradient(lis)[None] * 40 * np.exp(-(yy - cr[None]).clip(0) * 9) + (np.roll(tx, 5, 1) - tx) * 2.2
        teinte = col[None, None] * (.75 + .6 * tx[..., None] * (.3 + .7 * f)) * (1 + np.clip(ombre, -.35, .35))[..., None]
        if sorte in ('neige', 'route') and i < 2: teinte = np.where(((yy - cr[None]) < .10 * tx)[..., None], np.array([.93, .95, .98]) * (.8 + .3 * tx[..., None]), teinte)
        im = np.where(m[..., None], teinte, im)
    if sorte in ('lac', 'village', 'mer'):
        s = int(H * .66); n = H - s; ref = im[s - n:s][::-1] * .72 + a * .1; dec = (np.sin(np.arange(n) * 1.9) * np.arange(n) * .03).astype(int)
        im[s:] = np.stack([np.roll(ref[j], dec[j], 0) for j in range(n)]) * (.9 + .25 * bruit(1024, [8, 30], g + 3, .3, 5)[:n, :W, None])
    im = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im); R = random.Random(g)
    if sorte == 'route':
        for j in range(int(H * .62), H): v = (j / H - .62) / .38; x = W * (.55 + .16 * math.sin(v * 5) * (1 - v)); l = W * (.012 + .32 * v ** 1.5); d.line([(x - l, j), (x + l, j)], (104, 100, 96)); (j // max(1, int(4 + 26 * v))) % 2 or d.line([(x - l * .04, j), (x + l * .04, j)], (225, 218, 200))
    if sorte == 'village':
        for i in range(34):
            x, l = W * (.18 + .6 * R.random()), W * R.uniform(.022, .042); b0 = H * (.66 - .1 * R.random() * (1 - abs(x / W - .48) * 2)); t = l * R.uniform(.7, 1.3); d.rectangle([x, b0 - t, x + l, b0], (206 - R.randint(0, 40), 170, 132)); d.polygon([(x - l * .1, b0 - t), (x + l * .5, b0 - t - l * .35), (x + l * 1.1, b0 - t)], (150, 74, 48))
            for q in range(2): d.rectangle([x + l * (.2 + .4 * q), b0 - t * .6, x + l * (.33 + .4 * q), b0 - t * .35], (255, 214, 130) if R.random() < .7 else (60, 50, 50))
        x = W * .5; d.rectangle([x, H * .43, x + W * .03, H * .62], (214, 180, 142)); d.polygon([(x - 3, H * .43), (x + W * .015, H * .36), (x + W * .03 + 3, H * .43)], (140, 70, 46))
    if sorte in ('soir', 'mer'): d.ellipse([W * .56, H * .36, W * .64, H * .36 + W * .08], (255, 232, 180))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(.8))).astype(float); xx = np.linspace(-1, 1, W)[None]; vig = 1 - .28 * (xx ** 2 + (yy * 2 - 1) ** 2) / 2
    a = a * vig[..., None] * np.array([1.04, .99, .90]) + 7 + r.normal(0, 4, a.shape); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)


def sommets(d, x, y, w, h, fond=None, bandes=True, vert=VERT):
    if fond: d.rectangle([x, y, x + w, y + h], fond)
    base = y + h * (.74 if bandes else 1); R = min(w * .33, h * .36); cx = x + w * .5; cy = y + h * .36; d.ellipse([cx - R, cy - R, cx + R, cy + R], ORANGE)
    pts = [(0, .44), (.10, .33), (.17, .40), (.30, .18), (.39, .33), (.47, .26), (.62, .06), (.74, .30), (.81, .24), (1, .46)]; Y = lambda t: y + h * (.30 + t * .75)
    d.polygon([(x, base)] + [(x + w * a, Y(b)) for a, b in pts] + [(x + w, base)], vert)
    for i, s in ((3, .055), (6, .075)):
        a, b = pts[i]; X, Z = x + w * a, Y(b); q = s * w; hh = h * .75; gp = (pts[i][1] - pts[i - 1][1]) / (pts[i][0] - pts[i - 1][0]); dp = (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0])
        d.polygon([(X, Z), (X - q, Z - gp * s * hh), (X - q * .5, Z + .045 * h), (X - q * .15, Z + .10 * h), (X + q * .2, Z + .05 * h), (X + q * .55, Z + .09 * h), (X + q, Z + dp * s * hh)], CREME)
    if bandes:
        for i, c in enumerate((CREME, ORANGE, CREME, OCRE, CREME, VERT)): e = h * .26; d.rectangle([x, base + e * (.02 + i * .16), x + w, base + e * (.02 + (i + 1) * .16)], c)


def vieillir(im, g, force=1.):
    """Jaunissement, taches, plis et grain."""
    a = np.asarray(im).astype(float); h, w = a.shape[:2]; n = 1024; t = bruit(n, [2, 5, 12, 40], g); t = np.asarray(Image.fromarray(t).resize((w, h))); r = np.random.default_rng(g)
    yy, xx = np.mgrid[0:h, 0:w]; b = np.minimum(np.minimum(xx, w - xx) / w, np.minimum(yy, h - yy) / h); a *= (1 - force * .13 * np.exp(-b * 22) - force * .20 * (t - .45))[..., None] * np.array([1, .985, .94]); return Image.fromarray(np.clip(a + r.normal(0, 2.6, (h, w, 1)), 0, 255).astype(np.uint8))


def carte_routiere(w, h):
    im, d, W, H = neuf(w, h, '#e9e3c4'); n = 1024; z = bruit(n, [2, 4, 9, 18, 40], 31); z = np.asarray(Image.fromarray(z).resize((W, H), Image.BICUBIC)); gy, gx = np.gradient(z); om = np.clip((gx * .8 + gy * .6) * 260, -.5, .5)
    c0, c1, c2 = np.array([206, 220, 170.]), np.array([238, 230, 200.]), np.array([214, 196, 160.]); t = np.clip((z - .3) / .4, 0, 1)[..., None]; a = np.where(t < .5, c0 * (1 - 2 * t) + c1 * 2 * t, c1 * (2 - 2 * t) + c2 * (2 * t - 1)) * (1 - .34 * om)[..., None]
    a = np.where((z < .36)[..., None], np.array([150, 194, 208.]), a); lv = (z * 26) % 1; a = np.where(((lv < .055) & (z > .36))[..., None], a * .84, a); im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); R = random.Random(4)
    def route(p0, p1, c, l, g, bord=None):
        cr = crete(200, g, .5, 0, .34); P = []
        for i in range(200): s = i / 199; e = math.sin(math.pi * s); x = p0[0] + (p1[0] - p0[0]) * s; y = p0[1] + (p1[1] - p0[1]) * s; dx, dy = p1[0] - p0[0], p1[1] - p0[1]; P.append(((x - dy * cr[i] * e) * W, (y + dx * cr[i] * e) * H))
        if bord: d.line(P, bord, l + 4, joint='curve')
        d.line(P, c, l, joint='curve'); return P
    for i in range(16): route((R.random(), R.random()), (R.random(), R.random()), '#f7f3e4', 4, 40 + i, '#a59c84')
    for i in range(6): route((R.random(), 0 if i % 2 else 1), (R.random(), R.random()), '#efc65a', 6, 70 + i, '#9a8450')
    for i in range(5): route((R.random(), R.random()), (R.random(), R.random()), '#7fb2c8', 4, 90 + i)
    P = route((.10, .84), (.86, .14), '#c8281e', 11, 15); [d.ellipse([x - 13, y - 13, x + 13, y + 13], None, '#c8281e', 5) for x, y in (P[0], P[90], P[-1])]
    # aucun nom de lieu : les bourgs du continent sont générés ; numéros de routes, altitudes et services suffisent
    noms = '1 482,D 14,camping,612,N 7,gué,D 221,1 907,bac,N 12,384,refuge,D 58,phare,2 118,source,D 9,garage'.split(',')
    for i, s in enumerate(noms): x, y = W * (.07 + .86 * ((i * .381) % 1)), H * (.06 + .88 * ((i * .617) % 1)); q = 5 + i % 3 * 2; d.ellipse([x - q, y - q, x + q, y + q], '#fbf7ea', '#40382c', 2); d.text((x + 12, y - 12), s, '#3a332a', police(20 + i % 3 * 6, 'erif-Italic' if i % 4 == 1 else 'ans-Regular'))
    for i in range(1, 6): d.line([(W * i / 6, 0), (W * i / 6, H)], '#8d9aa0', 1)
    for i in range(1, 4): d.line([(0, H * i / 4), (W, H * i / 4)], '#8d9aa0', 1)
    d.rectangle([W * .77, H * .80, W * .98, H * .97], '#f4eed8', '#514a3c', 3); titre(d, W * .875, H * .845, 'CARTE ROUTIÈRE', 22, ENCRE); [d.rectangle([W * (.80 + .037 * i), H * .905, W * (.837 + .037 * i), H * .918], ENCRE if i % 2 else '#fff', ENCRE) for i in range(4)]; titre(d, W * .875, H * .942, '0      2      4 km', 18, ENCRE, 'ans-Regular')
    a = np.asarray(im).astype(float); X = np.linspace(0, 1, W)
    for i in range(1, 6): a *= (1 - .15 * np.exp(-((X - i / 6) * W / 5) ** 2) + .05 * np.exp(-((X - i / 6 - .006) * W / 9) ** 2))[None, :, None]
    Yv = np.linspace(0, 1, H); a *= (1 - .15 * np.exp(-((Yv - .5) * H / 5) ** 2))[:, None, None]; return vieillir(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), 3, .6)


def affiche(w, h, sorte):
    im, d, W, H = neuf(w, h, CREME); m = W * .06
    if sorte == 0: sommets(d, m, m, W - 2 * m, H * .80); titre(d, W / 2, H * .915, 'LE GRAND COL', W * .085, VERT, esp=W * .008)
    if sorte == 1:
        d.rectangle([m, m, W - m, H * .84], '#e9a35a'); [d.rectangle([m, m + i * H * .05, W - m, m + (i + 1) * H * .05], tuple(int(a + (b - a) * i / 8) for a, b in zip(rgb('#d8683a'), rgb('#efc27a')))) for i in range(9)]
        d.polygon([(m, H * .52), (W * .22, H * .36), (W * .4, H * .47), (W * .62, H * .30), (W * .85, H * .46), (W - m, H * .41), (W - m, H * .56), (m, H * .56)], '#38746a'); d.polygon([(m, H * .55), (W * .3, H * .47), (W * .55, H * .54), (W - m, H * .49), (W - m, H * .60), (m, H * .60)], VERT)
        d.rectangle([m, H * .57, W - m, H * .84], '#2a7c86'); [d.line([(W * (.12 + .1 * (i % 3)), H * (.60 + .022 * i)), (W * (.55 + .12 * (i % 4)), H * (.60 + .022 * i))], '#8fc4bf', 5) for i in range(11)]
        d.polygon([(W * .18, H * .63), (W * .82, H * .63), (W * .76, H * .72), (W * .24, H * .72)], CREME); d.rectangle([W * .2, H * .655, W * .8, H * .675], ORANGE); d.rectangle([W * .60, H * .53, W * .72, H * .63], CREME); [d.rectangle([W * (.615 + .035 * i), H * .55, W * (.64 + .035 * i), H * .58], NUIT) for i in range(3)]; d.rectangle([W * .28, H * .58, W * .46, H * .63], VERT); d.rectangle([W * .31, H * .59, W * .37, H * .61], CREME)
        titre(d, W / 2, H * .92, 'LE BAC', W * .10, '#8a3a20', esp=W * .006)
    if sorte == 2:
        d.rectangle([m, m, W - m, H * .84], '#1c3b4c'); r = random.Random(2); [d.ellipse([x, y, x + 3 + q * 4, y + 3 + q * 4], CREME) for x, y, q in ((m + r.random() * (W - 2.2 * m), m + r.random() * H * .4, r.random()) for _ in range(90))]
        d.polygon([(W * .53, H * .29), (W - m, H * .12), (W - m, H * .36)], '#f0d488'); d.rectangle([m, H * .66, W - m, H * .84], '#24647a'); [d.arc([W * (.05 + .13 * i), H * .67, W * (.2 + .13 * i), H * .72], 200, 340, CREME, 5) for i in range(7)]; d.polygon([(W * .16, H * .70), (W * .3, H * .60), (W * .62, H * .60), (W * .78, H * .70)], '#3a3432')
        d.polygon([(W * .38, H * .61), (W * .42, H * .33), (W * .54, H * .33), (W * .58, H * .61)], CREME); [d.polygon([(W * (.38 + .04 * a), H * (.61 - .28 * a)), (W * (.38 + .04 * b), H * (.61 - .28 * b)), (W * (.58 - .04 * b), H * (.61 - .28 * b)), (W * (.58 - .04 * a), H * (.61 - .28 * a))], ROUGE) for a, b in ((.15, .38), (.62, .85))]; d.rectangle([W * .42, H * .26, W * .54, H * .33], '#f7dc8a'); d.polygon([(W * .40, H * .26), (W * .48, H * .21), (W * .56, H * .26)], ROUGE)
        titre(d, W / 2, H * .92, 'LE PHARE', W * .10, '#1c3b4c', esp=W * .012)
    return vieillir(im, 11 + sorte)


def herbier(w, h):
    im, d, W, H = neuf(w, h, '#3e5a46'); r = random.Random(3)
    for cx, cy, s in ((.5, .28, .2), (.28, .52, .15), (.7, .55, .16)):
        X, Y, S = cx * W, cy * H, s * W; d.line([(X, Y), (W * .5, H * .95)], '#a8b890', 7)
        for i in range(9): a = i * 2 * math.pi / 9; p = lambda k, t: (X + S * k * math.cos(a + t), Y + S * k * math.sin(a + t)); d.polygon([p(.15, -.5), p(.65, -.17), p(1 + .12 * (i % 2), 0), p(.65, .17), p(.15, .5)], '#f0ebd8', '#c9c3a8')
        for i in range(7): a = i * .9; q = S * .1; x, y = X + S * .15 * math.cos(a) * (i > 0), Y + S * .15 * math.sin(a) * (i > 0); d.ellipse([x - q, y - q, x + q, y + q], OCRE, '#9a742a')
    d.rectangle([0, 0, W - 1, H - 1], None, '#eee4c6', 14); titre(d, W / 2, H * .93, 'Edelweiss', W * .09, CREME, 'erif-Italic'); return vieillir(im, 8)


def kilim(w, h):
    im, d, W, H = neuf(w, h, '#a8452c'); C = [CREME, VERT, OCRE, '#7a2c20', NUIT]
    b = W * .05; d.rectangle([0, 0, W, H], NUIT); d.rectangle([b, b, W - b, H - b], CREME); d.rectangle([b * 1.5, b * 1.5, W - b * 1.5, H - b * 1.5], '#a8452c')
    for i in range(24):
        for x in (b * 2.4, W - b * 2.4): y = b * 2 + (H - 4 * b) * (i + .5) / 24; s = b * .62; d.polygon([(x - s, y), (x, y - s), (x + s, y), (x, y + s)], C[i % 3])
    b3 = b * 3.6; d.rectangle([b3, b * 2, W - b3, H - b * 2], VERT); d.rectangle([b3 + b * .3, b * 2.3, W - b3 - b * .3, H - b * 2.3], '#b04a2e')
    for j in range(3):
        cy = H * (.22 + .28 * j)
        for i, c in enumerate((NUIT, CREME, VERT, OCRE, '#7a2c20', CREME)):
            s = W * (.27 - .042 * i); n = 6; P = []
            for (sx, sy) in ((1, -1), (1, 1), (-1, 1), (-1, -1)):
                for q in range(n):
                    a = q / n if sx * sy < 0 else q / n; ux, uy = (a, 1 - a) if sx * sy < 0 else (1 - a, a); P += [(W / 2 + sx * s * ux, cy + sy * s * uy), (W / 2 + sx * s * (ux + (1 / n if sx * sy < 0 else 0)), cy + sy * s * (uy - (0 if sx * sy < 0 else -1 / n) * 1))]
            d.polygon(P, c)
        for sx in (-1, 1): X = W / 2 + sx * W * .235; Y = cy + H * .14; s = W * .06; d.polygon([(X - s, Y), (X, Y - s), (X + s, Y), (X, Y + s)], OCRE); d.polygon([(X - s * .5, Y), (X, Y - s * .5), (X + s * .5, Y), (X, Y + s * .5)], NUIT)
    im = im.resize((w // 4, h // 4), Image.BOX).resize((w, h), Image.NEAREST); a = np.asarray(im).astype(float); y, x = np.mgrid[0:h, 0:w]; r = np.random.default_rng(1); a *= (.80 + .20 * np.abs(np.sin(y * math.pi / 4)) * (.8 + .2 * ((x // 4 + y // 4) % 2)))[..., None]; a *= (1 + r.normal(0, .06, (h // 4, 1, 1)).repeat(4, 0)); return vieillir(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), 6, 1.3)


def cadran(w, sorte):
    im, d, W, _ = neuf(w, w, CREME); c = W / 2; P = lambda a, r: (c + r * W * math.sin(a), c - r * W * math.cos(a))
    if sorte == 'horloge':
        for i in range(60): a = i * math.pi / 30; d.line([P(a, .46), P(a, .43 if i % 5 else .41)], ENCRE, 3 if i % 5 else 9)
        for i in range(12): a = (i + 1) * math.pi / 6; d.text(P(a, .345), str(i + 1), ENCRE, police(W * .085), anchor='mm')
        sommets(d, c - W * .10, c - W * .20, W * .20, W * .15, bandes=False)
    else:
        for i in range(41): a = math.radians(-135 + i * 270 / 40); d.line([P(a, .46), P(a, .41 if i % 5 == 0 else .44)], ENCRE, 6 if i % 5 == 0 else 3)
        for i, s in enumerate(('960', '970', '980', '990', '1010', '1020', '1030', '1040', '1050')): d.text(P(math.radians(-135 + i * 33.75), .36), s, ENCRE, police(W * .05), anchor='mm')
        for a, s in ((-105, 'TEMPÊTE'), (-48, 'PLUIE'), (0, 'VARIABLE'), (48, 'BEAU'), (105, 'SEC')): d.text(P(math.radians(a), .25), s, ROUGE, police(W * .038), anchor='mm')
    return vieillir(im, 21)


def livres(w, h, n=12):
    im, d, W, H = neuf(w, h, ENCRE); C = ['#8c3a26', '#a9512c', '#2d4a3e', '#1f3a4a', '#7a2430', '#b88a3c', '#4a3526', '#d8c8a0', '#355a5a', '#6a3f5a', '#c2602c', '#20302c']; T = 'ALTITUDE,CARNET DE ROUTE,LE LAC,FLORE,MÉCANIQUE,CARTES,LES CHEMINS,OISEAUX,LE PHARE,NUITS,CUISINE,ÉTOILES'.split(',')
    for i in range(n):
        x0, x1 = W * i / n, W * (i + 1) / n; c = C[i]; d.rectangle([x0, 0, x1, H], c); o = '#e3c27a' if c not in ('#d8c8a0', '#b88a3c') else '#3a2a1c'
        for y in (.05, .075, .82, .93): d.rectangle([x0, H * y, x1, H * (y + .008)], o)
        t = Image.new('RGBA', (int(H * .7), int(x1 - x0)), (0, 0, 0, 0)); ImageDraw.Draw(t).text((t.width / 2, t.height / 2), T[i], o, police(min((x1 - x0) * .42, H * 1.05 / len(T[i])), 'erif-Bold'), anchor='mm'); t = t.rotate(-90, expand=True); im.paste(t, (int(x0), int(H * .1)), t)
    return vieillir(im, 14, 1.4)


def planche_imprimes():
    I = {'carte': carte_routiere(760, 530), 'affiche_col': affiche(360, 490, 0), 'affiche_bac': affiche(360, 490, 1), 'affiche_phare': affiche(360, 490, 2), 'herbier': herbier(180, 240), 'kilim': kilim(480, 720), 'horloge': cadran(256, 'horloge'), 'barometre': cadran(220, 'baro'), 'livres': livres(480, 260)}
    for i, s in enumerate(('route', 'lac', 'soir', 'village', 'mer', 'neige')): I['photo_%d' % (i + 1)] = paysage(200, 200, s, 21 + i * 3)
    I['tele'] = paysage(256, 192, 'mer', 77)
    im, d, W, H = neuf(400, 400, '#e4d5b4'); sommets(d, W * .10, H * .14, W * .80, H * .72); I['coussin'] = vieillir(im, 15, .8)
    im, d, W, H = neuf(300, 520, '#e8dcc0'); sommets(d, 0, H * .30, W, H * .58); I['frigo'] = vieillir(im, 16, .8)
    im, d, W, H = neuf(200, 200, '#e4d9bf'); d.ellipse([4, 4, W - 4, H - 4], VERT); d.ellipse([14, 14, W - 14, H - 14], CREME); m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse([20, 20, W - 20, H - 20], fill=255); q, dq, _, _ = neuf(200, 200, CREME); sommets(dq, 0, H * .1, W, H * .85); im.paste(q, (0, 0), m); I['pastille'] = vieillir(im, 17, .6)
    im, d, W, H = neuf(160, 160, ORANGE); d.ellipse([W * .1, H * .1, W * .9, H * .9], CREME); titre(d, W / 2, H * .3, 'GRAND LARGE', W * .08, ENCRE); titre(d, W / 2, H * .72, 'FACE A   33 T', W * .065, ENCRE, 'ans-Regular'); I['disque'] = im
    im, d, W, H = neuf(260, 260, '#263f55'); [d.ellipse([W * .5 - r, H * .55 - r, W * .5 + r, H * .55 + r], c) for r, c in ((W * .36, '#c84f2c'), (W * .28, '#e08a34'), (W * .20, '#ecc067'), (W * .12, CREME))]; d.rectangle([0, H * .62, W, H], '#162a38'); titre(d, W / 2, H * .13, 'GRAND LARGE', W * .10, CREME); titre(d, W / 2, H * .88, 'chansons de route', W * .06, CREME, 'erif-Italic'); I['pochette'] = vieillir(im, 18)
    im, d, W, H = neuf(460, 120, NUIT); [d.rectangle([0, H * (.70 + i * .1), W, H * (.8 + i * .1)], c) for i, c in enumerate((OCRE, ORANGE, ROUGE))]; [titre(d, W / 2 + k, H * .37 + k, 'RALLYE DU COL', H * .40, c, esp=3) for k, c in ((5, ROUGE), (0, '#ffdf8a'))]; I['arcade_fronton'] = im
    im, d, W, H = neuf(280, 210, '#1a2250'); [d.rectangle([0, H * i / 20, W, H * (i + 1) / 20], (40 + i * 18, 30 + i * 8, 90 + i * 2)) for i in range(11)]; d.ellipse([W * .40, H * .26, W * .60, H * .26 + W * .2], '#ffd35a'); d.polygon([(0, H * .55), (W * .2, H * .32), (W * .35, H * .5), (W * .7, H * .28), (W, H * .52), (W, H * .56), (0, H * .56)], '#5b2a70'); d.rectangle([0, H * .55, W, H], '#246b4a'); d.polygon([(W * .47, H * .55), (W * .53, H * .55), (W * 1.0, H), (0, H)], '#4a4a58'); [d.polygon([(W * (.5 - .004 - .02 * t), H * (.55 + .45 * t)), (W * (.504 + .02 * t), H * (.55 + .45 * t)), (W * (.504 + .03 * t), H * (.62 + .45 * t)), (W * (.496 - .03 * t), H * (.62 + .45 * t))], '#f6f0d0') for t in (.05, .3, .7)]
    d.rectangle([W * .42, H * .76, W * .58, H * .88], ORANGE); d.rectangle([W * .45, H * .70, W * .55, H * .77], CREME); d.rectangle([W * .41, H * .85, W * .46, H * .92], '#111'); d.rectangle([W * .54, H * .85, W * .59, H * .92], '#111'); titre(d, W * .22, H * .08, 'SCORE 04720', H * .07, '#fff'); titre(d, W * .80, H * .08, 'TEMPS 38', H * .07, '#ffd35a')
    a = np.asarray(im).astype(float); a[::4] *= .6; I['arcade_ecran'] = Image.fromarray(a.astype(np.uint8))
    im, d, W, H = neuf(200, 460, NUIT); [d.polygon([(0, H * (.25 + .09 * i)), (W, H * (.02 + .09 * i)), (W, H * (.11 + .09 * i)), (0, H * (.34 + .09 * i))], c) for i, c in enumerate((ROUGE, ORANGE, OCRE, CREME))]; sommets(d, 0, H * .58, W, H * .36); I['arcade_flanc'] = vieillir(im, 19)
    im, d, W, H = neuf(256, 256, '#5a3520'); s = W * .88 / 8; o = W * .06; [d.rectangle([o + i * s, o + j * s, o + (i + 1) * s, o + (j + 1) * s], '#e3c795' if (i + j) % 2 else '#6b3d22') for i in range(8) for j in range(8)]; I['echiquier'] = vieillir(im, 20)
    im, d, W, H = neuf(230, 330, '#f1ead6'); im.paste(paysage(210, 130, 'neige', 50).resize((W - 40, 260)), (20, 20)); titre(d, W / 2, H * .50, 'JUILLET', H * .06, ROUGE); [d.text((W * (.11 + .13 * (i % 7)), H * (.60 + .075 * (i // 7))), str(i + 1), ROUGE if i % 7 == 6 else ENCRE, police(H * .036, 'ans-Regular'), anchor='mm') for i in range(31)]; d.ellipse([W * .30, H * .72, W * .44, H * .79], None, ROUGE, 6); I['calendrier'] = vieillir(im, 22, .6)
    im, d, W, H = neuf(480, 240, '#7fb0ba'); z = bruit(1024, [4, 7, 16, 40, 90], 61); z = np.asarray(Image.fromarray(z).resize((W, H))); a = np.asarray(im).astype(float); L = z > .53; q = np.clip((z - .53) * 6, 0, 1)[..., None]; a = np.where(L[..., None], np.array([196, 188, 120.]) * (1 - q) + np.array([176, 128, 76.]) * q, a * (.85 + .3 * z[..., None])); a = np.where((np.abs(z - .53) < .004)[..., None], np.array([90, 80, 60.]), a); im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im); [d.line([(W * i / 12, 0), (W * i / 12, H)], '#5d8088', 1) for i in range(12)]; [d.line([(0, H * i / 6), (W, H * i / 6)], '#5d8088', 1) for i in range(6)]; I['globe'] = vieillir(im, 23, .5)
    for i, (t, c, e) in enumerate((('CAFÉ', '#5a2f1e', OCRE), ('FARINE', '#e4d3a8', VERT), ('BISCUITS', '#b8402a', CREME), ('SARDINES', '#1f5a6a', OCRE))): im, d, W, H = neuf(200, 100, c); d.rectangle([12, 12, W - 12, H - 12], None, e, 5); titre(d, W / 2, H * .48, t, H * .27, e, esp=6); titre(d, W / 2, H * .75, 'ÉPICERIE DU BOURG', H * .09, e); I['boite_%d' % (i + 1)] = vieillir(im, 30 + i)
    im, d, W, H = neuf(160, 200, '#f3efe2'); titre(d, W / 2, H * .10, 'GAZETTE', H * .10, ENCRE, 'erif-Bold'); [d.line([(W * (.07 + .30 * k), H * (.22 + .03 * j)), (W * (.33 + .30 * k), H * (.22 + .03 * j))], '#8a857a', 3) for k in range(3) for j in range(25) if not (k and j < 9)]; im.paste(paysage(100, 60, 'village', 40).convert('L').convert('RGB').resize((int(W * .56), int(H * .24))), (int(W * .37), int(H * .2))); I['gazette'] = vieillir(im, 34)
    im, d, W, H = neuf(160, 90, OCRE); d.polygon([(W * .15, H * .75), (W * .30, H * .22), (W * .45, H * .75)], ENCRE); d.text((W * .30, H * .56), '!', OCRE, police(H * .35), anchor='mm'); titre(d, W * .70, H * .35, 'ATELIER', H * .20, ENCRE); titre(d, W * .70, H * .64, 'CHARGE 500 kg', H * .12, ENCRE); I['charge'] = vieillir(im, 35)
    # rangement par étagères
    S = 2048; A = Image.new('RGB', (S, S), '#cdbf9f'); T = {}; x = y = l = 3
    for k, im in sorted(I.items(), key=lambda t: -TAILLE.get(t[0], t[1].size)[1]):
        w, h = TAILLE.get(k, im.size); im = im.resize((w, h), Image.LANCZOS) if im.size != (w, h) else im
        if x + w + 3 > S: x = 3; y += l + 6; l = 0
        assert y + h + 3 <= S, ('planche pleine', k, y)
        for e in (3, 2, 1): A.paste(im.resize((w + 2 * e, h + 2 * e)), (x - e, y - e))
        A.paste(im, (x, y)); T[k] = [round(x / S, 5), round(1 - (y + h) / S, 5), round((x + w) / S, 5), round(1 - y / S, 5)]; x += w + 6; l = max(l, h)
    A.save(os.path.join(SORTIE, 'imprimes_c.jpg'), quality=88, optimize=True, subsampling=0); json.dump(T, open(os.path.join(ICI, 'imprimes.json'), 'w'), indent=1); print('imprimés', len(T), 'hauteur utilisée', y + l)


# les dessins sont faits à double résolution ; taille finale dans la planche
TAILLE = {'carte': (760, 530), 'affiche_col': (360, 490), 'affiche_bac': (360, 490), 'affiche_phare': (360, 490), 'herbier': (180, 240), 'kilim': (480, 720), 'horloge': (256, 256), 'barometre': (220, 220), 'livres': (480, 260), 'coussin': (400, 400), 'frigo': (300, 520), 'pastille': (200, 200), 'disque': (160, 160), 'pochette': (260, 260),
          'arcade_fronton': (460, 120), 'arcade_ecran': (280, 210), 'arcade_flanc': (200, 460), 'echiquier': (256, 256), 'calendrier': (230, 330), 'globe': (480, 240), 'gazette': (160, 200), 'charge': (160, 90), **{f'boite_{i}': (200, 100) for i in range(1, 5)}}


def panneau(w, h, s, fond, encre, sous='', filet=True, k=.46, style='erif-Bold'):
    """Enseigne peinte : un mot, un filet, une ligne plus petite."""
    im, d, W, H = neuf(w, h, fond); t = min(H * k, W * 1.1 / max(4, len(s)))
    if filet: d.rectangle([H * .06, H * .06, W - H * .06, H - H * .06], None, encre, max(3, int(H * .025)))
    titre(d, W / 2, H * (.42 if sous else .5), s, t, encre, style, esp=H * .02)
    if sous: titre(d, W / 2, H * .78, sous, min(H * .15, W * 1.5 / len(sous)), encre, 'ans-Regular')
    return vieillir(im, sum(map(ord, s)) % 97, 1.1)


def lignes(d, x, y, L, t, pas, coul, style='ans-Regular'):
    for i, s in enumerate(L): d.text((x, y + i * pas), s, coul, police(t, style), anchor='lm')


def village():
    """Imprimés du lot villages ; rangés ensuite dans les vides de la planche, sans déplacer les anciens."""
    I = {}; V2, BX, BL = '#1f4a3c', '#6b2a26', '#24466a'
    I['ens_cafe'] = panneau(220, 90, 'CAFÉ', BX, '#ecd9a4', 'DE LA PLACE'); I['ens_boulangerie'] = panneau(260, 90, 'BOULANGERIE', '#e3cc94', '#4a2a18', 'PAIN CUIT AU BOIS'); I['ens_epicerie'] = panneau(240, 90, 'ÉPICERIE', V2, '#ecd9a4', 'PRIMEURS · DÉPÔT DE GAZ')
    I['ens_marche'] = panneau(240, 90, 'MARCHÉ', '#7a3322', '#ecd9a4', 'PRODUITS DU PAYS'); I['ens_poste'] = panneau(200, 80, 'POSTE', '#e0b035', '#22304a', 'LETTRES ET COLIS', style='ans-Bold'); I['ens_gare'] = panneau(260, 70, 'GARE', BL, '#f1ead6', 'ACCUEIL DES VOYAGEURS', style='ans-Bold'); I['ens_camping'] = panneau(220, 90, 'ACCUEIL', '#efe4c8', V2, 'CAMPING MUNICIPAL'); I['lettres'] = panneau(150, 60, 'LETTRES', '#e9c04a', '#22304a', '', style='ans-Bold')
    I['tel'] = panneau(200, 44, 'TÉLÉPHONE', '#f0ead8', '#a8322a', '', False, .55, 'ans-Bold'); I['guichet'] = panneau(180, 44, 'GUICHET', '#f0ead8', '#22304a', '', True, .5, 'ans-Bold'); I['trouves'] = panneau(200, 44, 'OBJETS TROUVÉS', '#f0ead8', '#5a2f1e', '', True, .5, 'ans-Bold')
    I['n221'] = panneau(90, 60, '221', BL, '#f3eede', 'bis', True, .55, 'erif-Bold')
    im, d, W, H = neuf(230, 330, '#20262a'); a = np.asarray(im).astype(float); a += np.random.default_rng(9).normal(0, 3, (H, W, 1)); im = Image.fromarray(a.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); titre(d, W / 2, H * .10, 'MENU', H * .085, '#f0ead8', 'erif-Bold'); d.line([(W * .25, H * .17), (W * .75, H * .17)], '#e0b035', 4)
    lignes(d, W * .10, H * .26, ['Soupe du jour', 'Omelette du bac', 'Truite du lac', 'Tarte aux pommes', 'Fromage du pays'], H * .046, H * .095, '#ece6d4'); [d.text((W * .90, H * (.26 + .095 * i)), s, '#e8b98a', police(H * .046), anchor='rm') for i, s in enumerate(('4', '6', '9', '3', '5'))]; titre(d, W / 2, H * .80, 'Plat du dimanche', H * .05, '#e0b035', 'erif-Bold'); titre(d, W / 2, H * .89, 'chien interdit au comptoir', H * .034, '#c9c2b0', 'ans-Regular'); I['ardoise'] = im
    im, d, W, H = neuf(330, 180, '#233a32'); r = np.random.default_rng(4); a = np.asarray(im).astype(float); y, x = np.mgrid[0:H, 0:W]; a += (6 * np.sin(x / 90. + np.sin(y / 60.) * 2) + 5 * np.sin(y / 34. + x / 210.))[..., None] + r.normal(0, 2, (H, W, 1)); im = Image.fromarray(a.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); c = '#e9e6da'
    d.text((W * .05, H * .12), 'Lundi 17 juillet', c, police(H * .085, 'erif-Bold'), anchor='lm'); d.line([(W * .05, H * .19), (W * .42, H * .19)], c, 3); lignes(d, W * .05, H * .33, ['7 × 8 = 56', '221 – 17 = 204', 'Observer avant de conclure.'], H * .075, H * .15, c, 'erif-Regular')
    d.line([(W * .62, H * .60), (W * .72, H * .30), (W * .78, H * .46), (W * .84, H * .24), (W * .94, H * .60), (W * .62, H * .60)], c, 4); d.text((W * .78, H * .70), 'la montagne', '#e0c25a', police(H * .07, 'erif-Bold'), anchor='mm'); I['tableau'] = im
    im, d, W, H = neuf(300, 180, '#1c2430'); titre(d, W * .5, H * .09, 'DÉPARTS', H * .10, '#f0ead8'); [d.rectangle([W * .04, H * (.18 + .13 * i), W * .96, H * (.29 + .13 * i)], '#0f141b') for i in range(6)]
    for i, (h, v, q) in enumerate((('06:12', 'LITTORAL', '1'), ('08:40', 'PLATEAU', '2'), ('11:05', 'MONTAGNE', '1'), ('14:30', 'CHEF-LIEU', '3'), ('17:17', 'OMNIBUS', '2'), ('22:01', 'DÉPÔT', '–'))):
        y = H * (.235 + .13 * i); d.text((W * .06, y), h, '#e8c25a', police(H * .078), anchor='lm'); d.text((W * .27, y), v, '#f0ead8', police(H * .078), anchor='lm'); d.text((W * .92, y), q, '#f0ead8', police(H * .078), anchor='rm')
    I['departs'] = im
    im, d, W, H = neuf(170, 240, '#e8dcbc'); d.rectangle([14, 14, W - 14, H - 14], None, '#3a2418', 4); titre(d, W / 2, H * .12, 'CINÉ-CLUB', H * .055, '#3a2418'); d.ellipse([W * .30, H * .20, W * .80, H * .20 + W * .50], '#d9c07a'); d.polygon([(W * .06, H * .74), (W * .06, H * .60), (W * .35, H * .55), (W * .65, H * .62), (W * .94, H * .56), (W * .94, H * .74)], '#2a3530')
    d.polygon([(W * .40, H * .60), (W * .42, H * .47), (W * .56, H * .45), (W * .60, H * .38), (W * .63, H * .34), (W * .65, H * .38), (W * .73, H * .41), (W * .72, H * .44), (W * .65, H * .45), (W * .63, H * .60), (W * .60, H * .60), (W * .59, H * .52), (W * .47, H * .53), (W * .45, H * .60)], '#1a1a1c'); titre(d, W / 2, H * .82, 'LE CHIEN', H * .075, '#7a2a22', 'erif-Bold'); titre(d, W / 2, H * .90, 'DES LANDES', H * .06, '#7a2a22', 'erif-Bold'); I['affiche_chien'] = vieillir(im, 33)
    im, d, W, H = neuf(150, 200, '#efe6cc'); titre(d, W / 2, H * .13, 'S. HOLM', H * .10, ENCRE, 'erif-Bold'); titre(d, W / 2, H * .23, 'détective-conseil', H * .055, ENCRE, 'ans-Regular'); d.ellipse([W * .28, H * .32, W * .62, H * .32 + W * .34], None, ENCRE, 9); d.line([(W * .58, H * .32 + W * .29), (W * .78, H * .70)], ENCRE, 16); [titre(d, W / 2, H * y, s, H * .05, ENCRE, 'ans-Regular') for y, s in ((.79, 'filatures, objets perdus,'), (.86, 'chevaux disparus')) ]; I['avis'] = vieillir(im, 34)
    for i, (t, c, e) in enumerate((('TOMATES', '#a83a28', CREME), ('PETITS POIS', '#3f6a3a', CREME), ('SUCRE', '#ece2c8', BL), ('SAVON', '#3b6a86', CREME), ('PÂTES', '#d8a23a', '#4a2a18'), ('THÉ N° 4', '#3a2a22', '#e0b870'))): I['prod_%d' % (i + 1)] = panneau(120, 66, t, c, e, '', True, .30, 'ans-Bold')
    I['prix'] = panneau(60, 40, '2,50', '#f3eede', '#a8322a', '', True, .55, 'ans-Bold'); im, d, W, H = neuf(64, 80, BL); d.rectangle([0, 0, W, H], '#efe6cc'); d.rectangle([W * .1, H * .08, W * .9, H * .92], '#8c3a2a'); d.ellipse([W * .3, H * .22, W * .7, H * .55], CREME); titre(d, W / 2, H * .78, '20', H * .2, CREME); I['timbre'] = im
    im, d, W, H = neuf(120, 170, BL); [d.rounded_rectangle(b, 12, '#e9efe9') for b in ([W * .12, H * .30, W * .88, H * .62],)]; titre(d, W / 2, H * .15, 'EAU', H * .13, CREME); titre(d, W / 2, H * .46, 'POTABLE', H * .09, BL); titre(d, W / 2, H * .80, 'merci de refermer', H * .055, CREME, 'ans-Regular'); I['eau'] = vieillir(im, 36, .8)
    im, d, W, H = neuf(150, 50, '#f3eede'); titre(d, W / 2, H * .5, 'SANS PLOMB', H * .42, '#1f5a4c'); I['sans_plomb'] = im; im, d, W, H = neuf(150, 50, '#f3eede'); titre(d, W / 2, H * .5, 'GAZOLE', H * .46, '#a8322a'); I['gazole'] = im
    im, d, W, H = neuf(150, 190, '#efe6cc'); titre(d, W / 2, H * .10, 'TARIFS', H * .09, V2); lignes(d, W * .08, H * .26, ['Tente', 'Caravane', 'Voiture', 'Douche', 'Chien'], H * .062, H * .12, ENCRE); [d.text((W * .92, H * (.26 + .12 * i)), s, ENCRE, police(H * .062), anchor='rm') for i, s in enumerate(('4', '7', '2', '1', '0'))]; titre(d, W / 2, H * .90, 'silence après 22 h', H * .055, '#a8322a', 'ans-Regular'); I['tarifs'] = vieillir(im, 37, .8)
    return I


VIDES = [(1928, 3, 117, 536), (490, 541, 1552, 180), (1586, 727, 458, 490), (944, 1140, 330, 74), (434, 1888, 1610, 156), (1070, 1834, 974, 50)]


def ajoute_village():
    """Pose les imprimés du village dans les vides : les UV des familles déjà livrées ne bougent pas."""
    ch = os.path.join(SORTIE, 'imprimes_c.jpg'); T = json.load(open(os.path.join(ICI, 'imprimes.json'))); S = 2048; A = Image.open(ch).convert('RGB'); L = [list(v) for v in VIDES]; I = village(); T = {k: v for k, v in T.items() if k not in I}
    for k, im in sorted(I.items(), key=lambda t: -t[1].height):
        q = {'avis': .85, 'tarifs': .9, 'tableau': .96, 'departs': .96}.get(k, 1) / 2; w, h = int(im.width * q), int(im.height * q); im = im.resize((w, h), Image.LANCZOS); C = [v for v in L if v[2] >= w + 6 and v[3] >= h + 6]; assert C, ('plus de place', k, w, h); v = min(C, key=lambda q: (q[3] - h, q[2] - w)); x, y = v[0] + 3, v[1] + 3
        for e in (3, 2, 1): A.paste(im.resize((w + 2 * e, h + 2 * e)), (x - e, y - e))
        A.paste(im, (x, y)); T[k] = [round(x / S, 5), round(1 - (y + h) / S, 5), round((x + w) / S, 5), round(1 - y / S, 5)]; L.remove(v); W, H = v[2], v[3]; L += [[v[0] + w + 6, v[1], W - w - 6, H], [v[0], v[1] + h + 6, w + 6, H - h - 6]]
    A.save(ch, quality=90, optimize=True, subsampling=0); json.dump(T, open(os.path.join(ICI, 'imprimes.json'), 'w'), indent=1); print('imprimés', len(T))


if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True)
    if sys.argv[1] == 'village': ajoute_village()
    elif sys.argv[1] == 'imprimes': planche_imprimes(); ajoute_village()
    elif sys.argv[1] == 'paquets': paquets()
    elif sys.argv[1] == 'matieres': matieres(sys.argv[2]); paquets()
    else: matieres(sys.argv[1]); paquets(); planche_imprimes(); ajoute_village()
    print(sum(os.path.getsize(os.path.join(SORTIE, f)) for f in os.listdir(SORTIE)) // 1024, 'Kio')
