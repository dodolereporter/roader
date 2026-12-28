"""Famille legendes : les huit objets légendaires, un par coin du monde ou presque. Aucun avantage : la rareté et la beauté seulement. `chez` : la famille dont ils partagent les lieux de trouvaille."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

AV = R('X', -90)  # plan (x, y) d'une roue -> face vers l'avant


def trait(p, w, h, z, m, c=(0, 0)): p.brut([(c[0] - w / 2, c[1] - h / 2, z), (c[0] + w / 2, c[1] - h / 2, z), (c[0] + w / 2, c[1] + h / 2, z), (c[0] - w / 2, c[1] + h / 2, z)], [[0, 1, 2, 3]], m)


@fiche('planetaire', 'Planétaire de laiton', (.39, .38, .3), 4.2, 340, 'voyageur', 'légendaire', (), 'laiton', ['laiton', 'cuivre', 'noir'], chez='deco', anim='helice', sans_volume=True)
def _(p, o):
    p.tour([(0, .022), (.135, .022), (.142, .026), (.142, .036), (.132, .042), (.128, .054), (.118, .060), (0, .060)], 'noyer', 28); [p.tourne((.112 * cos(a), .112 * sin(a), 0), .017, [(0, 0), (.7, 0), (1, .008), (.9, .016), (.6, .023), (0, .023)], 'noyer', 10) for a in (pi / 2, pi * 7 / 6, pi * 11 / 6)]
    # couronne graduée : jours, mois et signes gravés
    p.tour([(0, .060), (.108, .060), (.112, .063), (.112, .066), (.106, .068), (0, .068)], 'laiton', 28); p.tour([(.100, .0682), (.080, .0683)][::1], 'email', 28)
    for i in range(72):
        with p.en(R('Z', 5 * i)): trait(p, .010 if i % 6 == 0 else .005, .0011 if i % 6 == 0 else .0006, .0686, 'cadran', (.094 if i % 6 == 0 else .0965, 0))
    for i in range(12):
        with p.en(R('Z', 30 * i + 15)): p.boule(.0026, (.086, 0, .0685), ('cuivre', 'bleu')[i % 2], 6, 3)
    p.tour([(.022, .068), (.022, .074), (.013, .080), (.010, .096), (.016, .106), (.011, .116), (.0085, .150), (.013, .158), (.013, .166), (.008, .172), (.007, .330), (0, .330)], 'laiton', 12)
    # soleil rayonnant
    p.boule(.030, (0, 0, .352), 'laiton', 18, 12)
    for i in range(16):
        a = 2 * pi * i / 16
        with p.en(T(0, 0, .352), R('Z', math.degrees(a))): p.brut([(.028, -.0052, 0), (.028, 0, .0052), (.028, .0052, 0), (.028, 0, -.0052), (.050 if i % 2 else .042, 0, 0)], [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4]], 'laiton')
    q = o.mobile('astres', (0, 0, .20), 'Z', 360)
    # bras étagés, planètes à leurs vraies proportions d'ordre, lune et anneaux
    for r, z, a, R_, m, extra in ((.062, .300, 20, .0065, 'os', None), (.090, .280, 150, .0100, 'creme', None), (.122, .258, 265, .0110, 'bleu', 'lune'), (.150, .236, 70, .0085, 'terre_cuite', None), (.180, .212, 200, .0205, 'ocre', 'bandes'), (.206, .188, 325, .0165, 'creme', 'anneau')):
        with q.en(R('Z', a)):
            q.tour([(.0075, z - .100 + .004), (.0125, z - .100 + .004), (.0125, z - .100 + .013), (.0075, z - .100 + .013)], 'laiton', 12) if z < .27 else q.tour([(.0075, z - .012), (.0115, z - .012), (.0115, z - .004), (.0075, z - .004)], 'laiton', 12)
            h = z - .092 if z < .27 else z - .008; q.tube([(.010, 0, h), (r - .012, 0, h), (r - .003, 0, h + .003), (r, 0, h + .012), (r, 0, .352 - R_ * .9)], [.0030, .0026, .0024, .0020, .0014], 'laiton', 6); q.boule(.0052, (-.026, 0, h), 'laiton', 8, 5); q.tube([(-.010, 0, h), (-.026, 0, h)], .0024, 'laiton', 5); q.boule(R_, (r, 0, .352), m, 14 if R_ > .012 else 10, 8 if R_ > .012 else 6)
            if extra == 'lune': q.tube(cercle(.020, (r, 0, .352), 18), .0008, 'laiton', 3, ferme=True); q.boule(.0036, (r + .020, 0, .352), 'os', 10, 7); q.tube([(r - .0203, 0, .352), (r + .0203, 0, .352)], .0009, 'laiton', 4); q.boule(.0111, (r, 0, .352), 'vert', 10, 7, (1, 1, 1), lambda v: v * (1.004 if sin(v.x * 4 + 1) * cos(v.y * 5) * cos(v.z * 3) > .22 else .93))
            if extra == 'bandes': [q.tube(cercle(R_ * cos(t) + .0001, (r, 0, .352 + R_ * sin(t)), 16), .0011, ('terre_cuite', 'os')[k % 2], 4, ferme=True) for k, t in enumerate((-.55, -.18, .16, .52))]
            if extra == 'anneau':
                with q.en(T(r, 0, .352), R('X', 24)): q.tour([(.0215, -.0004), (.0330, -.0004), (.0330, .0004), (.0215, .0004), (.0215, -.0004)], 'laiton', 28); q.tube(cercle(.0272, (0, 0, .0003), 28), .0005, 'cadran', 3, ferme=True); [q.tube([(.014 * cos(w), .014 * sin(w), 0), (.0225 * cos(w), .0225 * sin(w), 0)], .0013, 'laiton', 5) for w in (pi / 4 + pi / 2 * e for e in range(4))]
    # manivelle d'entraînement
    p.cyl(.0045, .030, (.150, 0, .044), 'laiton', 10, 'X'); p.lisse([(.163, 0, .044), (.166, 0, .052), (.166, 0, .074)], .0030, 'laiton', 6, 2); p.cyl(.0055, .018, (.176, 0, .076), 'noyer', 12, 'X', b=.0015)


@fiche('theatre_papier', 'Petit théâtre de papier', (.425, .39, .225), 1.6, 290, 'fête', 'légendaire', (), 'vinyl_rouge', ['vinyl_rouge', 'vinyl_bleu', 'vinyl_vert', 'noir'], chez='deco', light=dict(color='#ffd9a0', power=.35))
def _(p, o):
    W, D = .40, .20; p.dalle(W + .02, D + .02, .018, (0, 0, 0), 'noyer', .006, .003); p.boite((W, D, .030), (0, 0, .033), 'bois_clair', .001); [p.tube([(-W / 2 + .02, y, .0485), (W / 2 - .02, y, .0485)], .0008, 'noyer', 4) for y in (-.07, -.04, -.01, .02, .05)]
    for k in (-1, 1): p.boite((.006, D - .02, .270), (k * (W / 2 - .004), -.008, .183), 'carton', 0)
    p.boite((W - .008, .006, .270), (0, -D / 2 + .006, .183), 'carton', 0); p.brut([(-.190, -.090, .048), (.190, -.090, .048), (.190, -.090, .315), (-.190, -.090, .315)], [[3, 2, 1, 0]], 'bleu')
    dec = lambda P, y, m, e=.0018: [p.brut([(x, y, z) for x, z in P] + [(x, y - e, z) for x, z in P], [list(range(len(P))) if s else list(range(len(P)))[::-1]] + [[i, i + len(P), (i + 1) % len(P) + len(P), (i + 1) % len(P)][::1 if s else -1] for i in range(len(P))], m) for s in [sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))) < 0]]
    # décors découpés (le dos, jamais visible, n'est pas modelé), du fond vers la rampe : étoiles, lune, montagnes, forêt, village, vagues
    g = p.rnd; [dec([(x + r * (1 if i % 2 == 0 else .4) * sin(pi * i / 5), z + r * (1 if i % 2 == 0 else .4) * cos(pi * i / 5)) for i in range(10)], -.0885, 'fleur_jaune', .0005) for x, z, r in ((-.15, .28, .007), (-.10, .245, .005), (-.05, .285, .006), (.02, .255, .005), (.15, .285, .007), (.06, .295, .005))]
    dec([(.100 + .030 * cos(t), .250 + .030 * sin(t)) for t in (2 * pi * i / 24 for i in range(24))], -.084, 'fleur_blanche'); l = o.allume(); l.brut([(.100 - .0285 * cos(2 * pi * i / 20), -.0832, .250 + .0285 * sin(2 * pi * i / 20)) for i in range(20)], [list(range(20))], 'lampe'); p.tube([(.100, -.086, .278), (.100, -.0865, .306), (.100, -.0915, .312)], .0005, 'noir', 3)
    dec([(-.19, .05), (-.19, .150), (-.155, .185), (-.13, .165), (-.085, .235), (-.05, .190), (-.02, .210), (.03, .150), (.075, .185), (.11, .160), (.15, .205), (.19, .170), (.19, .05)], -.066, 'vitrail_bleu'); dec([(-.105, .2035), (-.085, .2352), (-.066, .2105), (-.078, .204), (-.088, .212)], -.0655, 'papier'); dec([(.137, .193), (.150, .2052), (.163, .1935), (.152, .197)], -.0655, 'papier')
    def sapin(x, z, h): return [(x - h * .05, z), (x - h * .05, z + h * .16), (x - h * .30, z + h * .16), (x - h * .13, z + h * .44), (x - h * .22, z + h * .44), (x - h * .08, z + h * .70), (x - h * .14, z + h * .70), (x, z + h), (x + h * .14, z + h * .70), (x + h * .08, z + h * .70), (x + h * .22, z + h * .44), (x + h * .13, z + h * .44), (x + h * .30, z + h * .16), (x + h * .05, z + h * .16), (x + h * .05, z)]
    [dec(sapin(x, .048, h), -.045 + .004 * (i % 2), ('vert', 'olive')[i % 2]) for i, (x, h) in enumerate(((-.142, .15), (-.110, .115), (-.080, .09), (.080, .10), (.110, .13), (.140, .16)))]
    for x, w, h, m, t in ((-.075, .046, .055, 'creme', 'terre_cuite'), (-.028, .036, .075, 'ocre', 'vinyl_rouge'), (.018, .050, .050, 'os', 'terre_cuite'), (.062, .034, .062, 'rose', 'bleu')):
        dec([(x - w / 2, .048), (x - w / 2, .048 + h), (x + w / 2, .048 + h), (x + w / 2, .048)], -.018, m); dec([(x - w * .60, .048 + h), (x, .048 + h * 1.0 + w * .60), (x + w * .60, .048 + h)], -.0165, t); [p.brut([(q + .0042, -.0176, z), (q - .0042, -.0176, z), (q - .0042, -.0176, z + .011), (q + .0042, -.0176, z + .011)], [[0, 1, 2, 3]], 'fleur_jaune') for q in (x - w * .22, x + w * .22) for z in (.048 + h * .30, .048 + h * .66)]
    for y, h, m, f in ((.012, .020, 'vitrail_bleu', 0), (.030, .014, 'bleu', 1.4)): dec([(-.185, .048)] + [(-.185 + .37 * i / 28, .048 + h * (.72 + .28 * abs(sin(i * .9 + f)))) for i in range(29)] + [(.185, .048)], y, m)
    dec([(-.030, .062), (-.040, .076), (.034, .076), (.024, .062)], .021, 'noyer'); p.tube([(-.004, .021, .074), (-.004, .021, .128)], .0011, 'noyer', 5); dec([(-.001, .082), (-.001, .124), (.032, .084)], .021, 'papier'); dec([(-.007, .084), (-.007, .118), (-.028, .086)], .021, 'vinyl_rouge')
    # cadre de scène : arc, volutes et mascarons dorés
    arc = [(-.150, .048), (-.150, .215)] + [(-.150 * cos(t), .215 + .070 * sin(t)) for t in (pi * i / 16 for i in range(1, 16))] + [(.150, .215), (.150, .048)]; ex = [(.212, .018), (.212, .300), (.190, .318), (.150, .326), (.110, .350), (.060, .368), (0, .392), (-.060, .368), (-.110, .350), (-.150, .326), (-.190, .318), (-.212, .300), (-.212, .018)]; F = arc + ex; n = len(F)
    with p.en(T(0, .088, 0), XZ): p.plaque([(-x, z) for x, z in F], .010, 'vinyl_rouge', 0)
    for P, r_ in ((arc, .0042), ([(x * .975, z - .003) for x, z in ex], .0038)): p.tube([(x, .099, z) for x, z in P], r_, 'laiton', 5)
    for k in (-1, 1):
        p.tube([(k * .181, .100, z) for z in (.040, .046, .052, .230, .236, .242)], [.017, .017, .011, .010, .016, .016], 'laiton', 10); [p.lisse([(k * (.181 + .0100 * cos(t)), .100 + .0100 * sin(t), z) for t, z in ((q + 3.0 * i / 7, .054 + .0252 * i) for i in range(8))], .0018, 'vinyl_blanc', 3, 2) for q in (.2, 2.3, 4.4)]
        p.lisse([(k * (.030 + .115 * i / 8 + .012 * sin(i * 1.3)), .100, .352 - .042 * i / 8 + .008 * cos(i * 1.3)) for i in range(9)], .0034, 'laiton', 5, 2); p.tube([(k * (.120 + .011 * (1 - i / 14) * cos(i * .7)), .100, .318 + .011 * (1 - i / 14) * sin(i * .7)) for i in range(14)], .0024, 'laiton', 4)
        # rideau relevé par une embrasse
        p.nappe(lambda u, v, k=k: (k * (.150 - (.105 * (1 - v) ** 1.6 + .022 + .020 * max(0, v - .62) / .38) * u), .082 + .0055 * sin(u * 26 + 2 * v), .268 - .218 * v), 16, 5, 'velours', None, .0016); p.lisse([(k * .150, .092, .140), (k * .136, .094, .134), (k * .120, .092, .138)], .0030, 'laiton', 6, 3)
    p.nappe(lambda u, v: (.150 * (2 * u - 1), .085 + .0045 * sin(u * 62), .284 - .030 * (2 * u - 1) ** 4 - (.030 + .010 * abs(sin(u * pi * 5))) * v), 30, 1, 'velours', None, .0014); [p.boule(.0052, (.150 * (2 * (i + .5) / 5 - 1), .090, .243), 'laiton', 7, 4) for i in range(5)]
    p.boule(.022, (0, .101, .345), 'laiton', 12, 8, (1, .5, 1.1)); [p.boule(.0030, (k * .0075, .1115, .350), 'cadran', 6, 4, (1.4, .5, .8)) for k in (-1, 1)]; p.lisse([(-.009, .1105, .340), (0, .1125, .3355), (.009, .1105, .340)], .0014, 'cadran', 5, 3)
    for i in range(7): x = -.120 + .040 * i; p.nappe(lambda u, v, x=x: (x + .012 * cos(pi * (1 - u)), .098 + .008 * sin(pi * u), .048 + .015 * v), 6, 1, 'laiton', None, .0010); p.boule(.0045, (x, .096, .054), 'optique', 6, 4); l.boule(.0048, (x, .096, .054), 'lampe', 7, 5)


@fiche('moteur_coupe', 'Moteur en coupe miniature', (.34, .305, .21), 5.8, 330, 'atelier', 'légendaire', (), 'rouge', ['rouge', 'bleu', 'vert', 'ocre'], chez='atelier')
def _(p, o):
    p.dalle(.340, .210, .022, (0, 0, 0), 'noyer', .016, .005, n=3); p.dalle(.180, .110, .006, (0, 0, .022), 'fonte', .010, 0, n=3); p.boite((.090, .0016, .013), (0, .1055, .012), 'laiton', 0); [p.cyl(.005, .005, (x, y, .030), 'laiton', 5) for x in (-.078, .078) for y in (-.042, .042)]
    def coque(prof, m, seg, a0, a1, coupe_='rouge'):
        """Coque de révolution ouverte vers l'avant ; la tranche sciée est peinte."""
        p.tour(prof, m, seg, a0, a1); P = prof[:-1] if prof[0] == prof[-1] else prof
        for a, s in ((a0, 1), (a1, -1)): t = math.radians(a); V = [(r * cos(t), r * sin(t), z) for r, z in P]; n = len(P); s0 = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); p.brut(V, [list(range(n))[::1 if (s0 > 0) == (s > 0) else -1]], coupe_)
    # carter : tambour d'axe Y, ouvert devant
    cz = .108; [p.flanc([(-.034, .028), (.034, .028), (.020, .062), (-.020, .062)], .014, x - .007, 'alu', .002) for x in (-.040, .040)]
    with p.en(T(0, 0, cz), AV):
        p.tour([(0, -.050), (.060, -.050), (.066, -.044), (.066, .024), (.072, .026), (.072, .034), (.058, .034), (.058, -.040), (0, -.040)], ['alu', 'alu', 'alu', 'alu', 'alu', 'rouge', 'alu', 'alu'], 22); [p.cyl(.0032, .004, (.065 * cos(a), .065 * sin(a), .036), 'acier', 6) for a in (2 * pi * i / 8 + .3 for i in range(8))]
        # vilebrequin : joues à contrepoids, maneton, pignon de distribution
        K = [(.012 * cos(t), .034 + .012 * sin(t)) for t in (pi * i / 6 for i in range(7))] + [(-.018, .004), (-.044, -.012), (-.038, -.034), (-.020, -.048), (0, -.052), (.020, -.048), (.038, -.034), (.044, -.012), (.018, .004)]
        for z in (-.026, .008):
            with p.en(T(0, 0, z), R('Z', -35)): p.plaque(K, .009, 'acier')
        with p.en(R('Z', -35)): p.cyl(.0085, .040, (0, .034, -.002), 'inox', 10)
        p.cyl(.011, .030, (0, 0, -.034), 'inox', 12); p.cyl(.0095, .032, (0, 0, .032), 'inox', 12); n = 14; O = [((.0185 if j % 2 else .0210) * cos(2 * pi * j / (2 * n)), (.0185 if j % 2 else .0210) * sin(2 * pi * j / (2 * n))) for j in range(2 * n)]
        with p.en(T(0, 0, .026)): p.plaque(O, .006, 'laiton')
        p.tour([(0, .046), (.006, .046), (.006, .050), (0, .051)], 'laiton', 12)
    M = Vector((T(0, 0, cz) @ AV @ R('Z', -35)) @ Vector((0, .034, 0)))
    for s in (-1, 1):  # deux cylindres en V
        B = T(0, 0, cz) @ R('Y', 27 * s)
        with p.en(B):
            a0, a1 = 148, 392; coque([(.026, .058), (.032, .058), (.032, .150), (.026, .150), (.026, .058)], 'fonte', 12, a0, a1); p.tour([(.026, .058), (.044, .060), (.044, .066), (.032, .066)], 'alu', 14)
            for i in range(6): z = .073 + .0130 * i; coque([(.031, z), (.0488, z), (.0488, z + .0024), (.031, z + .0024)], 'alu', 10, a0, a1)
            # culasse, chambre, soupapes et ressorts, bougie
            coque([(.026, .150), (.050, .150), (.050, .168), (.044, .176), (.020, .180), (.010, .172), (.022, .160), (.026, .150)], 'alu', 10, a0, a1); [p.cyl(.0030, .006, (.043 * cos(a), .043 * sin(a), .176), 'acier', 6) for a in (-2.6, -1.57, -.5)]
            for x in (-.013, .013): p.cyl(.0092, .0020, (x, .004, .1555), 'inox', 12); p.tube([(x, .004, .156), (x, .004, .198)], .0017, 'inox', 5); p.tube([(x + .0056 * cos(2 * pi * i / 8), .004 + .0056 * sin(2 * pi * i / 8), .179 + .00075 * i) for i in range(25)], .0011, 'acier', 3); p.cyl(.0070, .0025, (x, .004, .1985), 'acier', 10); p.tube([(x * 2.6, -.037, .200), (x * 1.6, .002, .2045), (x * .8, .006, .2015)], [.0028, .0040, .0028], 'laiton', 6)
            [p.tube([(x, -.037, .052), (x, -.037, .200)], .0022, 'laiton', 5) for x in (-.034, .034)]
            with p.en(T(0, .020, .172), R('X', -34)): p.cyl(.0042, .014, (0, 0, 0), 'acier', 10); p.cyl(.0062, .005, (0, 0, .008), 'acier', 6); p.tour([(.0036, .010), (.0040, .014), (.0032, .018), (.0036, .022), (.0024, .026), (0, .027)], 'email', 8)
            # piston à segments
            L = Vector(B.inverted() @ M); h = L.z + math.sqrt(max(0, .078 ** 2 - L.x ** 2)); h = min(h, .134); p.tour([(0, h - .012), (.024, h - .014), (.0252, h - .012), (.0252, h + .012), (.024, h + .015), (0, h + .016)], 'inox', 14); [p.tour([(.0252, z), (.0257, z + .0007), (.0252, z + .0014)], 'cadran', 14) for z in (h + .003, h + .007, h + .011)]
        P = B @ Vector((0, 0, h)); d = P - M; y = .006 * s; X = Vector((d.z, 0, -d.x)).normalized(); A = lambda c, w, e: [tuple(c + X * w + Vector((0, y + e, 0))), tuple(c - X * w + Vector((0, y + e, 0))), tuple(c - X * w + Vector((0, y - e, 0))), tuple(c + X * w + Vector((0, y - e, 0)))]
        p.loft([A(M + d * .14, .0085, .0040), A(M + d * .35, .0062, .0030), A(M + d * .90, .0048, .0030)][::1], 'acier', True, True); p.cyl(.0135, .010, tuple(M + Vector((0, y, 0))), 'acier', 14, 'Y'); p.cyl(.0080, .011, tuple(P + Vector((0, y, 0))), 'acier', 10, 'Y')
        # échappement et prise d'air
        q = lambda x, y, z: tuple(B @ Vector((x, y, z))); p.lisse([q(s * .044, -.012, .164), q(s * .066, -.014, .166), q(s * .086, -.018, .140), q(s * .092, -.022, .090), q(s * .094, -.024, .070)], .0085, 'cuivre', 7, 2); p.lisse([q(-s * .040, -.022, .166), q(-s * .052, -.034, .172), tuple(Vector((0, -.050, .262)))], .0075, 'alu', 8, 2)
    with p.en(T(0, -.052, .268)): p.tour([(0, -.026), (.012, -.026), (.014, -.022), (.014, -.004), (.009, 0), (.009, .016), (.017, .024), (.018, .028), (.013, .028), (.007, .018)], 'laiton', 14)
    p.boite((.030, .024, .024), (0, -.052, .234), 'laiton', .003)


