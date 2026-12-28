"""Textures de peau : détail (jeune, trait féminin, âgé), reliefs, masques, tatouages et cicatrices.
Les zones intimes des sources sont effacées et couvertes par un sous-vêtement intégré. Usage : python3 peau.py dossier_sortie"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import mh, outils, zones

OUT = sys.argv[1] + '/peau'; os.makedirs(OUT, exist_ok=True); T = 2048
TMP = '/home/dorian/.cache/roader-travail/humains'
R = np.load(TMP + '/corps_ref.npz'); P, UV, CA, TRI = R['ref'], R['uv'], R['carte'], R['tri']; I = {str(n): i for i, n in enumerate(R['os'])}
N = outils.normales(P, CA[TRI])
fp = TMP + '/uvpos.npz'
if not os.path.exists(fp): im, m = outils.raster(UV, TRI, np.concatenate([P[CA], N[CA]], 1).astype(np.float32), T); im = outils.dilater(im, m, 10); np.savez(fp, im=im, m=m)
D = np.load(fp); POS, NOR, M = D['im'][..., :3], D['im'][..., 3:], D['m']
def flou(a, r):
    a = a.astype(np.float32)
    f = lambda x: np.asarray(Image.fromarray(x, 'F').resize((T // 4, T // 4), Image.BOX) if 0 else _bf(x, r))
    return f(a) if a.ndim == 2 else np.stack([f(a[..., k]) for k in range(a.shape[2])], 2)
def _bf(a, r):
    for _ in range(2):
        for ax in (0, 1):
            c = np.cumsum(np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in (0, 1)], 'edge').astype(np.float64), ax); a = ((np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)).astype(np.float32)
    return a
def img(p): return np.asarray(Image.open(p).convert('RGB').resize((T, T), Image.LANCZOS)).astype(np.float32)
def mq(n): return np.asarray(Image.open(f'{mh.DATA}/textures/mpfb_{n}.jpg').convert('L')).astype(np.float32) / 255
SK = mh.SYS + '/skins/'
srcs = {'j': 'young_caucasian_male2/young_lightskinned_male_diffuse2', 'f': 'young_caucasian_female2/young_lightskinned_female_diffuse2', 'v': 'old_caucasian_male/old_lightskinned_male_diffuse'}
sv = np.maximum(zones.maillot(POS), zones.calecon(POS)); y = POS[..., 1]; torse = zones.ss(-3, -2.4, y) * zones.ss(5.6, 5.0, y) * (np.abs(POS[..., 0]) < 2.4)
torse = np.maximum(torse, np.maximum(mq('crotch'), mq('aureolae')))
cc = zones.cuir_chevelu(POS, .16); crane = np.maximum(cc, zones.ss(7.9, 8.15, y)) * (1 - mq('ears'))
rng = np.random.default_rng(3); grain = flou(rng.normal(0, 1, (T, T)), 1) * 3
MOY = np.array([205, 160, 134], np.float32)          # teinte moyenne commune
def relief(L, k):
    gx = np.roll(L, -1, 1) - np.roll(L, 1, 1); gy = np.roll(L, -1, 0) - np.roll(L, 1, 0); return np.stack([127.5 - np.clip(gx * k, -.9, .9) * 127, 127.5 + np.clip(gy * k, -.9, .9) * 127, np.full_like(L, 255)], 2)
for k, f in srcs.items():
    a = img(SK + f + '.png'); joue = M & (np.abs(POS[..., 0]) < .55) & (y > 6.95) & (y < 7.25) & (POS[..., 2] > 1.1); moy = np.median(a[joue], 0); a = a * (MOY / moy)
    base = a.copy(); lisse = flou(a, 60)
    plat = MOY * (1 + grain[..., None] * .012)
    t = np.clip(crane + torse, 0, 1)[..., None]
    a = a * (1 - t) + (plat * .55 + np.clip(lisse, MOY * .86, MOY * 1.08) * .45) * t
    a[~M & (outils.dilater(M[..., None].astype(np.float32), M, 1)[..., 0] < .5)] = MOY
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(f'{OUT}/peau_{k}.webp', quality=88, method=6)
    if k != 'f':
        L = a.mean(2) / 160; h = L - flou(L, 7 if k == 'j' else 10); h = np.clip(h, -.25, .12); h *= 1 - .8 * t[..., 0]; h *= 1 - .6 * mq('lips'); Image.fromarray(relief(flou(h, 1), 7. if k == 'v' else 5.).clip(0, 255).astype(np.uint8)).save(f'{OUT}/peau_n{k}.webp', quality=90, method=6)

# ---------------------------------------------------------------- masques
g = lambda c, r: np.exp(-(((np.stack([np.abs(POS[..., 0]), POS[..., 1], POS[..., 2]], -1) - np.array(c)) / np.array(r)) ** 2).sum(-1))
oreille = mq('ears'); levres = flou(mq('lips'), 2) * zones.ss(1.28, 1.34, POS[..., 2])
bosse = zones.ss(.35, .75, oreille)
M1 = np.stack([levres, zones.cuir_chevelu(POS, .12) * (1 - bosse), zones.barbe(POS, .1) * (1 - bosse) * (1 - levres)], 2)
paup = np.clip(flou(mq('eyelids'), 6) * 1.3 + g((.34, 7.63, 1.38), (.2, .07, .3)) * .9, 0, 1) * (y > 7.44)
M2 = np.stack([zones.moustache(POS) * (1 - levres), g((.47, 7.08, 1.3), (.2, .14, .35)), paup], 2)
main = np.abs(POS[..., 0]) > 3.95
def paume(s, sg):
    w, i5, i2 = (P[mh.groupes()[c]].mean(0) for c in (f'joint-{s}-hand', f'joint-{s}-finger-5-1', f'joint-{s}-finger-2-1')); n = np.cross(i2 - w, i5 - w) * sg; return n / np.linalg.norm(n)
nl, nr = paume('l', -1), paume('r', 1); print('paume G', nl, 'D', nr)
pl = np.where(POS[..., 0] > 0, (NOR * nl).sum(-1), (NOR * nr).sum(-1)); pal = main * zones.ss(-.1, .5, pl); sol = zones.ss(-7.75, -8.0, y) * zones.ss(-.2, -.7, NOR[..., 1])
ongle = np.maximum(mq('fingernails'), mq('toenails'))
M3 = np.stack([zones.maillot(POS), zones.calecon(POS), np.maximum(pal, sol) * .5 * (1 - ongle) + .5 * (ongle > .4) + .5 * (ongle > .4) * 1.0], 2)   # b : 0..0,5 paume, 1 ongle
from itertools import count
# trait de crayon : distance à la racine des cils
cl = mh.lire_mhclo(mh.SYS + '/eyelashes/eyelashes01/eyelashes01.mhclo'); q = mh.ajuster(cl, P); oeil = np.where((y > 7.3) & (y < 7.75) & (np.abs(POS[..., 0]) < .6) & (POS[..., 2] > 1))
pt = POS[oeil]; dm = np.full(len(pt), 9., np.float32)
for s in range(0, len(q), 64): dm = np.minimum(dm, np.sqrt(((pt[:, None] - q[None, s:s + 64]) ** 2).sum(2)).min(1))
liner = np.zeros((T, T), np.float32); liner[oeil] = zones.ss(.05, .015, dm); M4 = np.stack([flou(liner, 1), mq('inside-mouth'), oreille], 2)
for n, m in (('m1', M1), ('m2', M2), ('m3', M3), ('m4', M4)):
    e = outils.dilater(m.astype(np.float32), M, 4) if n != 'm3' else m
    Image.fromarray((e.clip(0, 1) * 255).astype(np.uint8)).resize((1024, 1024), Image.BOX if n != 'm3' else Image.LANCZOS).save(f'{OUT}/{n}.webp', lossless=True, method=6)

# ---------------------------------------------------------------- marques : dessinées à plat puis projetées dans les UV
class Encre:
    def __init__(s, w=1400, h=1400): s.im = Image.new('L', (w, h), 0); s.d = ImageDraw.Draw(s.im); s.w, s.h = w, h
    def ligne(s, pts, e=7, v=255): s.d.line([tuple(p) for p in pts], fill=v, width=e, joint='curve')
    def poly(s, pts, v=255): s.d.polygon([tuple(p) for p in pts], fill=v)
    def rond(s, x, y, r, v=255, e=0): s.d.ellipse([x - r, y - r, x + r, y + r], fill=None if e else v, outline=v if e else None, width=e or 1)
    def fleur(s, x, y, r, a=0, n=5):
        for c in range(3, 0, -1):
            rr = r * c / 3
            for k in range(n):
                t = a + (k + c * .5) * 2 * math.pi / n; pts = []
                for u in np.linspace(-1, 1, 15): z = rr * (1 - .45 * abs(u) ** 2.5); pts.append((x + math.cos(t + u * .62) * z, y + math.sin(t + u * .62) * z))
                s.poly([(x, y)] + pts, 0); s.ligne(pts, max(4, int(r * .045)));
                for j in range(4): u = -.35 + j * .23; s.ligne([(x + math.cos(t + u) * rr * .45, y + math.sin(t + u) * rr * .45), (x + math.cos(t + u) * rr * (.72 + .1 * (j % 2)), y + math.sin(t + u) * rr * (.72 + .1 * (j % 2)))], 3, 170)
        s.rond(x, y, r * .12)
    def feuille(s, x, y, L, a):
        b, h = [], []
        for u in np.linspace(0, 1, 12): e = math.sin(u * math.pi) ** .8 * L * .2; b.append((x + math.cos(a) * u * L - math.sin(a) * e, y + math.sin(a) * u * L + math.cos(a) * e)); h.append((x + math.cos(a) * u * L + math.sin(a) * e, y + math.sin(a) * u * L - math.cos(a) * e))
        s.poly(b + h[::-1], 0); s.poly(b + [(x + math.cos(a) * L, y + math.sin(a) * L), (x, y)], 215); s.ligne(b, 5); s.ligne(h, 5); s.ligne([(x, y), (x + math.cos(a) * L, y + math.sin(a) * L)], 4)
def fleurs(n=11, g=5):
    r = np.random.default_rng(g); e = Encre()
    for k in range(n): x, y = (k % 3 + .5 + (k // 3 % 2) * .5) * 1400 / 3 % 1400, (k // 3 + .5) * 1400 / 4; [e.feuille(x, y, 250 + r.random() * 60, a) for a in r.random(4) * 6.28]
    for k in range(n): x, y = (k % 3 + .5 + (k // 3 % 2) * .5) * 1400 / 3 % 1400, (k // 3 + .5) * 1400 / 4; e.fleur(x, y, 130 + r.random() * 50, r.random() * 6)
    return e
def vagues():
    e = Encre()
    for j in range(7):
        y0 = 160 + j * 175
        for k in range(8):
            x = k * 200 - (j % 2) * 100
            for c in range(4): R_ = 98 - c * 24; e.ligne([(x + 100 + math.cos(t) * R_, y0 + math.sin(t) * R_ * .9) for t in np.linspace(math.pi, 2 * math.pi, 24)], 11 if c == 0 else 6)
    for y in (40, 62, 1340, 1362): e.ligne([(0, y), (1400, y)], 9)
    return e
def montagnes():
    e = Encre(); e.rond(700, 420, 210, e=8); [e.ligne([(700 + math.cos(a) * 240, 420 + math.sin(a) * 240), (700 + math.cos(a) * (290 + 30 * (k % 2)), 420 + math.sin(a) * (290 + 30 * (k % 2)))], 8) for k, a in enumerate(np.linspace(0, 2 * math.pi, 25)[:-1])]
    r = np.random.default_rng(2)
    for (x, h, w) in ((470, 520, 330), (930, 600, 380), (690, 430, 300)):
        s = (x, 1080 - h); e.poly([s, (x - w, 1080), (x + w, 1080)], 0); e.ligne([(x - w, 1080), s, (x + w, 1080)], 10)
        for k in range(16): u = (k + 1) / 17; a = (s[0] + w * u, s[1] + h * u); L = 40 + 120 * u * r.random(); e.ligne([a, (a[0] - L, a[1] + L * .55)], 6, 220)
    e.ligne([(120, 1080), (1290, 1080)], 10); [e.ligne([(250 + k * 60, 1120 + k * 28), (1150 - k * 60, 1120 + k * 28)], 7) for k in range(5)]; return e
def bandes():
    e = Encre()
    for y, h in ((180, 90), (330, 26), (400, 26), (860, 150), (1090, 26)): e.poly([(0, y), (1400, y), (1400, y + h), (0, y + h)])
    for k in range(20): x = k * 70; e.poly([(x, 700), (x + 35, 560), (x + 70, 700)]); e.ligne([(x, 740), (x + 35, 800), (x + 70, 740)], 8)
    return e
def boussole():
    e = Encre(); x = y = 700; e.rond(x, y, 430, e=9); e.rond(x, y, 390, e=4); e.rond(x, y, 170, e=5)
    for k in range(8):
        a = k * math.pi / 4; L = 560 if k % 2 == 0 else 360; p = lambda t, r: (x + math.cos(t) * r, y + math.sin(t) * r); e.poly([p(a, L), p(a + .5, 95), (x, y)], 235); e.poly([p(a, L), p(a - .5, 95), (x, y)], 0); e.ligne([p(a, L), p(a - .5, 95), (x, y), p(a, L)], 6)
    [e.ligne([(x + math.cos(a) * 392, y + math.sin(a) * 392), (x + math.cos(a) * 428, y + math.sin(a) * 428)], 4) for a in np.linspace(0, 6.28, 73)]; return e
def ancre():
    e = Encre(); e.rond(700, 260, 85, e=30); e.ligne([(700, 345), (700, 1130)], 46); e.ligne([(500, 450), (900, 450)], 40); e.ligne([(700 + math.cos(t) * 400, 760 + math.sin(t) * 370) for t in np.linspace(.12, math.pi - .12, 40)], 50)
    for s in (-1, 1): e.poly([(700 + s * 480, 860), (700 + s * 340, 660), (700 + s * 280, 860)])
    e.ligne([(700 + math.sin(t * 5) * 110, 330 + t * 800) for t in np.linspace(0, 1, 60)], 18, 190); return e
def poisson():
    e = Encre(); o = [(700 + 480 * math.cos(t), 700 + 210 * math.sin(t) * (1 - .25 * math.cos(t))) for t in np.linspace(0, 6.28, 60)]; e.poly([(260, 700), (60, 500), (130, 700), (60, 900)], 200); e.poly(o, 0); e.ligne(o, 12)
    for j in range(5):
        for k in range(8): cx, cy = 380 + k * 85 + (j % 2) * 42, 560 + j * 62; e.ligne([(cx + 40 * math.cos(t), cy + 36 * math.sin(t)) for t in np.linspace(-1.5, 1.5, 9)], 5) if ((cx - 700) / 420) ** 2 + ((cy - 700) / 170) ** 2 < 1 and cx < 980 else 0
    e.rond(1050, 650, 30); e.rond(1050, 650, 48, e=7); e.poly([(560, 500), (720, 340), (860, 505)], 210); return e
def hirondelle():
    e = Encre(); e.poly([(1150, 420), (930, 380), (820, 440), (520, 160), (300, 90), (560, 470), (640, 580), (330, 760), (90, 1010), (420, 850), (300, 1130), (620, 800), (820, 680), (950, 560), (1040, 470)]); e.poly([(900, 430), (1000, 420), (900, 540), (760, 640), (800, 520)], 40); return e
def cicatrice(L=1000, seed=1):
    r = np.random.default_rng(seed); e = Encre(); x = 700 + np.cumsum(r.normal(0, 10, 40)); y = np.linspace(700 - L / 2, 700 + L / 2, 40)
    for w, v in ((60, 90), (34, 170), (16, 255)): e.ligne(list(zip(x, y)), w, v)
    for k in range(4, 38, 6): e.ligne([(x[k] - 75, y[k] - 8), (x[k] + 75, y[k] + 10)], 14, 150)
    e.im = e.im.filter(ImageFilter.GaussianBlur(5)); return e
def membre(a, b, ref=(0, 0, 1)):
    """Repère cylindrique d'un segment : u autour (0..1), v le long (0 au départ), rayon."""
    A, B = P[mh.groupes()[a]].mean(0), P[mh.groupes()[b]].mean(0); x = (B - A) / np.linalg.norm(B - A); r = np.array(ref, float); r -= x * (r @ x); r /= np.linalg.norm(r); s = np.cross(x, r); q = POS - A
    return np.arctan2(q @ s, q @ r) / (2 * np.pi) + .5, (q @ x) / np.linalg.norm(B - A), np.sqrt((q @ s) ** 2 + (q @ r) ** 2)
