"""Famille décoration : textiles, lumières, murs habillés et petits objets de bord."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

TISSUS = ['rideau', 'tissu', 'velours', 'ras', 'fleuri', 'carreaux', 'jute', 'laine']
CADRES = ['bois_clair', 'noyer', 'laiton', 'noir', 'creme']


def cadre(p, w, h, rect, m='bois_clair', b=.018):
    for k in (-1, 1): p.boite((b, .018, h), (k * (w / 2 - b / 2), 0, h / 2), m, .003, 2, 2); p.boite((w - 2 * b + .002, .017, b), (0, 0, h / 2 + k * (h / 2 - b / 2)), m, .003, 2, 0)
    p.boite((w - b, .004, h - b), (0, -.006, h / 2), 'carton', 0); p.image(w - 2 * b, h - 2 * b, (0, -.002, h / 2), rect); p.image(w - 2 * b, h - 2 * b, (0, .004, h / 2), (0, 0, .001, .001), 'verre')


def pan(p, x0, x1, h, z1, serre, m, sens=1, n=9, ouvert=False):
    """Un pan de rideau à fronces ; `serre` : hauteur de l'embrasse, ou None."""
    def f(u, v):
        z = z1 - h * v; k = 1
        if serre is not None: t = (z - serre) / (h * .5); k = .40 + .60 * min(1, abs(t)) ** 1.1 if t > 0 else .40 + .34 * min(1, abs(t) * 1.6) ** .8
        w = (x1 - x0) * k; bord = x0 if sens > 0 else x1; x = bord + sens * w * (u if sens > 0 else 1 - u); fr = .5 + .5 * k; am = (.013 + .010 * v) * (.6 + .6 * (1 - k))
        return (x + .004 * sin(u * 31 + v * 4), .026 + am * sin(2 * pi * n * u + .5 * sin(v * 3)) + .006 * sin(u * 7 + v * 5) * v, z + .004 * sin(u * 12) * v)
    p.nappe(lambda u, v: f(1 - u, 1 - v), n * 8, 22, m, None, .0025)


@fiche('rideaux', 'Paire de rideaux à embrasses', (1.20, .80, .08), 1.6, 28, 'caravane', 'commun', ('bocage', 'mediterranee', 'plaine'), 'rideau', TISSUS, wall=True, verbe=('Ouvrir les rideaux', 'Tirer les rideaux'), inverse=True)
def _(p, o):
    def tringle(q):
        q.lisse([(-.585, .026, .775), (.585, .026, .775)], .0065, 'laiton', 10, 1); [q.boule(.0125, (k * .588, .026, .775), 'laiton', 14, 10) for k in (-1, 1)]
        for k in (-1, 1): q.lisse([(k * .53, -.038, .765), (k * .53, .0, .765), (k * .53, .026, .770)], .0045, 'laiton', 8, 3); q.cyl(.013, .005, (k * .53, -.0375, .765), 'laiton', 14, 'Y', b=.001)
    tringle(p)
    for s in (1, -1):
        x0, x1 = (-.575, -.20) if s > 0 else (.20, .575); pan(p, x0, x1, .765, .782, .30, 'rideau', s)
        for i in range(9): p.tube(cercle(.0105, (x0 + .02 + .042 * i, .026, .775), 14, 'yz'), .0016, 'laiton', 5, ferme=True)
        c = x0 + .075 if s > 0 else x1 - .075; p.nappe(lambda u, v: (c - .083 * cos(2 * pi * u), .026 + .034 * sin(2 * pi * u), .285 + .036 * v - .012 * cos(2 * pi * u) * s), 28, 2, 'rideau', None, -.002); p.bouton((c - s * .078, .012, .30), .008, 'laiton', 'Y', .012)
    q = o.ouvert((1.20, .80, .08)); tringle(q); pan(q, -.575, .003, .765, .782, None, 'rideau', 1, 12); pan(q, -.003, .575, .765, .782, None, 'rideau', -1, 12)
    for i in range(24): q.tube(cercle(.0105, (-.56 + .0487 * i, .026, .775), 12, 'yz'), .0016, 'laiton', 5, ferme=True)


