"""Famille conduite : volants et pommeaux de levier. Un volant est couché, la face du conducteur vers le haut, le haut du cercle vers +Y."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

GAINES = ['cuir', 'skai', 'noir', 'cuir_blanc', 'noyer', 'bois_clair']


def jante(p, R0, r, m, z=.045, n=56, seg=10, doigts=0, h=.0022, plat=0):
    """Cercle du volant ; `doigts` : nombre de crans sous la jante ; `plat` : bas aplati."""
    def pt(u, v):
        a, b = 2 * pi * u, 2 * pi * v; q = r + (h * cos(doigts * a) * max(0, -sin(b)) if doigts else 0); d = R0 + q * cos(b); y = d * sin(a); y = -d * plat + (y + d * plat) * .12 if plat and y < -d * plat else y; return (d * cos(a), y, z + q * sin(b))
    p.nappe(pt, max(n, doigts * 4), seg, m)


def moyeu(p, r=.034, z=.030, m='chrome', c='noir'):
    """Cannelures, platine et bouton d'avertisseur."""
    p.tour([(0, 0), (.026, 0), (.028, .003), (.028, z * .6), (r, z), (r + .002, z + .004), (r, z + .009), (0, z + .009)], m, 28); p.tour([(r * .74, z + .008), (r * .55, z + .015), (0, z + .017)], c, 24)


def branche(p, a, R0, w0, w1, z0, z1, m='alu', ep=.0035, trous=(), mt='noir', r0=.028):
    """Branche plate du moyeu à la jante, percée de trous."""
    with p.en(R('Z', a)):
        f = lambda t: z0 + (z1 - z0) * (3 * t * t - 2 * t ** 3)
        p.nappe(lambda u, v: (r0 + (R0 - r0) * u, (v - .5) * (w0 + (w1 - w0) * u - .175 * min(w0, w1) * sin(pi * u)), f(u) + ep / 2), 12, 3, m, ep=ep)
        for t, q in trous:
            with p.en(T(r0 + (R0 - r0) * t, 0, f(t)), R('Y', -math.degrees(math.atan2(f(t + .01) - f(t - .01), (R0 - r0) * .02)))): p.cyl(q, ep + .0016, (0, 0, 0), mt, 14)


def volant(cle, titre, d, val, style, rare, m, var, masse=2.2, h=.10, z=.05, br=((0, 180, 270), 'alu')):
    """`z` hauteur de la jante, `br` angles et matière des branches : ils servent au niveau lointain."""
    def deco(fn):
        @fiche(cle, titre, (d, h, d), masse, val, style, rare, (), m, var)
        def _(p, o):
            o.monte('volant', (0, 0, z), d / 2); LEGERS[o.cle] = 1000; fn(p, d / 2); q = o.lointain(); G = d / 2 - .0145; q.tube(cercle(G, (0, 0, z), 14), .0145, m, 4, ferme=True); q.cyl(.045, z * .8, (0, 0, z * .4), 'noir' if m != 'creme' else m, 6)
            for a in br[0]:
                with q.en(R('Z', a), T(0, 0, z * .55), R('Y', -math.degrees(math.atan2(z * .45, G)))): q.boite((G, .028, .008), (G / 2, 0, 0), br[1], 0)
        return fn
    return deco


@volant('volant_bois', 'Volant à jante de bois rivetée', .38, 110, 'grande route', 'rare', 'noyer', ['noyer', 'bois_clair', 'bois'])
def _(p, R0):
    r = .0125; G = R0 - r; jante(p, G, r, 'noyer', .050, 64, 10, 20, .0018)
    for a in (0, 180, 270): branche(p, a, G - r * .7, .046, .036, .024, .050, 'alu', .004, ((.30, .0088), (.52, .0072), (.72, .0058)))
    for i in range(24): a = 2 * pi * i / 24; p.boule(.0026, (G * cos(a), G * sin(a), .0622), 'laiton', 8, 4, (1, 1, .5))
    moyeu(p, .036, .026); [p.cyl(.0030, .003, (.030 * cos(a), .030 * sin(a), .0365), 'noir', 6) for a in (2 * pi * i / 6 for i in range(6))]


