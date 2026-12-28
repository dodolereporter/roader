"""Famille salon : banquette en U modulaire, tables, sièges, rangements et bureau."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

TISSUS = ['velours', 'ras', 'laine', 'fleuri', 'cuir', 'skai', 'toile', 'tissu', 'carreaux', 'jute']
BOISERIES = ['bois_clair', 'noyer', 'vieux_bois', 'vert', 'creme', 'ocre', 'bleu']


def assise(p, w, d, c, m='velours', h=.13, couture=None):
    """Coussin d'assise posé en c (dessous, centre), passepoil et boutonnage discret."""
    p.coussin((w - .004, d, h), (c[0], c[1], c[2] + h / 2), m, .035, .018, (8, 6), m, .3)


def dossier(p, w, h, M_, m='velours', ep=.13):
    """Dossier vertical ; repère local : X largeur, Y hauteur, Z vers l'assis."""
    with p.en(M_): p.coussin((w - .004, h, ep), (0, 0, 0), m, .050, .020, (8, 5), m, .3)


@fiche('banquette_droite', 'Banquette modulaire, élément droit', (.70, .84, .62), 17, 70, 'caravane', 'commun', ('bocage', 'plaine', 'montagne'), 'velours', TISSUS, seat=True, surface=True, plan=.435)
def _(p, o):
    w = .70; p.boite((w, .54, .020), (0, .01, .29), 'bois_clair', .002, 1, 0); p.facade(w - .006, .235, .016, (0, .285, .175), 'bois_clair', .006, .002); p.boite((w - .02, .50, .064), (0, 0, .032), 'noir', .002); p.boite((w, .018, .60), (0, -.30, .36), 'bois_clair', .002, 1, 0)
    for k in (-1, 1): p.boite((.016, .55, .235), (k * (w / 2 - .008), -.005, .175), 'bois_clair', .001, 1, 1)
    p.cyl(.017, .003, (0, .2945, .225), 'noir', 18, 'Y'); p.tube(cercle(.018, (0, .295, .225), 18, 'xz'), .003, 'laiton', 6, ferme=True)
    assise(p, w, .56, (0, .035, .30)); dossier(p, w, .42, T(0, -.198, .635) @ R('X', 100))
    p.boite((w, .05, .012), (0, -.285, .665), 'bois_clair', .003)


@fiche('banquette_angle', 'Banquette modulaire, angle', (.62, .84, .62), 18, 75, 'caravane', 'commun', ('bocage', 'plaine', 'montagne'), 'velours', TISSUS, seat=True, surface=True, plan=.435)
def _(p, o):
    """Le dos longe -Y et -X : l'angle se place à gauche ou à droite en le tournant d'un quart."""
    w = .62; p.boite((w, w, .235), (0, 0, .175), 'bois_clair', .003, 1, 0); p.boite((w - .04, w - .04, .064), (0, 0, .032), 'noir', .002); p.boite((w, .018, .60), (0, -.301, .36), 'bois_clair', .002, 1, 0); p.boite((.018, w, .60), (-.301, 0, .36), 'bois_clair', .002, 1, 1)
    p.coussin((w - .004, w - .004, .13), (0, 0, .365), 'velours', .035, .018, (8, 8), 'velours', .3)
    dossier(p, .60, .42, T(.01, -.198, .635) @ R('X', 100)); dossier(p, .48, .42, T(-.198, .068, .635) @ R('Z', -90) @ R('X', 100))
    p.boite((w, .05, .012), (0, -.285, .665), 'bois_clair', .003)


