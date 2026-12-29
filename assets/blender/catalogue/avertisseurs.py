"""Avertisseurs à monter à la place de celui d'origine : deux tons, corne de laiton à moteur, trompes d'air, klaxon à musique, corne de locomotive. Pavillons vers l'avant (Y+)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

K = dict(chez='conduite', pose='carrosserie', son='pouet')


def pavillon(p, c, L, r, m, gorge=.010, seg=40, ep=.0016):
    """Pavillon évasé, creux, de la gorge (en c) vers l'avant : exponentiel comme un vrai, bord roulé."""
    n = 16; R = lambda t: gorge + (r - gorge) * (math.exp(3.1 * t) - 1) / (math.exp(3.1) - 1); ext = [(R(i / n), L * i / n) for i in range(n + 1)]; b = .0030
    prof = [(gorge * .6, 0)] + ext + [(r + b * .8, L - b * .3), (r + b, L + b * .6), (r + b * .3, L + b * 1.3)] + [(R(i / n) - ep, L * i / n + (b if i == n else 0)) for i in range(n, 1, -1)] + [(0, L * .10)]
    with p.en(T(*c), R_('X', -90)): p.tour(prof, m, seg)


R_ = R  # la rotation de formes.py, masquée par le rayon ci-dessus


def patte(p, x, y, h, m='acier'):
    """Équerre vissée sous l'avertisseur."""
    p.boite((.034, .060, .004), (x, y, .002), m, .0012); p.boite((.030, .004, h), (x, y - .012, h / 2 + .002), m, .0012); p.vis([(x, y + .014, .0045)], 'acier', .006, 'Z')


@fiche('klaxon_deux_tons', 'Avertisseur deux tons', (.27, .125, .115), .9, 58, 'route', 'peu commun', ('plaine', 'steppe', 'mediterranee', 'bocage'), 'rouge', ['rouge', 'noir', 'creme', 'bleu'], **K)
def _(p, o):
    o.monte('avertisseur'); p.boite((.17, .020, .004), (0, -.030, .070), 'acier', .001); patte(p, 0, -.030, .066)
    for s, r in ((-1, .052), (1, .046)):
        x = s * .076; z = .070
        # coquille d'escargot : le conduit s'enroule d'un tour en s'élargissant, puis s'ouvre vers l'avant
        n = 40; pts = []; ra = []
        for i in range(n + 1):
            t = i / n; a = math.radians(-60 + 395 * t); q = r * (.40 + .42 * t); pts.append((x + s * q * cos(a), -.004 + .022 * t, z + q * sin(a))); ra.append(.008 + .0125 * t)
        p.tube(pts, ra, 'rouge', 18); fin = Vector(pts[-1]); pavillon(p, (fin.x, fin.y - .004, fin.z), .034, .029, 'rouge', .019, 32)
        with p.en(T(x, -.030, z), R_('X', -90)): p.tour([(0, 0), (r * .86, 0), (r * .92, .004), (r * .92, .010), (r * .80, .016), (r * .55, .022), (0, .024)], 'rouge', 40); p.tour([(0, -.006), (.012, -.006), (.014, -.002), (.014, .001)], 'acier', 20)
        p.vis([(x + r * .84 * cos(a), -.0315, z + r * .84 * sin(a)) for a in (math.radians(60 * k + 30) for k in range(6))], 'acier', .0035, 'Y'); p.boite((.008, .012, .003), (x, -.040, z - .012), 'laiton', .0005); p.lisse([(x, -.044, z - .012), (x * .7, -.052, z - .030), (x * .3, -.046, .040), (0, -.036, .020)], .0022, 'noir', 7, 5)