@fiche('lentille_phare', 'Optique de phare', (.4, .66, .4), 16, 360, 'marin', 'légendaire', ('falaises', 'plages', 'delta'), 'laiton', ['laiton', 'cuivre', 'vert'], chez='mer', light=dict(color='#ffe2a6', power=1.))
def _(p, o):
    p.tour([(0, 0), (.190, 0), (.200, .006), (.200, .022), (.184, .030), (.150, .038), (.132, .050), (.128, .092), (.140, .104), (.172, .112), (.176, .118), (.176, .130), (.168, .134), (0, .134)], ['fonte'] * 7 + ['laiton'] * 6, 24); [p.cyl(.0062, .006, (.180 * cos(a), .180 * sin(a), .029), 'laiton', 6) for a in (2 * pi * i / 8 for i in range(8))]
    # optique : œil de verre cerné d'anneaux prismatiques, huit panneaux
    n = 8; z0, zc, z1 = .146, .335, .524; prof = lambda z: .150 - .085 * max(0, abs(z - zc) - .062) ** 1.35 * 3.0
    for s in (-1, 1):
        for i in range(6):
            a = zc + s * (.050 + .0235 * i); b = a + s * .0215; ra, rb = prof(a), prof(b); Q = [(ra - .016, a), (ra + .010, a + s * .001), (rb - .004, b)]; p.tour(Q if s > 0 else Q[::-1], 'verre_prisme', 20); e = [(ra + .0098, a + s * .0001), (ra + .0108, a + s * .0012), (ra + .0098, a + s * .0024)]; p.tour(e if s > 0 else e[::-1], 'givre', 20)
    p.tour([(.142, zc - .046), (.156, zc - .024), (.161, zc), (.156, zc + .024), (.142, zc + .046)], 'verre_prisme', 20)
    for i in range(n):
        a = 2 * pi * (i + .5) / n; p.tube([(r * cos(a), r * sin(a), z) for r, z in ((.158, z0 - .012), (.152, z0 + .03), (.166, zc - .060), (.170, zc), (.166, zc + .060), (.152, z1 - .03), (.118, z1 + .010))], .0044, 'laiton', 4); b = 2 * pi * i / n
        with p.en(R('Z', math.degrees(b)), T(.158, 0, zc), R('Y', 90)): p.tour([(.048, -.010), (.048, .006), (.043, .008), (.0425, -.002)], 'laiton', 12); [p.tour([(a_, z_ - .002), (b_, z_ + .0045), (b_, z_ - .002)], ['verre_prisme', 'givre'], 12) for a_, b_, z_ in ((.0425, .031, .002), (.031, .019, .004))]; p.tour([(.019, .003), (.012, .0110), (0, .0135)], 'verre_prisme', 12)
    for z, r in ((zc - .050, .155), (zc + .050, .155), (z0 - .008, .160)): p.tube(cercle(r, (0, 0, z), 28), .0040, 'laiton', 4, ferme=True)
    p.tour([(.100, .530), (.128, .530), (.134, .536), (.132, .546), (.112, .558), (.076, .582), (.040, .598), (.034, .604), (.034, .618), (.046, .622), (.040, .634), (.018, .646), (.008, .650), (0, .660)], 'laiton', 20)
    # lampe au foyer
    p.tour([(0, .134), (.040, .134), (.040, .146), (.016, .156), (.012, .200), (.030, .210), (.034, .240), (.026, .262), (.016, .268), (0, .268)], 'laiton', 11); p.tour([(.016, .268), (.022, .290), (.020, .330), (.014, .400), (.012, .400)], 'verre', 12); l = o.allume(); l.boule(.016, (0, 0, .318), 'lampe', 12, 9, (1, 1, 1.9)); l.boule(.034, (0, 0, .322), 'abat_jour', 12, 8, (1, 1, 1.5)); [l.cyl(.026, .0012, (.1735 * cos(b), .1735 * sin(b), zc), 'lampe', 14, 'X') for b in (0, pi)]


