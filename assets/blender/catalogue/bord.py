"""Famille bord : ce qui pend au rétroviseur et ce qui se pose sur la planche de bord."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *


def pendu(cle, titre, taille, masse, val, style, rare, biomes, m, var, **k):
    """Objet suspendu : le crochet est en haut, au point d'accroche."""
    def deco(fn):
        @fiche(cle, titre, taille, masse, val, style, rare, biomes, m, var, hang=True, **k)
        def _(p, o): z = fn(p, o); o.monte('retro', (0, 0, z)); p.tube(cercle(.0055, (0, 0, z - .0055), 12, 'xz'), .0010, 'laiton', 5, ferme=True)
        return fn
    return deco


def pose(cle, titre, taille, masse, val, style, rare, biomes, m, var, **k):
    def deco(fn):
        @fiche(cle, titre, taille, masse, val, style, rare, biomes, m, var, **k)
        def _(p, o): o.monte('planche'); fn(p, o)
        return fn
    return deco


def plume(p, M_, L=.09, w=.018, m='laine_blanche', bout='noyer'):
    """Plume : deux barbes creusées de part et d'autre du tuyau, vers le bas."""
    with p.en(M_):
        g = lambda t: w / 2 * (sin(pi * min(1, t * .94 + .03)) ** .6) * (1 + .10 * sin(23 * t))
        for k in (-1, 1): p.nappe(lambda u, v, k=k: (k * g(v) * u, .0030 * u * u + .006 * sin(2.2 * v), -L * (.14 + .86 * v) - .006 * u), 2, 9, lambda u, v: bout if v > .74 else m, ep=.0004)
        p.tube([(0, .006 * sin(2.2 * max(0, t - .14)), -L * t) for t in [i / 7 for i in range(8)]], [.0010 - .0007 * i / 7 for i in range(8)], 'os', 4)


@pendu('attrape_reves', 'Attrape-rêves de rétroviseur', (.10, .27, .02), .05, 18, 'bohème', 'peu commun', ('plaine', 'canyon', 'foret'), 'cuir', ['cuir', 'corde', 'creme_tissu', 'bleu'])
def _(p, o):
    c, r = .170, .042; p.tube([(q[0], q[1], q[2]) for q in cercle(r, (0, 0, c), 40, 'xz')], .0030, 'cuir', 7, ferme=True); [p.tube([(r * cos(a) * .92, .0034, c + r * sin(a) * .92), (r * cos(a + .10) * 1.08, .0034, c + r * sin(a + .10) * 1.08)], .0007, 'creme', 3) for a in (2 * pi * i / 30 for i in range(30))]
    n = 9; P = [[(q * cos(2 * pi * (i + .5 * j) / n), .0, c + q * sin(2 * pi * (i + .5 * j) / n)) for i in range(n)] for j, q in enumerate((r * .97, r * .74, r * .52, r * .32, r * .16))]
    for A, B in zip(P, P[1:]): [p.tube([A[i], B[i], A[(i + 1) % n]], .0005, 'creme', 3, bouts=False) for i in range(n)]
    p.boule(.0035, (.013, 0, c + .010), 'vinyl_bleu', 8, 6); p.tube([(0, 0, c + r), (0, 0, .262)], .0011, 'cuir', 5)
    for x, z, L in ((-.030, c - .029, .068), (0, c - r, .092), (.030, c - .029, .068)): p.tube([(x, 0, z), (x, 0, z - .024)], .0009, 'cuir', 4); [p.boule(.0034, (x, 0, z - .010 - .0062 * i), ('noyer', 'vinyl_bleu', 'os')[i], 8, 6) for i in range(3)]; plume(p, T(x, 0, z - .020), L * .92, .017)
    q = o.lointain(); q.tube(cercle(r, (0, 0, c), 12, 'xz'), .0034, 'cuir', 4, ferme=True); q.boite((.002, .002, .056), (0, 0, .240), 'cuir', 0)
    for x, z, L in ((-.030, c - .029, .068), (0, c - r, .092), (.030, c - .029, .068)): q.boite((.003, .003, .026), (x, 0, z - .012), 'noyer', 0); q.boite((.014, .003, L * .55), (x, 0, z - .024 - L * .34), 'laine_blanche', 0); q.boite((.010, .003, L * .28), (x, 0, z - .024 - L * .75), 'noyer', 0)
    return .268