@fiche('plaid_jete', 'Plaid en grosse maille, jeté', (.62, .47, .60), 1.3, 26, 'caravane', 'peu commun', ('toundra', 'haute', 'montagne'), 'maille', ['maille', 'laine', 'velours', 'ras'])
def _(p, o):
    """À poser au bord d'une assise de 44 cm : il couvre l'assise puis retombe devant, franges comprises."""
    def f(u, v):
        x = (u - .5) * .56; s = v * .86; r = .045
        if s < .34: y, z = -.29 + s, .452
        elif s < .34 + r * pi / 2: a = (s - .34) / r; y, z = .05 + r * sin(a), .452 - r + r * cos(a)
        else: y, z = .05 + r, .452 - r - (s - .34 - r * pi / 2)
        bas = max(0, (.42 - z) / .4); return (x * (1 - .10 * bas) + .02 * sin(v * 5) + .10 * (v - .5) * .4, y + bas * (.030 + .028 * sin(x * 26 + 1) + .012 * sin(x * 51)), z + .010 * sin(x * 16 + 1) * sin(v * 9 + 1) * (1 - bas) + .006)
    p.nappe(f, 40, 52, 'maille', None, .013)
    for i in range(27):
        u = (i + .5) / 27; a = Vector(f(u, 1)) + Vector((0, -.006, 0)); r = p.rnd
        for k in range(2): e = (r.random() - .5) * .014; p.lisse([a, a + Vector((e * .5, .004 * k, -.030)), a + Vector((e + .004 * k, .007 * k, -.068 - r.random() * .012))], [.0050, .0052, .0045, .0050, .0046, .0036, .0026], 'maille', 5, 3)


def coussin(p, w, d, h, m, rect=None, pp=None, dos=None, n=18): p.oreiller(w, d, h, (0, 0, h / 2), m, n, rect, dos, pp)


@fiche('coussin_sommets', 'Coussin sérigraphié', (.44, .16, .44), .6, 16, 'caravane', 'peu commun', ('montagne', 'haute'), 'tissu', ['tissu', 'jute', 'laine'])
def _(p, o): coussin(p, .44, .44, .155, 'imprime_tissu', ret('coussin'), 'tissu', 'tissu', 22)


@fiche('coussin_uni', 'Coussin de velours', (.38, .15, .38), .5, 10, 'caravane', 'commun', (), 'ras', TISSUS)
def _(p, o): coussin(p, .38, .38, .145, 'ras', None, 'ras')


@fiche('traversin', 'Traversin rayé', (.62, .17, .17), .8, 12, 'campagne', 'commun', (), 'tissu', ['tissu', 'carreaux', 'velours', 'fleuri'])
def _(p, o):
    def f(u, v):
        x = v * 2 - 1; r = .080 * (1 - max(0, (abs(x) - .86) / .14) ** 2.6 * .80) * (1 + .018 * sin(9 * x + 4 * pi * u) + .03 * sin(24 * pi * u) * max(0, (abs(x) - .78) / .22)); a = 2 * pi * u; return (x * .305, r * cos(a), .083 + max(-.080, r * sin(a)))
    p.nappe(lambda u, v: f(1 - u, v), 36, 40, lambda u, v: 'orange_tissu' if .16 < v < .19 or .81 < v < .84 else 'velours_vert' if .21 < v < .27 or .73 < v < .79 else 'tissu')
    for k in (-1, 1): p.bouton((k * .300, 0, .083), .017, 'velours_vert', 'X', .010 * k)


@fiche('tapis_kilim', 'Tapis kilim', (.90, .012, 1.40), 4, 55, 'voyageur', 'épique', ('steppe', 'mediterranee', 'dunes', 'canyon'), None, None)
def _(p, o):
    f = lambda u, v: ((u - .5) * .895, (v - .5) * 1.32, .0065 + .0030 * sin(u * 9 + v * 5) * sin(v * 13) * (abs(v - .5) > .3)); p.nappe(f, 14, 20, 'imprime_tissu', 'kilim', .005, 'jute')
    for i in range(56):
        x = -.44 + .016 * i
        for s in (-1, 1): e = (p.rnd.random() - .5) * .010; p.lisse([(x, s * .658, .006), (x + e, s * .682, .004), (x + 1.6 * e, s * .699, .002)], [.0022, .0026, .0020], 'tissu', 4, 1)