@fiche('banquette_bout', 'Banquette modulaire, bout arrondi', (.70, .84, .62), 18, 78, 'caravane', 'peu commun', ('bocage', 'plaine', 'montagne'), 'velours', TISSUS, seat=True, surface=True, plan=.435)
def _(p, o):
    P = [(-.35, -.31), (.35, -.31), (.35, .06)] + [(.35 - .28 + .28 * cos(a), .06 + .24 * sin(a)) for a in (pi / 2 * i / 10 for i in range(1, 11))] + [(-.35, .30)]
    with p.en(T(0, 0, .055)): p.plaque([(x * .995, y * .985) for x, y in P], .24, 'bois_clair', .002, 1, 0)
    with p.en(T(0, 0, 0)): p.plaque([(x * .94, y * .93) for x, y in P], .055, 'noir', 0)
    def anneaux(z, r): c = Vector((0, 0, 0)); return [tuple(Vector((x, y, 0)) * (1 - r / max(.01, math.hypot(x, y))) + Vector((0, 0, z))) for x, y in Q]
    Q = [(q.x, q.y) for a, b in zip(P, P[1:] + P[:1]) for q in [Vector((*a, 0)).lerp(Vector((*b, 0)), k / 5) for k in range(5 if math.dist(a, b) > .2 else 1)]]
    p.loft([anneaux(.30, .02), anneaux(.306, .004), anneaux(.325, 0), anneaux(.40, 0), anneaux(.422, .008), anneaux(.434, .03), anneaux(.440, .10), anneaux(.444, .22)], 'velours', haut=True)
    for z, r in ((.420, .004), (.312, .001)): p.tube(anneaux(z, r), .0045, 'velours', 5, ferme=True)
    p.boite((.70, .018, .60), (0, -.301, .36), 'bois_clair', .002, 1, 0); dossier(p, .70, .42, T(0, -.198, .635) @ R('X', 100)); p.boite((.70, .05, .012), (0, -.285, .665), 'bois_clair', .003)
    with p.en(T(.13, -.1255, .70), R('X', -100), R('Z', 5)):
        p.nappe(lambda u, v: ((u - .5) * .085, (v - .5) * .095, .004), 3, 3, 'jute', None, .004); p.couture([(-.037, -.042, .0052), (.037, -.042, .0052), (.037, .050, .0052), (-.037, .050, .0052), (-.037, -.042, .0052)], 'creme')


@fiche('table_rabattable', 'Table rabattable murale', (.80, .74, .60), 9, 48, 'caravane', 'commun', ('bocage', 'montagne', 'falaises'), 'bois_clair', ['bois_clair', 'noyer', 'creme', 'ocre'], surface=True, wall=True, verbe=('Relever la table', 'Rabattre la table'), plan=.738, inverse=True, deplie=True)
def _(p, o):
    p.boite((.70, .022, .09), (0, -.289, .685), 'bois_clair', .003); p.boite((.70, .035, .012), (0, -.275, .708), 'alu', .002)
    for k in (-1, 1): p.boite((.035, .012, .30), (k * .24, -.293, .50), 'alu', .002); p.vis([(k * .24, -.286, z) for z in (.38, .62)], 'acier', .005)
    q = o.mobile('plateau', (0, -.262, .722), 'X', -90)
    P = [(-.40, -.262), (.40, -.262)] + [(.40 - .11 + .11 * cos(a), .30 - .11 + .11 * sin(a)) for a in (pi / 2 * i / 7 for i in range(8))] + [(-.40 + .11 - .11 * sin(a), .30 - .11 + .11 * cos(a)) for a in (pi / 2 * i / 7 for i in range(8))]
    with q.en(T(0, 0, .718)): q.plaque(P, .020, 'bois_clair', .002, 1, 0)
    q.tube([(x, y, .728) for x, y in P], .0125, 'alu', 8, ferme=True); q.boite((.60, .30, .012), (0, .02, .712), 'bois_clair', .003, 1, 0)
    for k in (-1, 1):
        b = o.mobile('jambe_' + ('D' if k > 0 else 'G'), (k * .24, -.284, .52), 'X', -135)
        with b.en(T(k * .24, -.284, .52), R('X', 45)): b.boite((.022, .25, .010), (0, .125, 0), 'alu', .002); b.cyl(.010, .028, (0, 0, 0), 'acier', 12, 'X'); b.cyl(.010, .028, (0, .25, 0), 'acier', 12, 'X')
    q.tube([(.15 + .035 * cos(a * pi / 9), .05 + .035 * sin(a * pi / 9), .7385) for a in range(15)], .0009, 'bois', 3)