@volant('volant_cuir', 'Volant court gainé de cuir', .34, 95, 'sport', 'peu commun', 'cuir', GAINES, z=.040, br=((0, 180, 270), 'noir'))
def _(p, R0):
    r = .0155; G = R0 - r; jante(p, G, r, 'cuir', .040, 60, 10, 12, .0022)
    for i in range(60): a = 2 * pi * i / 60; c, s = cos(a), sin(a); p.tube([((G - r * .95) * c - .002 * s, (G - r * .95) * s + .002 * c, .0445), ((G - r * 1.02) * c + .002 * s, (G - r * 1.02) * s - .002 * c, .0355)], .0009, 'creme', 3)
    for a in (0, 180, 270): branche(p, a, G - r * .6, .050, .030, .022, .040, 'noir', .0045, ((.34, .0090), (.58, .0072), (.78, .0055)), 'acier')
    moyeu(p, .040, .024, 'noir', 'rouge'); p.boite((.013, r * 2.1, .004), (0, G, .0535), 'vinyl_rouge', .001); [p.cyl(.0034, .003, (.034 * cos(a), .034 * sin(a), .0345), 'chrome', 6) for a in (2 * pi * i / 6 for i in range(6))]


@volant('volant_croissant', 'Volant ivoire à cercle d’avertisseur', .42, 88, 'années 50', 'peu commun', 'creme', ['creme', 'blanc', 'noir', 'vert', 'rouge', 'bleu'], z=.058, br=((8, 172, 270), 'creme'))
def _(p, R0):
    r = .0110; G = R0 - r; jante(p, G, r, 'creme', .058, 60, 9, 36, .0014)
    for a in (8, 172): branche(p, a, G - r * .6, .044, .026, .020, .057, 'creme', .012); branche(p, a, G - r * 1.4, .007, .006, .033, .066, 'chrome', .003)
    p.lisse([(.118 * cos(a), .118 * sin(a), .052) for a in (math.radians(188 + 164 * i / 9) for i in range(10))], .0036, 'chrome', 7, 3); [p.tube([(.040 * cos(a), .040 * sin(a), .036), (.119 * cos(a), .119 * sin(a), .052)], .0032, 'chrome', 6) for a in map(math.radians, (190, 270, 350))]
    p.tour([(0, 0), (.028, 0), (.030, .010), (.052, .026), (.056, .034), (.050, .040), (0, .040)], 'creme', 32); p.tour([(.041, .039), (.040, .046), (.026, .052), (0, .054)], 'chrome', 28); p.cyl(.017, .0022, (0, 0, .054), 'rouge', 24)


@volant('volant_routier', 'Grand volant de routier à boule', .46, 76, 'grande route', 'peu commun', 'noir', ['noir', 'creme', 'cuir', 'skai'], 3.4, .13, z=.060, br=((35, 145, 215, 325), 'noir'))
def _(p, R0):
    r = .0145; G = R0 - r; jante(p, G, r, 'noir', .060, 64, 9, 40, .0016)
    for a in (35, 145, 215, 325): branche(p, a, G - r * .6, .042, .030, .030, .059, 'noir', .010)
    p.tour([(0, 0), (.030, 0), (.034, .012), (.074, .030), (.078, .038), (.070, .044), (0, .046)], 'noir', 32); p.tour([(.044, .0440), (.042, .049), (0, .051)], 'chrome', 28); a = math.radians(205)
    with p.en(T(G * cos(a), G * sin(a), .074)): p.boite((.026, .034, .008), (0, 0, .002), 'chrome', .002); p.cyl(.0075, .016, (0, 0, .012), 'chrome', 12); p.tour([(0, .018), (.013, .019), (.0215, .029), (.0225, .037), (.019, .047), (.010, .052), (0, .053)], 'noyer', 24)


@volant('volant_chaine', 'Volant en chaîne soudée', .34, 70, 'atelier', 'rare', 'chrome', ['chrome', 'acier', 'laiton', 'noir', 'rouille'], 3.1, z=.042, br=((30, 150, 270), 'chrome'))
def _(p, R0):
    n = 30; G = R0 - .013; L = 2 * pi * G / n * 1.42
    for i in range(n):
        with p.en(R('Z', 360 * i / n), T(G, 0, .042), R('Y', 90 if i % 2 else 0)): p.tube([(q[0] * .55, q[1] + (L * .22 if q[1] > 0 else -L * .22), 0) for q in cercle(L * .28, (0, 0, 0), 10)], .0038, 'chrome', 6, ferme=True)
    for a in (30, 150, 270):
        with p.en(R('Z', a)): p.lisse([(.020, 0, .026), (.08, 0, .026), (.13, 0, .038), (G, 0, .042)], .0065, 'chrome', 8, 4); p.boule(.010, (G - .006, 0, .042), 'acier', 10, 6, (1, 1.2, 1))
    moyeu(p, .034, .022, 'chrome', 'noir')


