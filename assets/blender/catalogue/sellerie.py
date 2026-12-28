"""Famille sellerie : sièges et banquettes à monter dans tous les véhicules. Avant vers +Y, posés sur le plancher."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

ETOFFES = ['cuir', 'skai', 'velours', 'ras', 'tissu', 'tweed', 'carreaux', 'fleuri', 'toile', 'jute']


# creux de l'assise, relevé sur les modèles : hauteur au milieu, recul du dossier 18 cm plus haut. Le véhicule y assied son occupant.
CREUX = {'banquette_avant': (0.294, 0.267), 'banquette_capitonnee': (0.284, 0.237), 'banquette_rayures': (0.291, 0.268), 'siege_baquet': (0.189, 0.232), 'siege_billes': (0.313, 0.242), 'siege_capitonne': (0.316, 0.237), 'siege_deux_tons': (0.312, 0.27), 'siege_harnais': (0.193, 0.252), 'siege_haut_70': (0.314, 0.239), 'siege_lattes': (0.265, 0.208), 'siege_mouton': (0.325, 0.248), 'siege_plisse': (0.311, 0.249), 'siege_rotin': (0.269, 0.214), 'siege_routier': (0.365, 0.229), 'siege_toile_tubes': (0.21, 0.227), 'siege_tracteur': (0.252, 0.18)}


def creux(o):
    LEGERS[o.cle] = 1400 if 'banquette' in o.cle else 900  # le pick-up d'origine compte 911 triangles par place à ce niveau
    return (0, -CREUX[o.cle][1], CREUX[o.cle][0])


def fil(P, n=8):
    """Profil (y, z) lissé, paramétré par sa longueur : rend le point et la normale côté passager."""
    C = courbe([(0, y, z) for y, z in P], n); L = [0]
    for a, b in zip(C, C[1:]): L.append(L[-1] + (b - a).length)
    def f(t):
        s = max(0, min(1, t)) * L[-1]; i = next((k for k in range(1, len(L)) if L[k] >= s - 1e-9), len(L) - 1); a, b = C[i - 1], C[i]; d = (b - a).normalized(); return a.lerp(b, (s - L[i - 1]) / max(1e-9, L[i] - L[i - 1])), Vector((0, d[2], -d[1]))
    f.long = L[-1]; return f


def coin(t, long, w, r=.055, bas=.030):
    """Retrait de largeur qui arrondit les coins du haut et, plus discrètement, ceux de l'avant."""
    k = lambda q, c: c * (1 - math.sqrt(max(0, 1 - max(0, 1 - q / c) ** 2))); return 1 - 2 * (k((1 - t) * long, r) + k(t * long, bas)) / w


def garni(p, P, w, m, ep=.05, relief=None, bord=.030, aile=0, large=None, nu=26, nv=30, dos=None, passe=None, t0=0, t1=1):
    """Coussin suivant un profil : bords ronds, joues relevées (`aile`), relief piqué. P va de l'avant de l'assise au haut du dossier."""
    f = fil(P); lg = large or (lambda t: 1); large = lambda t: lg(t) * coin((t - t0) / (t1 - t0), f.long * (t1 - t0), w); H = f.long * (t1 - t0)
    def pt(u, v):
        x = 1 - 2 * u; t = t0 + (t1 - t0) * v; q, n = f(t); W = w / 2 * large(t); e = min(1, (1 - abs(x)) * W / bord); g = min(1, min(v, 1 - v) * H / bord); r = math.sqrt(max(0, 1 - (1 - e) ** 2)) * math.sqrt(max(0, 1 - (1 - g) ** 2))
        h = (ep + aile * abs(x) ** 3.2 + (relief(x * W, (t - t0) * f.long) if relief else 0)) * r; return (x * W, q[1] + n[1] * h, q[2] + n[2] * h)
    # mailles resserrées près des bords, pour garder un arrondi net
    s = lambda k, d: d * (k / .16) if k < .16 else 1 - d * ((1 - k) / .16) if k > .84 else d + (1 - 2 * d) * (k - .16) / .68
    du, dv = min(.3, bord / w * 2.1), min(.3, bord / H * 1.1); p.nappe(lambda u, v: pt(s(u, du), s(v, dv)), nu, nv, m)
    if dos:  # envers lisse
        def ar(u, v): x = 2 * u - 1; t = t0 + (t1 - t0) * v; q, n = f(t); return (x * w / 2 * large(t), q[1] - n[1] * .012 * (1 - x ** 4), q[2] - n[2] * .012 * (1 - x ** 4))
        p.nappe(ar, 10, 16, dos)
    if passe: p.tube([pt(du * .30, s(i / 22, dv)) for i in range(1, 22)] + [pt(1 - du * .30, s(1 - i / 22, dv)) for i in range(1, 22)], .0036, passe, 5, ferme=True)
    return f