@pendu('pompons_laine', 'Boules de feutre tressées', (.09, .25, .045), .06, 11, 'caravane', 'commun', ('montagne', 'haute', 'toundra'), 'orange_tissu', ['orange_tissu', 'velours_vert', 'laine_blanche', 'peluche'])
def _(p, o):
    for x, z, r, m in ((-.022, .070, .021, 'orange_tissu'), (.022, .046, .024, 'velours_vert'), (.003, .110, .017, 'laine_blanche')):
        p.boule(r, (x, 0, z), m, 26, 16, (1, .97, .96))
        p.lisse([(x, 0, z + r * .8), (x * .6, 0, .16), (0, 0, .205)], .0016, 'corde', 5, 5)
    for i in range(7): p.boule(.0034, ((-1) ** i * .0016, 0, .204 + .0056 * i), 'corde', 7, 5)
    return .250


@pendu('mini_facettes', 'Petite boule à facettes', (.055, .20, .055), .07, 20, 'années 70', 'peu commun', (), 'miroir', None)
def _(p, o):
    r, c = .0265, .030; p.boule(r * .965, (0, 0, c), 'noir', 20, 12)
    for j in range(1, 12):
        t = pi * j / 12; n = max(4, round(2 * pi * r * sin(t) / .0072))
        for i in range(n):
            with p.en(T(0, 0, c), R('Z', 360 * (i + .5 * (j % 2)) / n), R('Y', math.degrees(t))): p.brut([(-.0029, -.0029, r), (.0029, -.0029, r), (.0029, .0029, r), (-.0029, .0029, r)], [[0, 1, 2, 3]], 'miroir')
    p.cyl(.0055, .008, (0, 0, c + r), 'chrome', 12, b=.001); p.chaine((0, 0, c + r + .004), (0, 0, .189), 'chrome', .008, .0008); return .198


@pendu('grelots_cuir', 'Lanière de grelots', (.05, .24, .035), .12, 14, 'campagne', 'commun', ('montagne', 'bocage', 'haute'), 'laiton', ['laiton', 'chrome', 'cuivre'])
def _(p, o):
    p.nappe(lambda u, v: ((.5 - u) * .018, .0024 * sin(6 * v), .012 + .214 * v), 1, 16, 'cuir', ep=.0024); p.couture([(-.0070, .0035, .018), (-.0070, .0035, .215)], 'creme', .0006, .006); p.couture([(.0070, .0035, .018), (.0070, .0035, .215)], 'creme', .0006, .006)
    for i in range(5):
        z = .030 + .040 * i; r = .0135 - .0008 * i
        with p.en(T(0, r + .002, z), R('Y', (-14, 9, -5, 12, -8)[i])): p.boule(r, (0, 0, 0), 'laiton', 16, 10); p.tour([(r * 1.0, -.0012), (r * 1.09, 0), (r * 1.0, .0012)], 'laiton', 18); p.boite((.0022, r * 1.3, .0012), (0, 0, -r * .99), 'noir', 0); [p.cyl(.0022, .0012, (0, k * r * .60, -r * .80), 'noir', 8) for k in (-1, 1)]
    return .238


