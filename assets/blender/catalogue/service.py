"""Famille cuisine en service : ce qui chauffe, se sert et se range autour des repas."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

EMAIL = ['rouge', 'bleu', 'vert', 'ocre', 'creme', 'blanc']


def marmite(p, r, h, m, c=(0, 0, 0), e=.004, anses=True, bord='chrome'):
    """Récipient creux à deux anses."""
    with p.en(T(*c)):
        p.tour([(0, 0), (r * .92, 0), (r * .985, .006), (r, .016), (r, h - .003), (r + .003, h), (r - .002, h + .001), (r - e, h - .004), (r - e, .014), (r * .9, e), (0, e)], [m] * 4 + [bord] * 3 + ['creme'] * 3, 36)
        if anses: [p.lisse([(k * r * .985, -.036, h * .74), (k * (r + .026), -.030, h * .78), (k * (r + .031), 0, h * .79), (k * (r + .026), .030, h * .78), (k * r * .985, .036, h * .74)], .0062, m, 9, 4) for k in (-1, 1)]


def tasse_simple(p, c, m, r=.036, h=.062, dedans=None, a=0):
    with p.en(T(*c), R('Z', a)):
        p.tour([(0, 0), (r * .6, 0), (r * .66, .003), (r * .92, h * .5), (r, h), (r - .002, h + .001), (r - .0035, h - .001), (r * .84, h * .5), (r * .5, .005), (0, .005)], m, 24); p.lisse([(r * .95, 0, h * .82), (r + .018, 0, h * .84), (r + .020, 0, h * .45), (r * .84, 0, h * .32)], .0034, m, 8, 4)
        if dedans: p.tour([(0, h * .78), (r * .92, h * .78)], dedans, 22)


def soucoupe(p, c, m='ceramique', r=.046): p.tourne(c, 1, [(0, 0), (r * .5, 0), (r * .96, .006), (r, .0085), (r * .95, .009), (r * .55, .003), (0, .003)], m, 28)


@fiche('poele_oeufs', 'Poêle aux œufs', (.27, .10, .46), 1.4, 22, 'cuisine', 'commun', (), 'fonte', None)
def _(p, o):
    p.tour([(0, 0), (.105, 0), (.113, .004), (.131, .036), (.134, .038), (.131, .040), (.128, .037), (.110, .008), (0, .006)], 'fonte', 40); p.tube([(0, -.124, .030), (0, -.17, .044), (0, -.24, .058), (0, -.315, .062)], [.008, .0085, .011, .010], 'fonte', 12); p.tube(cercle(.009, (0, -.326, .062), 12, 'xy'), .0032, 'fonte', 6, ferme=True)
    for j, (x, y) in enumerate(((-.042, .022), (.040, .036), (.006, -.048))):
        g = p.rnd; ph = [g.random() * 6 for _ in range(3)]; f = lambda u, v: (lambda a: (lambda q: (x + q * cos(a), y + q * sin(a), .0065 + .0055 * (1 - v ** 3)))(v * (.044 + .006 * sin(3 * a + ph[0]) + .003 * sin(7 * a + ph[1]))))(2 * pi * u)
        p.nappe(f, 28, 5, lambda u, v: 'pain' if v > .9 and int(u * 28) % 5 < 2 else 'oeuf'); p.boule(.0165, (x + .004, y, .013), 'vinyl_ocre', 18, 10, (1, 1, .62))
    [p.boule(.0014, ((.02 + .06 * p.rnd.random()) * cos(a), (.02 + .06 * p.rnd.random()) * sin(a), .0122), 'terre', 5, 3) for a in (i * .7 for i in range(14))]


@fiche('faitout', 'Faitout à couvercle', (.34, .24, .27), 2.8, 34, 'cuisine', 'commun', (), 'rouge', EMAIL, verbe=('Ôter le couvercle', 'Remettre le couvercle'))
def _(p, o):
    marmite(p, .130, .160, 'rouge'); q = o.mobile('couvercle', (.129, 0, .162), 'Y', 74); q.tour([(0, .160), (.126, .160), (.1335, .162), (.1335, .166), (.120, .172), (.060, .186), (0, .190)], 'rouge', 40); q.tour([(0, .187), (.010, .189), (.009, .198), (.020, .206), (.020, .214), (.012, .220), (0, .221)], 'noir', 20)


@fiche('soupe_service', 'Soupe du soir', (.32, .30, .26), 3.6, 24, 'cuisine', 'commun', (), 'bleu', EMAIL)
def _(p, o):
    marmite(p, .120, .130, 'bleu'); p.nappe(lambda u, v: (.1165 * v * cos(2 * pi * u), .1165 * v * sin(2 * pi * u), .098 + .0012 * sin(9 * v + 4 * u * pi)), 28, 5, 'vinyl_ocre'); g = p.rnd
    for i in range(26): a, d = g.random() * 6.28, .10 * g.random() ** .5; m = ('orange', 'feuille', 'pain', 'fruit', 'feuille_claire')[i % 5]; p.boite((.013, .012, .009), (d * cos(a), d * sin(a), .0985), m, .003)
    p.lisse([(-.03, .02, .080), (-.06, .02, .13), (-.095, .02, .20), (-.115, .02, .262), (-.100, .02, .282), (-.090, .02, .270)], .0042, 'inox', 8, 5)
    with p.en(T(-.02, .02, .078)): p.tour([(0, -.012), (.022, -.008), (.032, .008), (.033, .016), (.031, .016), (.029, .008), (.020, -.005), (0, -.009)], 'inox', 22)


@fiche('cocotte_fonte', 'Cocotte en fonte', (.33, .19, .25), 5.2, 48, 'cuisine', 'peu commun', ('bocage', 'montagne', 'haute'), 'orange', ['orange', 'rouge', 'bleu', 'vert', 'noir'], verbe=('Ôter le couvercle', 'Remettre le couvercle'))
def _(p, o):
    with p.en(S(1.16, 1, 1)): p.tour([(0, 0), (.098, 0), (.108, .006), (.116, .030), (.118, .108), (.1195, .110), (.112, .111), (.111, .032), (.100, .009), (0, .007)], ['orange'] * 5 + ['orange'] + ['creme'] * 3, 44)
    [p.lisse([(k * .132, -.038, .092), (k * .158, -.030, .096), (k * .160, .030, .096), (k * .132, .038, .092)], .0085, 'orange', 10, 4) for k in (-1, 1)]; q = o.mobile('couvercle', (0, -.119, .112), 'X', 78)
    with q.en(S(1.16, 1, 1)): q.tour([(0, .1115), (.112, .1115), (.1205, .1125), (.1205, .119), (.112, .124), (.060, .140), (0, .144)], 'orange', 44)
    q.tour([(0, .142), (.009, .144), (.008, .153), (.021, .158), (.021, .164), (.012, .168), (0, .168)], 'laiton', 22)


@fiche('bouilloire_sifflet', 'Bouilloire à sifflet', (.25, .27, .19), 1.1, 28, 'cuisine', 'commun', (), 'rouge', EMAIL + ['inox'], son='sifflet')
def _(p, o):
    p.tour([(0, 0), (.082, 0), (.090, .005), (.093, .020), (.088, .060), (.070, .100), (.045, .122), (.042, .126), (0, .126)], 'rouge', 40); p.tour([(0, .125), (.043, .126), (.044, .129), (.030, .137), (0, .140)], 'rouge', 30); p.tour([(0, .139), (.006, .140), (.006, .147), (.013, .152), (.012, .160), (0, .163)], 'noir', 16); p.tour([(.0928, .012), (.0945, .016), (.0928, .020)], 'chrome', 40)
    p.tube([(.070, 0, .058), (.100, 0, .084), (.126, 0, .118)], [.021, .015, .0115], 'rouge', 16); p.cyl(.0135, .016, (.1305, 0, .124), 'chrome', 16, 'Z', b=.003)
    for k in (-1, 1): p.boite((.014, .010, .030), (k * .052, 0, .122), 'chrome', .003)
    p.lisse([(-.054, 0, .128), (-.060, 0, .185), (-.034, 0, .222), (0, 0, .230), (.034, 0, .222), (.060, 0, .185), (.054, 0, .128)], .0042, 'chrome', 9, 5); p.lisse([(-.040, 0, .219), (0, 0, .2305), (.040, 0, .219)], .0115, 'noir', 14, 5)


@fiche('theiere_service', 'Service à thé sur plateau', (.42, .17, .28), 1.8, 36, 'cuisine', 'peu commun', ('mediterranee', 'steppe', 'dunes'), 'ceramique', ['ceramique', 'vert', 'bleu', 'rose'])
def _(p, o):
    p.dalle(.40, .27, .008, (0, 0, 0), 'noyer', .05, .003, 6); p.tube([(x, y, .011) for x, y in arrondi(.392, .262, .05, 6)], .005, 'noyer', 7, ferme=True); [p.lisse([(k * .194, -.035, .010), (k * .204, -.030, .030), (k * .204, .030, .030), (k * .194, .035, .010)], .004, 'laiton', 8, 4) for k in (-1, 1)]
    with p.en(T(-.085, -.020, .008)):
        p.tour([(0, 0), (.036, 0), (.040, .004), (.060, .028), (.064, .052), (.054, .078), (.032, .092), (0, .092)], 'ceramique', 34); p.tour([(0, .091), (.031, .092), (.024, .101), (.005, .105), (.005, .110), (.009, .115), (.007, .121), (0, .122)], 'ceramique', 26); p.tube([(-.048, 0, .034), (-.080, 0, .052), (-.092, 0, .080), (-.104, 0, .092)], [.014, .0105, .008, .0065], 'ceramique', 12); p.lisse([(.052, 0, .074), (.086, 0, .082), (.090, 0, .046), (.060, 0, .030)], .0048, 'ceramique', 9, 5); p.tour([(.0635, .050), (.0652, .053), (.0628, .056)], 'laiton', 34)
    for i, (x, y) in enumerate(((.065, .062), (.065, -.045), (.150, .012))): soucoupe(p, (x, y, .008)); tasse_simple(p, (x, y, .0105), 'ceramique', .030, .046, 'noyer' if i < 2 else None, 40 + 90 * i)


@fiche('petit_dejeuner', 'Plateau du petit déjeuner', (.44, .15, .32), 1.9, 28, 'cuisine', 'commun', (), 'bois_clair', ['bois_clair', 'noyer'])
def _(p, o):
    cuve(p, .43, .31, .040, (0, 0, 0), 'bois_clair', .008, .002); [p.lisse([(k * .2145, -.05, .034), (k * .222, -.045, .050), (k * .222, .045, .050), (k * .2145, .05, .034)], .0045, 'laiton', 8, 4) for k in (-1, 1)]; z = .008
    tasse(p, T(.130, .070, z) @ R('Z', 30)); p.cyl(.0388, .002, (.130, .070, z + .066), 'terre', 24)
    p.tourne((-.085, -.010, z), 1, [(0, 0), (.055, 0), (.088, .010), (.092, .013), (.088, .0135), (.056, .004), (0, .004)], 'email', 36)
    for i, a in enumerate((-18, 14)):
        with p.en(T(-.090 + .022 * i, -.012 + .012 * i, z + .013 + .016 * i), R('Z', a), R('X', 5 * i)): p.boite((.095, .085, .015), (0, 0, 0), 'pain', .005, 3); p.boite((.078, .068, .003), (0, 0, .0078), ('fruit', 'vinyl_ocre')[i], .0012, 2)
    bocal(p, (.055, -.080, z), .028, .070, 'verre', 'rouge', .7, 'ocre')
    with p.en(T(.142, -.070, z)): p.tour([(0, 0), (.014, 0), (.017, .003), (.008, .012), (.022, .028), (.0245, .042), (.0225, .042), (.018, .028), (0, .020)], 'ceramique', 24); p.boule(.0215, (0, 0, .043), 'oeuf_roux', 20, 14, (1, 1, 1.3))
    p.tube([(-.170, -.10, z + .003), (-.170, .02, z + .003)], .0028, 'inox', 7); p.boite((.013, .070, .0018), (-.170, .055, z + .003), 'inox', .0008, 1, 1)


@fiche('huche_pain', 'Huche à pain à rideau', (.42, .20, .28), 2.6, 36, 'cuisine', 'commun', (), 'bois_clair', ['bois_clair', 'noyer', 'creme', 'vert', 'rouge'], surface=True, conteneur=14, verbe=('Ouvrir la huche', 'Fermer la huche'))
def _(p, o):
    C = [(.128, .012), (.128, .060), (.108, .118), (.062, .160), (.0, .182), (-.128, .182)]; Q = [(-.130, 0), (.130, 0), (.130, .062), (.111, .121), (.064, .164), (.002, .188), (-.130, .188)]
    for k in (-1, 1): p.flanc(Q, .014, k * .200 - .007, 'bois_clair', .003)
    p.boite((.388, .256, .012), (0, 0, .006), 'bois_clair', .001, 1, 0); p.boite((.388, .010, .178), (0, -.124, .096), 'bois_clair', .001, 1, 0); p.boite((.388, .136, .010), (0, -.060, .182), 'bois_clair', .001, 1, 0)
    q = o.mobile('volet', (0, .124, .014), 'X', -100); A = [(.124, .014), (.126, .060), (.106, .118), (.062, .160), (.012, .178)]
    pts = [(b.y, b.z) for b in courbe([(0, y, z) for y, z in A], 4)]
    q.nappe(lambda u, v: (.193 * (1 - 2 * u), *pts[round(v * (len(pts) - 1))]), 1, len(pts) - 1, 'bois_clair', None, .006); [q.boite((.380, .005, .005), (0, pts[i][0] + .001, pts[i][1] + .001), 'noyer', .001, 1, 0) for i in range(2, len(pts) - 1, 3)]; q.boule(.013, (0, .070, .166), 'laiton', 14, 10)
    q = o.lointain(); q.flanc(Q, .414, -.207, 'bois_clair', 0); q.boule(.015, (0, .074, .166), 'laiton', 5, 3); [q.boite((.380, .008, .008), (0, y, z), 'noyer', 0) for y, z in ((.131, .045), (.119, .100), (.086, .145))]


@fiche('boite_repas', 'Boîte à repas d’ouvrier', (.27, .23, .15), 1, 22, 'route', 'commun', ('plaine', 'canyon', 'steppe', 'bocage'), 'vert', EMAIL, conteneur=5, verbe=('Ouvrir la boîte', 'Fermer la boîte'))
def _(p, o):
    cuve(p, .26, .13, .100, (0, 0, 0), 'vert', .003, .001); q = o.mobile('couvercle', (0, -.066, .101), 'X', 105); n = 12; A = [(.065 * cos(pi * i / n), .101 + .062 * sin(pi * i / n)) for i in range(n + 1)]
    q.nappe(lambda u, v: (.130 * (1 - 2 * u), *A[round(v * n)]), 1, n, 'vert', None, .003)
    for k in (-1, 1): q.flanc([(a, b) for a, b in A], .003, k * .1285 - .0015, 'vert', 0); p.boite((.020, .004, .020), (k * .085, .066, .090), 'chrome', .001); q.boite((.016, .005, .022), (k * .085, .066, .112), 'chrome', .001); p.cyl(.004, .035, (k * .08, -.066, .101), 'acier', 8, 'X')
    q.lisse([(-.05, 0, .160), (-.047, 0, .188), (0, 0, .198), (.047, 0, .188), (.05, 0, .160)], .0052, 'noir', 9, 5)


@fiche('beurrier', 'Beurrier à cloche', (.19, .10, .12), .6, 16, 'cuisine', 'commun', ('bocage', 'montagne', 'plaine'), 'ceramique', ['ceramique', 'bleu', 'vert', 'ocre'], verbe=('Lever la cloche', 'Reposer la cloche'), sans_volume=True)
def _(p, o):
    L = lambda w, d, z: anneau(w, d, min(w, d) * .24, z, (0, 0), 5); p.loft([L(.13, .07, 0), L(.186, .116, .008), L(.190, .120, .012), L(.184, .114, .0125), L(.140, .080, .005)], 'ceramique', True, True); p.boite((.095, .050, .032), (0, 0, .021), 'cire', .003, 2)
    q = o.mobile('cloche', (0, -.045, .010), 'X', 80); q.loft([L(.146, .086, .0058), L(.148, .088, .012), L(.144, .084, .062), L(.120, .062, .074), L(.05, .03, .077)], 'ceramique', False, True); q.loft([L(.110, .052, .0705)[::-1], L(.138, .078, .060)[::-1], L(.142, .082, .0058)[::-1]], 'ceramique', True, False); q.boule(.012, (0, 0, .083), 'ceramique', 16, 10); q.loft([L(.1465, .0865, .020), L(.1475, .0875, .022), L(.1465, .0865, .026)], 'bleu')


@fiche('porte_couteaux', 'Bloc de couteaux', (.13, .31, .24), 2.4, 38, 'cuisine', 'commun', (), 'noyer', ['noyer', 'bois_clair', 'noir'])
def _(p, o):
    p.flanc([(-.10, 0), (.07, 0), (.085, .045), (-.022, .215), (-.10, .165)], .115, -.0575, 'noyer', .005); [p.boite((.10, .012, .004), (0, y, .002), 'caoutchouc', .001) for y in (-.08, .05)]; D = Vector((0, .085 + .022, .045 - .215)).normalized(); N = Vector((0, .170, .107)).normalized()
    for i, (x, t, l, w) in enumerate(((-.036, .16, .105, .017), (0, .16, .100, .016), (.036, .16, .095, .015), (-.030, .52, .085, .013), (.012, .52, .080, .012), (.040, .52, .075, .011), (0, .82, .100, .014))):
        P = Vector((x, -.022, .215)) + Vector((0, .107, -.170)) * t; M_ = Matrix.Translation(P) @ Matrix((( 1, 0, 0, 0), (0, D.y, N.y, 0), (0, D.z, N.z, 0), (0, 0, 0, 1)))
        with p.en(M_):
            p.boite((.0035, w * 1.7, .020), (0, 0, .004), 'inox', .0005)
            if i < 6: p.boite((.014, w * 1.5, l), (0, 0, .012 + l / 2), 'noir', .004, 2, 2); [p.cyl(.0024, .0148, (0, 0, .012 + l * f), 'laiton', 8, 'X') for f in (.25, .5, .75)]


@fiche('pot_ustensiles', 'Pot d’ustensiles', (.17, .36, .17), 1.3, 22, 'cuisine', 'commun', (), 'ceramique', ['ceramique', 'bleu', 'ocre', 'vert', 'cuivre'])
def _(p, o):
    p.tour([(0, 0), (.052, 0), (.056, .004), (.058, .020), (.056, .145), (.060, .150), (.059, .154), (.054, .153), (.052, .146), (.053, .008), (0, .006)], 'ceramique', 36); p.tour([(.0575, .050), (.059, .053), (.0575, .056)], 'bleu', 36)
    def outil(a, inc, f):
        with p.en(T(.022 * cos(a), .022 * sin(a), .010), R('Z', math.degrees(a)), R('Y', inc)): f()
    def spatule(): p.tube([(0, 0, 0), (0, 0, .23)], .0058, 'bois_clair', 9); p.boite((.006, .052, .085), (0, 0, .265), 'bois_clair', .0028, 2)
    def cuiller(): p.tube([(0, 0, 0), (0, 0, .23)], [.005, .0062], 'bois_clair', 9); p.boule(.026, (0, 0, .255), 'bois_clair', 16, 10, (.36, 1, 1.35))
    def louche(): p.tube([(0, 0, 0), (0, 0, .27)], .0036, 'inox', 8); p.lisse([(0, 0, .268), (.004, 0, .295), (.018, 0, .300), (.024, 0, .285)], .0036, 'inox', 8, 4); p.boite((.003, .014, .10), (0, 0, .21), 'noir', .001)
    def fouet():
        p.cyl(.0085, .19, (0, 0, .095), 'bois_clair', 12, b=.002)
        for i in range(4): c, s = cos(pi * i / 4), sin(pi * i / 4); p.lisse([(.005 * c, .005 * s, .185), (.024 * c, .024 * s, .245), (.024 * c, .024 * s, .285), (0, 0, .308), (-.024 * c, -.024 * s, .285), (-.024 * c, -.024 * s, .245), (-.005 * c, -.005 * s, .185)], .0013, 'inox', 5, 4)
    def fourchette(): p.tube([(0, 0, 0), (0, 0, .25)], .0045, 'noir', 8); p.boite((.003, .026, .006), (0, 0, .252), 'inox', .001); [p.tube([(0, y, .252), (.003, y, .315)], .0017, 'inox', 6) for y in (-.011, 0, .011)]
    outil(.4, 9, cuiller); outil(1.9, 10, spatule); outil(3.1, 10, fouet); outil(4.3, 8, louche); outil(5.4, 11, fourchette)
    q = o.lointain(); q.cyl(.058, .154, (0, 0, .077), 'ceramique', 8)
    for a, m, w in ((.4, 'bois_clair', .045), (1.9, 'bois_clair', .05), (3.1, 'inox', .045), (4.3, 'inox', .04), (5.4, 'noir', .03)): c, s = cos(a), sin(a); q.tube([(.03 * c, .03 * s, .14), (.066 * c, .066 * s, .27)], .006, m, 3); q.boite((.012, w, .07), (.072 * c, .072 * s, .29), m, 0)


@fiche('devidoir_papier', 'Dévidoir de cuisine', (.32, .15, .14), .8, 12, 'cuisine', 'commun', (), 'bois_clair', ['bois_clair', 'noyer', 'blanc'], wall=True)
def _(p, o):
    p.boite((.31, .014, .09), (0, -.050, .092), 'bois_clair', .003, 2, 0)
    for k in (-1, 1): p.flanc([(-.045, .050), (-.045, .135), (.020, .115), (.034, .085), (.024, .062)], .014, k * .145 - .007, 'bois_clair', .003)
    p.cyl(.010, .305, (0, .010, .088), 'bois_clair', 14, 'X', b=.002)
    with p.en(T(0, .010, .088), R('Y', 90)): p.tour([(.0095, -.125), (.018, -.125), (.0495, -.125), (.050, -.124), (.050, .124), (.0495, .125), (.018, .125), (.0095, .125)], ['carton'] + ['papier'] * 5 + ['carton'], 36)
    p.nappe(lambda u, v: (.123 * (1 - 2 * u), .0595 + .0025 * sin(3 * v) + .001 * sin(7 * u * v), .092 - .090 * v), 8, 8, 'papier', None, .0009)


@fiche('passoire', 'Passoire émaillée', (.34, .13, .27), .7, 18, 'cuisine', 'commun', (), 'rouge', EMAIL)
def _(p, o):
    f = lambda v: (.055 + .072 * sin(pi / 2 * v) ** .8, .018 + .088 * v ** 1.5); P = [f(i / 7) for i in range(8)]
    p.tour([(0, .018)] + P + [(.130, .108), (.131, .111), (.127, .110)] + [(a - .003, b + .002) for a, b in P[::-1]] + [(0, .0205)], 'rouge', 40); p.tour([(.046, 0), (.050, 0), (.055, .020), (.050, .020), (.046, .002)], 'rouge', 32); p.tube(cercle(.130, (0, 0, .110), 40), .0026, 'noir', 6, ferme=True)
    for j, v in enumerate((.18, .34, .50, .66, .82)):
        a, b = f(v); a1, b1 = f(v + .02); h_, k_ = Vector((a1 - a, b1 - b)).normalized()
        for i in range(18):
            t = 2 * pi * (i + .5 * (j % 2)) / 18
            n = Vector((cos(t) * k_, sin(t) * k_, -h_))
            for q, w in ((Vector((a * cos(t), a * sin(t), b)) + n * .0001, 1), (Vector(((a - .003) * cos(t), (a - .003) * sin(t), b + .002)) - n * .0001, 1)):
                with p.en(Matrix.Translation(q) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()): p.cyl(.0032, .0009, (0, 0, 0), 'noir', 7)
    [p.lisse([(k * .116, -.036, .098), (k * .158, -.028, .106), (k * .158, .028, .106), (k * .116, .036, .098)], .005, 'noir', 8, 4) for k in (-1, 1)]


@fiche('rape_cuisine', 'Râpe à quatre faces', (.12, .25, .10), .3, 11, 'cuisine', 'commun', (), 'inox', None)
def _(p, o):
    p.loft([[(a * w, b * d, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, d in ((0, .058, .046), (.200, .040, .028))], 'inox'); p.loft([[(a * w, b * d, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))][::-1] for z, w, d in ((.200, .039, .027), (0, .057, .045))][::1], 'inox', False, False)
    p.tube([(a * .058, b * .046, .002) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .0028, 'vinyl_rouge', 6, ferme=True); p.boite((.082, .058, .006), (0, 0, .201), 'inox', .002); p.lisse([(-.030, 0, .202), (-.028, 0, .236), (0, 0, .244), (.028, 0, .236), (.030, 0, .202)], .0062, 'vinyl_rouge', 10, 5)
    for s in (-1, 1):
        for i in range(8):
            for j in range(5 if s > 0 else 3):
                z = .030 + .020 * i; e = .046 - .018 * z / .2; w = .046 - .014 * z / .2; x = (-1 + 2 * (j + .5 + .25 * (i % 2)) / (5.5 if s > 0 else 3.5)) * w
                p.boite((.0085 if s > 0 else .018, .0040, .0045), (x, s * (e + .0008), z), 'acier', .0012)
        for i in range(9):
            for j in range(4): z = .025 + .019 * i; e = .058 - .018 * z / .2; p.boite((.0034, .0036, .0036), (s * (e + .0006), -.027 + .017 * j + .004 * (i % 2), z), 'acier', 0)


@fiche('gaufrier', 'Gaufrier de camp', (.20, .13, .40), 2.2, 34, 'camping', 'peu commun', ('bocage', 'montagne', 'foret', 'delta'), 'fonte', None, verbe=('Ouvrir le gaufrier', 'Fermer le gaufrier'), sans_volume=True)
def _(p, o):
    def plaque_(q, z, s):
        q.boite((.18, .18, .014), (0, 0, z), 'fonte', .004, 2); q.boite((.160, .160, .001), (0, 0, z - s * .0072), 'noir', 0)
        for i in range(6): x = -.066 + .0264 * i; q.boite((.007, .156, .005), (x, 0, z - s * .0088), 'fonte', .001, 1, 1); q.boite((.156, .007, .005), (0, x, z - s * .0088), 'fonte', .001, 1, 0)
        q.lisse([(0, .086, z), (0, .13, z + s * .004), (0, .18, z + s * .014)], .0055, 'acier', 9, 4); q.tube([(0, .172, z + s * .0125), (0, .265, z + s * .0165)], .0115, 'bois_clair', 14)
    plaque_(p, .036, -1); [p.tube([(a * .07, b * .07, 0), (a * .07, b * .07, .032)], .007, 'fonte', 8) for a in (-1, 1) for b in (-1, 1)]; q = o.mobile('dessus', (0, -.094, .049), 'X', 95); plaque_(q, .062, 1); [p.boite((.014, .014, .026), (k * .05, -.094, .046), 'fonte', .003) for k in (-1, 1)]; q.cyl(.005, .13, (0, -.094, .049), 'acier', 10, 'X'); q.boite((.06, .016, .016), (0, -.090, .058), 'fonte', .002)


@fiche('four_nomade', 'Four de camp à gaz', (.46, .42, .34), 9.5, 92, 'camping', 'peu commun', (), 'creme', EMAIL, conteneur=22, surface=True, light=dict(color='#ff9d4a', power=.35), verbe=('Ouvrir le four', 'Fermer le four'))
def _(p, o):
    w, d, h, e = .44, .30, .36, .010
    for k in (-1, 1): p.boite((e, d, h), (k * (w / 2 - e / 2), 0, .02 + h / 2), 'creme', .003, 2, 2); p.boite((w - 2 * e, d, e), (0, 0, .02 + (e / 2 if k < 0 else h - e / 2)), 'creme', .002, 1, 0); [p.cyl(.014, .021, (k * .19, y, .0105), 'caoutchouc', 14, b=.002) for y in (-.12, .12)]
    p.boite((w - 2 * e, .006, h - 2 * e), (0, -d / 2 + .005, .02 + h / 2), 'acier', 0); p.boite((w - 2 * e, .012, .050), (0, d / 2 - .007, .340), 'creme', .002, 1, 0); [p.bouton((x, d / 2 - .001, .340), .015, 'noir', 'Y', .020) for x in (-.15, .15)]; p.cyl(.017, .003, (0, d / 2 + .0002, .340), 'chrome', 22, 'Y'); p.disque(.015, (0, d / 2 + .0020, .340), 'barometre', 'imprime', 20)
    for z in (.13,): [p.tube([(x, -.125, z), (x, .125, z)], .0020, 'chrome', 5) for x in (-.203 + .029 * i for i in range(15))]; [p.tube([(-.211, y, z), (.211, y, z)], .0028, 'chrome', 6) for y in (-.12, .12)]
    p.boite((.400, .262, .003), (0, 0, .1335), 'fonte', .001); p.tube([(x, y, .138) for x, y in arrondi(.400, .262, .012, 3)], .0045, 'fonte', 6, ferme=True)  # plaque de cuisson, plancher du four
    p.tube([(-.16, 0, .044), (.16, 0, .044)], .007, 'acier', 8); [p.boite((.010, .02, .016), (k * .15, 0, .036), 'acier', .001) for k in (-1, 1)]
    [p.boite((.045, .014, .010), (k * .16, d / 2 - .001, .031), 'acier', .001) for k in (-1, 1)]
    q = o.mobile('porte', (0, d / 2 + .002, .036), 'X', -92)
    for k in (-1, 1): q.boite((.055, .016, .270), (k * .1815, d / 2 + .008, .172), 'creme', .003, 1, 2); q.boite((.310, .016, .055), (0, d / 2 + .008, .172 + k * .1075), 'creme', .003, 1, 0); q.cyl(.005, .04, (k * .16, d / 2 + .004, .036), 'acier', 8, 'X')
    q.boite((.312, .005, .164), (0, d / 2 + .008, .172), 'verre_fume', 0); q.lisse([(-.14, d / 2 + .017, .280), (-.137, d / 2 + .042, .282), (.137, d / 2 + .042, .282), (.14, d / 2 + .017, .280)], .0058, 'chrome', 10, 4)
    p.lisse([(-.10, 0, .378), (-.095, 0, .404), (0, 0, .410), (.095, 0, .404), (.10, 0, .378)], .0065, 'noir', 10, 4); l = o.allume(); l.tube([(-.158, 0, .0445), (.158, 0, .0445)], .0076, 'gaz', 8); [flamme(l, (x, 0, .050), .006, .020, 'gaz', 7) for x in (-.14 + .028 * i for i in range(11))]
    q = o.lointain(); q.boite((w, d, h), (0, 0, .02 + h / 2), 'creme', 0); q.boite((.418, .018, .27), (0, d / 2 + .008, .172), 'creme', 0); q.boite((.312, .004, .164), (0, d / 2 + .018, .172), 'cadran', 0); q.boite((.28, .012, .012), (0, d / 2 + .040, .281), 'chrome', 0); [q.boite((.03, .024, .03), (k * .15, d / 2 + .010, .340), 'noir', 0) for k in (-1, 1)]; q.boite((.20, .012, .012), (0, 0, .405), 'noir', 0)


@fiche('salieres', 'Salière et poivrière', (.11, .13, .06), .3, 12, 'cuisine', 'commun', (), 'verre', None)
def _(p, o):
    p.boite((.100, .046, .006), (0, 0, .003), 'bois_clair', .002, 2)
    for k, m in ((-1, 'neige'), (1, 'terre')):
        with p.en(T(k * .024, 0, .005)): p.tour([(0, 0), (.016, 0), (.018, .003), (.016, .055), (.0145, .060)], 'verre', 8); p.tour([(0, .002), (.0152, .002), (.0142, .034), (0, .036)], m, 12); p.tour([(0, .058), (.0155, .058), (.0165, .061), (.0160, .072), (.010, .080), (0, .082)], 'chrome', 20); [p.boule(.0011, (.005 * cos(a), .005 * sin(a), .0815), 'noir', 5, 3) for a in (2 * pi * i / 5 for i in range(5))]
    p.tube([(0, 0, .004), (0, 0, .105)], .0028, 'chrome', 8); p.tube(cercle(.011, (0, 0, .115), 16, 'xz'), .0024, 'chrome', 6, ferme=True)


@fiche('pichet_verres', 'Pichet et verres', (.30, .23, .20), 1.7, 20, 'cuisine', 'commun', (), 'verre', None, lot=True)
def _(p, o):
    with p.en(T(-.060, 0, 0)):
        p.tour([(0, 0), (.048, 0), (.054, .005), (.066, .050), (.062, .110), (.044, .165), (.046, .205), (.051, .218), (.0495, .218), (.0445, .205), (.0425, .165), (.060, .110), (.064, .050), (.052, .0065), (0, .003)], 'verre', 28); p.tour([(0, .006), (.050, .007), (.0625, .050), (.059, .110), (.052, .132), (0, .132)], 'vinyl_orange', 28); p.lisse([(-.043, 0, .195), (-.085, 0, .200), (-.095, 0, .140), (-.080, 0, .085), (-.062, 0, .075)], .006, 'verre', 10, 5); p.tube(cercle(.0512, (0, 0, .218), 30), .0018, 'verre', 6, ferme=True)
        for i in range(3): a = 2.1 * i; p.cyl(.020, .004, (.026 * cos(a), .026 * sin(a), .1325 + .0015 * i), 'vinyl_ocre', 18)
    for i, (x, y) in enumerate(((.060, .050), (.105, -.020), (.040, -.055))): p.tourne((x, y, 0), 1, [(0, 0), (.026, 0), (.028, .003), (.032, .095), (.031, .096), (.0268, .005), (0, .005)], 'verre', 24); p.tourne((x, y, 0), 1, [(0, .008), (.0262, .008), (.0285, .058 - .015 * i), (0, .058 - .015 * i)], 'vinyl_orange', 20)
    q = o.lointain(); q.tour([(.048, 0), (.063, .05), (.055, .13)], 'vinyl_orange', 6); q.tour([(.052, .13), (.044, .165), (.050, .218)], 'verre', 6); [q.boite((.046, .046, .05), (x, y, .03), 'vinyl_orange', 0) for x, y in ((.060, .050), (.105, -.020), (.040, -.055))]


construit('service', 'Cuisine en service')