@fiche('cheval_manege', 'Cheval de manège', (1.27, 1.61, .38), 38, 380, 'fête', 'légendaire', ('plaine', 'bocage', 'mediterranee'), 'blanc', ['blanc', 'noir', 'creme', 'rose', 'bleu'], chez='ferme')
def _(p, o):
    m = 'blanc'; dz = .02
    def muscles(n):  # épaule, cuisse, flanc creusé, plis de l'encolure : la main du sculpteur
        G = lambda x, c, w: math.exp(-((x - c) / w) ** 2)
        def f(i, j):
            t = i / n; a = 2 * pi * j / 20; k = abs(cos(a)); h = sin(a)
            return k * (.085 * G(t, .15, .07) * G(h, .05, .6) - .070 * G(t, .285, .045) * G(h, -.15, .5) + .085 * G(t, .555, .055) * G(h, -.05, .55) - .060 * G(t, .455, .035) * G(h, .2, .7)) + .030 * G(t, .67, .03) - .035 * G(t, .725, .022) + .028 * G(t, .78, .025) + .006 * sin(9 * a + 14 * t)
        return f
    # croupe, ventre, poitrail et encolure d'un seul tenant
    boudin(p, lisse_sections([(-.395, .955, 0, .030, .040), (-.375, .965, 0, .088, .098), (-.300, .975, 0, .124, .142), (-.200, .965, 0, .128, .146), (-.080, .945, 0, .118, .134), (.060, .945, 0, .120, .138), (.180, .965, 0, .124, .152), (.275, 1.010, 0, .110, .150), (.345, 1.085, 0, .080, .122), (.385, 1.175, 0, .062, .098), (.412, 1.262, 0, .052, .080), (.440, 1.325, 0, .044, .058), (.462, 1.352, 0, .026, .030)], 2), m, 20, ondes=muscles(24))
    # tête busquée : front, chanfrein, naseaux, ganache
    boudin(p, lisse_sections([(.395, 1.345, 0, .024, .030), (.425, 1.328, 0, .050, .068), (.470, 1.296, 0, .054, .076), (.525, 1.252, 0, .044, .058), (.580, 1.204, 0, .036, .045), (.622, 1.166, 0, .037, .043), (.645, 1.146, 0, .024, .030)], 2), m, 16)
    for k in (-1, 1):
        p.boule(.0125, (.482, k * .0500, 1.318), 'cadran', 10, 7, (1.15, .62, .95)); p.lisse([(.462, k * .0490, 1.322), (.478, k * .0555, 1.3345), (.500, k * .0510, 1.318)], .0040, m, 5, 3); p.boule(.0075, (.628, k * .0300, 1.170), 'cadran', 8, 5, (1.2, .6, .8)); p.lisse([(.600, k * .0350, 1.146), (.625, k * .0330, 1.140), (.648, k * .012, 1.134)], .0024, 'terre_cuite', 4, 2)
        p.nappe(lambda u, v, k=k: (.405 + .018 * v - .020 * (1 - abs(2 * u - 1)) * (1 - v), k * (.034 + .010 * v) + (.024 * (1 - v ** 1.6)) * (u - .5), 1.378 + .086 * v), 5, 6, m, None, .006)
    p.lisse([(.620, -.027, 1.138), (.648, 0, 1.124), (.620, .027, 1.138)], .006, 'os', 5, 2)
    # jambes au galop : épaule, genou, boulet, sabot ferré
    J = [(.105, [(.205, .960, .066, .092), (.300, .880, .050, .062), (.405, .820, .030, .036), (.425, .800, .031, .034), (.400, .730, .020, .023), (.375, .655, .017, .019), (.360, .615, .023, .025), (.338, .585, .020, .022)], (.328, .570)), (-.105, [(.215, .950, .066, .092), (.330, .905, .050, .060), (.462, .885, .030, .036), (.485, .868, .031, .034), (.505, .790, .020, .023), (.520, .715, .017, .019), (.526, .675, .023, .025), (.536, .640, .020, .022)], (.542, .622)),
         (.100, [(-.290, .960, .080, .120), (-.300, .850, .066, .088), (-.335, .760, .042, .052), (-.415, .690, .029, .036), (-.425, .660, .027, .032), (-.400, .580, .019, .023), (-.380, .510, .018, .020), (-.368, .470, .024, .026), (-.345, .438, .020, .022)], (-.334, .424)), (-.100, [(-.300, .960, .080, .120), (-.330, .860, .066, .088), (-.390, .790, .042, .052), (-.480, .745, .029, .036), (-.500, .718, .027, .032), (-.500, .635, .019, .023), (-.500, .560, .018, .020), (-.498, .520, .024, .026), (-.484, .486, .020, .022)], (-.476, .470))]
    for y, S_, (hx, hz) in J:
        S5 = [(x, z, y * (.62 if i == 0 else .80 if i == 1 else 1), w * .72, h) for i, (x, z, w, h) in enumerate(S_)]; boudin(p, lisse_sections(S5, 2), m, 8); a, b = S_[-1], (hx, hz); d = Vector((b[0] - a[0], 0, b[1] - a[1])).normalized(); c = Vector((a[0], y, a[1]))
        boudin(p, [(c.x + d.x * t, c.z + d.z * t, y, w, h) for t, w, h in ((-.004, .018, .023), (.016, .024, .030), (.042, .028, .036))], 'cadran', 10); boudin(p, [(c.x + d.x * t, c.z + d.z * t, y, .029, .037) for t in (.042, .048)], 'laiton', 10)
    # crinière en mèches et queue, dorées
    g = p.rnd; enc = courbe([(.235, .0, 1.128), (.300, 0, 1.212), (.342, 0, 1.300), (.390, 0, 1.376), (.440, 0, 1.390)], 5); n = len(enc)
    boudin(p, [(q.x + .006, q.z - .012, 0, .020, .020) for q in enc[::2]], 'bois', 6)  # assise sombre sous les mèches
    def meche(A, r, m_, s=3): C_ = courbe(A, 2); p.tube(C_, [r * (.55 + .45 * sin(pi * min(1, .15 + 1.1 * j / (len(C_) - 1)))) * (1 - (j / (len(C_) - 1)) ** 3) + .0007 for j in range(len(C_))], m_, s, bouts=False)
    for i in range(n):
        q = enc[i]
        for k in (-1, 1):
            f = .105 + .060 * g.random(); o_ = .020 * g.random() - .010; v = .018 * sin(i * .9 + k)
            meche([q + Vector((.010, 0, .004)), q + Vector((-.012 + o_, k * .036, -.006)), q + Vector((-.040 + v, k * (.062 + .006 * g.random()), -f * .52)), q + Vector((-.030 - v, k * (.066 + .008 * g.random()), -f)), q + Vector((-.078 + v, k * .062, -f * 1.32))], .0098, ('ocre', 'ocre', 'bois')[i % 3])
    for i in range(6): y = (i - 2.5) * .0095; meche([(.432, y * .5, 1.392), (.470, y, 1.394), (.508, y * 1.5, 1.352), (.516 + .006 * (i % 2), y * 1.35, 1.296 - .012 * (i % 3))], .0072, ('ocre', 'bois')[i % 3 == 1])
    p.tube(courbe([(-.375, 0, 1.000), (-.420, 0, 1.034), (-.458, 0, 1.030)], 2), [.026, .024, .022, .020, .016], 'ocre', 7)
    for i in range(17):
        a = 2.4 * i; r = .021 * math.sqrt(i / 17); u = .9 + .35 * g.random(); meche([(-.440, r * cos(a), 1.034 + r * sin(a)), (-.505 - .012 * sin(a), r * 1.5 * cos(a), 1.012 + r * sin(a)), (-.560 - .022 * sin(a), r * 2.3 * cos(a), .900 + .5 * r), (-.545 + .030 * cos(a), r * 2.6 * cos(a), .790), (-.590 + .040 * cos(a * 1.7), r * 2.2 * cos(a), .905 - .230 * u)], .0100, ('ocre', 'ocre', 'bois')[i % 3])
    # tapis, selle, sangle, harnais à pierres
    dos = lambda x: .965 + .147 + .02 * abs(x + .06) - .010
    def drap(w0, x0, x1, bas, e, mat_, fest=0):
        def f(u, v): x = x0 + (x1 - x0) * v; a = (1 - 2 * u) * bas; r = .134 + e; return (x, r * .96 * sin(a), .945 + (r + .012 * abs(x + .06) / .15) * cos(a) - (fest * abs(sin(v * pi * 4 + pi / 8)) if abs(2 * u - 1) > .98 else 0))
        p.nappe(f, 10, 8, mat_)
    drap(0, -.215, .115, 1.72, .014, 'vinyl_rouge', .016); drap(0, -.165, .070, 1.28, .020, 'vinyl_bleu', .010)
    p.nappe(lambda u, v: (-.150 + .205 * v, .092 * (2 * u - 1) * (1 - .30 * abs(2 * v - 1)), 1.108 + .060 * abs(2 * v - 1) ** 2.2 - .055 * (2 * u - 1) ** 2), 8, 8, 'cuir', None, .014)
    for x in (-.212, .112): p.tube([(x, .150 * .96 * sin(a), .945 + (.150 + .012 * abs(x + .06) / .15) * cos(a)) for a in (1.70 * (2 * i / 16 - 1) for i in range(17))], .0050, 'laiton', 5)
    p.lisse([(.110, .137, 1.000), (.230, .128, .985), (.330, .084, .990), (.388, 0, 1.000), (.330, -.084, .990), (.230, -.128, .985), (.110, -.137, 1.000)], .0095, 'vinyl_rouge', 6, 3)
    for q in ((.230, .134, .985), (.330, .092, .990), (.398, 0, 1.000), (.330, -.092, .990), (.230, -.134, .985)): p.boule(.013, q, 'laiton', 8, 5); p.boule(.0085, tuple(Vector(q) * 1.0 + Vector((.004 if abs(q[1]) < .1 else 0, .0075 * (1 if q[1] > 0 else -1 if q[1] < 0 else 0), 0)) + Vector((.007 if q[1] == 0 else 0, 0, 0))), 'vitrail_bleu', 7, 4)
    for x, z, w, h, t in ((.565, 1.216, .040, .051, -40), (.452, 1.318, .056, .077, -35)):
        with p.en(T(x, 0, z), R('Y', 90 + 38)): p.tube([(h * cos(a), w * sin(a), 0) for a in (2 * pi * i / 14 for i in range(14))], .0052, 'vinyl_rouge', 5, ferme=True)
    for k in (-1, 1): p.lisse([(.560, k * .042, 1.222), (.510, k * .054, 1.262), (.455, k * .057, 1.300)], .0046, 'vinyl_rouge', 4, 2); p.lisse([(.575, k * .044, 1.190), (.470, k * .090, 1.130), (.320, k * .115, 1.110), (.150, k * .070, 1.150), (.060, 0, 1.185)], .0042, 'cuir', 4, 3); p.boule(.010, (.560, k * .044, 1.215), 'laiton', 8, 6)
    # barre torse et socle
    N = 6; T_ = 20; p.loft([[(.0165 * (1 + .16 * cos(3 * (t - .62 * j))) * cos(t), .0165 * (1 + .16 * cos(3 * (t - .62 * j))) * sin(t), .055 + (1.555 - .055) * j / T_) for t in (2 * pi * i / N for i in range(N))] for j in range(T_ + 1)], 'laiton'); p.boule(.030, (0, 0, 1.580), 'laiton', 10, 7); p.tour([(0, 0), (.180, 0), (.190, .006), (.190, .022), (.176, .032), (.060, .044), (.034, .060), (.024, .070), (0, .070)], ['vinyl_rouge', 'vinyl_rouge', 'laiton', 'vinyl_rouge', 'vinyl_rouge', 'laiton', 'laiton', 'laiton'], 24)