@pendu('chausson_laine', 'Petit chausson tricoté', (.06, .17, .09), .03, 9, 'caravane', 'commun', (), 'maille', ['maille', 'laine_blanche', 'orange_tissu', 'velours_vert'])
def _(p, o):
    A = [(-.030, .012, .008, .010), (-.026, .013, .013, .012), (-.010, .016, .016, .015), (.012, .016, .017, .015), (.030, .013, .015, .012), (.038, .012, .008, .009), (.041, .012, .001, .001)]
    p.loft([[(w * cos(t), y, max(.0, z + d * sin(t))) for t in (2 * pi * i / 16 for i in range(16))] for y, z, w, d in A], 'maille', True, True); p.tour([(.0150, .016), (.0165, .034), (.0170, .050)], 'maille', 18)
    with p.en(T(0, -.012, .010)): p.tour([(.0150, .010), (.0162, .026), (.0172, .042), (.0200, .044), (.0205, .054), (.0180, .058), (.0150, .056), (.0145, .030)], 'maille', 20); p.tube(cercle(.0166, (0, 0, .030), 18), .0014, 'orange_tissu', 5, ferme=True)
    for k in (-1, 1): p.lisse([(k * .002, .006, .040), (k * .012, .014, .040), (k * .010, .013, .032), (0, .007, .038)], .0011, 'orange_tissu', 4, 4); p.boule(.0045, (k * .012, .016, .030), 'orange_tissu', 8, 6)
    p.lisse([(0, -.028, .066), (0, -.020, .110), (0, 0, .160)], .0010, 'corde', 5, 5); return .168


@pendu('medaillon_route', 'Médaille du voyageur', (.04, .19, .008), .03, 13, 'brocante', 'peu commun', (), 'laiton', ['laiton', 'chrome', 'cuivre'])
def _(p, o):
    with p.en(T(0, 0, .021)): p.cyl(.0190, .0030, (0, 0, 0), 'laiton', 36, 'Y', b=.0006); p.tube(cercle(.0180, (0, .0014, 0), 32, 'xz'), .0012, 'laiton', 5, ferme=True); [p.brut([(x0, .0024, -.006), (x1, .0024, -.006), ((x0 + x1) / 2, .0030, h)], [[2, 1, 0]], 'noir') for x0, x1, h in ((-.013, .001, .004), (-.004, .012, .0075))]; p.boule(.0024, (-.007, .0018, .009), 'vinyl_ocre', 10, 5, (1, .3, 1)); [p.boite((.004, .0006, .0010), (-.009 + .006 * i, .0018, -.0095), 'noir', 0) for i in range(4)]
    p.tube(cercle(.0040, (0, 0, .0435), 12, 'yz'), .0009, 'laiton', 5, ferme=True); p.chaine((0, 0, .046), (0, 0, .180), 'laiton', .0085, .0008); return .190


@pendu('foulard_noue', 'Foulard noué', (.12, .24, .05), .05, 12, 'bohème', 'commun', (), 'fleuri', ['fleuri', 'carreaux', 'fleuri_rouge', 'tissu', 'rideau'])
def _(p, o):
    for a, L, x in ((-13, .165, -.006), (15, .135, .006)):
        with p.en(T(x, 0, .190), R('Y', -a)): p.nappe(lambda u, v, L=L, x=x: ((u - .5) * (.012 + .066 * v ** .8), .0085 * sin(9 * u + x * 90) * v ** .6 + .004 * sin(5 * v), -L * v + .014 * v * abs(2 * u - 1) * (1 if x < 0 else -1)), 14, 12, 'fleuri', ep=.0009)
    p.boule(.0125, (0, 0, .194), 'fleuri', 12, 8, (1.1, .9, .85)); p.tube(cercle(.0105, (0, .001, .194), 12, 'yz'), .0034, 'fleuri', 6, ferme=True)
    for k in (-1, 1): p.lisse([(k * .004, 0, .200), (k * .009, 0, .216), (k * .004, 0, .231), (0, 0, .234)], .0032, 'fleuri', 6, 4)
    return .240


@pendu('cadre_retro', 'Petit cadre de voyage', (.062, .17, .012), .04, 12, 'caravane', 'commun', (), 'laiton', ['laiton', 'noyer', 'creme', 'chrome'])
def _(p, o):
    for k in (-1, 1): p.boite((.0055, .0065, .078), (k * .0272, 0, .040), 'laiton', .0010); p.boite((.060, .0065, .0055), (0, 0, .040 + k * .0365), 'laiton', .0010)
    p.boite((.052, .0020, .070), (0, -.0010, .040), 'carton', 0); p.image(.050, .068, (0, .0006, .040), 'affiche_phare')
    [p.tube([(k * .024, 0, .079), (0, 0, .156)], .0008, 'corde', 4) for k in (-1, 1)]; p.boule(.0038, (0, 0, .156), 'noyer', 8, 6); return .168