@fiche('tapis_rond', 'Tapis tressé rond', (1.0, .014, 1.0), 2.6, 24, 'campagne', 'commun', ('plages', 'delta', 'bocage'), 'jute', ['jute', 'laine', 'tissu', 'maille'])
def _(p, o):
    for i in range(18): r = .026 + .0272 * i; p.tube([(r * cos(a), r * sin(a), .007 + .0008 * sin(a * 40 + i)) for a in (2 * pi * k / (14 + 3 * i) for k in range(14 + 3 * i))], .0138, 'jute' if i not in (12, 13, 15) else ('velours_vert' if i != 15 else 'orange_tissu'), 6, ferme=True)
    p.v = [Vector((v.x, v.y, .007 + (v.z - .007) * .5)) for v in p.v]; p.cyl(.015, .012, (0, 0, .007), 'jute', 12)


@fiche('guirlande', 'Guirlande de petites ampoules', (2.0, .26, .05), .5, 18, 'route', 'commun', (), 'noir', ['noir', 'corde', 'creme'], wall=True, light=dict(color='#ffbe6e', power=.7))
def _(p, o):
    P = []
    for s in range(4): P += [(-1 + .5 * s + .5 * t / 8, 0, .245 - .125 * 4 * (t / 8) * (1 - t / 8)) for t in range(8)]
    P.append((1, 0, .245)); p.tube(P, .0024, 'noir', 6); p.tube([(x, .0035 * cos(i * 1.3), z + .0035 * sin(i * 1.3)) for i, (x, y, z) in enumerate(P)], .0016, 'noir', 4)
    for i in range(16):
        x, y, z = Vector(P[i * 2]).lerp(Vector(P[i * 2 + 1]), .5)
        with p.en(T(x, .002, z - .002), R('X', 6 - 12 * (i % 2)), R('Y', (i * 37 % 13) - 6)): p.tour([(0, -.0195), (.0066, -.019), (.0070, 0), (.0050, .003), (0, .004)], 'noir', 12); p.tour([(0, -.054), (.0055, -.053), (.0125, -.045), (.0142, -.037), (.0110, -.027), (.0066, -.019)], 'lampe', 14)
    for s in range(5): p.lisse([(-1 + .5 * s, -.018, .252), (-1 + .5 * s, .004, .252), (-1 + .5 * s, .008, .242), (-1 + .5 * s, .0, .238)], .0022, 'laiton', 6, 3); p.cyl(.006, .003, (-1 + .5 * s, -.018, .252), 'laiton', 10, 'Y')
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    q.tube([(-1 + .25 * i, 0, .245 if i % 2 == 0 else .120) for i in range(9)], .006, 'noir', 3)
    for i in range(16): x, y, z = Vector(P[i * 2]).lerp(Vector(P[i * 2 + 1]), .5); q.brut([(x - .018, .002, z - .036), (x + .018, .002, z - .036), (x, -.016, z - .036), (x, .020, z - .036), (x, .002, z - .010), (x, .002, z - .064)], [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]], 'lampe')


@fiche('lampe_chevet', 'Lampe à abat-jour', (.24, .38, .24), 1.4, 26, 'années 60', 'commun', ('bocage', 'falaises'), 'tissu', ['tissu', 'ocre', 'fleuri', 'jute', 'orange_tissu'], light=dict(color='#ffc588', power=.9))
def _(p, o):
    p.tour([(0, 0), (.060, 0), (.064, .004), (.062, .010), (.040, .018), (.036, .024), (.056, .050), (.062, .080), (.052, .112), (.028, .138), (.018, .152), (.016, .166), (0, .166)], 'ceramique', 36); p.tour([(0, .164), (.013, .165), (.013, .19), (.017, .192), (.017, .215), (0, .215)], 'laiton', 16); p.boule(.024, (0, 0, .240), 'lampe', 16, 12, (1, 1, 1.2))
    p.nappe(lambda u, v: ((.118 - .048 * v) * cos(2 * pi * u), (.118 - .048 * v) * sin(2 * pi * u), .185 + .19 * v), 32, 2, 'tissu', None, .0016)
    for r, z in ((.1185, .186), (.0705, .3745)): p.tube(cercle(r, (0, 0, z), 40), .0026, 'laiton', 6, ferme=True)
    for k in range(3): a = 2 * pi * k / 3; p.tube([(0, 0, .30), (.075 * cos(a), .075 * sin(a), .345)], .0014, 'laiton', 5)
    p.cyl(.004, .09, (0, 0, .26), 'laiton', 8); p.lisse([(0, -.055, .012), (0, -.09, .004), (-.03, -.112, .003)], .0025, 'noir', 6, 5)
    l = o.allume(); l.nappe(lambda u, v: ((.1189 - .0466 * v) * cos(2 * pi * u), (.1189 - .0466 * v) * sin(2 * pi * u), .1880 + .1845 * v), 32, 2, 'abat_jour')  # la toile éclairée par transparence


