"""Famille curiosites : les objets épiques, beaux et rares, sans aucun avantage. `chez` : la famille dont ils partagent les lieux de trouvaille. Seul le modèle est rangé à part."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

AV = R('X', -90)  # plan (x, y) d'une roue -> face vers l'avant


def roue_dentee(p, r, n, ep, m='laiton', bras=5, moyeu=.18, creux=.72):
    """Roue dentée dans le plan courant, épaisseur centrée : couronne, bras et moyeu."""
    h = min(.10 * r, 2.2 * r / n); O = []
    for i in range(n):
        for a, q in ((.10, r - h), (.28, r), (.55, r), (.73, r - h)): t = 2 * pi * (i + a) / n; O.append((q * cos(t), q * sin(t)))
    I = [(creux * r * cos(2 * pi * i / n), creux * r * sin(2 * pi * i / n)) for i in range(n)]; e = ep / 2; V = [(x, y, z) for z in (-e, e) for x, y in O + I]; k = 5 * n; F = []
    for i in range(n):  # une seule pointe intérieure par dent : même contour, un tiers de facettes en moins
        a, j = 4 * i, (i + 1) % n; u = [a, a + 1, a + 2, a + 3]; v = [4 * n + i, a, a + 3, 4 * j, 4 * n + j]
        F += [[q + k for q in u], [q + k for q in v], u[::-1], v[::-1]] + [[q, w, w + k, q + k] for q, w in ((a, a + 1), (a + 1, a + 2), (a + 2, a + 3), (a + 3, 4 * j))] + [[4 * n + j, 4 * n + i, 4 * n + i + k, 4 * n + j + k]]
    p.brut(V, F, m); p.cyl(moyeu * r, ep * 1.7, (0, 0, 0), m, 12)
    for i in range(bras):
        with p.en(R('Z', 360 * i / bras)): p.boite(((creux + .03) * r - moyeu * r * .6, .11 * r, ep * .7), ((creux * r + moyeu * r * .6) / 2, 0, 0), m, 0)


def trait(p, w, h, z, m, c=(0, 0)):
    """Trait peint : un seul quadrilatère vers +Z du plan courant."""
    p.brut([(c[0] - w / 2, c[1] - h / 2, z), (c[0] + w / 2, c[1] - h / 2, z), (c[0] + w / 2, c[1] + h / 2, z), (c[0] - w / 2, c[1] + h / 2, z)], [[0, 1, 2, 3]], m)


def rond(p, r, c, m, n=8): p.brut([(c[0] - r * cos(2 * pi * i / n), c[1], c[2] + r * sin(2 * pi * i / n)) for i in range(n)], [list(range(n))], m)  # pastille peinte, vers l'avant


def pied_tourne(p, r, h, c=(0, 0, 0), m='noyer', seg=36): p.tourne(c, r, [(0, 0), (.96, 0), (1, .08 * h), (1, .30 * h), (.94, .42 * h), (.90, .50 * h), (.90, .72 * h), (.86, .86 * h), (.80, h), (0, h)], m, seg)


# ------------------------------------------------------------------ décoration et confort
@fiche('oiseau_cage', 'Oiseau chanteur en cage', (.185, .305, .165), .9, 160, 'brocante', 'épique', (), 'laiton', ['laiton', 'vert', 'creme', 'noir'], chez='deco', surface=False)
def _(p, o):
    pied_tourne(p, .082, .036); p.tourne((0, 0, .036), .070, [(0, 0), (1, 0), (1.03, .003), (1, .006), (0, .006)], 'laiton', 36); r, z0, z1, h = .064, .042, .185, .068
    for i in range(20): a = 2 * pi * i / 20; p.tube([(r * cos(a), r * sin(a), z0), (r * cos(a), r * sin(a), z1)] + [(r * cos(t) * cos(a), r * cos(t) * sin(a), z1 + h * sin(t)) for t in (.35, .7, 1.05, 1.38)], .00115, 'laiton', 4, bouts=False)
    for z, q in ((.052, .0018), (.118, .0013), (.185, .0022)): p.tube(cercle(r, (0, 0, z), 30), q, 'laiton', 5, ferme=True)
    p.tour([(0, .247), (.016, .249), (.018, .253), (.010, .259), (.005, .266), (.007, .272), (0, .277)], 'laiton', 20); p.tube(cercle(.013, (0, 0, .290), 20, 'xz'), .0019, 'laiton', 7, ferme=True)
    # perchoir fleuri
    p.lisse([(-.060, .004, .098), (-.028, -.002, .094), (.010, .004, .097), (.058, -.004, .104)], .0032, 'ecorce', 8, 5); [p.feuille((x, .002, .099), d, .024, .014, 'feuille', 'ovale', .3, nu=2, nv=4) for x, d in ((-.040, (-.4, .6, .5)), (-.046, (.2, -.7, .4)), (.034, (.5, .6, .4)), (.044, (.3, -.8, .2)))]
    # l'oiseau : chardonneret de bois peint, dressé en travers du perchoir
    with p.en(T(.002, -.008, .1000), R('Z', 62)):
        corps = lisse_sections([(-.034, .0135, 0, .0035, .0030), (-.024, .0165, 0, .0090, .0078), (-.010, .0215, 0, .0148, .0142), (.005, .0280, 0, .0164, .0160), (.016, .0370, 0, .0134, .0132), (.022, .0450, 0, .0112, .0108), (.0262, .0520, 0, .0108, .0106), (.0300, .0580, 0, .0084, .0078), (.0322, .0612, 0, .0030, .0028)], 2)
        boudin(p, corps, 'fleur_jaune', 14); p.boule(.0150, (.0105, 0, .0232), 'os', 12, 8, (.92, .84, 1.02)); p.boule(.0088, (.0325, 0, .0540), 'rouge', 10, 7, (.78, .98, .95)); p.boule(.0098, (.0246, 0, .0585), 'cadran', 10, 6, (.95, .88, .62))
        for a, b, w in (((.0375, 0, .0552), (.0512, 0, .0528), .0036), ((.0372, 0, .0530), (.0490, 0, .0514), .0028)): p.tube([a, tuple((Vector(a) * .45 + Vector(b) * .55)), b], [w, w * .55, .0003], 'os', 7)
        def penne(A, B, W, n_, m_, bombe=.0016):  # une plume : hampe de A à B, bords arrondis
            A, B = Vector(A), Vector(B); n_ = Vector(n_).normalized(); t = (B - A).cross(n_).normalized(); p.nappe(lambda u, v: A + (B - A) * v + t * ((u - .5) * W * (.55 + .45 * sin(pi * min(1, .12 + .62 * v))) * (1 if v < .99 else .35)) + n_ * bombe * (sin(pi * v) + 1 - (2 * u - 1) ** 2), 2, 3, m_, None, .0007)
        for k in (-1, 1):
            p.boule(.0032, (.0318, k * .0088, .0565), 'os', 8, 5, (1, .5, 1)); p.boule(.0023, (.0320, k * .0098, .0566), 'cadran', 8, 6); p.boule(.0006, (.0330, k * .0118, .0574), 'fleur_blanche', 4, 3)
            for i in range(6): penne((.004 - .0035 * i, k * (.0150 + .0004 * i), .0345 - .0028 * i), (-.040 + .0050 * i, k * (.0085 + .0012 * i), .0165 - .0022 * i), .0074, (0, k, .25), 'cadran' if i % 2 else 'olive')
            for i in range(4): penne((.013 - .005 * i, k * .0140, .0375 - .0012 * i), (-.007 - .004 * i, k * .0168, .0225 + .0010 * i), .0085, (0, k, .2), ('olive', 'vinyl_ocre')[i == 0], .0024)
            p.lisse([(.004, k * .0062, .0155), (.0065, k * .0066, .0060), (.0020, k * .0066, .0010)], .0010, 'terre_cuite', 5, 3)
            for y in (-.0032, 0, .0032): p.lisse([(.0015, k * .0066, .0014), (.0062, k * .0066 + y, .0016), (.0082, k * .0066 + y * 1.3, -.0022)], .0008, 'terre_cuite', 4, 2)
            p.lisse([(.0015, k * .0066, .0014), (-.0032, k * .0066, .0008), (-.0044, k * .0066, -.0026)], .0008, 'terre_cuite', 4, 2)
        for i in range(5): penne((-.024, (i - 2) * .0018, .0180 - .0006 * abs(i - 2)), (-.0560, (i - 2) * .0042, .0030 + .0010 * abs(i - 2)), .0068, (.3, 0, 1), ('cadran', 'olive')[i % 2])
    # clé de remontage
    p.cyl(.0035, .020, (.088, 0, .018), 'laiton', 10, 'X'); p.tube(cercle(.0075, (.1015, .0075, .018), 14, 'yz'), .0018, 'laiton', 6, ferme=True); p.tube(cercle(.0075, (.1015, -.0075, .018), 14, 'yz'), .0018, 'laiton', 6, ferme=True)
    # de loin : huit barreaux plus épais, un cerceau, le socle et la tache claire de l'oiseau ; la cage reste ajourée
    d = o.lointain(); d.tour([(0, 0), (.082, 0), (.078, .034), (.064, .042), (0, .042)], ['noyer', 'noyer', 'laiton', 'laiton'], 8)
    for i in range(8): a = 2 * pi * i / 8; d.tube([(r * cos(a), r * sin(a), .040), (r * cos(a), r * sin(a), z1), (r * .74 * cos(a), r * .74 * sin(a), z1 + h * .68), (.004 * cos(a), .004 * sin(a), z1 + h)], .0021, 'laiton', 3, bouts=False)
    d.tube(cercle(r, (0, 0, z1), 8), .0024, 'laiton', 3, ferme=True); d.boule(.0190, (.004, 0, .128), 'fleur_jaune', 6, 4, (.9, .9, 1.35)); d.tube(cercle(.013, (0, 0, .290), 6, 'xz'), .0024, 'laiton', 3, ferme=True)


@fiche('kaleidoscope', 'Kaléidoscope de laiton', (.275, .22, .1), 1.1, 120, 'voyageur', 'épique', (), 'cuir', ['cuir', 'velours_vert', 'velours', 'noir'], chez='deco', sans_volume=True, anim='helice')
def _(p, o):
    p.dalle(.165, .095, .016, (-.010, 0, 0), 'noyer', .020, .004); p.dalle(.150, .080, .004, (-.010, 0, .016), 'laiton', .016, .001)
    for k in (-1, 1): p.lisse([(-.010, k * .020, .020), (-.010, k * .034, .052), (-.010, k * .031, .092), (-.010, k * .034, .122)], .0042, 'laiton', 9, 5); p.cyl(.0085, .016, (-.010, k * .0325, .124), 'laiton', 16, 'Y', b=.0015)
    A = T(-.010, 0, .124) @ R('Y', -13)
    with p.en(A):
        with p.en(R('Y', 90)): p.tour([(.0125, -.150), (.0195, -.148), (.0205, -.142), (.0190, -.134), (.0240, -.128), (.0240, -.108), (.0262, -.106), (.0262, -.098), (.0246, -.096)], 'laiton', 32); p.tour([(0, -.146), (.0125, -.1475)], 'cadran', 24); p.tour([(.0246, -.096), (.0252, -.094), (.0252, .034), (.0246, .036)], 'cuir', 32); p.tour([(.0246, .036), (.0262, .038), (.0262, .046), (.0250, .048), (.0250, .096), (.0300, .099), (.0300, .106), (.0125, .107)], 'laiton', 32); p.tour([(.0125, .1072), (0, .1074)], 'cadran', 24)
        p.couture([(-.094 + .0128 * i, 0, -.0254) for i in range(11)], 'creme', .0006, .008)
        for x in (-.030, .012): p.tube(cercle(.0256, (x, 0, 0), 28, 'yz'), .0011, 'laiton', 5, ferme=True)
    # roue de verres colorés, qui tourne devant l'objectif
    c = A @ Vector((.118, 0, .020)); q = o.mobile('roue', tuple(c), 'X', 360)
    with q.en(T(*c), R('Y', 90 - 13)):
        V = ['vitrail_rouge', 'vitrail_ambre', 'vitrail_bleu', 'vitrail_vert']; n = 12; r0, r1 = .012, .043
        for i in range(n):
            a0, a1 = 2 * pi * (i + .07) / n, 2 * pi * (i + .93) / n; K = [(r * cos(a), r * sin(a)) for r, a in ((r0, a0), (r1, a0), (r1, (a0 + a1) / 2), (r1, a1), (r0, a1))]; q.plaque(K, .003, V[(i * 5) % 4]); a = 2 * pi * i / n; q.tube([(r0 * cos(a), r0 * sin(a), .0015), (r1 * cos(a), r1 * sin(a), .0015)], .0014, 'laiton', 5)
        q.tour([(.042, -.0025), (.0475, -.002), (.049, .0015), (.0475, .005), (.042, .0055), (.042, -.0025)], 'laiton', 40); q.tour([(0, -.005), (.010, -.005), (.013, -.002), (.013, .005), (.008, .009), (0, .010)], 'laiton', 20)
        for i in range(24): a = 2 * pi * i / 24; q.boule(.0021, (.049 * cos(a), .049 * sin(a), .0015), 'laiton', 6, 4)
    p.lisse([tuple(A @ Vector((.104, 0, .022))), tuple(A @ Vector((.111, 0, .020))), tuple(A @ Vector((.120, 0, .020)))], .003, 'laiton', 7, 3)


V4 = ('vitrail_vert', 'vitrail_ambre', 'vitrail_rouge', 'vitrail_bleu')


@fiche('lampe_vitrail', 'Lampe en verre coloré', (.33, .47, .33), 3.6, 210, 'ancien', 'épique', (), 'laiton', ['laiton', 'cuivre', 'noir'], chez='deco', light=dict(color='#ffc27a', power=.7))
def _(p, o):
    p.tour([(0, 0), (.088, 0), (.092, .005), (.090, .011), (.074, .018), (.048, .026), (.026, .040), (.016, .062), (.013, .095), (.017, .118), (.024, .132), (.020, .146), (.011, .158), (.009, .20), (.012, .214), (.009, .226), (.008, .30), (.014, .306), (.018, .318), (.018, .345), (0, .345)], 'laiton', 22)
    for i in range(8):  # feuilles nervurées sur le pied
        with p.en(R('Z', 45 * i)): p.nappe(lambda u, v: ((.022 + .062 * v), (u - .5) * .026 * sin(pi * min(1, v * .9 + .08)), .0425 - .030 * v ** .6 + .0025 * (1 - abs(2 * u - 1)) ), 4, 5, 'laiton', None, .002)
    # abat-jour : quatre rangs de verres sertis de plomb, fleurs rouges au bord
    R_ = [.030, .066, .104, .138, .160, .163]; Z = [.440, .428, .398, .354, .300, .268]; n = 20; l = o.allume()
    P = lambda i, j, d=0: ((R_[j] + d) * cos(2 * pi * i / n), (R_[j] + d) * sin(2 * pi * i / n), Z[j] + d * .5)
    M = lambda i, j: ('vitrail_vert', 'vitrail_ambre', ('vitrail_ambre', 'vitrail_vert')[i % 2], ('vitrail_rouge', 'vitrail_vert', 'vitrail_rouge', 'vitrail_ambre')[i % 4], ('vitrail_ambre', 'vitrail_bleu')[i % 2])[j]
    for j in range(5):
        for i in range(n):
            a, b, c, d = P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j); e = Vector((-.0014 * cos(2 * pi * (i + .5) / n), -.0014 * sin(2 * pi * (i + .5) / n), -.0014)); p.brut([a, b, c, d], [[0, 1, 2, 3]], M(i, j)); p.brut([Vector(x) + e for x in (a, b, c, d)], [[3, 2, 1, 0]], M(i, j))
            A, B, C, D = [P(*k, .0006) for k in ((i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j))]; l.brut([A, B, C, D], [[0, 1, 2, 3]], M(i, j) + '_lueur')
    for j in range(1, 5): p.tube([P(i, j, .0006) for i in range(n)], .0016, 'fonte', 4, ferme=True)
    for i in range(n): p.tube([P(i, j, .0006) for j in range(6)], .0015, 'fonte', 4)
    p.tube([P(i, 5) for i in range(n)], .0030, 'laiton', 7, ferme=True); p.tour([(.010, .436), (.034, .437), (.036, .442), (.026, .450), (.010, .455), (.006, .462), (.008, .467), (0, .472)], 'laiton', 26)
    p.tour([(.012, .345), (.024, .366), (.026, .384), (.018, .402), (0, .408)], 'optique', 18); l.tour([(.0125, .345), (.0245, .366), (.0265, .384), (.0185, .4025), (0, .4085)], 'lampe', 16); [p.tube([(0, 0, .440), (.055 * cos(a), .055 * sin(a), .431)], .002, 'laiton', 5) for a in (0, 2 * pi / 3, 4 * pi / 3)]; p.tube([(0, 0, .405), (0, 0, .440)], .004, 'laiton', 8)
    p.chaine((.030, .012, .345), (.030, .012, .245), 'laiton', .012, .0010); p.boule(.0045, (.030, .012, .240), 'laiton', 10, 7); p.lisse([(.018, 0, .336), (.026, .006, .345), (.030, .012, .345)], .002, 'laiton', 6, 3)


@fiche('pendule_globe', 'Pendule à rouages sous globe', (.195, .33, .145), 1.8, 190, 'ancien', 'épique', (), 'noyer', ['noyer', 'noir', 'bois_clair'], chez='deco', anim='horloge')
def _(p, o):
    ov = S(1, .74, 1)
    with p.en(ov): pied_tourne(p, .098, .030, seg=32); p.tour([(0, .030), (.074, .030), (.076, .034), (.072, .038), (0, .038)], 'laiton', 32); p.tour([(.0725, .036), (.0735, .20), (.069, .250), (.054, .285), (.030, .306), (.008, .314), (0, .3145)], 'verre', 28); p.tour([(0, .3145), (.008, .3145), (.010, .320), (.006, .327), (0, .329)], 'verre', 16)
    for x in (-.032, .032): p.lisse([(x * 1.35, 0, .038), (x * 1.2, 0, .055), (x, 0, .085), (x * .95, 0, .11)], .0040, 'laiton', 7, 3); p.tourne((x * 1.35, 0, .038), .009, [(0, 0), (1, 0), (1, .004), (.6, .008), (0, .008)], 'laiton', 14)
    # platines ajourées
    for y in (-.014, .014): p.tube([(x, y, z) for x, z in ((-.036, .098), (-.040, .150), (-.026, .200), (0, .232), (.026, .200), (.040, .150), (.036, .098))], .0030, 'laiton', 7, ferme=True); p.tube([(-.038, y, .128), (0, y, .150), (.038, y, .128)], .0026, 'laiton', 6); p.tube([(0, y, .100), (0, y, .230)], .0026, 'laiton', 6)
    for x, z in ((-.036, .098), (.036, .098), (-.026, .200), (.026, .200)): p.cyl(.0030, .036, (x, 0, z), 'laiton', 8, 'Y'); p.cyl(.0046, .003, (x, .0175, z), 'bleu', 8, 'Y')
    for x, z, r, n, y in ((-.014, .122, .021, 20, -.004), (.018, .130, .015, 14, .003), (.004, .166, .024, 22, -.006), (-.020, .176, .012, 12, .003), (.016, .200, .013, 12, -.001)):
        with p.en(T(x, y, z), AV): roue_dentee(p, r, n, .0022, 'laiton', 5); p.cyl(.0013, .030, (0, 0, 0), 'acier', 8)
    # cadran en couronne, chiffres en bâtons, aiguilles bleuies
    with p.en(T(0, .021, .162), AV):
        p.tour([(.031, 0), (.047, 0), (.0485, .0015), (.047, .003), (.031, .003), (.0295, .0015), (.031, 0)], 'email', 32)
        for i in range(60):
            with p.en(R('Z', 6 * i)): trait(p, .0042 if i % 5 else .0095, .0006 if i % 5 else .0019, .0033, 'cadran', (.0435 if i % 5 else .0395, 0))
        p.cyl(.0032, .010, (0, 0, .003), 'laiton', 12)
        for a, L, w in ((-58, .026, .0030), (62, .040, .0021)):
            with p.en(R('Z', a + 90), T(0, 0, .0052 if L < .03 else .0064)): p.plaque([(-.007, -w * .5), (L * .55, -w * .5), (L * .72, -w * 1.1), (L, 0), (L * .72, w * 1.1), (L * .55, w * .5), (-.007, w * .5)], .0007, 'bleu')
    p.tube([(0, -.018, .150), (0, -.018, .070)], .0011, 'acier', 6)
    with p.en(T(0, -.018, .064), AV): p.tour([(0, -.003), (.012, -.0025), (.0135, 0), (.012, .0025), (0, .003)], 'laiton', 24)
    with p.en(T(0, 0, .236)): p.tour([(.0245, 0), (.0235, .006), (.017, .012), (.006, .015), (0, .0155)], 'laiton', 20); p.tour([(0, .0142), (.006, .0138), (.0165, .0108), (.0228, .0054), (.0245, 0)], 'laiton', 20); p.boule(.0028, (0, 0, .018), 'bleu', 10, 7)
    p.tube([(.026, 0, .200), (.0275, 0, .222), (.0262, 0, .240)], .0011, 'acier', 5); p.boule(.0028, (.0262, 0, .2415), 'acier', 8, 6)


# ------------------------------------------------------------------ atelier et garage
@fiche('machine_vapeur', 'Petite machine à vapeur', (.315, .245, .18), 2.6, 180, 'atelier', 'épique', (), 'rouge', ['rouge', 'vert', 'bleu', 'ocre'], chez='atelier', anim='helice', sans_volume=True)
def _(p, o):
    p.dalle(.300, .180, .020, (0, 0, 0), 'noyer', .012, .004, n=3); p.dalle(.282, .162, .004, (0, 0, .020), 'fonte', .008, 0, n=3)
    [trait(p, .0197, .0197, .0243, ('email', 'rouge')[(i + j) % 2], (-.114 + .0205 * i, -.0615 + .0205 * j)) for i in range(12) for j in range(7) if not (i < 6 and 1 < j < 5)]
    # chaudière couchée sur son foyer de briques
    p.boite((.120, .064, .040), (-.066, -.012, .044), 'terre_cuite', .002); [p.boite((.121, .0652, .0014), (-.066, -.012, .032 + .009 * i), 'os', 0) for i in range(4)]; p.boite((.034, .004, .024), (-.066, .0215, .040), 'fonte', .001); p.poignee((-.066, .0235, .043), .014, 'laiton', .0012, .005)
    with p.en(T(-.066, -.012, .092), R('Y', 90)):
        p.tour([(0, -.073), (.014, -.0725), (.028, -.069), (.033, -.063), (.033, .063), (.028, .069), (.014, .0725), (0, .073)], 'laiton', 28)
        for z in (-.056, 0, .056): p.tour([(.0332, z - .004), (.0345, z - .004), (.0345, z + .004), (.0332, z + .004)], 'cuivre', 28); [p.boule(.0014, (.0347 * cos(a), .0347 * sin(a), z), 'laiton', 5, 3) for a in (2 * pi * i / 10 for i in range(10))]
    with p.en(T(-.118, -.012, 0)): p.tour([(.013, .112), (.013, .124), (.0095, .130), (.0088, .228), (.0125, .233), (.0140, .246), (.0118, .247), (.0085, .234), (.0070, .20), (0, .20)], 'fonte', 16); p.tube(cercle(.0098, (0, 0, .175), 20), .0015, 'laiton', 6, ferme=True)
    with p.en(T(-.072, -.012, .124)): p.tour([(.009, 0), (.009, .006), (.0055, .009), (.0055, .020), (.0085, .022), (.0085, .026), (0, .028)], 'laiton', 12); p.tube([(0, 0, .024), (.032, 0, .027)], .0014, 'acier', 6); p.boule(.0055, (.032, 0, .027), 'laiton', 10, 7)  # soupape et contrepoids
    with p.en(T(-.030, .0185, .110), AV): p.tour([(0, 0), (.0135, 0), (.0145, .002), (.0145, .006), (.0125, .0072), (.0122, .006), (0, .006)], ['laiton'] * 5 + ['email'], 20); p.boite((.009, .0009, .0005), (.003, .002, .0066), 'rouge', 0); [p.boite((.0022, .0005, .0004), (.0100 * cos(a), .0100 * sin(a), .0064), 'cadran', 0) for a in (.6 * i - .3 for i in range(8))]
    p.lisse([(-.030, .010, .104), (-.030, .016, .110), (-.030, .0185, .110)], .002, 'cuivre', 5, 2)
    # cylindre, tige, bielle et volant
    p.boite((.052, .024, .026), (.034, .038, .038), 'rouge', .003)
    with p.en(T(.034, .038, .062), R('Y', 90)): p.tour([(0, -.028), (.017, -.028), (.017, -.022), (.014, -.021), (.014, .021), (.017, .022), (.017, .028), (.005, .029), (.005, .034), (0, .034)], 'laiton', 20); [p.cyl(.0016, .003, (.0145 * cos(a), .0145 * sin(a), z), 'acier', 6) for z in (-.0295, .0295) for a in (2 * pi * i / 6 for i in range(6))]
    p.lisse([(-.034, -.006, .124), (-.020, .004, .140), (.012, .030, .128), (.030, .038, .100), (.030, .038, .078)], .0032, 'cuivre', 6, 4); p.cyl(.006, .006, (.030, .038, .080), 'laiton', 12)
    cx, cz = .118, .074
    for y in (.020, .056): p.flanc([(y - .004, .024), (y + .004, .024), (y + .004, cz + .004), (y - .004, cz + .004)], .016, cx - .008, 'rouge', .0015); p.cyl(.0075, .010, (cx, y, cz), 'laiton', 12, 'Y')
    p.tube([(.064, .038, .062), (.082, .038, .062)], .0024, 'acier', 8); p.tube([(.082, .038, .062), (cx + .003, .038, cz + .014)], .0026, 'acier', 7); p.cyl(.0045, .008, (.082, .038, .062), 'laiton', 12, 'Y')
    q = o.mobile('volant', (cx, -.006, cz), 'Y', 360); q.cyl(.0036, .108, (cx, .012, cz), 'acier', 12, 'Y'); q.boite((.007, .005, .026), (cx + .0015, .038, cz + .006), 'acier', .001); q.cyl(.003, .012, (cx + .003, .038, cz + .014), 'laiton', 10, 'Y')
    with q.en(T(cx, -.024, cz), AV):
        q.tour([(.038, -.007), (.046, -.007), (.0475, -.004), (.0475, .004), (.046, .007), (.038, .007), (.0365, 0), (.038, -.007)], ['rouge', 'laiton', 'laiton', 'laiton', 'rouge', 'rouge', 'rouge'], 28); q.cyl(.009, .016, (0, 0, 0), 'laiton', 14)
        for i in range(6): a = pi * i / 3; q.lisse([(.007 * cos(a), .007 * sin(a), 0), (.022 * cos(a + .16), .022 * sin(a + .16), 0), (.038 * cos(a), .038 * sin(a), 0)], .0028, 'rouge', 5, 2)
    p.boite((.050, .002, .012), (.030, .0815, .012), 'laiton', .0008)


@fiche('pendule_phare', 'Pendule montée dans un phare', (.26, .28, .155), 1.7, 95, 'garage', 'épique', (), 'chrome', ['chrome', 'laiton', 'noir', 'rouge', 'creme'], chez='garage', wall=True, anim='horloge')
def _(p, o):
    c = (0, 0, .150)
    with p.en(T(*c), AV):
        p.tour([(0, -.070), (.050, -.066), (.090, -.048), (.112, -.018), (.118, .010), (.118, .018)], 'peinture', 44); p.tour([(.112, .010), (.124, .012), (.131, .022), (.130, .034), (.122, .042), (.111, .042), (.107, .036), (.107, .024)], 'chrome', 48); p.tour([(.108, .024), (.060, .013), (0, .012)], 'email', 44)
        for i in range(60):
            with p.en(R('Z', 6 * i)): g = i % 5 == 0; trait(p, .018 if g else .007, .0052 if i % 15 == 0 else .0036 if g else .0014, .0225, 'cadran' if i % 15 else 'rouge', (.090 if g else .0965, 0))
        p.tour([(.112, .034), (.080, .040), (.040, .043), (0, .044)], 'verre', 36)
        for a, L, w, z, m in ((148, .050, .0060, .0205, 'cadran'), (32, .078, .0042, .0225, 'cadran'), (250, .084, .0012, .0245, 'rouge')):
            with p.en(R('Z', a), T(0, 0, z)): p.plaque([(-.016, -w), (L * .9, -w * .5), (L, 0), (L * .9, w * .5), (-.016, w)], .0010, m)
        p.cyl(.0065, .008, (0, 0, .024), 'chrome', 18, b=.001)
    # visière et patte de fixation
    p.nappe(lambda u, v: ((.129 + .004 * v) * sin((u - .5) * 2.1), .030 + .050 * v * cos((u - .5) * 2.1) ** .5, .150 + (.129 - .010 * v) * cos((u - .5) * 2.1)), 20, 5, 'chrome', None, .0016)
    p.dalle(.070, .012, .070, (0, -.070, .115), 'fonte', .004, .001); p.lisse([(0, -.045, .080), (0, -.030, .040), (0, -.030, .018)], .010, 'peinture', 12, 5); p.cyl(.016, .016, (0, -.030, .008), 'chrome', 6, b=.002); [p.cyl(.0035, .004, (k * .025, -.062, .176), 'acier', 8, 'Y') for k in (-1, 1)]


@fiche('voiture_tole', 'Voiture de tôle à ressort', (.235, .1, .115), .35, 85, 'brocante', 'épique', (), 'vinyl_rouge', ['vinyl_rouge', 'vinyl_bleu', 'vinyl_vert', 'vinyl_ocre', 'vinyl_blanc'], chez='garage')
def _(p, o):
    # caisse : sections le long de x, tôle emboutie aux flancs bombés
    def sec(x, w, z0, z1, k=2.6, n=20): return [(x, w * (abs(cos(t)) ** (2 / k)) * (1 if cos(t) > 0 else -1), (z0 + z1) / 2 + (z1 - z0) / 2 * (abs(sin(t)) ** (2 / k)) * (1 if sin(t) > 0 else -1)) for t in (2 * pi * i / n for i in range(n))]
    B = [(-.112, .022, .026, .040), (-.106, .034, .021, .049), (-.090, .042, .018, .056), (-.060, .046, .016, .060), (-.020, .047, .015, .061), (.030, .047, .015, .061), (.070, .045, .016, .060), (.096, .040, .018, .056), (.108, .033, .021, .050), (.114, .022, .026, .043)]
    p.loft([sec(*b) for b in B], 'vinyl_rouge', True, True)
    C = [(-.062, .036, .052, .060), (-.050, .038, .052, .082), (-.034, .0375, .052, .0955), (-.010, .037, .052, .101), (.016, .037, .052, .099), (.034, .038, .052, .086), (.050, .039, .052, .060)]; p.loft([sec(x, w, a, b, 3.4) for x, w, a, b in C], 'vinyl_blanc', True, True)
    # vitres imprimées, filets, portières
    for k in (-1, 1):
        for K in ([(-.047, .066), (-.012, .066), (-.012, .087), (-.036, .085)], [(-.006, .066), (.036, .066), (.027, .085), (-.006, .087)]): p.brut([(x, k * (.0394 - .0011 * abs(z - .066) / .02), z) for x, z in (K if k < 0 else K[::-1])], [[0, 1, 2, 3]], 'verre_fume')
        p.tube([(-.100, k * .0405, .046), (-.060, k * .0468, .047), (0, k * .0480, .047), (.060, k * .0468, .047), (.100, k * .0395, .046)], .0011, 'chrome', 5); p.tube([(-.009, k * .0478, .022), (-.009, k * .0480, .056)], .0004, 'noir', 3); p.boite((.009, .0018, .002), (-.001, k * .0484, .051), 'chrome', .0005)
        for x in (-.066, .068):  # ailes, roues
            p.nappe(lambda u, v, x=x, k=k: (x + (.0255 + .002 * sin(pi * v)) * cos(pi * u), k * (.040 + .0125 * v), .022 + (.0265 - .002 * v * v) * sin(pi * u)), 14, 3, 'vinyl_rouge', None, .0008)
            with p.en(T(x, k * .0445, .0195), R('X', -90 * k)): p.tour([(0, -.006), (.0165, -.006), (.0195, -.003), (.0195, .003), (.0165, .006), (.0125, .0062), (.0120, .0050), (.0090, .0056), (.0040, .0070), (0, .0074)], ['caoutchouc'] * 5 + ['vinyl_blanc', 'chrome', 'chrome', 'chrome'], 24)
    for x, w in ((.1165, .078), (-.1145, .074)): s = 1 if x > 0 else -1; p.lisse([(x - s * .018, -w / 2 - .004, .026), (x - s * .004, -w / 2 + .004, .026), (x, 0, .026), (x - s * .004, w / 2 - .004, .026), (x - s * .018, w / 2 + .004, .026)], .0028, 'chrome', 7, 4); [p.boite((.004, .005, .012), (x + s * .001, q * .020, .026), 'chrome', .001) for q in (-1, 1)]
    for q in (-1, 1):
        with p.en(T(.105, q * .028, .043), R('Y', 90)): p.tour([(.0070, -.006), (.0078, .003), (.0065, .005), (0, .0066)], ['chrome', 'chrome', 'optique'], 14)
        p.cyl(.0034, .004, (-.111, q * .024, .042), 'feu_rouge', 10, 'X')
    [p.tube([(.1135 - .0012 * abs(i), -.018 + 0 * i, .031 + .0034 * i), (.1160, 0, .031 + .0034 * i), (.1135 - .0012 * abs(i), .018, .031 + .0034 * i)], .0008, 'chrome', 4) for i in range(4)]
    p.brut([(.0352, .030, .088), (.0352, -.030, .088), (.0500, -.032, .0645), (.0500, .032, .0645)], [[0, 1, 2, 3]], 'verre_fume')
    # clé papillon sur le flanc
    p.cyl(.0024, .012, (-.030, .053, .036), 'laiton', 8, 'Y'); [p.tube(cercle(.0068, (-.030 + q * .0075, .0590, .036), 14, 'xz'), .0016, 'laiton', 6, ferme=True) for q in (-1, 1)]


# ------------------------------------------------------------------ mer
@fiche('sextant', 'Sextant sur son berceau', (.25, .265, .15), 1.6, 170, 'marin', 'épique', ('plages', 'falaises', 'delta'), 'laiton', ['laiton', 'noir', 'cuivre'], chez='mer')
def _(p, o):
    p.dalle(.250, .150, .018, (0, 0, 0), 'noyer', .014, .004); p.dalle(.216, .116, .004, (0, 0, .018), 'velours_vert', .010, .001)
    for x in (-.074, .074): p.flanc([(-.030, .018), (.030, .018), (.022, .056), (.009, .056), (.006, .044), (-.006, .044), (-.009, .056), (-.022, .056)], .012, x - .006, 'noyer', .002)
    # châssis dans le plan (x, z), sommet en haut
    H = Vector((0, 0, .245)); r = .205; an = lambda d: math.radians(d - 90); P = lambda d, q=r, y=0: (q * cos(an(d)), y, H.z + q * sin(an(d)))
    D = [-35 + 70 * i / 28 for i in range(29)]
    for y0, y1, q0, q1, m in ((-.003, .003, r - .010, r + .010, 'laiton'), (.0032, .0040, r - .001, r + .008, 'inox')):
        L = [[P(d, q1, y0), P(d, q1, y1), P(d, q0, y1), P(d, q0, y0)] for d in D]; p.loft([[a[i] for i in range(4)] for a in L], m, True, True)
    for i in range(71): d = -34 + 68 * i / 70; p.tube([P(d, r + (.0005 if i % 5 else -.0008), .0044), P(d, r + .0072, .0044)], .00028 if i % 5 else .00045, 'cadran', 3, bouts=False)
    for a, b in (((0, -.0, .245), P(-34, r - .004)), ((0, 0, .245), P(34, r - .004)), (P(-34, .118), P(34, .118)), (P(-34, .118), P(-12, r - .008)), (P(34, .118), P(12, r - .008)), (P(-34, .118), P(6, .062)), (P(34, .118), P(-6, .062))): p.tube([a, b], .0042, 'laiton', 8)
    # alidade, miroir d'index, vernier
    d0 = 11; p.tube([P(d0, .000, .010), P(d0, .10, .010), P(d0, r + .004, .010)], [.0060, .0046, .0052], 'laiton', 8); p.cyl(.013, .008, (0, .009, .245), 'laiton', 22, 'Y', b=.0015); L = [[P(d0 + a, r + .013, .006), P(d0 + a, r + .013, .011), P(d0 + a, r - .012, .011), P(d0 + a, r - .012, .006)] for a in (-6, -3, 0, 3, 6)]; p.loft(L, 'laiton', True, True); p.cyl(.0065, .014, P(d0, r + .012, .010), 'laiton', 16, 'Y', b=.0015)
    with p.en(T(0, .028, .247), R('Y', -28)): p.boite((.004, .030, .034), (0, 0, 0), 'laiton', .001); p.boite((.0012, .026, .030), (.0026, 0, 0), 'miroir', 0)
    with p.en(T(-.060, .028, .182), R('Y', 22)): p.boite((.004, .026, .034), (0, 0, 0), 'laiton', .001); p.boite((.0012, .022, .030), (.0026, 0, 0), 'miroir', 0); p.boite((.012, .012, .006), (0, -.014, -.016), 'laiton', .001)
    for i, m in enumerate(('vitrail_rouge', 'verre_fume', 'vitrail_vert')): x, z = -.052 + .013 * i, .222 + .004 * i; p.tube(cercle(.0125, (x, .028, z), 20, 'yz'), .0016, 'laiton', 6, ferme=True); p.cyl(.0118, .0016, (x, .028, z), m, 18, 'X')
    p.tube([(-.014, .0, .224), (-.022, .024, .216), (-.056, .028, .214)], .0030, 'laiton', 7); p.tube([(-.040, 0, .184), (-.046, .018, .168), (-.062, .026, .166)], .0036, 'laiton', 7); p.tube([(0, .006, .245), (0, .024, .240)], .006, 'laiton', 8)
    # lunette
    with p.en(T(.052, .028, .186), R('Y', 90)): p.tour([(0, .062), (.0125, .062), (.0135, .060), (.0135, .042), (.0105, .040), (.0105, -.020), (.0118, -.022), (.0118, -.034), (.0085, -.036), (.0085, -.052), (.0128, -.054), (.0128, -.060), (0, -.061)][::-1], 'laiton', 24); p.cyl(.0112, .001, (0, 0, .0625), 'optique', 20); p.tube(cercle(.0135, (0, 0, .006), 20), .0022, 'laiton', 6, ferme=True)
    p.tube([(.054, .000, .160), (.054, .026, .174)], .0036, 'laiton', 8); p.lisse([(-.058, -.001, .118), (-.050, -.034, .113), (.050, -.034, .113), (.058, -.001, .118)], .0080, 'noyer', 10, 5)
    p.boite((.052, .002, .010), (0, .0755, .009), 'laiton', .0008)


@fiche('scaphandre', 'Casque de scaphandre', (.4, .45, .39), 14, 240, 'marin', 'épique', ('plages', 'falaises', 'mediterranee'), 'cuivre', ['cuivre', 'laiton', 'rouille'], chez='mer')
def _(p, o):
    ell = lambda a, b, z, n=30: [(a * cos(2 * pi * i / n), b * sin(2 * pi * i / n), z + .020 * (sin(2 * pi * i / n) ** 2) * (1 if z < .1 else 0) * (-1)) for i in range(n)]
    p.loft([ell(.186, .180, .024), ell(.200, .194, .022), ell(.200, .194, .029), ell(.186, .180, .034), ell(.172, .164, .062), ell(.150, .146, .096), ell(.132, .132, .118), ell(.128, .128, .130)], ['laiton'] * 3 + ['cuivre'] * 4)
    p.loft([ell(.128, .128, .118), ell(.150, .146, .090), ell(.180, .174, .026)], 'noir')
    for i in range(12): a = 2 * pi * (i + .5) / 12; x, y, z = .188 * cos(a), .182 * sin(a), .030 - .020 * sin(a) ** 2; p.cyl(.0052, .020, (x, y, z + .010), 'laiton', 6); p.cyl(.0090, .006, (x, y, z + .009), 'laiton', 6)
    p.tour([(.126, .128), (.140, .128), (.144, .133), (.144, .141), (.138, .146), (.140, .150), (.140, .160), (.134, .165), (.124, .167)], 'laiton', 26)
    p.tour([(.124, .165), (.138, .188), (.150, .220), (.156, .258), (.154, .296), (.142, .336), (.120, .370), (.088, .396), (.048, .411), (0, .416)], 'cuivre', 28)
    # hublots : face, côtés, dessus, chacun boulonné et grillagé
    def hublot(M, r, g, d=.0):
        with p.en(M):
            p.tour([(r + .020, -.048), (r + .020, .004), (r + .016, .010), (r + .004, .012), (r, .008), (r, -.004)], 'laiton', 16); p.tour([(r + .002, -.002), (r * .6, .003), (0, .005)], 'verre_fume', 16); [p.cyl(.0042, .006, ((r + .0115) * cos(a), (r + .0115) * sin(a), .0125), 'laiton', 6) for a in (2 * pi * i / 8 for i in range(8))]
            if g:
                for i in (-1.5, -.5, .5, 1.5): h = math.sqrt(max(0, r * r - (i * r * .36) ** 2)) + .006; p.lisse([(i * r * .36, -h, .010), (i * r * .36, -h * .6, .024), (i * r * .36, h * .6, .024), (i * r * .36, h, .010)], .0024, 'laiton', 5, 2)
                p.lisse([(-r - .004, 0, .011), (-r * .6, 0, .026), (r * .6, 0, .026), (r + .004, 0, .011)], .0024, 'laiton', 5, 2)
    hublot(T(0, .161, .262) @ R('X', -90), .056, False); [hublot(T(k * .146, .038, .262) @ R('Z', -14 * k) @ R('Y', 90 * k), .044, True) for k in (-1, 1)]; hublot(T(0, .098, .388) @ R('X', -42), .034, True)
    # raccord d'air, soupape, anneau de levage
    p.lisse([(.060, -.120, .330), (.066, -.150, .338), (.068, -.170, .322), (.068, -.176, .300)], .016, 'laiton', 11, 4); p.cyl(.021, .014, (.068, -.177, .296), 'laiton', 6, b=.002); p.lisse([(-.060, -.120, .330), (-.066, -.150, .336), (-.066, -.165, .330)], .012, 'laiton', 9, 3)
    with p.en(T(.150, -.052, .222), R('Y', 78)): p.tour([(.020, -.012), (.020, .010), (.016, .014), (.016, .020), (.024, .022), (.024, .032), (0, .034)], 'laiton', 20); [p.boite((.050, .004, .007), (0, 0, .027), 'laiton', .001)]
    p.tour([(0, .412), (.020, .412), (.020, .420), (0, .422)], 'laiton', 20); p.tube(cercle(.015, (0, 0, .434), 18, 'xz'), .0042, 'laiton', 8, ferme=True)


# ------------------------------------------------------------------ ferme et campagne
@fiche('rouet', 'Rouet de fileuse', (.805, .965, .385), 6.5, 150, 'campagne', 'épique', ('steppe', 'plaine', 'bocage'), 'noyer', ['noyer', 'bois_clair', 'vieux_bois'], chez='ferme', anim='helice', sans_volume=True)
def _(p, o):
    N = lambda h, r: [(0, 0), (r * .7, 0), (r * .8, h * .06), (r * .55, h * .16), (r, h * .30), (r * 1.05, h * .40), (r * .6, h * .47), (r * .95, h * .52), (r * .6, h * .57), (r * .8, h * .75), (r * .7, h), (0, h)]
    def fuseau(a, b, r, m='noyer', seg=9):
        a, b = Vector(a), Vector(b)
        with p.en(T(*a), (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()): p.tour(N((b - a).length, r), m, seg)
    with p.en(T(0, 0, .330), R('Y', 6)): p.dalle(.62, .150, .034, (0, 0, 0), 'noyer', .030, .006); p.boite((.10, .006, .010), (0, .0755, .017), 'laiton', .001)
    for a, b in (((-.34, .000, 0), (-.24, .000, .356)), ((.30, .180, 0), (.20, .046, .312)), ((.30, -.180, 0), (.20, -.046, .312))): fuseau(a, b, .021)
    cx, cz, r = .150, .690, .270
    for k in (-1, 1): fuseau((.150, k * .060, .345), (cx, k * .058, cz + .030), .019); p.cyl(.013, .022, (cx, k * .058, cz), 'noyer', 14, 'Y', b=.002)
    q = o.mobile('roue', (cx, 0, cz), 'Y', 360)
    with q.en(T(cx, 0, cz), AV):
        q.tour([(r - .034, -.013), (r - .004, -.017), (r, -.013), (r - .006, -.004), (r - .006, .004), (r, .013), (r - .004, .017), (r - .034, .013), (r - .038, 0), (r - .034, -.013)], 'noyer', 30); q.tour([(0, -.034), (.020, -.034), (.030, -.022), (.036, 0), (.030, .022), (.020, .034), (0, .034)], 'noyer', 20)
        for i in range(12):
            with q.en(R('Z', 30 * i), T(.030, 0, 0), R('Y', 90)): q.tour([(.0065, 0), (.0075, .030), (.0125, .060), (.0085, .085), (.0130, .105), (.0080, .125), (.0100, .165), (.0070, r - .066)], 'noyer', 6)
        q.tube(cercle(r - .006, (0, 0, .001), 32), .0018, 'corde', 4, ferme=True)
    q.cyl(.006, .150, (cx, 0, cz), 'acier', 10, 'Y'); q.lisse([(cx, -.076, cz), (cx, -.084, cz + .004), (cx + .038, -.086, cz + .010), (cx + .040, -.100, cz + .010)], .0045, 'acier', 6, 3)
    # tête : montants, épinglier, bobine et fil
    for y in (-.085, .085): fuseau((-.215, y, .380), (-.215, y, .600), .014)
    p.boite((.048, .230, .028), (-.215, 0, .378), 'noyer', .006); p.cyl(.0055, .200, (-.215, 0, .560), 'acier', 10, 'Y')
    with p.en(T(-.215, 0, .560), R('X', -90)): p.tour([(.008, -.052), (.026, -.050), (.026, -.044), (.010, -.042), (.018, -.030), (.022, 0), (.018, .030), (.010, .042), (.026, .044), (.026, .050), (.008, .052)], ['noyer', 'noyer', 'noyer', 'laine_blanche', 'laine_blanche', 'laine_blanche', 'laine_blanche', 'noyer', 'noyer', 'noyer'], 16); p.tour([(.008, .058), (.022, .060), (.016, .066), (.022, .072), (.008, .074)], 'noyer', 14)
    for k in (-1, 1): p.lisse([(-.215, .055, .560), (-.215 + k * .030, .050, .560), (-.215 + k * .040, .030, .560), (-.215 + k * .040, -.060, .560)], .0052, 'noyer', 6, 3); [p.tube([(-.215 + k * .040, -.055 + .018 * i, .560), (-.215 + k * .048, -.055 + .018 * i, .568)], .0010, 'acier', 4) for i in range(5)]
    for s in (-1, 1): p.tube([(-.215, .066, .560 + s * .018), (cx - .06, .010, cz + s * (r - .012))], .0016, 'corde', 4)
    # quenouille et sa laine
    fuseau((-.300, -.030, .372), (-.330, -.030, .950), .013); p.boule(.062, (-.327, -.030, .850), 'laine_blanche', 14, 10, (.86, .86, 1.75), lambda v: Vector((v.x * (1 + .07 * sin(v.z * 9 + 3 * v.x)) * (1 - .30 * v.z), v.y * (1 + .07 * cos(v.z * 8 + 4 * v.y)) * (1 - .30 * v.z), v.z))); [p.tube([(-.327 + .056 * cos(a + z * 30) * (1 - (z - .85) * 2.4), -.030 + .056 * sin(a + z * 30) * (1 - (z - .85) * 2.4), z) for z in (.785 + .0125 * i for i in range(12))], .0022, 'rouge', 3) for a in (0, pi)]
    p.lisse([(-.318, .010, .800), (-.290, .030, .700), (-.240, .060, .600), (-.215, .076, .560)], .0011, 'laine_blanche', 4, 6)
    # pédale et bielle
    p.boite((.300, .070, .014), (.060, .010, .082), 'noyer', .003); p.cyl(.008, .340, (.215, .0, .078), 'noyer', 10, 'Y'); p.tube([(cx + .040, -.096, cz + .010), (.110, -.060, .092)], .0050, 'noyer', 8); p.boite((.060, .080, .012), (.110, -.034, .092), 'noyer', .003)


@fiche('cadre_papillons', 'Cadre de papillons', (.48, .36, .045), 1.5, 90, 'brocante', 'épique', ('foret', 'delta', 'canyon'), 'noyer', ['noyer', 'bois_clair', 'noir', 'laiton'], chez='ferme', wall=True)
def _(p, o):
    W, H, c = .48, .36, .18; p.boite((W - .03, .006, H - .03), (0, -.018, c), 'carton', .001); p.boite((W - .05, .002, H - .05), (0, -.006, c), 'papier', 0)
    with p.en(T(0, 0, c), XZ):  # cadre mouluré, onglets compris
        A = lambda e, z: [(x, y, z) for x, y in ((-W / 2 + e, -H / 2 + e), (W / 2 - e, -H / 2 + e), (W / 2 - e, H / 2 - e), (-W / 2 + e, H / 2 - e))]; Z = lambda L: L
        p.loft([A(.002, -.021), A(0, -.018), A(0, .010), A(.004, .018), A(.012, .021), A(.018, .015), A(.024, .013), A(.028, .006), A(.028, -.006)], 'noyer'); p.loft([A(.0275, .0065), A(.030, .0068), A(.0315, .002), A(.0315, -.006)], 'laiton')
    ROND = [(0, 0), (.10, .30), (.42, .74), (.80, 1.0), (1.0, .92), (.98, .62), (.80, .30), (.44, .04)]; LONG = [(0, 0), (.16, .34), (.52, .86), (.92, 1.0), (1.0, .84), (.80, .50), (.58, .20), (.30, .02)]; BAS = [(0, .02), (.38, .06), (.74, -.10), (.86, -.42), (.66, -.78), (.36, -.80), (.14, -.42)]; QUEUE = [(0, .02), (.40, .04), (.76, -.16), (.80, -.44), (.62, -.70), (.60, -1.10), (.52, -1.12), (.48, -.76), (.30, -.62), (.12, -.34)]
    g = p.rnd
    def papillon(x, z, e, m, m2, haut, bas, tache='os'):
        for k in (-1, 1):
            for F, col, dz in ((haut, m, .0), (bas, m2, -.0006)):
                f = [(a, b) for a, b, _ in courbe([(a, b, 0) for a, b in F], 2, True)]; ce = (sum(a for a, _ in f) / len(f), sum(b for _, b in f) / len(f))
                pt = lambda a, b, s, y: (x + k * e * (.05 + ce[0] + (a - ce[0]) * s), .001 + y + .10 * e * (ce[0] + (a - ce[0]) * s), z + e * (ce[1] + (b - ce[1]) * s))
                for s, y, mm in ((1, .0014 + dz, 'cadran'), (.82, .0020 + dz, col)):
                    P = [pt(a, b, s, y) for a, b in f]; n = len(P); V = P + [pt(*ce, s, y)]; T_ = [[i, (i + 1) % n, n] for i in range(n)]; s0 = Vector(V[1]) - Vector(V[0]); nn = sum(((Vector(V[t[1]]) - Vector(V[t[0]])).cross(Vector(V[t[2]]) - Vector(V[t[0]])).y for t in T_)); p.brut(V, T_ if nn > 0 else [t[::-1] for t in T_], mm)
                for i in range(3): a, b = f[int(len(f) * (.36 + .10 * i))]; q = pt(a, b, .91, .0026 + dz); rond(p, e * .026, q, tache, 5)
                a, b = ce; q = pt(a, b, 1, .0026 + dz); rond(p, e * .060, q, 'cadran', 8); rond(p, e * .034, (q[0], q[1] + .0005, q[2]), tache, 6)
        p.boule(e * .075, (x, .006, z + e * .08), 'cadran', 10, 8, (.75, .8, 2.3)); p.boule(e * .055, (x, .0055, z - e * .24), 'noir', 10, 8, (.7, .7, 3.6)); p.boule(e * .05, (x, .0065, z + e * .28), 'cadran', 8, 6)
        for k in (-1, 1): p.lisse([(x + k * e * .02, .0065, z + e * .30), (x + k * e * .10, .008, z + e * .50), (x + k * e * .22, .008, z + e * .66)], .00045, 'cadran', 4, 4); p.boule(.0011, (x + k * e * .22, .008, z + e * .66), 'cadran', 6, 4)
        p.cyl(.0004, .022, (x, .005, z + e * .08), 'acier', 4, 'Y'); p.boule(.0013, (x, .0155, z + e * .08), 'laiton', 6, 5); p.boite((e * .85, .0006, .0085), (x, -.0045, z - e * 1.12 - .004), 'os', 0); [p.boite((e * (.62 - .2 * i), .0004, .0008), (x, -.0040, z - e * 1.12 - .0025 - .003 * i), 'cadran', 0) for i in range(2)]
    papillon(-.145, c + .088, .052, 'vinyl_bleu', 'bleu', ROND, BAS); papillon(0, c + .080, .066, 'fleur_jaune', 'vinyl_ocre', LONG, QUEUE, 'vinyl_rouge'); papillon(.145, c + .088, .052, 'vinyl_orange', 'orange', ROND, BAS); papillon(-.145, c - .050, .054, 'fleur_blanche', 'os', LONG, BAS, 'vinyl_orange'); papillon(0, c - .062, .050, 'vitrail_vert', 'feuille', LONG, QUEUE); papillon(.145, c - .050, .054, 'cristal', 'fleur', ROND, BAS)
    p.cyl(.004, .010, (0, -.018, H - .004), 'laiton', 8, 'Y')


# ------------------------------------------------------------------ hiver et montagne
@fiche('masque_hiver', 'Masque de carnaval d’hiver', (.365, .495, .22), 1.3, 140, 'montagne', 'épique', ('montagne', 'haute', 'toundra'), 'noyer', ['noyer', 'bois_clair', 'vieux_bois', 'rouge'], chez='hiver', wall=True)
def _(p, o):
    c = .215; bos = lambda x, z, x0, z0, a, b: math.exp(-((x - x0) / a) ** 2 - ((z - z0) / b) ** 2)
    def peau(x, z):  # x, z entre -1 et 1 : relief taillé à la gouge
        X = abs(x); y = .092 * math.sqrt(max(0, 1 - .86 * x * x - .52 * z * z))
        y += .030 * bos(X, z, .40, .30, .30, .12) - .030 * bos(X, z, .40, .06, .17, .11) + .026 * bos(X, z, .50, -.26, .22, .20) + .060 * bos(x, z, 0, -.08, .13, .22) * (1.25 if z < -.08 else 1) + .016 * bos(x, z, 0, .16, .10, .30) - .014 * bos(X, z, .30, -.40, .08, .20) + .022 * bos(x, z, 0, -.88, .26, .14)
        y += .020 * (bos(x, z, 0, -.44, .34, .055) + bos(x, z, 0, -.62, .28, .06)) - .034 * bos(x, z, 0, -.53, .27, .040); return y + .0016 * sin(x * 26 + 7 * sin(z * 5)) + .0012 * sin(z * 34 + x * 9)
    def pt(u, v): t = 2 * pi * u; k = 1 - .16 * max(0, -sin(t)) ** 2; x, z = v * cos(t) * k, v * sin(t); return (.106 * x, -.02 + peau(x, z), c + .150 * z)
    p.nappe(lambda u, v: pt(1 - u, 1 - v), 36, 20, 'noyer'); p.nappe(lambda u, v: (lambda f, h: (pt(u, 1)[0] * f, pt(u, 1)[1] * (1 - h) - .062 * h, c + (pt(u, 1)[2] - c) * f))((1, .92, .85, .02)[round(3 * v)], (0, .5, 1, 1)[round(3 * v)]), 36, 3, 'noyer'); p.dalle(.12, .010, .16, (0, -.062, c - .08), 'noyer', .004, 0)
    for k in (-1, 1):  # yeux percés, sourcils de fourrure, cornes
        with p.en(T(k * .0425, -.02 + peau(.40, .06) + .0035, c + .009), R('Z', -14 * k), AV, S(1, .50, 1)): p.tour([(.0190, -.004), (.0190, .0022), (.0150, .0032), (.0135, .0008), (0, .0004)], ['rouge', 'rouge', 'cadran', 'cadran'], 20)
        g = p.rnd
        for i in range(9): x = .16 + .055 * i; z = .30 + .10 * sin((x - .16) * 4); a = Vector((k * .106 * x, -.022 + peau(x, z), c + .150 * z)); p.tube([a, a + Vector((k * .006, .013, .004)), a + Vector((k * (.016 + .006 * g.random()), .015, -.010 - .008 * g.random()))], [.0062, .0048, .0006], 'laine_blanche', 5, bouts=False)
        b = Vector((k * .060, .018, c + .108)); L = courbe([b, b + Vector((k * .030, .006, .040)), b + Vector((k * .074, -.006, .070)), b + Vector((k * .112, -.012, .112)), b + Vector((k * .104, .010, .150))], 4); n = len(L); p.tube(L, [.0185 * (1 - i / (n - 1)) ** .75 + .0012 + .0012 * (i % 2) for i in range(n)], 'os', 8)
    p.nappe(lambda u, v: (.050 * (u - .5) * 2 * (1 - .15 * v), -.0165 + peau(.47 * (2 * u - 1), -.53) + .004 * sin(pi * v), c - .0755 - .008 * v), 14, 2, 'cadran'); [p.boite((.0085, .006, .0095), (-.036 + .0103 * i, -.012 + peau((-.036 + .0103 * i) / .106, -.53), c - .0745 - .010 * (i % 2)), 'os', .0015) for i in range(8)]
    for k in (-1, 1): p.nappe(lambda u, v, k=k: (lambda w: (k * w, -.0185 + peau(w / .106, -.26 + .10 * (v - .5)) + .0008, c - .039 + .015 * (v - .5) + .14 * (w - .022)))(.022 + .044 * (u if k < 0 else 1 - u)), 6, 3, 'rouge')
    # collerette de fourrure, grelots
    g = p.rnd
    for j, (r, L_) in enumerate(((.97, .036), (.93, .052), (.89, .066))):  # mèches fines, serrées, qui retombent
        for i in range(44):
            t = 2 * pi * (i + j / 3 + .5 * (g.random() - .5)) / 44; e = (r * cos(t) * (1 - .16 * max(0, -sin(t)) ** 2), r * sin(t)); a = Vector((.106 * e[0], -.020 + .8 * peau(*e) - .024 - .011 * j, c + .150 * e[1])); d = Vector((cos(t), .30 - .35 * g.random(), sin(t) - .15)).normalized(); l = L_ * (.7 + .6 * g.random()); s_ = Vector((-sin(t), 0, cos(t))) * (.020 * (g.random() - .5))
            p.tube([a, a + d * l * .5 + s_, a + d * l + s_ * 2.2 + Vector((0, 0, -.30 * l))], [.0074, .0056, .0006], ('laine_blanche', 'laine', 'jute', 'laine_blanche')[int(4 * g.random())], 3, bouts=False)
    for i in range(5): t = pi + pi * (i + .5) / 5; q = (.128 * cos(t), .004, c + .172 * sin(t) - .020); p.boule(.0115, q, 'laiton', 10, 7); p.boite((.016, .003, .0022), (q[0], q[1] + .0102, q[2] - .004), 'cadran', 0); p.tube([q, (q[0] * .86, -.030, q[2] + .032)], .0016, 'cuir', 5)


@fiche('lanterne_givre', 'Lanterne aux flocons', (.19, .37, .165), 1.5, 110, 'refuge', 'épique', ('toundra', 'haute', 'foret'), 'fonte', ['fonte', 'cuivre', 'blanc', 'vert'], chez='hiver', light=dict(color='#ffcf8a', power=.5))
def _(p, o):
    n = 6; H = lambda r, z, d=0: [(r * cos(2 * pi * i / n + d), r * sin(2 * pi * i / n + d), z) for i in range(n)]
    p.loft([H(.088, 0), H(.092, .004), H(.092, .012), H(.080, .018), H(.080, .026)], 'fonte', True, True); p.loft([H(.080, .232), H(.094, .236), H(.096, .242), H(.070, .262), H(.040, .284), H(.034, .286), H(.034, .300), H(.040, .303), H(.014, .318)], 'fonte', True, True)
    for i in range(n): a = 2 * pi * i / n; p.tube([(.078 * cos(a), .078 * sin(a), .022), (.078 * cos(a), .078 * sin(a), .236)], .0046, 'fonte', 6)
    l = o.allume()
    for i in range(n):  # chaque carreau : verre dépoli et cristal de neige en relief
        with p.en(R('Z', 60 * i + 30), T(.0665, 0, .129), R('Y', 90), R('Z', 90)):
            w, h = .0370, .102; p.brut([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], [[0, 1, 2, 3]], 'givre'); p.brut([(-w, -h, -.002), (w, -h, -.002), (w, h, -.002), (-w, h, -.002)], [[3, 2, 1, 0]], 'givre')
            for cy, r in ((.040, .029), (-.046, .021), (-.002, .010), (.088, .009), (-.086, .010)):
                for k in range(3 if r < .015 else 6):
                    b = pi / 6 + 2 * pi * k / 6; d = (cos(b), sin(b)); q0 = -r if r < .015 else 0; P = lambda s, e=0: (s * d[0] - e * d[1], cy + s * d[1] + e * d[0], .0004); p.tube([P(q0), P(r)], .0011, 'neige', 3)
                    if r > .015: [p.tube([P(r * s), P(r * (s + .24), z * r * .26)], .0009, 'neige', 3) for s in (.38, .64) for z in (-1, 1)]
        with l.en(R('Z', 60 * i + 30), T(.0655, 0, .129), R('Y', 90), R('Z', 90)): l.brut([(-.036, -.100, .0012), (.036, -.100, .0012), (.036, .100, .0012), (-.036, .100, .0012)], [[0, 1, 2, 3]], 'abat_jour')
    p.cyl(.022, .075, (0, 0, .064), 'cire', 18, b=.004); p.tube([(0, 0, .100), (0, .001, .110)], .0010, 'noir', 4)
    p.tube([(-.034, 0, .294), (-.052, 0, .312), (-.040, 0, .346), (0, 0, .362), (.040, 0, .346), (.052, 0, .312), (.034, 0, .294)], .0032, 'fonte', 7); p.cyl(.0065, .040, (0, 0, .362), 'bois_clair', 12, 'X', b=.002)


def pierre_taillee(p, c, r, m, ech=(1, 1, 1), n=7, k=.24):
    """Caillou cassé : sphère à grandes facettes, déformée par la graine de l'objet."""
    g = p.rnd; D = [g.uniform(1 - k, 1 + k) for _ in range(64)]; p.boule(r, c, m, n, 5, ech, lambda v: v * D[int((v.x + 1) * 3.4) + 8 * int((v.y + 1) * 3.4)] if abs(v.z) < .99 else v)