def plis(pas, h=.012, long=True, marge=None): return lambda x, s: h * (abs(cos(pi * (x if long else s) / pas)) ** .55 - 1) * (1 if not marge or abs(x) < marge else 0)
def losanges(pas, h=.016): return lambda x, s: h * (abs(sin(pi * (x + s) / pas) * sin(pi * (x - s) / pas)) ** .42 - 1)


def pieds(p, w=.40, d=.40, z=.10, m='acier', y=0):
    """Deux glissières boulonnées et leur barre de réglage."""
    for k in (-1, 1):
        p.boite((.030, d, .012), (k * w / 2, y, .006), m, .001); p.boite((.020, d * .92, .010), (k * w / 2, y, .017), 'alu', .001); [p.boite((.024, .030, z - .016), (k * w / 2, y + j * d * .34, z / 2 + .008), m, .002) for j in (-1, 1)]; p.vis([(k * w / 2, y + j * d * .46, .014) for j in (-1, 1)], 'acier', .007, 'Z', .005)
    p.lisse([(-w / 2, y + d * .42, .022), (-w * .3, y + d * .56, .026), (w * .3, y + d * .56, .026), (w / 2, y + d * .42, .022)], .004, 'chrome', 6, 4)


def tetiere(p, c, w=.25, h=.17, m='cuir', incl=12, tige=.09):
    with p.en(T(*c), R('X', incl)): [p.cyl(.0055, tige + .04, (k * w * .27, 0, -tige / 2), 'chrome', 10) for k in (-1, 1)]; p.coussin((w, .085, h), (0, 0, h / 2), m, .035, .012, (6, 5), m, .3)


def socle(p, m='noir'): p.coussin((.44, .42, .10), (0, .02, .175), m, .03, .004, (4, 4))
def bandeau(p, w, m, z=.140, h=.115): p.nappe(lambda u, v: ((1 - 2 * u) * w, .268 - .004 * (2 * v - 1) ** 2, z + h * v), 6, 3, m, ep=.02)


BAS = [(.245, .235), (.225, .285), (.12, .292), (-.02, .268), (-.13, .262), (-.195, .300), (-.225, .40), (-.255, .55), (-.300, .72)]


@fiche('siege_plisse', 'Siège à tuyaux piqués', (.50, .82, .60), 13, 62, 'années 60', 'commun', (), 'skai', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .38, .40, .13); socle(p); garni(p, BAS, .50, 'skai', .060, plis(.0445, .013, True, .18), .040, .012, nu=46, nv=22, dos='noir', passe='cuir_blanc'); bandeau(p, .243, 'skai')
    p.lisse([(.258, .0, .21), (.272, -.06, .235), (.274, -.13, .275)], .006, 'chrome', 6, 4); p.boule(.011, (.274, -.135, .279), 'noir', 10, 7)


@fiche('siege_haut_70', 'Siège à haut dossier, gros boudins', (.52, 1.06, .62), 15, 78, 'années 70', 'peu commun', (), 'velours', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .38, .40, .13); socle(p); P = BAS[:-1] + [(-.290, .70), (-.315, .84), (-.318, .985)]
    garni(p, P, .52, 'velours', .060, plis(.098, .024, False), .045, .016, lambda t: 1 - .30 * max(0, min(1, (t - .76) / .16)) ** 1.6, 22, 60, dos='velours'); bandeau(p, .250, 'velours')