@fiche('applique', 'Applique orientable', (.13, .24, .27), .9, 24, 'atelier', 'commun', ('plaine', 'volcan'), 'vert', ['vert', 'creme', 'ocre', 'rouge', 'laiton', 'noir'], wall=True, light=dict(color='#ffcf94', power=.8))
def _(p, o):
    p.cyl(.036, .014, (0, -.128, .06), 'laiton', 24, 'Y', b=.003); p.lisse([(0, -.125, .06), (0, -.07, .06), (0, -.03, .10), (0, -.01, .17), (0, .02, .205)], .0058, 'laiton', 10, 6); p.boule(.012, (0, .02, .205), 'laiton', 14, 10)
    with p.en(T(0, .03, .20), R('X', 38)): p.tour([(.063, -.115), (.0645, -.113), (.060, -.085), (.042, -.045), (.022, -.022), (.018, .008), (.012, .016), (0, .018)], 'vert', 32); p.tour([(.0635, -.114), (.058, -.085), (.040, -.047), (.018, -.028), (0, -.028)][::-1], 'creme', 32); p.boule(.024, (0, 0, -.070), 'lampe', 16, 12)


@fiche('bougies', 'Trio de bougies sur soucoupe', (.20, .15, .20), .8, 9, 'campagne', 'commun', (), 'cire', ['cire', 'ocre', 'rouge', 'vert'], light=dict(color='#ff9d4a', power=.35))
def _(p, o):
    p.tour([(0, .003), (.06, .003), (.062, 0), (.068, .002), (.095, .012), (.100, .016), (.097, .018), (.066, .008), (0, .007)], 'ceramique', 40); l = o.allume(); r = p.rnd
    for x, y, R_, h in ((-.032, .02, .028, .115), (.038, .026, .024, .082), (.008, -.040, .030, .055)):
        p.nappe(lambda u, v: (x + R_ * (1 - .03 * (v > .97)) * cos(2 * pi * u), y + R_ * (1 - .03 * (v > .97)) * sin(2 * pi * u), .007 + (h + .005 * sin(2 * pi * u + x * 90) + .002 * sin(6 * pi * u)) * v), 26, 6, 'cire'); p.nappe(lambda u, v: (x + R_ * .97 * v * cos(2 * pi * u), y + R_ * .97 * v * sin(2 * pi * u), .007 + h - .008 * (1 - v * v) + (.005 * sin(2 * pi * u + x * 90)) * v), 26, 4, 'cire')
        for _ in range(4): a = r.random() * 6.28; b = r.uniform(.3, .8) * h; q = Vector((cos(a), sin(a), 0)); p.lisse([Vector((x, y, .007 + h)) + q * R_, Vector((x, y, .007 + h - b * .6)) + q * (R_ + .0008), Vector((x, y, .007 + h - b)) + q * (R_ + .0012)], [.0026] * 6 + [.0040], 'cire', 6, 3)
        p.lisse([(x, y, h), (x + .001, y, .007 + h + .006), (x + .003, y, .007 + h + .011)], .0011, 'noir', 5, 2); flamme(l, (x + .002, y, .007 + h + .006), .0065, .030)


@fiche('livres', 'Rangée de livres de voyage', (.32, .24, .16), 4, 18, 'caravane', 'commun', ('bocage', 'falaises', 'foret', 'delta'), None, None)
def _(p, o):
    rang_livres(p, -.16, .10, .08, 0, .235, .15, 21, False)
    with p.en(T(.128, .0, .0), R('Y', -14)): livre(p, 7, .026, .205, .145, T(0, .075, .004))
    p.boite((.10, .11, .004), (.105, 0, .002), 'laiton', .001)