@fiche('klaxon_ancien', 'Corne électrique ancienne', (.135, .19, .33), 2.6, 96, 'atelier', 'rare', ('bocage', 'canyon', 'steppe', 'plaine'), 'laiton', ['laiton', 'chrome', 'noir', 'cuivre'], **K)
def _(p, o):
    o.monte('avertisseur'); z = .115; pavillon(p, (0, -.030, z), .20, .064, 'laiton', .013, 48, .002)
    # tambour de la membrane, moteur derrière, molette de réglage
    with p.en(T(0, -.066, z), R_('X', -90)): p.tour([(0, 0), (.046, 0), (.050, .004), (.050, .012), (.046, .014), (.046, .020), (.050, .022), (.050, .030), (.044, .036), (.020, .042), (.014, .050)], 'laiton', 48)
    p.vis([(.0475 * cos(a), -.0675, z + .0475 * sin(a)) for a in (math.radians(45 * k) for k in range(8))], 'acier', .0032, 'Y')
    with p.en(T(0, -.150, z), R_('X', -90)): p.tour([(0, 0), (.018, 0), (.030, .006), (.034, .016), (.034, .074), (.030, .082), (.024, .086)], 'noir', 40); p.tour([(0, -.014), (.007, -.014), (.008, -.010), (.008, .001)], 'laiton', 20)
    [p.tube(cercle(.0345, (0, y, z), 40, 'xz'), .0016, 'laiton', 6, ferme=True) for y in (-.128, -.084)]; p.boite((.030, .046, .010), (0, -.108, z - .039), 'laiton', .002); p.boite((.022, .030, z - .044), (0, -.108, (z - .044) / 2 + .002), 'laiton', .003); p.boite((.060, .056, .006), (0, -.108, .003), 'laiton', .0015); p.vis([(s * .022, -.108, .0065) for s in (-1, 1)], 'acier', .005, 'Z')
    p.boite((.024, .012, .0012), (0, -.106, z + .0345), 'pastille' if False else 'laiton', .0003); p.lisse([(.020, -.140, z - .020), (.030, -.152, z - .050), (.024, -.140, .030), (.018, -.128, .008)], .0028, 'noir', 8, 5)


def trompes(p, l, m, z, y0, gorge=.011):
    """Trompes d'air : (x, longueur, rayon). Chacune a sa chambre à membrane derrière."""
    for x, L, r in l:
        pavillon(p, (x, y0, z), L, r, m, gorge, 44, .0018)
        with p.en(T(x, y0 - .044, z), R_('X', -90)): p.tour([(0, 0), (.022, 0), (.030, .004), (.033, .009), (.033, .017), (.036, .018), (.036, .024), (.033, .025), (.030, .033), (.016, .040), (gorge + .002, .050)], m, 40); p.tour([(0, -.006), (.008, -.006), (.009, -.002), (.009, .001)], 'laiton', 6)
        p.vis([(x + .0345 * cos(a), y0 - .0265, z + .0345 * sin(a)) for a in (math.radians(60 * k) for k in range(6))], 'acier', .0028, 'Y')
        yy = y0 + L * .60; rr = gorge + (r - gorge) * (math.exp(3.1 * .60) - 1) / (math.exp(3.1) - 1) + .0015; p.tube(cercle(rr, (x, yy, z), 32, 'xz'), .0022, 'acier', 6, ferme=True); h = z - rr; p.boite((.014, .010, h), (x, yy, h / 2), 'acier', .0015); p.boite((.044, .030, .005), (x, yy, .0025), 'acier', .001); p.vis([(x + s * .015, yy, .0055) for s in (-1, 1)], 'acier', .0045, 'Z')


@fiche('corne_camion', 'Trompes d’air de camion', (.24, .125, .64), 3.6, 145, 'route', 'rare', ('steppe', 'plaine', 'canyon', 'montagne'), 'chrome', ['chrome', 'laiton', 'rouge', 'noir'], **K)
def _(p, o):
    o.monte('avertisseur'); trompes(p, [(-.062, .55, .056), (.062, .43, .050)], 'chrome', .066, -.24)
    p.lisse([(-.062, -.292, .066), (-.050, -.306, .060), (0, -.310, .050), (.050, -.306, .060), (.062, -.292, .066)], .0045, 'cuivre', 10, 6); p.lisse([(0, -.310, .050), (0, -.316, .030), (0, -.300, .008)], .0045, 'cuivre', 10, 5)
    for x in (-.062, .062): p.boite((.040, .034, .005), (x, -.230, .0025), 'acier', .001); p.boite((.014, .010, .034), (x, -.230, .019), 'acier', .0015)