@fiche('siege_capitonne', 'Fauteuil de conduite capitonné', (.56, .94, .64), 19, 120, 'grande route', 'rare', (), 'cuir', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .40, .42, .13); socle(p, 'noyer'); P = BAS[:-1] + [(-.292, .69), (-.330, .85)]; pas = .118
    f = garni(p, P, .54, 'cuir', .066, losanges(pas, .020), .045, .018, lambda t: 1 - .10 * max(0, (t - .85) / .15) ** 2, 50, 58, dos='cuir')
    for i in range(-4, 16):
        for j in range(-8, 12):  # un bouton au creux de chaque losange
            x, s = (i + j) * pas / 2, (i - j) * pas / 2
            if abs(x) < .215 and .09 < s < f.long - .09: q, n = f(s / f.long); p.boule(.0085, (x, q[1] + n[1] * .049, q[2] + n[2] * .049), 'cuir', 8, 5)
    for k in (-1, 1): p.coussin((.060, .34, .055), (k * .285, .01, .455), 'cuir', .022, .006, (3, 6), 'cuir'); p.lisse([(k * .285, .14, .43), (k * .285, .13, .30), (k * .262, .06, .17)], .010, 'laiton', 8, 5); p.lisse([(k * .285, -.13, .43), (k * .280, -.15, .33), (k * .262, -.10, .17)], .010, 'laiton', 8, 5)
    bandeau(p, .262, 'cuir'); [p.cyl(.006, .004, (-.235 + .0427 * i, .270, .150), 'laiton', 8, 'Y', b=.0015) for i in range(12)]


@fiche('siege_baquet', 'Baquet à coque peinte', (.50, .88, .58), 9, 95, 'course d’autrefois', 'peu commun', (), 'cuir', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .36, .36, .15); P = [(.250, .200), (.20, .235), (.05, .215), (-.10, .190), (-.180, .225), (-.225, .34), (-.262, .52), (-.300, .70), (-.325, .80)]; f = fil(P)
    def coque(u, v):
        x = 1 - 2 * u; q, n = f(v); a = .118 * abs(x) ** 3 * (.55 + .45 * sin(pi * min(1, v * 1.35))) * (1 - .75 * max(0, (v - .72) / .28)); W = .250 * (1 - .24 * max(0, (v - .62) / .38) ** 1.7) * coin(v, f.long, .40, .12, .06); return (x * W, q[1] + n[1] * a, q[2] + n[2] * a)
    p.nappe(coque, 22, 26, 'vert', ep=.008); K = [coque(0, i / 24) for i in range(25)] + [coque(i / 8, 1) for i in range(1, 8)] + [coque(1, 1 - i / 24) for i in range(25)] + [coque(1 - i / 8, 0) for i in range(1, 8)]; p.tube(K, .0075, 'noir', 7, ferme=True)
    garni(p, P, .385, 'cuir', .034, plis(.0385, .010), .026, .022, lambda t: 1 - .20 * max(0, (t - .62) / .38) ** 1.7, 42, 20, t0=.05, t1=.93)


@fiche('siege_harnais', 'Baquet moderne à harnais', (.54, .98, .60), 11, 140, 'sport', 'épique', (), 'ras', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .38, .38, .16); P = [(.260, .215), (.20, .255), (.05, .228), (-.10, .200), (-.180, .230), (-.225, .34), (-.262, .52), (-.300, .72), (-.318, .93)]; f = fil(P); lar = lambda t: 1 - .34 * max(0, min(1, (t - .80) / .12)) ** 1.5
    def coque(u, v): x = 1 - 2 * u; q, n = f(v); a = .150 * abs(x) ** 3.4 * (.62 + .38 * math.exp(-((v - .58) / .16) ** 2)) * (1 - .55 * max(0, (v - .78) / .22)) - .006; W = .262 * lar(v) * coin(v, f.long, .40, .07, .06); return (x * W, q[1] + n[1] * a, q[2] + n[2] * a)
    p.nappe(coque, 22, 28, 'noir', ep=.010); garni(p, P, .46, 'ras', .030, plis(.060, .007, False), .024, .085, lar, 26, 52, t0=.03, t1=.97)
    def sur(x, t, h): q, n = f(t); return (x, q[1] + n[1] * h, q[2] + n[2] * h)  # point à h au-dessus de la coque
    def sangle(P_, l=.046):  # ruban à plat sur le garnissage, un peu vrillé
        C = courbe(P_, 4); N = len(C) - 1
        def g(u, v):
            i = round(v * N); d = (C[min(N, i + 1)] - C[max(0, i - 1)]).normalized(); n = Vector((0, .75, .66)) if abs(d.x) > .6 else Vector((0, -d.z, d.y)) * (-1 if d.z > 0 else 1); c = d.cross(n).normalized(); return tuple(C[i] + c * (u - .5) * l)
        p.nappe(g, 1, N, 'rouge', ep=.0022); return C
    tb = .235; bo = sur(0, tb, .052)
    for k in (-1, 1):
        # épaules : sortent des fentes du dossier, descendent en se resserrant jusqu'à la boucle
        C = sangle([sur(k * .088, .835, -.004), sur(k * .088, .822, .034), sur(k * .087, .78, .043), sur(k * .080, .66, .043), sur(k * .070, .54, .043), sur(k * .058, .44, .046), sur(k * .044, .36, .054), sur(k * .030, .29, .054), sur(k * .016, tb + .012, .051)])
        q, n = f(.832); p.boite((.074, .020, .030), (k * .088, q[1] + n[1] * .031, q[2] + n[2] * .031), 'noir', .005, 2)
        q, n = f(.62); p.boite((.058, .008, .034), (k * .077, q[1] + n[1] * .047, q[2] + n[2] * .047), 'chrome', .002); p.boite((.050, .012, .010), (k * .077, q[1] + n[1] * .050, q[2] + n[2] * .050), 'noir', .002)
        # ventrales : passent sous la joue, au creux de l'assise
        sangle([sur(k * .222, .345, .060), sur(k * .200, .335, .100), sur(k * .150, .310, .072), sur(k * .090, .275, .056), sur(k * .022, tb, .051)], .042); q = sur(k * .105, .283, .061); p.boite((.030, .036, .008), q, 'chrome', .002)
    sangle([sur(0, .045, .030), sur(0, .075, .040), sur(0, .15, .044), sur(0, tb - .012, .050)], .040)
    p.cyl(.032, .016, bo, 'alu', 22, b=.003); p.cyl(.020, .006, (bo[0], bo[1], bo[2] + .010), 'noir', 16, b=.002); p.boite((.012, .044, .006), (0, bo[1], bo[2] + .014), 'rouge', .002)


