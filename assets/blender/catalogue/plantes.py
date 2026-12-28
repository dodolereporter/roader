"""Famille plantes : pots, suspensions et bouquets."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

POTS = ['terre_cuite', 'ceramique', 'email', 'vert', 'ocre', 'cuivre', 'rotin']


def liane(p, pts, taille, r, pas=.045, m='feuille', forme='coeur'):
    """Tige souple garnie de feuilles alternées qui pendent."""
    P = courbe(pts, 5); p.tube(P, .0019, 'feuille', 3); d = 0; k = r.randrange(2)
    for a, b in zip(P, P[1:]):
        d += (b - a).length
        if d < pas: continue
        d = 0; k += 1; t = (b - a).normalized(); lat = t.cross(Vector((r.uniform(-.4, .4), r.uniform(-.4, .4), 1)) if abs(t.z) < .9 else Vector((cos(k * 2.4), sin(k * 2.4), 0))); lat = lat.normalized() * (1 if k % 2 else -1); s = taille * r.uniform(.75, 1.15)
        c = b + lat * s * .45 + Vector((0, 0, .15 * s)); p.tube([b, c, c + (lat * .7 + Vector((0, 0, -.9)) + t * .3).normalized() * s * .16], .0012, 'feuille', 3, bouts=False); p.feuille(c, lat * .7 + Vector((0, 0, -.9)) + t * .3, s, s * .82, m if r.random() > .16 else 'feuille_claire', forme, .45, haut=lat + Vector((0, 0, .9)), nu=2, nv=3 if forme == 'coeur' else 4)


def suspente(p, r, z0, z1, n=3, m='corde'):
    """Macramé : cordons noués du crochet au pot."""
    for i in range(n):
        a = 2 * pi * i / n + .5; p.lisse([(0, 0, z1), (r * .55 * cos(a), r * .55 * sin(a), z0 + (z1 - z0) * .45), (r * 1.06 * cos(a), r * 1.06 * sin(a), z0)], .0026, m, 6, 6); p.boule(.0065, (r * .55 * cos(a), r * .55 * sin(a), z0 + (z1 - z0) * .45), m, 8, 6)


@fiche('pothos', 'Pothos retombant', (.46, .80, .40), 2.4, 24, 'caravane', 'peu commun', ('delta', 'mediterranee', 'plages'), 'ceramique', POTS, surface=False)
def _(p, o):
    """À poser au bord d'une étagère ou d'un placard : les lianes descendent jusqu'au pied de l'objet."""
    r = p.rnd; z = .56; pot(p, (0, -.10, z), .068, .115, 'ceramique')
    for i in range(12):
        a = pi * (.02 + .96 * i / 11); L = (.30, .50, .40, .16, .55, .34, .22, .47, .26, .53, .30, .42, .20)[i]; c, s = cos(a), sin(a) * .8 + .12; liane(p, [(.03 * c, -.10 + .03 * s, z + .10), (.075 * c, -.10 + .075 * s, z + .155), (.13 * c, -.10 + .15 * s, z + .08), (.155 * c + .02 * sin(i), -.10 + .18 * s, z - L * .45), (.165 * c + .03 * sin(i * 2.1), -.10 + .17 * s, z + .02 - L)], .066, r, .046)
    for i in range(30): a = r.random() * 6.28; q = r.uniform(.3, 1); b = Vector((.05 * q * cos(a), -.10 + .05 * q * sin(a), z + .10)); c = b + Vector((cos(a) * .06 * q, sin(a) * .06 * q, .05 + .09 * (1.1 - q))); p.tube([b, b.lerp(c, .5) + Vector((0, 0, .015)), c], .0013, 'feuille', 3, bouts=False); p.feuille(c, (cos(a), sin(a), .1 - .4 * q), .066, .056, 'feuille' if i % 5 else 'feuille_claire', 'coeur', .5, nu=2, nv=3)


@fiche('lierre_suspendu', 'Lierre en macramé', (.36, .90, .36), 2.2, 28, 'caravane', 'peu commun', ('foret', 'bocage', 'delta'), 'terre_cuite', POTS)
def _(p, o):
    r = p.rnd; z = .40; pot(p, (0, 0, z), .075, .12, 'terre_cuite', evase=.70); p.tube(cercle(.079, (0, 0, z + .100), 30), .0035, 'corde', 4, ferme=True); suspente(p, .073, z + .10, .885)
    for i in range(3): a = 2 * pi * i / 3 + .5; p.lisse([(.078 * cos(a), .078 * sin(a), z + .10), (.066 * cos(a + .6), .066 * sin(a + .6), z + .04), (0, 0, z - .012)], .0026, 'corde', 6, 5)
    for i in range(9): p.lisse([(0, 0, z - .01), (.006 * cos(i * .698), .006 * sin(i * .698), z - .05), (.014 * cos(i * .698), .014 * sin(i * .698), z - .10)], .0014, 'corde', 3, 2)
    p.tube(cercle(.016, (0, 0, .884), 16, 'xz'), .0026, 'laiton', 7, ferme=True)
    for i in range(9): a = 2 * pi * i / 9 + r.uniform(-.2, .2); L = r.uniform(.12, .42); c, s = cos(a), sin(a); liane(p, [(.03 * c, .03 * s, z + .10), (.08 * c, .08 * s, z + .15), (.125 * c, .125 * s, z + .07), (.14 * c, .14 * s, z - L * .5), (.145 * c + .02 * sin(i), .145 * s, z - L)], .046, r, .043, 'feuille', 'fente')
    for i in range(22): a = r.random() * 6.28; q = r.uniform(.2, 1); p.tube([(.02 * q * cos(a), .02 * q * sin(a), z + .10), (.06 * q * cos(a), .06 * q * sin(a), z + .127 + .05 * (1 - q))], .0009, 'feuille', 3, bouts=False); p.feuille((.06 * q * cos(a), .06 * q * sin(a), z + .125 + .05 * (1 - q)), (cos(a), sin(a), .3), .045, .036, 'feuille', 'coeur', .4, nu=2, nv=3)


@fiche('bouquet', 'Bouquet des champs dans un bocal', (.26, .40, .26), 1.1, 12, 'campagne', 'commun', ('bocage', 'montagne', 'plaine', 'mediterranee'), 'fleur', ['fleur', 'fleur_blanche', 'fleur_jaune', 'rouge', 'rose'])
def _(p, o):
    r = p.rnd; p.tour([(0, 0), (.040, 0), (.046, .005), (.048, .02), (.048, .095), (.036, .118), (.034, .128), (.038, .134), (.036, .135), (.031, .127)], 'verre', 28); p.tour([(0, .004), (.043, .005), (.045, .02), (.045, .085), (0, .085)], 'eau', 24); p.tube(cercle(.0365, (0, 0, .120), 26), .0024, 'corde', 4, ferme=True)
    for i in range(25):
        a = i * 2.4; q = (i / 25) ** .5; h = .37 - .12 * q * q - r.random() * .05; b = Vector((-.022 * cos(a), -.022 * sin(a), .012)); m = Vector((.018 * q * cos(a), .018 * q * sin(a), .130)); t = Vector((.108 * q * cos(a), .108 * q * sin(a), h)); C = courbe([b, m, t], 3); p.tube(C, .0013, 'feuille' if i % 3 else 'feuille_claire', 3)
        k = i % 5
        if k in (0, 1):  # lavande
            for j in range(9): w = j * 2.1; z_ = t + Vector((.0045 * cos(w) * (1 - j / 12), .0045 * sin(w) * (1 - j / 12), .0056 * j - .012)); p.boule(.0052 * (1.1 - j / 14), z_, 'fleur', 5, 3, (1, 1, 1.4))
        elif k == 2:  # ombelle blanche
            for j in range(10): w = j * 2.4; s = .024 * (j / 10) ** .5; e = t + Vector((s * cos(w), s * sin(w), .016 - s * .25)); p.tube([t, e], .0005, 'feuille_claire', 3, bouts=False); p.boule(.0054, e, 'fleur_blanche', 5, 3, (1, 1, .55))
        elif k == 3:  # marguerite
            n = Vector((cos(a) * q, sin(a) * q, .9)).normalized(); s = n.orthogonal().normalized(); u = n.cross(s)
            for j in range(12): w = 2 * pi * j / 12; d = s * cos(w) + u * sin(w); p.feuille(t + d * .003, d + n * .15, .017, .0065, 'fleur_blanche', 'ovale', .3, n, 1, 2)
            p.boule(.0052, t + n * .002, 'fleur_jaune', 8, 4, (1, 1, .6))
        else:
            for j in range(7): w = 2 * pi * j / 7; p.feuille(t, (cos(w), sin(w), .9), .016, .010, 'fleur_jaune', 'rond', -.3, nu=2, nv=2)
        if i % 2: d = Vector((cos(a + 1), sin(a + 1), .7)); p.feuille(C[4], d, .055, .011, 'feuille', 'lance', .5, nu=2, nv=3)


@fiche('cactus', 'Cactus cierge', (.20, .42, .18), 2.6, 16, 'campagne', 'commun', ('canyon', 'dunes', 'steppe', 'saline'), 'terre_cuite', POTS)
def _(p, o):
    pot(p, (0, 0, 0), .068, .11, 'terre_cuite')
    def tige(P, R_, n=11):
        C = courbe(P, 7 if len(P) < 4 else 4); N = len(C)
        def f(u, v):
            i = min(N - 1, int(v * (N - 1) + .5)); t = (C[min(N - 1, i + 1)] - C[max(0, i - 1)]).normalized(); s = Vector((0, 1, 0)); w = s.cross(t).normalized(); s = t.cross(w); a = 2 * pi * u; k = min(1, (1 - v) * N / (4.2 if len(P) < 4 else 2.6)); r_ = R_ * (1 + .13 * cos(n * a)) * math.sqrt(max(0, 1 - (1 - k) ** 2)); return C[i] + (w * cos(a) + s * sin(a)) * r_
        p.nappe(f, n * 4, N - 1, 'feuille')
        for i in range(2, N - 2, 1):
            for j in range(n):
                q = Vector(f(j / n, i / (N - 1))); d = (q - C[i]).normalized()
                for e in (-.6, .2, .8): w = Vector((-d.y, d.x, .3)) * .0006; b = q - d * .002; p.brut([b - w, b + w, q + (d + Vector((0, 0, e)) + Vector((-d.y, d.x, 0)) * (e * .5)).normalized() * .009], [[0, 1, 2]], 'fleur_blanche')
    tige([(0, 0, .09), (.002, 0, .22), (0, 0, .395)], .031); tige([(.02, 0, .19), (.062, 0, .205), (.076, 0, .245), (.077, 0, .32)], .019, 9); tige([(-.02, .0, .235), (-.056, 0, .25), (-.068, 0, .285), (-.068, 0, .335)], .016, 9)
    for j in range(9): w = 2 * pi * j / 9; p.feuille((0, 0, .392), (cos(w), sin(w), 1.0), .024, .010, 'rose', 'ovale', -.2, nu=2, nv=3)


@fiche('succulentes', 'Jardinière de succulentes', (.36, .13, .13), 1.8, 14, 'campagne', 'commun', ('mediterranee', 'canyon', 'volcan', 'steppe'), 'bois_clair', ['bois_clair', 'vieux_bois', 'terre_cuite', 'ceramique', 'cuivre'])
def _(p, o):
    for k in (-1, 1): p.boite((.355, .010, .075), (0, k * .056, .0375), 'bois_clair', .002, 1, 0); p.boite((.010, .104, .075), (k * .172, 0, .0375), 'bois_clair', .002, 1, 1)
    p.boite((.335, .104, .055), (0, 0, .0335), 'terre', .002); r = p.rnd
    [p.boule(r.uniform(.003, .007), (r.uniform(-.16, .16), r.uniform(-.045, .045), .063), 'pierre', 6, 4) for _ in range(32)]
    def rosette(x, y, s, m, n=26, forme='ovale'):
        for i in range(n): a = i * 2.4; q = (i + 1) / n; p.feuille((x + .1 * s * q * cos(a), y + .1 * s * q * sin(a), .062 + .28 * s * (1 - q)), (cos(a), sin(a), 1.5 * (1 - q) + .22), s * (.35 + .55 * q), s * .36, m, forme, -.35, nu=2, nv=5, creux=.5)
    rosette(-.115, 0, .054, 'feuille_claire', 34); rosette(-.012, .008, .044, 'rose', 30); rosette(.075, -.015, .036, 'feuille', 30, 'lance')
    for i in range(16): a = i * 2.4; q = (i / 16) ** .5; x, y = .138 + .022 * q * cos(a), .012 + .025 * q * sin(a); h = .055 - .025 * q; p.tube([(x, y, .055), (x + .006 * q * cos(a), y + .006 * q * sin(a), .062 + h)], [.0045, .0055], 'feuille_claire', 8); p.boule(.0058, (x + .006 * q * cos(a), y + .006 * q * sin(a), .062 + h), 'rose', 8, 6)


@fiche('monstera', 'Monstera en panier', (.70, .92, .70), 5, 36, 'années 60', 'peu commun', ('plages', 'delta'), 'rotin', ['rotin', 'ceramique', 'terre_cuite', 'cuivre'])
def _(p, o):
    p.tour([(0, 0), (.115, 0), (.125, .01), (.150, .12), (.145, .22), (.148, .235), (.138, .235), (.132, .20), (0, .20)], ['rotin'] * 7 + ['terre'], 36); p.tube(cercle(.144, (0, 0, .235), 36), .007, 'rotin', 5, ferme=True); r = p.rnd
    for i in range(13):
        a = i * 2.4 + .3; q = .45 + .55 * (i / 13); h = .84 - .46 * q * (.6 + .4 * r.random()); b = Vector((.04 * cos(a), .04 * sin(a), .19)); t = Vector((.20 * q * cos(a), .20 * q * sin(a), h)); p.lisse([b, b.lerp(t, .5) + Vector((-.02 * cos(a), -.02 * sin(a), .06)), t], .0050, 'feuille', 5, 4); L = .20 + .06 * r.random(); d = Vector((cos(a), sin(a), -.35)).normalized(); s = d.cross(Vector((0, 0, 1))).normalized(); n = s.cross(d)
        # feuille découpée : limbe continu près de la nervure, entaillé depuis le bord vers la pointe
        V_ = sorted([0, .05, .12, .92, .97, 1] + [w + e for w in (.22, .36, .50, .64, .78) for e in (-.055, -.012, .004, .020, .062)]); W = L * .50
        for k in (-1, 1):
            def f(u, v, k=k):
                v = V_[min(len(V_) - 1, round(v * (len(V_) - 1)))]; pf = max(0, 1 - ((v - .30) / .72) ** 2) ** .6 if v > .30 else (1 - ((.30 - v) / .42) ** 2) ** .5; x = (u if k > 0 else 1 - u); fente = any(abs(v - w - .004) < .009 for w in (.22, .36, .50, .64, .78)); q_ = x * pf * (.40 if fente else 1); g = v + .15 * q_ * (.75 - v) - .16 * x * max(0, .12 - v) * 4
                return t + d * L * g * 1.05 + s * k * W * q_ + n * (.13 * L * q_ - .30 * L * g * g - .14 * L * q_ * q_ + .012 * L * math.sin(v * 45) * q_)
            p.nappe(f, 2, len(V_) - 1, 'feuille')
        p.tube([t + d * L * 1.05 * g - n * (.30 * L * g * g - .001) for g in (j / 8 for j in range(9))], [.0028 * (1 - .09 * j) for j in range(9)], 'feuille_claire', 3)


@fiche('aromates', 'Trois pots d’aromates', (.36, .24, .13), 2, 14, 'caravane', 'commun', ('mediterranee', 'bocage'), 'email', ['email', 'terre_cuite', 'cuivre', 'vert', 'ocre'])
def _(p, o):
    p.boite((.36, .125, .012), (0, 0, .006), 'bois_clair', .003, 1, 0); r = p.rnd
    for i, (x, m, f, L, W, n) in enumerate(((-.115, 'feuille', 'ovale', .030, .021, 44), (0, 'feuille_claire', 'lance', .070, .0040, 42), (.115, 'feuille', 'rond', .015, .012, 74))):
        pot(p, (x, 0, .012), .048, .085, 'email', evase=.84); p.nappe(lambda u, v: (x + (.0431 + .0018 * v) * sin(.62 * (.5 - u)), (.0431 + .0018 * v) * cos(.62 * (.5 - u)), .042 + .024 * v), 6, 1, 'papier', None, .0008)
        for j in range(n):
            a = r.random() * 6.28; q = r.random() ** .5; h = (.075 if i != 1 else .02) * (1.1 - q * q) * r.uniform(.5, 1.15); b = Vector((x + .028 * q * cos(a), .028 * q * sin(a), .082)); t = b + Vector((.022 * q * cos(a), .022 * q * sin(a), h))
            p.tube([b - Vector((0, 0, .012)), t + Vector((cos(a), sin(a), 0)) * .002], .0008, m, 3, bouts=False)
            p.feuille(t, (cos(a), sin(a), .2 if i != 1 else 1.5 + r.random()), L * r.uniform(.8, 1.2), W, m, f, .5, nu=2, nv=3)


@fiche('fougere', 'Fougère en cache-pot de cuivre', (.56, .42, .56), 2.6, 20, 'campagne', 'commun', ('foret', 'delta', 'falaises'), 'cuivre', POTS)
def _(p, o):
    pot(p, (0, 0, 0), .085, .13, 'cuivre', evase=.70); r = p.rnd
    for i in range(26):
        a = i * 2.4; q = .35 + .65 * ((i + 1) / 26); c, s = cos(a), sin(a); L = .27 * (.75 + .25 * q); C = courbe([(.02 * c, .02 * s, .11), (.06 * q * c, .06 * q * s, .11 + .20 * (1.25 - q)), (.55 * L * q * c, .55 * L * q * s, .11 + .27 * (1.22 - .8 * q)), (L * q * c, L * q * s, .11 + .20 * (1.05 - 1.1 * q))], 5); p.tube(C, .0014, 'feuille_claire', 3)
        for j in range(2, len(C) - 1):
            t = (C[j + 1] - C[j]).normalized(); lat = t.cross(Vector((0, 0, 1))).normalized(); w = .050 * sin(pi * (j - 1.5) / (len(C) - 1.2)) ** .8
            for k in (-1, 1): p.feuille(C[j], lat * k + t * .45 + Vector((0, 0, -.12)), max(.008, w), .0215, 'feuille' if i % 4 else 'feuille_claire', 'lance', .25, nu=1, nv=2)


construit('plantes', 'Plantes')