@fiche('carnet_route', 'Carnet de route ouvert', (.30, .035, .21), .5, 8, 'voyageur', 'commun', (), 'cuir', ['cuir', 'vert', 'bleu', 'rouge'])
def _(p, o):
    p.nappe(lambda u, v: ((u - .5) * .30, (v - .5) * .21, .004 + .003 * math.exp(-((u - .5) * 18) ** 2)), 20, 1, 'cuir', None, .003)
    for s in (-1, 1):
        def f(u, v, e=0): x = u; return (s * (.004 + x * .139), (v - .5) * .20, .006 + .020 * (1 - x) ** .35 * (1 - math.exp(-x * 14)) + .006 + e)
        g = (lambda u, v: f(u, v)) if s > 0 else (lambda u, v: f(1 - u, v)); p.nappe(g, 14, 1, 'papier'); p.nappe((lambda u, v: Vector(f(.12 + .76 * u, .18 + .64 * v, .0006)) if s > 0 else Vector(f(.88 - .76 * u, .1 + .8 * v, .0006))), 8, 1, 'imprime', ret('photo_4') if s > 0 else ret('gazette'))
        for k in range(5): p.tube([(s * .143, -.10 + .20 * t, .008 + .0009 * k) for t in (0, 1)], .0006, 'papier', 4)
        p.nappe(lambda u, v: (s * (.143), (u - .5) * .20 * -s, .005 + .007 * v), 1, 1, 'papier'); [p.nappe(lambda u, v: (lambda q: (q[0], sy * .10, .005 + (q[2] - .005) * v))(f(u if s * sy < 0 else 1 - u, .5)), 14, 1, 'papier') for sy in (-1, 1)]
    p.lisse([(.0, .10, .010), (.004, .06, .012), (0, -.09, .012), (.006, -.125, .004), (.012, -.145, .002)], .0014, 'rouge', 5, 4)


def punaise(p, x, y, z): p.cyl(.0052, .004, (x, y, z), 'laiton', 14, 'Y', b=.0015)


@fiche('photos', 'Trois photos punaisées', (.40, .165, .008), .05, 6, 'voyageur', 'commun', (), None, None, lot=True, wall=True)
def _(p, o):
    for i, (x, a, r) in enumerate(((.135, 5, 'photo_1'), (0, -3, 'photo_2'), (-.135, 6, 'photo_3'))):
        with p.en(T(x, -.003 + .0005 * i, .080), R('Y', a)):
            f = lambda u, v: ((.5 - u) * .118, .0008 + .0035 * (1 - v) ** 3 * (.4 + u), (v - .5) * .144); p.nappe(f, 6, 8, 'papier', None, .0006); g = lambda u, v: Vector(f(.075 + .85 * u, .235 + .70 * v)) + Vector((0, .0005, 0)); p.nappe(g, 5, 6, 'imprime_email', r); punaise(p, 0, .0028, .062)


def affiche(p, w, h, rect):
    f = lambda u, v: ((.5 - u) * w, .001 + .006 * (2 * v - 1) ** 4 * (2 * u - 1) ** 2 + .0012 * sin(v * 7 + u * 3), h * v); p.nappe(f, 12, 14, 'imprime', rect, .0006)
    [punaise(p, sx * (w / 2 - .012), .0065, z) for sx in (-1, 1) for z in (.012, h - .012)]


@fiche('affiche_bac', 'Affiche « Le bac »', (.44, .60, .012), .1, 14, 'années 60', 'commun', ('delta', 'plages'), None, None, wall=True)
def _(p, o): affiche(p, .44, .60, 'affiche_bac')


@fiche('affiche_phare', 'Affiche « Port-Levant »', (.44, .60, .012), .1, 16, 'années 60', 'peu commun', ('falaises', 'plages'), None, None, wall=True)
def _(p, o): affiche(p, .44, .60, 'affiche_phare')


@fiche('herbier', 'Gravure d’edelweiss encadrée', (.22, .28, .02), .4, 15, 'campagne', 'peu commun', ('haute', 'montagne'), 'bois_clair', CADRES, wall=True)
def _(p, o): cadre(p, .22, .28, 'herbier')




