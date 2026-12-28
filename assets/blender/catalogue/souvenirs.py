"""Famille souvenirs : ce qu’on rapporte de chaque région traversée."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

MONT = ('haute', 'montagne', 'toundra')
COTE = ('plages', 'falaises', 'delta')
CHAUD = ('dunes', 'canyon', 'saline')


def sapin(p, c, h):
    with p.en(T(*c)): p.cyl(h * .05, h * .25, (0, 0, h * .12), 'noyer', 6); [p.tour([(0, h * z), (h * r, h * z), (h * r * .25, h * (z + .30)), (0, h * (z + .34))], 'vert', 9) for z, r in ((.18, .30), (.40, .24), (.64, .16))]


def maisonnette(p, c, w, d, h, mur, toit, a=0):
    with p.en(T(*c), R('Z', a)):
        p.boite((w, d, h), (0, 0, h / 2), mur, w * .02); p.brut([(-w * .58, -d * .62, h * .94), (w * .58, -d * .62, h * .94), (w * .58, d * .62, h * .94), (-w * .58, d * .62, h * .94), (-w * .58, 0, h * 1.6), (w * .58, 0, h * 1.6)], [[0, 1, 5, 4], [2, 3, 4, 5], [3, 0, 4], [1, 2, 5], [3, 2, 1, 0]], toit)
        p.boite((w * .2, d * .04, h * .5), (0, d * .5, h * .26), 'noyer', 0); [p.boite((w * .16, d * .04, h * .24), (k * w * .30, d * .5, h * .55), 'vinyl_ocre', 0) for k in (-1, 1)]


@fiche('boule_neige', 'Boule à neige des sommets', (.11, .13, .11), .55, 18, 'souvenir', 'commun', MONT, 'noyer', ['noyer', 'rouge', 'bleu', 'vert'])
def _(p, o):
    p.tour([(0, 0), (.050, 0), (.053, .004), (.050, .014), (.045, .020), (.047, .028), (.041, .033), (0, .033)], 'noyer', 36); p.tour([(.0455, .0215), (.0480, .024), (.0460, .027)], 'laiton', 36)
    n = 10; p.tour([(.0505 * cos(a), .075 + .0505 * sin(a)) for a in (math.radians(-56 + 146 * i / n) for i in range(n + 1))], 'verre', 30); p.tour([(0, .031), (.0290, .031), (.0360, .043), (.028, .047), (.012, .052), (0, .053)], 'neige', 24)
    maisonnette(p, (-.004, .002, .049), .024, .018, .013, 'bois_clair', 'neige', -14); sapin(p, (.020, -.002, .045), .034); sapin(p, (-.024, -.006, .045), .028); sapin(p, (.010, -.018, .048), .040); g = p.rnd
    [p.boule(.0012, (.042 * sin(b) * cos(a), .042 * sin(b) * sin(a), .078 + .040 * cos(b)), 'neige', 4, 3) for a, b in ((g.random() * 6.28, .25 + 1.1 * g.random()) for _ in range(34))]


@fiche('phare_souvenir', 'Phare miniature lumineux', (.11, .29, .11), .7, 26, 'souvenir', 'peu commun', ('falaises', 'plages'), 'blanc', ['blanc', 'creme'], light=dict(color='#ffd27a', power=.35))
def _(p, o):
    g = p.rnd; p.loft([[(r * (1 + .10 * sin(3 * t + k)) * cos(t), r * (1 + .08 * cos(4 * t + k)) * sin(t), z) for t in (2 * pi * i / 18 for i in range(18))] for k, (r, z) in enumerate(((.050, 0), (.052, .012), (.044, .026), (.034, .034)))], 'pierre', True, True)
    P = [.0285, .0265, .0247, .0232, .0220, .0210]; [p.tour([(P[i], .030 + .030 * i), (P[i + 1], .060 + .030 * i)], 'rouge' if i % 2 else 'blanc', 30) for i in range(5)]; p.boite((.012, .004, .020), (0, .0275, .044), 'vert', .001); [p.boite((.006, .003, .009), (0, .0245 - .0018 * i, .090 + .040 * i), 'noir', .0005) for i in range(2)]
    p.tour([(0, .179), (.021, .179), (.030, .185), (.030, .189), (0, .189)], 'noir', 30); [p.cyl(.0009, .014, (.0285 * cos(a), .0285 * sin(a), .195), 'noir', 5) for a in (2 * pi * i / 12 for i in range(12))]; p.tube(cercle(.0285, (0, 0, .202), 28), .0011, 'noir', 5, ferme=True)
    p.tour([(.0165, .189), (.0165, .218)], 'verre', 20); p.cyl(.0055, .026, (0, 0, .203), 'optique', 12); [p.cyl(.0009, .030, (.0166 * cos(a), .0166 * sin(a), .2035), 'noir', 5) for a in (2 * pi * i / 6 for i in range(6))]; p.tour([(0, .217), (.0205, .217), (.0185, .223), (.008, .238), (.003, .242), (.0035, .247), (0, .250)], 'rouge', 26); p.cyl(.0009, .020, (0, 0, .258), 'noir', 5)
    l = o.allume(); l.cyl(.0062, .0262, (0, 0, .203), 'lampe', 12)
    q = o.lointain(); q.tour([(.050, 0), (.034, .034)], 'pierre', 5); [q.tour([(P[i], .030 + .030 * i), (P[i + 1], .060 + .030 * i)], 'rouge' if i % 2 else 'blanc', 5) for i in range(5)]; q.boite((.050, .050, .012), (0, 0, .184), 'noir', 0); q.tour([(.0165, .189), (.0205, .217), (0, .250)], ['optique', 'rouge'], 4)


@fiche('chalet_coucou', 'Coucou des montagnes', (.24, .46, .15), 1.8, 64, 'souvenir', 'épique', MONT + ('foret',), 'noyer', ['noyer', 'bois_clair'], wall=True, anim='horloge', son='coucou', verbe=('Ouvrir le volet', 'Fermer le volet'), sans_volume=True)
def _(p, o):
    for k in (-1, 1): p.boite((.008, .080, .150), (k * .071, 0, .235), 'noyer', .001, 1, 2)
    p.boite((.150, .080, .008), (0, 0, .160), 'noyer', .001, 1, 0); p.boite((.134, .006, .150), (0, -.037, .235), 'noyer', 0)
    for a, b, c, d in ((-.075, -.021, .160, .310), (.021, .075, .160, .310), (-.021, .021, .160, .285)): p.boite((b - a, .008, d - c), ((a + b) / 2, .037, (c + d) / 2), 'noyer', 0, 1, 2)
    p.brut([(-.075, .041, .310), (.075, .041, .310), (.021, .041, .3545), (-.021, .041, .3545), (0, .041, .372), (-.075, .033, .310), (.075, .033, .310), (.021, .033, .3545), (-.021, .033, .3545), (0, .033, .372)], [[4, 3, 2], [7, 8, 9], [0, 1, 6, 5]], 'noyer')
    [p.boite((.054, .008, .002), (k * .048, .037, .3105), 'noyer', 0) for k in (-1, 1)]; [p.brut([(k * .021, y, .310) for y in (.041, .033)] + [(k * .075, y, .310) for y in (.041, .033)] + [(k * .021, y, .3545) for y in (.041, .033)], [[0, 2, 4], [1, 5, 3], [0, 4, 5, 1]], 'noyer') for k in (-1, 1)]
    for k in (-1, 1):
        with p.en(T(k * .052, .004, .3285), R('Y', k * 39.5)): p.boite((.150, .130, .009), (0, 0, .006), 'bois_clair', .002, 1, 0); [p.boite((.150, .010, .004), (0, -.052 + .026 * i, .012), 'noyer', .001, 1, 0) for i in range(5)]
    p.cyl(.036, .005, (0, .042, .225), 'bois_clair', 30, 'Y', b=.001); p.disque(.0325, (0, .0449, .225), 'horloge', 'imprime', 30); p.cyl(.003, .006, (0, .046, .225), 'laiton', 8, 'Y')
    for a, l_ in ((-55, .017), (70, .024)):
        with p.en(T(0, .0462, .225), R('Y', a)): p.boite((.0025, .0010, l_), (0, 0, l_ / 2), 'os', 0)
    with p.en(T(0, .018, .308)): p.boule(.010, (0, 0, 0), 'vinyl_bleu', 12, 8, (.8, 1.3, .9)); p.boule(.0065, (0, .010, .008), 'vinyl_bleu', 10, 7); p.cyl(.0018, .008, (0, .019, .008), 'vinyl_ocre', 6, 'Y', r2=.0002); p.boite((.010, .062, .003), (0, -.022, -.0085), 'noyer', 0)
    q = o.mobile('volet', (-.021, .043, .3185), 'Z', 115); q.boite((.041, .005, .066), (0, .0435, .3185), 'vert', .001); q.boule(.0025, (.014, .047, .318), 'laiton', 8, 6)
    for k in (-1, 1): p.chaine((k * .028, .010, .163), (k * .028, .010, .075 + .02 * k), 'laiton', .010, .0011); q1 = .075 + .02 * k; p.tourne((k * .028, .010, q1 - .075), 1, [(0, 0), (.008, .006), (.0105, .025), (.008, .055), (.004, .070), (0, .076)], 'fonte', 12)
    p.tube([(0, .022, .160), (0, .022, .062)], .0016, 'laiton', 6); p.cyl(.017, .004, (0, .022, .055), 'laiton', 22, 'Y', b=.001); p.boite((.17, .020, .012), (0, .034, .157), 'bois_clair', .002); [p.boule(.007, (-.072 + .024 * i, .046, .160), ('feuille', 'fleur_blanche', 'feuille', 'fruit')[i % 4], 8, 6) for i in range(7)]


@fiche('sonnaille', 'Clarine à courroie brodée', (.17, .34, .13), 1.6, 34, 'souvenir', 'peu commun', ('montagne', 'haute', 'bocage'), 'laiton', ['laiton', 'cuivre'], hang=True)
def _(p, o):
    p.loft([[(w * cos(t), d * sin(t), z) for t in (2 * pi * i / 26 for i in range(26))] for w, d, z in ((.070, .054, 0), (.072, .056, .004), (.064, .049, .030), (.057, .043, .090), (.046, .034, .118), (.020, .015, .128))], 'laiton', False, True); p.loft([[(w * cos(t), d * sin(t), z) for t in (2 * pi * i / 26 for i in range(26))][::-1] for w, d, z in ((.044, .032, .114), (.054, .040, .088), (.066, .051, .003), (.070, .054, 0))], 'laiton', True, False)
    p.tube([(0, 0, .116), (0, 0, .020)], .003, 'fonte', 7); p.boule(.012, (0, 0, .014), 'fonte', 12, 8); p.tube([(-.026, 0, .124), (-.026, 0, .145), (.026, 0, .145), (.026, 0, .124)], .005, 'laiton', 9)
    f = lambda t: (.066 * sin(t), .230 - .092 * cos(t)); p.nappe(lambda u, v: (f(2 * pi * u)[0], .021 * (1 - 2 * v), f(2 * pi * u)[1]), 40, 2, 'cuir', None, .004); [p.nappe(lambda u, v: (f(2 * pi * u)[0] * 1.012, .0172 * k + .0014 * (1 - 2 * v), .230 + (f(2 * pi * u)[1] - .230) * 1.010), 40, 1, 'rouge') for k in (-1, 1)]
    for i in range(14):
        t = 2 * pi * (i + .5) / 14; x, z = f(t); n = Vector((sin(t) / .066, 0, -cos(t) / .092)).normalized()
        with p.en(Matrix.Translation(Vector((x, 0, z)) + n * .0008) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()): p.cyl(.0062, .0016, (0, 0, 0), 'creme' if i % 2 else 'rouge', 10)
    p.tube([(-.014, -.025, .3265), (.014, -.025, .3265), (.014, .025, .3265), (-.014, .025, .3265)], .0025, 'laiton', 6, ferme=True)


@fiche('assiette_peinte', 'Assiette peinte sur chevalet', (.25, .27, .13), .8, 22, 'souvenir', 'commun', ('bocage', 'mediterranee', 'delta'), 'ceramique', ['ceramique', 'blanc', 'creme'])
def _(p, o):
    for k in (-1, 1): p.lisse([(k * .052, .050, .030), (k * .052, .056, .010), (k * .052, .020, .012), (k * .042, -.012, .110), (k * .030, -.034, .190)], .0042, 'noyer', 9, 4); p.tube([(k * .042, -.008, .100), (k * .060, -.062, .004)], .0042, 'noyer', 9)
    p.tube([(-.047, .004, .060), (.047, .004, .060)], .0036, 'noyer', 8)
    with p.en(T(0, .0205, .138), R('X', 14), R('X', -90)):
        p.tour([(0, -.004), (.066, -.004), (.080, .004), (.121, .013), (.1225, .015), (.1205, .0165), (.080, .008), (.066, 0), (0, 0)], 'ceramique', 44)
        for r, z, m in ((.117, .0163, 'bleu'), (.083, .0092, 'bleu')): p.tube(cercle(r, (0, 0, z), 40), .0013, m, 4, ferme=True)
        for i in range(12):
            with p.en(R('Z', 30 * i), T(.099, 0, .0122), R('Y', -12)): p.boule(.0045, (0, 0, 0), 'fruit' if i % 2 else 'vinyl_ocre', 8, 4, (1, 1, .22)); [p.boule(.0060, (0, s * .0125, 0), 'bleu', 8, 4, (.45, 1, .18)) for s in (-1, 1)]
        for i in range(8):
            with p.en(R('Z', 45 * i)): p.boule(.013, (.024, 0, .0003), 'bleu' if i % 2 else 'rouge', 12, 4, (1, .48, .08))
        p.boule(.010, (0, 0, .0005), 'vinyl_ocre', 14, 4, (1, 1, .16))


@fiche('lampe_coquillage', 'Lampe conque', (.25, .16, .15), 1, 32, 'souvenir', 'peu commun', COTE, 'os', ['os', 'ceramique'], light=dict(color='#ffb48a', power=.45))
def _(p, o):
    p.tour([(0, 0), (.054, 0), (.057, .004), (.050, .015), (.024, .022), (.020, .034), (0, .034)], 'noyer', 30); zc = .088; m = 30; n = 46
    def rayon(x, a):
        t = (x + .115) / .235; r = .060 * (min(1, t / .56) ** 1.25 if t < .56 else 1 - .80 * ((t - .56) / .44) ** 1.35); h = (a / (2 * pi) + 6.2 * min(t, .62) ** .8) % 1  # la spire monte en rampe et retombe sur la suture
        k = max(0, 1 - t / .66); return max(.002, r * (1 + .20 * (h ** 1.5 - .4) * min(1, k * 3) + (.13 * max(0, cos(9 * a)) ** 3 * math.exp(-((h - .72) / .16) ** 2) if t < .60 else 0)) + .0008 * cos(150 * x))
    p.loft([[(x, rayon(x, a) * cos(a), zc + rayon(x, a) * sin(a)) for a in (2 * pi * i / m for i in range(m))] for x in (-.115 + .235 * k / n for k in range(n + 1))], 'os', True, True)
    # ouverture : lèvre rose retroussée, gorge creuse
    B = []
    for i in range(26): t = 2 * pi * i / 26; x, a = .052 + .058 * cos(t), .38 + (.62 - .20 * cos(t)) * sin(t); r = rayon(x, a) + .0035 + .010 * max(0, sin(t)); B.append((x, r * cos(a), zc + r * sin(a)))
    p.tube(B, .0048, 'peau', 8, ferme=True)
    def gorge(q, e, m):
        V = []
        for s_ in (1, .72, .44, .18):
            for i in range(26): t = 2 * pi * i / 26; x, a = .052 + .058 * s_ * cos(t), .38 + s_ * (.62 - .20 * cos(t)) * sin(t); r = max(rayon(x + d, a) for d in (-.008, -.004, 0, .004, .008)) + .0022 + e; V.append((x, r * cos(a), zc + r * sin(a)))
        q.brut(V, [[k * 26 + i, k * 26 + (i + 1) % 26, k * 26 + 26 + (i + 1) % 26, k * 26 + 26 + i] for k in range(3) for i in range(26)] + [[78 + i for i in range(26)]], m)
    gorge(p, 0, 'vinyl_rose'); gorge(o.allume(), .0009, 'abat_jour')


@fiche('rose_sables', 'Rose des sables', (.17, .13, .15), 1.3, 28, 'souvenir', 'peu commun', ('dunes', 'saline'), 'ble', ['ble', 'os', 'terre_cuite'])
def _(p, o):
    g = p.rnd; p.boule(.040, (0, 0, .040), 'ble', 12, 8, (1.2, 1.1, .9))
    for i in range(30):
        a = 2.399 * i; b = math.radians(6 + 74 * (i / 30) ** .8); r = .030 + .012 * g.random(); s = .036 * (1.05 - .30 * i / 30) * g.uniform(.85, 1.15); d = Vector((cos(a) * cos(b), sin(a) * cos(b), sin(b)))
        with p.en(Matrix.Translation(Vector((0, 0, .044)) + d * r) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4() @ R('X', g.uniform(0, 180))):
            V = [(s * .85 * cos(t), s * sin(t)) for t in (2 * pi * k / 10 for k in range(10))]; p.loft([[(x * .72, y * .72, -.0042) for x, y in V], [(x, y, -.0006) for x, y in V], [(x, y, .0006) for x, y in V], [(x * .72, y * .72, .0042) for x, y in V]], 'ble', True, True)


@fiche('bouteille_sables', 'Bouteille aux sables colorés', (.08, .19, .08), .5, 16, 'souvenir', 'commun', CHAUD, 'verre', None)
def _(p, o):
    p.tour([(0, 0), (.034, 0), (.0375, .004), (.038, .100), (.030, .122), (.0155, .136), (.0150, .158), (.0175, .160), (.0175, .166), (.0140, .166)], 'verre', 32); C = ('ble', 'terre_cuite', 'os', 'ocre', 'rouille', 'creme', 'terre_cuite', 'ble'); f = lambda i, t: .004 + .0125 * i + (.0035 * sin(3 * t + i * 1.3) + .002 * sin(5 * t + i)) * (0 < i < 8); q = 30
    for i, m in enumerate(C): p.loft([[(.0362 * cos(t), .0362 * sin(t), f(k, t)) for t in (2 * pi * j / q for j in range(q))] for k in (i, i + 1)], m, i == 0, i == 7)
    p.tour([(0, .154), (.0138, .154), (.0150, .180), (.0140, .183), (0, .183)], 'liege', 18); p.tube(cercle(.0162, (0, 0, .146), 20), .0018, 'corde', 5, ferme=True); p.tube([(.016, .002, .146), (.022, .008, .128)], .0012, 'corde', 5); p.boite((.016, .0012, .020), (.0225, .0085, .118), 'papier', 0)


@fiche('theiere_dunes', 'Théière des dunes', (.26, .25, .15), .9, 42, 'souvenir', 'peu commun', ('dunes', 'saline', 'steppe'), 'laiton', ['laiton', 'inox', 'cuivre'], verbe=('Lever le couvercle', 'Fermer le couvercle'), sans_volume=True)
def _(p, o):
    p.tour([(0, 0), (.040, 0), (.044, .004), (.034, .014), (.040, .024), (.064, .052), (.068, .080), (.056, .112), (.038, .138), (.036, .148), (.041, .152), (.034, .1515), (.033, .138), (.050, .112), (.062, .080), (.058, .054), (0, .030)], 'laiton', 36)
    for z, r in ((.060, .0665), (.100, .0625)): p.tour([(r - .001, z - .003), (r + .0018, z), (r - .002, z + .003)], 'cuivre', 36)
    for i in range(16): a = 2 * pi * i / 16; p.boule(.0052, (.0675 * cos(a), .0675 * sin(a), .080), 'cuivre', 8, 5, (.45 + .55 * abs(sin(a)), .45 + .55 * abs(cos(a)), 1.7))
    p.lisse([(-.056, 0, .052), (-.088, 0, .070), (-.098, 0, .110), (-.120, 0, .152), (-.140, 0, .160)], [.0165 - .0115 * (i / 20) ** .7 for i in range(21)], 'laiton', 12, 5); p.lisse([(.042, 0, .138), (.080, 0, .156), (.104, 0, .118), (.094, 0, .072), (.062, 0, .062)], .0052, 'laiton', 9, 5); p.lisse([(.0985, 0, .130), (.105, 0, .108), (.100, 0, .085)], .0085, 'corde', 9, 4)
    q = o.mobile('couvercle', (.040, 0, .154), 'Y', 80); q.tour([(0, .152), (.041, .152), (.042, .156), (.034, .168), (.024, .190), (.010, .206), (.006, .212), (.010, .218), (.009, .226), (.003, .234), (0, .240)], 'laiton', 32); q.cyl(.0035, .018, (.041, 0, .154), 'cuivre', 8, 'Y')


@fiche('cactus_ceramique', 'Cactus en céramique', (.18, .30, .12), 1.1, 20, 'souvenir', 'commun', ('canyon', 'dunes'), 'vert', ['vert', 'vinyl_vert', 'ceramique', 'bleu'])
def _(p, o):
    p.tour([(0, 0), (.042, 0), (.045, .003), (.054, .050), (.058, .052), (.058, .064), (.051, .064), (.049, .054), (0, .054)], 'terre_cuite', 32)
    def bras(P, r, n=10):
        C = [Vector(q) for q in courbe(P, 5)]; N = len(C); k = 20; A = []
        for i, c in enumerate(C):
            t = (C[min(i + 1, N - 1)] - C[max(i - 1, 0)]).normalized(); s = t.cross(Vector((0, 1, 0))).normalized(); u = s.cross(t); f = min(1, ((N - 1 - i) / 3.2 + .02)) ** .5; A.append([tuple(c + (s * cos(2 * pi * j / k) + u * sin(2 * pi * j / k)) * r * f * (1 if j % 2 else .84)) for j in range(k)][::-1])
        p.loft(A, 'vert', True, True)
    bras([(0, 0, .050), (0, 0, .13), (0, 0, .21), (0, 0, .278)], .031); bras([(.020, 0, .120), (.058, 0, .122), (.070, 0, .150), (.070, 0, .205)], .0175); bras([(-.020, 0, .150), (-.052, 0, .152), (-.064, 0, .176), (-.064, 0, .232)], .0165)
    for x, z in ((0, .279), (.070, .206)): p.boule(.011, (x, 0, z), 'rose', 12, 8, (1, 1, .8)); [p.boule(.0065, (x + .010 * cos(a), .010 * sin(a), z + .002), 'rose', 8, 5) for a in (2 * pi * i / 5 for i in range(5))]


@fiche('fer_bonheur', 'Fer à cheval sur planchette', (.20, .28, .05), 1.1, 18, 'souvenir', 'commun', ('plaine', 'steppe', 'canyon'), 'vieux_bois', ['vieux_bois', 'noyer', 'vert'], wall=True)
def _(p, o):
    p.boite((.19, .018, .26), (0, -.012, .140), 'vieux_bois', .004, 2, 2); n = 24
    A = [math.radians(118 + 304 * i / n) for i in range(n + 1)]; p.loft([[(r * cos(t), y, .148 + 1.18 * r * sin(t)) for r, y in ((.044, -.003), (.066, -.003), (.066, .005), (.044, .005))] for t in A], 'rouille', True, True)
    for i in (3, 6, 9, 15, 18, 21): t = A[i]; p.boite((.006, .0030, .006), (.055 * cos(t), .0055, .148 + 1.18 * .055 * sin(t)), 'fonte', .001)
    p.boite((.11, .003, .024), (0, -.0025, .038), 'laiton', .001); p.vis([(k * .047, -.0005, .038) for k in (-1, 1)], 'acier', .003); p.lisse([(-.05, -.012, .268), (-.03, -.010, .296), (0, -.010, .304), (.03, -.010, .296), (.05, -.012, .268)], .0025, 'corde', 7, 4)


@fiche('lampe_sel', 'Lampe de sel', (.17, .24, .16), 3.2, 34, 'souvenir', 'peu commun', ('saline',), 'peau', None, light=dict(color='#ff9a62', power=.55))
def _(p, o):
    p.tour([(0, 0), (.068, 0), (.072, .004), (.070, .022), (0, .022)], 'noyer', 30); g = p.rnd; ph = [g.random() * 6.28 for _ in range(5)]
    def anneaux(e): return [[((r * (1 + .11 * sin(3 * t + ph[0] + z * 20) + .07 * sin(5 * t + ph[1] - z * 32)) + e) * cos(t), (r * (1 + .10 * cos(2 * t + ph[2] + z * 14) + .06 * sin(7 * t + ph[3] + z * 45)) + e) * sin(t), z) for t in (2 * pi * i / 13 for i in range(13))] for r, z in ((.058, .020), (.070, .050), (.072, .092), (.062, .140), (.046, .186), (.026, .220), (.008, .232))]
    p.loft(anneaux(0), 'peau', True, True); p.lisse([(0, -.066, .012), (0, -.090, .005), (.03, -.105, .004)], .0026, 'noir', 6, 5); l = o.allume(); l.loft(anneaux(.0012), 'abat_jour', False, True)


@fiche('moulin_plaine', 'Moulin à vent miniature', (.22, .33, .15), .8, 30, 'souvenir', 'peu commun', ('plaine', 'delta', 'bocage'), 'creme', ['creme', 'bois_clair', 'bleu'], anim='helice')
def _(p, o):
    p.tour([(0, 0), (.068, 0), (.070, .010), (.060, .014), (0, .014)], 'vert', 30); p.loft([[(r * cos(2 * pi * (i + .5) / 8), r * sin(2 * pi * (i + .5) / 8), z) for i in range(8)] for r, z in ((.050, .012), (.044, .060), (.036, .140), (.033, .168))], 'creme', True, True)
    p.loft([[(r * cos(2 * pi * (i + .5) / 8), r * sin(2 * pi * (i + .5) / 8), z) for i in range(8)] for r, z in ((.046, .066), (.060, .068), (.060, .073), (.044, .074))], 'noyer'); [p.cyl(.0014, .018, (.057 * cos(a), .057 * sin(a), .081), 'noyer', 5) for a in (2 * pi * i / 16 for i in range(16))]; p.tube(cercle(.057, (0, 0, .090), 24), .0014, 'noyer', 5, ferme=True)
    p.tour([(0, .167), (.039, .167), (.036, .182), (.022, .200), (0, .207)], 'rouge', 26); p.boite((.018, .003, .030), (0, .0455, .029), 'noyer', .001); [p.boite((.011, .003, .014), (0, y, z), 'bleu', .0008) for y, z in ((.0378, .108), (.0338, .142))]
    p.cyl(.0045, .044, (0, .038, .182), 'noyer', 10, 'Y'); q = o.mobile('helice', (0, .062, .182), 'Y', 360); q.cyl(.0090, .010, (0, .062, .182), 'noyer', 14, 'Y', b=.002)
    for k in range(4):
        with q.en(T(0, .062, .182), R('Y', 45 + 90 * k)):
            q.boite((.0045, .004, .125), (0, 0, .066), 'noyer', .001, 1, 2); q.nappe(lambda u, v: (.0245 * u + .001, -.0015 + .003 * u, .030 + .094 * v), 1, 1, 'creme_tissu', None, .0010); [q.boite((.026, .0022, .0022), (.013, .0010, .030 + .0235 * i), 'noyer', 0) for i in range(5)]; q.boite((.0022, .0022, .096), (.0255, .0015, .077), 'noyer', 0)
    q = o.lointain(); q.loft([[(r * cos(2 * pi * i / 6), r * sin(2 * pi * i / 6), z) for i in range(6)] for r, z in ((.060, 0), (.035, .168))], 'creme'); q.loft([[(r * cos(2 * pi * i / 6), r * sin(2 * pi * i / 6), z) for i in range(6)] for r, z in ((.040, .166), (.008, .205))], 'rouge', False, True)
    for k in range(4):
        with q.en(T(0, .062, .182), R('Y', 45 + 90 * k)): q.boite((.030, .005, .115), (.012, 0, .068), 'creme_tissu', 0)



@fiche('sabots_fleuris', 'Paire de sabots fleuris', (.24, .13, .28), .9, 20, 'souvenir', 'commun', ('bocage', 'delta', 'plaine'), 'bois_clair', ['bois_clair', 'vert', 'ocre', 'bleu'], lot=True)
def _(p, o):
    for s in (-1, 1):
        with p.en(T(s * .060, 0, 0), R('Z', -s * 5)):
            A = [(-.128, .022, .020, .062), (-.118, .036, .006, .074), (-.075, .042, 0, .074), (-.030, .040, .004, .070), (.010, .045, .002, .080), (.055, .050, 0, .076), (.095, .040, .004, .060), (.122, .020, .018, .058), (.136, .007, .040, .064)]
            an = lambda e, L: [[((w - e) * cos(t), y, (a + b) / 2 + (max(.002, (b - a) / 2 - e)) * sin(t)) for t in (2 * pi * i / 18 for i in range(18))][::-1] for y, w, a, b in L]
            R_ = an(0, A); H = an(.008, A[1:6]); V = [v for r in R_ for v in r]; F = []; n = 18
            tro = {(i, k) for i in (1, 2, 3) for k in range(18) if R_[2][k][2] > .052 and R_[2][(k + 1) % 18][2] > .052}
            for i in range(len(R_) - 1):
                for k in range(n):
                    if (i, k) not in tro: F.append([i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k])
            F += [list(range(n))[::-1], [(len(R_) - 1) * n + k for k in range(n)]]; p.brut(V, F, 'bois_clair')
            W = [v for r in H for v in r]; G = []
            for i in range(4):
                for k in range(n):
                    if (i + 1, k) not in tro: G.append([i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n])
            G += [list(range(n)), [4 * n + k for k in range(n)][::-1]]; p.brut(W, G, 'bois_clair')
            for i, k in sorted(tro):
                for (a, b, c) in ((i, (i, (k - 1) % n), k), (i, (i, (k + 1) % n), (k + 1) % n)):
                    if b not in tro: u0, u1, w0, w1 = R_[i][c], R_[i + 1][c], H[i - 1][c], H[i][c]; p.brut([u0, u1, w1, w0], [[0, 1, 2, 3]], 'bois_clair')
            for i, c in ((1, 0), (4, 0)):
                for k in range(n):
                    if (min(i, 3), k) in tro: p.brut([R_[i][k], R_[i][(k + 1) % n], H[i - 1][(k + 1) % n], H[i - 1][k]], [[0, 1, 2, 3]], 'bois_clair')
            for j in range(5): a = 2 * pi * j / 5; p.boule(.0075, (.0095 * cos(a), .062 + .0095 * sin(a), .0745), 'rouge', 8, 5, (1, 1, .4))
            p.boule(.0058, (0, .062, .0765), 'vinyl_ocre', 8, 5, (1, 1, .5)); [p.boule(.010, (k * .021, .062, .0700), 'vert', 8, 5, (1, .5, .4)) for k in (-1, 1)]


@fiche('cigale_faience', 'Cigale en faïence', (.12, .19, .05), .3, 14, 'souvenir', 'commun', ('mediterranee',), 'ocre', ['ocre', 'vert', 'bleu', 'ceramique'], wall=True)
def _(p, o):
    p.boule(.030, (0, 0, .088), 'ocre', 20, 14, (.92, .62, 2.1)); p.boule(.027, (0, .002, .150), 'ocre', 18, 12, (1.25, .70, .72)); [p.boule(.0085, (k * .032, .006, .156), 'noir', 12, 8) for k in (-1, 1)]
    for k in (-1, 1):
        def aile(u, v, k=k): w = .034 * sin(pi * min(1, .08 + .92 * v) ** .75) ** .8; return (k * (.010 + .030 * v ** .8 + w * (u - .35)), .0205 - .012 * abs(u - .35) - .010 * v + .002, .140 - .128 * v)
        p.nappe((lambda u, v: aile(1 - u, v)) if k < 0 else aile, 8, 14, 'ceramique', None, .003); [p.tube([tuple(Vector(aile(u, v)) + Vector((0, .0012, 0))) for v in (.06, .3, .55, .8, .97)], .0011, 'noyer', 4) for u in (.12, .5, .82)]
    for k in (-1, 1): p.lisse([(k * .018, .010, .168), (k * .026, .014, .182), (k * .034, .012, .188)], .0014, 'noyer', 5, 3); [p.lisse([(k * .020, -.004, z), (k * .044, -.004, z + .010), (k * .054, -.012, z - .006)], .0024, 'noyer', 6, 3) for z in (.134, .112)]
    p.boite((.040, .008, .060), (0, -.016, .100), 'ceramique', .003)


@fiche('bougeoir_lave', 'Bougeoir en pierre de lave', (.13, .15, .12), .9, 22, 'souvenir', 'peu commun', ('volcan',), 'braise_froide', None, light=dict(color='#ffab58', power=.4))
def _(p, o):
    g = p.rnd; ph = [g.random() * 6.28 for _ in range(4)]; p.loft([[(r * (1 + .10 * sin(3 * t + ph[0] + 40 * z) + .06 * sin(7 * t + ph[1])) * cos(t), r * (1 + .09 * cos(4 * t + ph[2]) + .05 * sin(6 * t)) * sin(t), z) for t in (2 * pi * i / 20 for i in range(20))] for r, z in ((.052, 0), (.058, .014), (.054, .036), (.040, .052), (.029, .054), (.027, .042))], 'braise_froide', True, True)
    for i in range(26): a, z = g.random() * 6.28, .008 + .032 * g.random(); p.boule(.0035 + .003 * g.random(), (.0500 * cos(a), .0500 * sin(a), z), 'braise_froide', 7, 5)
    p.tour([(0, .041), (.0215, .041), (.0215, .096), (.019, .100), (.012, .098), (0, .097)], 'cire', 24); p.lisse([(0, 0, .096), (.001, 0, .106), (.003, 0, .110)], .0011, 'noir', 5, 3); [p.tube([(.0208 * cos(a), .0208 * sin(a), .098), (.0216 * cos(a), .0216 * sin(a), z)], [.0022, .0034], 'cire', 7) for a, z in ((.5, .072), (2.4, .060), (4.4, .080))]
    l = o.allume(); flamme(l, (.002, 0, .104), .0072, .036, 'flamme', 10)


@fiche('champignon_boite', 'Boîte champignon des bois', (.15, .17, .15), .4, 19, 'souvenir', 'commun', ('foret', 'bocage'), 'rouge', ['rouge', 'ocre', 'cuir'], conteneur=1, verbe=('Lever le chapeau', 'Remettre le chapeau'))
def _(p, o):
    p.tour([(0, 0), (.044, 0), (.050, .006), (.050, .024), (.041, .060), (.039, .1025), (.034, .1025), (.035, .060), (.043, .024), (.040, .010), (0, .010)], 'bois_clair', 34); p.tour([(.040, .070), (.047, .066), (.046, .070), (.0395, .075)], 'bois_clair', 34); q = o.mobile('chapeau', (0, -.044, .096), 'X', 88)
    q.tour([(0, .102), (.030, .100), (.062, .094), (.072, .097), (.074, .103), (.068, .124), (.050, .145), (.026, .157), (0, .160)], ['os', 'os', 'os'] + ['rouge'] * 5, 38)
    C_ = [(0, .160), (.026, .157), (.050, .145), (.068, .124), (.074, .103)]
    def pose(q, a, b, r):
        i = min(3, int(b * 4)); f = b * 4 - i; (r0, z0), (r1, z1) = C_[i], C_[i + 1]; n = Vector(((z0 - z1) * cos(a), (z0 - z1) * sin(a), r1 - r0)).normalized(); d = r0 + (r1 - r0) * f
        with q.en(Matrix.Translation((d * cos(a), d * sin(a), z0 + (z1 - z0) * f)) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()): q.boule(r, (0, 0, 0), 'os', 12, 6, (1, 1, .28))
    for a, b, r in ((.3, .25, .0085), (1.5, .62, .0095), (2.9, .55, .0085), (4.1, .66, .010), (5.2, .50, .0075), (.7, .85, .0065), (2.2, .95, .007), (3.5, .92, .006), (4.8, .95, .0075), (5.9, .80, .0070)): pose(q, a, b, r)


@fiche('gigognes', 'Poupées gigognes', (.48, .18, .18), .5, 30, 'souvenir', 'peu commun', ('steppe', 'toundra'), 'rouge', ['rouge', 'bleu', 'vert', 'ocre'], lot=True, sans_volume=True, verbe=('Ouvrir la plus grande', 'La refermer'))
def _(p, o):
    P = [(.0, 0), (.62, 0), (.68, .02), (.86, .22), (.92, .45), (.80, .78), (.66, .98), (.64, 1.06), (.72, 1.24), (.68, 1.50), (.48, 1.72), (.20, 1.82), (0, 1.84)]
    def corps(q, x, r, m, k0, k1):
        with q.en(T(x, 0, 0)): q.tour([(a * r, b * r) for a, b in P[k0:k1]], m, 30)
    def deco(q, x, r, bas, m):
        with q.en(T(x, 0, 0)):
            if bas: [q.boule(r * .13, (r * (.09 + .15) * cos(a) * 1.0, r * .885, r * (.44 + .20 * sin(a))), 'vinyl_ocre' if i % 2 else 'fleur_blanche', 8, 5, (1, .28, 1)) for i, a in enumerate(2 * pi * j / 6 for j in range(6))]; q.boule(r * .11, (0, r * .90, r * .44), 'fruit', 8, 5, (1, .3, 1))
            else:
                q.boule(r * .50, (0, r * .315, r * 1.33), 'peau', 18, 12, (.92, .86, 1)); [q.boule(r * .055, (s * r * .17, r * .735, r * 1.37), 'noir', 8, 6, (1, .5, 1)) for s in (-1, 1)]; [q.boule(r * .085, (s * r * .27, r * .665, r * 1.20), 'vinyl_rose', 8, 6, (1, .4, 1)) for s in (-1, 1)]; q.boule(r * .06, (0, r * .735, r * 1.13), 'vinyl_rouge', 8, 6, (1.3, .4, .6))
                q.boule(r * .30, (0, r * .43, r * 1.67), 'noyer', 14, 8, (1.45, 1, .42)); q.boule(r * .15, (0, r * .62, r * .93), m, 10, 7, (1.7, .7, .75))
    X = (-.145, .012, .130, .213); L = (.094, .072, .052, .036)
    for i, (x, h) in enumerate(zip(X, L)):
        r = h; m = ('rouge', 'bleu', 'vert', 'ocre')[i]
        if i: corps(p, x, r, m, 0, 5); corps(p, x, r, 'creme', 4, 8); corps(p, x, r, m, 7, 13); deco(p, x, r, True, m); deco(p, x, r, False, m)
        else:
            corps(p, x, r, m, 0, 5); deco(p, x, r, True, m); p.tourne((x, 0, 0), 1, [(a * r, b * r) for a, b in ((.92, .45), (.86, .455), (.80, .24), (.60, .06), (0, .05))], 'bois_clair', 30); q = o.mobile('haut', (x, -.90 * r, .45 * r), 'X', 100); corps(q, x, r, 'creme', 4, 8); corps(q, x, r, m, 7, 13); deco(q, x, r, False, m); q.tourne((x, 0, 0), 1, [(a * r, b * r) for a, b in ((0, 1.70), (.40, 1.62), (.60, 1.40), (.62, 1.10), (.74, .78), (.86, .45), (.92, .45))], 'bois_clair', 30)


@fiche('boite_cartes', 'Coffret de cartes postales', (.20, .13, .14), .6, 17, 'souvenir', 'commun', (), 'bois_clair', ['bois_clair', 'noyer', 'vert', 'bleu'], conteneur=2, verbe=('Ouvrir le coffret', 'Fermer le coffret'))
def _(p, o):
    cuve(p, .19, .13, .088, (0, 0, 0), 'bois_clair', .007, .0015); q = o.mobile('couvercle', (0, -.067, .089), 'X', 104); cloche(q, .19, .13, .030, (0, 0, .088), 'bois_clair', .007, .0015); [p.cyl(.0035, .026, (k * .055, -.067, .0885), 'laiton', 8, 'X') for k in (-1, 1)]; q.boite((.018, .003, .020), (0, .0660, .096), 'laiton', .0008); p.boite((.016, .003, .012), (0, .0655, .080), 'laiton', .0008)
    q.image_sol(.110, .076, (0, 0, .1186), 'photo_2'); [q.boite(d, c, 'laiton', .0005) for d, c in (((.116, .004, .002), (0, .040, .1185)), ((.116, .004, .002), (0, -.040, .1185)), ((.004, .084, .002), (.057, 0, .1185)), ((.004, .084, .002), (-.057, 0, .1185)))]
    c = o.contenu('cartes'); [c.boite((.140, .0012, .070 - .002 * (i % 3)), (0, -.045 + .011 * i, .0435), ('papier', 'creme', 'carton')[i % 3], 0) for i in range(8)]


@fiche('tambourin_nord', 'Tambour du Nord', (.36, .36, .07), .9, 46, 'souvenir', 'rare', ('toundra', 'haute'), 'peau_tambour', None, wall=True)
def _(p, o):
    c = .18; f = lambda r, y: [(r * cos(t) * 1.0, y, c + r * sin(t)) for t in (2 * pi * i / 44 for i in range(44))]
    p.loft([f(.172, -.030), f(.178, -.028), f(.178, .026), f(.172, .028), f(.170, -.028)], 'bois_clair'); p.loft([f(.1795, .004), f(.1795, .028), f(.174, .0315), f(.002, .0325)], 'peau_tambour', False, True); p.loft([f(.002, .0305)[::-1], f(.171, .0285)[::-1]], 'peau_tambour', True, False)
    for i in range(22): t = 2 * pi * i / 22; p.tube([(.1802 * cos(t), .004, c + .1802 * sin(t)), (.1802 * cos(t + .07), -.020, c + .1802 * sin(t + .07)), (.1802 * cos(t + .14), .004, c + .1802 * sin(t + .14))], .0016, 'cuir', 4)
    for a in (0, 90):
        with p.en(T(0, -.022, c), R('Y', a + 45)): p.tube([(-.172, 0, 0), (.172, 0, 0)], .0045, 'cuir', 7)
    tr = lambda P, r=.0022: p.tube([(x, .0330, c + z) for x, z in P], r, 'rouille', 5)
    tr([(.082 * cos(t), .082 * sin(t)) for t in (2 * pi * i / 28 for i in range(29))]); [tr([(.10 * cos(t), .10 * sin(t)), (.128 * cos(t), .128 * sin(t))]) for t in (2 * pi * i / 12 for i in range(12))]
    tr([(-.045, -.040), (-.040, .000), (.028, .004), (.034, -.040)], .0032); tr([(.028, .004), (.044, .028), (.060, .026)], .0032); tr([(.044, .028), (.036, .055), (.020, .060)]); tr([(.044, .028), (.056, .056), (.048, .070)])
    p.tube([(-.10, .040, c - .135), (.09, .044, c - .055)], .0055, 'noyer', 8); p.boule(.017, (.098, .0465, c - .052), 'cuir', 12, 9); [p.tube([(-.085 + .16 * k, .032, c - .129 + .067 * k), (-.085 + .16 * k, .047, c - .127 + .067 * k)], .0022, 'cuir', 5) for k in (0, 1)]


construit('souvenirs', 'Souvenirs de route')