# ------------------------------------------------------------------ sur la planche
@pose('boussole_bord', 'Boussole de bord à bain d’huile', (.075, .085, .08), .22, 36, 'marin', 'peu commun', ('falaises', 'plages', 'delta'), 'noir', ['noir', 'creme', 'laiton'], light=dict(color='#ffcf94', power=.05))
def _(p, o):
    p.boite((.050, .046, .006), (0, 0, .003), 'noir', .002); p.tour([(.012, .006), (.010, .016), (.016, .024), (0, .024)], 'noir', 18); c = .050; p.boule(.0290, (0, -.006, c), 'noir', 28, 14); p.tour([(.0312, c + .004), (.0325, c + .008), (.0312, c + .012)], 'laiton', 30)
    with p.en(T(0, 0, c), R('X', -72)): p.tour([(.0305, .004), (.0318, .009), (.0290, .0145), (.0262, .013)], 'laiton', 32); p.tour([(.0266, .0125), (.0245, .0195), (.0160, .0262), (0, .0290)], 'cadran', 30)
    with p.en(T(0, .0165, c - .0005), R('X', 0)):
        p.nappe(lambda u, v: (.0196 * sin(1.7 * (u - .5)), .0125 * cos(1.7 * (u - .5)) + .0030, -.005 + .010 * v), 14, 1, 'os')
        for i in range(-3, 4): a = i * .23; p.boite((.0009 if i % 2 else .0014, .0008, .0050 if i % 2 else .0075), (.0198 * sin(a), .0128 * cos(a) + .0030, 0), 'noir' if i else 'vinyl_rouge', 0)
    l = o.allume(); l.boule(.0022, (0, .020, c + .018), 'lampe', 8, 6)


@pose('altimetre_bord', 'Altimètre de montagne', (.085, .10, .06), .3, 44, 'montagne', 'épique', ('montagne', 'haute'), 'chrome', ['chrome', 'laiton', 'noir'])
def _(p, o):
    p.boite((.052, .044, .008), (0, 0, .004), 'noir', .003, 2); p.lisse([(0, -.006, .006), (0, -.012, .022), (0, -.008, .038)], .006, 'noir', 8, 4)
    with p.en(T(0, 0, .058), R('X', 12)):
        p.cyl(.038, .026, (0, -.004, 0), 'noir', 36, 'Y', b=.003)
        with p.en(R('X', -90)): p.tour([(.0400, .004), (.0415, .010), (.0400, .0145), (.0355, .0150), (.0345, .0110)], 'chrome', 40); p.cyl(.0355, .001, (0, 0, .0100), 'cadran', 36)
        for i in range(28): a = math.radians(-135 + 270 * i / 27); g = i % 3 == 0; p.tube([(.0325 * sin(a), .0108, .0325 * cos(a)), ((.0265 if g else .0295) * sin(a), .0108, (.0265 if g else .0295) * cos(a))], .0006 if g else .0004, 'creme', 3)
        with p.en(R('Y', 48)): p.boite((.0018, .0008, .028), (0, .0118, .010), 'orange', 0)
        p.cyl(.0032, .003, (0, .0118, 0), 'noir', 12, 'Y'); p.boite((.012, .0006, .0050), (0, .0108, -.013), 'os', 0)


