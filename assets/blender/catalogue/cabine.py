"""Famille cabine : pièces décoratives pour l'habitacle et la remorque."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

ROUTE = ('plaine', 'bocage', 'mediterranee', 'steppe')
VIN = ['vinyl_rouge', 'vinyl_bleu', 'vinyl_ocre', 'vinyl_vert', 'vinyl_rose', 'vinyl_blanc']


@fiche('des_mousse', 'Dés en mousse', (.17, .34, .10), .12, 9, 'route', 'commun', ROUTE, 'peluche', ['peluche', 'velours', 'orange_tissu', 'laine_blanche', 'noir'], hang=True)
def _(p, o):
    p.lisse([(-.036, 0, .092), (-.030, 0, .20), (-.004, 0, .315), (0, 0, .333), (.006, 0, .315), (.034, 0, .24), (.040, 0, .150)], .0024, 'corde', 6, 5)
    pt = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
    for x, z, a, F in ((-.040, .046, 18, (5, 3, 6, 1, 2, 4)), (.042, .106, -24, (2, 6, 4, 5, 3, 1))):
        with p.en(T(x, 0, z), R('Z', a), R('Y', 9 if x > 0 else -7)):
            s = .038; p.boite((2 * s, 2 * s, 2 * s), (0, 0, 0), 'peluche', .010, 3)
            for f, M_ in zip(F, (R('X', 0), R('X', 90), R('X', -90), R('X', 180), R('Y', 90), R('Y', -90))):
                with p.en(M_): [p.tour([(0, s + .0010), (.0058, s + .0008), (.0066, s - .001)][::-1], 'vinyl_blanc', 12) if not (u or v) else p.boule(.0064, (u * .018, v * .018, s - .0002), 'vinyl_blanc', 10, 4, (1, 1, .2)) for u, v in pt[f]]


@fiche('chien_hochant', 'Chien qui hoche la tête', (.12, .15, .22), .35, 16, 'animaux', 'peu commun', ROUTE, 'flocage', ['flocage', 'os', 'noir', 'orange_tissu'])
def _(p, o):
    L = lambda A, m, b=True, h=True: p.loft([[(x + w * cos(t), y, z + d * sin(t)) for t in (2 * pi * i / 18 for i in range(18))][::-1] for x, y, z, w, d in A], m, b, h)
    L([(0, -.090, .038, .012, .014), (0, -.084, .040, .030, .030), (0, -.055, .044, .042, .040), (0, -.01, .045, .040, .040), (0, .025, .052, .036, .042), (0, .045, .064, .026, .036), (0, .052, .072, .012, .018)], 'flocage')
    for k in (-1, 1): p.loft([[(k * .034 + .012 * a, y, .012 + .011 * b) for a, b in ((cos(t), sin(t)) for t in (2 * pi * i / 10 for i in range(10)))][::-1] for y in (.005, .070)], 'flocage', True, True); p.boule(.0145, (k * .034, .074, .0125), 'flocage', 12, 8, (1, 1.2, .85)); p.boule(.026, (k * .036, -.058, .026), 'flocage', 14, 9, (.75, 1.25, 1)); p.boule(.0125, (k * .043, -.030, .0115), 'flocage', 10, 7, (1, 1.8, .9))
    p.lisse([(0, -.085, .034), (.018, -.105, .020), (.042, -.098, .012), (.054, -.075, .010)], .0065, 'flocage', 8, 4); p.tube([(0, .040, .082), (0, .044, .100)], .010, 'noir', 10)
    p.tube([(.0265 * cos(t), .044 + .024 * sin(t), .0925 + .003 * sin(t)) for t in (2 * pi * i / 20 for i in range(20))], .0042, 'vinyl_rouge', 7, ferme=True); p.cyl(.0065, .002, (0, .071, .086), 'laiton', 12, 'Y')
    q = o.mobile('tete', (0, .046, .108), 'X', 14)
    q.boule(.034, (0, .052, .112), 'flocage', 20, 14, (1, 1.05, .95)); q.loft([[(w * cos(t), y, z + d * sin(t)) for t in (2 * pi * i / 16 for i in range(16))][::-1] for y, z, w, d in ((.070, .104, .023, .020), (.090, .100, .019, .016), (.105, .099, .016, .014), (.112, .099, .008, .007))], 'flocage', True, True); q.boule(.0072, (0, .1125, .106), 'noir', 10, 7, (1.25, .8, .85))
    for k in (-1, 1): q.boule(.0056, (k * .0165, .0815, .1225), 'noir', 9, 6); q.boule(.0013, (k * .0178, .0868, .1246), 'vinyl_blanc', 5, 4); q.loft([[(k * (.031 + .004 * (s)) + (.0042 if a else -.0042) * k, .044 + b * w, z) for a, b in ((0, -1), (1, -1), (1, 1), (0, 1))][::-k] for s, z, w in ((0, .132, .008), (1.4, .115, .014), (1.6, .095, .015), (1.0, .080, .008))], 'flocage_noir', True, True)


@fiche('sapin_odeur', 'Arbre parfumé', (.075, .145, .006), .01, 5, 'route', 'commun', ROUTE, 'vinyl_vert', VIN, hang=True)
def _(p, o):
    d = [(0, .108), (.020, .082), (.010, .082), (.028, .055), (.015, .055), (.035, .022), (.007, .022), (.007, .006), (.016, .006), (.016, 0)]
    with p.en(T(0, .0015, 0), XZ): p.plaque([(-x, z) for x, z in d[::-1]] + [(x, z) for x, z in d[1:]], .003, 'vinyl_vert', .0006, 1)
    p.boite((.026, .0008, .013), (0, .0020, .038), 'vinyl_blanc', 0); p.boite((.018, .0006, .0018), (0, .0026, .040), 'vinyl_vert', 0); p.boite((.013, .0006, .0014), (0, .0026, .036), 'vinyl_vert', 0); p.tube(cercle(.0032, (0, 0, .101), 10, 'xz'), .0008, 'laiton', 5, ferme=True); p.lisse([(0, 0, .103), (-.006, 0, .122), (0, 0, .143), (.006, 0, .122), (0, 0, .103)], .0007, 'corde', 4, 5)


@fiche('pommeau', 'Pommeau à inclusion', (.06, .11, .06), .22, 24, 'atelier', 'peu commun', ROUTE, 'vinyl_ocre', VIN + ['noyer', 'laiton'])
def _(p, o):
    p.tour([(.006, 0), (.0105, 0), (.0115, .002), (.0115, .012), (.0095, .016), (.0095, .032), (.013, .037), (.013, .043), (0, .043)], 'acier', 24); p.tour([(0, .040)] + [(a, b) for a, b, _ in courbe([(.012, .0405, 0), (.024, .050, 0), (.0290, .068, 0), (.0275, .084, 0), (.0215, .0955, 0)], 5)], 'vinyl_ocre', 32); p.tour([(.0215, .095), (.0225, .0965), (.0215, .0985), (.0195, .0985)], 'chrome', 32); p.tour([(0, .0955), (.0198, .0955)], 'vinyl_blanc', 28); p.tour([(.0198, .0975), (.012, .1015), (0, .1030)], 'verre', 28)
    g = p.rnd; [p.boite((.0014, .013, .0004), (x, -.002, .0958), 'noir', 0) for x in (-.007, 0, .007)]; p.boite((.0154, .0014, .0004), (0, -.002, .0959), 'noir', 0); p.boite((.0014, .0065, .0004), (.007, .0012, .0960), 'noir', 0)


@fiche('porte_gobelet', 'Porte-gobelets de tableau', (.24, .11, .13), .3, 8, 'route', 'commun', ROUTE, 'plastique', ['plastique', 'creme', 'cuir'], lot=True)
def _(p, o):
    for k in (-1, 1):
        with p.en(T(k * .055, 0, 0)): p.tour([(0, .004), (.036, .004), (.038, 0), (.041, 0), (.042, .004), (.047, .075), (.050, .078), (.049, .083), (.044, .081), (.039, .008), (0, .008)], 'plastique', 32)
    p.boite((.030, .040, .060), (0, 0, .045), 'plastique', .006); p.boite((.13, .010, .055), (0, -.050, .052), 'plastique', .004)
    for k in (-1, 1): p.lisse([(k * .045, -.052, .070), (k * .045, -.058, .098), (k * .045, -.070, .100), (k * .045, -.076, .080)], .0035, 'plastique', 7, 4)
    with p.en(T(-.055, 0, .009)): p.tour([(0, 0), (.028, 0), (.0375, .098), (.0390, .100), (.0375, .102), (.0355, .100), (.0265, .004), (0, .004)], 'vinyl_blanc', 28); p.tour([(0, .099), (.0365, .099), (.0385, .097), (.0400, .100), (.0385, .105), (.0340, .106), (.0330, .103), (0, .103)], 'noir', 28); p.tour([(.0325, .038), (.0345, .038), (.0370, .072), (.0350, .072)], 'carton', 28); p.boite((.012, .005, .0008), (0, .022, .1034), 'cadran', 0)


@fiche('vase_tableau', 'Vase de tableau de bord', (.10, .27, .10), .15, 14, 'voyageur', 'peu commun', ROUTE, 'ceramique', ['ceramique', 'verre', 'laiton', 'vinyl_bleu'], wall=True)
def _(p, o):
    y = .045; p.boite((.034, .006, .050), (0, .003, .085), 'laiton', .003); p.tube([(0, .004, .085), (0, y - .016, .085)], .004, 'laiton', 8); p.tube([(.0205 * cos(t), y + .0205 * sin(t), .085) for t in (2 * pi * i / 20 for i in range(20))], .0026, 'laiton', 6, ferme=True)
    with p.en(T(0, y, 0)): p.tour([(0, 0), (.005, .001), (.010, .012), (.018, .055), (.021, .095), (.018, .118), (.020, .130), (.024, .136), (.0225, .137), (.016, .130), (.0155, .118), (.018, .095), (.008, .014), (0, .010)], 'ceramique', 28)
    g = p.rnd
    for i, (dx, dy, h) in enumerate(((-.030, .010, .225), (.026, .016, .245), (.002, -.012, .262))):
        p.lisse([(0, y, .02), (dx * .3, y + dy * .3, .13), (dx, y + dy, h)], .0014, 'feuille', 5, 5)
        with p.en(T(dx, y + dy, h), R('Z', g.random() * 90), R('Y', dx * 700), R('X', 28)):
            p.boule(.0062, (0, 0, .002), 'fleur_jaune', 10, 6, (1, 1, .6)); [p.feuille((.0045 * cos(a), .0045 * sin(a), .001), (cos(a), sin(a), .12), .020, .0085, 'fleur_blanche', 'ovale') for a in (2 * pi * j / 11 for j in range(11))]
        p.feuille((dx * .5, y + dy * .5, .165), (dx * 20, .5, .7), .045, .010, 'feuille', 'ovale')


@fiche('tapis_sol', 'Tapis de sol de cabine', (.96, .02, .52), 2.1, 15, 'route', 'commun', ROUTE, 'caoutchouc', ['caoutchouc', 'jute', 'cuir'], lot=True)
def _(p, o):
    for k in (-1, 1):
        d = [(-.215, -.24), (.215, -.24), (.225, -.22), (.225, .15), (.18, .245), (-.15, .245), (-.225, .20), (-.225, -.22)]
        with p.en(T(k * .245, 0, 0)):
            D = d if k > 0 else [(-x, y) for x, y in d[::-1]]; p.plaque(D, .006, 'caoutchouc', .0015, 1); p.tube([(x * .975, y * .975, .0068) for x, y in D], .0040, 'caoutchouc', 6, ferme=True)
            for i in range(15): x = -.182 + .026 * i; p.boite((.0085, .29 if abs(x) < .165 else .26, .0042), (x, -.045, .0076), 'caoutchouc', .0012)
            p.boite((.15, .085, .004), (k * -.02, .172, .0076), 'jute', .001); p.tube([(k * -.02 + a * .076, .172 + b * .044, .0088) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .0020, 'caoutchouc', 5, ferme=True); [p.tube([(sx * .17 + .010 * cos(t), -.205 + .010 * sin(t), .0070) for t in (2 * pi * i / 12 for i in range(12))], .002, 'laiton', 5, ferme=True) for sx in (-1, 1)]


@fiche('frange_cabine', 'Frange de pare-brise', (1.20, .19, .04), .5, 22, 'voyageur', 'commun', ROUTE, 'velours', ['velours', 'velours_vert', 'orange_tissu', 'noir'], wall=True)
def _(p, o):
    b = lambda x: .072 + .030 * (abs(x) / .6) ** 2 * -1 - .0 + .012 * abs(sin(x * 15.7)); y = .012
    p.nappe(lambda u, v: (-.6 + 1.2 * u, y + .004 * sin(38 * u * 2) * (1 - v), b(-.6 + 1.2 * u) + (.182 - b(-.6 + 1.2 * u)) * v), 60, 3, 'velours', ep=.003); p.tube([(-.6, y, .182), (.6, y, .182)], .0065, 'laiton', 8); [p.boule(.011, (k * .6, y, .182), 'laiton', 10, 7) for k in (-1, 1)]
    p.tube([(x, y + .003 + .004 * sin(38 * (x + .6) / 1.2 * 2), b(x)) for x in np.linspace(-.6, .6, 61)], .0042, 'laine_blanche', 6)
    for i in range(41): x = -.59 + .0295 * i; yy = y + .003 + .004 * sin(38 * (x + .6) / 1.2 * 2); p.tube([(x, yy, b(x)), (x, yy, b(x) - .022)], .0010, 'laine_blanche', 4); p.boule(.0078, (x, yy, b(x) - .028), 'laine_blanche', 8, 6)


@fiche('plaque_prenom', 'Plaque lumineuse de cabine', (.52, .15, .05), 1.4, 34, 'route', 'peu commun', ROUTE, 'noir', ['noir', 'vinyl_rouge', 'vinyl_bleu'], wall=True, light=dict(color='#ff7a5a', power=.8))
def _(p, o):
    p.boite((.50, .026, .13), (0, .013, .075), 'noir', .008); p.tube([(a * .238, .0275, .075 + b * .055) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .0035, 'chrome', 6, ferme=True)
    T_ = {'R': [[(0, 0), (0, 1), (.7, 1), (.8, .78), (.7, .54), (0, .52)], [(.35, .52), (.8, 0)]], 'O': [[(.12, 0), (0, .2), (0, .8), (.12, 1), (.68, 1), (.8, .8), (.8, .2), (.68, 0), (.12, 0)]], 'U': [[(0, 1), (0, .2), (.12, 0), (.68, 0), (.8, .2), (.8, 1)]], 'T': [[(0, 1), (.8, 1)], [(.4, 1), (.4, 0)]], 'E': [[(.8, 1), (0, 1), (0, 0), (.8, 0)], [(0, .52), (.6, .52)]]}
    l = o.allume(); n = 0
    for i, c in enumerate('ROUTE'):
        for s in T_[c]:
            Q = [(.205 - .085 * i - a * .066 / .8 * .8, 0, .042 + b * .066) for a, b in s]; p.tube([(x, .0325, z) for x, _, z in Q], .0040, 'os', 7); l.tube([(x, .0328, z) for x, _, z in Q], .0046, 'neon', 7)
            for x, _, z in (Q[0], Q[-1]): p.tube([(x, .024, z), (x, .0325, z)], .0042, 'noir', 6)
    p.lisse([(.235, .010, .015), (.250, .010, .004), (.256, .010, .012)], .003, 'caoutchouc', 5, 4)


@fiche('gyrophare', 'Gyrophare orange', (.17, .20, .17), 1.2, 38, 'atelier', 'peu commun', ROUTE, 'vinyl_orange', ['vinyl_orange', 'vinyl_bleu', 'vinyl_rouge'], pose='toit', light=dict(color='#ff9a30', power=1.6))
def _(p, o):
    p.tour([(0, 0), (.078, 0), (.083, .004), (.083, .010), (.074, .016), (.070, .034), (.066, .040), (0, .040)], 'caoutchouc', 36); p.tour([(.064, .038), (.0665, .040), (.0665, .052), (.064, .054)], 'chrome', 36)
    p.tour([(0, .192), (.012, .1913), (.024, .1886), (.036, .1835), (.046, .1755), (.053, .1650), (.058, .1510), (.0612, .135), (.0628, .115), (.064, .054), (.0615, .054), (.0595, .130), (.0535, .158), (.040, .1775), (.019, .1875), (0, .1895)][::-1], 'feu_orange' if 'feu_orange' in M else 'vinyl_orange', 32); [p.tube([(.0645 * cos(a), .0645 * sin(a), .056), (.0622 * cos(a), .0622 * sin(a), .132)], .0014, 'vinyl_orange', 4) for a in (2 * pi * i / 24 for i in range(24))]
    p.lisse([(-.078, 0, .010), (-.092, 0, .006), (-.10, .02, .005), (-.095, .06, .005), (-.075, .092, .005)], .004, 'caoutchouc', 6, 5)
    l = o.allume(); l.tour([(.0652, .058), (.0640, .115), (.0624, .135), (.0592, .1515), (.0540, .1660), (.0468, .1767), (.0366, .1848), (.0244, .1900), (.012, .1927), (0, .1934)], 'lampe_orange', 32)


@fiche('bavettes', 'Bavettes de remorque', (.98, .50, .05), 3.2, 20, 'atelier', 'commun', ROUTE, 'caoutchouc', ['caoutchouc', 'vinyl_blanc', 'vinyl_rouge'], wall=True, lot=True)
def _(p, o):
    for k in (-1, 1):
        x0 = k * .27; p.nappe(lambda u, v: (x0 - .205 + .41 * u, .012 + .005 * (1 - v) ** 2 + .003 * sin(7 * u + 3 * v), .012 + .455 * v), 8, 10, 'caoutchouc', ep=.007)
        p.boite((.43, .022, .040), (x0, .013, .470), 'acier', .003); [p.cyl(.0085, .007, (x0 + d, .0265, .470), 'chrome', 6, 'Y', b=.0015) for d in (-.17, -.057, .057, .17)]
        p.boite((.41, .012, .028), (x0, .031, .026), 'chrome', .003); [p.cyl(.006, .006, (x0 + d, .038, .026), 'acier', 6, 'Y', b=.001) for d in (-.17, .17)]
        with p.en(T(x0, .0215, .235), XZ): r = .075; p.plaque([(-(r if i % 2 == 0 else r * .40) * sin(2 * pi * i / 10), (r if i % 2 == 0 else r * .40) * cos(2 * pi * i / 10)) for i in range(10)], .006, 'vinyl_ocre', .001, 1)
        p.cyl(.026, .010, (x0 + .15 * k, .0245, .095), 'chrome', 18, 'Y', b=.002); p.cyl(.022, .012, (x0 + .15 * k, .0250, .095), 'feu_rouge', 18, 'Y', b=.003)


@fiche('guirlande_remorque', 'Guirlande de remorque', (2.40, .20, .08), 1.1, 24, 'route', 'commun', ROUTE, 'caoutchouc', ['caoutchouc', 'os'], wall=True, light=dict(color='#ffb870', power=1.1))
def _(p, o):
    y = .018; X = [-1.18 + 2.36 * i / 64 for i in range(65)]; f = lambda x: .170 - .040 * abs(sin(pi * (x + 1.18) / .59)); p.tube([(x, y, f(x)) for x in X], .0042, 'caoutchouc', 6)
    for i in range(5): x = -1.18 + .59 * i; p.boite((.026, .014, .034), (x, .007, .172), 'acier', .002); p.tube([(x, .012, .163), (x, .028, .163), (x, .028, .178)], .003, 'acier', 6)
    l = o.allume(); K = ('feu_rouge', 'vinyl_ocre', 'vinyl_vert', 'vinyl_blanc', 'vinyl_bleu')
    for i in range(16):
        x = -1.105 + 2.21 * i / 15; z = f(x)
        with p.en(T(x, y, z)): p.tour([(0, .006), (.0095, .006), (.0115, 0), (.0115, -.026), (.0095, -.030), (0, -.030)][::-1], 'caoutchouc', 12); p.tour([(0, -.082), (.010, -.079), (.0165, -.068), (.0185, -.056), (.0150, -.040), (.0095, -.029)], K[i % 5], 14)
        with l.en(T(x, y, z)): l.tour([(0, -.0835), (.0105, -.0802), (.0175, -.0685), (.0195, -.056), (.0160, -.0395)], 'lampe', 14)
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    q.tube([(x, y, f(x)) for x in (-1.18 + .295 * i for i in range(9))], .009, 'caoutchouc', 3)
    for i in range(16): x = -1.105 + 2.21 * i / 15; z = f(x) - .052; q.brut([(x - .024, y, z), (x + .024, y, z), (x, y - .022, z), (x, y + .022, z), (x, y, z + .045), (x, y, z - .032)], [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]], K[i % 5])


@fiche('housse_volant', 'Housse de volant en laine', (.42, .42, .06), .4, 16, 'route', 'commun', ROUTE, 'laine_blanche', ['laine_blanche', 'cuir', 'velours', 'carreaux'], wall=True)
def _(p, o):
    ph = [p.rnd.random() * 6 for _ in range(4)]; bosse = lambda a, b: .0032 * sin(23 * a + 3 * sin(2 * b) + ph[0]) * sin(4 * b + ph[1]) + .0022 * sin(41 * a + ph[2]) * sin(6 * b + 5 * a + ph[3])
    def f(u, v): a, b = 2 * pi * (u % 1), 2 * pi * (v % 1); r = .0205 + bosse(a, b); return ((.186 + r * cos(b)) * cos(a), .026 + r * sin(b), .21 + (.186 + r * cos(b)) * sin(a))
    p.nappe(f, 110, 14, 'laine_blanche'); p.lisse([(.1625 * cos(a), .026 + .009 * cos(a * 12), .21 + .1625 * sin(a)) for a in (2 * pi * i / 36 for i in range(36))], .0016, 'cuir', 4, 2, ferme=True)


@fiche('ornement_capot', 'Ornement de capot ailé', (.20, .13, .22), .8, 65, 'atelier', 'rare', ROUTE, 'chrome', ['chrome', 'laiton', 'cuivre'])
def _(p, o):
    p.loft([[(w * cos(t), y0 + d * sin(t), z) for t in (2 * pi * i / 24 for i in range(24))] for z, w, d, y0 in ((0, .040, .070, 0), (.006, .042, .072, 0), (.012, .034, .062, 0), (.028, .014, .036, .004), (.045, .010, .026, .008))], 'chrome', True, True)
    p.loft([[(w * cos(t), y, z + h * sin(t)) for t in (2 * pi * i / 18 for i in range(18))][::-1] for y, z, w, h in ((-.085, .066, .003, .003), (-.06, .062, .009, .010), (-.01, .056, .014, .016), (.04, .056, .013, .015), (.075, .062, .010, .012), (.100, .068, .006, .007), (.112, .070, .002, .002))], 'chrome', True, True)
    for k in (-1, 1):
        for L, a, z, c, y1 in ((.120, 34, .064, .021, -.012), (.104, 24, .058, .019, .006), (.086, 14, .052, .017, .022)):
            t = math.radians(a); S = [0, .15, .3, .45, .6, .75, .87, .95, 1]; w = lambda s: c * (1 - .15 * s) * max(.12, 1 - s ** 5) ** .5
            p.loft([[(k * (.007 + L * s * .60 * cos(t)), y1 - L * s * .78 + b * w(s), z + L * s * .85 * sin(t) + .010 * s * s + h * .0042 * (1 - s * .75)) for b, h in ((-1, 0), (-.5, .8), (0, 1), (.5, .8), (1, 0), (.5, -.8), (0, -1), (-.5, -.8))][::k] for s in S], 'chrome', True, True)


@fiche('coussin_nuque', 'Coussin de nuque brodé', (.30, .16, .12), .25, 12, 'voyageur', 'commun', ROUTE, 'carreaux', ['carreaux', 'velours', 'orange_tissu', 'velours_vert'], lot=True)
def _(p, o):
    n = 22; e = lambda x, k: [(x, .056 + .048 * k * cos(t), .078 + .066 * k * (1 + .06 * sin(2 * t)) * sin(t)) for t in (2 * pi * i / n for i in range(n))]
    p.loft([e(-.136, .10), e(-.139, .34), e(-.134, .62), e(-.122, .86), e(-.095, 1), e(-.03, .95), e(.03, .95), e(.095, 1), e(.122, .86), e(.134, .62), e(.139, .34), e(.136, .10)][::-1], 'carreaux', True, True)
    for k in (-1, 1):
        p.tube(e(k * .1335, .66), .0035, 'corde', 5, ferme=True); p.boule(.016, (k * .139, .056, .078), 'jute', 14, 8, (.45, 1, 1))
    p.lisse([(-.10, .012, .125), (-.09, -.0, .150), (0, -.004, .158), (.09, 0, .150), (.10, .012, .125)], .0042, 'jute', 6, 5)


construit('cabine', 'Habitacle et remorque')
