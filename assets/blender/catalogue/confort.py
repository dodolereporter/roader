"""Famille confort : couchages, chauffage, salle d'eau."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

LITERIE = ['tissu', 'carreaux', 'fleuri', 'laine', 'toile', 'ras']
BOISERIES = ['bois_clair', 'noyer', 'vieux_bois', 'creme', 'vert', 'bleu']


def couette(p, x0, x1, y0, y1, z, m='tissu', chute=.10, ep=.045, revers='carreaux', g=0, n=(34, 26)):
    """Couette gonflante qui retombe sur les longs côtés (Y) ; tête vers -X."""
    def f(u, v):
        x = x0 + (x1 - x0) * u; w = y1 - y0; s = v * (w + 2 * chute); y = y0 - chute + s; d = max(0, y0 - y, y - y1); yy = min(y1 + .012, max(y0 - .012, y)); gonf = .5 + .5 * cos(2 * pi * u * 5) * cos(2 * pi * v * 5)
        return (x + .010 * sin(v * 11 + g), yy + (.010 * sin(u * 17 + g) if d else 0), z + ep * (.55 + .45 * gonf ** .5) * (1 - min(1, d / .02) * .5) * min(1, (1 - u) * 14 + .25) - d + .007 * sin(u * 23 + v * 9 + g) + .006 * sin(u * 9 - v * 21))
    p.nappe(f, *n, lambda u, v: m if u > .14 else revers, None, .008)


@fiche('lit_double', 'Lit double sur coffre', (1.90, .72, 1.25), 42, 130, 'caravane', 'commun', ('bocage', 'plaine', 'foret'), 'tissu', LITERIE, seat=True, surface=True)
def _(p, o):
    p.boite((1.88, 1.18, .05), (0, 0, .025), 'noir', .002); p.boite((1.90, 1.22, .24), (0, 0, .17), 'bois_clair', .004, 1, 0)
    for i in range(3):
        x = -.60 + .60 * i; p.facade(.57, .19, .016, (x, .616, .17), 'bois_clair', .008, .003); p.cyl(.017, .003, (x, .625, .225), 'noir', 18, 'Y'); p.tube(cercle(.018, (x, .6255, .225), 18, 'xz'), .003, 'laiton', 6, ferme=True)
    p.coussin((1.86, 1.20, .16), (.01, 0, .37), 'creme_tissu', .05, .01, (14, 10), 'creme_tissu'); p.flanc([(-.61, .05), (.61, .05), (.61, .66), (.55, .72), (-.55, .72), (-.61, .66)], .026, -.95, 'bois_clair', .006)
    couette(p, -.52, .935, -.585, .585, .466); [p.oreiller(.40, .55, .15, (-.70, k * .29, .515), 'creme_tissu' if k > 0 else 'tissu', 14, rot=R('Y', -12)) for k in (-1, 1)]; p.oreiller(.34, .34, .13, (-.52, .05, .56), 'velours', 12, passepoil='velours', rot=R('Y', -38) @ R('Z', 12))
    p.nappe(lambda u, v: (.62 + .26 * u + .01 * sin(v * 9), (v - .5) * 1.36, .530 - max(0, abs(v - .5) * 1.36 - .605) * 1.0 + .006 * sin(u * 9 + v * 30)), 14, 60, 'laine', None, .010)


@fiche('lits_superposes', 'Lits superposés étroits', (1.90, 1.62, .72), 38, 120, 'refuge', 'commun', ('haute', 'montagne', 'toundra'), 'carreaux', LITERIE, seat=True)
def _(p, o):
    for sx in (-1, 1):
        for sy in (-1, 1): p.boite((.055, .055, 1.62), (sx * .92, sy * .325, .81), 'bois_clair', .007, 2, 2)
    for z in (.30, 1.12):
        for k in (-1, 1): p.boite((1.80, .024, .12), (0, k * .335, z), 'bois_clair', .005, 2, 0); p.boite((.024, .62, .12), (k * .93, 0, z), 'bois_clair', .005, 2, 1)
        for i in range(9): p.boite((.07, .650, .014), (-.80 + .20 * i, 0, z + .01), 'bois_clair', .002, 1, 1)
        p.coussin((1.80, .63, .12), (0, 0, z + .08), 'creme_tissu', .04, .008, (12, 5), 'creme_tissu'); couette(p, -.42, .89, -.29, .29, z + .156, 'carreaux', .035, .040, 'creme_tissu', z, (22, 18)); p.oreiller(.34, .50, .12, (-.66, 0, z + .19), 'creme_tissu', 8, rot=R('Y', -8))
    for z in (1.33, 1.42): p.boite((1.25, .022, .055), (-.27, .335, z), 'bois_clair', .005, 2, 0)
    p.boite((.05, .022, .30), (.36, .335, 1.30), 'bois_clair', .004, 2, 2)
    for x in (.50, .80): p.boite((.045, .026, 1.36), (x, .352, .70), 'bois_clair', .005, 2, 2)
    for i in range(4): p.boite((.27, .045, .022), (.65, .355, .28 + .27 * i), 'bois_clair', .005, 2, 0)


@fiche('lit_mural', 'Lit escamotable', (1.90, .86, .30), 32, 140, 'caravane', 'peu commun', ('bocage', 'falaises', 'volcan'), 'bois_clair', BOISERIES, verbe=('Abaisser le lit', 'Relever le lit'), couchage=True)
def _(p, o):
    p.boite((1.90, .02, .86), (0, -.14, .43), 'bois_clair', .003, 1, 0); p.boite((1.90, .28, .022), (0, 0, .849), 'bois_clair', .004, 1, 0)
    for k in (-1, 1): p.boite((.022, .28, .84), (k * .939, 0, .42), 'bois_clair', .003, 1, 2)
    p.boite((1.85, .26, .20), (0, -.01, .10), 'bois_clair', .002, 1, 0)
    q = o.mobile('lit', (0, .115, .215), 'X', -90); q.facade(1.85, .61, .020, (0, .128, .525), 'bois_clair', .015, .004); q.boite((1.84, .022, .10), (0, .07, .230), 'bois_clair', .002, 1, 0); q.boite((1.84, .022, .10), (0, .07, .822), 'bois_clair', .002, 1, 0)
    with q.en(T(0, .040, .525), R('X', 90)): q.coussin((1.80, .585, .12), (0, 0, 0), 'creme_tissu', .04, .008, (12, 5), 'creme_tissu'); q.nappe(lambda u, v: (-.40 + 1.28 * u, (v - .5) * .60, (.088 + .006 * sin(u * 14 + v * 7) + .004 * sin(v * 19))), 24, 12, 'laine', None, .012)
    for x in (-.45, .45): q.poignee((x, .138, .76), .12, 'laiton'); q.boite((.03, .10, .012), (x, .095, .826), 'laiton', .002)
    p.vis([(k * .92, .141, .215) for k in (-1, 1)], 'laiton', .012)


@fiche('matelas_mousse', 'Matelas roulé', (.62, .26, .26), 3.5, 20, 'camping', 'commun', ('plages', 'steppe'), 'toile', ['toile', 'orange_tissu', 'velours_vert', 'laine'], seat=True, verbe=('Dérouler le matelas', 'Rouler le matelas'), couchage=True)
def _(p, o):
    S_ = [(.012 + .105 * t, t) for t in (i / 60 for i in range(61))]; P = [((.018 + .100 * t) * cos(2 * pi * 3.4 * t + .6), .100 + (.018 + .100 * t) * sin(2 * pi * 3.4 * t + .6)) for _, t in S_]
    p.nappe(lambda u, v: (lambda q: ((.5 - u) * .60 + .004 * sin(v * 40), q[0], q[1]))(P[round(v * 60)]), 10, 60, 'toile', None, .024)
    def rs(a): th = a % (2 * pi) + .6; t = max((th + 2 * pi * k - .6) / (2 * pi * 3.4) for k in range(5) if th + 2 * pi * k - .6 <= 2 * pi * 3.4 + 1e-6); return .022 + .100 * t
    for x in (-.17, .17): p.tube([(x, rs(a) * cos(a + .6), max(.004, .100 + rs(a) * sin(a + .6))) for a in (2 * pi * i / 40 for i in range(40))], .0040, 'cuir', 6, ferme=True); p.boite((.030, .008, .026), (x, rs(-.6 + .45) * cos(.45) + .002, .100 + rs(-.6 + .45) * sin(.45)), 'laiton', .003)
    q = o.ouvert((.60, .07, 1.90))
    def f(u, v, s): k = .5 + .5 * abs(sin(pi * u * 5)) ** .5; b = min(1, 9 * min(u, 1 - u) + .15) * min(1, 26 * min(v, 1 - v) + .003); return ((u - .5) * .60 * s, (v - .5) * 1.90, .035 + s * .034 * k * b ** .4 * (1 - .05 * sin(v * 30)))
    q.nappe(lambda u, v: f(u, v, 1), 40, 40, 'toile'); q.nappe(lambda u, v: f(u, v, -1), 20, 20, 'toile')


@fiche('duvet', 'Sac de couchage', (.42, .22, .22), 1.6, 26, 'camping', 'commun', ('haute', 'toundra', 'montagne'), 'orange_tissu', ['orange_tissu', 'velours_vert', 'toile', 'bleu'], verbe=('Dérouler le duvet', 'Ranger le duvet'), couchage=True)
def _(p, o):
    def f(u, v): t = v * 2 - 1; r = .100 * (1 - max(0, abs(t) - .80) ** 2 * 9) * (1 + .035 * sin(14 * pi * v) + .008 * sin(10 * pi * u + v * 3)); a = -2 * pi * u; return (t * .205, r * cos(a), .108 + r * sin(a))
    p.nappe(f, 40, 56, 'orange_tissu'); [p.cyl(.068, .006, (k * .204, 0, .108), 'orange_tissu', 28, 'X') for k in (-1, 1)]
    for x in (-.10, .10): p.tube([(x, .108 * cos(a), .108 + .106 * sin(a)) for a in (2 * pi * i / 30 for i in range(30))], .0048, 'noir', 6, ferme=True); p.boite((.026, .012, .030), (x, .106, .13), 'plastique', .003)
    p.lisse([(-.10, 0, .213), (-.08, 0, .24), (.08, 0, .24), (.10, 0, .213)], .006, 'noir', 7, 4)
    q = o.ouvert((.74, .15, 2.0))
    def g(u, v, s): y = v * 2 - 1; w = .36 * (1 - .32 * max(0, -y) ** 1.6) * max(.05, 1 - max(0, (abs(y) - .82) / .18) ** 2.5) ** .5; x = 2 * u - 1; k = abs(sin(pi * v * 13)) ** .5; return (x * w * s, y, .062 + s * (.030 + .044 * k) * max(0, 1 - abs(x) ** 3) ** .6)
    q.nappe(lambda u, v: g(u, v, 1), 20, 100, lambda u, v: 'orange_tissu' if v < .80 else 'velours_vert'); q.nappe(lambda u, v: g(u, v, -1), 10, 40, 'velours_vert'); q.lisse([(.20, .60, .128), (.21, 0, .130), (.16, -.62, .12)], .004, 'noir', 5, 10)


@fiche('poele_bois', 'Petit poêle à bois', (.42, .78, .40), 46, 180, 'refuge', 'rare', ('haute', 'montagne', 'toundra', 'foret'), 'fonte', ['fonte', 'vert', 'rouge', 'creme'], light=dict(color='#ff8436', power=1.1), surface=True, verbe=('Ouvrir la porte du poêle', 'Fermer la porte du poêle'), chauffe=3)
def _(p, o):
    for sx in (-1, 1):
        for sy in (-1, 1): p.lisse([(sx * .13, sy * .11, .16), (sx * .17, sy * .145, .12), (sx * .16, sy * .14, .05), (sx * .185, sy * .16, .008), (sx * .19, sy * .165, .0)], [.020] * 6 + [.016] * 6 + [.014] * 4 + [.018], 'fonte', 10, 4)
    # corps ouvert devant, en tôles fortes
    for k in (-1, 1): p.boite((.022, .30, .34), (k * .164, 0, .32), 'fonte', .005, 2); p.boite((.006, .24, .24), (k * .178, 0, .32), 'fonte', .003, 2)
    p.boite((.35, .022, .34), (0, -.145, .32), 'fonte', .005, 2); p.dalle(.39, .37, .024, (0, 0, .142), 'fonte', .03, .006); p.dalle(.40, .38, .028, (0, 0, .488), 'fonte', .03, .007)
    p.boite((.33, .022, .05), (0, .145, .192), 'fonte', .003); p.boite((.33, .022, .055), (0, .145, .462), 'fonte', .003); [p.boite((.04, .022, .24), (k * .145, .145, .33), 'fonte', .003) for k in (-1, 1)]
    p.boite((.30, .25, .012), (0, 0, .205), 'braise_froide', .002); r = p.rnd
    for i in range(3): p.lisse([(-.11, -.05 + .06 * i, .230 + .012 * i), (.11, -.03 + .05 * i, .236 + .016 * (2 - i))], .024 + .003 * i, 'vieux_bois', 12, 2)
    p.tube(cercle(.075, (0, .0, .518), 32), .004, 'fonte', 6, ferme=True); p.cyl(.072, .006, (0, .0, .517), 'fonte', 32, b=.002)
    p.tour([(.052, .505), (.058, .51), (.058, .53), (.050, .535), (.050, .775), (.053, .776), (.053, .78), (.046, .78), (.046, .52)], 'fonte', 28)
    p.lisse([(-.18, .17, .505), (-.18, .20, .505), (.18, .20, .505), (.18, .17, .505)], .006, 'laiton', 8, 3); p.boite((.10, .010, .022), (0, .160, .190), 'laiton', .004)
    q = o.mobile('porte', (-.128, .160, .33), 'Z', 110); [q.boite((.25, .016, .030), (0, .166, .33 + k * .105), 'fonte', .005, 2) for k in (-1, 1)]; [q.boite((.030, .016, .24), (k * .110, .166, .33), 'fonte', .005, 2) for k in (-1, 1)]; q.boite((.20, .004, .19), (0, .164, .33), 'verre', 0); q.lisse([(.115, .174, .335), (.118, .200, .335), (.118, .205, .30), (.118, .205, .265)], .0055, 'laiton', 8, 4); q.boule(.012, (.118, .205, .258), 'bois', 12, 8, (1, 1, 1.5))
    [q.cyl(.009, .035, (-.128, .164, z), 'fonte', 12) for z in (.25, .41)]
    l = o.allume(); [flamme(l, (-.085 + .034 * i, -.01 + .03 * (-1) ** i, .235), .020 + .004 * (i % 3), .11 + .035 * ((i * 2) % 3)) for i in range(6)]; [l.boule(r.uniform(.010, .020), (r.uniform(-.11, .11), r.uniform(-.08, .09), .216), 'braise', 8, 6) for _ in range(22)]


@fiche('radiateur_gaz', 'Radiateur à gaz de camping', (.34, .40, .22), 5.5, 45, 'camping', 'commun', ('haute', 'toundra', 'foret'), 'ocre', ['ocre', 'vert', 'creme', 'rouge'], light=dict(color='#ff7a34', power=.6), chauffe=2)
def _(p, o):
    p.loft([anneau(.32, .20, .03, .03), anneau(.34, .22, .035, .045), anneau(.34, .22, .035, .335), anneau(.31, .19, .03, .36)], 'ocre', True, True); [p.boite((.05, .20, .03), (k * .12, 0, .015), 'noir', .006) for k in (-1, 1)]
    p.boite((.26, .010, .20), (0, .106, .215), 'noir', .004)
    for i in range(3): p.boite((.075, .006, .17), (-.083 + .083 * i, .112, .215), 'ceramique', .002); [p.boite((.070, .003, .004), (-.083 + .083 * i, .1155, .145 + .012 * j), 'braise', 0) for j in range(12)]
    for i in range(11): p.lisse([(-.125 + .025 * i, .110, .110), (-.125 + .025 * i, .128, .118), (-.125 + .025 * i, .128, .312), (-.125 + .025 * i, .110, .320)], .0018, 'chrome', 6, 2)
    for z in (.16, .27): p.lisse([(-.13, .128, z), (.13, .128, z)], .0022, 'chrome', 6, 1)
    with p.en(T(.10, .111, .075), R('X', -90)): p.tour([(0, 0), (.020, 0), (.020, .010), (.016, .018), (0, .018)], 'noir', 20)
    p.lisse([(-.10, 0, .355), (-.09, 0, .392), (.09, 0, .392), (.10, 0, .355)], .006, 'chrome', 8, 4)


@fiche('chauffe_soufflant', 'Radiateur soufflant électrique', (.26, .26, .16), 2, 28, 'années 60', 'commun', ('plaine', 'bocage'), 'creme', ['creme', 'vert', 'rouge', 'bleu'], light=dict(color='#ff6a2a', power=.3), chauffe=1)
def _(p, o):
    with p.en(T(0, -.07, .135), R('X', -90)): p.tour([(0, 0), (.08, 0), (.112, .012), (.120, .035), (.120, .115), (.114, .124), (.104, .124), (.100, .10), (0, .10)], 'creme', 44); p.tour([(0, .090), (.030, .09), (.034, .100), (.030, .112), (0, .115)], 'chrome', 24)
    for i in range(5): p.tube([(q.x, .037, q.z + .135) for q in (Vector((r_ * cos(a), 0, r_ * sin(a))) for a, r_ in ((2 * pi * j / 40, .042 + .012 * i + .002 * sin(j * 5)) for j in range(40)))], .0016, 'braise', 5, ferme=True)
    for i in range(8): p.tube(cercle(.016 + .0125 * i, (0, .055 - .0002 * i * i, .135), 36, 'xz'), .0013, 'chrome', 5, ferme=True)
    for i in range(3): a = 2 * pi * i / 3 + .5; p.tube([(0, .056, .135), (.105 * cos(a), .048, .135 + .105 * sin(a))], .0018, 'chrome', 5)
    for k in (-1, 1): p.lisse([(k * .02, -.01, .018), (k * .10, .05, .008), (k * .11, .07, .008)], .008, 'noir', 8, 3); p.lisse([(k * .02, -.01, .018), (k * .08, -.07, .008)], .008, 'noir', 8, 2)


@fiche('cabine_douche', 'Cabine de douche', (.70, 1.90, .70), 34, 150, 'caravane', 'peu commun', ('plages', 'mediterranee', 'plaine'), 'creme', ['creme', 'vert', 'blanc', 'bleu', 'ocre'], verbe=('Ouvrir le rideau', 'Tirer le rideau'))
def _(p, o):
    p.loft([anneau(.70, .70, .04, 0), anneau(.70, .70, .04, .10), anneau(.685, .685, .035, .108), anneau(.62, .62, .05, .104), anneau(.59, .59, .06, .055), anneau(.10, .10, .04, .045)], 'ceramique', haut=True); p.cyl(.032, .004, (0, 0, .047), 'chrome', 24); [p.cyl(.004, .002, (.016 * cos(a), .016 * sin(a), .0495), 'noir', 8) for a in (k * pi / 3 for k in range(6))]
    p.boite((.70, .018, 1.76), (0, -.341, .98), 'creme', .003); p.boite((.018, .68, 1.76), (-.341, 0, .98), 'creme', .003); [p.boite((.70, .003, .006), (0, -.3305, .45 + .35 * i), 'alu', 0) for i in range(4)]; [p.boite((.003, .68, .006), (-.3305, 0, .45 + .35 * i), 'alu', 0) for i in range(4)]
    p.boite((.70, .03, .03), (0, -.335, 1.875), 'alu', .004); p.boite((.03, .70, .03), (-.335, 0, 1.875), 'alu', .004); p.lisse([(-.33, .335, 1.875), (.30, .335, 1.875), (.335, .30, 1.875), (.335, -.33, 1.875)], .011, 'chrome', 10, 6)
    p.cyl(.030, .012, (-.05, -.326, 1.10), 'chrome', 24, 'Y', b=.003); p.lisse([(-.05, -.32, 1.10), (-.05, -.285, 1.10), (-.05, -.270, 1.115)], .011, 'chrome', 10, 4); p.lisse([(-.05, -.28, 1.10), (-.04, -.255, .85), (.03, -.27, .70), (.11, -.285, .90), (.10, -.29, 1.35), (.05, -.29, 1.62)], .0065, 'chrome', 8, 8)
    p.lisse([(.05, -.336, 1.66), (.05, -.27, 1.67), (.05, -.225, 1.655)], .010, 'chrome', 10, 5)
    with p.en(T(.05, -.21, 1.645), R('X', 25)): p.tour([(0, -.016), (.048, -.016), (.052, -.010), (.045, .002), (.014, .016), (0, .018)], 'chrome', 32)
    p.boite((.22, .09, .010), (-.18, -.285, .95), 'verre', .003); p.boite((.06, .03, .12), (-.23, -.285, 1.015), 'vert', .010); p.coussin((.07, .045, .025), (-.13, -.285, .968), 'savon', .010, .003, (3, 3))
    def rid(q, x0, x1, y0, y1, n):  # rideau en L
        L = (x1 - x0) + (y1 - y0)
        def f(u, v):
            s = u * L; a = .016 * sin(2 * pi * n * u) * (.6 + .5 * (1 - v)); return (x0 + s, .335 + a, .16 + 1.708 * v) if s < x1 - x0 else (x1 + a, .335 - (s - (x1 - x0)), .16 + 1.708 * v)
        q.nappe(lambda u, v: f(1 - u, v), n * 8, 8, 'tissu', None, .002)
    rid(p, .05, .335, -.32, .335, 13); q = o.ouvert((.70, 1.90, .70)); q.v, q.f, q.uv, q.mi, q.mats = list(p.v), list(p.f), list(p.uv), list(p.mi), list(p.mats)
    # le rideau occupe la fin du corps : on le retire du corps ouvert puis on le serre dans l'angle
    n0 = len(q.v) - 2 * (13 * 8 + 1) * 9; q.f, q.uv, q.mi = zip(*[(f, u, m) for f, u, m in zip(q.f, q.uv, q.mi) if max(f) < n0]); q.f, q.uv, q.mi = list(q.f), list(q.uv), list(q.mi); q.v = q.v[:n0]
    q.nappe(lambda u, v: (.335 + .030 * sin(2 * pi * 9 * u) - .01, -.18 - .14 * (1 - u) , .16 + 1.708 * v), 72, 6, 'tissu', None, .002)


@fiche('toilettes_seches', 'Toilettes portables', (.38, .42, .43), 5.5, 45, 'caravane', 'commun', ('plaine', 'steppe'), 'creme', ['creme', 'vert', 'blanc', 'ocre'], seat=True, verbe=('Lever le couvercle', 'Baisser le couvercle'))
def _(p, o):
    p.loft([anneau(.35, .40, .05, 0), anneau(.37, .42, .06, .015), anneau(.375, .425, .06, .175), anneau(.365, .415, .06, .18)], 'plastique', True); p.loft([anneau(.365, .415, .06, .186), anneau(.375, .425, .06, .19), anneau(.355, .41, .08, .33), anneau(.345, .40, .09, .3495), anneau(.24, .28, .11, .3495, (0, .03)), anneau(.22, .26, .10, .30, (0, .03)), anneau(.12, .14, .06, .20, (0, .02))], 'creme', haut=True)
    p.boite((.36, .41, .008), (0, 0, .183), 'noir', .002); [p.boite((.05, .02, .05), (k * .19, 0, .185), 'plastique', .005) for k in (-1, 1)]; p.cyl(.022, .02, (.13, -.165, .352), 'plastique', 20, b=.004); p.boite((.09, .010, .03), (0, .212, .12), 'noir', .004)
    q = o.mobile('lunette', (0, -.15, .352), 'X', 95); q.loft([anneau(.33, .37, .14, .350, (0, .018), 8), anneau(.33, .37, .14, .362, (0, .018), 8), anneau(.31, .35, .13, .368, (0, .018), 8), anneau(.21, .25, .10, .366, (0, .03), 8), anneau(.20, .24, .09, .356, (0, .03), 8), anneau(.21, .25, .10, .350, (0, .03), 8), anneau(.33, .37, .14, .350, (0, .018), 8)], 'creme')
    c = o.mobile('couvercle', (0, -.155, .372), 'X', 100); c.loft([anneau(.335, .375, .14, .371, (0, .018), 8), anneau(.34, .38, .145, .380, (0, .018), 8), anneau(.33, .37, .14, .392, (0, .018), 8), anneau(.22, .26, .11, .400, (0, .018), 8), anneau(.20, .24, .10, .398, (0, .018), 8)], 'creme', True, True); c.boite((.18, .03, .02), (0, -.155, .378), 'creme', .006)


@fiche('lavabo', 'Lavabo d’angle émaillé', (.42, 1.02, .34), 9, 48, 'caravane', 'commun', ('bocage', 'falaises'), 'ceramique', ['ceramique', 'cuivre', 'vert', 'ocre'], wall=True, plan=.84)
def _(p, o):
    p.loft([anneau(.12, .10, .04, .72, (0, -.06)), anneau(.30, .22, .08, .74, (0, -.03)), anneau(.40, .32, .10, .80, (0, -.005)), anneau(.42, .34, .10, .825, (0, 0)), anneau(.42, .34, .10, .838, (0, 0)), anneau(.405, .325, .095, .842, (0, 0)), anneau(.34, .235, .10, .838, (0, .028)), anneau(.32, .215, .10, .815, (0, .028)), anneau(.27, .17, .08, .755, (0, .028)), anneau(.08, .06, .03, .742, (0, .028))], 'ceramique', True, True); p.cyl(.018, .004, (0, .028, .744), 'chrome', 20, b=.001); p.cyl(.008, .003, (0, .028, .7465), 'noir', 14)
    p.tourne((0, -.128, .840), .022, [(0, 0), (1, 0), (1, .006), (.7, .010), (.6, .06), (0, .062)], 'laiton'); p.lisse([(0, -.128, .885), (0, -.128, .955), (0, -.100, .990), (0, -.055, .985), (0, -.040, .950)], .0085, 'laiton', 12, 6)
    for k in (-1, 1): p.tourne((k * .085, -.128, .840), .016, [(0, 0), (1, 0), (1, .005), (.6, .010), (.6, .035), (0, .036)], 'laiton'); [p.lisse([(k * .085 - .022 * cos(a), -.128 - .022 * sin(a), .880), (k * .085 + .022 * cos(a), -.128 + .022 * sin(a), .880)], .0048, 'laiton', 8, 1) for a in (.4, .4 + pi / 2)]; p.cyl(.009, .012, (k * .085, -.128, .882), 'ceramique', 14, b=.002)
    p.lisse([(0, -.04, .73), (0, -.04, .60), (0, -.06, .56), (0, -.10, .56), (0, -.115, .60), (0, -.135, .625), (0, -.165, .625)], .0165, 'laiton', 14, 6)
    for k in (-1, 1): p.lisse([(k * .085, -.14, .76), (k * .085, -.15, .50), (k * .085, -.15, .12), (k * .085, -.165, .10)], .0075, 'cuivre', 10, 4)
    p.boite((.36, .012, .012), (0, .160, .70), 'laiton', .004); [p.lisse([(k * .175, .160, .70), (k * .175, .06, .715), (k * .150, -.04, .745)], .005, 'laiton', 8, 3) for k in (-1, 1)]
    p.nappe(lambda u, v: ((.5 - u) * .20 + .005 * sin(v * 9), .1735 + .006 * sin(u * 14 + v * 2) * (1 - v), .44 + .262 * v), 18, 10, 'eponge', None, .006); p.nappe(lambda u, v: ((.5 - u) * .20, .167 + .012 * cos(pi * (1 - v)) - .005, .702 + .008 * sin(pi * v)), 18, 6, 'eponge', None, .003); p.coussin((.07, .045, .022), (-.150, -.105, .852), 'savon', .010, .003, (3, 3))


@fiche('armoire_toilette', 'Armoire de toilette à glace', (.40, .48, .14), 5, 32, 'caravane', 'commun', ('bocage', 'plaine'), 'creme', ['creme', 'bois_clair', 'vert', 'blanc'], wall=True, verbe=('Ouvrir l’armoire', 'Fermer l’armoire'), light=dict(color='#ffe3b8', power=.5))
def _(p, o):
    caisson(p, .40, .42, .120, plinthe=0, m='creme', fond='creme', etageres=(.14, .28), y0=-.01); p.boite((.40, .06, .05), (0, -.03, .455), 'creme', .012, 3); p.cyl(.014, .30, (0, .008, .452), 'lampe', 18, 'X', b=.004); [p.cyl(.017, .012, (k * .155, .008, .452), 'chrome', 18, 'X') for k in (-1, 1)]
    q = o.mobile('glace', (-.198, .050, .21), 'Z', 105); q.facade(.395, .415, .014, (0, .057, .21), 'creme', .012, .003); q.facade(.35, .37, .004, (0, .0645, .21), 'miroir', .008, .001); q.bouton((.182, .064, .21), .009, 'laiton', 'Y', .014)
    c = o.contenu('flacons'); [c.tourne((x, -.005, z), r_, [(0, 0), (1, 0), (1, h * .7), (.45, h * .82), (.45, h), (0, h)], m, 18) for x, z, r_, h, m in ((-.14, .020, .020, .09, 'verre_teinte'), (-.08, .020, .017, .075, 'cuir'), (.02, .148, .022, .08, 'ceramique'), (.10, .148, .018, .10, 'rouge'), (-.12, .288, .016, .09, 'bleu'), (.06, .288, .024, .05, 'verre'))]; c.boite((.08, .05, .045), (.12, 0, .041), 'papier', .003)


@fiche('ventilateur', 'Ventilateur de bord', (.25, .33, .18), 1.8, 24, 'années 60', 'commun', ('dunes', 'canyon', 'mediterranee', 'saline'), 'vert', ['vert', 'creme', 'rouge', 'noir', 'laiton'], anim='helice')
def _(p, o):
    p.tour([(0, 0), (.072, 0), (.076, .006), (.070, .018), (.040, .030), (.016, .040), (.013, .11), (0, .11)], 'vert', 40); c = (0, .015, .205); p.lisse([(0, 0, .10), (0, -.012, .15), (0, -.030, .195)], .011, 'vert', 12, 4)
    with p.en(T(0, -.065, .205), R('X', -90)): p.tour([(0, 0), (.020, .003), (.034, .02), (.036, .05), (.028, .062), (0, .064)], 'vert', 28)
    for y, b in ((.052, .010), (-.004, -.006)):
        for i in range(9): r_ = .016 + .0125 * i; p.tube(cercle(r_, (0, y - b * (r_ / .116) ** 2, c[2]), 34, 'xz'), .0012, 'laiton', 5, ferme=True)
        for i in range(8): a = 2 * pi * i / 8; p.lisse([(.012 * cos(a), y, c[2] + .012 * sin(a)), (.07 * cos(a), y - b * .36, c[2] + .07 * sin(a)), (.118 * cos(a), y - b, c[2] + .118 * sin(a))], .0016, 'laiton', 5, 2)
    p.tube(cercle(.119, (0, .042, c[2]), 48, 'xz'), .0034, 'laiton', 8, ferme=True); p.tube(cercle(.119, (0, .002, c[2]), 48, 'xz'), .0026, 'laiton', 8, ferme=True); [p.tube([(.119 * cos(a), .002, c[2] + .119 * sin(a)), (.119 * cos(a), .042, c[2] + .119 * sin(a))], .0018, 'laiton', 5) for a in (k * pi / 4 for k in range(8))]
    q = o.mobile('helice', (0, .022, c[2]), 'Y', 360); q.cyl(.018, .030, (0, .022, c[2]), 'laiton', 20, 'Y', b=.005); p.cyl(.006, .040, (0, .010, c[2]), 'acier', 12, 'Y')
    for i in range(4):
        with q.en(T(0, .022, c[2]), R('Y', 90 * i)): q.nappe(lambda u, v: ((u - .5) * (.028 + .055 * sin(pi * min(1, v * .85)) ** .8), .014 * (u - .5) * (1.4 - v * .5), .012 + .092 * v * (1 - .22 * (2 * u - 1) ** 2)), 8, 8, 'laiton', None, .0014)
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    q.cyl(.074, .020, (0, 0, .010), 'vert', 10); q.tube([(0, 0, .02), (0, -.03, .19)], .015, 'vert', 5); q.cyl(.034, .060, (0, -.035, .205), 'vert', 8, 'Y'); q.tube(cercle(.114, (0, .022, .205), 14, 'xz'), .011, 'laiton', 3, ferme=True)
    for i in range(4):
        with q.en(T(0, .022, .205), R('Y', 90 * i)): q.boite((.075, .008, .080), (0, 0, .062), 'laiton', 0)


@fiche('panier_linge', 'Panier à linge en osier', (.40, .48, .30), 2.4, 16, 'campagne', 'commun', ('mediterranee', 'delta'), 'rotin', ['rotin', 'paille'], verbe=('Lever le couvercle', 'Fermer le panier'))
def _(p, o):
    p.loft([anneau(.33, .23, .06, 0), anneau(.35, .25, .07, .01), anneau(.385, .285, .08, .42), anneau(.37, .27, .075, .42), anneau(.34, .24, .07, .05)], 'rotin', haut=True); [p.tube(anneau(.352 + .034 * t, .252 + .034 * t, .075, z), e, 'rotin', 7, ferme=True) for z, t, e in ((.012, 0, .008), (.14, .3, .005), (.28, .65, .005), (.4185, 1, .009))]
    c = o.contenu('linge'); [c.oreiller(.24 - .03 * i, .17, .13, (.02 * i, 0, .125 + .065 * i), ('eponge', 'carreaux', 'tissu')[i], 16, plis=2, rot=R('Z', 12 * i)) for i in range(3)]
    q = o.mobile('couvercle', (0, -.145, .432), 'X', 95); q.loft([anneau(.395, .295, .08, .428), anneau(.40, .30, .085, .440), anneau(.30, .20, .06, .462), anneau(.10, .06, .02, .468)], 'rotin', True, True); q.tube(anneau(.396, .296, .085, .434), .008, 'rotin', 7, ferme=True); q.lisse([(-.03, 0, .464), (-.02, 0, .482), (.02, 0, .482), (.03, 0, .464)], .005, 'cuir', 8, 3); [p.lisse([(k * .188, -.05, .33), (k * .206, -.03, .355), (k * .206, .03, .355), (k * .188, .05, .33)], .006, 'rotin', 7, 3) for k in (-1, 1)]


construit('confort', 'Couchage, chaleur et eau')