@fiche('geode', 'Améthyste en géode', (.325, .415, .2), 11, 260, 'montagne', 'légendaire', (), 'noyer', ['noyer', 'noir', 'laiton'], chez='hiver', surface=False)
def _(p, o):
    g = p.rnd; c = .235; F = lambda a: (1 + .08 * sin(2 * a + .6) + .05 * sin(3 * a + 2) + .03 * sin(5 * a)); B = lambda a, r: (.150 * F(a) * r * cos(a), .172 * F(a) * r * sin(a))
    gros = lambda a, v: 1 + .035 * sin(7 * a + 5 * v) * sin(3 * a - 4 * v) + .020 * sin(13 * a + 9 * v)
    # écorce de basalte, puis bandes d'agate sur la tranche, puis la cavité
    p.nappe(lambda u, v: (lambda a, t: (-B(a, cos(t) * gros(a, t))[0], .045 - .135 * sin(t) * gros(a, t), c + B(a, cos(t) * gros(a, t))[1]))(2 * pi * (1 - u), v * pi / 2), 40, 6, 'terre')
    R_ = [1.0, .952, .930, .905, .885, .858, .832, .815]; C = ['pierre', 'agate_pale', 'agate', 'agate_pale', 'pierre', 'cristal_clair', 'cristal']; fil = lambda a, r: r + (.010 * sin(5 * a + 1) + .006 * sin(11 * a)) * (1 if .82 < r < .97 else 0)
    for i, m in enumerate(C): p.nappe(lambda u, v, i=i: (lambda a, r: (-B(a, r)[0], .045 + .0015 * (i + v), c + B(a, r)[1]))(2 * pi * u, fil(2 * pi * u, R_[i] + (R_[i + 1] - R_[i]) * v) * (lambda k: gros(2 * pi * u, 0) * (1 - k) + k)((i + v) / 7)), 40, 1, m)
    bosse = lambda a, t: 1 + .035 * sin(17 * a + 3 * t) * sin(9 * t + 2 * a) + .02 * sin(31 * a)
    cav = lambda a, t: Vector((-B(a, .815 * cos(t))[0], .055 - .105 * sin(t) * bosse(a, t), c + B(a, .815 * cos(t))[1])); NA, NT = 38, 8
    for i in range(NA):  # paroi entière en petites pointes serrées
        for j in range(NT):
            jit = lambda x, y: (2 * pi * (x + .32 * sin(x * 12.9 + y * 7.7)) / NA, pi / 2 * min(1, max(0, (y + (.30 * sin(x * 5.3 + y * 11.1) if 0 < y < NT else 0)) / NT) ** .85))
            E = [cav(*jit(x % NA, y)) for x, y in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]; m_ = sum(E, Vector()) / 4; w = ((E[0] - E[2]).length + (E[1] - E[3]).length) / 2; n_ = (Vector((0, .060, c)) - m_).normalized(); g.random(); k = 'cristal' if sin(i * .5 + 1.1 * j) + sin(i * .21 - .8 * j) > .45 else 'cristal_sombre'
            S5 = m_ + n_ * w * g.uniform(.30, .75) + Vector((g.uniform(-.2, .2), 0, g.uniform(-.2, .2))) * w
            for e in range(4):
                a_, b_ = E[e], E[(e + 1) % 4]
                if (b_ - a_).length > 1e-5: V3 = [a_, b_, S5]; q_ = (b_ - a_).cross(S5 - a_); p.brut([tuple(v) for v in (V3 if q_.dot(n_) > 0 else [b_, a_, S5])], [[0, 1, 2]], k)
    # druse : quelques grandes pointes d'abord, puis de plus petites dans les vides ; aucune n'est droite ni régulière
    K = []; TAILLES = [(.0150, 7, 1.0), (.0105, 20, .9), (.0072, 42, .8)]
    for r, n, _s in TAILLES:
        for _e in range(n * 14):
            if n == 0: break
            a = 2 * pi * g.random(); t = math.asin(g.random() ** .8); q = cav(a, t)
            if any((q - o_).length < (r + w) * 1.02 for o_, w in K): continue
            d = Vector((0, .055, c)) - q; d = Vector((d.x, abs(d.y) * .4 + .050, d.z)).normalized() + Vector((g.uniform(-.38, .38), g.uniform(-.1, .2), g.uniform(-.38, .38))); l = r * g.uniform(2.2, 4.4); d.normalize(); bout = q + d * l; ray = math.hypot(bout.x / .150, (bout.z - c) / .172)
            if ray > .74 or bout.y > .070: continue  # aucune pointe ne dépasse de l'ouverture
            n -= 1; K.append((q, r)); R6 = [r * g.uniform(.72, 1.12) for _ in range(6)]; ph = g.random() * 6; tw = g.uniform(.78, .98); h = l * g.uniform(.50, .74); clair = g.random()
            with p.en(T(*(q - d.normalized() * r * .8)), d.to_track_quat('Z', 'Y').to_matrix().to_4x4()):
                A = lambda s, z, pen=0: [(s * R6[e] * cos(ph + 2 * pi * e / 6), s * R6[e] * sin(ph + 2 * pi * e / 6), z + pen * R6[e] * cos(ph + e)) for e in range(6)]; w = 'cristal' if clair < .80 else 'cristal_clair'; p.loft([A(1, 0), A(tw, h, .5)], 'cristal_sombre' if clair < .35 else w); p.brut(A(tw, h, .5) + [(r * g.uniform(-.3, .3), r * g.uniform(-.3, .3), l)], [[e, (e + 1) % 6, 6] for e in range(6)], w)
    # berceau
    p.dalle(.250, .200, .020, (0, -.015, 0), 'noyer', .016, .004); [p.flanc([(-.090, .020), (.062, .020), (.066, .052), (.050, .060), (.030, .046), (-.030, .042), (-.070, .060), (-.094, .064)], .018, x - .009, 'noyer', .003) for x in (-.066, .066)]; p.boite((.070, .0016, .011), (0, .0855, .011), 'laiton', .0004)