@fiche('table_basse_malle', 'Malle de voyage', (.80, .42, .46), 13, 65, 'voyageur', 'peu commun', ('falaises', 'mediterranee', 'delta'), 'cuir', ['cuir', 'vert', 'bleu', 'toile', 'rouge'], surface=True, verbe=('Ouvrir la malle', 'Fermer la malle'))
def _(p, o):
    w, d, h = .78, .42, .27; e = .012
    for k in (-1, 1): p.boite((e, d, h), (k * (w / 2 - e / 2), 0, h / 2), 'cuir', .002); p.boite((w - .02, e, h), (0, k * (d / 2 - e / 2), h / 2), 'cuir', .002)
    p.boite((w - .02, d - .02, .012), (0, 0, .012), 'toile', 0); c = o.contenu('linge'); [c.boite((w - .085, d - .085, .06), (0, 0, .047 + .055 * i), ('maille', 'laine')[i], .025) for i in range(2)]
    q = o.mobile('couvercle', (0, -d / 2, h), 'X', 100); q.boite((w, d, .125), (0, 0, h + .064), 'cuir', .012); q.boite((w - .04, d - .04, .004), (0, 0, h + .001), 'fleuri', 0)
    def tour(P, z0, z1, hh):
        for x in (-.23, .23):
            for k in (-1, 1): P.boite((.045, .010, hh), (x, k * (d / 2 + .004), (z0 + z1) / 2), 'bois_clair', .003, 1, 2); P.vis([(x, k * (d / 2 + .010), z) for z in (z0 + .03, z1 - .03)], 'laiton', .005)
        for sx in (-1, 1):
            for sy in (-1, 1): P.boite((.055, .055, .05), (sx * (w / 2 - .022), sy * (d / 2 - .022), z0 + .024 if P is p else z1 - .024), 'laiton', .009); P.boite((.030, .030, hh), (sx * (w / 2 - .011), sy * (d / 2 - .011), (z0 + z1) / 2), 'noyer', .006, 1, 2)
    tour(p, 0, h, h - .01); tour(q, h + .002, h + .125, .115)
    for x in (-.23, .23): q.boite((.045, d + .015, .010), (x, 0, h + .130), 'bois_clair', .003, 1, 1)
    for x in (-.30, 0, .30): p.boite((.05, .008, .035), (x, d / 2 + .003, h - .03), 'laiton', .003); q.boite((.035, .013, .045), (x, d / 2 + .0055, h + .006), 'laiton', .003); q.cyl(.008, .012, (x, d / 2 + .014, h - .006), 'laiton', 10, 'Y')
    for k in (-1, 1): p.lisse([(k * (w / 2 + .002), -.06, .17), (k * (w / 2 + .016), -.05, .165), (k * (w / 2 + .018), 0, .150), (k * (w / 2 + .016), .05, .165), (k * (w / 2 + .002), .06, .17)], .009, 'cuir', 8, 4)
    for x, z, r, a in ((-.10, .15, 'pastille', 8), (.11, .12, 'photo_2', -11), (.10, .22, 'boite_3', 5)):
        with p.en(T(x, d / 2 + .0012, z), R('Y', a)): p.image(.09, .09 if r != 'boite_3' else .05, (0, 0, 0), r)