@volant('volant_corde', 'Volant gainé de cordage', .39, 52, 'marin', 'peu commun', 'corde', ['corde', 'laine_blanche', 'cuir', 'jute'], z=.046, br=((90, 210, 330), 'laiton'))
def _(p, R0):
    r = .0140; G = R0 - r
    def pt(u, v): a, b = 2 * pi * u, 2 * pi * v; q = r + .0017 * cos(50 * a - b); d = G + q * cos(b); return (d * cos(a), d * sin(a), .046 + q * sin(b))
    p.nappe(pt, 200, 7, 'corde')
    for a in (90, 210, 330):
        branche(p, a, G - r * .5, .030, .022, .024, .046, 'laiton', .006)
        with p.en(R('Z', a), T(G, 0, .046)): [p.tube(cercle(.0165, (0, y, 0), 12, 'xz'), .0026, 'bleu', 4, ferme=True) for y in (-.017, -.012, .012, .017)]
    moyeu(p, .036, .024, 'laiton', 'noyer')


@volant('volant_tulipe', 'Volant tulipe à neuf rayons', .36, 105, 'années 70', 'rare', 'skai', GAINES + ['orange_tissu', 'velours'], 2.0, .13, z=.088, br=((10, 90, 170, 250, 330), 'alu'))
def _(p, R0):
    r = .0165; G = R0 - r; jante(p, G, r, 'skai', .088, 60, 10)
    for i in range(9):
        with p.en(R('Z', 40 * i + 10)): p.nappe(lambda u, v: (.040 + (G - .046) * u, (v - .5) * (.018 + .012 * u), .016 + .074 * u ** 1.7), 9, 1, 'alu', ep=.0035)
    p.tour([(0, 0), (.040, 0), (.050, .006), (.050, .016), (.042, .021), (0, .021)], 'noir', 30); p.tour([(.030, .020), (.029, .027), (0, .029)], 'alu', 26); p.cyl(.013, .002, (0, 0, .0295), 'vinyl_orange', 20)


@volant('volant_fils', 'Volant ancien à rayons de fil', .43, 92, 'années 30', 'rare', 'noir', ['noir', 'creme', 'noyer', 'vert'], z=.056, br=((0, 90, 180, 270), 'chrome'))
def _(p, R0):
    r = .0105; G = R0 - r; jante(p, G, r, 'noir', .056, 64, 9, 48, .0010)
    for a in (0, 90, 180, 270):
        with p.en(R('Z', a)): [p.tube([(.036, y * .72, .030), (G - r * .4, y, .056)], .0022, 'chrome', 5) for y in (-.016, -.008, 0, .008, .016)]; p.boite((.010, .046, .007), (G - r - .001, 0, .0555), 'noir', .002); p.boite((.008, .036, .008), (.042, 0, .0305), 'chrome', .002)
    p.tour([(0, 0), (.028, 0), (.030, .012), (.044, .024), (.045, .034), (.038, .038), (0, .038)], 'noir', 30); p.tour([(.024, .037), (.023, .044), (0, .047)], 'chrome', 24)
    for k, z in ((40, .050), (-25, .052)):  # manettes d'avance et de gaz
        with p.en(R('Z', k + 90)): p.tube([(0, 0, .044), (.085, 0, z)], .0022, 'chrome', 6); p.boule(.0055, (.087, 0, z), 'noir', 10, 6)


@volant('volant_plat', 'Volant moderne à bas plat', .35, 130, 'sport', 'rare', 'ras', ['ras', 'cuir', 'skai', 'noir'], z=.040, br=((8, 172, 270), 'noir'))
def _(p, R0):
    r = .0165; G = R0 - r; jante(p, G, r, 'ras', .040, 64, 10, 0, 0, .74)
    for a in (8, 172): branche(p, a, G - r * .5, .060, .040, .026, .040, 'noir', .012); branche(p, a, G - r * 1.2, .020, .012, .034, .045, 'alu', .004)
    branche(p, 270, G * .74, .070, .046, .026, .040, 'noir', .010); p.tour([(0, 0), (.034, 0), (.050, .018), (.060, .034), (.054, .046), (0, .050)], 'noir', 30); p.cyl(.017, .002, (0, 0, .0505), 'alu', 22)
    for k in (-1, 1): p.boite((.024, .034, .012), (k * .088, .010, .042), 'noir', .003, 2); [p.boite((.014, .008, .003), (k * .088, y, .049), m, .001) for m, y in (('vinyl_rouge', .018), ('plastique', .004))]
    p.boite((.010, r * 2.15, .0035), (0, G, .0550), 'vinyl_ocre', .001)