@fiche('calendrier', 'Calendrier des étapes', (.24, .35, .010), .2, 7, 'route', 'commun', (), None, None, wall=True)
def _(p, o):
    p.boite((.236, .004, .325), (0, -.003, .1625), 'papier', 0); p.image(.232, .322, (0, -.0006, .1625), 'calendrier'); p.boite((.24, .009, .016), (0, 0, .325), 'laiton', .003); p.lisse([(-.03, 0, .332), (0, 0, .349), (.03, 0, .332)], .0012, 'corde', 5, 4)


@fiche('carte_depliee', 'Carte routière et crayon rouge', (.74, .016, .52), .15, 12, 'voyageur', 'commun', (), None, None)
def _(p, o):
    def f(u, v): pu = abs(((u * 6) % 2) - 1); pv = abs(v * 2 - 1); return ((u - .5) * .735 + .006 * sin(v * 3), (v - .5) * .515, .0015 + .0075 * pu * (.5 + .5 * sin(v * 5 + 1)) * (.4 + abs(u - .5)) + .0035 * pv * u)
    p.nappe(f, 24, 8, 'imprime', ret('carte'), .0005)
    with p.en(T(.13, -.07, .0125), R('Z', 24), R('Y', 1.5)): p.tube([(-.085, 0, 0), (.058, 0, 0)], .0036, 'rouge', 6); p.tube([(.058, 0, 0), (.072, 0, 0), (.078, 0, 0)], [.0036, .0012, .0004], 'bois_clair', 8); p.tube([(-.095, 0, 0), (-.085, 0, 0)], .0037, 'laiton', 8)


@fiche('appareil_photo', 'Appareil photo argentique', (.15, .10, .11), .7, 48, 'voyageur', 'rare', ('haute', 'dunes', 'falaises', 'volcan'), 'cuir', ['cuir', 'noir', 'vert', 'skai'])
def _(p, o):
    with p.en(T(0, -.012, 0)): p.plaque(arrondi(.146, .036, .016, 6), .062, 'cuir', 0); p.plaque(arrondi(.147, .037, .0165, 6), .010, 'chrome', .002, 2)
    with p.en(T(0, -.012, .060)): p.plaque(arrondi(.147, .037, .0165, 6), .014, 'chrome', .003, 2)
    p.boite((.052, .034, .018), (0, -.012, .080), 'chrome', .004, 2); p.boite((.020, .002, .010), (.045, .0072, .068), 'verre_teinte', .001); p.boite((.012, .002, .008), (-.040, .0072, .068), 'cadran', .001); p.boite((.030, .002, .009), (0, .0055, .081), 'cadran', .001)
    with p.en(T(0, .006, .034), R('X', -90)):
        p.tour([(.030, 0), (.030, .008), (.027, .009), (.027, .014)], 'chrome', 36); [p.boite((.0024, .0024, .010), (.0278 * cos(a), .0278 * sin(a), .020), 'chrome', 0) for a in (2 * pi * i / 40 for i in range(40))]
        p.tour([(.027, .012), (.027, .028), (.024, .030), (.024, .042), (.0225, .043), (.019, .036)], ['noir', 'chrome', 'noir', 'chrome', 'noir'], 36); p.tour([(.019, .036), (.012, .040), (0, .041)], 'cadran', 28); p.tour([(.019, .0375), (.010, .0415), (0, .0425)], 'verre_teinte', 28)
    for x, r, h in ((-.055, .0095, .009), (.052, .011, .007), (.030, .0055, .008)): p.tourne((x, -.012, .074), r, [(0, 0), (1, 0), (1, h), (.9, h + .001), (0, h + .001)], 'chrome', 20)
    p.lisse([(-.074, -.012, .062), (-.092, -.02, .045), (-.090, -.05, .010), (-.045, -.062, .003), (.02, -.055, .003), (.075, -.058, .006), (.093, -.035, .030), (.074, -.012, .062)], .0032, 'cuir', 6, 6)


