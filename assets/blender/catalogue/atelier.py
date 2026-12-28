"""Famille atelier et transport : caisses, bidons, outillage, levage et arrimage."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

PEINT = ['rouge', 'bleu', 'vert', 'ocre', 'olive', 'orange', 'creme', 'noir']


def cle(p, M_, l=.18, m='chrome'):
    """Clé plate : tige, fourche et œil."""
    with p.en(M_):
        p.boite((l * .74, .010, .004), (0, 0, 0), m, .0015, 2, 0); p.tube(cercle(.0085, (l * .42, 0, 0), 14), .0032, m, 7, ferme=True); a0 = -l * .40
        p.tube([(a0 + .0105 * cos(a) - .004, .0105 * sin(a), 0) for a in (math.radians(-130 + 260 * i / 12) for i in range(13))], .0036, m, 7)


def tournevis(p, M_, l=.20, m='rouge'):
    with p.en(M_, R('Y', 90)): p.tour([(0, 0), (.010, 0), (.0135, .005), (.0125, .03), (.0135, .07), (.009, .085), (.006, .090), (0, .090)], m, 8); p.cyl(.0032, l - .09, (0, 0, .09 + (l - .09) / 2), 'chrome', 10)


def marteau(p, M_):
    with p.en(M_, R('Y', 90)): p.tour([(0, 0), (.013, .002), (.015, .02), (.012, .10), (.010, .20), (.011, .27), (0, .272)], 'bois_clair', 12)
    with p.en(M_, T(.262, 0, 0)): p.boite((.026, .060, .026), (0, 0, 0), 'acier', .005, 2); p.cyl(.015, .035, (0, .045, 0), 'acier', 16, 'Y', b=.003); p.boite((.024, .050, .010), (0, -.050, 0), 'acier', .004, 2)


@fiche('caisse_bois', 'Caisse de transport en bois', (.60, .34, .40), 5.5, 14, 'transport', 'commun', ('bocage', 'mediterranee', 'plaine', 'delta'), 'vieux_bois', ['vieux_bois', 'bois_clair', 'vert', 'bleu'], surface=True, conteneur=60)
def _(p, o):
    r = p.rnd
    for i in range(3):
        z = .070 + .108 * i
        for k in (-1, 1): p.boite((.60, .014, .092), (r.uniform(-.001, .001), k * .185, z), 'vieux_bois', .002, 1, 0); p.boite((.014, .356, .092), (k * .278, 0, z), 'vieux_bois', .002, 1, 1)
    for sx in (-1, 1):
        for sy in (-1, 1): p.boite((.034, .034, .320), (sx * .254, sy * .161, .168), 'vieux_bois', .002, 1, 2); p.vis([(sx * .254 + .006 * (j % 2), sy * .1925, .055 + .108 * (j // 2) + .03 * (j % 2)) for j in range(6)], 'acier', .0035, 'Y', .002)
    for i in range(4): p.boite((.55, .078, .012), (0, -.128 + .0855 * i, .016), 'vieux_bois', .002, 1, 0)
    for x in (-.2, .2): p.boite((.05, .36, .010), (x, 0, .005), 'vieux_bois', .001, 1, 1)
    for k in (-1, 1): p.boite((.012, .13, .030), (k * .2865, 0, .262), 'vieux_bois', .004, 2, 1)
    p.image(.17, .095, (.03, .1926, .178), 'charge')


@fiche('casier_bouteilles', 'Casier de bouteilles', (.40, .32, .30), 9, 18, 'transport', 'commun', ('bocage', 'mediterranee', 'delta'), 'ocre', PEINT, conteneur=12, surface=True)
def _(p, o):
    w, d = .40, .30
    for z in (.028, .115, .202):
        for k in (-1, 1): p.boite((w, .010, .046), (0, k * (d / 2 - .005), z), 'ocre', .002, 1, 0); p.boite((.010, d - .02, .046), (k * (w / 2 - .005), 0, z), 'ocre', .002, 1, 1)
    for sx in (-1, 1):
        for sy in (-1, 1): p.boite((.024, .024, .235), (sx * (w / 2 - .012), sy * (d / 2 - .012), .118), 'ocre', .003)
    p.boite((w - .02, d - .02, .008), (0, 0, .010), 'vieux_bois', 0)
    for i in range(1, 4): p.boite((.004, d - .02, .14), (-w / 2 + w * i / 4, 0, .09), 'vieux_bois', 0, 1, 1)
    for j in range(1, 3): p.boite((w - .02, .004, .14), (0, -d / 2 + d * j / 3, .09), 'vieux_bois', 0, 1, 0)
    B = o.contenu('bouteilles')
    for i in range(4):
        for j in range(3):
            if (i, j) in ((3, 2), (0, 0)): continue
            c = (-w / 2 + w * (i + .5) / 4, -d / 2 + d * (j + .5) / 3, .014); B.tourne(c, .037, [(0, 0), (.95, 0), (1, .004), (1, .165), (.9, .19), (.42, .225), (.38, .28), (.44, .284), (.44, .293), (0, .293)], 'verre_teinte', 20); B.tourne((c[0], c[1], c[2] + .285), .017, [(1, 0), (1, .012), (0, .018)], ('ceramique', 'rouge')[(i + j) % 2], 14)


@fiche('jerrican', 'Jerrican de vingt litres', (.35, .47, .17), 4, 26, 'transport', 'commun', ('steppe', 'canyon', 'dunes', 'toundra'), 'olive', PEINT)
def _(p, o):
    for k in (-1, 1):
        pf = [(x, z) for x, z in arrondi(.345, .40, .045, 6)]
        p.loft([[(x * e, k * y, .205 + z * e2) if k > 0 else (-x * e, k * y, .205 + z * e2) for x, z in pf][::-1] for y, e, e2 in ((.0, 1, 1), (.070, 1, 1), (.080, .975, .98), (.083, .93, .945))], 'olive', haut=True)
        with p.en(T(0, k * .0815, .205)):
            for a in (-1, 1): p.lisse([(-.118 * a, 0, -.142), (0, 0, 0), (.118 * a, 0, .142)], .010, 'olive', 8, 2)
            p.tube([(x * .82, 0, z * .84) for x, z in pf], .0065, 'olive', 6, ferme=True)
    p.tube([(x * 1.004, 0, .205 + z * 1.004) for x, z in arrondi(.345, .40, .045, 6)], .0055, 'olive', 7, ferme=True)
    for y in (-.052, 0, .052): p.lisse([(-.10, y, .40), (-.085, y, .435), (-.06, y, .447), (.02, y, .447), (.045, y, .435), (.055, y, .40)], .0088, 'olive', 9, 4)
    with p.en(T(.115, 0, .405), R('Y', 24)): p.cyl(.030, .035, (0, 0, .010), 'olive', 24); p.cyl(.034, .016, (0, 0, .034), 'acier', 24, b=.004); p.boite((.018, .085, .010), (0, 0, .044), 'acier', .003); p.boite((.05, .020, .008), (-.030, 0, .040), 'acier', .003)
    p.image(.10, .056, (0, .0875, .085), 'charge', 'imprime_email')


@fiche('bidon_huile', 'Bidon d’huile et entonnoir', (.32, .32, .20), 2.4, 12, 'atelier', 'commun', ('plaine', 'volcan'), 'bleu', PEINT)
def _(p, o):
    with p.en(T(-.055, 0, 0)):
        p.tour([(0, .003), (.088, .003), (.092, 0), (.094, .004), (.090, .009), (.090, .20), (.094, .205), (.092, .21), (.087, .206), (0, .207)], 'bleu', 40); [p.tube(cercle(.0905, (0, 0, z), 40), .0026, 'bleu', 6, ferme=True) for z in (.055, .155)]; p.cyl(.020, .020, (.045, 0, .215), 'noir', 20, b=.003); p.lisse([(-.045, -.04, .207), (-.045, -.035, .235), (-.045, 0, .245), (-.045, .035, .235), (-.045, .04, .207)], .0035, 'acier', 7, 4)
        p.nappe(lambda u, v: (.0912 * cos(pi / 2 + 1.5 * (u - .5)), .0912 * sin(pi / 2 + 1.5 * (u - .5)), .068 + .075 * v), 14, 1, 'imprime_email', 'charge')
    with p.en(T(.100, .02, .0)): p.tour([(.0615, 0), (.063, .004), (.056, .014), (.016, .072), (.0105, .080), (.0075, .155), (.0062, .155)], 'orange', 32); p.tour([(.0062, .155), (.009, .080), (.014, .071), (.054, .013), (.0615, 0)], 'orange', 32)


@fiche('tonneau', 'Fût métallique', (.46, .68, .46), 14, 24, 'transport', 'commun', ('canyon', 'saline', 'volcan', 'delta'), 'bleu', PEINT + ['rouille'], surface=True)
def _(p, o):
    pr = [(0, .012), (.215, .012), (.222, 0), (.229, .004), (.228, .014), (.222, .020)]
    for z in (.235, .455): pr += [(.222, z - .022), (.227, z - .010), (.230, z), (.227, z + .010), (.222, z + .022)]
    pr += [(.222, .660), (.228, .666), (.229, .676), (.222, .680), (.215, .668), (0, .668)]; p.tour(pr, 'bleu', 56); p.cyl(.030, .012, (.13, .06, .673), 'acier', 24, b=.002); p.boite((.035, .008, .008), (.13, .06, .680), 'acier', .002); p.cyl(.018, .010, (-.13, -.08, .672), 'acier', 20, b=.002)
    [p.tube(cercle(q, (0, 0, z), 56), .0026, 'rouille', 6, ferme=True) for q, z in ((.2275, .0045), (.2275, .6765))]; p.disque(.034, (.13, .06, .6684), 'pastille', 'rouille', 24, 'Z')


@fiche('boite_outils', 'Boîte à outils à étages', (.46, .27, .23), 7, 38, 'atelier', 'commun', ('plaine', 'bocage', 'canyon'), 'rouge', PEINT, verbe=('Déployer les étages', 'Refermer la boîte'), conteneur=8)
def _(p, o):
    w = .42
    def bac(q, w, d, h, c, e=.0025):
        for k in (-1, 1): q.boite((w, e, h), (c[0], c[1] + k * (d / 2 - e / 2), c[2] + h / 2), 'rouge', .001); q.boite((e, d - .002, h), (c[0] + k * (w / 2 - e / 2), c[1], c[2] + h / 2), 'rouge', .001)
        q.boite((w - .002, d - .002, e), (c[0], c[1], c[2] + e / 2), 'rouge', 0); [q.tube([(c[0] - w / 2, c[1] + k * d / 2, c[2] + h), (c[0] + w / 2, c[1] + k * d / 2, c[2] + h)], .0022, 'rouge', 6) for k in (-1, 1)]
    bac(p, w, .20, .095, (0, 0, .004)); f = o.contenu('outils'); marteau(f, T(-.15, -.03, .030) @ R('Z', 6)); [cle(f, T(-.05 + .02 * i, .04 + .012 * i, .014 + .006 * i) @ R('Z', 8 - 5 * i), .20 - .02 * i) for i in range(4)]; f.cyl(.032, .022, (.14, -.045, .018), 'ocre', 28, b=.004)
    for s, n in ((-1, 'D'), (1, 'G')):  # étages coulissants vers les côtés
        q = o.mobile('etage_' + n, (0, 0, 0), 'Y', course=s * .155); bac(q, w, .095, .064, (0, s * .0495, .1015))
        q = o.contenu('etage_' + n, 'etage_' + n); [tournevis(q, T(-.19 + .12 * i, s * .0495 + .014 * (-1) ** i, .1180) @ R('Z', 3 * i), .15, ('rouge', 'ocre', 'vert')[i]) for i in range(3)] if s > 0 else [q.tourne((-.17 + .033 * i, s * .0495, .108), .012, [(0, 0), (1, 0), (1, .026), (.75, .026), (.7, .010), (0, .010)], 'chrome', 14) for i in range(11)]
        c = o.mobile('volet_' + n, (0, s * .098, .168), 'X', -s * 105, parent='etage_' + n); c.boite((w + .004, .099, .003), (0, s * .0495, .200), 'rouge', .001); c.boite((w + .004, .003, .034), (0, s * .098, .184), 'rouge', .001); [c.boite((.003, .096, .034), (k * (w / 2 + .001), s * .0495, .184), 'rouge', .001) for k in (-1, 1)]; [c.boite((.32, .006, .003), (0, s * (.03 + .035 * j), .202), 'rouge', .001) for j in range(2)]
        c.lisse([(-.075, s * .012, .200), (-.072, s * .010, .240), (-.05, s * .008, .252), (.05, s * .008, .252), (.072, s * .010, .240), (.075, s * .012, .200)], .0045, 'acier', 8, 4)
    for k in (-1, 1):
        for y in (-.055, .055): p.boite((.003, .014, .13), (k * (w / 2 + .0015), y, .10), 'acier', .001); p.vis([(k * (w / 2 + .0040), y, z) for z in (.05, .15)], 'acier', .006, 'X')
        p.boite((.018, .05, .016), (k * (w / 2 + .010), 0, .055), 'noir', .004)


@fiche('servante', 'Servante d’atelier à roulettes', (.68, .90, .44), 34, 120, 'atelier', 'peu commun', ('plaine', 'volcan', 'saline'), 'rouge', PEINT, surface=True, conteneur=30, verbe=('Ouvrir les tiroirs', 'Fermer les tiroirs'))
def _(p, o):
    w, d = .60, .42; b = .14
    for k in (-1, 1): p.boite((.016, d, .66), (k * (w / 2 - .008), 0, b + .33), 'rouge', .006, 2)
    p.boite((w - .02, .010, .65), (0, -d / 2 + .006, b + .33), 'rouge', 0); p.boite((w - .01, d - .01, .02), (0, 0, b + .01), 'rouge', .003); p.loft([anneau(w + .012, d + .012, .02, .800), anneau(w + .012, d + .012, .02, .842), anneau(w, d, .016, .846), anneau(w - .02, d - .02, .012, .842), anneau(w - .03, d - .03, .010, .816)], 'rouge', True, True); p.boite((w - .035, d - .035, .004), (0, 0, .8185), 'caoutchouc', 0)
    for i, (z, h) in enumerate(((.755, .070), (.680, .070), (.592, .095), (.480, .120), (.340, .150), (.210, .100))):
        q = o.mobile(f'tiroir_{i + 1}', (0, d / 2, z), 'Y', course=.30 - .012 * i); q.boite((w - .040, .014, h - .006), (0, d / 2 - .005, z), 'rouge', .003, 2); q.boite((w - .042, .016, .016), (0, d / 2 + .006, z + h / 2 - .012), 'alu', .005, 2)
        [p.boite((.020, .36, .022), (k * (w / 2 - .0255), d / 2 - .20, z), 'acier', .002) for k in (-1, 1)]
        [q.boite((.002, .36, h * .6), (k * (w / 2 - .035), d / 2 - .19, z - .004), 'rouge', 0) for k in (-1, 1)]; q.boite((w - .07, .36, .002), (0, d / 2 - .19, z - h * .3), 'caoutchouc', 0); q.boite((w - .07, .002, h * .6), (0, d / 2 - .37, z - .004), 'rouge', 0)
        if i < 3: q = o.contenu(f'tiroir_{i + 1}', f'tiroir_{i + 1}')
        if i == 0: [cle(q, T(-.23 + .055 * j, d / 2 - .15, z - h * .3 + .006) @ R('Z', 90), .13 + .018 * j) for j in range(8)]
        if i == 1: [tournevis(q, T(-.22 + .07 * j, d / 2 - .28, z - h * .3 + .0135) @ R('Z', 90), .16 + .015 * j, ('rouge', 'ocre', 'bleu')[j % 3]) for j in range(6)]
        if i == 2: [q.tourne((-.21 + .047 * j, d / 2 - .10 - .055 * k, z - h * .3 + .002), .010 + .0010 * j, [(0, 0), (1, 0), (1, .034), (.72, .034), (.68, .012), (0, .012)], 'chrome', 14) for j in range(10) for k in range(3)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * .24, sy * .16; p.boite((.07, .06, .006), (x, y, b - .004), 'acier', .002); [p.boite((.004, .045, .07), (x + k * .020, y, .100), 'acier', .002) for k in (-1, 1)]; p.cyl(.052, .028, (x, y, .052), 'caoutchouc', 28, 'X', b=.007); p.cyl(.030, .034, (x, y, .052), 'acier', 20, 'X', b=.003)
    p.lisse([(.302, -.16, .74), (.335, -.155, .765), (.340, -.12, .775), (.340, .12, .775), (.335, .155, .765), (.302, .16, .74)], .010, 'chrome', 10, 4)
    p = o.contenu('dessus'); marteau(p, T(-.22, -.03, .8345) @ R('Z', -10)); p.cyl(.045, .030, (.17, -.08, .8365), 'acier', 28, b=.004); p.nappe(lambda u, v: (.06 + .18 * u + .01 * sin(v * 7), .02 + .13 * v, .824 + .010 * abs(sin(u * 8 + v * 5)) + .004), 14, 12, 'carreaux', None, .003)


@fiche('chevre', 'Chèvre d’atelier', (1.05, 1.60, 1.35), 62, 190, 'atelier', 'rare', ('plaine', 'volcan', 'canyon'), 'orange', PEINT, verbe=('Lever la flèche', 'Baisser la flèche'), levage=500)
def _(p, o):
    for k in (-1, 1):
        x = k * .42; p.boite((.065, 1.22, .055), (x, .02, .115), 'orange', .006, 2); p.cyl(.050, .040, (x, .585, .050), 'noir', 28, 'X', b=.008); p.boite((.050, .10, .006), (x, .585, .1475), 'acier', .001); [p.boite((.005, .055, .075), (x + s * .025, .585, .085), 'acier', .002) for s in (-1, 1)]
        p.cyl(.050, .036, (x, -.54, .050), 'noir', 28, 'X', b=.008); [p.boite((.005, .055, .075), (x + s * .023, -.54, .085), 'acier', .002) for s in (-1, 1)]; p.lisse([(k * .40, -.42, .14), (k * .055, -.44, .98)], .017, 'orange', 10, 1)
    p.boite((.92, .070, .060), (0, -.44, .115), 'orange', .006, 2); p.boite((.085, .085, 1.18), (0, -.44, .73), 'orange', .008, 2); [p.boite((.010, .13, .16), (k * .047, -.42, 1.32), 'orange', .004) for k in (-1, 1)]; p.cyl(.013, .13, (0, -.42, 1.355), 'acier', 16, 'X')
    p.lisse([(0, -.485, .95), (0, -.56, 1.0), (0, -.565, 1.02)], .012, 'orange', 8, 2); p.lisse([(-.16, -.565, 1.02), (.16, -.565, 1.02)], .014, 'caoutchouc', 12, 1)
    q = o.mobile('fleche', (0, -.42, 1.355), 'X', 24); q.boite((.070, 1.02, .075), (0, .06, 1.355), 'orange', .007, 2); q.boite((.052, .42, .056), (0, .44, 1.355), 'ocre', .005, 2); [q.cyl(.010, .085, (0, y, 1.355), 'acier', 12, 'X') for y in (.30, .53)]; q.boite((.012, .05, .07), (0, .63, 1.315), 'acier', .004); q.chaine((0, .63, 1.30), (0, .63, 1.13), 'acier', .040, .0048)
    q.lisse([(0, .63, 1.13), (0, .63, 1.085), (0, .655, 1.050), (0, .640, 1.012), (0, .605, 1.020), (0, .600, 1.050)], [.012] * 6 + [.013] * 10 + [.011] * 6 + [.008] * 4, 'acier', 10, 5); q.boite((.004, .15, .06), (.0365, .20, 1.355), 'papier', 0)
    v = o.mobile('verin', (0, -.375, .55), 'X', 9); v.lisse([(0, -.375, .55), (0, -.20, .98)], .034, 'rouge', 20, 1); v.lisse([(0, -.21, .955), (0, -.065, 1.315)], .017, 'chrome', 16, 1); v.boite((.03, .055, .05), (0, -.30, .62), 'rouge', .006); v.lisse([(.03, -.31, .63), (.075, -.30, .68), (.085, -.24, .88)], .009, 'noir', 8, 2); [p.boite((.010, .10, .09), (k * .040, -.385, .55), 'orange', .003) for k in (-1, 1)]
    p.image(.18, .10, (0, -.396, .82), 'charge', 'imprime_email')


@fiche('cric', 'Cric rouleur', (.30, .17, .62), 13, 44, 'atelier', 'commun', ('plaine', 'steppe', 'canyon'), 'bleu', PEINT, verbe=('Lever le cric', 'Baisser le cric'), levage=2000)
def _(p, o):
    for k in (-1, 1):
        p.flanc([(-.27, .035), (.24, .035), (.27, .055), (.27, .085), (.10, .105), (-.14, .150), (-.25, .150), (-.27, .13)], .008, k * .095 - .004, 'bleu', .002); p.cyl(.034, .030, (k * .118, .235, .036), 'acier', 28, 'X', b=.005); p.cyl(.026, .026, (k * .118, -.245, .028), 'acier', 24, 'X', b=.004); p.vis([(k * .101, y, z) for y, z in ((-.20, .11), (0, .085), (.12, .070))], 'acier', .009, 'X', .008)
    p.cyl(.010, .25, (0, -.245, .028), 'acier', 14, 'X'); p.cyl(.012, .25, (0, .235, .036), 'acier', 14, 'X'); p.boite((.19, .06, .05), (0, -.20, .075), 'bleu', .006); p.lisse([(0, -.16, .085), (0, .05, .080)], .032, 'noir', 20, 1); p.lisse([(0, .05, .080), (0, .12, .080)], .015, 'chrome', 14, 1)
    q = o.mobile('bras', (0, -.13, .120), 'X', 38); [q.boite((.010, .34, .034), (k * .055, .04, .112), 'bleu', .004, 2, 1) for k in (-1, 1)]; q.boite((.115, .05, .010), (0, .16, .124), 'bleu', .002); q.cyl(.011, .192, (0, -.13, .120), 'acier', 14, 'X'); q.cyl(.045, .014, (0, .195, .134), 'acier', 28, b=.003); q.cyl(.038, .010, (0, .195, .145), 'caoutchouc', 28, b=.002); q.boite((.10, .05, .02), (0, .195, .118), 'bleu', .004)
    m = o.mobile('manche', (0, -.235, .12), 'X', -35); m.lisse([(0, -.215, .085), (0, -.29, .150)], .013, 'acier', 14, 1); m.lisse([(0, -.285, .150), (0, -.34, .165)], .018, 'caoutchouc', 14, 1)


@fiche('sangles', 'Sangles à cliquet', (.30, .10, .24), 1.8, 14, 'transport', 'commun', (), 'orange_tissu', ['orange_tissu', 'rideau', 'velours_vert', 'noir'], lot=True)
def _(p, o):
    for c, a in (((-.07, -.02), 0), ((.075, .035), 40)):
        with p.en(T(c[0], c[1], .0255), R('Z', a)):
            P = [((.012 + .046 * t) * cos(2 * pi * 7 * t), (.012 + .046 * t) * sin(2 * pi * 7 * t)) for t in (i / 150 for i in range(151))]; p.nappe(lambda u, v: (*P[round(u * 150)], (v - .5) * .046), 150, 1, 'orange_tissu', None, .0024); p.nappe(lambda u, v: (.058 + .085 * u, .004 + .012 * sin(u * 5), (v - .5) * .046 - .002 * u), 10, 1, 'orange_tissu', None, .0024)
    with p.en(T(.035, -.075, .012), R('Z', 14)):
        [p.boite((.12, .005, .026), (0, k * .028, .010), 'acier', .002, 2) for k in (-1, 1)]; [p.boite((.09, .004, .024), (-.03, k * .022, .030), 'acier', .002, 2) for k in (-1, 1)]; p.cyl(.013, .054, (.02, 0, .018), 'acier', 16, 'Y'); p.cyl(.011, .050, (-.072, 0, .036), 'noir', 16, 'Y', b=.002); [p.cyl(.023, .004, (.02, k * .020, .018), 'acier', 12, 'Y') for k in (-1, 1)]
        p.nappe(lambda u, v: (.055 + .06 * u, (v - .5) * .046, .010 + .010 * sin(u * 3)), 6, 1, 'orange_tissu', None, .003)
    for x, y, a in ((-.12, .075, 30), (.12, -.045, -60)):
        with p.en(T(x, y, .005), R('Z', a)): p.lisse([(-.025, 0, 0), (.012, .001, 0), (.030, .012, 0), (.026, .030, 0), (.008, .034, 0)], .0048, 'acier', 8, 4); p.lisse([(-.025, -.022, 0), (-.030, 0, 0), (-.025, .022, 0)], .0040, 'acier', 7, 3)


@fiche('extincteur', 'Extincteur', (.16, .46, .16), 5, 22, 'atelier', 'commun', (), 'rouge', ['rouge', 'ocre'])
def _(p, o):
    p.tour([(0, .004), (.060, .004), (.066, 0), (.070, .006), (.070, .30), (.062, .335), (.040, .358), (.022, .364), (.022, .378), (0, .378)], 'rouge', 40); p.cyl(.024, .030, (0, 0, .388), 'laiton', 20, b=.003); p.boite((.022, .11, .010), (0, .020, .412), 'noir', .003, 2); p.lisse([(0, -.020, .418), (0, .01, .436), (0, .075, .446)], .0062, 'noir', 8, 3); p.cyl(.014, .014, (.026, 0, .390), 'cadran', 18, 'X', b=.002); p.tube(cercle(.009, (.0225, .002, .418), 14, 'yz'), .0014, 'laiton', 5, ferme=True); p.cyl(.0018, .034, (.006, -.004, .420), 'laiton', 8, 'X')
    p.lisse([(-.022, 0, .388), (-.06, .0, .385), (-.082, .0, .33), (-.080, .0, .20), (-.076, 0, .16)], .0075, 'caoutchouc', 10, 6); p.tourne((-.076, 0, .10), .012, [(0, 0), (1.15, 0), (.7, .06), (0, .06)], 'noir', 16); p.nappe(lambda u, v: (.0705 * cos(pi / 2 + 1.9 * (u - .5)), .0705 * sin(pi / 2 + 1.9 * (u - .5)), .14 + .075 * v), 14, 1, 'imprime_email', 'charge'); p.tube(cercle(.0712, (0, 0, .20), 40), .003, 'noir', 6, ferme=True)


@fiche('cales', 'Paire de cales de roue', (.36, .16, .20), 2.2, 9, 'transport', 'commun', (), 'ocre', ['ocre', 'orange', 'vieux_bois', 'noir'])
def _(p, o):
    for k in (-1, 1):
        x0 = k * .10 - .07; p.flanc([(-.10, 0), (.10, 0), (.10, .012), (.055, .048), (.02, .090), (-.005, .145), (-.02, .152), (-.10, .152)], .14, x0, 'ocre', .005); [p.boite((.142, .008, .010), (x0 + .07, .085 - .022 * i, .020 + .017 * i + .004 * i * i), 'noir', .002) for i in range(4)]; p.boite((.09, .004, .06), (x0 + .07, -.100, .08), 'noir', .003)
    p.lisse([(-.10, -.102, .10), (-.09, -.115, .05), (-.02, -.12, .010), (.05, -.115, .014), (.10, -.102, .10)], .0055, 'corde', 7, 7)


@fiche('bobine_cable', 'Enrouleur électrique', (.32, .38, .24), 6, 28, 'atelier', 'commun', ('plaine', 'bocage'), 'orange', PEINT)
def _(p, o):
    c = (0, 0, .19)
    for k in (-1, 1): p.tube(cercle(.135, (0, k * .070, .19), 44, 'xz'), .0070, 'acier', 8, ferme=True); [p.tube([(.045 * cos(a), k * .070, .19 + .045 * sin(a)), (.135 * cos(a), k * .070, .19 + .135 * sin(a))], .0045, 'acier', 7) for a in (i * pi / 3 for i in range(6))]; p.cyl(.052, .006, (0, k * .070, .19), 'orange', 32, 'Y', b=.001)
    p.cyl(.050, .14, c, 'orange', 32, 'Y'); [p.tube(cercle(.058 + .0118 * j, (0, -.056 + .0112 * i + .0056 * (j % 2), .19), 32, 'xz'), .0058, 'orange', 6, ferme=True) for j in range(5) for i in range(11) if j == 4 or i in (0, 10)]
    p.cyl(.044, .008, (0, .077, .19), 'noir', 32, 'Y', b=.002); [p.cyl(.015, .004, (.022 * cos(a), .0815, .19 + .022 * sin(a)), 'plastique', 18, 'Y') for a in (pi / 4, 3 * pi / 4, 5 * pi / 4, 7 * pi / 4)]
    for y in (-.092, .092): p.lisse([(-.14, y, .008), (-.10, y, .10), (-.045, y, .30), (-.02, y * .6, .365), (.02, y * .6, .365), (.045, y, .30), (.10, y, .10), (.14, y, .008)], .0075, 'acier', 9, 5)
    for x in (-.14, .14): p.tube([(x, -.10, .008), (x, .10, .008)], .008, 'acier', 9)
    p.boite((.045, .11, .022), (0, 0, .368), 'noir', .008, 2); p.lisse([(.10, .02, .24), (.145, .06, .15), (.13, .10, .04), (.08, .112, .008), (.03, .11, .008)], .0055, 'orange', 8, 6); p.cyl(.017, .045, (.01, .108, .017), 'noir', 16, 'X', b=.003)


@fiche('diable', 'Diable de manutention', (.50, 1.18, .46), 11, 46, 'transport', 'commun', ('delta', 'plaine', 'falaises'), 'vert', PEINT)
def _(p, o):
    for k in (-1, 1):
        p.lisse([(k * .15, .06, .03), (k * .15, -.02, .50), (k * .155, -.09, .92), (k * .165, -.14, 1.07), (k * .175, -.22, 1.15)], .014, 'vert', 12, 5); p.lisse([(k * .170, -.18, 1.115), (k * .176, -.225, 1.155), (k * .180, -.265, 1.168)], .0185, 'caoutchouc', 12, 3); p.lisse([(k * .15, .02, .28), (k * .175, -.09, .13)], .010, 'vert', 10, 1)
        x = k * .215; p.tube([(x, -.10 + .100 * cos(a), .125 + .100 * sin(a)) for a in (2 * pi * i / 40 for i in range(40))], .026, 'caoutchouc', 12, ferme=True); p.cyl(.078, .030, (x, -.10, .125), 'ocre', 32, 'X', b=.006); p.cyl(.020, .055, (x, -.10, .125), 'acier', 18, 'X', b=.003)
    p.cyl(.010, .46, (0, -.10, .125), 'acier', 14, 'X'); p.boite((.36, .19, .008), (0, .155, .012), 'acier', .003); p.boite((.32, .010, .06), (0, .062, .04), 'vert', .002)
    for z, y in ((.24, .024), (.50, -.02), (.76, -.063), (.99, -.108)): p.lisse([(-.15, y, z), (0, y - .035, z), (.15, y, z)], .010, 'vert', 10, 5)


@fiche('etau', 'Étau d’établi', (.20, .24, .36), 12, 42, 'atelier', 'peu commun', ('plaine', 'volcan'), 'bleu', PEINT + ['fonte'])
def _(p, o):
    p.tour([(0, 0), (.085, 0), (.090, .005), (.088, .018), (.060, .026), (.052, .045), (0, .046)], 'bleu', 36); [p.vis([(.074 * cos(a), .074 * sin(a), .021)], 'acier', .010, 'Z', .010) for a in (.7, 2.4, 3.8, 5.6)]
    p.boite((.085, .14, .065), (0, -.02, .090), 'bleu', .014, 3); p.boite((.10, .055, .105), (0, .0, .150), 'bleu', .012, 3); p.boite((.095, .075, .030), (0, -.050, .190), 'acier', .005, 2); p.boite((.125, .012, .032), (0, .030, .196), 'acier', .002)
    p.boite((.050, .19, .042), (0, .080, .092), 'bleu', .006, 2); p.boite((.10, .045, .110), (0, .085, .150), 'bleu', .012, 3); p.boite((.125, .012, .032), (0, .062, .196), 'acier', .002); p.cyl(.013, .10, (0, .195, .092), 'acier', 18, 'Y'); p.cyl(.021, .030, (0, .225, .092), 'acier', 20, 'Y', b=.004); p.lisse([(-.085, .225, .070), (.085, .225, .118)], .0065, 'acier', 10, 1); [p.boule(.0125, (k * .087, .225, .094 + k * .0245), 'acier', 12, 8) for k in (-1, 1)]


@fiche('panneau_outils', 'Panneau d’outils mural', (.90, .60, .07), 9, 58, 'atelier', 'peu commun', ('plaine', 'bocage'), 'bois_clair', ['bois_clair', 'vert', 'ocre', 'creme'], wall=True)
def _(p, o):
    p.facade(.90, .60, .016, (0, -.027, .30), 'bois_clair', .015, .003); [p.cyl(.0028, .0008, (-.42 + .06 * i, -.0186, .03 + .06 * j), 'noir', 6, 'Y') for i in range(15) for j in range(10)]
    pl = lambda x, z, a, y=-.008: T(x, y, z) @ R('X', 90) @ R('Z', a)
    marteau(p, pl(.36, .16, 90)); [cle(p, pl(.24 - .045 * i, .40, 90, -.0160), .24 - .025 * i) for i in range(6)]; [tournevis(p, pl(-.10 - .055 * i, .53, -90), .22 - .018 * i, ('rouge', 'ocre', 'vert', 'bleu', 'noir')[i]) for i in range(5)]
    with p.en(T(-.16, -.010, .15)):  # scie égoïne
        p.nappe(lambda u, v: (.20 - .40 * u, 0, -.055 + (.11 - .055 * u) * v), 1, 1, 'inox', None, .0014); p.facade(.10, .115, .020, (.235, 0, 0), 'noyer', .028, .006); p.boite((.035, .022, .055), (.232, 0, 0), 'bois_clair', .008); [p.brut([(.20 - .0125 * i, .0002, -.055), (.1935 - .0125 * i, .0002, -.061), (.1875 - .0125 * i, .0002, -.055)], [[0, 2, 1]], 'inox') for i in range(32)]; p.vis([(.19, .0, .02), (.19, .0, -.02)], 'laiton', .007)
    for i, x in enumerate((.16, .06)): p.lisse([(x - .012, -.0135, .10), (x + .022, -.0115, .19), (x + .006, -.0115, .225)], [.006] * 5 + [.007] * 5 + [.004], 'acier', 8, 5); p.lisse([(x + .034, -.0135, .10), (x + .000, -.0115, .19), (x + .014, -.0115, .225)], [.0075] * 4 + [.006] * 6 + [.004], ('rouge', 'bleu')[i], 8, 5); p.cyl(.010, .012, (x + .011, -.0105, .188), 'acier', 16, 'Y', b=.002)
    p.cyl(.028, .012, (-.38, -.010, .19), 'ocre', 28, 'Y', b=.003); p.tube(cercle(.050, (-.38, -.004, .42), 32, 'xz'), .0075, 'noir', 8, ferme=True)
    [p.lisse([(x, -.019, z), (x, .004, z), (x, .008, z + .012)], .0025, 'acier', 6, 3) for x, z in ((.36, .33), (.24, .47), (.11, .22), (.02, .46), (-.38, .465), (-.38, .215), (-.12, .20))]


construit('atelier', 'Atelier et transport')