@fiche('juke_box', 'Juke-box à arcades lumineuses', (.85, 1.47, .655), 84, 400, 'fête', 'légendaire', ('plaine', 'canyon', 'steppe', 'saline'), 'noyer', ['noyer', 'vinyl_rouge', 'vinyl_vert', 'noir', 'creme'], chez='commerce', light=dict(color='#ffb56a', power=.9), son='musique', sans_volume=True)
def _(p, o):
    l = o.allume(); arche = lambda w, z0, zc, n=18: [(w, z0), (w, zc)] + [(w * cos(t), zc + w * .94 * sin(t)) for t in (pi * i / n for i in range(1, n))] + [(-w, zc), (-w, z0)]
    with p.en(T(0, -.29, 0), XZ): p.plaque(arche(.405, .060, 1.070), .500, 'noyer', 0, 1, 1); p.plaque(arche(.425, .060, 1.070), .060, 'noyer', .004, 1, 1)
    with p.en(T(0, .200, 0), XZ): p.plaque(arche(.415, .060, 1.070), .030, 'noyer', .004, 1, 1)
    [p.boite((.090, .110, .060), (k * .340, y, .030), 'cadran', 0) for k in (-1, 1) for y in (-.22, .16)]; p.boite((.820, .050, .110), (0, .222, .118), 'noyer', .008, 2, 0); p.boite((.824, .008, .010), (0, .247, .150), 'chrome', .002); p.boite((.824, .008, .010), (0, .247, .086), 'chrome', .002)
    # arcades : trois tubes de couleur cerclés de chrome
    for w, m, r in ((.372, 'vitrail_rouge', .026), (.314, 'vitrail_ambre', .022), (.264, 'vitrail_vert', .017)):
        P = [(x, .240, z) for x, z in arche(w, .200 if w > .3 else .640, 1.070, 20)]; P = P if w > .35 else [(x, y, max(z, .640)) for x, y, z in P]; p.tube(P, r, m, 9); l.tube([(x, y + .0006, z) for x, y, z in P], r + .0008, m + '_lueur', 8, bouts=False)
        for k in (-1, 1): z = .200 if w > .35 else .640; p.cyl(r + .006, .020, (k * w, .240, z + .002), 'chrome', 12); p.cyl(r + .005, .012, (k * w, .240, 1.070), 'chrome', 12)
        with p.en(T(0, .240, 1.070 + w * .94), R('Y', 90)): p.cyl(r + .005, .034, (0, 0, 0), 'chrome', 12)
    for k in (-1, 1): p.tube([(k * .343, .236, z) for z in (.20, 1.07)], .0045, 'chrome', 6)
    # vitrine : fond doré, pile de disques, plateau et bras
    with p.en(T(0, .228, 0), XZ): p.plaque(arche(.238, .800, 1.070, 16), .006, 'creme', 0)
    [p.brut([(r * cos(a), .2350, 1.070 + r * .94 * sin(a)) for r, a in ((.225, pi * (i + .06) / 9), (.100, pi * (i + .06) / 9), (.100, pi * (i + .94) / 9), (.225, pi * (i + .94) / 9))], [[0, 1, 2, 3]], ('laiton', 'cuivre')[i % 2]) for i in range(9)]
    for i in range(12): x = -.150 + .0272 * i; p.cyl(.062, .0030, (x, .252, .935), ('noir', 'cadran')[i % 2], 14, 'X')
    with p.en(T(0, .262, .995), R('X', -18)): p.tour([(0, 0), (.094, 0), (.096, .002), (.094, .004), (0, .004)], 'noir', 22); p.tour([(.034, .0042), (.033, .0050), (0, .0052)], 'vinyl_rouge', 14); p.cyl(.003, .010, (0, 0, .008), 'chrome', 8); p.lisse([(.120, -.020, -.010), (.120, -.020, .026), (.092, .000, .024), (.056, .030, .010)], .0045, 'chrome', 6, 3)
    p.nappe(lambda u, v: (.236 * (1 - 2 * u), .262 + .055 * sin(pi * u) ** .7, .815 + .265 * v), 14, 1, 'verre'); p.tube([(.236 * (1 - 2 * i / 14), .262 + .055 * sin(pi * i / 14) ** .7, .815) for i in range(15)], .007, 'chrome', 6)
    # pupitre de sélection incliné : deux volets d'étiquettes, touches, monnayeur
    p.flanc([(.225, .640), (.330, .660), (.325, .690), (.262, .812), (.225, .812)], .500, -.250, 'chrome', .004)
    with p.en(T(0, .2985, .752), R('X', -62.5 + 0)):
        for x in (-.115, .115):
            trait(p, .205, .112, .0012, 'cadran', (x, 0)); [trait(p, .094, .0150, .0020, 'papier', (x - .0505 + .101 * i, -.045 + .018 * j)) for i in (0, 1) for j in range(6)]; [trait(p, .070 - .016 * ((i + j) % 3), .0016, .0024, 'cadran', (x - .0505 + .101 * i, -.0415 + .018 * j)) for i in (0, 1) for j in range(6)]; [trait(p, .052, .0012, .0024, 'vinyl_rouge', (x - .0505 + .101 * i, -.0480 + .018 * j)) for i in (0, 1) for j in range(6)]
    for i in range(16): p.boite((.0210, .018, .012), (-.2150 + .02866 * i, .3290, .674), ('email', 'vinyl_rouge')[i in (7, 8)], 0)
    # bas de façade : toile, résille chromée en éventail, écusson
    A = [(x, z) for x, z in ((-.300, .190), (.300, .190), (.300, .600), (-.300, .600))]
    with p.en(T(0, .230, 0), XZ): p.plaque(A, .004, 'velours', 0)
    for i in range(-5, 6): p.lisse([(.022 * i, .240, .195), (.040 * i, .250, .400), (.058 * i, .240, .596)], .0055, 'chrome', 5, 2)
    for z, w in ((.196, .300), (.596, .300), (.330, .285), (.462, .295)): p.boite((2 * w, .010, .014), (0, .245, z), 'chrome', .003)
    [p.tube([(k * .300, .245, .19), (k * .300, .245, .60)], .0075, 'chrome', 6) for k in (-1, 1)]
    with p.en(T(0, .252, .400), AV): p.tour([(.074, 0), (.074, .008), (.066, .014), (.060, .010), (0, .011)], ['laiton', 'laiton', 'laiton', 'vinyl_rouge'], 24); p.plaque([((.050 if i % 2 == 0 else .021) * sin(pi * i / 5), -(.050 if i % 2 == 0 else .021) * cos(pi * i / 5)) for i in range(10)], .016, 'laiton', .001)
    for k in (-1, 1): p.boite((.004, .200, .260), (k * .4085, -.040, .480), 'cadran', 0); [p.boite((.008, .204, .010), (k * .4095, -.040, .365 + .046 * i), 'chrome', 0) for i in range(6)]
    p.boite((.700, .010, .900), (0, -.296, .56), 'carton', .002)