@fiche('horloge', 'Horloge de cuisine', (.26, .26, .05), .8, 18, 'années 60', 'commun', ('bocage', 'plaine'), 'vert', ['vert', 'rouge', 'ocre', 'creme', 'laiton', 'noyer'], wall=True)
def _(p, o):
    with p.en(T(0, -.022, .13), R('X', -90)): p.tour([(0, 0), (.118, 0), (.130, .008), (.130, .030), (.124, .040), (.117, .040), (.115, .022), (0, .022)], 'vert', 56)
    p.disque(.1152, (0, .0012, .13), 'horloge', 'imprime', 48)
    for a, l, w in ((-52, .062, .0055), (60, .092, .0038)):
        with p.en(T(0, .004, .13), R('Y', a)): p.boite((w, .0012, l), (0, 0, l * .42), 'noir', .0004)
    with p.en(T(0, .0062, .13), R('Y', 200)): p.boite((.0014, .001, .095), (0, 0, .035), 'rouge', 0)
    p.cyl(.006, .008, (0, .005, .13), 'laiton', 16, 'Y', b=.001)
    with p.en(T(0, .012, .13), R('X', -90)): p.tour([(.117, 0), (.07, .004), (0, .0055)], 'verre', 40)


@fiche('barometre', 'Baromètre de marine', (.19, .19, .06), 1.1, 38, 'marin', 'rare', ('falaises', 'plages', 'delta'), 'laiton', ['laiton', 'cuivre', 'chrome', 'noyer'], wall=True)
def _(p, o):
    with p.en(T(0, -.028, .095), R('X', -90)): p.tour([(0, 0), (.092, 0), (.095, .003), (.095, .008), (.082, .012), (.078, .016), (.078, .040), (.082, .046), (.080, .052), (.070, .052), (.067, .036), (0, .036)], 'laiton', 56)
    p.disque(.0675, (0, .0095, .095), 'barometre', 'imprime', 40); [p.vis([(.087 * cos(a), -.018, .095 + .087 * sin(a))], 'laiton', .004) for a in (.8, 2.35, 3.93, 5.5)]
    with p.en(T(0, .012, .095), R('Y', 28)): p.boite((.0028, .001, .072), (0, 0, .018), 'noir', 0)
    with p.en(T(0, .014, .095), R('Y', -30)): p.boite((.002, .001, .066), (0, 0, .016), 'laiton', 0)
    p.cyl(.006, .010, (0, .015, .095), 'laiton', 14, 'Y')
    with p.en(T(0, .020, .095), R('X', -90)): p.tour([(.070, 0), (.04, .003), (0, .004)], 'verre', 36)


@fiche('miroir_soleil', 'Miroir soleil en rotin', (.46, .46, .03), 1.2, 26, 'années 60', 'peu commun', ('mediterranee', 'plages'), 'bois_clair', ['bois_clair', 'laiton', 'noyer'], wall=True)
def _(p, o):
    p.cyl(.115, .010, (0, -.008, .23), 'bois', 40, 'Y'); p.cyl(.106, .004, (0, -.001, .23), 'miroir', 48, 'Y')
    for r, e in ((.110, .0085), (.1235, .0065)): p.tube(cercle(r, (0, 0, .23), 56, 'xz'), e, 'bois_clair', 8, ferme=True)
    for i in range(32):
        a = 2 * pi * i / 32; L = .223 if i % 2 == 0 else .185; q = lambda r, da=0: (r * cos(a + da), -.004, .23 + r * sin(a + da)); p.lisse([q(.13), q(L - .02, .035), q(L), q(L - .02, -.035), q(.13)], .0036, 'bois_clair', 6, 3)