@volant('volant_nacre', 'Volant pailleté à branches chromées', .40, 98, 'années 50', 'épique', 'rouge', ['rouge', 'bleu', 'vert', 'ocre', 'rose', 'creme'], z=.056, br=((0, 90, 180, 270), 'chrome'))
def _(p, R0):
    r = .0125; G = R0 - r; jante(p, G, r, 'rouge', .056, 60, 9, 30, .0015); g = p.rnd
    for _ in range(90): a, b = g.random() * 2 * pi, g.uniform(.1, .9) * pi; d = G + (r + .0004) * cos(b); p.boule(.0011, (d * cos(a), d * sin(a), .056 + (r + .0004) * sin(b)), 'chrome', 4, 3)
    for a in (0, 180, 90, 270): branche(p, a, G - r * .6, .030, .020, .024, .055, 'chrome', .006, ((.45, .0050), (.62, .0042)) if a % 180 == 0 else ())
    p.tour([(0, 0), (.028, 0), (.032, .014), (.054, .028), (.056, .035), (.048, .040), (0, .041)], 'rouge', 32); p.tour([(.032, .0400), (.030, .046), (.014, .051), (0, .052)], 'chrome', 28)


# ------------------------------------------------------------------ pommeaux
def rond(P, n=3): return [(max(0, q[0]), q[2]) for q in courbe([(a, 0, z) for a, z in P], n)]


def pommeau(cle, titre, val, style, rare, m, var, taille=(.05, .07, .05), masse=.18):
    def deco(fn):
        @fiche(cle, titre, taille, masse, val, style, rare, (), m, var)
        def _(p, o): o.monte('pommeau', (0, 0, .100 if o.cle == 'pommeau_cuir' else 0)); LEGERS[o.cle] = 190; p.cyl(.0085, .012, (0, 0, .006), 'laiton' if m != 'laiton' else 'chrome', 14, b=.001); fn(p)
        return fn
    return deco


@pommeau('pommeau_boule', 'Pommeau tourné en noyer', 12, 'atelier', 'commun', 'noyer', ['noyer', 'bois_clair', 'vieux_bois', 'bois'], (.05, .064, .05))
def _(p): p.tour([(0, .008)] + rond([(.0110, .008), (.0125, .012), (.0115, .016), (.0170, .022), (.0230, .031), (.0250, .041), (.0225, .052), (.0150, .0605), (.0070, .0635), (0, .064)]), 'noyer', 36); p.tour([(.0118, .0125), (.0133, .0140), (.0118, .0155)], 'laiton', 24)


@pommeau('pommeau_grille', 'Pommeau ivoire à grille gravée', 14, 'années 60', 'commun', 'os', ['os', 'noir', 'creme'], (.052, .058, .052))
def _(p):
    p.tour([(0, .008), (.0105, .008), (.0120, .013), (.0200, .021), (.0255, .032), (.0255, .040), (.0215, .050), (.0150, .0560), (0, .0565)], 'os', 32)
    for x in (-.0085, 0, .0085): p.boite((.0012, .015 if x < .008 else .0085, .0014), (x, 0 if x < .008 else .0035, .0566), 'noir', 0)
    p.boite((.018, .0012, .0014), (0, 0, .0567), 'noir', 0)


@pommeau('pommeau_huit', 'Pommeau boule de billard', 22, 'grande route', 'peu commun', 'noir', ['noir', 'rouge', 'bleu', 'vert', 'ocre'], (.055, .064, .055), .24)
def _(p):
    p.boule(.0275, (0, 0, .0365), 'noir', 32, 20)
    with p.en(T(0, 0, .0365), R('X', -42)):
        p.tour([(.0125, .02470), (.0060, .02740), (0, .02805)], 'vinyl_blanc', 26); [p.tube(cercle(r, (0, y, .0279), 16), .0010, 'noir', 5, ferme=True) for y, r in ((.0036, .0030), (-.0032, .0037))]