@fiche('astrolabe', 'Astrolabe des caravanes', (.195, .32, .12), 1.3, 280, 'voyageur', 'légendaire', ('dunes', 'saline', 'canyon', 'steppe'), 'laiton', ['laiton', 'cuivre', 'inox'], chez='souvenirs')
def _(p, o):
    p.dalle(.150, .120, .018, (0, 0, 0), 'noyer', .020, .005, n=4)
    for k in (-1, 1): p.lisse([(k * .052, -.020, .016), (k * .062, -.024, .050), (k * .070, -.012, .078), (k * .068, .000, .096), (k * .062, .006, .112)], .0048, 'laiton', 7, 3)
    p.lisse([(0, -.050, .016), (0, -.056, .080), (0, -.038, .150), (0, -.022, .186)], .0046, 'laiton', 7, 3); p.cyl(.008, .014, (0, -.022, .186), 'laiton', 12, 'Y')
    c = .180; r = .094
    with p.en(T(0, 0, c), R('X', 9), AV):
        # mère et limbe gradué
        p.tour([(0, -.0060), (r, -.0060), (r + .003, -.0035), (r + .003, .0035), (r, .0060), (r - .011, .0060), (r - .012, .0020), (0, .0020)], ['laiton'] * 6 + ['cuivre'], 36)
        for i in range(90):
            with p.en(R('Z', 4 * i)): trait(p, .0092 if i % 5 == 0 else .0050, .0009 if i % 5 == 0 else .0005, .0062, 'cadran', (r - (.0052 if i % 5 == 0 else .0032), 0))
        # tympan : almicantarats et azimuts gravés, horizon émaillé
        def arcc(x, y, R0, m='cadran', w=.00042, z=.0021):
            C = [(x + R0 * cos(2 * pi * i / 26), y + R0 * sin(2 * pi * i / 26)) for i in range(27)]; run = []
            for q in C + [(9, 9)]:
                if math.hypot(*q) < r - .0135: run.append((*q, z))
                else:
                    if len(run) > 1: p.tube(run, w, m, 3, bouts=False)
                    run = []
        [arcc(0, .010 + .0036 * i, .070 - .0098 * i) for i in range(7)]; [arcc(0, 0, q, 'laiton', .0007) for q in (.034, .054, .0795)]; [arcc(k * q, -.030, math.hypot(q, .062), 'cadran', .00035) for q in (.012, .040, .085) for k in (-1, 1)]; p.tube([(-.080, 0, .0021), (.080, 0, .0021)], .0005, 'cadran', 3); p.tube([(0, -.080, .0021), (0, .080, .0021)], .0005, 'cadran', 3)
        # araignée ajourée : écliptique excentrée, flammes portant le nom des étoiles
        with p.en(T(0, 0, .0036), R('Z', 24)):
            G = lambda R0, w, x=0, y=0: p.loft([[(x + q * cos(2 * pi * i / 32), y + q * sin(2 * pi * i / 32), z) for i in range(32)] for q, z in ((R0 - w, 0), (R0 + w, 0), (R0 + w, .0014), (R0 - w, .0014), (R0 - w, 0))], 'laiton')
            G(.0780, .0022); G(.0505, .0036, 0, .0250); [p.tube([(.0505 * cos(t) - .0033 * cos(t), .0250 + .0472 * sin(t), .0016), (.0538 * cos(t), .0250 + .0538 * sin(t), .0016)], .0004, 'cadran', 3) for t in (2 * pi * i / 24 for i in range(24))]
            for a, L in ((200, .078), (340, .078), (270, .078), (270 - 45, .078), (270 + 45, .078)): t = math.radians(a); p.tube([(.006 * cos(t), .006 * sin(t), .0007), (L * cos(t), L * sin(t), .0007)], .0013, 'laiton', 5)
            for x, y, a in ((-.060, -.012, 130), (.058, -.020, 60), (-.034, -.050, 200), (.030, -.056, 320), (.014, -.030, 80), (-.020, -.022, 110), (.020, .034, 40), (-.026, .046, 150), (-.066, .030, 100), (.066, .034, 80)):
                with p.en(T(x, y, .0002), R('Z', a)): p.plaque([(a_, b_) for a_, b_, _ in courbe([(0, -.0030, 0), (.0075, -.0052, 0), (.0130, 0, 0), (.0205, .0045, 0), (.0110, .0050, 0), (.0040, .0042, 0)], 2, True)], .0014, 'laiton')
                p.boule(.0017, (x, y, .0018), 'vitrail_bleu', 6, 4)
        # règle, cheval et axe
        with p.en(T(0, 0, .0056), R('Z', -38)): p.plaque([(-.086, 0), (-.080, -.0046), (-.010, -.0046), (0, -.0080), (.010, -.0046), (.080, -.0046), (.086, 0), (.010, .0004), (0, .0080), (-.010, .0004)], .0016, 'laiton')
        p.tour([(.0062, .0070), (.0062, .0100), (.0035, .0118), (0, .0122)], 'laiton', 16); p.boite((.013, .0034, .0022), (0, 0, .0108), 'cuivre', .0006)
        # trône ajouré, bélière et anneau
        t = [(-.036, r * .93), (-.030, r + .008), (-.018, r + .010), (-.012, r + .022), (0, r + .032), (.012, r + .022), (.018, r + .010), (.030, r + .008), (.036, r * .93)]
        with p.en(T(0, 0, -.004), S(1, -1, 1)): p.plaque(t, .008, 'laiton', .0008); [p.cyl(q, .0088, (x, y, .004), 'cadran', 10) for x, y, q in ((0, r + .013, .0048), (-.018, r + .001, .0032), (.018, r + .001, .0032))]
        p.tube([(.0085 * cos(a), -(r + .036) + .0085 * sin(a), 0) for a in (2 * pi * i / 16 for i in range(16))], .0021, 'laiton', 6, ferme=True)
    p.boite((.060, .0016, .009), (0, .0605, .010), 'laiton', .0004)


construit('legendes', 'Légendes')