@fiche('porte_cles', 'Crochet et porte-clés de cuir', (.07, .24, .05), .3, 9, 'route', 'commun', (), 'cuir', ['cuir', 'vert', 'rouge', 'noir'], wall=True)
def _(p, o):
    p.facade(.055, .075, .012, (0, -.018, .20), 'noyer', .008, .003); p.lisse([(0, -.012, .205), (0, .010, .200), (0, .020, .190), (0, .016, .180), (0, .008, .183)], .0038, 'laiton', 8, 4); p.vis([(-.017, -.0115, .222), (.017, -.0115, .222)], 'laiton', .004)
    p.tube(courbe([(0, .013, .186), (.012, .013, .176), (.013, .013, .142), (0, .013, .130), (-.013, .013, .142), (-.012, .013, .176)], 4, True), .0026, 'acier', 7, ferme=True); p.tube(cercle(.012, (0, .013, .120), 18, 'yz'), .0014, 'acier', 5, ferme=True)
    with p.en(T(.004, .013, .108), R('Y', 5)):
        p.nappe(lambda u, v: ((.5 - u) * .030 * (1 + .5 * sin(pi * min(1, v * 1.5))) * (1 if v < .85 else math.sqrt(max(.0, 1 - ((v - .85) / .16) ** 2))), .003, -.105 * v), 8, 14, 'cuir', None, .005); p.couture([(-.013, .0036, -.01), (-.0185, .0036, -.05), (-.017, .0036, -.085), (0, .0036, -.098), (.017, .0036, -.085), (.0185, .0036, -.05), (.013, .0036, -.01)], 'creme', .0007, .006)
    with p.en(T(-.012, .017, .108), R('Y', 14)): p.tube(cercle(.010, (0, 0, -.010), 16, 'xz'), .0026, 'laiton', 6, ferme=True); p.boite((.006, .0024, .034), (0, 0, -.036), 'laiton', .0008); p.boite((.012, .0024, .005), (-.004, 0, -.046), 'laiton', .0005); p.boite((.010, .0024, .004), (-.004, 0, -.038), 'laiton', .0005)


@fiche('carillon', 'Carillon de bois flotté', (.30, .50, .10), .5, 14, 'marin', 'peu commun', ('plages', 'falaises', 'delta'), 'vieux_bois', ['vieux_bois', 'laiton', 'cuivre'], wall=True)
def _(p, o):
    p.lisse([(-.145, 0, .400), (-.07, .008, .412), (.02, -.004, .405), (.09, .004, .414), (.145, 0, .404)], [.007, .010, .012, .013, .013, .012, .011, .012, .013, .014, .014, .013, .012, .012, .011, .010, .010, .009, .008, .007, .005], 'vieux_bois', 10, 5)
    p.lisse([(-.10, 0, .418), (0, 0, .495), (.10, 0, .418)], .0018, 'corde', 5, 1)
    for i in range(7):
        x = -.115 + .038 * i; l = .16 + .035 * ((i * 3) % 5); p.tube([(x, 0, .407), (x, 0, .345)], .0010, 'corde', 4); p.tube([(x, .002, .345), (x + .003, .002, .345 - l)], .0072, 'laiton', 12); p.boule(.007, (x, 0, .372), ('verre_teinte', 'orange', 'ceramique')[i % 3], 10, 8)


@fiche('globe', 'Globe terrestre', (.27, .36, .25), 1.6, 42, 'voyageur', 'rare', ('falaises', 'delta', 'toundra'), 'laiton', ['laiton', 'noyer', 'noir'])
def _(p, o):
    p.tour([(0, 0), (.080, 0), (.084, .005), (.080, .016), (.045, .024), (.018, .034), (.013, .055), (0, .06)], 'noyer', 36); c = (0, 0, .205); u0, v0, u1, v1 = IMP['globe']
    with p.en(T(*c), R('Y', 23)): p.nappe(lambda u, v: (.110 * cos(2 * pi * u) * cos(pi * (v - .5)), .110 * sin(2 * pi * u) * cos(pi * (v - .5)), .110 * sin(pi * (v - .5))), 44, 24, 'imprime', 'globe'); p.tube([(.1215 * cos(a), 0, .1215 * sin(a)) for a in (math.radians(-100 + 200 * i / 28) for i in range(29))], .0046, 'laiton', 8); [p.cyl(.007, .022, (0, 0, k * .118), 'laiton', 12, b=.002) for k in (-1, 1)]
    p.lisse([(0, 0, .05), (.004, 0, .070), (.022, 0, .083)], .008, 'laiton', 10, 3)


@fiche('ecusson', 'Écusson « Soleil sur sommets »', (.18, .18, .006), .05, 5, 'route', 'commun', ('montagne',), None, None, wall=True)
def _(p, o): p.cyl(.0895, .003, (0, 0, .09), 'papier', 56, 'Y'); p.disque(.0885, (0, .0019, .09), 'pastille', 'imprime_email', 56)


construit('deco', 'Décoration et lumières')