@fiche('siege_routier', 'Siège suspendu de routier', (.60, 1.24, .62), 34, 160, 'grande route', 'rare', (), 'tweed', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); p.boite((.44, .44, .020), (0, 0, .010), 'acier', .003); [p.vis([(k * .195, j * .195, .022) for j in (-1, 1)], 'acier', .009, 'Z', .008) for k in (-1, 1)]
    p.tour([(.150, .020)] + [(.165 if i % 2 else .135, .030 + .018 * i) for i in range(9)] + [(.150, .190)], 'caoutchouc', 28); p.boite((.44, .42, .030), (0, 0, .200), 'noir', .004); p.boite((.40, .40, .07), (0, .02, .245), 'noir', .01); P = [(y, z + .035) for y, z in BAS[:-1]] + [(-.292, .76), (-.318, .90)]
    garni(p, P, .52, 'tweed', .070, lambda x, s: (.010 * (abs(cos(pi * s / .115)) ** .5 - 1) if abs(x) < .16 else 0) - .012 * math.exp(-((abs(x) - .165) / .010) ** 2), .045, .030, None, 40, 40, dos='noir'); tetiere(p, (0, -.320, 1.00), .30, .19, 'tweed', 7, .11)
    for k in (-1, 1):
        with p.en(T(k * .285, -.235, .56)): p.cyl(.030, .055, (-k * .012, 0, 0), 'noir', 16, 'X', b=.004); p.coussin((.055, .34, .050), (0, .165, .012), 'tweed', .020, .004, (3, 6), 'noir')
    p.boite((.050, .20, .075), (.262, .06, .245), 'noir', .008, 2); [p.cyl(.016, .018, (.292, .11 - .05 * i, .250), 'plastique', 14, 'X', b=.003) for i in range(3)]


@fiche('siege_mouton', 'Siège à housse en mouton', (.54, .96, .62), 15, 88, 'caravane', 'peu commun', ('montagne', 'haute', 'toundra'), 'laine_blanche', ['laine_blanche', 'eponge', 'peluche', 'laine'], seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .38, .40, .13); socle(p); P = BAS[:-1] + [(-.292, .69), (-.325, .86)]; g = p.rnd; A = [(g.uniform(40, 95), g.uniform(-95, 95), g.random() * 6.28) for _ in range(9)]
    poil = lambda x, s: .0032 * sum(sin(a * x + b * s + c) for a, b, c in A) / 2 - .010 * math.exp(-((s - .47) / .018) ** 2)
    garni(p, P, .535, 'laine_blanche', .068, poil, .050, .018, lambda t: 1 - .13 * max(0, (t - .82) / .18) ** 2 + .012 * sin(31 * t), 44, 62, dos='laine_blanche'); bandeau(p, .240, 'skai')