@pose('ventilateur_bord', 'Petit ventilateur de tableau de bord', (.15, .19, .11), .5, 38, 'années 60', 'peu commun', ('dunes', 'canyon', 'saline', 'mediterranee'), 'creme', ['creme', 'vert', 'chrome', 'rouge', 'noir'], anim='helice')
def _(p, o):
    p.tour([(0, 0), (.034, 0), (.036, .004), (.028, .012), (.014, .018), (0, .019)], 'creme', 30); p.lisse([(0, -.004, .016), (0, -.012, .045), (0, -.010, .080)], .0055, 'chrome', 8, 5); c = .115
    with p.en(T(0, 0, c)):
        p.cyl(.021, .044, (0, -.020, 0), 'creme', 26, 'Y', b=.006); p.cyl(.0045, .020, (0, .010, 0), 'chrome', 10, 'Y')
        for y, r in ((-.002, .060), (.010, .0735), (.024, .070), (.034, .050)): p.tube(cercle(r, (0, y, 0), 36, 'xz'), .0014 if r < .073 else .0021, 'chrome', 5, ferme=True)
        for i in range(16): a = 2 * pi * i / 16; p.lisse([(q * cos(a), y, q * sin(a)) for q, y in ((.022, -.006), (.060, -.002), (.0735, .010), (.070, .024), (.050, .034), (.012, .038))], .0010, 'chrome', 4, 2)
        p.cyl(.013, .003, (0, .038, 0), 'creme', 20, 'Y', b=.001)
    h = o.mobile('helice', (0, .016, c), 'Y', 360)
    for i in range(3):
        with h.en(T(0, .016, c), R('Y', 120 * i)): h.nappe(lambda u, v: ((u - .5) * (.022 + .034 * sin(pi * min(1, v * .85 + .1))), .010 * (u - .5) * 1.5, .006 + .054 * v), 5, 6, 'laiton', ep=.0010)
    h.cyl(.0095, .012, (0, .016, c), 'laiton', 16, 'Y', b=.002)
    q = o.lointain(); q.cyl(.034, .014, (0, 0, .007), 'creme', 8); q.boite((.011, .011, .085), (0, -.008, .055), 'chrome', 0); q.cyl(.021, .044, (0, -.020, c), 'creme', 8, 'Y'); [q.tube(cercle(r, (0, y, c), 12, 'xz'), .0022, 'chrome', 3, ferme=True) for y, r in ((.010, .0735), (.032, .052))]; q.cyl(.013, .006, (0, .036, c), 'creme', 6, 'Y')
    for i in range(3):
        with q.en(T(0, .014, c), R('Y', 120 * i)): q.boite((.040, .004, .050), (0, 0, .034), 'laiton', 0)


@pose('pendulette_bord', 'Pendulette de tableau de bord', (.09, .085, .045), .25, 32, 'brocante', 'peu commun', (), 'noyer', ['noyer', 'creme', 'noir', 'vert'], anim='horloge')
def _(p, o):
    with p.en(T(0, 0, .004)): p.nappe(lambda u, v: ((lambda a: (.043 * cos(a), -.018 + .036 * v, .010 + (.062 * max(0, sin(a)) ** .75)))(pi * u)), 26, 1, 'noyer'); [p.brut([(0, y, .010)] + [(.043 * cos(pi * i / 26), y, .010 + .062 * max(0, sin(pi * i / 26)) ** .75) for i in range(27)], [[0, i + 1, i + 2] if k < 0 else [0, i + 2, i + 1] for i in range(26)], 'noyer') for k, y in ((-1, -.018), (1, .018))]; p.boite((.090, .044, .010), (0, 0, .005), 'noyer', .002, 2, 0)
    with p.en(T(0, .018, .042)):
        with p.en(R('X', -90)): p.tour([(.0245, 0), (.0265, .003), (.0245, .0055), (.0215, .0050)], 'laiton', 34)
        p.disque(.0225, (0, .0022, 0), 'horloge', 'imprime', 30)
        for a, l_ in ((-58, .011), (62, .017)):
            with p.en(R('Y', a)): p.boite((.0014, .0008, l_), (0, .0034, l_ / 2), 'noir', 0)
        p.cyl(.0020, .0016, (0, .0038, 0), 'laiton', 10, 'Y')


