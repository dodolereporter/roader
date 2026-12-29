"""Famille extérieur de véhicule : fanions, figurines, coffres, vélos, glisse et accessoires de toit."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

PEINT = ['rouge', 'bleu', 'vert', 'ocre', 'creme', 'orange', 'noir', 'rose']


@fiche('fanions', 'Guirlande de fanions', (2.0, .32, .03), .2, 9, 'fête', 'commun', ('bocage', 'plages', 'delta'), 'orange_tissu', ['orange_tissu', 'velours_vert', 'rideau', 'carreaux', 'fleuri'], wall=True, pose='carrosserie')
def _(p, o):
    f = lambda t: (-1 + 2 * t, 0, .30 - .11 * 4 * t * (1 - t)); p.tube([f(i / 40) for i in range(41)], .0024, 'corde', 6)
    for i in range(11):
        t = (i + .5) / 11; c = Vector(f(t)); m = ('orange_tissu', 'creme_tissu', 'velours_vert', 'rideau')[i % 4]; r = p.rnd.uniform(-.1, .1)
        p.nappe(lambda u, v: (c.x + (.5 - u) * .135 * (.03 + .97 * v) + r * .1 * (1 - v), .006 * sin(u * 5 + i) * (1 - v) + .012 * (1 - v) * sin(i * 2.2), c.z + .002 - .19 * (1 - v)), 6, 8, m, None, .0012); p.nappe(lambda u, v: (c.x + (.5 - u) * .136, .0045 * cos(pi * v), c.z + .004 - .010 * sin(pi * v)), 6, 3, m, None, .001)


@fiche('drapeau', 'Manche à air rayée', (.22, 1.30, .95), 1.1, 16, 'marin', 'commun', ('falaises', 'plages', 'saline', 'toundra'), 'orange_tissu', ['orange_tissu', 'velours_vert', 'rideau', 'bleu'], pose='toit', anim='vent')
def _(p, o):
    p.tour([(0, 0), (.045, 0), (.048, .005), (.045, .012), (.016, .020), (.014, .05), (0, .05)], 'noir', 24); p.lisse([(0, 0, .02), (0, 0, 1.28)], [.0075, .0070, .0065, .006, .0055, .005], 'alu', 12, 5); p.boule(.012, (0, 0, 1.285), 'laiton', 12, 10); y0 = .04; z0 = 1.13; p.tube(cercle(.095, (0, y0, z0), 32, 'xz'), .0032, 'acier', 7, ferme=True); [p.tube([(0, 0, z0 + s * .11), (0, y0, z0 + s * .095)], .0024, 'acier', 6) for s in (-1, 1)]
    p.nappe(lambda u, v: ((.095 - .048 * v) * cos(2 * pi * u) + .02 * v * sin(v * 5), y0 + .84 * v, z0 + (.095 - .048 * v) * sin(2 * pi * u) - .24 * v ** 1.8 + .018 * sin(v * 11)), 30, 25, lambda u, v: 'orange_tissu' if int(v * 5) % 2 == 0 else 'creme_tissu', None, .0015)


@fiche('figurine_bouquetin', 'Figurine de capot, bouquetin', (.13, .15, .06), .5, 45, 'route', 'rare', ('haute', 'montagne'), 'chrome', ['chrome', 'laiton', 'cuivre', 'noir'], pose='capot')
def _(p, o):
    m = 'chrome'; p.loft([anneau(.10, .045, .02, 0), anneau(.10, .045, .02, .004), anneau(.080, .030, .014, .010), anneau(.06, .02, .009, .012)], m, True, True)
    with p.en(R('Y', 0), T(0, 0, .010)):
        p.lisse([(-.034, 0, .058), (-.020, 0, .062), (.0, 0, .068), (.018, 0, .078), (.028, 0, .092), (.034, 0, .106)], [.010, .0125, .0145, .0152, .0150, .0142, .0138, .0138, .0140, .0142, .0145, .0145, .0140, .0128, .0115, .0100, .0088, .0080, .0074, .0070, .0066, .0064, .0064, .0064, .0066, .0068], m, 18, 5); p.lisse([(.032, 0, .110), (.044, 0, .107), (.056, 0, .098)], [.0082, .0080, .0074, .0062, .0052, .0046, .0036], m, 14, 3)
        for k in (-1, 1): p.lisse([(.032, k * .004, .116), (.024, k * .009, .134), (.004, k * .014, .137), (-.012, k * .016, .122)], [.0040, .0040, .0038, .0036, .0034, .0032, .0030, .0027, .0024, .0021, .0018, .0014, .0010], m, 10, 4); p.lisse([(.028, k * .006, .110), (.020, k * .017, .110)], [.0032, .0010], m, 7, 1); p.lisse([(.016, k * .008, .070), (.036, k * .008, .054), (.036, k * .008, .030)] if k > 0 else [(.016, k * .008, .070), (.030, k * .008, .050), (.024, k * .008, .028)], [.0070, .0062, .0054, .0046, .0040, .0036, .0032, .0030, .0034], m, 10, 4); p.lisse([(-.028, k * .008, .058), (-.030, k * .008, .038), (-.040, k * .008, .024), (-.036 + .006 * k, k * .008, .002)], [.0095, .0088, .0078, .0066, .0056, .0048, .0042, .0038, .0034, .0032, .0032, .0034, .0036], m, 10, 4)
        p.lisse([(-.036, 0, .064), (-.045, 0, .070), (-.048, 0, .066)], [.004, .004, .003, .002, .0012], m, 8, 2); p.lisse([(.052, 0, .096), (.050, 0, .086)], [.0026, .0008], m, 7, 1)


@fiche('figurine_canard', 'Figurine de capot, canard ailé', (.11, .10, .11), .4, 40, 'fête', 'rare', ('delta', 'plages'), 'laiton', ['laiton', 'chrome', 'cuivre', 'ocre'], pose='capot')
def _(p, o):
    m = 'laiton'; p.tour([(0, 0), (.030, 0), (.032, .003), (.024, .008), (.014, .012), (0, .013)], m, 32); p.boule(.024, (0, -.004, .034), m, 26, 18, (.9, 1.35, .82), lambda v: Vector((v.x, v.y, v.z + .55 * max(0, -v.y - .3) ** 1.5))); p.lisse([(0, .016, .040), (0, .024, .052), (0, .024, .064)], [.014, .0125, .0115, .0110, .0110], m, 18, 2); p.boule(.0165, (0, .026, .072), m, 24, 16); p.boule(.0085, (0, .044, .069), m, 16, 10, (1, 1.15, .36)); [p.boule(.0022, (k * .0095, .0385, .0770), 'noir', 8, 6) for k in (-1, 1)]
    for k in (-1, 1):
        for j in range(6): p.feuille((k * .016, .006 - .005 * j, .044 + .002 * j), (k * (1 - .12 * j), -.35 - .22 * j, .50 + .05 * j), .046 - .003 * j, .013, m, 'ovale', -.12, haut=(0, -.4, 1), nu=3, nv=5); p.feuille((k * .016, .0055 - .005 * j, .0432 + .002 * j), (k * (1 - .12 * j), -.35 - .22 * j, .50 + .05 * j), .046 - .003 * j, .013, m, 'ovale', -.12, haut=(0, .4, -1), nu=3, nv=5, creux=-.18)
    p.tube([(.0168 * cos(a), .026 + .0168 * sin(a), .078) for a in (2 * pi * i / 30 for i in range(30))], .0016, m, 6, ferme=True); [p.tube(cercle(.0052, (k * .006, .0405, .083), 14, 'xz'), .0012, m, 5, ferme=True) for k in (-1, 1)]


@fiche('coffre_toit', 'Coffre de toit galbé', (.62, .36, 1.35), 14, 80, 'route', 'commun', ('montagne', 'plages', 'plaine'), 'creme', PEINT + ['noir'], pose='toit', conteneur=40, verbe=('Ouvrir le coffre', 'Fermer le coffre'))
def _(p, o):
    def an(s, z, dy=0, sx=1): return [(x * s * sx, y * s + dy, z) for x, y in ((.31 * (abs(cos(a)) ** .42) * (1 if cos(a) > 0 else -1) * (1 - .16 * max(0, sin(a)) ** 3), .675 * (abs(sin(a)) ** .55) * (1 if sin(a) > 0 else -1)) for a in (2 * pi * i / 56 for i in range(56)))]
    p.loft([an(.90, .045), an(.975, .060), an(1, .10), an(1, .172), an(.965, .172), an(.93, .075)], 'noir', True, True); [p.boite((.56, .04, .030), (0, y, .032), 'alu', .006, 2) for y in (-.36, .36)]; [p.boite((.05, .055, .034), (k * .24, y, .017), 'noir', .006) for k in (-1, 1) for y in (-.36, .36)]
    c = o.contenu('sacs'); [c.oreiller(.22, .32, .13, (k * .118, y, .152), m, 12, plis=1.) for k, y, m in ((-1, .22, 'toile'), (1, .10, 'orange_tissu'), (-1, -.24, 'laine'), (1, -.32, 'velours_vert'))]
    q = o.mobile('couvercle', (-.30, 0, .178), 'Y', -62); q.loft([an(1.004, .1725), an(1.006, .19), an(.985, .25, -.004), an(.92, .305, -.012), an(.78, .340, -.02), an(.50, .356, -.03), an(.18, .360, -.03)], 'creme', False, True); q.loft([an(.16, .350, -.03), an(.76, .330, -.02), an(.965, .25, -.004), an(.985, .1735)], 'noir', True)
    [q.boite((.010, .055, .032), (.300, y, .200), 'noir', .003) for y in (-.30, .30)]; [q.lisse([(x, .34, .309), (x * .92, .0, .345), (x, -.42, .318)], .0035, 'creme', 6, 6) for x in (-.13, .13)]


def roue_velo(p, y, R_=.335, n=28):
    p.tube([(0, y + R_ * cos(a), R_ + R_ * sin(a) + .0) for a in (2 * pi * i / 64 for i in range(64))], .0165, 'caoutchouc', 10, ferme=True); p.tube([(0, y + (R_ - .022) * cos(a), R_ + (R_ - .022) * sin(a)) for a in (2 * pi * i / 64 for i in range(64))], .0105, 'alu', 8, ferme=True); p.cyl(.018, .094, (0, y, R_), 'alu', 18, 'X', b=.004)
    for i in range(n): a = 2 * pi * i / n; b = a + (1 if i % 4 < 2 else -1) * .85; s = 1 if i % 2 else -1; p.tube([(s * .028, y + .017 * cos(b), R_ + .017 * sin(b)), (0, y + (R_ - .028) * cos(a), R_ + (R_ - .028) * sin(a))], .00095, 'chrome', 4)


@fiche('velo', 'Bicyclette de randonnée', (.56, 1.02, 1.72), 13, 110, 'voyageur', 'peu commun', ('bocage', 'plaine', 'delta', 'plages'), 'vert', PEINT, pose='galerie')
def _(p, o):
    R_ = .3515; yr, yf = -.505, .505; [roue_velo(p, y) for y in (yr, yf)]; bb = (0, -.045, .285); st = (0, -.205, .79); ht, hb = (0, .325, .80), (0, .375, .655); T_ = lambda a, b, r, m='vert', s=14: p.tube([a, b], r, m, s)
    T_(bb, st, .0155); T_(bb, hb, .0170); T_(Vector(st).lerp(Vector(bb), .07), Vector(ht).lerp(Vector(hb), .15), .0148); T_(Vector(ht) + Vector((0, -.004, .012)), Vector(hb) + Vector((0, .006, -.014)), .0190); p.cyl(.021, .085, bb, 'vert', 20, 'X')
    for k in (-1, 1): p.lisse([(k * .016, bb[1] - .01, .283), (k * .045, -.22, .305), (k * .052, yr, .335)], .0092, 'vert', 10, 4); p.lisse([(k * .012, st[1] + .01, .755), (k * .042, -.32, .60), (k * .052, yr, .335)], .0078, 'vert', 10, 4); p.lisse([(k * .024, .388, .615), (k * .048, .402, .54), (k * .050, .440, .43), (k * .050, yf, .335)], .0105, 'vert', 10, 5); [p.cyl(.011, .010, (k * .055, y, .335), 'chrome', 6, 'X') for y in (yr, yf)]
    p.lisse([(-.03, .386, .622), (.03, .386, .622)], .013, 'chrome', 12, 1); T_(ht, (0, .300, .875), .0125, 'chrome'); T_((0, .300, .868), (0, .365, .885), .0130, 'chrome'); p.lisse([(-.265, .215, .90), (-.255, .285, .905), (-.17, .345, .895), (0, .365, .885), (.17, .345, .895), (.255, .285, .905), (.265, .215, .90)], .0112, 'chrome', 12, 6); [p.lisse([(k * .264, .235, .902), (k * .267, .165, .897)], .0165, 'cuir', 12, 1) for k in (-1, 1)]; p.boule(.020, (-.12, .330, .918), 'chrome', 16, 10, (1, 1, .7))
    for k in (-1, 1): p.lisse([(k * .235, .312, .890), (k * .245, .33, .870), (k * .262, .25, .868)], .0038, 'chrome', 7, 4); p.lisse([(k * .22, .325, .885), (k * .10, .42, .91), (k * .02, .40, .80), (k * .012, .39, .68)], .0026, 'noir', 6, 6)
    T_(st, (0, -.232, .885), .0128, 'chrome'); p.nappe(lambda u, v: ((.082 * (1 - v) ** 1.5 + .018) * cos(2 * pi * u) * (1 if v < .95 else .8), -.335 + .265 * v, .925 + .020 * sin(2 * pi * u) * (1 - .4 * v) + .018 * (abs(v - .55) * 1.6) ** 2 - (.022 * abs(cos(2 * pi * u)) ** 2 * (1 - v))), 24, 16, 'cuir'); p.cyl(.030, .004, (0, -.334, .926), 'cuir', 16, 'Y'); [p.ressort(.012, .040, 3.5, .0026, (k * .042, -.300, .878), 'chrome') for k in (-1, 1)]
    # pédalier, chaîne et garde-boue
    x = .048; [p.tube([(x, bb[1] + r * cos(a), bb[2] + r * sin(a)) for a in (2 * pi * i / 44 for i in range(44))], e, 'chrome', 6, ferme=True) for r, e in ((.088, .0042), (.060, .0028))]; [p.tube([(x, bb[1], bb[2]), (x, bb[1] + .088 * cos(a), bb[2] + .088 * sin(a))], .0048, 'chrome', 7) for a in (2 * pi * i / 5 for i in range(5))]; p.tube([(x, yr + r * cos(a), .335 + r * sin(a)) for r in (.034,) for a in (2 * pi * i / 24 for i in range(24))], .0055, 'acier', 6, ferme=True); [p.tube([(x, bb[1] - .02, bb[2] + s * .0885), (x, yr, .335 + s * .036)], .0032, 'noir', 5) for s in (-1, 1)]
    p.cyl(.008, .128, bb, 'chrome', 12, 'X'); p.tube([(0, .330, .80), (0, .42, .80)], .006, 'chrome', 8)
    for k, a in ((1, .5), (-1, .5 + pi)): q = (k * .068, bb[1] + .165 * cos(a), bb[2] + .165 * sin(a)); p.tube([(k * .062, bb[1], bb[2]), q], .0085, 'chrome', 10); p.boite((.085, .055, .016), (k * .115, q[1], q[2]), 'noir', .004)
    for y, a0, a1 in ((yr, -15, 150), (yf, 40, 200)):
        def gb(u, v, y=y, a0=a0, a1=a1): a = math.radians(a0 + (a1 - a0) * v); w = -1 + 2 * u; r = .368 - .010 * w * w; return (.026 * w, y - r * cos(a), .3515 + r * sin(a))
        p.nappe(lambda u, v: gb(1 - u, v), 6, 28, 'chrome', None, .001)
    [p.lisse([(k * .055, yr, .345), (k * .062, -.56, .72)], .0040, 'chrome', 7, 1) for k in (-1, 1)]; [p.lisse([(x_, -.30, .725), (x_, -.68, .725)], .0045, 'chrome', 7, 1) for x_ in (-.062, 0, .062)]; [p.lisse([(-.062, y, .725), (.062, y, .725)], .004, 'chrome', 7, 1) for y in (-.32, -.50, -.68)]; p.cyl(.020, .030, (0, .42, .80), 'chrome', 18, 'Y', b=.004); p.cyl(.026, .040, (0, .435, .80), 'chrome', 22, 'Y', b=.006); p.cyl(.022, .003, (0, .456, .80), 'optique', 20, 'Y')
    for k in (-1, 1): p.boite((.075, .28, .24), (k * .101, -.52, .60), 'cuir', .022, 3); p.boite((.080, .285, .06), (k * .102, -.52, .705), 'cuir', .020, 3); [p.boite((.004, .022, .16), (k * .1415, -.52 + d, .64), 'noyer', .001) for d in (-.08, .08)]
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    for y in (yr, yf): q.tube(cercle(.33, (0, y, .3515), 12, 'yz'), .022, 'noir', 3, ferme=True)
    for a, b, r, m in ((bb, st, .021, 'vert'), (bb, hb, .021, 'vert'), ((0, -.19, .75), ht, .021, 'vert'), (bb, (0, yr, .335), .017, 'vert'), ((0, -.19, .75), (0, yr, .335), .017, 'vert'), (ht, (0, yf, .335), .021, 'vert'), ((-.26, .25, .90), (.26, .25, .90), .017, 'chrome')): q.tube([a, b], r, m, 3)
    q.boite((.14, .24, .05), (0, -.24, .915), 'cuir', 0); [q.boite((.075, .28, .26), (k * .101, -.52, .61), 'cuir', 0) for k in (-1, 1)]


def planche_surf(p, L, W, ep, coul, rayures, pivot):
    """Planche debout, face vers +Y."""
    def b(v): t = 2 * v - 1; return W / 2 * max(0, 1 - abs(t + .06) ** 2.5 * (1 if t < 0 else .98)) ** .62 * (1 if t > -.9 else .98)
    def f(u, v, s): x = 2 * u - 1; w = max(.004, b(v)); y = .030 + .085 * max(0, v - .72) ** 2 * 6 + .04 * max(0, .14 - v) * 1.5; return (-s * x * w, y + s * ep / 2 * max(0, 1 - abs(x) ** 3.2) ** .5 * min(1, 9 * min(v, 1 - v) + .12) ** .6, L * v)
    p.nappe(lambda u, v: f(u, v, 1), 24, 44, lambda u, v: rayures(u, v)); p.nappe(lambda u, v: f(u, v, -1), 16, 30, coul); p.tube([Vector(f(.5, v, 1)) + Vector((0, .0004, 0)) for v in (i / 40 for i in range(1, 40))], .0018, 'bois', 5)
    for k, z, h in ((0, .18, .17), (-1, .30, .10), (1, .30, .10)): p.nappe(lambda u, v: (k * W * .30 + (0 if k == 0 else 0) + .0045 * sin(pi * u) * 1, f(.5, .1, -1)[1] + (.018 if k else 0) - h * v, z + h * .85 * (u - .5) * (1 - .55 * v) - h * .45 * v ** 1.6), 8, 8, 'noir', None, .004)


@fiche('surf', 'Planche de surf', (.54, 2.10, .30), 5.5, 75, 'marin', 'peu commun', ('plages', 'falaises'), 'creme', PEINT, pose='galerie')
def _(p, o): planche_surf(p, 2.10, .54, .062, 'creme', lambda u, v: 'orange' if .40 < u < .435 or .565 < u < .60 else 'ocre' if .345 < u < .375 or .625 < u < .655 else ('vert' if v < .16 or .955 < v else 'creme'), 0); p.disque(.075, (0, .0645, 1.38), 'pastille', 'imprime_email', 40); p.lisse([(.0, .050, .10), (.05, .072, .12), (.07, .075, .20), (.02, .078, .24), (-.05, .076, .17), (-.06, .072, .10), (.02, .070, .05)], .0045, 'noir', 7, 6)


@fiche('kayak', 'Kayak de lac', (.62, .36, 3.10), 21, 140, 'voyageur', 'peu commun', ('delta', 'falaises', 'plages', 'montagne'), 'rouge', PEINT, pose='galerie')
def _(p, o):
    n = 40; L = 3.10; w = lambda t: .31 * max(0, 1 - abs(t) ** 2.3) ** .85 + .004; ke = lambda t: .10 * abs(t) ** 3.2; pont = lambda t: .255 + .085 * abs(t) ** 2.6 + .035 * (1 - t * t)
    def coque(u, v): t = 2 * v - 1; a = pi * u; c = cos(a); return (w(t) * (abs(c) ** .75) * (1 if c > 0 else -1), t * L / 2 * (1 - .012 * sin(a)), ke(t) + (.235 + .085 * abs(t) ** 2.6 - ke(t)) * (1 - sin(a) ** .62))
    p.nappe(lambda u, v: coque(1 - u, v), 24, n, 'rouge')
    def dessus(u, v): t = 2 * v - 1; x = 2 * u - 1; return (w(t) * x, t * L / 2, .235 + .085 * abs(t) ** 2.6 + .050 * (1 - x * x) * (1 - .5 * t * t) * (w(t) / .31))
    dans = lambda x, y: (x / .215) ** 2 + ((y + .06) / .42) ** 2 < 1
    P = [[Vector(dessus(i / 24, j / 60)) for i in range(25)] for j in range(61)]; V = [q for l in P for q in l]; F = [[j * 25 + i, j * 25 + i + 1, (j + 1) * 25 + i + 1, (j + 1) * 25 + i] for j in range(60) for i in range(24) if not dans(sum(P[j + a][i + b].x for a in (0, 1) for b in (0, 1)) / 4, sum(P[j + a][i + b].y for a in (0, 1) for b in (0, 1)) / 4)]; p.brut(V, F, 'creme')
    zo = lambda a: dessus(.5 + .5 * .222 * cos(a) / w((-.06 + .43 * sin(a)) / (L / 2)), .5 + (-.06 + .43 * sin(a)) / L)[2]; bord = [(.224 * cos(a), -.06 + .432 * sin(a), zo(a) + .010) for a in (2 * pi * i / 56 for i in range(56))]; p.tube(bord, .0170, 'noir', 10, ferme=True); p.loft([[(x, y, z - .004) for x, y, z in bord], [(x * .98, y, z - .06) for x, y, z in bord], [(x * .85, y * .96, .085) for x, y, z in bord]][::1], 'noir', haut=True)
    p.tube([tuple(Vector(dessus(0, v)) + Vector((0, 0, .001))) for v in (i / 50 for i in range(51))], .0085, 'noir', 8); p.tube([tuple(Vector(dessus(1, v)) + Vector((0, 0, .001))) for v in (i / 50 for i in range(51))], .0085, 'noir', 8)
    p.coussin((.34, .32, .06), (0, -.14, .125), 'noir', .025, .012, (4, 4)); 
    with p.en(T(0, -.34, .235), R('X', 72)): p.coussin((.32, .20, .05), (0, 0, 0), 'noir', .022, .010, (4, 3))
    for y in (.85, -.95): p.nappe(lambda u, v: (.095 * v * cos(2 * pi * u), y + .125 * v * sin(2 * pi * u), dessus(.5, .5 + y / L)[2] + .014 - .010 * v ** 6 - .010 * (v * cos(2 * pi * u)) ** 2), 32, 6, 'noir')
    for s in (-1, 1):
        for y0, y1 in ((.52, .70), (.70, .52)): p.lisse([(-.17, s * y0 - (0 if s > 0 else .1), .285), (0, s * (y0 + y1) / 2 - (0 if s > 0 else .1), .297), (.17, s * y1 - (0 if s > 0 else .1), .285)], .0035, 'orange_tissu', 6, 4)
        p.lisse([(-.035, s * 1.47, .322), (-.03, s * 1.50, .348), (.03, s * 1.50, .348), (.035, s * 1.47, .322)], .0055, 'noir', 7, 3)


@fiche('pagaie', 'Pagaie double', (.20, .10, 2.10), 1.1, 22, 'voyageur', 'commun', ('delta', 'plages'), 'bois_clair', ['bois_clair', 'noyer', 'rouge', 'ocre'])
def _(p, o):
    p.tube([(0, -.70, .05), (0, .70, .05)], .0145, 'bois_clair', 14); [p.cyl(.0185, .012, (0, y, .05), 'noir', 16, 'Y', b=.002) for y in (-.64, .64)]; p.cyl(.0165, .05, (0, 0, .05), 'laiton', 16, 'Y')
    for s in (-1, 1): p.nappe(lambda u, v: (s * (2 * u - 1) * .092 * max(.0, sin(pi * (.10 + .84 * v))) ** .55 * 1.0, s * (.66 + .39 * v), .050 + .020 * (2 * u - 1) ** 2 + .010 * v), 12, 18, lambda u, v: 'orange' if v > .78 else 'bois_clair', None, .008); p.lisse([(0, s * .68, .052), (0, s * .84, .055), (0, s * .96, .058)], [.0145, .013, .011, .009, .007, .005, .003], 'bois_clair', 10, 3)


@fiche('skis', 'Paire de skis de bois', (.24, 1.85, .16), 5, 48, 'refuge', 'peu commun', ('haute', 'montagne', 'toundra'), 'noyer', ['noyer', 'bois_clair', 'rouge', 'bleu', 'vert'], wall=True, lot=True)
def _(p, o):
    for k in (-1, 1):
        with p.en(T(k * .062, 0, 0), R('Y', k * 1.2)):
            def f(u, v): sp = max(0, v - .86) / .14; w = .040 * (1 - .20 * sin(pi * min(1, v * 1.1))) * (1 if v < .93 else math.sqrt(max(.02, 1 - ((v - .93) / .071) ** 2))); return ((.5 - u) * 2 * w, -.045 + .105 * sp ** 1.8, 1.85 * v)
            p.nappe(f, 6, 48, lambda u, v: 'rouge' if .80 < v < .815 or .83 < v < .845 else 'noyer', None, .010); p.boite((.062, .018, .055), (0, -.030, .82), 'acier', .004); p.nappe(lambda u, v: (.036 * cos(pi * u) * 1.05, -.036 + .052 * sin(pi * u), .80 + .040 * v), 12, 2, 'cuir', None, .003); p.lisse([(.034, -.03, .80), (.036, -.01, .70), (0, .012, .665), (-.036, -.01, .70), (-.034, -.03, .80)], .0035, 'acier', 7, 5); p.boite((.055, .010, .07), (0, -.041, .69), 'caoutchouc', .003)
        with p.en(T(k * .108, .022, 0), R('Y', -k * 1.0)): p.tube([(0, 0, .0), (0, 0, 1.28)], [.0062, .0085], 'bois_clair', 10); p.tube([(0, 0, 1.16), (0, 0, 1.29)], .0135, 'cuir', 12); p.tube(cercle(.048, (0, 0, .09), 26), .0038, 'bois', 7, ferme=True); [p.tube([(.048 * cos(a), .048 * sin(a), .09), (-.048 * cos(a), -.048 * sin(a), .09)], .0022, 'cuir', 5) for a in (.6, .6 + pi / 2)]; p.lisse([(0, 0, 1.27), (.03, .012, 1.20), (.028, .018, 1.10), (0, .008, 1.17)], .0028, 'cuir', 6, 5)


@fiche('rampe_phares', 'Barre de quatre longues-portées', (1.10, .22, .15), 6, 85, 'route', 'peu commun', ('foret', 'toundra', 'haute', 'canyon'), 'noir', ['noir', 'chrome', 'creme', 'ocre'], pose='toit', light=dict(color='#fff0cc', power=2.2, faisceau=True))
def _(p, o):
    p.lisse([(-.54, -.02, .045), (.54, -.02, .045)], .017, 'noir', 14, 1); [p.boule(.019, (k * .54, -.02, .045), 'noir', 14, 10) for k in (-1, 1)]; [p.boite((.05, .06, .045), (k * .40, -.02, .020), 'noir', .006, 2) for k in (-1, 1)]
    for i in range(4):
        x = -.405 + .27 * i; [p.lisse([(x + k * .012, -.02, .055), (x + k * .085, -.015, .075), (x + k * .102, -.015, .125)], .006, 'acier', 8, 3) for k in (-1, 1)]
        with p.en(T(x, -.015, .125), R('X', -90)): p.tour([(0, -.050), (.035, -.048), (.070, -.026), (.092, .005), (.095, .028), (.098, .030), (.098, .042), (.090, .045)], ['noir'] * 5 + ['chrome'] * 2, 40); p.tour([(.091, .038), (.055, .050), (0, .056)], 'verre', 36); p.tour([(.088, .034), (.055, .010), (.020, -.010), (0, -.012)][::-1], 'chrome', 32); p.boule(.013, (0, 0, .010), 'lampe', 12, 8); [p.boite((.176 if j == 1 else .158, .0028, .004), (0, (j - 1) * .040, .058), 'noir', .001) for j in range(3)]; [p.boite((.004, .0028, .018), (k_ * (.086 if j == 1 else .077), (j - 1) * .040, .051), 'noir', 0) for j in range(3) for k_ in (-1, 1)]
        p.lisse([(x, -.060, .115), (x + .02, -.075, .080), (x + .01, -.03, .050)], .0042, 'noir', 6, 4)


@fiche('moulinet', 'Petite éolienne de galerie', (.40, .78, .36), 3.4, 70, 'voyageur', 'rare', ('falaises', 'saline', 'toundra', 'steppe'), 'creme', PEINT, pose='toit', anim='vent')
def _(p, o):
    p.tour([(0, 0), (.055, 0), (.058, .006), (.050, .014), (.020, .024), (.017, .05), (0, .05)], 'noir', 28); p.tube([(0, 0, .03), (0, 0, .55)], [.014, .011], 'alu', 16); [p.tube([(.045 * cos(a), .045 * sin(a), .012), (0, 0, .20)], .0042, 'alu', 8) for a in (pi / 2, pi / 2 + 2.09, pi / 2 - 2.09)]
    with p.en(T(0, 0, .585), R('X', -90)): p.tour([(0, -.10), (.014, -.10), (.030, -.05), (.036, .0), (.034, .06), (0, .06)], 'creme', 28)
    p.nappe(lambda u, v: (.0, -.09 - .11 * u, .585 + (.026 + .050 * u) * (2 * v - 1)), 4, 4, 'orange', None, .0025); q = o.mobile('helice', (0, .075, .585), 'Y', 360)
    with q.en(T(0, .065, .585), R('X', -90)): q.tour([(0, 0), (.024, 0), (.024, .015), (.014, .034), (0, .042)], 'orange', 24)
    for i in range(6):
        with q.en(T(0, .075, .585), R('Y', 60 * i)): q.nappe(lambda u, v: ((u - .5) * (.052 - .022 * v), .018 * (u - .5) * (1.6 - v), .018 + .172 * v), 5, 10, lambda u, v: 'orange' if v > .8 else 'creme', None, .002)


@fiche('panneau_solaire', 'Panneau solaire pliant', (.72, .12, .95), 8.5, 95, 'route', 'peu commun', ('dunes', 'canyon', 'saline', 'mediterranee'), 'alu', None, pose='toit', energie=100, verbe=('Orienter le panneau', 'Coucher le panneau'))
def _(p, o):
    [p.boite((.03, .90, .025), (k * .30, 0, .0125), 'alu', .003) for k in (-1, 1)]; q = o.mobile('panneau', (0, -.46, .035), 'X', 32); q.boite((.72, .95, .030), (0, 0, .065), 'alu', .004); q.boite((.680, .910, .004), (0, 0, .0805), 'cadran', 0)
    for i in range(6):
        for j in range(8): c = (-.2750 + .110 * i, -.3885 + .111 * j, .0828); q.brut([(c[0] + a * .0525, c[1] + b * .053, c[2]) for a, b in ((-.82, -1), (.82, -1), (1, -.82), (1, .82), (.82, 1), (-.82, 1), (-1, .82), (-1, -.82))], [list(range(8))], 'cellule'); [q.boite((.0014, .104, .0004), (c[0] + d, c[1], .0831), 'alu', 0) for d in (-.026, .026)]
    [p.boite((.05, .05, .035), (k * .30, -.45, .035), 'noir', .005) for k in (-1, 1)]; p.lisse([(.10, -.40, .045), (.12, -.47, .03), (.05, -.475, .012)], .005, 'noir', 7, 4)
    b = o.mobile('bequille', (0, .30, .028), 'X', -70); [b.boite((.014, .42, .008), (k * .25, .09, .028), 'alu', .002) for k in (-1, 1)]; b.cyl(.004, .60, (0, .30, .028), 'acier', 10, 'X')


@fiche('klaxon_poire', 'Trompe à poire', (.13, .16, .40), .7, 32, 'fête', 'peu commun', ('bocage', 'plaine'), 'laiton', ['laiton', 'chrome', 'cuivre'], pose='carrosserie', son='pouet')
def _(p, o):
    o.monte('avertisseur'); P = [(0, -.10, .06), (0, -.02, .06), (.0, .06, .062), (.012, .10, .095), (.0, .06, .125), (-.012, .02, .095), (0, .06, .066), (0, .12, .068)]; p.lisse(P, .0085, 'laiton', 14, 7)
    with p.en(T(0, .11, .068), R('X', -88)): p.tour([(.0085, 0), (.012, .03), (.022, .06), (.044, .082), (.064, .092), (.066, .094), (.063, .094), (.040, .080), (.018, .058), (.007, .02)], 'laiton', 40)
    p.boule(.040, (0, -.155, .060), 'caoutchouc', 28, 18, (1, 1.28, 1), lambda v: Vector((v.x * (1 + .012 * cos(6 * math.atan2(v.z, v.x))), v.y, v.z * (1 + .012 * cos(6 * math.atan2(v.z, v.x)))))); p.cyl(.014, .025, (0, -.105, .06), 'laiton', 20, 'Y', b=.003); p.boite((.030, .05, .010), (0, -.04, .005), 'laiton', .003); p.tube([(0, -.04, .008), (0, -.04, .055)], .006, 'laiton', 10); p.tube(cercle(.0105, (0, -.04, .060), 18, 'xz'), .0035, 'laiton', 7, ferme=True); p.vis([(k * .009, -.04, .0105) for k in (-1, 1)], 'acier', .0035, 'Z')


@fiche('sac_toit', 'Grand sac de toile sanglé', (.85, .34, .48), 9, 34, 'voyageur', 'commun', ('montagne', 'foret', 'steppe', 'canyon'), 'toile', ['toile', 'velours_vert', 'orange_tissu', 'cuir'], pose='galerie', conteneur=30)
def _(p, o):
    def f(u, v):
        a = 2 * pi * u; t = 2 * v - 1; k = (1 - max(0, (abs(t) - .84) / .16) ** 2.4 * .5) * (1 - .05 * sum(math.exp(-((t - s) / .05) ** 2) for s in (-.42, .42))); c, s = cos(a), sin(a); e = .72; X = abs(c) ** e * (1 if c > 0 else -1); Z = abs(s) ** e * (1 if s > 0 else -1); r = k * (1 + .022 * sin(5 * a + 7 * t) + .014 * sin(17 * t + 3 * a)); return (.415 * t, .225 * X * r, .155 + max(-.153, .155 * Z * r))
    p.nappe(lambda u, v: f(1 - u, v), 56, 56, 'toile')
    for k in (0, 1): p.nappe(lambda u, v: (lambda e, c: tuple(c + (e - c) * v + Vector(((2 * k - 1) * .012 * (1 - v * v), 0, 0))))(Vector(f((1 - u) if k else u, k)), Vector((.415 * (2 * k - 1), 0, .155))), 56, 6, 'toile')
    for t in (-.42, .42):
        S_ = [Vector(f(u, .5 + t / 2)) for u in (i / 48 for i in range(48))]; c = Vector((.415 * t, 0, .155)); p.nappe(lambda u, v: tuple(c + (S_[round(-u * 48) % 48] - c) * 1.012 + Vector(((v - .5) * .038, 0, 0))), 48, 1, 'cuir', None, -.004); p.boite((.05, .010, .045), (.415 * t, .222, .175), 'laiton', .004); p.boite((.034, .012, .028), (.415 * t, .222, .175), 'cuir', .002)
        p.lisse([(.415 * t - .0, .05, .300), (.415 * t * .75, .03, .335), (0, .0, .340), (-.0 + .0 * t, 0, .340)][:3], .009, 'cuir', 8, 5)
    p.tube([tuple(Vector(f(.27, .10 + .80 * i / 40)) + Vector((0, 0, .001))) for i in range(41)], .0036, 'laiton', 7); p.disque(.055, (0, .2285, .165), 'pastille', 'imprime_tissu', 30)


construit('exterieur', 'Extérieur de véhicule')