def pose(nom, dessin, u, v, dans, genre, etiq):
    im = np.asarray(dessin.im).astype(np.float32); h, w = im.shape; ok = dans & (u >= 0) & (u <= 1) & (v >= 0) & (v <= 1) & M; ys, xs = np.where(ok)
    if not len(ys): print('vide', nom); return None
    a = np.zeros((T, T), np.float32); X, Y = u[ok] * (w - 2), v[ok] * (h - 2); i, j = X.astype(int), Y.astype(int); fx, fy = X - i, Y - j
    imf = np.asarray(dessin.im.filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32); a[ok] = (imf[j, i] * (1 - fx) + imf[j, i + 1] * fx) * (1 - fy) + (imf[j + 1, i] * (1 - fx) + imf[j + 1, i + 1] * fx) * fy
    y0, y1, x0, x1 = ys.min() - 2, ys.max() + 3, xs.min() - 2, xs.max() + 3; c = Image.fromarray(a[y0:y1, x0:x1].clip(0, 255).astype(np.uint8)); c.save(f'{OUT}/marque_{nom}.webp', quality=88, method=6)
    return {'nom': etiq, 'genre': genre, 'r': [round(x0 / T, 5), round(1 - y1 / T, 5), round((x1 - x0) / T, 5), round((y1 - y0) / T, 5)]}
