"""Famille ferme : cour, étable, rucher et cellier."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

CHAMPS = ('bocage', 'plaine', 'steppe', 'mediterranee')
PEINT = ['vert', 'rouge', 'bleu', 'ocre', 'olive', 'creme']
BOISV = ['vieux_bois', 'bois_clair', 'noyer']


def brins(p, f, n, L, m='paille', r=.0022, seg=3, ecart=.5):
    """Brins dressés autour de points tirés par f() -> (point, normale)."""
    g = p.rnd
    for _ in range(n):
        q, d = f(); d = (Vector(d) + Vector((g.uniform(-ecart, ecart), g.uniform(-ecart, ecart), g.uniform(-ecart, ecart)))).normalized(); l = L * g.uniform(.5, 1.2); a = Vector(q); p.tube([a - d * .006, a + d * l * .6, a + d * l + Vector((0, 0, -.12 * l))], [r, r * .8, r * .3], m, seg, bouts=False)


@fiche('bidon_lait', 'Bidon de lait', (.36, .56, .32), 7, 26, 'campagne', 'commun', CHAMPS + ('montagne',), 'alu', ['alu', 'acier', 'creme'], conteneur=20)
def _(p, o):
    p.tour([(0, .012), (.138, .012), (.140, 0), (.150, 0), (.152, .012), (.150, .030), (.150, .335), (.146, .365), (.118, .415), (.094, .440), (.090, .452), (.090, .478), (.098, .486), (.100, .498), (.094, .502), (.086, .500), (.086, .45), (.110, .41), (.142, .36), (.142, .02), (0, .02)], 'alu', 36)
    for z in (.10, .325): p.tour([(.1495, z - .006), (.1545, z - .003), (.1545, z + .003), (.1495, z + .006)], 'alu', 36)
    for k in (-1, 1): p.lisse([(k * .112, 0, .422), (k * .150, 0, .445), (k * .176, 0, .415), (k * .176, 0, .35), (k * .150, 0, .322)], .0068, 'alu', 8, 4)
    p.boite((.040, .024, .012), (0, -.106, .494), 'alu', .003); p.cyl(.0055, .046, (0, -.112, .505), 'alu', 10, 'X')
    q = o.mobile('couvercle', (0, -.112, .505), 'X', 105); q.boite((.026, .022, .006), (0, -.106, .509), 'alu', .002); q.tour([(0, .484), (.078, .484), (.0825, .487), (.0835, .4985), (.106, .5045), (.108, .512), (.102, .520), (.050, .530), (0, .532)], 'alu', 32); q.lisse([(-.045, 0, .528), (-.040, 0, .552), (0, 0, .560), (.040, 0, .552), (.045, 0, .528)], .0055, 'alu', 7, 4)


@fiche('ruche', 'Ruche à hausses', (.56, .92, .60), 27, 85, 'campagne', 'peu commun', CHAMPS + ('montagne', 'foret'), 'creme', ['creme', 'bleu', 'ocre', 'vert', 'blanc'], conteneur=30)
def _(p, o):
    for x in (-.19, .19):
        for y in (-.19, .19): p.boite((.05, .05, .20), (x, y, .10), 'vieux_bois', .004, 1, 2)
    p.boite((.48, .56, .024), (0, .02, .205), 'vieux_bois', .004, 1, 1)
    def corps(q, z, h, m, vide=False):
        for k in (-1, 1): q.boite((.022, .46, h), (k * .209, 0, z + h / 2), m, .003, 1, 1); q.boite((.396, .022, h), (0, k * .219, z + h / 2), m, .003, 1, 0)
        for k in (-1, 1): q.boite((.13, .012, .022), (0, k * .2355, z + h * .66), m, .004, 1, 0)
        for sx in (-1, 1):
            for sy in (-1, 1): q.vis([(sx * .185, sy * .2305 if sy > 0 else -.2325, z + h * f) for f in (.2, .5, .8)], 'acier', .0035, 'Y', .002)
    corps(p, .217, .245, 'creme'); corps(p, .464, .155, 'ocre'); corps(p, .621, .155, 'creme')
    p.boite((.26, .016, .014), (0, .2285, .226), 'noir', .001); p.boite((.30, .055, .010), (0, .262, .2185), 'vieux_bois', .002, 1, 0)
    for i in range(8): p.boite((.022, .410, .125), (-.154 + .044 * i, 0, .700), 'bois_clair', .002, 1, 1); p.boite((.024, .434, .012), (-.154 + .044 * i, 0, .766), 'bois_clair', .002, 1, 1)
    p.boite((.396, .43, .01), (0, 0, .632), 'cire', 0)
    for x in (-.13, .13): p.boite((.034, .046, .012), (x, -.252, .768), 'acier', .002); p.cyl(.0055, .05, (x, -.272, .776), 'acier', 10, 'X')
    q = o.mobile('toit', (0, -.272, .779), 'X', 100); q.boite((.52, .54, .052), (0, 0, .808), 'alu', .006); q.boite((.44, .46, .010), (0, 0, .7790), 'bois_clair', .001, 1, 0)
    with q.en(T(.06, .04, .832), R('Z', 20)): q.boule(.075, (0, 0, .034), 'pierre', 12, 8, (1.25, .95, .60))
    g = p.rnd
    for i in range(9):
        x, y, z = (g.uniform(-.11, .11), .235 + g.uniform(0, .05), .2265) if i < 6 else (g.uniform(-.12, .12), .2315, g.uniform(.26, .34)); p.boule(.0052, (x, y, z), 'ocre', 6, 4, (1.6, .9, .9)); p.boule(.0042, (x + .007, y, z), 'noir', 6, 4)


@fiche('tonneau_bois', 'Tonneau de chêne', (.62, .88, .62), 42, 65, 'campagne', 'commun', CHAMPS + ('delta',), 'bois_clair', ['bois_clair', 'vieux_bois', 'noyer'], surface=True)
def _(p, o):
    n = 20; R_ = lambda z: .245 + .065 * (1 - ((z - .44) / .44) ** 2)
    for i in range(n):
        a0, a1 = 2 * pi * i / n + .008, 2 * pi * (i + 1) / n - .008; e = .0015 * (i % 3); p.nappe(lambda u, v: (lambda a, z: ((R_(z) + e) * cos(a), (R_(z) + e) * sin(a), z))(a0 + (a1 - a0) * u, .88 * v), 2, 8, 'bois_clair', ep=.022)
    for z in (.032, .835):
        for i in range(6): x = -.19 + .076 * i; l = 2 * ((R_(z) - .021) ** 2 - x * x) ** .5; p.boite((.075, l, .018), (x, 0, z), 'bois_clair', .002, 1, 1)
    for z, h in ((.045, .045), (.145, .035), (.27, .035), (.61, .035), (.735, .035), (.835, .045)): p.nappe(lambda u, v: (lambda a, q: ((R_(q) + .0055) * cos(a), (R_(q) + .0055) * sin(a), q))(2 * pi * u, z - h / 2 + h * v), 40, 1, 'rouille', ep=.0045); p.boule(.006, (0, R_(z) + .006, z), 'acier', 8, 5)
    p.tour([(0, .842), (.026, .842), (.024, .866), (0, .868)], 'liege', 14)
    with p.en(T(0, R_(.115) - .012, .115), R('X', -90)): p.tour([(0, 0), (.020, 0), (.017, .04), (.012, .055), (.013, .10), (0, .102)], 'laiton', 14); p.lisse([(0, 0, .09), (0, .008, .112), (0, .035, .118)], .009, 'laiton', 9, 4)
    with p.en(T(0, R_(.115) + .048, .115)): p.cyl(.006, .05, (0, 0, .025), 'laiton', 8); p.boite((.050, .010, .012), (0, 0, .052), 'laiton', .003)
    q = o.lointain()
    Z = [(0, 'bois_clair'), (.07, 'bois_clair'), (.125, 'rouille'), (.165, 'bois_clair'), (.25, 'rouille'), (.29, 'bois_clair'), (.59, 'rouille'), (.63, 'bois_clair'), (.715, 'rouille'), (.755, 'bois_clair'), (.88, None)]
    for (z0, m), (z1, _m) in zip(Z, Z[1:]): q.tour([(R_(z0) + .004, z0), (R_(z1) + .004, z1)], m, 9)
    q.tour([(.25, .85), (0, .85)], 'bois_clair', 9)


@fiche('brouette', 'Brouette de jardin', (.62, .62, 1.42), 14, 48, 'campagne', 'commun', CHAMPS + ('foret', 'montagne'), 'vert', PEINT, conteneur=60)
def _(p, o):
    e = lambda w0, w1, y0, y1, z0, z1, r=.05: [(lambda t: ((w0 if sin(t) < 0 else w1) * max(-1, min(1, 1.25 * cos(t))), (y0 + y1) / 2 + (y1 - y0) / 2 * max(-1, min(1, 1.25 * sin(t))), z0 + (z1 - z0) * (.5 + .5 * sin(t))))(2 * pi * i / 24) for i in range(24)]
    p.loft([e(.175, .15, -.26, .20, .285, .285), e(.24, .22, -.33, .36, .42, .44), e(.285, .27, -.39, .47, .555, .60), e(.292, .277, -.397, .477, .555, .60), e(.280, .264, -.384, .464, .550, .595), e(.235, .215, -.325, .355, .42, .44), e(.170, .145, -.255, .195, .290, .290)], 'vert', True, True)
    p.tube([(x, y, z) for x, y, z in e(.290, .275, -.395, .475, .557, .602)], .0085, 'vert', 8, ferme=True)
    for k in (-1, 1):
        p.lisse([(k * .29, -.80, .60), (k * .275, -.62, .565), (k * .215, -.30, .30), (k * .15, .05, .272), (k * .085, .42, .235), (k * .060, .62, .185)], .0145, 'noir', 9, 5); p.tube([(k * .2935, -.86, .612), (k * .2885, -.76, .595)], .0185, 'caoutchouc', 12)
        p.lisse([(k * .20, -.24, .285), (k * .225, -.27, .10), (k * .22, -.25, .012), (k * .19, -.12, .012), (k * .165, -.02, .275)], .0115, 'noir', 8, 5); p.boite((.028, .012, .055), (k * .062, .615, .185), 'noir', .003)
    p.tube([(-.215, -.255, .13), (.215, -.255, .13)], .0095, 'noir', 7)
    with p.en(T(0, .615, .185), R('Y', 90)): p.tour([(.110, -.030), (.135, -.036), (.165, -.034), (.183, -.016), (.185, 0), (.183, .016), (.165, .034), (.135, .036), (.110, .030), (.110, -.030)], 'caoutchouc', 32); p.tour([(.045, -.012), (.113, -.026), (.113, .026), (.045, .012)], 'rouge', 28); p.tour([(0, -.045), (.022, -.045), (.022, .045), (0, .045)], 'acier', 14); p.tour([(.020, -.015), (.052, -.013), (.052, .013), (.020, .015)], 'rouge', 20); p.tour([(0, -.070), (.009, -.070), (.009, .070), (0, .070)], 'acier', 10)


@fiche('fourche_foin', 'Fourche à foin', (.26, 1.52, .16), 1.6, 15, 'campagne', 'commun', CHAMPS + ('montagne',), 'bois_clair', BOISV, wall=True)
def _(p, o):
    y = .05; p.loft([[(.0155 * k * cos(t), y + .0155 * k * sin(t), z) for t in (2 * pi * j / 12 for j in range(12))] for z, k in ((0, .8), (.02, 1), (.5, .92), (1.0, 1.02), (1.10, 1.0))], 'bois_clair', True, True)
    with p.en(T(0, y, 0)): p.tour([(.0162, 1.02), (.0195, 1.022), (.0175, 1.12), (.011, 1.165), (0, 1.17)], 'acier', 14)
    for i, x in enumerate((-.115, -.040, .040, .115)): p.lisse([(0, y, 1.155), (x * .55, y - .004, 1.185), (x, y - .002, 1.235), (x * 1.02, y + .032, 1.36), (x * .96, y + .020, 1.52)], [.0068 - .0002 * j for j in range(21)], 'acier', 7, 5)


@fiche('rateau_foin', 'Râteau à foin en bois', (.66, 1.62, .13), 1.2, 12, 'campagne', 'commun', CHAMPS + ('montagne',), 'bois_clair', BOISV, wall=True)
def _(p, o):
    p.tube([(0, .025, 0), (0, .025, .9), (0, .025, 1.585)], [.014, .0145, .0125], 'bois_clair', 11); p.boite((.66, .030, .038), (0, .025, 1.592), 'bois_clair', .006, 1, 0)
    for i in range(11): x = -.30 + .06 * i; p.tube([(x, .030, 1.592), (x, .105, 1.586)], [.0062, .0032], 'bois_clair', 7)
    for k in (-1, 1): p.lisse([(0, .025, 1.24), (k * .06, .025, 1.40), (k * .175, .025, 1.585)], .0055, 'bois_clair', 7, 5)


@fiche('botte_paille', 'Botte de paille', (.92, .38, .48), 14, 8, 'campagne', 'commun', CHAMPS, 'foin', ['foin'], surface=True, seat=True, plan=.355)
def _(p, o):
    g = p.rnd; W, D, H = .88, .44, .35; ph = [g.random() * 6 for _ in range(4)]; b = lambda x, z: .010 * sin(13 * x + ph[0]) * sin(17 * z + ph[1]) + .006 * sin(41 * x + ph[2])
    n = 32
    def e(x, k): return [(x, (abs(cos(t)) ** .22 * (1 if cos(t) > 0 else -1)) * (D / 2 + b(x, t)) * k, H / 2 + .004 + (abs(sin(t)) ** .22 * (1 if sin(t) > 0 else -1)) * (H / 2 + b(x + 3, t) * .7) * k) for t in (2 * pi * i / n for i in range(n))]
    X = [-W / 2 + W * i / 14 for i in range(15)]; serre = lambda x: 1 - .055 * sum(math.exp(-((x - q) / .030) ** 2) for q in (-.20, .20))
    p.loft([e(X[0] - .008, .72)] + [e(x, serre(x) * (1 if 0 < i < 14 else .95)) for i, x in enumerate(X)] + [e(X[-1] + .008, .72)], 'foin', True, True)
    for q in (-.20, .20): p.tube([(x, y * 1.02, .004 + (z - .004) * 1.006) for x, y, z in e(q, .952)], .0035, 'corde', 5, ferme=True)
    def f():
        k = g.random()
        if k < .42: return (g.uniform(-W / 2, W / 2), g.uniform(-D / 2, D / 2), H - .004), (0, 0, .35)
        if k < .66: return (g.uniform(-W / 2, W / 2), D / 2 - .008, g.uniform(.03, H - .03)), (0, .5, 0)
        if k < .75: return (g.uniform(-W / 2, W / 2), -D / 2 + .008, g.uniform(.03, H - .03)), (0, -.5, 0)
        s = g.choice((-1, 1)); return (s * (W / 2 - .004), g.uniform(-D / 2, D / 2) * .85, g.uniform(.03, H - .03)), (s * .8, 0, 0)
    brins(p, f, 400, .060, 'foin', .0026, 3, .9)


@fiche('epouvantail', 'Épouvantail', (1.44, 1.86, .40), 9, 30, 'animaux', 'peu commun', CHAMPS, 'orange_tissu', ['orange_tissu', 'velours_vert', 'carreaux', 'toile'])
def _(p, o):
    g = p.rnd; p.tube([(0, 0, 0), (0, 0, 1.62)], .022, 'vieux_bois', 9); p.tube([(-.70, 0, 1.30), (.70, 0, 1.30)], .017, 'vieux_bois', 8)
    n = 24; e = lambda z, w, d, k=0: [(w * cos(t) * (1 + k * sin(5 * t)), d * sin(t) * (1 + k * cos(4 * t)), z + .012 * sin(4 * t) * (k > 0)) for t in (2 * pi * i / n for i in range(n))]
    p.loft([e(.70, .235, .155, .05), e(.78, .215, .140, .04), e(1.0, .195, .125, .03), e(1.2, .205, .115, .02), e(1.34, .165, .085, 0), e(1.385, .070, .060, 0)], 'orange_tissu', True, True)
    for k in (-1, 1):
        m = 16; c = lambda x, r, z, q=0: [(k * x, r * cos(t) * (1 + q * sin(3 * t)), z + r * 1.1 * sin(t)) for t in (2 * pi * i / m for i in range(m))][::k]
        p.loft([c(.10, .080, 1.285), c(.24, .068, 1.285, .04), c(.42, .060, 1.280, .06), c(.56, .062, 1.272, .08)], 'orange_tissu', True, True); p.tube([(k * .545, .064 * cos(t), 1.272 + .068 * sin(t)) for t in (2 * pi * i / 14 for i in range(14))], .006, 'corde', 5, ferme=True)
        brins(p, lambda: ((k * .55, g.uniform(-.04, .04), 1.272 + g.uniform(-.04, .04)), (k * 1.6, 0, -.25)), 34, .11, 'paille', .0028, 3, .45)
        q = lambda z, r, x, q_=0: [(k * x + r * cos(t) * (1 + q_ * sin(4 * t)), r * .9 * sin(t), z) for t in (2 * pi * i / m for i in range(m))]
        p.loft([q(.30, .078, .125, .08), q(.45, .080, .115, .05), q(.62, .092, .100, .03), q(.76, .105, .090)], 'toile', True, True); brins(p, lambda: ((k * .125 + g.uniform(-.05, .05), g.uniform(-.05, .05), .305), (0, 0, -1.6)), 26, .10, 'paille', .0028, 3, .4)
    p.tube([(.213 * cos(t), .141 * sin(t), .80 + .006 * sin(3 * t)) for t in (2 * pi * i / 20 for i in range(20))], .010, 'corde', 6, ferme=True); p.boite((.085, .010, .085), (.09, .124, 1.09), 'carreaux', .002); p.boite((.075, .010, .07), (-.07, .131, .92), 'toile', .002)
    p.boule(.125, (0, 0, 1.51), 'jute', 20, 14, (.95, .92, 1.10)); p.tube([(.060 * cos(t), .058 * sin(t), 1.392) for t in (2 * pi * i / 14 for i in range(14))], .011, 'corde', 6, ferme=True); brins(p, lambda: ((.05 * cos(a := g.random() * 6.28), .05 * sin(a), 1.385), (cos(a) * 1.2, sin(a) * 1.2, -.8)), 30, .08, 'paille', .0026, 3, .4)
    for k in (-1, 1): p.cyl(.017, .010, (k * .042, .108, 1.535), 'noir', 14, 'Y', b=.002)
    p.lisse([(-.052, .098, 1.462), (-.02, .113, 1.448), (.025, .112, 1.448), (.055, .097, 1.466)], .0032, 'noir', 5, 4); [p.tube([(x, .108, 1.440), (x, .112, 1.462)], .0024, 'noir', 4) for x in (-.03, 0, .03)]; p.loft([[(.016 * a * s, y, 1.503 + .014 * b * s) for a, b in ((-1, -1), (1, -1), (0, 1))][::-1] for y, s in ((.105, 1), (.140, .15))], 'orange', True, True)
    with p.en(T(0, -.005, 1.585), R('X', -7), R('Y', 5)): p.tour([(.10, .02), (.24, -.015), (.252, -.010), (.245, -.002), (.128, .030), (.118, .10), (.085, .165), (.03, .180), (0, .176)], 'paille', 28); p.tour([(0, .04), (.10, .03), (.105, .02)], 'paille', 20); p.tour([(.1275, .028), (.1315, .032), (.1265, .064), (.1215, .066)], 'rouge', 26)


@fiche('abreuvoir', 'Abreuvoir de zinc', (.62, .50, 1.40), 24, 40, 'campagne', 'commun', CHAMPS + ('montagne',), 'acier', ['acier', 'alu', 'rouille'])
def _(p, o):
    n = 36; e = lambda z, w, d: [(w * (abs(cos(t)) ** .55) * (1 if cos(t) > 0 else -1), d * (abs(sin(t)) ** .55) * (1 if sin(t) > 0 else -1), z) for t in (2 * pi * i / n for i in range(n))]
    p.loft([e(.012, .245, .635), e(0, .25, .64), e(.004, .262, .652), e(.24, .280, .672), e(.47, .298, .690), e(.473, .291, .683), e(.24, .273, .665), e(.022, .252, .642)], 'acier', True, True); p.tube(e(.474, .2965, .688), .0125, 'acier', 8, ferme=True)
    for z, w, d in ((.15, .2735, .6655), (.31, .2855, .6780)): p.tube(e(z, w, d), .006, 'acier', 6, ferme=True)
    sg = lambda c, k: abs(c) ** .55 * (1 if c > 0 else -1) * k; p.nappe(lambda u, v: (sg(cos(2 * pi * u), .281 * v), sg(sin(2 * pi * u), .672 * v), .375 + .0015 * sin(9 * v + 12 * u) * (v < 1)), n, 5, 'eau')
    for k in (-1, 1): p.lisse([(-.06, k * .684, .40), (-.05, k * .715, .395), (.05, k * .715, .395), (.06, k * .684, .40)], .0065, 'acier', 7, 4)
    p.lisse([(-.285, .30, .372), (-.225, .22, .379), (-.13, .27, .378)], .0055, 'vieux_bois', 6, 4); p.feuille((-.13, .27, .3785), (.8, .6, 0), .055, .030, 'feuille', 'ovale')


@fiche('arrosoir', 'Arrosoir galvanisé', (.22, .40, .60), 1.6, 18, 'campagne', 'commun', CHAMPS + ('delta',), 'acier', ['acier', 'vert', 'bleu', 'cuivre'])
def _(p, o):
    with p.en(T(0, -.10, 0)):
        p.tour([(0, .006), (.096, .006), (.098, 0), (.104, 0), (.105, .006), (.103, .012), (.099, .255), (.101, .262), (.098, .266), (.094, .26), (.097, .016), (0, .012)], 'acier', 32); p.nappe(lambda u, v: ((.098 * cos(pi * u)), .098 * sin(pi * u) * (1 - v), .259 + .030 * sin(pi * v * .5) * sin(pi * u)), 14, 5, 'acier', ep=.0015)
        [p.tour([(.099 + .0035 * (1 - z), z - .004), (.1055, z), (.099, z + .004)], 'acier', 32) for z in (.055, .205)]
        P = courbe([(0, .095, .045), (0, .17, .085), (0, .30, .23), (0, .385, .325)], 6); p.tube(P, [.020 - .009 * i / (len(P) - 1) for i in range(len(P))], 'acier', 12)
        with p.en(T(0, .378, .317), R('X', -48)): p.tour([(.010, 0), (.014, .012), (.046, .058), (.048, .062), (.045, .067), (0, .074)], 'laiton', 24); [p.boule(.0024, (q * cos(t), q * sin(t), .0665 + .0068 * (1 - (q / .045))), 'noir', 5, 3) for q, m in ((.012, 4), (.026, 8), (.038, 12)) for t in (2 * pi * i / m for i in range(m))]
        p.lisse([(0, .088, .262), (0, .06, .345), (0, -.04, .392), (0, -.155, .33), (0, -.175, .20), (0, -.098, .095)], .0085, 'acier', 9, 6); p.tube([(0, .245, .170), (0, .075, .262)], .005, 'acier', 7)


@fiche('echelle_bois', 'Échelle de verger', (.52, 2.15, .10), 8, 30, 'campagne', 'commun', CHAMPS + ('foret',), 'vieux_bois', BOISV, wall=True)
def _(p, o):
    for k in (-1, 1): p.tube([(k * .240, .035, 0), (k * .165, .035, 2.15)], [.026, .021], 'vieux_bois', 9)
    for i in range(7): z = .22 + .285 * i; x = .240 - .075 * z / 2.15; p.tube([(-x - .012, .035, z), (0, .037, z), (x + .012, .035, z)], [.013, .0165, .013], 'vieux_bois', 8)
    [p.lisse([(k * (.240 - .075 * z / 2.15) + (.0265 - .0025 * z) * cos(t) * 1.0, .035 + (.0265 - .0025 * z) * sin(t), z) for t in (2 * pi * j / 8 for j in range(8))], .0035, 'acier', 5, 2, ferme=True) for k in (-1, 1) for z in (.08, 2.06)]
    q = o.lointain(); [q.tube([(k * .240, .035, 0), (k * .165, .035, 2.15)], .024, 'vieux_bois', 4) for k in (-1, 1)]; [q.tube([(-.23 + .075 * z / 2.15, .036, z), (.23 - .075 * z / 2.15, .036, z)], .027, 'vieux_bois', 3) for z in (.22 + .285 * i for i in range(7))]


@fiche('baratte', 'Baratte à beurre', (.34, .98, .34), 9, 44, 'campagne', 'peu commun', CHAMPS + ('montagne',), 'bois_clair', BOISV)
def _(p, o):
    n = 16; R_ = lambda z: .165 - .055 * z / .58
    for i in range(n): a0, a1 = 2 * pi * i / n + .010, 2 * pi * (i + 1) / n - .010; p.nappe(lambda u, v: (lambda a, z: (R_(z) * cos(a), R_(z) * sin(a), z))(a0 + (a1 - a0) * u, .58 * v), 2, 3, 'bois_clair', ep=.016)
    p.tour([(0, .02), (.158, .02), (.158, .035), (0, .035)], 'bois_clair', 24)
    for z in (.06, .30, .52): p.tour([(R_(z - .014) - .001, z - .014), (R_(z - .014) + .0045, z - .013), (R_(z + .014) + .0045, z + .013), (R_(z + .014) - .001, z + .014)], 'laiton' if z == .30 else 'acier', 32)
    p.tour([(0, .56), (.093, .56), (.093, .578), (.118, .580), (.120, .588), (.118, .600), (.040, .606), (.034, .630), (.0, .630)], 'bois_clair', 28); p.tour([(0, .10), (.013, .10), (.0125, .60), (.0135, .95), (.016, .965), (.012, .978), (0, .98)], 'noyer', 12)
    for k in (0, 90):
        with p.en(T(0, 0, .11), R('Z', k)): p.boite((.20, .035, .018), (0, 0, 0), 'bois_clair', .003, 1, 0)
    [p.lisse([(k * .125, 0, .46), (k * .165, 0, .47), (k * .168, 0, .40), (k * .134, 0, .385)], .008, 'bois_clair', 8, 4) for k in (-1, 1)]


@fiche('mangeoire', 'Mangeoire de cour et son grain', (.36, .24, .86), 6, 18, 'campagne', 'commun', CHAMPS, 'vieux_bois', BOISV)
def _(p, o):
    for y in (-.395, .395): p.brut([(x, y + dy, z) for dy in (-.010, .010) for x, z in ((-.17, 0), (-.13, 0), (-.10, .045), (.10, .045), (.13, 0), (.17, 0), (.165, .175), (-.165, .175))], [list(range(8)), list(range(8, 16))[::-1]] + [[(i + 1) % 8, i, i + 8, (i + 1) % 8 + 8] for i in range(8)], 'vieux_bois')
    p.boite((.21, .775, .016), (0, 0, .052), 'vieux_bois', .003, 1, 1)
    for k in (-1, 1):
        with p.en(T(k * .128, 0, .105), R('Y', k * 24)): p.boite((.016, .775, .125), (0, 0, 0), 'vieux_bois', .003, 1, 1)
        p.tube([(k * .10, -.395, .17), (k * .0, -.395, .235)], .008, 'vieux_bois', 6); p.tube([(k * .10, .395, .17), (0, .395, .235)], .008, 'vieux_bois', 6)
    p.tube([(0, -.42, .230), (0, .42, .230)], .013, 'vieux_bois', 10); g = p.rnd
    p.nappe(lambda u, v: (.133 * (2 * u - 1), .385 * (2 * v - 1), .098 + .010 * sin(9 * v + 2) * sin(3 * u) + .012 * (2 * u - 1) ** 2), 6, 14, 'ble')
    for i in range(90): x, y = g.uniform(-.115, .115), g.uniform(-.37, .37); u, v = x / .266 + .5, y / .77 + .5; p.boule(.0052, (x, y, .1005 + .010 * sin(9 * v + 2) * sin(3 * u) + .012 * (2 * u - 1) ** 2), g.choice(('ble', 'foin', 'bois_clair')), 5, 3, (1.3, 1, .8))


@fiche('nichoir', 'Nichoir de verger', (.22, .34, .24), 1.3, 14, 'animaux', 'commun', CHAMPS + ('foret',), 'rouge', PEINT, wall=True)
def _(p, o):
    p.boite((.10, .014, .33), (0, .007, .165), 'vieux_bois', .003, 1, 2); y0 = .014
    p.boite((.150, .150, .012), (0, y0 + .075, .046), 'vieux_bois', .002, 1, 0); [p.boite((.012, .150, .18), (k * .069, y0 + .075, .13), 'rouge', .002, 1, 2) for k in (-1, 1)]; p.boite((.126, .012, .19), (0, y0 + .006, .135), 'vieux_bois', .001, 1, 2)
    F = [(-.075, .040), (.075, .040), (.075, .215), (0, .275), (-.075, .215)]
    with p.en(T(0, y0 + .150, 0), XZ): p.plaque([(-x, z) for x, z in F][::-1], .012, 'rouge', .002, 1)
    p.cyl(.019, .004, (0, y0 + .1625, .165), 'noir', 20, 'Y'); p.tube(cercle(.0195, (0, y0 + .1635, .165), 20, 'xz'), .0035, 'blanc', 6, ferme=True); p.cyl(.0045, .055, (0, y0 + .185, .118), 'bois_clair', 8, 'Y', b=.001)
    for k in (-1, 1):
        with p.en(T(k * .052, y0 + .085, .245), R('Y', k * 38.7)): p.boite((.138, .195, .010), (0, 0, .006), 'vieux_bois', .002, 1, 1); [p.boite((.032, .197, .004), (-.050 + .034 * i, 0, .013 + .001 * (i % 2)), 'vieux_bois', .001, 1, 1) for i in range(4)]
    p.boite((.026, .198, .012), (0, y0 + .085, .290), 'vieux_bois', .003, 1, 1); p.vis([(0, .014, .02), (0, .014, .318)], 'acier', .005)


@fiche('panier_oeufs', 'Panier d’œufs frais', (.30, .27, .24), 1.4, 12, 'campagne', 'commun', CHAMPS, 'noir', ['noir', 'acier', 'rouge'])
def _(p, o):
    f = lambda z: .072 + .062 * (z / .13) ** .7
    for z in (.008, .045, .088, .130): p.tube(cercle(f(z), (0, 0, z), 28), .0028 if z < .13 else .0042, 'noir', 6, ferme=True)
    for i in range(16): a = 2 * pi * i / 16; p.lisse([(f(z) * cos(a), f(z) * sin(a), z) for z in (.008, .045, .088, .130)], .0019, 'noir', 5, 2)
    [p.tube([(-.074 * cos(a), -.074 * sin(a), .008), (.074 * cos(a), .074 * sin(a), .008)], .0019, 'noir', 5) for a in (2 * pi * i / 10 for i in range(5))]
    p.lisse([(-.134, 0, .130), (-.140, 0, .19), (-.08, 0, .258), (0, 0, .270), (.08, 0, .258), (.140, 0, .19), (.134, 0, .130)], .0036, 'noir', 7, 5); p.cyl(.0085, .075, (0, 0, .2695), 'noyer', 10, 'X', b=.002)
    p.nappe(lambda u, v: ((f(.05) - .004) * v * cos(2 * pi * u), (f(.05) - .004) * v * sin(2 * pi * u), .012 + .03 * v ** 2), 20, 3, 'foin'); g = p.rnd
    for x, y, z in [(.066 * cos(a), .066 * sin(a), .058) for a in (2 * pi * i / 7 for i in range(7))] + [(0, 0, .052)] + [(.040 * cos(a), .040 * sin(a), .094) for a in (.3 + 2 * pi * i / 4 for i in range(4))]:
        with p.en(T(x, y, z), R('Z', g.random() * 360), R('X', g.uniform(50, 110))): p.tour([(0, -.0285), (.012, -.026), (.0205, -.014), (.0218, -.002), (.018, .014), (.009, .0265), (0, .0305)], g.choice(('oeuf', 'oeuf_roux', 'oeuf', 'oeuf_roux', 'cire')), 14)
    brins(p, lambda: ((.10 * cos(a := g.random() * 6.28), .10 * sin(a), .055), (cos(a), sin(a), .9)), 34, .05, 'paille', .0014, 3, .7)
    q = o.lointain(); q.tour([(.072, .008), (.106, .045), (.134, .130)], 'noir', 8); q.tour([(.130, .130), (.09, .02), (0, .012)], 'noir', 8); q.tour([(.112, .085), (0, .118)], 'oeuf', 7); q.tube([(-.134, 0, .130), (-.138, 0, .19), (-.08, 0, .258), (.08, 0, .258), (.138, 0, .19), (.134, 0, .130)], .007, 'noir', 3)


@fiche('meule', 'Meule à aiguiser à manivelle', (.52, .82, .74), 38, 70, 'campagne', 'peu commun', CHAMPS + ('foret', 'montagne'), 'pierre', ['pierre'])
def _(p, o):
    for k in (-1, 1):
        for y in (-.30, .30): p.tube([(k * .165, y * 1.12, 0), (k * .105, y * .80, .58)], .026, 'vieux_bois', 4)
        p.boite((.042, .62, .055), (k * .105, 0, .575), 'vieux_bois', .006, 1, 1); p.boite((.046, .07, .045), (k * .105, 0, .620), 'fonte', .006); p.tube([(k * .142, -.29, .22), (k * .142, .29, .22)], .018, 'vieux_bois', 4)
    for y in (-.265, .265): p.boite((.19, .040, .040), (0, y, .565), 'vieux_bois', .005, 1, 0)
    with p.en(T(0, 0, .615), R('Y', 90)): p.tour([(0, -.034), (.196, -.034), (.204, -.028), (.206, .0), (.204, .028), (.196, .034), (0, .034)], 'pierre', 40); p.tour([(0, -.17), (.012, -.17), (.012, .19), (0, .19)], 'acier', 12); [p.tour([(0, z), (.045, z), (.045, z + .010), (0, z + .010)], 'acier', 18) for z in (-.044, .034)]
    p.lisse([(.18, 0, .615), (.198, 0, .615), (.204, .04, .60), (.204, .135, .545)], .0095, 'acier', 8, 4); p.cyl(.013, .085, (.246, .135, .545), 'noyer', 12, 'X', b=.003); p.cyl(.0055, .055, (.215, .135, .545), 'acier', 8, 'X')
    n = 20; e = lambda z, w, d: [(w * cos(t), d * sin(t), z) for t in (2 * pi * i / n for i in range(n))]; p.loft([e(.355, .050, .165), e(.36, .056, .17), e(.445, .072, .205), e(.447, .068, .200), e(.366, .050, .163)], 'acier', True, True); p.nappe(lambda u, v: (.063 * v * cos(2 * pi * u), .19 * v * sin(2 * pi * u), .420), 18, 2, 'eau')
    for k in (-1, 1): p.tube([(k * .070, .0, .444), (k * .102, 0, .56)], .006, 'acier', 6)
    q = o.lointain(); [q.tube([(k * .165, y * 1.12, 0), (k * .105, y * .80, .58)], .028, 'vieux_bois', 3) for k in (-1, 1) for y in (-.30, .30)]; [q.boite((.045, .62, .055), (k * .105, 0, .575), 'vieux_bois', 0) for k in (-1, 1)]
    with q.en(T(0, 0, .615), R('Y', 90)): q.cyl(.204, .068, (0, 0, 0), 'pierre', 8)
    q.boite((.11, .34, .08), (0, 0, .40), 'acier', 0)


@fiche('enclume', 'Enclume sur son billot', (.62, .78, .44), 112, 140, 'atelier', 'rare', CHAMPS + ('canyon', 'montagne'), 'fonte', ['fonte', 'noir', 'acier'], surface=True)
def _(p, o):
    n = 26; g = p.rnd; ph = g.random() * 6; e = lambda z, r: [(r * (1 + .030 * sin(3 * t + ph) + .018 * sin(7 * t)) * cos(t), r * (1 + .030 * sin(3 * t + ph) + .018 * sin(7 * t)) * sin(t), z) for t in (2 * pi * i / n for i in range(n))]
    p.loft([e(0, .205), e(.01, .215), e(.25, .205), e(.485, .202), e(.495, .192)], 'vieux_bois', True, True); [p.tube(e(z, r), .0055, 'rouille', 5, ferme=True) for z, r in ((.09, .2145), (.42, .2065))]
    s = lambda z, w, d: [(w, -d, z), (w, d, z), (-w, d, z), (-w, -d, z)]
    p.loft([s(.494, .150, .092), s(.522, .148, .090), s(.545, .100, .062), s(.585, .078, .046), s(.630, .090, .048), s(.665, .145, .058), s(.735, .150, .060), s(.740, .147, .057)], 'fonte', True, True)
    m = 14; c = lambda x, r, z: [(x, r * cos(t), z + r * .9 * sin(t)) for t in (2 * pi * i / m for i in range(m))]; p.loft([c(.145, .046, .698), c(.20, .043, .702), c(.26, .032, .712), c(.31, .016, .724), c(.330, .004, .730)], 'fonte', True, True); p.loft([[(x, y, z) for y, z in ((-w, z0), (w, z0), (w, .7385), (-w, .7385))] for x, w, z0 in ((-.140, .055, .672), (-.255, .048, .705))][::-1], 'fonte', True, True); p.boite((.016, .016, .003), (-.205, 0, .7385), 'noir', 0)
    for x, y in ((.15, .115), (-.15, .115), (.15, -.115), (-.15, -.115)): p.lisse([(x * .92, y * .72, .520), (x, y * .95, .530), (x * 1.02, y * 1.12, .497)], .007, 'rouille', 6, 3)
    with p.en(T(.02, .0, .755), R('Z', 28)): p.boite((.115, .036, .036), (0, 0, .003), 'acier', .006); p.tube([(0, -.02, .003), (0, .27, .003)], [.011, .0145], 'bois_clair', 9)


@fiche('girouette', 'Girouette au coq', (.56, .72, .44), 3.4, 52, 'campagne', 'peu commun', CHAMPS + ('montagne', 'falaises'), 'noir', ['noir', 'rouille', 'cuivre'], pose='toit')
def _(p, o):
    p.tour([(0, 0), (.055, 0), (.058, .004), (.055, .012), (.020, .020), (.014, .035), (.012, .30), (.010, .56), (0, .565)], 'noir', 16); p.boule(.024, (0, 0, .325), 'laiton', 14, 9)
    p.tube([(-.176, 0, .235), (.176, 0, .235)], .005, 'noir', 6); p.tube([(0, -.195, .235), (0, .195, .235)], .005, 'noir', 6)
    L = {'N': [((-.02, -.025), (-.02, .025)), ((-.02, .025), (.02, -.025)), ((.02, -.025), (.02, .025))], 'E': [((-.016, -.025), (-.016, .025)), ((-.016, .025), (.018, .025)), ((-.016, 0), (.012, 0)), ((-.016, -.025), (.018, -.025))], 'S': [((.017, .022), (-.012, .025)), ((-.012, .025), (-.016, .006)), ((-.016, .006), (.015, -.006)), ((.015, -.006), (.012, -.025)), ((.012, -.025), (-.017, -.022))], 'O': [((-.018, -.025), (-.018, .025)), ((-.018, .025), (.018, .025)), ((.018, .025), (.018, -.025)), ((.018, -.025), (-.018, -.025))]}
    for l, (cx, cy, ax) in {'E': (-.19, 0, 0), 'O': (.19, 0, 0), 'N': (0, -.19, 1), 'S': (0, .19, 1)}.items():
        for (a, b), (c, d) in L[l]: p.tube([(cx - a, cy + .0, .235 + b), (cx - c, cy, .235 + d)], .0048, 'noir', 6)
    with p.en(T(0, -.0025, 0), XZ):
        L_ = lambda q: [(a, b) for a, b, _ in courbe([(x, z, 0) for x, z in q], 3)]
        coq = L_([(-.030, .455), (.030, .455), (.080, .478), (.112, .520), (.122, .565)]) + L_([(.150, .545), (.195, .535), (.235, .550), (.262, .585)]) + L_([(.225, .585), (.255, .610), (.268, .650)]) + L_([(.225, .630), (.240, .670), (.232, .712)]) + L_([(.190, .668), (.185, .705), (.160, .735)]) + L_([(.140, .690), (.105, .640), (.060, .608), (.005, .600), (-.035, .618), (-.065, .655), (-.090, .684), (-.118, .682), (-.138, .668)]) + [(-.172, .656), (-.142, .648)] + L_([(-.146, .630), (-.140, .610), (-.128, .612), (-.128, .632)]) + L_([(-.126, .600), (-.122, .555), (-.098, .505), (-.065, .470)]); p.plaque(coq, .005, 'noir', .001, 1); p.plaque([(-.128, .674), (-.086, .672), (-.070, .690), (-.074, .712), (-.088, .700), (-.094, .726), (-.106, .706), (-.118, .730), (-.124, .704), (-.140, .716)], .005, 'rouge', .001, 1)
    p.tube([(-.23, 0, .440), (.235, 0, .440)], .005, 'noir', 7)
    with p.en(T(0, -.0025, 0), XZ): p.plaque([(-.29, .440), (-.225, .412), (-.225, .468)], .005, 'noir', .001, 1); p.plaque([(.20, .440), (.27, .412), (.255, .440), (.27, .468)], .005, 'noir', .001, 1)
    for x in (-.02, .02): p.tube([(x, 0, .440), (x, 0, .462)], .004, 'noir', 5)


@fiche('pressoir', 'Pressoir à pommes', (.74, 1.26, .74), 135, 190, 'campagne', 'rare', ('bocage', 'mediterranee', 'plaine'), 'vieux_bois', BOISV)
def _(p, o):
    p.tour([(0, .24), (.330, .24), (.345, .245), (.350, .30), (.340, .304), (.332, .27), (0, .262)], 'fonte', 36); p.lisse([(0, .335, .268), (0, .37, .262), (0, .395, .235)], .017, 'fonte', 9, 3)
    for a in (45, 165, 285): t = math.radians(a); p.lisse([(.27 * cos(t), .27 * sin(t), .25), (.315 * cos(t), .315 * sin(t), .15), (.33 * cos(t), .33 * sin(t), .015)], .021, 'fonte', 8, 4); p.boite((.07, .07, .014), (.33 * cos(t), .33 * sin(t), .007), 'fonte', .003)
    for i in range(22): a = 360 * i / 22; t = math.radians(a)
    for i in range(22):
        a = 360 * i / 22
        with p.en(R('Z', a), T(.232, 0, .485)): p.boite((.015, .051, .42), (0, 0, 0), 'vieux_bois', .003, 1, 2)
    for z in (.335, .635): p.tour([(.2395, z - .014), (.2450, z - .013), (.2450, z + .013), (.2395, z + .014)], 'rouille', 40)
    for k in (0, 180):
        with p.en(R('Z', k), T(0, .250, 0)): [p.boite((.045, .022, .040), (0, 0, z), 'fonte', .004) for z in (.335, .635)]; p.cyl(.006, .34, (0, .006, .485), 'acier', 8)
    p.tour([(0, .56), (.215, .56), (.215, .59), (0, .592)], 'vieux_bois', 30); g = p.rnd
    for i in range(16): t = 2 * pi * i / 16; q = .175 if i % 2 else .115; p.boule(.032, (q * cos(t), q * sin(t), .605), 'fruit' if i % 3 else 'olive', 9, 6, (1, 1, .92)); 
    p.boite((.36, .075, .055), (0, 0, .690), 'vieux_bois', .006, 1, 0); p.tour([(0, .69), (.05, .69), (.05, .715), (.040, .725), (.040, .80), (.050, .805), (.050, .83), (0, .83)], 'fonte', 22); p.cyl(.0195, .98, (0, 0, .755), 'acier', 16)
    for i in range(20): z = .84 + .0195 * i; p.tour([(.0190, z), (.0225, z + .005), (.0190, z + .010)], 'acier', 16)
    p.tube([(-.36, 0, .775), (.36, 0, .775)], .0155, 'acier', 10); [p.boule(.022, (k * .36, 0, .775), 'acier', 10, 7) for k in (-1, 1)]


@fiche('joug', 'Joug de grange', (1.10, .30, .16), 11, 46, 'campagne', 'peu commun', CHAMPS, 'noyer', BOISV, wall=True)
def _(p, o):
    h = lambda x: .200 + .040 * cos(x * 11.5) * (1 - min(1, max(0, (abs(x) - .30) / .25)) ** 2); P = [-.55 + 1.1 * i / 30 for i in range(31)]; n = 12
    ep = lambda x: .036 + .012 * abs(sin(x * 5.7)); p.loft([[(x, .062 + (.036 * cos(t)) * (1 if abs(x) < .50 else .92 if abs(x) < .53 else .6), h(x) + ep(x) * sin(t) * (1 if abs(x) < .50 else .92 if abs(x) < .53 else .6)) for t in (2 * pi * j / n for j in range(n))] for x in P], 'noyer', True, True)
    for s in (-1, 1): x = s * .275; p.lisse([(x - .115, .062, h(x - .115)), (x - .118, .070, .10), (x - .055, .075, .012), (x + .055, .075, .012), (x + .118, .070, .10), (x + .115, .062, h(x + .115))], .0105, 'bois_clair', 8, 5); [p.cyl(.015, .012, (x + k * .115, .066, h(x) + (ep(x + .115)) * 1.02 + (h(x + k * .115) - h(x))), 'bois_clair', 10, b=.002) for k in (-1, 1)]
    p.tube(cercle(.034, (0, .072, .160), 16, 'xz'), .0065, 'rouille', 7, ferme=True); p.cyl(.007, .05, (0, .072, .205), 'rouille', 8); p.boite((.10, .080, .012), (0, .062, .295), 'cuir', .003); [p.cyl(.008, .035, (x, .015, h(x)), 'acier', 8, 'Y') for x in (-.42, .42)]


@fiche('ail_tresse', 'Tresse d’ail et piments', (.20, .62, .12), .8, 9, 'campagne', 'commun', CHAMPS, 'ail', ['ail', 'rose'], wall=True)
def _(p, o):
    g = p.rnd; y = .052
    for s in (0, 1, 2): p.lisse([(.014 * sin(z * 42 + s * 2.09), y + .009 * cos(z * 42 + s * 2.09), z) for z in np.linspace(.10, .56, 30)], .0065, 'paille', 5, 2)
    p.lisse([(0, y, .55), (.018, y, .585), (0, y, .615), (-.018, y, .585), (0, y, .55)], .004, 'corde', 6, 4)
    for i in range(15):
        z = .075 + .029 * i; k = (-1, 1, 0)[i % 3]; x, yy = k * .040, y + (.030 if k == 0 else .006); rouge = i % 5 == 4
        if rouge:
            for d in (-.012, .012): p.lisse([(x * .5, y + .012, z + .03), (x + d, yy + .022, z + .005), (x + d * 1.6 + k * .012, yy + .026, z - .040), (x + d * 1.2 + k * .020, yy + .020, z - .070)], [.0065, .009, .0085, .008, .0075, .007, .0065, .006, .0055, .005, .004, .003, .002], 'rouge', 7, 4)
        else:
            with p.en(T(x, yy, z), R('Y', k * -38), R('X', -30 if k == 0 else 0)): r = g.uniform(.024, .029); p.nappe(lambda u, v: (lambda t, q: (r * q * (1 + .07 * abs(cos(3 * t))) * cos(t), r * q * (1 + .07 * abs(cos(3 * t))) * sin(t), r * (-.82 + 2.6 * v ** 1.25)))(2 * pi * u, max(.06, sin(pi * min(1, .02 + v * .98) ** .72) ** .8 + .12 * v)), 12, 8, 'ail'); p.tube([(-r * .2, 0, -r * .8), (-r * .28, 0, -r * 1.0)], .006, 'jute', 5)


construit('ferme', 'Cour de ferme')