def prisme(p, base_, axe, L, r, m, n=6):
    """Cristal : prisme à pans, pointe excentrée."""
    b, d = Vector(base_), Vector(axe).normalized(); q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    with p.en(T(*b), q): A = lambda k, z: [(k * r * cos(2 * pi * i / n), k * r * sin(2 * pi * i / n), z) for i in range(n)]; p.loft([A(.92, 0), A(1, L * .72)], m); p.brut(A(1, L * .72) + [(r * .16, r * .08, L)], [[i, (i + 1) % n, n] for i in range(n)], m)


@fiche('coffret_mineraux', 'Collection de minéraux', (.36, .065, .26), 2.4, 150, 'voyageur', 'épique', (), 'noyer', ['noyer', 'bois_clair', 'noir'], chez='hiver', surface=False)
def _(p, o):
    W, D, g = .36, .26, p.rnd; p.dalle(W, D, .010, (0, 0, 0), 'noyer', .006, .002)
    for k in (-1, 1): p.boite((W, .010, .040), (0, k * (D / 2 - .005), .028), 'noyer', .002); p.boite((.010, D - .020, .040), (k * (W / 2 - .005), 0, .028), 'noyer', .002)
    p.boite((W - .02, D - .02, .003), (0, 0, .0115), 'velours_vert', 0); [p.boite((.004, D - .02, .026), (x, 0, .024), 'noyer', .0005) for x in (-.085, 0, .085)]; [p.boite((W - .02, .004, .026), (0, y, .024), 'noyer', .0005) for y in (-.040, .040)]
    for i in range(12):
        x, y = -.1275 + .085 * (i % 4), .080 - .080 * (i // 4); trait(p, .034, .011, .0135, 'papier', (x, y + .0275)); [trait(p, .022 - .008 * k, .0011, .0137, 'cadran', (x, y + .0295 - .0035 * k)) for k in (0, 1)]; z = .013; y -= .006
        if i == 0: [prisme(p, (x + .010 * cos(a), y + .009 * sin(a), z), (cos(a) * .5, sin(a) * .5, 1), .034 + .012 * g.random(), .0065, 'cristal') for a in (.3, 1.7, 2.9, 4.2, 5.3)]; prisme(p, (x, y, z), (0, .1, 1), .052, .0085, 'cristal')
        elif i == 1:
            for a, b, s, t in ((-.009, .002, .020, 12), (.011, -.004, .016, 40), (.002, .010, .012, 70)): 
                with p.en(T(x + a, y + b, z + s * .45), R('Z', t), R('X', 9)): p.boite((s, s, s), (0, 0, 0), 'laiton', 0)
        elif i == 2: pierre_taillee(p, (x, y, z + .014), .022, 'vitrail_vert', (1.1, .8, .75)); pierre_taillee(p, (x + .010, y - .006, z + .010), .013, 'feuille', (1, 1, .8))
        elif i == 3: pierre_taillee(p, (x, y, z + .015), .023, 'cadran', (1.05, .8, .85), 8, .30)
        elif i == 4:
            for j, (r, m) in enumerate(((1, 'pierre'), (.90, 'vinyl_blanc'), (.76, 'vitrail_bleu'), (.60, 'vinyl_blanc'), (.46, 'bleu'), (.30, 'cristal_clair'))): p.plaque([(x + r * .027 * cos(t) * (1 + .08 * sin(3 * t)), y + r * .019 * sin(t) * (1 + .1 * cos(2 * t))) for t in (2 * pi * q / 18 for q in range(18))], .0052 + .0006 * j + z, m)
        elif i == 5: [prisme(p, (x + .012 * cos(a), y + .010 * sin(a), z), (cos(a) * .45, sin(a) * .45, 1), .024 + .010 * g.random(), .0055, 'cristal_clair') for a in (0, 1.2, 2.3, 3.6, 4.9)]; prisme(p, (x, y, z), (-.1, 0, 1), .046, .0080, 'cristal_clair')
        elif i == 6: [p.lisse([(x + .002 * cos(a), y + .002 * sin(a), z), (x + .010 * cos(a), y + .008 * sin(a), z + .014), (x + .019 * cos(a), y + .014 * sin(a), z + .020 + .008 * sin(a * 3))], .0034, 'cuivre', 6, 3) for a in (.4, 1.6, 2.7, 3.9, 5.2)]
        elif i == 7: pierre_taillee(p, (x, y, z + .012), .020, 'pierre', (1.2, .9, .7)); [pierre_taillee(p, (x + .012 * cos(a), y + .008 * sin(a), z + .020), .0068, 'vitrail_ambre', (1, 1, 1), 6) for a in (.5, 1.9, 3.3, 4.6)]
        elif i == 8: pierre_taillee(p, (x, y, z + .011), .022, 'terre', (1.1, .85, .6)); [prisme(p, (x + .010 * cos(a), y + .008 * sin(a), z + .014), (cos(a) * .4, sin(a) * .4, 1), .018, .0048, 'vitrail_rouge') for a in (.2, 1.5, 2.8, 4.1, 5.2)]
        elif i == 9: [[p.nappe(lambda u, v, a=a, r=r: (x + r * v * cos(a + .9 * (u - .5)), y + r * v * sin(a + .9 * (u - .5)), z + .004 + (.026 - r) * v ** .8 + .010 * v), 2, 3, 'rose', None, .0012) for a in (2 * pi * q / 6 + r * 90 for q in range(6))] for r in (.010, .018)]
        elif i == 10: pierre_taillee(p, (x, y, z + .013), .021, 'vitrail_bleu', (1.1, .85, .75)); [p.boule(.0022, (x + .014 * cos(a), y + .011 * sin(a), z + .021), 'laiton', 5, 4) for a in (.8, 2.6, 4.4)]
        else:  # ammonite fendue
            L = []; [L.append((x + (.0245 * .88 ** (k / 3.2)) * cos(k * .42), y + (.0225 * .88 ** (k / 3.2)) * sin(k * .42), z + .007)) for k in range(46)]; p.tube(L, [max(.0010, .0066 * .885 ** (k / 3.2)) * (1 + .10 * (k % 2)) for k in range(46)], 'terre_cuite', 6)
    p.boite((.070, .0015, .012), (0, D / 2 + .0005, .028), 'laiton', .0004)


# ------------------------------------------------------------------ commerce et bourg
@fiche('distributeur_boules', 'Distributeur de boules sucrées', (.23, .42, .23), 3.8, 120, 'commerce', 'épique', (), 'vinyl_rouge', ['vinyl_rouge', 'vinyl_bleu', 'vinyl_vert', 'vinyl_ocre', 'chrome'], chez='commerce')
def _(p, o):
    p.tour([(0, 0), (.108, 0), (.113, .004), (.113, .014), (.104, .022), (.082, .034), (.072, .052), (.070, .100), (.074, .128), (.088, .146), (.096, .150), (.096, .162), (.088, .166), (0, .166)], 'vinyl_rouge', 28); p.tour([(.113, .005), (.1155, .006), (.1155, .012), (.113, .013)], 'chrome', 28); p.tour([(.0962, .152), (.0985, .153), (.0985, .159), (.0962, .160)], 'chrome', 28)
    p.tour([(.074, .166), (.094, .186), (.107, .222), (.110, .258), (.104, .296), (.088, .328), (.066, .346)], 'verre', 18)
    # boules de couleur : seulement la couche visible, plus un cœur
    g = p.rnd; p.boule(.078, (0, 0, .246), 'terre_cuite', 8, 5, (1, 1, .86)); C = ['vinyl_rouge', 'vinyl_ocre', 'vinyl_bleu', 'vinyl_vert', 'vinyl_blanc', 'vinyl_orange', 'vinyl_rose']; n = 78
    for i in range(n):
        h = 1 - 1.72 * (i + .5) / n; a = i * 2.399963; r = math.sqrt(max(0, 1 - h * h)); z = .252 + .088 * h
        if z < .322: p.boule(.0162, (.0885 * r * cos(a), .0885 * r * sin(a), z), C[g.randrange(7)], 6, 4)
    [p.boule(.0155, (q * cos(a), q * sin(a), .318 + .003 * g.random()), C[g.randrange(7)], 6, 4) for q, m in ((.017, 3), (.046, 8), (.070, 11)) for a in (2 * pi * k / m + q * 40 for k in range(m))]
    p.tour([(.060, .343), (.072, .343), (.076, .347), (.076, .356), (.070, .362), (.050, .376), (.022, .386), (.012, .388), (.012, .394), (.018, .402), (.018, .412), (.012, .420), (0, .422)], ['vinyl_rouge'] * 7 + ['chrome'] * 5, 24); p.cyl(.006, .004, (.040, .0, .381), 'laiton', 10)
    # monnayeur à molette, trappe
    p.dalle(.062, .016, .066, (0, .070, .068), 'chrome', .006, .002, n=3)
    with p.en(T(0, .078, .108), AV): p.tour([(.024, 0), (.024, .004), (.020, .006), (0, .0065)], 'chrome', 20); p.boite((.044, .012, .014), (0, 0, .012), 'chrome', .004, 1); p.boite((.004, .015, .002), (.0, .0, .0195), 'cadran', 0)
    p.boite((.020, .004, .0045), (0, .0785, .129), 'cadran', .001); q = o.mobile('trappe', (0, .0790, .0655), 'X', -48); q.facade(.040, .034, .0035, (0, .0808, .0485), 'chrome', .006, .001, n=2); q.cyl(.0022, .044, (0, .0790, .0655), 'chrome', 8, 'X'); q.boite((.018, .006, .003), (0, .0850, .036), 'chrome', .001); p.boite((.034, .003, .028), (0, .0785, .048), 'cadran', 0)


@fiche('fleche_neon', 'Flèche lumineuse de motel', (.815, .45, .12), 7.5, 230, 'route', 'épique', ('canyon', 'saline', 'dunes', 'volcan'), 'bleu', ['bleu', 'rouge', 'vert', 'creme', 'ocre'], chez='commerce', wall=True, light=dict(color='#ffb070', power=.8))
def _(p, o):
    # grande flèche recourbée qui plonge, étoile en tête : tôle émaillée, tubes et ampoules
    c = .28; L = [Vector(q) for q in courbe([(-.36, .13, 0), (-.20, .205, 0), (.02, .200, 0), (.200, .110, 0), (.262, -.030, 0)], 5)]; n = len(L)
    def bord(k, w): t = (L[min(n - 1, k + 1)] - L[max(0, k - 1)]).normalized(); w *= .60 + .40 * k / (n - 1); return (L[k].x - t.y * w, L[k].y + t.x * w)
    t = (L[-1] - L[-2]).normalized(); N = Vector((-t.y, t.x, 0)); E = L[-1]; F = lambda a, b: ((E + t * a + N * b).x, (E + t * a + N * b).y)
    def fleche(d): return [bord(k, .070 - d) for k in range(n)] + [F(-.004 + d * 1.0, .128 - d * 2.1), F(.165 - d * 2.0, 0), F(-.004 + d * 1.0, -.128 + d * 2.1)] + [bord(k, -.070 + d) for k in range(n - 1, -1, -1)]
    with p.en(T(0, -.040, c), XZ, S(-1, 1, 1)): p.plaque(fleche(0), .050, 'bleu', .002, 1, 0, 'chrome'); p.plaque([(x, y) for x, y in fleche(.012)], .053, 'creme'); p.plaque(fleche(.018), .0545, 'bleu')
    A = lambda x, y, z=.024: (x, z, c + y); l = o.allume()
    for d, m, ml in ((.030, 'os', 'neon'),):
        K = [A(*q, .026) for q in fleche(d)]; p.tube(K, .0052, m, 7, ferme=True); l.tube(K, .0056, ml, 6, ferme=True); [p.cyl(.0035, .014, (K[i][0], .018, K[i][2]), 'verre_fume', 6, 'Y') for i in range(0, len(K), 5)]
    for k in range(0, n, 2):
        x, y = L[k].x, L[k].y; p.cyl(.0105, .004, A(x, y, .017), 'laiton', 12, 'Y'); p.boule(.0105, A(x, y, .026), 'optique', 10, 7); l.boule(.0110, A(x, y, .026), 'lampe', 9, 6)
    # étoile
    sx, sy = -.330, .105 - .02; et = lambda r, q=.42: [(sx + r * (1 if i % 2 == 0 else q) * sin(pi * i / 5), sy + r * (1 if i % 2 == 0 else q) * cos(pi * i / 5)) for i in range(10)]
    with p.en(T(0, -.030, c), XZ, S(-1, 1, 1)): p.plaque(et(.112), .062, 'rouge', .002, 1, 0, 'chrome'); p.plaque(et(.096), .0645, 'creme')
    K = [A(*q, .0400) for q in et(.080)]; p.tube(K, .0046, 'os', 7, ferme=True); l.tube(K, .0050, 'vitrail_ambre_lueur', 6, ferme=True); p.boule(.013, A(sx, sy, .040), 'optique', 12, 8); l.boule(.0135, A(sx, sy, .040), 'lampe', 10, 7)
    # bras et transformateur
    for x, y in ((-.18, .19), (.12, .155)): p.tube([A(x, y, -.040), A(x, y, -.062)], .010, 'fonte', 9)
    p.boite((.44, .010, .026), A(-.03, .17, -.064), 'fonte', .002); p.boite((.090, .034, .068), A(-.10, .127, -.052), 'fonte', .004); p.lisse([A(-.055, .118, -.050), A(-.01, .08, -.050), A(.04, .10, -.050), A(.06, .15, -.048)], .0035, 'noir', 6, 5)


# ------------------------------------------------------------------ désert et sud
@fiche('luth_sud', 'Luth du Sud', (.37, .755, .18), 1.4, 170, 'voyageur', 'épique', ('dunes', 'mediterranee', 'saline'), 'noyer', ['noyer', 'bois_clair', 'vieux_bois'], chez='souvenirs', wall=True)
def _(p, o):
    # caisse en demi-poire à côtes alternées, table vers l'avant
    prof = [(a, b) for a, b, _ in courbe([(0, 0, 0), (.090, .012, 0), (.160, .070, 0), (.183, .160, 0), (.168, .260, 0), (.122, .360, 0), (.066, .440, 0), (.030, .485, 0)], 4)]; m = len(prof) - 1; nb = 15; y0 = .030
    def cote(j): return lambda u, v: (lambda r, z, a: (-r * cos(a), y0 - r * sin(a) * .92, z))(prof[round(v * m)][0] * (1 - .010 * (abs(2 * u - 1) > .99)), prof[round(v * m)][1], pi * (j + u) / nb)
    for j in range(nb): p.nappe(cote(j), 2, m, ('noyer', 'bois_clair')[j % 2] if j not in (0, nb - 1) else 'noyer')
    with p.en(T(0, y0, 0), XZ): p.plaque([(x, z) for x, z in prof] + [(-x, z) for x, z in prof[::-1][:-1]], .0042, 'bois_clair', 0, 1, 1)
    p.tube([(x, y0 + .003, z) for x, z in prof] + [(-x, y0 + .003, z) for x, z in prof[::-1][:-1]], .0032, 'noyer', 6, ferme=True); f = y0 + .0043
    for x, z, r in ((0, .270, .046), (-.072, .165, .023), (.072, .165, .023)):  # rosaces ajourées
        with p.en(T(x, f, z), AV):
            p.tour([(r, 0), (r, .0008), (0, .0009)], 'cadran', 30); p.tour([(r * .96, .0006), (r * 1.10, .0006), (r * 1.10, .0024), (r * .96, .0024)], 'noyer', 30)
            for i in range(8): a = 2 * pi * i / 8; p.tube([(r * .98 * cos(a), r * .98 * sin(a), .0016), (r * .98 * cos(a + 3 * pi / 4), r * .98 * sin(a + 3 * pi / 4), .0016)], r * .030, 'bois_clair', 4)
            p.tube(cercle(r * .36, (0, 0, .0018), 16), r * .035, 'bois_clair', 4, ferme=True)
    p.nappe(lambda u, v: (.030 * (u - .5) * 2 * (1 + .5 * v), f + .0011, .118 + .040 * v), 6, 2, 'cadran', None, .001); p.boite((.118, .008, .012), (0, f + .003, .092), 'noyer', .003)
    # manche, touche, chevillier renversé
    p.loft([[(w * cos(t), y0 - .001 - d * max(0, sin(t)) * 1.0 + .003, z) for t in (2 * pi * i / 16 for i in range(16))][::-1] for w, d, z in ((.031, .040, .470), (.0255, .028, .520), (.0215, .024, .600), (.0195, .022, .672))], 'noyer', True, True); p.boite((.044, .003, .300), (0, y0 + .0056, .528), 'cadran', .0005); p.boite((.040, .008, .006), (0, y0 + .006, .675), 'os', .001)
    with p.en(T(0, y0 - .004, .668), R('X', 62)):
        for k in (-1, 1): p.flanc([(-.010, 0), (.012, 0), (.009, .150), (-.004, .158)], .005, k * .0165 - .0025, 'noyer', .001)
        p.boite((.030, .004, .150), (0, -.007, .075), 'noyer', 0); p.boite((.034, .018, .008), (0, .001, .156), 'noyer', .002)
        for i in range(10): k = 1 if i % 2 else -1; z = .018 + .0135 * i; p.tube([(-k * .020, .002, z), (k * .030, .002, z)], [.0024, .0036], 'cadran', 7); p.boite((.016, .005, .011), (k * .037, .002, z), 'cadran', .002)
    for i in range(6):
        for e in (-.0011, .0011): x = (i - 2.5); p.tube([(x * .0165 + e * 1.4, f + .0072, .094), (x * .0062 + e, y0 + .0112, .675)], .00045, 'os', 3, bouts=False)


@fiche('lanterne_ajouree', 'Lanterne ajourée des souks', (.225, .47, .225), 2.1, 130, 'bohème', 'épique', ('dunes', 'canyon', 'mediterranee'), 'laiton', ['laiton', 'cuivre', 'noir'], chez='souvenirs', light=dict(color='#ffb45e', power=.55))
def _(p, o):
    n = 8; W = lambda r, z: [(r * cos(2 * pi * i / n + pi / 8), r * sin(2 * pi * i / n + pi / 8), z) for i in range(n)]; l = o.allume(); V = ('vitrail_rouge', 'vitrail_ambre', 'vitrail_bleu', 'vitrail_ambre')
    for i in range(4): a = pi / 2 * i + pi / 4; p.tourne((.072 * cos(a), .072 * sin(a), 0), .011, [(0, 0), (.7, 0), (1, .006), (.6, .014), (.9, .020), (0, .022)], 'laiton', 10)
    p.loft([W(.096, .020), W(.106, .024), W(.106, .032), W(.094, .040), W(.090, .046)], 'laiton', True, True); p.loft([W(.106, .232), W(.120, .238), W(.122, .246), W(.108, .252)], 'laiton', True, True)
    # huit faces : cadre, étoile à huit branches, verre derrière
    r0, r1, z0, z1 = .092, .110, .044, .234; ap = cos(pi / 8)
    for i in range(n):
        a0, a1 = 2 * pi * i / n + pi / 8, 2 * pi * (i + 1) / n + pi / 8; p.tube([(r0 * cos(a0), r0 * sin(a0), z0), (r1 * cos(a0), r1 * sin(a0), z1)], .0042, 'laiton', 6)
        def P(u, v, d=0, a0=a0, a1=a1): r = r0 + (r1 - r0) * v + d; q = [r * (cos(a0) * (1 - u) + cos(a1) * u), r * (sin(a0) * (1 - u) + sin(a1) * u)]; return (q[0], q[1], z0 + (z1 - z0) * v)
        [p.brut([P(0, 0, e), P(1, 0, e), P(1, 1, e), P(0, 1, e)], [q], V[i % 4]) for e, q in ((-.004, [0, 1, 2, 3]), (-.006, [3, 2, 1, 0]))]; l.brut([P(.04, .02, -.0034), P(.96, .02, -.0034), P(.96, .98, -.0034), P(.04, .98, -.0034)], [[0, 1, 2, 3]], V[i % 4] + '_lueur')
        asp = (z1 - z0) / (r0 * .765); 
        for cv, R_ in ((.50, .40),):
            for k in range(8): b, e = 2 * pi * k / 8, 2 * pi * (k + 3) / 8; p.tube([P(.5 + R_ * cos(b), cv + R_ * sin(b) / asp), P(.5 + R_ * cos(e), cv + R_ * sin(e) / asp)], .0016, 'laiton', 4)
        for v0, v1 in ((.02, .22), (.98, .78)): p.lisse([P(.06, v0), P(.30, (v0 + v1) / 2 + (v1 - v0) * .1), P(.5, v1), P(.70, (v0 + v1) / 2 + (v1 - v0) * .1), P(.94, v0)], .0018, 'laiton', 4, 2); p.boule(.0050, P(.5, (v0 * .7 + v1 * .3)), 'laiton', 8, 5)
    # dôme à bulbe percé de jours, croissant remplacé par une simple goutte
    D = [(.108, .250), (.104, .272), (.112, .292), (.106, .322), (.080, .352), (.046, .376), (.022, .392), (.014, .404)]; p.tour(D, 'laiton', 28)
    for j, (r, z, m) in enumerate(((.1125, .292, 16), (.1070, .318, 16), (.0835, .350, 12), (.0530, .372, 8))):
        t = (1.45, 1.0, .72, .60)[j]
        for i in range(m):
            a = 2 * pi * (i + .5 * (j % 2)) / m
            with p.en(T(r * cos(a), r * sin(a), z), R('Z', math.degrees(a)), R('Y', math.degrees(t))): p.cyl(.0052, .0012, (0, 0, 0), 'cadran', 6)
            with l.en(T((r + .0010) * cos(a), (r + .0010) * sin(a), z + .0006), R('Z', math.degrees(a)), R('Y', math.degrees(t))): l.cyl(.0048, .0010, (0, 0, 0), 'lampe', 6)
    p.tour([(.014, .402), (.020, .406), (.020, .412), (.008, .418), (.012, .428), (.008, .438), (0, .446)], 'laiton', 14); p.tube(cercle(.013, (0, 0, .456), 18, 'xz'), .0024, 'laiton', 7, ferme=True)


construit('curiosites', 'Curiosités épiques')