@pose('palmier_ressort', 'Palmier à ressort', (.10, .17, .10), .12, 12, 'souvenir', 'commun', ('plages', 'mediterranee', 'delta'), 'vert', ['vert', 'olive'])
def _(p, o):
    p.tour([(0, 0), (.030, 0), (.031, .004), (.024, .012), (.010, .017), (0, .018)], 'vinyl_ocre', 26); p.ressort(.0060, .020, 4, .0010, (0, 0, .016), 'acier', 10); p.cyl(.0075, .004, (0, 0, .0375), 'bois', 12)
    T0 = [(.010 * sin(1.4 * i / 9), 0, .038 + .085 * i / 9) for i in range(10)]
    for i in range(9): a, b = Vector(T0[i]), Vector(T0[i + 1]); p.tube([a, b], [.0056 - .00018 * i, .0066 - .00022 * i], 'bois', 8)
    c = Vector(T0[-1])
    for i in range(8):
        a = 2 * pi * i / 8 + .2; d = Vector((cos(a), sin(a), 0)); L = .046 - .004 * (i % 2); pt = lambda t: c + d * L * t + Vector((0, 0, .022 * sin(2.3 * t) - .020 * t * t)); n = Vector((-sin(a), cos(a), 0))
        for k in (-1, 1): p.nappe(lambda u, v, k=k: tuple(pt(v) + n * k * u * .0085 * sin(pi * min(1, .08 + v * .92)) ** .7 * (1 - .35 * (round(v * 12) % 2)) - Vector((0, 0, .005 * u))), 1, 12, 'vert', ep=.0004)
    [p.boule(.0050, tuple(c + Vector((.0065 * cos(a), .0065 * sin(a), -.004))), 'noyer', 9, 7) for a in (.4, 2.4, 4.5)]


@pose('lampe_carte', 'Liseuse de carte à col souple', (.05, .24, .11), .2, 24, 'grande route', 'commun', (), 'noir', ['noir', 'chrome', 'creme', 'rouge'], light=dict(color='#ffcf94', power=.3))
def _(p, o):
    p.tour([(0, 0), (.023, 0), (.024, .004), (.018, .012), (.009, .016), (0, .017)], 'noir', 26); P = courbe([(0, -.030, .014), (0, -.040, .080), (0, -.034, .150), (0, .000, .205), (0, .030, .213)], 14); p.lisse([(0, 0, .008), (0, -.022, .010), (0, -.030, .016)], .0048, 'noir', 8, 3)
    p.tube(P, [.0040 + .0008 * (i % 2) for i in range(len(P))], 'chrome', 7)
    with p.en(T(0, .036, .210), R('X', 118)): p.tour([(0, -.012), (.0065, -.010), (.0085, -.002), (.0150, .016), (.0195, .030)], 'noir', 26); p.tour([(.0185, .030), (.0142, .016), (.0060, .002), (0, .002)], 'blanc', 26); p.boule(.0062, (0, 0, .014), 'optique', 12, 8)
    l = o.allume()
    with l.en(T(0, .036, .210), R('X', 118)): l.boule(.0066, (0, 0, .014), 'lampe', 12, 8)


@pose('vide_poche_bord', 'Vide-poche de cuir et de bois', (.20, .06, .11), .25, 18, 'atelier', 'commun', (), 'noyer', ['noyer', 'bois_clair', 'vieux_bois'], surface=True, plan=.012)
def _(p, o):
    p.dalle(.196, .106, .008, (0, 0, .001), 'noyer', .018, .002)
    for k in (-1, 1): p.boite((.170, .006, .042), (0, k * .049, .028), 'noyer', .002, 1, 0); p.nappe(lambda u, v, k=k: (k * (.085 + .010 * sin(pi * u)), (u - .5) * .100 * -k, .008 + (.044 + .008 * sin(pi * u)) * v), 10, 3, 'cuir', ep=.003); p.vis([(k * .075, y, .040) for y in (-.0525, .0525)], 'laiton', .0035)
    p.nappe(lambda u, v: ((u - .5) * .160, (v - .5) * .090, .0096 + .0004 * sin(20 * u)), 6, 4, 'ras'); p.tube([(.030 + .012 * cos(a), .010 + .012 * sin(a), .0115) for a in (2 * pi * i / 16 for i in range(16))], .0011, 'chrome', 5, ferme=True); [p.boite((.007, .030, .0020), (.030 + .010 * k, -.014, .0115 + .001 * k), 'laiton', .0006) for k in (0, 1)]