@pommeau('pommeau_alu', 'Pommeau d’aluminium moleté', 28, 'sport', 'peu commun', 'alu', ['alu', 'noir', 'laiton', 'cuivre'], (.04, .085, .04), .16)
def _(p):
    p.tour([(0, .008), (.0110, .008), (.0125, .011), (.0125, .018), (.0172, .024)], 'alu', 30); q = lambda u, v: .0172 + .0011 * abs(sin(pi * (u * 20 + v * 5))) * abs(sin(pi * (u * 20 - v * 5)))
    p.nappe(lambda u, v: (q(u, v) * cos(2 * pi * u), q(u, v) * sin(2 * pi * u), .024 + .044 * v), 80, 14, 'alu'); p.tour([(.0172, .068), (.0190, .070), (.0190, .076), (.0165, .081), (.0120, .083), (.0115, .0815), (0, .0815)], 'alu', 30); p.cyl(.0110, .001, (0, 0, .0820), 'vinyl_rouge', 24)


@pommeau('pommeau_fleur', 'Pommeau de verre à fleur prise', 34, 'bohème', 'rare', 'fleur', ['fleur', 'fleur_jaune', 'fleur_blanche'], (.052, .064, .052), .26)
def _(p):
    p.tour([(0, .008), (.0120, .008), (.0145, .013), (.0125, .017), (0, .017)], 'laiton', 26); p.boule(.0255, (0, 0, .0380), 'verre', 26, 16)
    for i in range(8): a = 2 * pi * i / 8; p.feuille((.002 * cos(a), .002 * sin(a), .033), (cos(a), sin(a), .55), .0150, .0090, 'fleur', 'coeur', .2, nu=2, nv=3)
    p.boule(.0045, (0, 0, .0365), 'fleur_jaune', 10, 7); [p.feuille((0, 0, .026), (cos(a), sin(a), .35), .0150, .0070, 'feuille', 'coeur', .2, nu=2, nv=3) for a in (.4, 2.5, 4.6)]; p.tube([(0, 0, .017), (0, 0, .034)], .0010, 'feuille', 5)


@pommeau('pommeau_robinet', 'Pommeau en croisillon de robinet', 18, 'brocante', 'peu commun', 'laiton', ['laiton', 'chrome', 'cuivre'], (.075, .052, .075), .22)
def _(p):
    p.tour([(0, .008), (.0105, .008), (.0120, .012), (.0090, .018), (.0090, .026), (.0145, .031), (.0145, .043), (.0110, .048), (0, .048)], 'laiton', 24); p.tour([(.0100, .0475), (.0094, .0510), (0, .0518)], 'email', 22); p.boite((.0085, .0020, .0008), (0, 0, .0519), 'vinyl_rouge', 0)
    for i in range(4):
        with p.en(R('Z', 90 * i + 45), T(0, 0, .037), R('Y', 90)): p.tour([(0, .010), (.0052, .010), (.0044, .020), (.0068, .029), (.0076, .033), (.0050, .037), (0, .0378)], 'laiton', 14)


@pommeau('pommeau_cuir', 'Pommeau cousu et son soufflet', 26, 'grande route', 'peu commun', 'cuir', ['cuir', 'skai', 'cuir_blanc', 'velours', 'ras'], (.11, .15, .11), .2)
def _(p):
    q = lambda u, v: (.052 - .038 * v ** .75) * (1 + .07 * cos(14 * pi * u) * (1 - v * .6)) + .0028 * sin(5 * pi * v)
    p.nappe(lambda u, v: (q(u, v) * cos(2 * pi * u), q(u, v) * sin(2 * pi * u), .004 + .092 * v), 42, 16, 'cuir'); p.tour([(.050, 0), (.055, 0), (.055, .006), (.048, .008)], 'chrome', 32)
    p.tour([(.0120, .092), (.0150, .096), (.0120, .101)], 'chrome', 22); p.tour([(0, .098), (.0125, .099), (.0185, .108), (.0225, .120), (.0215, .134), (.0150, .144), (0, .147)], 'cuir', 26)
    for i in range(4): a = pi / 2 * i + .4; p.couture([(k * 1.02 * cos(a), k * 1.02 * sin(a), z) for k, z in ((.0185, .108), (.0225, .120), (.0215, .134), (.0150, .1435), (.004, .1475))], 'creme', .0007, .0048)