@fiche('fauteuil', 'Fauteuil à accoudoirs de bois', (.66, .80, .74), 14, 85, 'années 60', 'peu commun', ('bocage', 'falaises', 'foret'), 'laine', TISSUS, seat=True)
def _(p, o):
    for k in (-1, 1):
        x = k * .295; b = .021
        p.lisse([(x, .27, .02), (x, .262, .25), (x, .25, .53)], [.011, .012, .014, .015, .016, .017, .017, .016, .016, .015, .015], 'noyer', 10, 5); p.lisse([(x, -.30, .02), (x, -.25, .25), (x, -.235, .52)], [.011, .012, .014, .015, .016, .017, .017, .016, .016, .015, .015], 'noyer', 10, 5)
        P = courbe([(x, .33, .535), (x, .25, .548), (x, .05, .553), (x, -.16, .536), (x, -.30, .520)], 5); p.nappe(lambda u, v: Vector(P[min(20, round(v * 20))]) + Vector(((.034 * (1 - .35 * v)) * cos(2 * pi * u), 0, .013 * sin(2 * pi * u))), 12, 20, 'noyer'); p.boule(.034, (x, .33, .535), 'noyer', 14, 8, (1, .35, .38)); p.boule(.022, (x, -.30, .520), 'noyer', 12, 8, (1, .3, .6))
        p.lisse([(x, .262, .30), (x, -.255, .24)], .012, 'noyer', 10, 1)
    for y, z in ((.262, .30), (-.255, .24)): p.lisse([(-.295, y, z), (.295, y, z)], .012, 'noyer', 10, 1)
    with p.en(T(0, .03, .355), R('X', 6)): p.coussin((.54, .56, .13), (0, 0, 0), 'laine', .05, .025, (8, 8), 'laine', .3)
    with p.en(T(0, -.262, .60), R('X', 102)):
        p.coussin((.54, .50, .12), (0, 0, -.02), 'laine', .05, .025, (8, 8), 'laine', .3); [p.boule(.012, (x, y, -.086), 'laine', 12, 8, (1, 1, 1.35)) for x in (-.13, .13) for y in (-.07, .09)]
        for i in range(5): p.lisse([(-.20 + .10 * i, -.25, .050), (-.20 + .10 * i, .24, .050)], .008, 'noyer', 8, 1)
        for k in (-1, 1): p.lisse([(k * .270, -.26, .050), (k * .270, 0, .052), (k * .270, .245, .050)], .0125, 'noyer', 12, 4)
        p.boite((.575, .050, .026), (0, .245, .050), 'noyer', .009, 3); p.boite((.55, .026, .020), (0, -.245, .050), 'noyer', .006, 2)


@fiche('tabouret', 'Tabouret trois pieds', (.34, .45, .34), 3, 18, 'campagne', 'commun', ('bocage', 'montagne', 'plaine'), 'vieux_bois', ['vieux_bois', 'bois_clair', 'noyer', 'vert', 'rouge'], seat=True, surface=True)
def _(p, o):
    p.tour([(0, .415), (.13, .415), (.150, .422), (.155, .435), (.150, .446), (.125, .450), (.06, .445), (0, .443)], 'vieux_bois', 40)
    for i in range(3):
        a = pi / 2 + 2 * pi * i / 3; f = lambda r, z: (r * cos(a), r * sin(a), z); p.tube([f(.085, .42), f(.10, .36), f(.122, .20), f(.142, .05), f(.148, 0)], [.014, .017, .019, .015, .012], 'vieux_bois', 14)
        b = a + 2 * pi / 3; z = .17 + .03 * i; p.tube([(.125 * cos(a), .125 * sin(a), z), (.125 * cos(b), .125 * sin(b), z)], .0085, 'vieux_bois', 10)


@fiche('pouf', 'Pouf marocain', (.52, .32, .52), 4, 30, 'voyageur', 'peu commun', ('mediterranee', 'dunes', 'steppe'), 'cuir', ['cuir', 'skai', 'velours', 'ras', 'fleuri'], seat=True, surface=True)
def _(p, o):
    n = 12
    def f(u, v):
        a = 2 * pi * u; k = abs(sin(a * n / 2)) ** .5; t = pi * v; r = .26 * max(0, sin(t)) ** .55 * (.955 + .045 * k); return (r * cos(a), r * sin(a), .16 - .16 * (abs(cos(t)) ** .75) * (1 if cos(t) > 0 else -1))
    p.nappe(f, 72, 20, 'cuir')
    for i in range(n): a = 2 * pi * i / n; p.tube([(Vector(f(i / n, v)) + Vector((cos(a), sin(a), 0)) * .0015) for v in (.06 + .88 * j / 16 for j in range(17))], .0022, 'creme', 4)
    p.tour([(0, .318), (.05, .318), (.052, .322), (.045, .325), (0, .324)], 'cuir', 24)
    for r in (.10, .14): p.tube([(r * cos(a) * (1 + .06 * sin(12 * a)), r * sin(a) * (1 + .06 * sin(12 * a)), Vector(f(a / 2 / pi, 1 - math.asin((r / .26) ** (1 / .55)) / pi)).z + .001) for a in (2 * pi * i / 60 for i in range(60))], .0022, 'ocre', 4, ferme=True)