@fiche('klaxon_musique', 'Klaxon à musique', (.36, .13, .36), 3.2, 210, 'fête', 'épique', ('mediterranee', 'delta', 'plages'), 'rouge', ['rouge', 'chrome', 'laiton', 'bleu'], **K)
def _(p, o):
    o.monte('avertisseur'); trompes(p, [(-.135, .27, .037), (-.045, .235, .035), (.045, .20, .033), (.135, .17, .031)], 'rouge', .056, -.10, .009)
    p.boite((.33, .024, .006), (0, -.128, .012), 'acier', .0015); [p.boite((.012, .008, .036), (x, -.128, .032), 'acier', .001) for x in (-.135, -.045, .045, .135)]
    # compresseur couché derrière, sa rampe d'air et ses quatre tuyaux
    with p.en(T(-.06, -.190, .046), R_('Y', 90)): p.tour([(0, 0), (.026, 0), (.031, .005), (.031, .080), (.034, .082), (.034, .110), (.028, .118), (0, .118)], 'noir', 36)
    [p.tube(cercle(.0318, (-.06 + .012 * k, -.190, .046), 32, 'yz'), .0014, 'alu', 5, ferme=True) for k in range(1, 6)]; p.boite((.10, .050, .010), (-.005, -.190, .008), 'acier', .002); p.cyl(.007, .28, (0, -.168, .092), 'laiton', 16, 'X')
    for x in (-.135, -.045, .045, .135): p.lisse([(x * .92, -.168, .092), (x, -.166, .082), (x, -.160, .064), (x, -.146, .056)], .0036, 'caoutchouc', 9, 5)
    p.lisse([(.045, -.190, .062), (.060, -.186, .086), (.050, -.168, .092)], .0040, 'caoutchouc', 9, 5)


@fiche('corne_locomotive', 'Corne de locomotive', (.42, .27, .50), 11.5, 390, 'atelier', 'légendaire', ('montagne', 'haute', 'steppe', 'toundra'), 'laiton', ['laiton', 'rouge', 'chrome', 'fonte'], **K)
def _(p, o):
    o.monte('avertisseur'); B = [(0, .185, .41, .066), (-.125, .165, .34, .058), (.125, .165, .30, .054), (-.075, .062, .24, .050), (.075, .062, .20, .046)]
    p.boite((.30, .046, .046), (0, -.150, .120), 'fonte', .010, 3); p.boite((.046, .046, .17), (0, -.150, .120), 'fonte', .010, 3); p.boite((.17, .10, .012), (0, -.150, .006), 'fonte', .003); p.boite((.050, .040, .050), (0, -.150, .034), 'fonte', .006); p.vis([(a * .066, -.150 + b * .034, .013) for a in (-1, 1) for b in (-1, 1)], 'acier', .008, 'Z')
    for x, z, L, r in B:
        cx, cz = max(-.12, min(.12, x)), max(.05, min(.19, z)); p.lisse([(cx * .8, -.150, .120 + (cz - .120) * .7), (x, -.140, z), (x, -.112, z)], .017, 'fonte', 16, 5); pavillon(p, (x, -.078, z), L, r, 'laiton', .017, 44, .0026)
        with p.en(T(x, -.118, z), R_('X', -90)): p.tour([(0, 0), (.026, 0), (.034, .005), (.036, .011), (.036, .020), (.039, .021), (.039, .029), (.034, .031), (.026, .038), (.020, .044)], 'laiton', 40)
        p.vis([(x + .0365 * cos(a), -.0975, z + .0365 * sin(a)) for a in (math.radians(60 * k + 30) for k in range(6))], 'acier', .0032, 'Y')
    p.cyl(.014, .034, (0, -.190, .120), 'cuivre', 6, 'Y'); p.lisse([(0, -.200, .120), (0, -.222, .112), (0, -.224, .070), (0, -.205, .030)], .008, 'cuivre', 12, 6)


construit('avertisseurs', 'Avertisseurs')