@pommeau('pommeau_champignon', 'Pommeau champignon émaillé', 16, 'souvenir', 'peu commun', 'rouge', ['rouge', 'bois_clair', 'bleu', 'ocre'], (.056, .066, .056))
def _(p):
    p.tour([(0, .008), (.0115, .008), (.0130, .014), (.0105, .026), (.0098, .038), (0, .040)], 'os', 26); p.tour([(.0098, .0365), (.0240, .0350)] + rond([(.0275, .0385), (.0265, .0470), (.0200, .0580), (.0100, .0645), (0, .0660)], 4), 'rouge', 36)
    for i, (q, z, a, b) in enumerate([(0, .0660, 0, 0)] + [(.0185, .0592, 20 + 72 * k, 38) for k in range(5)] + [(.0262, .0480, 56 + 72 * k, 74) for k in range(5)]):
        with p.en(R('Z', a), T(q, 0, z), R('Y', b)): p.boule(.0036 - .0008 * (i % 3 == 1), (0, 0, 0), 'vinyl_blanc', 10, 5, (1, 1, .25))


@pommeau('pommeau_de', 'Pommeau en dé à jouer', 15, 'route', 'commun', 'vinyl_blanc', ['vinyl_blanc', 'vinyl_rouge', 'noir', 'vinyl_vert'], (.038, .050, .038))
def _(p):
    p.boite((.037, .037, .037), (0, 0, .0305), 'vinyl_blanc', .005, 3); P = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)]}
    for k, M_ in ((5, Matrix()), (3, R('X', 90)), (4, R('X', -90)), (1, R('Y', 90)), (2, R('Y', -90))):
        with p.en(T(0, 0, .0305), M_): [p.cyl(.0033, .0010, (x * .0095, y * .0095, .0185), 'noir', 12) for x, y in P[k]]


@pommeau('pommeau_bouchon', 'Pommeau taillé dans un bouchon', 6, 'campagne', 'commun', 'liege', ['liege', 'bois_clair'], (.032, .062, .032), .05)
def _(p): p.tour([(0, .008), (.0125, .008), (.0135, .011), (.0135, .036), (.0155, .040), (.0158, .056), (.0140, .061), (0, .062)], 'liege', 34); p.tube([(.0137 * cos(2 * pi * k / 14), .0137 * sin(2 * pi * k / 14), .020 + .001 * k / 3) for k in range(42)], .0008, 'cuivre', 4)


@volant('volant_tracteur', 'Volant de tracteur', .45, 60, 'années 30', 'rare', 'noir', ['noir', 'creme', 'rouge', 'vert'], 4.2, .12, z=.052, br=((30, 150, 270), 'acier'))
def _(p, R0):
    r = .0150; G = R0 - r; g = p.rnd; jante(p, G, r, 'noir', .052, 72, 10, 36, .0026)
    # bakélite fendue par le soleil : lignes brisées en travers de la jante
    for i in range(30):
        a = 2 * pi * (i + g.uniform(-.3, .3)) / 30; b0 = g.uniform(.2, 1.2); L = g.uniform(.9, 2.2); p.tube([((G + r * 1.012 * cos(b)) * cos(a + d), (G + r * 1.012 * cos(b)) * sin(a + d), .052 + r * 1.012 * sin(b)) for b, d in ((b0 + L * k / 5, .010 * sin(k * 2.3 + i) + .004 * k) for k in range(6))], [.0002, .0006, .0007, .0006, .0005, .0002], 'os', 3)
    for a in (30, 150, 270):
        branche(p, a, G - r * .5, .040, .026, .020, .050, 'acier', .0060)
        with p.en(R('Z', a)): p.tube([(.040 + (G - .055) * t, 0, .0255 + .028 * (3 * t * t - 2 * t ** 3)) for t in (k / 8 for k in range(9))], .0036, 'acier', 6); p.boite((.030, .034, .012), (G - r * .8, 0, .050), 'noir', .003, 2)
    p.tour([(0, 0), (.036, 0), (.038, .004), (.038, .020), (.030, .028), (.030, .036), (0, .036)], 'fonte', 28); p.cyl(.0165, .012, (0, 0, .041), 'acier', 6, b=.0015); p.cyl(.0085, .010, (0, 0, .050), 'rouille', 14, b=.001)


construit('conduite', 'Volants et pommeaux')