MA = {}
for s, S, cote in (('l', 'G', 1), ('r', 'D', -1)):
    dehors = (cote, 0, .2); ub, vb, _ = membre(f'joint-{s}-shoulder', f'joint-{s}-elbow', dehors); ua, va, _ = membre(f'joint-{s}-elbow', f'joint-{s}-hand', dehors); um, vm, _ = membre(f'joint-{s}-knee', f'joint-{s}-ankle', dehors)
    bras = (np.abs(POS[..., 0]) > 1.75) & (POS[..., 0] * cote > 0) & (y > 0); jb = (POS[..., 0] * cote > 0) & (y < -2.8) & (y > -8)
    MA[f'bras_fleurs_{S}'] = pose(f'bras_fleurs_{S}', fleurs(), ua, (va - .02) / .9, bras & (va > 0) & (va < .95), 'encre', f'Fleurs, avant-bras {"gauche" if S == "G" else "droit"}')
    MA[f'bras_vagues_{S}'] = pose(f'bras_vagues_{S}', vagues(), ua * 1, (va - .1) / .75, bras & (va > .05) & (va < .9), 'encre', f'Vagues, avant-bras {"gauche" if S == "G" else "droit"}')
    MA[f'bras_bandes_{S}'] = pose(f'bras_bandes_{S}', bandes(), ub, (vb - .42) / .42, bras & (vb < .95), 'encre', f'Bandes, bras {"gauche" if S == "G" else "droit"}')
    MA[f'bras_montagnes_{S}'] = pose(f'bras_montagnes_{S}', montagnes(), (ub - .5) / .42 + .5, (vb - .28) / .5, bras & (vb < .95), 'encre', f'Montagnes, épaule {"gauche" if S == "G" else "droite"}')
    MA[f'bras_boussole_{S}'] = pose(f'bras_boussole_{S}', boussole(), (ua - .5) / .55 + .5, (va - .15) / .5, bras & (va > .05), 'encre', f'Boussole, avant-bras {"gauche" if S == "G" else "droit"}')
    MA[f'mollet_ancre_{S}'] = pose(f'mollet_ancre_{S}', ancre(), (um - .5) / .4 + .5, (vm - .15) / .4, jb, 'encre', f'Ancre, mollet {"gauche" if S == "G" else "droit"}')
    MA[f'mollet_poisson_{S}'] = pose(f'mollet_poisson_{S}', poisson(), (vm - .12) / .5, (um - .5) / .5 + .5, jb, 'encre', f'Poisson, mollet {"gauche" if S == "G" else "droit"}')
    X = POS[..., 0] * cote; v_ = POS[..., 2] > .2
    MA[f'cou_hirondelle_{S}'] = pose(f'cou_hirondelle_{S}', hirondelle(), (POS[..., 2] - .1) / .6, (6.35 - y) / .55, (X > .2) & (X < .75) & (y < 6.6) & (y > 5.6), 'encre', f'Hirondelle, cou {"gauche" if S == "G" else "droit"}')
    MA[f'cic_sourcil_{S}'] = pose(f'cic_sourcil_{S}', cicatrice(1100, 1), (X - .28) / .3, (7.95 - y) / .32, v_ & (X > 0), 'cicatrice', f'Cicatrice, sourcil {"gauche" if S == "G" else "droit"}')
    MA[f'cic_joue_{S}'] = pose(f'cic_joue_{S}', cicatrice(1200, 4), (X - .32 + (7.1 - y) * .5) / .4, (7.3 - y) / .5, v_ & (X > 0), 'cicatrice', f'Cicatrice, joue {"gauche" if S == "G" else "droite"}')
