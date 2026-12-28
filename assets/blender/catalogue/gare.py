"""Famille gare : quai de petite gare et station-service."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

BOISERIES = ['noyer', 'bois_clair', 'vieux_bois', 'vert', 'creme', 'bleu', 'rouge']
PEINT = ['rouge', 'bleu', 'vert', 'ocre', 'olive', 'orange', 'creme', 'noir']
VILLAGE = ('bocage', 'mediterranee', 'montagne', 'plaine')


def valise(p, M_, w, d, h, m='cuir', coins='laiton', sangles=True):
    """Valise posée à plat ou debout selon M_ : poignée vers +Y."""
    with p.en(M_):
        p.boite((w, d, h * .62), (0, 0, h * .31), m, .012, 3); p.boite((w, d, h * .37), (0, 0, h * .815), m, .012, 3); p.boite((w - .012, d - .012, h * .04), (0, 0, h * .625), 'noir', 0)
        for sx in (-1, 1):
            for sy in (-1, 1): p.boule(.5, (sx * (w / 2 - .012), sy * (d / 2 - .012), h - .010), coins, 10, 6, (.034, .034, .026)); p.boule(.5, (sx * (w / 2 - .012), sy * (d / 2 - .012), .010), coins, 10, 6, (.034, .034, .026))
            p.boite((.036, .008, .040), (sx * w * .27, d / 2 + .002, h * .62), coins, .002)
            if sangles: p.boite((.026, d + .006, .005), (sx * w * .27, 0, h + .001), 'noyer', .001); [p.boite((.026, .005, h * .98), (sx * w * .27, k * (d / 2 + .001), h / 2), 'noyer', .001) for k in (-1, 1)]
        p.lisse([(-.060, d / 2, h * .45), (-.052, d / 2 + .026, h * .45), (0, d / 2 + .034, h * .45), (.052, d / 2 + .026, h * .45), (.060, d / 2, h * .45)], .0075, 'noyer', 8, 4)


# ------------------------------------------------------------------ gare
@fiche('banc_quai', 'Banc de quai', (1.80, .88, .66), 38, 70, 'années 30', 'commun', VILLAGE, 'vert', BOISERIES, seat=True)
def _(p, o):
    for k in (-1, 0, 1):
        x = k * .78; p.lisse([(x, .27, .012), (x, .25, .10), (x, .22, .30), (x, .24, .42)], .018, 'fonte', 10, 5); p.lisse([(x, -.24, .012), (x, -.20, .12), (x, -.16, .30), (x, -.17, .42), (x, -.24, .66), (x, -.30, .87)], .018, 'fonte', 10, 5); p.lisse([(x, .24, .42), (x, .10, .405), (x, -.05, .400), (x, -.17, .42)], .016, 'fonte', 10, 5); p.lisse([(x, .22, .20), (x, .05, .30), (x, -.17, .20)], .010, 'fonte', 8, 5)
        for y in (.27, -.24): p.cyl(.034, .014, (x, y, .007), 'fonte', 14, b=.003)
        if k: p.lisse([(x, .235, .42), (x, .255, .56), (x, .20, .625), (x, .02, .635), (x, -.12, .62), (x, -.215, .60)], .014, 'fonte', 10, 5)
    for i in range(6): y = .225 - .075 * i; p.boite((1.80, .058, .026), (0, y, .434 - .012 * sin(pi * i / 5)), 'vert', .007, 2, 0)
    for i in range(5):
        z = .52 + .078 * i
        with p.en(T(0, -.187 - .292 * (z - .46), z), R('X', 16)): p.boite((1.80, .024, .060), (0, 0, 0), 'vert', .007, 2, 0)


@fiche('horloge_quai', 'Horloge de quai à deux faces', (.56, .74, .66), 12, 150, 'années 30', 'rare', VILLAGE, 'fonte', ['fonte', 'vert', 'bleu', 'laiton'], wall=True, light=dict(color='#ffe9c4', power=.5))
def _(p, o):
    p.boite((.09, .016, .34), (0, -.322, .50), 'fonte', .004); p.vis([(sx * .025, -.312, .50 + sz * .14) for sx in (-1, 1) for sz in (-1, 1)], 'laiton', .006); p.tube([(0, -.32, .62), (0, .07, .62)], .014, 'fonte', 12); p.boule(.024, (0, .075, .62), 'fonte', 14, 10)
    p.lisse([(0, -.316, .38), (0, -.24, .40), (0, -.16, .48), (0, -.12, .61)], .010, 'fonte', 8, 6); p.lisse([(0, -.316, .66), (0, -.22, .735), (0, -.14, .70), (0, -.17, .645), (0, -.21, .67)], .008, 'fonte', 8, 6); p.tube([(0, .02, .60), (0, .02, .54)], .016, 'fonte', 10)
    with p.en(T(0, .02, .28), R('X', -90)): p.tour([(0, -.052), (.262, -.052), (.268, -.066), (.280, -.066), (.280, .066), (.268, .066), (.262, .052), (0, .052)], ['ceramique'] + ['fonte'] * 5 + ['ceramique'], 56)
    for s in (-1, 1):
        with p.en(T(0, .02, .28), Matrix() if s > 0 else R('Z', 180)):
            p.disque(.258, (0, .0528, 0), 'horloge', 'imprime_email', 48)
            for a, l, w in ((-128, .13, .014), (102, .20, .009)):
                with p.en(T(0, .056, 0), R('Y', a)): p.boite((w, .002, l), (0, 0, l * .40), 'noir', .0008)
            p.cyl(.014, .010, (0, .058, 0), 'laiton', 16, 'Y', b=.002)


@fiche('tableau_departs', 'Tableau des départs', (1.30, .92, .09), 16, 95, 'années 60', 'peu commun', VILLAGE, 'bleu', ['bleu', 'vert', 'noyer', 'noir'], wall=True, light=dict(color='#fff0d0', power=.5))
def _(p, o):
    p.boite((1.24, .05, .80), (0, -.018, .42), 'bleu', .006, 2); p.image(1.14, .684, (0, .0078, .41), 'departs', 'imprime')
    for z in (.025, .805): p.boite((1.28, .066, .040), (0, -.010, z), 'bleu', .006, 2)
    for k in (-1, 1): p.boite((.040, .066, .80), (k * .62, -.010, .415), 'bleu', .006, 2)
    p.flanc([(-.043, .825), (.046, .825), (.046, .850), (.010, .92), (-.043, .92)], 1.30, -.65, 'bleu', .006); p.tube([(-.52, .030, .824), (.52, .030, .824)], .008, 'tube_froid', 8)


@fiche('chariot_bagages', 'Chariot à bagages', (.70, 1.06, 1.30), 32, 85, 'années 30', 'peu commun', VILLAGE, 'vert', BOISERIES, surface=True, plan=.42)
def _(p, o):
    p.boite((.64, 1.06, .05), (0, .04, .37), 'fonte', .004, 1, 1)
    for i in range(8): p.boite((.66, .126, .024), (0, -.426 + .133 * i, .407), 'vert', .003, 1, 0)
    for k in (-1, 1):
        for y, r in ((-.28, .20), (.38, .13)):
            with p.en(T(k * .325, y, r), R('Y', 90)): p.tour([(r - .024, -.018), (r - .006, -.020), (r, -.012), (r, .012), (r - .006, .020), (r - .024, .018), (r - .024, -.018)], ['fonte'] * 6, 32); p.cyl(.028, .062, (0, 0, 0), 'fonte', 14, b=.003); [p.tube([(.02 * cos(a), .02 * sin(a), 0), ((r - .018) * cos(a), (r - .018) * sin(a), 0)], .007, 'fonte', 6) for a in (2 * pi * i / 8 for i in range(8))]
        for y, r in ((-.28, .20), (.38, .13)): p.boite((.022, .07, .36 - r), (k * .285, y, r + (.36 - r) / 2), 'fonte', .003)
        p.lisse([(k * .30, -.47, .38), (k * .30, -.50, .60), (k * .30, -.56, .90), (k * .29, -.60, 1.02)], .014, 'fonte', 10, 5)
    for y, r in ((-.28, .20), (.38, .13)): p.cyl(.011, .66, (0, y, r), 'fonte', 12, 'X')
    p.tube([(-.31, -.602, 1.03), (.31, -.602, 1.03)], .017, 'noyer', 12); [p.tube([(-.30, y, z), (.30, y, z)], .009, 'fonte', 8) for y, z in ((-.502, .60), (-.540, .80))]


@fiche('valises', 'Bagages oubliés sur le quai', (.76, .56, .46), 14, 90, 'années 30', 'peu commun', VILLAGE, 'cuir', ['cuir', 'noir', 'vert', 'bleu'], lot=True, conteneur=30)
def _(p, o):
    valise(p, T(0, 0, 0), .74, .43, .20, 'cuir'); valise(p, T(.02, -.005, .206) @ R('Z', 4), .60, .38, .17, 'vert', 'laiton', False); valise(p, T(-.03, -.01, .3785) @ R('Z', -7), .46, .30, .13, 'noyer', 'laiton', False)
    p.image_sol(.075, .050, (.17, .06, .3772), ret('n221'), 'imprime_email'); p.image_sol(.062, .062, (-.06, .02, .5095), ret('pastille'))
    with p.en(T(.04, .222, .34)): p.tube([(-.02, 0, -.02), (-.028, .012, -.05)], .0016, 'corde', 5); p.boite((.030, .002, .048), (-.028, .0135, -.074), 'papier', 0)


@fiche('etui_violon', 'Étui à violon', (.80, .13, .27), 2.4, 120, 'ancien', 'épique', VILLAGE, 'noir', ['noir', 'cuir', 'rouge', 'bleu'], conteneur=2)
def _(p, o):
    n = 36; f = lambda t: .105 + .026 * cos(2 * t) + (-.052 if cos(t) > 0 else .0) * max(0, cos(t)) ** 1.2
    P = [(.385 * cos(2 * pi * i / n), f(2 * pi * i / n) * sin(2 * pi * i / n) * 1.02) for i in range(n)]; Y = lambda x: 1.02 * f(math.acos(x / .385)) * sin(math.acos(x / .385)); ech = lambda k, z: [(x * k, y * k, z) for x, y in P]; piv = (0, -Y(.12) - .001, .070)
    p.loft([ech(.96, 0), ech(1, .008), ech(1, .068), ech(.965, .068), ech(.955, .012)], 'noir', bas=True); p.brut(ech(.956, .012), [list(range(n))], 'velours'); p.tube(ech(.99, .068), .0035, 'laiton', 6, ferme=True)
    c = o.mobile('couvercle', piv, 'X', 105); c.loft([ech(.965, .072), ech(1, .072), ech(1, .110), ech(.94, .126), ech(.80, .130)], 'noir', haut=True); c.brut(ech(.965, .0725), [list(range(n))[::-1]], 'velours'); c.lisse([(-.055, Y(-.055) - .003, .094), (-.050, Y(0) + .020, .094), (0, Y(0) + .028, .094), (.050, Y(0) + .020, .094), (.055, Y(.055) - .003, .094)], .0065, 'cuir', 8, 4)
    for x in (-.17, .17): c.boite((.026, .010, .030), (x, Y(x) + .001, .082), 'laiton', .002); p.boite((.020, .012, .020), (x, Y(x) + .001, .055), 'laiton', .002)
    for x in (-.12, .12): p.cyl(.005, .05, (x, -Y(x) - .001, .0695), 'laiton', 10, 'X')
    v = o.contenu('violon'); q = [(.175 * cos(t), (.074 + .020 * cos(2 * t + .2) - .022 * (abs(cos(t)) < .34)) * sin(t)) for t in (2 * pi * i / 40 for i in range(40))]
    with v.en(T(-.14, 0, .014)):
        v.plaque(q, .030, 'cuir', .004, 1); v.boite((.17, .026, .012), (.20, 0, .034), 'noir', .003); v.boite((.16, .020, .016), (.24, 0, .020), 'cuir', .004); v.boule(.018, (.335, 0, .024), 'cuir', 12, 8); v.boite((.006, .034, .020), (-.020, 0, .038), 'bois_clair', .001); v.boite((.09, .026, .008), (-.105, 0, .036), 'noir', .002)
        for i in range(4): v.tube([(-.07, -.009 + .006 * i, .041), (-.02, -.009 + .006 * i, .049), (.28, -.006 + .004 * i, .042)], .0006, 'acier', 3)
        [v.cyl(.004, .044, (.29 + .012 * i, 0, .026), 'noir', 8, 'Y') for i in range(3)]


@fiche('casquette_deux_visieres', 'Casquette à deux visières', (.20, .14, .32), .2, 85, 'ancien', 'légendaire', VILLAGE, 'tweed', ['tweed', 'carreaux', 'laine', 'jute'])
def _(p, o):
    def calotte(u, v):
        a = 2 * pi * u; h = v * pi / 2; r = cos(h) ** .75; return (.092 * r * cos(a) * (1 + .012 * cos(8 * a) * sin(2 * h)), .108 * r * sin(a) * (1 + .012 * cos(8 * a) * sin(2 * h)), .014 + .112 * sin(h))
    p.nappe(calotte, 40, 10, 'tweed', ep=.003); p.tube([(.0925 * cos(a), .1085 * sin(a), .018) for a in (2 * pi * i / 36 for i in range(36))], .0045, 'noyer', 6, ferme=True)
    for s in (-1, 1):  # visières avant et arrière
        def vis(u, v, s=s): a = pi * (.16 + .68 * u); return (s * .090 * cos(a) * (1 + .10 * v), s * (.106 * sin(a) + .058 * v * sin(a) ** .8), .018 - .016 * v * v)
        p.nappe(vis, 18, 4, 'tweed', ep=.004)
        p.nappe(lambda u, v, s=s: (s * (.094 * cos(h := v * pi * .46) ** .75 + .003), (.040 * (2 * u - 1)) * (1 - .6 * v), .020 + .112 * sin(h)) if s > 0 else (s * (.094 * cos(h := v * pi * .46) ** .75 + .003), -(.040 * (2 * u - 1)) * (1 - .6 * v), .020 + .112 * sin(h)), 6, 8, 'tweed', ep=.003)
    for a, b in ((-1, 1), (1, -1)): p.lisse([(0, 0, .128), (a * .014, b * .010, .137), (a * .026, b * .004, .130), (a * .012, -b * .006, .129), (0, 0, .128)], .0026, 'noyer', 6, 4)
    p.boule(.007, (0, 0, .129), 'noyer', 10, 6)


@fiche('objets_trouves', 'Étagère des objets trouvés', (.90, 1.50, .36), 20, 80, 'années 30', 'peu commun', VILLAGE, 'noyer', BOISERIES, surface=True, conteneur=40)
def _(p, o):
    w, d = .90, .36; [p.boite((.022, d, 1.36), (k * (w / 2 - .011), 0, .68), 'noyer', .003, 1, 2) for k in (-1, 1)]; p.boite((w - .04, .010, 1.34), (0, -d / 2 + .008, .69), 'noyer', 0, 1, 2)
    for z in (.10, .52, .94, 1.35): p.boite((w - .042, d - .012, .020), (0, 0, z), 'noyer', .002, 1, 0)
    p.boite((w, .024, .16), (0, d / 2 - .012, 1.42), 'noyer', .005, 1, 0); p.image(.64, .141, (0, d / 2 + .0006, 1.42), 'trouves'); [p.boite((.022, .30, .16), (k * (w / 2 - .011), -.01, 1.42), 'noyer', .003, 1, 1) for k in (-1, 1)]
    c = o.contenu('trouvailles'); valise(c, T(-.16, .0, .1105), .46, .27, .15, 'cuir', 'laiton', False); valise(c, T(-.16, .0, .2645), .38, .24, .11, 'bleu', 'laiton', False)
    c.lisse([(.26, -.13, .1105 + .014), (.29, -.10, .30), (.30, -.10, .40)], .010, 'noyer', 8, 4); c.tube([(.27, -.13, .124), (.30, -.155, .46)], .007, 'noir', 8); tasse(c, T(.30, .05, .53), 'email', motif=False, seg=18); rang_livres(c, -.40, .05, .02, .53, .24, .15, 5, False); [c.boite((.20, .14, .05), (.12, 0, .975 + .05 * i), ('carton', 'papier')[i], .002) for i in range(2)]; c.boite((.26, .20, .10), (-.22, 0, 1.0), 'jute', .02, 2)


@fiche('lampadaire_quai', 'Lampadaire de quai', (.44, 3.10, .44), 45, 130, 'années 30', 'peu commun', VILLAGE, 'fonte', ['fonte', 'vert', 'bleu'], light=dict(color='#ffd9a0', power=2.0))
def _(p, o):
    p.tour([(0, 0), (.15, 0), (.16, .02), (.15, .05), (.11, .08), (.10, .28), (.115, .31), (.10, .34), (.060, .40), (.050, .60), (.060, .63), (.045, .66), (.038, 2.30), (.055, 2.33), (.055, 2.37), (.036, 2.40), (.030, 2.56), (0, 2.56)], 'fonte', 28)
    for i in range(8): a = 2 * pi * i / 8; p.boite((.012, .012, .20), (.1015 * cos(a), .1015 * sin(a), .18), 'fonte', .003)
    p.lisse([(-.20, 0, 2.30), (-.10, 0, 2.325), (0, 0, 2.31), (.10, 0, 2.325), (.20, 0, 2.30)], .012, 'fonte', 8, 4); [p.boule(.020, (k * .20, 0, 2.30), 'fonte', 12, 8) for k in (-1, 1)]
    p.tour([(0, 2.55), (.07, 2.55), (.10, 2.57), (.105, 2.59), (0, 2.59)], 'fonte', 24); q = lambda r, z: [(r * cos(2 * pi * i / 6), r * sin(2 * pi * i / 6), z) for i in range(6)]
    p.loft([q(.098, 2.59), q(.165, 2.90)], 'verre'); [p.tube([(.098 * cos(a), .098 * sin(a), 2.588), (.165 * cos(a), .165 * sin(a), 2.90)], .0075, 'fonte', 6) for a in (2 * pi * i / 6 for i in range(6))]; p.tube(q(.166, 2.90), .010, 'fonte', 6, ferme=True)
    p.loft([q(.20, 2.895), q(.205, 2.910), q(.09, 3.01), q(.07, 3.02), q(.07, 3.045), q(.02, 3.07)], 'fonte', bas=True, haut=True); p.boule(.018, (0, 0, 3.082), 'fonte', 12, 8); p.cyl(.012, .06, (0, 0, 2.62), 'laiton', 12); p.boule(.045, (0, 0, 2.69), 'lampe', 18, 12, (1, 1, 1.25)); 


# ------------------------------------------------------------------ station-service
@fiche('pompe_double', 'Pompe double de station', (1.10, 1.62, .56), 140, 380, 'années 80', 'peu commun', VILLAGE, 'creme', ['creme', 'rouge', 'bleu', 'vert', 'ocre', 'orange'], light=dict(color='#eaf2ff', power=.6))
def _(p, o):
    p.boite((1.02, .52, .10), (0, 0, .05), 'pierre', .010, 2); p.boite((.92, .40, .86), (0, 0, .53), 'creme', .016, 2); p.boite((.96, .44, .030), (0, 0, .965), 'chrome', .005); p.boite((.92, .40, .46), (0, 0, 1.205), 'creme', .016, 2); p.boite((1.00, .46, .16), (0, 0, 1.51), 'rouge', .018, 2)
    p.boite((.90, .004, .10), (0, .201, .88), 'rouge', .001)
    for k, n in ((-1, 'sans_plomb'), (1, 'gazole')):
        x = k * .225; p.boite((.40, .010, .34), (x, .202, 1.215), 'cadran', .004); p.image(.30, .10, (x, .2075, 1.045), n, 'imprime_email')
        for i, z in enumerate((1.325, 1.225, 1.135)):
            p.boite((.26, .004, .066 if i < 2 else .05), (x, .2085, z), 'ceramique' if i < 2 else 'ocre', .001)
            if i < 2: [(p.boite((.022, .002, .040), (x - .085 + .042 * j, .2110, z), 'cadran', 0)) for j in range(5)]
        p.boite((.36, .008, .58), (x, .202, .47), 'creme', .006, 2); [p.boite((.24, .006, .010), (x, .2065, .24 + .03 * i), 'noir', .001) for i in range(4)]; p.cyl(.012, .006, (x + k * .14, .208, .56), 'chrome', 14, 'Y')
        X = k * .478; p.boite((.030, .15, .24), (X, .02, 1.16), 'noir', .008, 2); P = X + k * .030; p.boite((.026, .040, .16), (P, .055, 1.14), 'noir', .010, 2); p.lisse([(P, .040, 1.20), (P, .000, 1.245), (P, -.050, 1.235)], .012, 'alu', 10, 5); p.lisse([(P, .075, 1.11), (P, .105, 1.14), (P, .075, 1.195)], .005, 'noir', 6, 4)
        p.lisse([(P, .058, 1.07), (P, .085, .90), (P, .075, .50), (P, .02, .28), (P, -.06, .30), (P, -.10, .55), (P - k * .01, -.11, .86), (P - k * .035, -.11, .95)], .013, 'caoutchouc', 8, 6); p.cyl(.020, .05, (X - k * .015, -.11, .955), 'chrome', 14, 'X', b=.003)
    p.disque(.062, (0, .2312, 1.51), 'pastille', 'imprime_email', 28); p.tube([(-.42, .206, 1.425), (.42, .206, 1.425)], .008, 'tube_froid', 8)


@fiche('presentoir_huile', 'Présentoir à bidons d’huile', (.72, 1.42, .44), 14, 45, 'années 60', 'commun', VILLAGE, 'rouge', PEINT, conteneur=24)
def _(p, o):
    for k in (-1, 1): p.tube([(k * .34, .20, 0), (k * .34, .20, .52), (k * .34, -.10, 1.40), (k * .34, -.20, 1.40), (k * .34, -.20, 0)], .011, 'rouge', 8)
    for z, y0, y1 in ((.14, -.19, .19), (.52, -.19, .19), (.90, -.19, .062)):
        yc, dy = (y0 + y1) / 2, y1 - y0; p.boite((.68, dy, .006), (0, yc, z), 'rouge', .001); [p.tube([(-.34, y, z + e), (.34, y, z + e)], .006, 'rouge', 8) for y, e in ((y1, .055), (y0 - .005, .055))]; [p.boite((.005, dy, .055), (k * .338, yc, z + .026), 'rouge', .001) for k in (-1, 1)]; p.boite((.68, .004, .04), (0, y1 - .002, z + .018), 'rouge', .001)
    p.boite((.70, .016, .22), (0, -.150, 1.30), 'rouge', .006, 2); p.disque(.075, (0, -.1414, 1.30), 'pastille', 'imprime_email', 28); [p.boite((.12, .003, .012), (k * .20, -.141, 1.30 + e), 'creme', 0) for k in (-1, 1) for e in (-.03, 0, .03)]; p.tube([(-.34, -.165, 1.30), (.34, -.165, 1.30)], .008, 'rouge', 8); [p.tube([(k * .34, -.165, 1.30), (k * .34, -.20, 1.30)], .008, 'rouge', 8) for k in (-1, 1)]
    c = o.contenu('bidons')
    for z, n, y in ((.1435, 2, .08), (.5235, 2, .08), (.9035, 1, -.06)):
        for j in range(n):
            for i in range(5): x = -.26 + .13 * i; q = y - .155 * j; c.boite((.085, .055, .17), (x, q, z + .085), ('orange', 'bleu', 'vert')[(i + j) % 3], .006, 2); c.cyl(.014, .022, (x + .022, q, z + .180), 'noir', 10); c.boite((.06, .001, .06), (x, q + .0278, z + .09), 'creme', 0)


@fiche('gonfleur_air', 'Borne de gonflage', (.42, 1.46, .32), 30, 90, 'années 60', 'peu commun', VILLAGE, 'bleu', PEINT)
def _(p, o):
    p.boite((.36, .28, .06), (0, 0, .03), 'pierre', .008, 2); p.boite((.20, .16, .84), (0, 0, .47), 'bleu', .018, 3); p.boite((.28, .20, .10), (0, 0, .93), 'bleu', .02, 3); p.cyl(.15, .10, (0, 0, 1.12), 'bleu', 40, 'Y', b=.012); p.tube(cercle(.140, (0, .050, 1.12), 40, 'xz'), .007, 'chrome', 8, ferme=True); p.disque(.135, (0, .0508, 1.12), 'barometre', 'imprime_email', 40)
    with p.en(T(0, .054, 1.12), R('Y', -40)): p.boite((.005, .002, .10), (0, 0, .035), 'rouge', .0005)
    p.cyl(.010, .008, (0, .055, 1.12), 'chrome', 14, 'Y'); p.boite((.26, .014, .10), (0, 0, 1.31), 'bleu', .006, 2); p.disque(.035, (0, .0076, 1.31), 'pastille', 'imprime_email', 24); p.cyl(.012, .06, (0, 0, 1.262), 'chrome', 12); p.boite((.14, .006, .20), (0, .082, .62), 'ceramique', .003); [p.boite((.10, .001, .006), (0, .0855, .68 - .022 * i), 'noir', 0) for i in range(5)]
    p.cyl(.030, .05, (.115, 0, .74), 'chrome', 16, 'X', b=.004); C = [(.162 + .008 * sin(3 * t), .105 * sin(t), .66 - .115 * cos(t)) for t in (2 * pi * i / 24 for i in range(60))]; p.boite((.07, .05, .02), (.135, 0, .782), 'chrome', .004); p.tube(C, .0095, 'caoutchouc', 8); p.lisse([(.136, 0, .74), (.150, 0, .70), (.160, 0, .60), tuple(C[0])], .0095, 'caoutchouc', 8, 5); p.boite((.022, .030, .09), (C[-1][0], C[-1][1], C[-1][2] + .02), 'chrome', .005)


@fiche('cabine_telephone', 'Cabine téléphonique', (.94, 2.34, .94), 180, 400, 'années 60', 'rare', VILLAGE, 'rouge', PEINT, light=dict(color='#fff2d6', power=1.0), abri=True)
def _(p, o):
    w = .90; e = .055; h = 2.10; p.boite((.92, .92, .05), (0, 0, .025), 'pierre', .006, 2); p.boite((.94, .94, .07), (0, 0, 2.165), 'rouge', .012, 2); p.boite((.88, .88, .10), (0, 0, 2.245), 'rouge', .03, 3); p.boite((.74, .74, .05), (0, 0, 2.315), 'rouge', .02, 3)
    for sx in (-1, 1):
        for sy in (-1, 1): p.boite((e, e, h - .02), (sx * (w / 2 - e / 2), sy * (w / 2 - e / 2), .04 + h / 2), 'rouge', .005, 2)
    def cloison(q, M_, l):
        with q.en(M_):
            for z, t in ((.17, .24), (1.985, .12)): q.boite((l, .030, t), (0, 0, z), 'rouge', .003)
            for z in (.75, 1.10, 1.45): q.boite((l, .022, .022), (0, 0, z), 'rouge', .002)
            q.boite((.022, .022, 1.64), (0, 0, 1.11), 'rouge', .002); q.boite((l, .005, 1.64), (0, 0, 1.11), 'verre', 0)
    for M_ in (T(0, -w / 2 + e / 2, 0), T(-w / 2 + e / 2, 0, 0) @ R('Z', 90), T(w / 2 - e / 2, 0, 0) @ R('Z', 90)): cloison(p, M_, w - 2 * e + .004)
    d = o.mobile('porte', (-w / 2 + e + .004, w / 2 - e / 2, 1.05), 'Z', 88); l = w - 2 * e - .010
    for k in (-1, 1): d.boite((.045, .034, 1.98), (k * (l / 2 - .0225), w / 2 - e / 2, 1.055), 'rouge', .003, 1, 2)
    cloison(d, T(0, w / 2 - e / 2, 0), l - .088); d.poignee((l / 2 - .022, w / 2 - e / 2 + .017, 1.05), .22, 'laiton', .008, .04, 'Z'); [p.cyl(.008, .07, (-w / 2 + e + .001, w / 2 - e / 2 + .018, z), 'laiton', 10) for z in (.35, 1.05, 1.75)]
    for i in range(4):
        with p.en(R('Z', 90 * i)): p.image(.56, .1232, (0, .4408, 2.245), 'tel', 'imprime_email')
    # l'appareil, sur le fond
    y = -w / 2 + e; p.boite((.44, .030, .72), (0, y - .002, 1.36), 'noyer', .003, 1, 2); p.boite((.25, .13, .36), (0, y + .078, 1.40), 'noir', .014, 3); p.disque(.062, (0, y + .1436, 1.42), 'disque', 'imprime_email', 28); p.tube(cercle(.066, (0, y + .144, 1.42), 32, 'xz'), .006, 'chrome', 6, ferme=True); [p.cyl(.0085, .003, (.046 * cos(a), y + .1455, 1.42 + .046 * sin(a)), 'noir', 10, 'Y') for a in (.5 + .52 * i for i in range(10))]; p.boite((.05, .004, .012), (.06, y + .1435, 1.535), 'chrome', .001); p.boite((.07, .012, .05), (0, y + .146, 1.275), 'chrome', .004)
    p.boite((.030, .05, .02), (-.140, y + .10, 1.50), 'chrome', .004); p.lisse([(-.165, y + .112, 1.565), (-.172, y + .125, 1.52), (-.172, y + .128, 1.42), (-.165, y + .112, 1.355)], .013, 'noir', 10, 5); [p.cyl(.026, .034, (-.158, y + .104, z), 'noir', 16, 'X', b=.006) for z in (1.57, 1.35)]; p.boite((.02, .03, .02), (-.150, y + .108, 1.505), 'chrome', .002)
    p.lisse([(-.166, y + .110, 1.335), (-.17, y + .12, 1.20), (-.10, y + .13, 1.08), (-.02, y + .10, 1.12), (0, y + .08, 1.225)], .0055, 'chrome', 6, 6)
    p.boite((.40, .24, .022), (.14, y + .12, 1.02), 'noyer', .004, 1, 0); p.boite((.21, .16, .045), (.18, y + .10, 1.0535), 'ocre', .003); p.image_sol(.076, .050, (.18, y + .10, 1.0766), ret('n221'), 'imprime_email'); p.cyl(.09, .022, (0, 0, 2.120), 'lampe', 28, b=.004)


@fiche('bac_sable', 'Bac à sable et pelle', (.70, .92, .46), 45, 30, 'atelier', 'commun', VILLAGE, 'rouge', PEINT, conteneur=60)
def _(p, o):
    w, d, h = .70, .44, .58; p.boite((w - .02, d - .02, .012), (0, 0, .056), 'rouge', .001); [p.boite((.012, d, h - .05), (k * (w / 2 - .006), 0, .05 + (h - .05) / 2), 'rouge', .003) for k in (-1, 1)]; [p.boite((w, .012, h - .05), (0, k * (d / 2 - .006), .05 + (h - .05) / 2), 'rouge', .003) for k in (-1, 1)]; [p.boite((.05, d - .06, .05), (k * .28, 0, .0255), 'noir', .003) for k in (-1, 1)]
    p.nappe(lambda u, v: (.337 * (2 * u - 1), .207 * (2 * v - 1), .30 + .035 * sin(u * 5 + 1) * cos(v * 4) + .03 * sin(pi * u) * sin(pi * v)), 14, 10, 'jute')
    c = o.mobile('couvercle', (0, -d / 2 + .004, h + .004), 'X', 80); c.boite((w + .02, d + .02, .016), (0, .004, h + .009), 'rouge', .005, 2); c.poignee((0, d / 2 + .012, h + .009), .14, 'acier'); [p.cyl(.007, .09, (k * .22, -d / 2 - .003, h - .004), 'acier', 10, 'X') for k in (-1, 1)]
    p.facade(.24, .16, .004, (0, d / 2 + .001, .33), 'creme', .01, .001); [p.boite((.16, .001, .014), (0, d / 2 + .0034, .37 - .04 * i), 'rouge', 0) for i in range(3)]
    q = d / 2 + .013; [p.boite((.05, .020, .022), (.27, q - .006, z), 'acier', .002) for z in (.30, .48)]
    p.tube([(.27, q + .012, .22), (.27, q + .012, .86)], .012, 'bois_clair', 10); p.boite((.10, .022, .020), (.27, q + .012, .868), 'bois_clair', .006, 2); p.nappe(lambda u, v: (.27 + .080 * (1 - 2 * u) * (1 - .25 * max(0, .4 - v)), q + .004 + .018 * (2 * u - 1) ** 2, .045 + .19 * v), 8, 4, 'acier', ep=.002)


@fiche('enseigne_gare', 'Panneau de nom de gare', (1.70, 2.20, .10), 24, 70, 'années 30', 'peu commun', VILLAGE, 'fonte', ['fonte', 'vert', 'bleu', 'noyer'])
def _(p, o):
    for k in (-1, 1): p.cyl(.035, 2.10, (k * .74, 0, 1.05), 'fonte', 16); p.boule(.050, (k * .74, 0, 2.145), 'fonte', 16, 10); p.cyl(.050, .04, (k * .74, 0, .02), 'fonte', 16, b=.006)
    p.boite((1.44, .030, .42), (0, 0, 1.78), 'fonte', .004)
    for M_ in (Matrix(), R('Z', 180)):
        with p.en(M_): p.image(1.36, .366, (0, .0158, 1.78), 'ens_gare', 'imprime_email')
    for z in (1.56, 2.00): p.boite((1.44, .046, .030), (0, 0, z), 'fonte', .005, 2)


construit('gare', 'Gare et station-service')