@fiche('siege_billes', 'Siège à housse en billes de bois', (.50, .86, .60), 15, 70, 'grande route', 'peu commun', ('mediterranee', 'plaine', 'dunes'), 'bois_clair', ['bois_clair', 'noyer'], seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .38, .40, .13); socle(p); P = BAS[:-1] + [(-.305, .75)]; f = garni(p, P, .50, 'skai', .055, None, .040, .010, nu=16, nv=20, dos='noir', passe='noir'); nl, nc = 25, 9; bandeau(p, .243, 'skai')
    for j in range(nl):
        t = .10 + .84 * j / (nl - 1); q, n = f(t)
        for i in range(nc): p.boule(.0150, (-.165 + .33 * i / (nc - 1), q[1] + n[1] * .064, q[2] + n[2] * .064), 'bois_clair' if (i + j) % 6 else 'noyer', 6, 4, (1.12, 1, .92))


@fiche('siege_lattes', 'Siège en lattes et sangles de cuir', (.50, .82, .60), 10, 84, 'atelier', 'peu commun', ('foret', 'bocage', 'montagne'), 'bois_clair', ['bois_clair', 'noyer', 'vieux_bois', 'vert', 'creme'], seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .36, .38, .13); P = [(.262, .235), (.215, .272), (.09, .262), (-.06, .240), (-.150, .240), (-.205, .285), (-.235, .40), (-.270, .56), (-.318, .76)]; f = fil(P); n = 17
    for k in (-1, 1): p.tube([(k * .185, q[1] - m[1] * .016, q[2] - m[2] * .016) for q, m in (f(i / 18) for i in range(19))], .013, 'noir', 8); p.boite((.026, .30, .024), (k * .18, .02, .205), 'noir', .003); [p.boite((.022, .022, .095), (k * .18, y, .160), 'noir', .002) for y in (-.09, .13)]
    for i in range(n):
        q, m = f(.02 + .96 * i / (n - 1))
        with p.en(T(0, q[1], q[2]), R('X', -math.degrees(math.atan2(m[1], m[2])))): p.boite((.485, .040, .014), (0, 0, 0), 'bois_clair', .004, 2, 0); p.vis([(k * .185, 0, .0075) for k in (-1, 1)], 'laiton', .0055, 'Z', .003)
    garni(p, P, .40, 'cuir', .026, plis(.10, .006, False), .020, .004, None, 14, 34, dos='cuir', passe='cuir', t0=.06, t1=.44)
    for x in (-.11, .11): p.nappe(lambda u, v, x=x: (lambda r: (x + (.5 - u) * .032, r[0][1] + r[1][1] * .0125, r[0][2] + r[1][2] * .0125))(f(.50 + .48 * v)), 1, 14, 'cuir', ep=.0035)


@fiche('siege_tracteur', 'Siège de tôle sur ressort', (.46, .42, .50), 9, 58, 'campagne', 'peu commun', ('bocage', 'plaine', 'delta'), 'rouge', ['rouge', 'vert', 'bleu', 'ocre', 'noir', 'creme'], seat=True)
def _(p, o):
    o.monte('siege', creux(o)); p.boite((.30, .30, .014), (0, -.05, .007), 'fonte', .003); [p.vis([(k * .12, y, .015) for y in (-.16, .06)], 'acier', .009, 'Z', .008) for k in (-1, 1)]
    p.lisse([(0, -.14, .02), (0, -.17, .06), (0, -.13, .13), (0, .02, .19), (0, .045, .255)], .016, 'fonte', 8, 6); p.ressort(.034, .16, 5, .0060, (0, .045, .050), 'acier', 12); p.cyl(.042, .070, (0, .045, .035), 'fonte', 18); p.cyl(.042, .012, (0, .045, .212), 'fonte', 18); p.cyl(.020, .04, (0, .045, .232), 'fonte', 12)
    def tole(u, v):
        a = 2 * pi * u; r = v; x, y = r * cos(a), r * sin(a); av, ar = max(0, y), max(0, -y); z = .285 - .030 * (1 - r ** 2) + .115 * ar ** 2.6 * r + .045 * abs(x) ** 3 - .030 * av ** 3 + .014 * av * math.exp(-(x / .16) ** 2) * r
        for k in (-1, 1): z -= .018 * math.exp(-((x - k * .42) / .30) ** 2 - ((y - .05) / .42) ** 2)
        return (.225 * x * (1 - .10 * av), .215 * y - .035 * ar ** 3, z)
    p.nappe(tole, 36, 12, 'rouge', ep=.004); p.tube([tole(i / 40, 1) for i in range(40)], .0065, 'rouge', 7, ferme=True)
    for r, n in ((.36, 6), (.60, 12), (.82, 18)):  # perçages
        for i in range(n):
            a = i / n + (.5 / n if n == 12 else 0); q = Vector(tole(a, r)); N = (Vector(tole(a + .01, r)) - q).cross(Vector(tole(a, r + .02)) - q).normalized(); N = N if N[2] > 0 else -N
            with p.en(T(*(q + N * .0022)), N.to_track_quat('Z', 'Y').to_matrix().to_4x4()): p.cyl(.0095, .0030, (0, 0, 0), 'noir', 10)