@fiche('bureau', 'Bureau à gradin', (.90, .92, .50), 24, 95, 'années 60', 'peu commun', ('foret', 'falaises', 'toundra'), 'noyer', ['noyer', 'bois_clair', 'vieux_bois', 'vert', 'creme'], surface=True, plan=.74)
def _(p, o):
    p.dalle(.90, .50, .024, (0, 0, .716), 'noyer', .025, .004)
    for sx in (-1, 1):
        for sy in (-1, 1): p.tube([(sx * .39, sy * .19, .60), (sx * .42, sy * .215, .02), (sx * .421, sy * .216, 0)], [.021, .011, .011], 'noyer', 14); p.tube([(sx * .4185, sy * .2137, .05), (sx * .421, sy * .216, 0)], .0135, 'laiton', 14)
    p.boite((.80, .42, .012), (0, 0, .596), 'noyer', .002)
    for x in (-.40, -.135, .135, .40): p.boite((.016, .42, .119), (x, 0, .6595), 'noyer', .001)
    p.boite((.80, .012, .119), (0, -.205, .6595), 'noyer', .001)
    for i, (x, l) in enumerate(((-.2675, .249), (0, .254), (.2675, .249))): tiroir(o, f'tiroir_{i + 1}', l, .113, .36, (x, .659), .205, 'bois_clair', 'laiton', 'bouton', .26)
    # gradin
    for x in (-.40, -.13, .13, .40): p.boite((.014, .20, .165), (x, -.14, .822), 'noyer', .001)
    p.dalle(.83, .215, .015, (0, -.14, .905), 'noyer', .01, .002); p.boite((.80, .008, .165), (0, -.236, .822), 'noyer', 0); p.boite((.25, .19, .010), (0, -.14, .82), 'noyer', .001)
    c = o.contenu('papeterie'); rang_livres(c, .145, .385, -.06, .740, .155, .13, 3); [c.boite((.19, .13, .006), (-.265, -.13, .746 + .0065 * i), ('papier', 'carton', 'creme', 'papier')[i % 4], 0) for i in range(9)]
    c.tourne((-.04, -.10, .826), .026, [(0, 0), (1, 0), (1, .06), (.9, .06), (.88, .01), (0, .01)], 'ceramique', 20); [c.lisse([(-.04 + .008 * cos(a), -.10 + .008 * sin(a), .834), (-.04 + .02 * cos(a), -.10 + .02 * sin(a), .898)], .0032, m, 6, 1) for a, m in ((.4, 'rouge'), (2, 'bois_clair'), (3.8, 'vert'))]
    p.nappe(lambda u, v: (-.16 + .30 * u, .02 + .20 * v, .7408), 1, 1, 'cuir')


