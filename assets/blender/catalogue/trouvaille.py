"""Famille trouvaille : ce que l'on achète ou trouve pour s'habiller et personnaliser. Rien n'y montre ce que c'est : seulement une teinte (docs/CONTRATS.md, « Acquis et magasins »)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

TISSUS = ['toile', 'laine', 'velours_vert', 'rideau', 'orange_tissu', 'creme_tissu']


@fiche('acquis_habit', 'Vêtement plié', (.32, .10, .26), .7, 18, 'route', 'commun', (), 'toile', TISSUS)
def _(p, o):
    # une seule étoffe repliée en accordéon : les plis arrondis se voient devant, les bords libres sur les côtés
    H = [.008, .025, .042, .060]; S = []
    for i, z in enumerate(H):
        a, b = (-.112, .112) if i % 2 == 0 else (.112, -.112); S += [(a + (b - a) * k / 9, z + .002 * sin(k * 1.7 + i)) for k in range(10)]
        if i < 3: c = (z + H[i + 1]) / 2; r = (H[i + 1] - z) / 2; s = 1 if b > 0 else -1; S += [(b + s * r * 1.5 * sin(pi * k / 6), c - r * cos(pi * k / 6)) for k in range(1, 6)]
    N = len(S) - 1
    def pli(u, v):
        y, z = S[round(v * N)]; x = (.5 - u) * (.304 + .008 * sin(v * 11)); e = max(0, abs(2 * u - 1) - .82) / .18; return (x, y + .0025 * sin(x * 31 + v * 8), z - .0035 * e * e * (z / .06) + .0016 * sin(x * 23 + v * 17))
    p.nappe(pli, 22, N, 'toile', None, .0075)
    # dessus : épaule ronde, manche rabattue, patte de boutonnage
    p.nappe(lambda u, v: ((.5 - u) * .296, -.108 + .216 * v, .0695 + .010 * (1 - (2 * u - 1) ** 4) * (1 - (2 * v - 1) ** 6) + .0014 * sin(u * 19 + v * 5)), 22, 16, 'toile', None, .005)
    for k in (-1, 1): p.nappe(lambda u, v, k=k: (k * (.052 + .078 * u), -.070 + .176 * v - .02 * u, .0815 + .0045 * sin(pi * u) - .010 * max(0, u - .7) / .3), 8, 12, 'toile', None, .004)
    p.boite((.030, .204, .004), (0, .002, .0835), 'toile', .0015, 2); [p.cyl(.0056, .0026, (0, -.052 + .046 * i, .0865), 'os', 14, b=.0008) for i in range(4)]; p.couture([(.0125, -.095 + .012 * i, .0862) for i in range(17)], 'creme', .0006, .009); p.couture([(-.0125, -.095 + .012 * i, .0862) for i in range(17)], 'creme', .0006, .009)
    # col rabattu
    def col(u, v): a = pi * (u - .5) * 1.25; r = .052 + .024 * v; return (r * sin(a), -.092 + .040 * (1 - cos(a)) * 1.3 + .018 * v, .0875 + .013 * sin(pi * min(1, v * 1.1)) - .002 * v)
    p.nappe(col, 20, 6, 'toile', None, .0035)
    p.nappe(lambda u, v: (.096 + .034 * (u - .5), .082 + .058 * v, .088 - .030 * v * v), 2, 8, 'papier', None, .0008); p.lisse([(.096, .070, .087), (.094, .080, .092), (.096, .090, .088)], .0008, 'corde', 5, 4)


@fiche('acquis_pot', 'Pot de peinture', (.18, .20, .17), 1.4, 16, 'atelier', 'commun', (), 'peinture', ['peinture', 'creme', 'ocre', 'rouge', 'bleu', 'blanc'])
def _(p, o):
    r = .080; p.tourne((0, 0, 0), r, [(0, .004), (.93, .004), (.97, 0), (1.02, .001), (1.03, .006), (1, .010), (1, .172), (1.035, .176), (1.045, .183), (1.02, .189), (.965, .189), (.955, .180), (.90, .179), (.89, .184), (.60, .1855), (.58, .183), (0, .183)], 'inox', 44)
    p.tourne((0, 0, 0), r, [(1.004, .034), (1.010, .036), (1.010, .148), (1.004, .150)], 'papier', 44); p.tourne((0, 0, 0), r, [(1.011, .058), (1.016, .059), (1.016, .121), (1.011, .122)], 'peinture', 44)  # étiquette : la teinte, rien d'autre
    # coulure passée par-dessus bord, plus épaisse au bout
    def coul(a, l, w, z0=.186):
        def f(u, v):
            t = v * l; g = .0052 + (w * r / 2 - .0052) * max(0, 1 - t / .016) ** 2.2 + .0016 * max(0, 1 - abs(l - .0075 - t) / .012); b = max(0, t - (l - .0068)) / .0068; q = a + (2 * u - 1) * g / r * math.sqrt(max(0, 1 - b * b)) + .010 * sin(t * 90 + a * 9); e = .0022 + .0022 * v ** 3; bord = 1.048 if v < .10 else 1.018; return ((r * bord + e * (1 - (2 * u - 1) ** 4)) * sin(q), (r * bord + e * (1 - (2 * u - 1) ** 4)) * cos(q), z0 - l * v)
        p.nappe(f, 8, 26, 'peinture', ep=.0008)
    coul(.58, .094, .36); coul(.74, .050, .24); coul(1.02, .066, .26); coul(.26, .034, .30)
    p.nappe(lambda u, v: ((.84 + .17 * v) * r * sin(.12 + 1.05 * u), (.84 + .17 * v) * r * cos(.12 + 1.05 * u), .1862 + .0034 * sin(pi * v)), 14, 4, 'peinture', ep=.001)
    p.nappe(lambda u, v: (lambda a, q: (q * cos(a) - .018, q * sin(a) - .012, .1868))(2 * pi * u, .020 * v * (1 + .22 * sin(3 * 2 * pi * u + 1))), 22, 3, 'peinture')
    for k in (-1, 1): p.cyl(.0105, .008, (k * (r + .003), 0, .150), 'inox', 14, 'X', b=.002)
    p.lisse([(-(r + .008), 0, .150), (-(r + .007), .030, .118), (-.055, .084, .090), (0, .098, .084), (.055, .084, .090), (r + .007, .030, .118), (r + .008, 0, .150)], .0017, 'acier', 6, 6)  # anse retombée
    p.tube([(-.030, .0955, .085), (0, .0985, .084), (.030, .0955, .085)], .0062, 'bois_clair', 12)


@fiche('acquis_planche', 'Planche cartonnée', (.24, .012, .32), .12, 10, 'route', 'commun', (), 'vinyl_ocre', ['vinyl_ocre', 'vinyl_rouge', 'vinyl_bleu', 'vinyl_vert', 'vinyl_blanc', 'vinyl_orange'])
def _(p, o):
    c = lambda x, y: .0060 * (max(0, (x + y - .16) / .12) ** 2) + .0012 * sin(x * 14 + y * 9)  # un coin rebique
    for w, d, z, m, e in ((.24, .32, .0012, 'carton', .0016), (.228, .306, .0030, 'papier', .0005)): p.nappe(lambda u, v, w=w, d=d, z=z: (w * (u - .5), d * (v - .5), z + c(w * (u - .5), d * (v - .5))), 18, 22, m, None, e)
    # découpes toutes simples, retournées : la teinte seulement
    def piece(cx, cy, w, h, n=2.6, a=0):
        def f(u, v): t = 2 * pi * u; q = (abs(cos(t)) ** n + abs(sin(t)) ** n) ** (-1 / n) * v; x, y = q * cos(t) * w / 2, q * sin(t) * h / 2; X, Y = cx + x * cos(a) - y * sin(a), cy + x * sin(a) + y * cos(a); return (X, Y, .0040 + c(X, Y))
        p.nappe(f, 30, 2, 'vinyl_ocre', None, .0005)
    for q in ((-.052, .088, .088, .088, 2), (.056, .096, .080, .060, 6), (.056, .034, .080, .038, 6), (-.052, .004, .092, .052, 6), (.056, -.026, .064, .064, 2), (0, -.090, .188, .058, 8)): piece(*q)
    p.nappe(lambda u, v: (.21 * (u - .5), -.150 + .020 * v, .0038 + c(.21 * (u - .5), -.15 + .02 * v)), 8, 2, 'carton'); p.cyl(.0060, .0012, (0, .146, .0042), 'noir', 16)


@fiche('acquis_rouleau', 'Rouleau d’étoffe', (.60, .11, .11), 1.8, 22, 'route', 'commun', (), 'velours_vert', ['velours_vert', 'toile', 'orange_tissu', 'rideau', 'jute', 'creme_tissu'])
def _(p, o):
    T_, n = 5, 34; r = lambda a: .0235 + .0258 * a / T_
    def spi(u, v): a = v * T_; t = 2 * pi * a + 2.2; q = r(a) * (1 + .010 * sin(3 * t + a)); d = .0035 * sin(a * 5.3) + .0015 * sin(t); return ((u - .5) * .545 + d, q * cos(t), .054 + q * sin(t))
    p.nappe(spi, 6, T_ * n, 'velours_vert', None, .0036)
    a = 2 * pi * T_ + 2.2; y0, z0 = r(T_) * cos(a), .054 + r(T_) * sin(a); p.nappe(lambda u, v: ((u - .5) * .545 + .002 * sin(v * 6), y0 - .050 * v * sin(a) + .004 * sin(u * 9) * v, z0 + .050 * v * cos(a) - .004 * v * v), 10, 5, 'velours_vert', None, .0036)  # pan libre
    for q, w in ((.0200, .60), (.0165, .60)): p.nappe(lambda u, v, q=q, w=w: (w * (u - .5), q * cos(2 * pi * v) * (1 if q > .018 else -1), .054 + q * sin(2 * pi * v)), 1, 24, 'carton')
    for k in (-1, 1): p.nappe(lambda u, v, k=k: (k * .30, (.0165 + .0035 * v) * cos(2 * pi * u * k), .054 + (.0165 + .0035 * v) * sin(2 * pi * u * k)), 24, 1, 'carton')
    for x in (-.165, .165):
        p.nappe(lambda u, v, x=x: (x + (u - .5) * .016, .0532 * cos(2 * pi * v), .054 + .0532 * sin(2 * pi * v)), 1, 40, 'creme_tissu', None, .001); p.lisse([(x, .010, .1075), (x + .020, .024, .1120), (x + .034, .012, .1085), (x, .010, .1080), (x - .022, -.006, .1115), (x - .034, .006, .1080), (x, .010, .1075)], .0022, 'creme_tissu', 6, 4)


@fiche('acquis_piece', 'Caisse de pièce auto', (.82, .36, .82), 9, 30, 'atelier', 'commun', (), 'bois_clair', ['bois_clair', 'vieux_bois', 'bois_peint'])
def _(p, o):
    g = p.rnd; e = .014; L = .82
    for x in (-.36, 0, .36): p.boite((.075, L - .02, .050), (x, 0, .025), 'bois_clair', .003, 1, 1)
    for i in range(7): p.boite((L, .098, e), (0, -.36 + .12 * i, .057), 'bois_clair', .002, 1, 0)
    for sx in (-1, 1):
        for sy in (-1, 1): p.boite((.045, .045, .285), (sx * .365, sy * .365, .207), 'bois_clair', .003, 1, 2)
    for i, z in enumerate((.115, .205, .300)):
        for s in (-1, 1):
            j = g.uniform(-.004, .004); p.boite((L, e, .068), (0, s * .395, z + j), 'bois_clair', .002, 1, 0); p.boite((e, .776, .068), (s * .395, 0, z - j), 'bois_clair', .002, 1, 1)
            p.vis([(k * .365 + q, s * .4025, z + j + w) for k in (-1, 1) for q, w in ((-.012, .015), (.012, -.015))], 'acier', .0035); p.vis([(s * .4025, k * .365 + q, z - j + w) for k in (-1, 1) for q, w in ((-.012, .015), (.012, -.015))], 'acier', .004, 'X')
    # paille de calage, emballage de papier brun ficelé : la pièce elle-même est dessinée par le jeu
    p.nappe(lambda u, v: ((u - .5) * .76, (v - .5) * .76, .225 + .020 * sin(u * 21) * sin(v * 17) + .012 * sin(u * 47 + v * 39)), 16, 16, 'foin'); [p.lisse([(x + .06 * k * cos(a), y + .06 * k * sin(a), .236 + .022 * sin(pi * k / 3)) for k in range(4)], .0022, 'paille', 4, 3) for x, y, a in ((g.uniform(-.31, .31), g.uniform(-.31, .31), g.uniform(0, 6.28)) for _ in range(20))]
    def paquet(u, v): t = 2 * pi * u; q = .285 * min(1, 1.35 * sin(pi * min(1, v * 1.02) / 2 + .02)) * (1 + .018 * sin(9 * t) + .010 * sin(23 * t + 4 * v)); return (q * cos(t), q * sin(t), .330 - .115 * v ** 5 + .006 * sin(7 * t) * v)
    p.nappe(paquet, 40, 9, 'carton'); [p.lisse([(.292 * s * (1 if a else 0), .292 * s * (0 if a else 1), .334 - .085 * abs(s) ** 6) for s in (k / 5 - 1 for k in range(11))], .0032, 'corde', 6, 2) for a in (0, 1)]; p.tourne((0, 0, .334), .016, [(0, 0), (1, .002), (.9, .012), (0, .016)], 'corde', 10)
    p.nappe(lambda u, v: (.08 + .15 * u, .4022, .178 + .070 * v), 2, 2, 'papier', None, .0008)


@fiche('carte_ecrite', 'Carte postale écrite', (.148, .105, .004), .01, 6, 'route', 'rare', (), None, None, wall=True)
def _(p, o):
    # côté écrit : traits de plume illisibles, adresse, timbre sans tampon, coins usés
    w, h, c = .148, .105, .0045
    def bord(u, v): x, z = w * (.5 - u), h * v; k = max(0, abs(x) + abs(z - h / 2) - (w / 2 + h / 2 - c)) / 2; return (x - math.copysign(k, x), .0012 * ((2 * u - 1) ** 2) * (1 - v) + .0018 * max(0, (u + v - 1.6) / .4) ** 2, z - math.copysign(k, z - h / 2))
    p.nappe(bord, 20, 14, 'papier', None, .0008)
    y = lambda x, z: bord(.5 - x / w, z / h)[1] + .00015; g = p.rnd
    def ligne(x0, x1, z, m='bleu', r=.00026, a=.0011):
        # cursive : boucles penchées, quelques hampes et jambages
        n = max(10, int(abs(x1 - x0) / .00034)); P = []
        for i in range(n + 1): t = i * .82; e = int(t / (2 * pi)); k = (1, .9, 2.1, .8, 1.1, -1.7, .95, 1.9)[(e * 5 + int(z * 9000)) % 8]; h = a * k * (1 - cos(t)) / 2; x = x0 + (x1 - x0) * i / n + .00042 * sin(t) - .35 * h; P.append((x, y(x, z + h), z + h))
        p.tube(P, r, m, 3)
    p.tube([(-.002, y(-.002, q), q) for q in (.010, .050, .094)], .0002, 'noyer', 3)
    for i in range(8):  # le lecteur voit +X à gauche
        x = .067; fin = .006 if i < 7 else .040
        while x > fin + .006: l = g.uniform(.007, .017); ligne(x, max(fin, x - l), .089 - .0098 * i); x -= l + .0035
    for i, l in enumerate((.044, .050, .036)): p.tube([(-.012, y(-.012, .050 - .013 * i), .0485 - .013 * i), (-.066, y(-.066, .05 - .013 * i), .0485 - .013 * i)], .00015, 'noyer', 3); ligne(-.013, -.013 - l, .0515 - .013 * i, 'bleu', .0003, .0018)
    X, Z = -.0585, .0860; p.nappe(lambda u, v: (X + .020 * (.5 - u), y(X, Z) + .0003, Z + .024 * (v - .5)), 1, 1, 'creme'); p.nappe(lambda u, v: (X + .0155 * (.5 - u), y(X, Z) + .00045, Z + .019 * (v - .5)), 1, 1, 'vert'); p.nappe(lambda u, v: (X + .0155 * (.5 - u), y(X, Z) + .0006, Z - .0095 + .019 * v * (.30 + .28 * sin(pi * u) ** 2)), 12, 1, 'bois_clair'); p.cyl(.0024, .0002, (X + .003, y(X, Z) + .0006, Z + .0045), 'ocre', 12, 'Y')
    p.nappe(lambda u, v: (w * (u - .5) * .97, -.0011, .0016 + (h - .0032) * v), 1, 1, 'carton')


construit('trouvaille', 'Trouvailles à porter et à poser')