@fiche('siege_toile_tubes', 'Siège en toile tendue sur tubes', (.50, .82, .60), 6, 40, 'campagne', 'commun', ('bocage', 'plaine', 'mediterranee'), 'toile', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); P = [(.250, .255), (.20, .262), (.05, .232), (-.09, .215), (-.165, .245), (-.212, .36), (-.262, .56), (-.312, .77)]; f = fil(P); tb = lambda k: [(k * .232, y, z + .010) for y, z in ((.262, .262), (.12, .268), (-.06, .262), (-.155, .275), (-.205, .36), (-.255, .56), (-.300, .75))]
    p.lisse(tb(-1) + [(-.19, -.318, .800), (0, -.324, .806), (.19, -.318, .800)] + tb(1)[::-1] + [(.19, .285, .250), (0, .288, .248), (-.19, .285, .250)], .0125, 'creme', 9, 5, ferme=True)
    for k in (-1, 1): p.lisse([(k * .232, .20, .270), (k * .236, .19, .12), (k * .232, .17, .013), (k * .230, 0, .012), (k * .232, -.17, .013), (k * .236, -.16, .13), (k * .232, -.12, .268)], .0115, 'creme', 8, 5)
    p.tube([(-.23, 0, .013), (.23, 0, .013)], .010, 'creme', 8)
    def toile(u, v): x = 1 - 2 * u; q, n = f(.03 + .94 * v); c = .026 * (1 - x * x) * max(0, sin(pi * v)) ** .5 - .004; return (x * .224, q[1] - n[1] * c, q[2] - n[2] * c)
    p.nappe(toile, 16, 30, 'toile', ep=.004)
    for k in (-1, 1):  # tendeurs de caoutchouc
        for i in range(13): q, n = f(.08 + .82 * i / 12); p.tube([(k * .212, q[1] + n[1] * .003, q[2] + n[2] * .003), (k * .240, q[1] + n[1] * .012, q[2] + n[2] * .012)], .0042, 'caoutchouc', 5)


@fiche('siege_rotin', 'Siège en rotin et coussin', (.54, .88, .60), 7, 96, 'bohème', 'rare', ('delta', 'plages', 'mediterranee'), 'fleuri', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .36, .36, .14, 'noyer'); P = [(.250, .235), (.20, .245), (.04, .225), (-.10, .215), (-.180, .255), (-.222, .38), (-.262, .56), (-.300, .74), (-.315, .84)]; f = fil(P); lar = lambda v: coin(v, f.long, .516, .235, .05)
    def coque(u, v): x = 1 - 2 * u; q, n = f(v); a = .085 * abs(x) ** 2.4 * sin(pi * min(1, .18 + v * .85)); return (x * .258 * lar(v), q[1] + n[1] * a, q[2] + n[2] * a)
    p.nappe(lambda u, v: coque(u, .72 * v / .6 if v < .6 else .72 + .28 * sin(pi / 2 * (v - .6) / .4)), 18, 30, 'rotin', ep=.009); S = [i / 14 * .72 for i in range(14)] + [.72 + .28 * sin(pi / 2 * i / 10) for i in range(10)] + [.9985]; K = [coque(0, v) for v in S] + [coque(1, v) for v in S[::-1]] + [coque(1 - i / 8, 0) for i in range(1, 8)]
    p.tube(K, .0125, 'bois_clair', 8, ferme=True); [p.tube([tuple(Vector(coque(.5 + k * .28, v / 14)) - f(v / 14)[1] * .014) for v in range(15)], .009, 'rotin', 7) for k in (-1, 0, 1)]
    p.boite((.34, .34, .020), (0, .02, .180), 'noyer', .003); [p.cyl(.012, .06, (k * .13, y, .150), 'noyer', 8) for k in (-1, 1) for y in (-.10, .14)]; [p.boite((.37, .024, .018), (0, y, .135), 'noyer', .003) for y in (-.10, .14)]; p.boite((.30, .05, .05), (0, .02, .205), 'noyer', .004)
    garni(p, P, .40, 'fleuri', .052, None, .038, .004, None, 18, 16, dos='fleuri', passe='creme_tissu', t0=.05, t1=.44); garni(p, P, .34, 'fleuri', .046, None, .038, .004, lambda t: 1 - .25 * max(0, (t - .78) / .2), 16, 18, dos='fleuri', passe='creme_tissu', t0=.52, t1=.88)