@fiche('chaise_bistrot', 'Chaise bistrot en bois courbé', (.42, .88, .50), 4.5, 42, 'années 60', 'commun', ('mediterranee', 'bocage', 'delta'), 'noyer', ['noyer', 'bois_clair', 'noir', 'rouge', 'vert'], seat=True)
def _(p, o):
    p.lisse([(-.172, -.235, 0), (-.169, -.190, .25), (-.165, -.150, .445), (-.176, -.195, .66), (-.13, -.238, .83), (0, -.252, .875), (.13, -.238, .83), (.176, -.195, .66), (.165, -.150, .445), (.169, -.190, .25), (.172, -.235, 0)], .0125, 'noyer', 12, 6)
    # l'arceau intérieur est chevillé dans le cadre de l'assise
    p.lisse([(-.110, -.162, .440), (-.114, -.182, .52), (-.115, -.215, .67), (-.07, -.236, .775), (0, -.243, .80), (.07, -.236, .775), (.115, -.215, .67), (.114, -.182, .52), (.110, -.162, .440)], .0095, 'noyer', 10, 6)
    p.vis([(k * .168, -.163, .445) for k in (-1, 1)], 'laiton', .005, 'Y')
    p.tube([(x, y, .445) for x, y in ((.20 * abs(cos(a)) ** .9 * (1 if cos(a) > 0 else -1), .01 + .205 * sin(a)) for a in (2 * pi * i / 44 for i in range(44)))], .0165, 'noyer', 10, ferme=True)
    p.nappe(lambda u, v: (.193 * (2 * u - 1) * math.sqrt(1 - (2 * v - 1) ** 2 * .97), .01 + .195 * (2 * v - 1), .452 - .010 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)), 12, 12, 'rotin', None, .004)
    for k in (-1, 1): p.tube([(k * .15, .165, .44), (k * .165, .20, .22), (k * .175, .225, 0)], [.015, .0135, .0105], 'noyer', 12)
    p.tube([(x, y, .215) for x, y in ((.172 * abs(cos(a)) ** .32 * (1 if cos(a) > 0 else -1), .005 + .205 * abs(sin(a)) ** .32 * (1 if sin(a) > 0 else -1)) for a in (2 * pi * (i + .5) / 64 for i in range(64)))], .008, 'noyer', 8, ferme=True)


@fiche('bibliotheque', 'Bibliothèque à tasseaux', (.60, 1.20, .24), 15, 60, 'caravane', 'commun', ('foret', 'falaises', 'toundra', 'bocage'), 'bois_clair', BOISERIES, surface=True)
def _(p, o):
    caisson(p, .60, 1.20, .235, plinthe=.05, etageres=(.36, .64, .92))
    for z in (.36, .64, .92): p.lisse([(-.282, .105, z + .055), (.282, .105, z + .055)], .004, 'laiton', 8, 1)
    c = o.contenu('livres'); rang_livres(c, -.275, .10, .050, .069, .25, .15, 11); rang_livres(c, -.275, .27, .050, .369, .23, .15, 5); rang_livres(c, -.10, .27, .050, .649, .23, .14, 8); rang_livres(c, -.275, .02, .050, .929, .22, .14, 2)
    c = o.contenu('bibelots'); pot(c, (-.19, .0, .649), .045, .075, 'ceramique'); r = p.rnd
    for i in range(16): a = r.random() * 6.28; c.feuille((-.19, 0, .712), (cos(a), sin(a), 1.3 + r.random()), .06 + .03 * r.random(), .012, 'feuille', 'lance', .7, nu=2, nv=5)
    c.boite((.13, .15, .11), (.19, 0, .124), 'rotin', .012); c.boite((.10, .10, .09), (.16, 0, .973), 'laiton', .012); c.disque(.038, (.16, .0512, .975), 'horloge')


@fiche('commode', 'Commode scandinave', (.80, .78, .42), 26, 90, 'années 60', 'peu commun', ('toundra', 'falaises', 'foret'), 'noyer', ['noyer', 'bois_clair', 'creme', 'ocre', 'bleu'], surface=True)
def _(p, o):
    with p.en(T(0, 0, .17)): caisson(p, .80, .61, .40, plinthe=0, m='noyer', fond='noyer')
    p.boite((.764, .37, .016), (0, -.006, .475), 'noyer', .001)
    for i in range(4): tiroir(o, f'tiroir_{i + 1}', .764, .1425, .33, (0, .6905 - .143 * i), .185, 'bois_clair', 'laiton', 'coquille', .28, r=.004)
    for sx in (-1, 1):
        for sy in (-1, 1): p.tube([(sx * .32, sy * .14, .175), (sx * .355, sy * .165, .02), (sx * .358, sy * .167, 0)], [.021, .012, .012], 'noyer', 14)