@pose('soliflore_ventouse', 'Soliflore de bord', (.07, .17, .06), .1, 14, 'bohème', 'commun', ('bocage', 'plaine', 'mediterranee'), 'fleur', ['fleur', 'fleur_jaune', 'fleur_blanche'])
def _(p, o):
    p.tour([(0, 0), (.024, 0), (.025, .003), (.012, .011), (.007, .015), (0, .015)], 'caoutchouc', 24); p.tour([(0, .015), (.0085, .015), (.0120, .026), (.0125, .040), (.0075, .064), (.0065, .078), (.0085, .084)], 'verre_teinte', 24); p.cyl(.0100, .018, (0, 0, .029), 'eau', 16)
    for (x, y, z), a in (((.012, .004, .150), 0), ((-.018, -.002, .128), 1)):
        p.lisse([(0, 0, .024), (x * .2, y * .2, .080), (x * .7, y * .7, z * .85), (x, y, z)], .0011, 'feuille', 5, 5)
        with p.en(T(x, y, z), R('X', -28), R('Y', 14 if a else -10)): [p.feuille((.003 * cos(t), .003 * sin(t), 0), (cos(t), sin(t), .20), .0165, .0075, 'fleur', 'coeur', .15, nu=2, nv=3) for t in (2 * pi * i / 10 for i in range(10))]; p.boule(.0050, (0, 0, .0015), 'fleur_jaune', 12, 7, (1, 1, .55))
    p.feuille((.002, 0, .088), (.8, .3, .5), .034, .013, 'feuille', 'coeur', .3, nu=2, nv=5)


@pose('chat_porcelaine', 'Chat de porcelaine qui salue', (.07, .12, .06), .3, 22, 'brocante', 'peu commun', (), 'email', ['email', 'noir', 'ocre', 'rose'], anim='balancier')
def _(p, o):
    p.tour([(0, 0), (.027, 0), (.031, .006), (.031, .020), (.026, .042), (.020, .056), (0, .058)], 'email', 26); p.boule(.0255, (0, .002, .076), 'email', 24, 16, (1.12, .95, .92))
    for k in (-1, 1): p.brut([(k * .008, .004, .096), (k * .025, .002, .088), (k * .0165, -.006, .091), (k * .0215, .001, .1115)], [[0, 1, 3], [1, 2, 3], [2, 0, 3], [0, 2, 1]] if k < 0 else [[1, 0, 3], [2, 1, 3], [0, 2, 3], [1, 2, 0]], 'email'); p.boule(.0034, (k * .0100, .0245, .0795), 'noir', 10, 6, (.8, .4, 1.15)); p.boule(.0085, (k * .014, .022, .006), 'email', 12, 8, (1, 1.2, .7)); [p.tube([(k * .012, .0245, .0715 - .0032 * i), (k * .027, .020, .0730 - .0055 * i)], .00045, 'noir', 3) for i in range(2)]
    p.boule(.0024, (0, .0270, .0745), 'rose', 8, 5); p.tube(cercle(.0212, (0, .001, .0565), 24), .0026, 'vinyl_rouge', 6, ferme=True); p.boule(.0052, (0, .0235, .0530), 'laiton', 12, 8); p.lisse([(.016, .020, .040), (.020, .028, .030), (.012, .031, .024)], .0062, 'email', 8, 4)
    b = o.mobile('patte', (-.026, .004, .046), 'X', 26); b.lisse([(-.026, .004, .046), (-.034, .008, .062), (-.034, .012, .084)], .0068, 'email', 9, 4); b.boule(.0088, (-.034, .013, .088), 'email', 12, 8)