@fiche('siege_deux_tons', 'Siège bas à deux tons', (.52, .74, .60), 12, 54, 'années 50', 'commun', ('plaine', 'canyon', 'plages'), 'skai', ETOFFES, seat=True)
def _(p, o):
    o.monte('siege', creux(o)); pieds(p, .38, .40, .13); socle(p); P = BAS[:-1] + [(-.268, .63)]
    garni(p, P, .52, lambda u, v: 'cuir_blanc' if .24 < u < .76 else 'skai', .062, lambda x, s: -.011 * math.exp(-((abs(x) - .137) / .008) ** 2) + (.007 * (abs(cos(pi * s / .060)) ** .5 - 1) if abs(x) < .125 else 0), .044, .008, lambda t: 1 - .10 * max(0, (t - .84) / .16) ** 2, 50, 44, dos='skai'); bandeau(p, .252, 'skai')
    for k in (-1, 1): p.tube([(k * .258, .24, .205), (k * .260, 0, .20), (k * .258, -.16, .225)], .0055, 'chrome', 6)


def longue(nom, titre, val, m, relief, passe, hauteur=.76, rare='commun', style='années 60', deux=None, nu=70, nv=26, boutons=0):
    @fiche(nom, titre, (1.24, hauteur, .62), 28, val, style, rare, (), m, ETOFFES, seat=True)
    def _(p, o):
        o.monte('banquette', creux(o)); w = 1.24
        for x in (-.50, .50): p.boite((.030, .40, .012), (x, 0, .006), 'acier', .001); p.boite((.020, .37, .010), (x, 0, .017), 'alu', .001); [p.boite((.024, .030, .115), (x, y, .072), 'acier', .002) for y in (-.13, .13)]
        p.boite((1.12, .42, .085), (0, .02, .170), 'noir', .015, 2); P = BAS[:-1] + ([(-.270, .64)] if hauteur < .8 else [(-.292, .69), (-.318, .80)])
        f = garni(p, P, w, deux or m, .062, relief, .044, 0, None, nu, nv, dos=m, passe=passe); p.nappe(lambda u, v: ((1 - 2 * u) * (w / 2 - .012), .268, .140 + .115 * v), 8, 3, m, ep=.02)
        for i in range(-10, 18):
            for j in range(-14, 14):
                x, s = (i + j) * .0825, (i - j) * .0825
                if boutons and abs(x) < .56 and .10 < s < f.long - .08: q, n = f(s / f.long); p.boule(.0095, (x, q[1] + n[1] * .042, q[2] + n[2] * .042), m, 6, 4)


longue('banquette_avant', 'Banquette avant à tuyaux', 90, 'skai', plis(.0825, .012, True, .60), 'cuir_blanc')
longue('banquette_capitonnee', 'Banquette capitonnée de salon roulant', 165, 'cuir', losanges(.165, .022), None, .88, 'épique', 'grande route', None, 78, 40, 1)
longue('banquette_rayures', 'Banquette à bandes contrastées', 98, 'tissu', lambda x, s: -.010 * math.exp(-((abs(abs(x) - .31) - .13) / .008) ** 2), 'orange_tissu', .76, 'peu commun', 'années 70', lambda u, v: 'orange_tissu' if abs(abs((1 - 2 * u) * .62) - .31) < .065 else ('velours_vert' if abs(abs((1 - 2 * u) * .62) - .31) < .13 else 'tissu'), 76, 20)

construit('sellerie', 'Sièges et banquettes de véhicule')