@fiche('coffre_banc', 'Banc coffre', (.90, .46, .40), 18, 55, 'campagne', 'commun', ('montagne', 'bocage', 'foret'), 'vieux_bois', ['vieux_bois', 'bois_clair', 'vert', 'creme', 'bleu'], seat=True, surface=True, verbe=('Lever l’assise', 'Fermer le coffre'))
def _(p, o):
    for i in range(3):
        z = .055 + .135 * i + .06
        for k in (-1, 1): p.boite((.86, .018, .130), (0, k * .178, z), 'vieux_bois', .003, 1, 0); p.boite((.018, .34, .130), (k * .43, 0, z), 'vieux_bois', .003, 1, 1)
    for sx in (-1, 1):
        for sy in (-1, 1): p.boite((.05, .05, .42), (sx * .415, sy * .165, .21), 'vieux_bois', .005, 1, 2)
    p.boite((.84, .34, .014), (0, 0, .06), 'vieux_bois', 0); c = o.contenu('couvertures'); [c.oreiller(.36, .28, .14, (-.2 + .4 * i, 0, .137), ('laine', 'maille')[i], 14, plis=1.5) for i in range(2)]
    q = o.mobile('assise', (0, -.19, .425), 'X', 88); [q.boite((.90, .128, .024), (0, -.133 + .1325 * i, .435), 'vieux_bois', .005, 1, 0) for i in range(3)]; [q.boite((.05, .34, .018), (x, 0, .414), 'vieux_bois', .002, 1, 1) for x in (-.33, .33)]
    q.coussin((.86, .37, .035), (0, 0, .4645), 'tissu', .015, .004, (10, 6), 'orange_tissu'); [p.boite((.04, .006, .06), (x, -.190, .39), 'fonte', .001) for x in (-.3, .3)]


@fiche('portemanteau', 'Patère à cinq crochets', (.60, .16, .09), 1.4, 16, 'campagne', 'commun', (), 'vieux_bois', ['vieux_bois', 'bois_clair', 'noyer', 'vert'], wall=True)
def _(p, o):
    p.facade(.60, .11, .02, (0, -.034, .10), 'vieux_bois', .02, .004)
    for i in range(5):
        x = -.23 + .115 * i; p.boite((.022, .004, .06), (x, -.022, .10), 'fonte', .0015); p.vis([(x, -.0195, .12), (x, -.0195, .08)], 'laiton', .0035)
        p.lisse([(x, -.021, .098), (x, .012, .100), (x, .040, .118), (x, .044, .142)], .0045, 'fonte', 8, 4); p.boule(.008, (x, .044, .146), 'fonte', 10, 8); p.lisse([(x, -.021, .085), (x, -.004, .045), (x, .012, .040), (x, .020, .055)], .004, 'fonte', 8, 4); p.boule(.0065, (x, .020, .058), 'fonte', 10, 8)


@fiche('table_pliante_bois', 'Guéridon à plateau rond', (.60, .72, .60), 8, 38, 'campagne', 'commun', ('mediterranee', 'bocage'), 'ocre', ['ocre', 'vert', 'bleu', 'rouge', 'creme', 'bois_clair'], surface=True)
def _(p, o):
    p.tour([(0, .700), (.28, .700), (.297, .704), (.30, .710), (.297, .717), (.28, .720), (0, .720)], 'ocre', 56); p.tour([(0, .04), (.03, .04), (.034, .06), (.022, .09), (.018, .30), (.024, .33), (.024, .36), (.018, .39), (.018, .62), (.03, .67), (.06, .70)], 'fonte', 20)
    for i in range(3):
        with p.en(R('Z', 90 + 120 * i)): p.lisse([(.01, 0, .10), (.08, 0, .13), (.17, 0, .07), (.235, 0, .012), (.265, 0, .020)], [.020, .019, .018, .017, .016, .015, .014, .013, .012, .012, .012, .012, .012, .012, .013, .014, .015], 'fonte', 10, 4)


construit('salon', 'Salon et rangements')