@pose('nain_voyageur', 'Petit nain de jardin', (.085, .18, .08), .45, 24, 'brocante', 'rare', (), 'rouge', ['rouge', 'vert', 'bleu', 'ocre'])
def _(p, o):
    # plâtre peint : teintes passées, socle poussiéreux
    p.tour([(0, 0), (.036, 0), (.0385, .004), (.0375, .011), (.034, .0145), (0, .0155)], 'pierre', 28); [p.boule(.0045, (.031 * cos(a), .029 * sin(a), .0145), 'mousse_verte', 7, 4, (1.4, 1.2, .5)) for a in (.4, 1.3, 2.9, 4.1, 5.2)]
    for k in (-1, 1): p.boule(.0125, (k * .0125, .010, .0215), 'noyer', 14, 9, (.95, 1.55, .75)); p.tube([(k * .0125, .001, .020), (k * .0125, 0, .040), (k * .011, 0, .052)], [.0108, .0100, .0125], 'toile', 14); p.tube(cercle(.0110, (k * .0125, .001, .0285), 16), .0022, 'noyer', 6, ferme=True)
    p.tour([(0, .044), (.0225, .044), (.0265, .050), (.0275, .062), (.0245, .080), (.0170, .094), (0, .097)], 'bleu', 28); p.tour([(.0268, .0570), (.0290, .0578), (.0290, .0650), (.0266, .0658)], 'cuir', 28); p.boite((.0125, .003, .0105), (0, .0285, .0614), 'laiton', .001, 1); p.boite((.0075, .0034, .0058), (0, .0287, .0614), 'cuir', .0005)
    # bras : une main à la ceinture, l'autre tient un baluchon sur l'épaule
    p.lisse([(-.019, .002, .088), (-.036, .004, .075), (-.031, .019, .064)], .0072, 'bleu', 10, 5); p.boule(.0062, (-.0285, .0225, .0630), 'peau', 10, 7)
    p.lisse([(.019, .002, .088), (.034, .008, .080), (.0265, .024, .086)], .0072, 'bleu', 10, 5); p.boule(.0066, (.0250, .0265, .0875), 'peau', 10, 7); p.tube([(.0245, .0350, .0830), (.0260, .010, .0985), (.0290, -.030, .1210)], .0019, 'noyer', 7)
    p.boule(.0165, (.0290, -.0335, .1060), 'carreaux', 16, 11, (1, .9, 1)); [p.tube([(.0290, -.031, .1205), (.029 + k * .008, -.034, .1275), (.029 + k * .013, -.036, .1235)], [.0030, .0024, .0006], 'carreaux', 6) for k in (-1, 1)]
    # tête, barbe à mèches, bonnet penché
    p.boule(.0190, (0, .002, .108), 'peau', 20, 14, (1, .95, 1)); p.boule(.0052, (0, .0225, .1070), 'peau', 12, 8, (1.1, 1, .95))
    for k in (-1, 1): p.boule(.0024, (k * .0070, .0190, .1130), 'noir', 8, 5, (1, .5, 1)); p.boule(.0048, (k * .0100, .0155, .1050), 'rose', 10, 6, (1, .5, .8)); p.lisse([(k * .0035, .0205, .1175), (k * .0075, .0195, .1190), (k * .0115, .0160, .1170)], .0014, 'laine_blanche', 6, 3); p.lisse([(k * .001, .0220, .1020), (k * .0070, .0225, .1005), (k * .0125, .0185, .1030)], .0025, 'laine_blanche', 7, 4); p.boule(.0045, (k * .0188, .001, .1085), 'peau', 8, 6, (.6, .8, 1.2))
    def barbe(u, v): a = (u - .5) * 2.7 * (1 - .55 * v); q = (.0195 + .0035 * sin(pi * v)) * (1 - .22 * v) + .0011 * sin(u * 44 + v * 5); return (q * sin(a), .002 + q * cos(a) * 1.02 + .004 * v, .1045 - .036 * v * (1 - .55 * (2 * u - 1) ** 2))
    p.nappe(barbe, 34, 10, 'laine_blanche', None, .0022)
    p.tube([(0, .001, .1185), (0, .001, .1240), (.0005, 0, .1360), (.0025, -.002, .1500), (.0070, -.005, .1630), (.0120, -.008, .1720)], [.0196, .0188, .0150, .0102, .0055, .0022], 'rouge', 20); p.tube(cercle(.0190, (0, .001, .1195), 24), .0029, 'rouge', 7, ferme=True)


construit('bord', 'Objets de bord')