MA['cic_menton'] = pose('cic_menton', cicatrice(900, 7), (POS[..., 0] + .15) / .22, (6.72 - y) / .3, POS[..., 2] > .9, 'cicatrice', 'Cicatrice, menton')
json.dump({k: v for k, v in MA.items() if v}, open(OUT + '/marques.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(MA), 'marques')

# ---------------------------------------------------------------- grains répétables : pores et étoffes (rg = relief, b = hauteur)
def tuile(nom, h, k):
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0); Image.fromarray(np.stack([127.5 - np.clip(gx * k, -1, 1) * 127, 127.5 + np.clip(gy * k, -1, 1) * 127, np.clip(h, 0, 1) * 255], 2).astype(np.uint8)).save(f'{OUT}/trame_{nom}.webp', quality=92, method=6)
n = 256; Y, X = np.mgrid[0:n, 0:n] / n; tau = 2 * np.pi; rr = np.random.default_rng(8)
def flt(a, s):   # flou périodique
    f = np.fft.fftfreq(n) * n; F = np.exp(-(f[:, None] ** 2 + f[None] ** 2) / (2 * s * s)); b = np.fft.ifft2(np.fft.fft2(a) * F).real; return (b - b.min()) / (b.max() - b.min())
pts = rr.random((900, 2)); d1 = np.full((n, n), 9.); d2 = d1.copy()
for a, b in pts: dd = np.hypot((X - a + .5) % 1 - .5, (Y - b + .5) % 1 - .5); d2 = np.where(dd < d1, d1, np.minimum(d2, dd)); d1 = np.minimum(d1, dd)
cel = np.clip((d2 - d1) * 45, 0, 1); tuile('peau', cel ** .6 * .8 + flt(rr.normal(0, 1, (n, n)), 60) * .2, 1.1)
k = 16; warp = np.abs(np.sin(X * tau * k / 2)); weft = np.abs(np.sin(Y * tau * k / 2)); dessus = ((np.floor(X * k) + np.floor(Y * k)) % 2) > 0; fil = flt(rr.normal(0, 1, (n, n)), 40) * .25
tuile('toile', np.where(dessus, warp ** .6 * (.75 + .25 * weft), weft ** .6 * (.75 + .25 * warp)) * .8 + fil * .3, 1.3)
s = (X * 12 + Y * 12) % 1; tuile('denim', np.abs(np.sin(s * np.pi)) ** .7 * (.75 + .25 * np.abs(np.sin(Y * tau * 12))) * .8 + fil * .5, 1.5)
c = (X * 10) % 1; v_ = np.abs(((Y * 14 + np.abs(c - .5) * 1.4) % 1) - .5) * 2; tuile('jersey', (np.sin(c * np.pi) ** .5) * (.55 + .45 * v_) * .85 + fil * .3, 1.1)
c = (X * 4) % 1; v_ = np.abs(((Y * 6 + np.abs(c - .5) * 1.6) % 1) - .5) * 2; tuile('laine', np.sin(c * np.pi) ** .6 * (.35 + .65 * np.sin(v_ * np.pi / 2)) * .8 + flt(rr.normal(0, 1, (n, n)), 50) * .3, 2.2)
tuile('cuir', cel ** .5 * .55 + flt(rr.normal(0, 1, (n, n)), 12) * .45, 1.2)
b_ = np.zeros((n, n)); [b_.__iadd__(np.clip(1 - np.hypot((X - a + .5) % 1 - .5, ((Y - bb + .5) % 1 - .5) * .6) * 26, 0, 1)) for a, bb in rr.random((700, 2))]; tuile('eponge', np.clip(b_, 0, 1) * .8 + fil * .3, 2.)
tuile('nylon', np.where(dessus, warp, weft) * .3 + flt(rr.normal(0, 1, (n, n)), 6) * .5, .6); tuile('plastique', flt(rr.normal(0, 1, (n, n)), 30) * .3, .3); tuile('caoutchouc', flt(rr.normal(0, 1, (n, n)), 20) * .3, .4)
print(sum(os.path.getsize(OUT + '/' + f) for f in os.listdir(OUT)) / 1e6, 'Mo')
