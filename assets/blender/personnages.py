"""Corps burlesques articulés. Lancer : blender -b -P assets/blender/personnages.py
Chaque nœud est exporté à sa place dans la pose debout (1,75 m, regard vers +Y) : sa translation est donc le point d'articulation."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils2 import *

vide()
COU = 1.42
PIVOT = {
    'bassin': (0, 0, .84), 'torse': (0, 0, .95), 'ventre': (0, .03, 1.07), 'tete': (0, 0, COU), 'bras': (.193, 0, 1.325), 'avantbras': (.222, 0, 1.075),
    'mainlibre': (.227, .01, .825), 'cuisse': (.10, 0, .84), 'tibia': (.105, 0, .47), 'pied': (.105, 0, .09),
    'barbe': (0, .10, COU + .075), 'moustache': (0, .137, COU + .098), 'sourcil': (.052, .124, COU + .212), 'cheveux': (0, 0, COU + .17),
    'cravate': (0, .115, COU - .045), 'chapeau': (0, 0, COU + .245), 'oeil': (.075, .06, COU + .40),
}


def pose(p, cle, k=1):
    x, y, z = PIVOT[cle]; p.objet((x * k, y, z))


def lisse(sec, n=3):
    """Catmull-Rom entre sections (z, rx, ry, cx, cy)."""
    s = [tuple(list(q) + [0] * (5 - len(q))) for q in sec]; out = []
    for i in range(len(s) - 1):
        a, b, c, d = s[max(0, i - 1)], s[i], s[i + 1], s[min(len(s) - 1, i + 2)]
        for j in range(n):
            t = j / n; out.append(tuple(.5 * (2 * q + (r - o) * t + (2 * o - 5 * q + 4 * r - e) * t * t + (3 * q - o - 3 * r + e) * t ** 3) for o, q, r, e in zip(a, b, c, d)))
    return out + [s[-1]]


def loft(p, sec, m, seg=14, n=2):
    """Membre à sections elliptiques, décrit de haut en bas ou de bas en haut."""
    s = lisse(sec, n) if n > 1 else [tuple(list(q) + [0] * (5 - len(q))) for q in sec]
    if s[0][0] > s[-1][0]: s = s[::-1]
    vs, fs, ms, us = [], [], [], []
    for z, rx, ry, cx, cy in s: vs += [(cx + rx * cos(2 * pi * k / seg), cy + ry * sin(2 * pi * k / seg), z) for k in range(seg)]
    for i in range(len(s) - 1):
        for k in range(seg):
            q = (k + 1) % seg; fs.append([i * seg + k, i * seg + q, (i + 1) * seg + q, (i + 1) * seg + k])
            zc = (s[i][0] + s[i + 1][0]) / 2; ms.append(m(zc) if callable(m) else m)
            w = 2 * pi * max(s[0][1], .05) / seg; us.append([(k * w, s[i][0]), (k * w + w, s[i][0]), (k * w + w, s[i + 1][0]), (k * w, s[i + 1][0])])
    fs += [list(range(seg))[::-1], [(len(s) - 1) * seg + k for k in range(seg)]]; ms += [ms[0], ms[-1]]; us += [[(vs[a][0], vs[a][1]) for a in f] for f in fs[-2:]]
    p.brut(vs, fs, ms, us)


# ------------------------------------------------------------------ tête
def crane(d, e=1.0):
    """Surface du crâne pour une direction unitaire ; e gonfle la coque."""
    x, y, z = d
    m = 1 - .16 * max(0, -z) ** 1.5 + .05 * max(0, z)
    return Vector((x * .121 * m * e, (y * .126 * m + .012 * max(0, -z)) * e + .004, .17 + z * .158 * e))


def dirc(a, h):
    """Direction : azimut depuis l'avant (droite positive) et hauteur, en degrés."""
    a, h = math.radians(a), math.radians(h); return Vector((sin(a) * cos(h), cos(a) * cos(h), sin(h)))


def coque(p, a0, a1, h0, h1, e, m, nu=16, nv=8, ep=0, bosse=0):
    """Morceau de coque autour du crâne ; h0 et h1 peuvent dépendre de l'azimut."""
    f0 = h0 if callable(h0) else (lambda a: h0); f1 = h1 if callable(h1) else (lambda a: h1)
    def f(u, v):
        a = a1 + (a0 - a1) * u; h = f0(a) + (f1(a) - f0(a)) * v
        return crane(dirc(a, h), e * (1 + bosse * (.5 + .5 * sin(a * .35 + h * .5) * cos(h * .31 - a * .12))))
    p.grille(f, nu, nv, m, ep)


def tete():
    p = Piece('tete', 'peau')
    vs = lambda v: Vector(v)
    p.boule(1, (0, 0, 0), 'peau', 22, 16, f=lambda v: crane(v))
    loft(p, [(-.03, .062, .062, 0, -.005), (.04, .058, .06, 0, -.003), (.09, .065, .07)], 'peau', 14)
    # nez de comédie, joues, oreilles décollées, menton
    p.boule(.034, (0, .147, .138), 'peau', 14, 10, (1.0, 1.12, .92)); p.boule(.021, (0, .13, .175), 'peau', 10, 8, (.75, .9, 1.7))
    for k in (-1, 1):
        p.boule(.016, (k * .025, .135, .131), 'peau', 8, 6); p.boule(.032, (k * .062, .088, .108), 'peau', 10, 8, (1, .85, .85))
        with p.en(T(k * .119, -.008, .165), R('Z', k * -28)):
            p.boule(.041, (k * .014, 0, 0), 'peau', 12, 8, (.32, .75, 1.05)); p.tube([(k * .023, .012 + .02 * cos(a), .036 * sin(a)) for a in [pi * (-.5 + i / 7) * 1.25 + .6 for i in range(8)]], .006, 'peau', 5)
        p.boule(.031, (k * .046, .098, .172), 'email', 14, 10); p.boule(.0145, (k * .043, .1195, .172), 'noir', 10, 6, (1, .75, 1)); p.boule(.0045, (k * .043 + .006, .1305, .178), 'email', 6, 4)
        # paupière tombante
        p.boule(.0335, (k * .046, .097, .172), 'peau', 14, 10, f=lambda v: Vector((v.x, v.y, max(v.z, .30 - .1 * k * v.x))))
    p.boule(.028, (0, .092, .034), 'peau', 10, 8, (1.25, .75, .8))
    # large sourire aux dents du bonheur
    P = [(x, .1165 - 6.2 * x * x + .0, .074 + 7.5 * x * x) for x in [-.052 + .104 * i / 10 for i in range(11)]]
    p.tube(P, [.004 + .0065 * (1 - abs(i / 5 - 1) ** 2) for i in range(11)], 'noir', 6)
    for k in (-1, 1): p.boite((.0125, .006, .012), (k * .0083, .1245, .0785), 'email', .002)
    pose(p, 'tete')


def poils():
    p = Piece('cheveux', 'cheveux'); r = random.Random(5)
    with p.en(T(0, 0, -.17)):
        coque(p, -180, 180, lambda a: 42 - 62 * min(1, max(0, (abs(a) - 48) / 45)) ** .8, 89.9, 1.06, 'cheveux', 28, 6, bosse=.05)
        for i in range(34):  # boucles
            a = (-1) ** i * (62 + r.random() * 118); h = -14 + r.random() * 62; c = crane(dirc(a, h), 1.08); p.boule(.02 + r.random() * .012, c, 'cheveux', 6, 4, (1, 1, .85))
        for i in range(6): c = crane(dirc(-35 + 14 * i, 52 + 6 * (i % 2)), 1.07); p.boule(.021, c, 'cheveux', 7, 5)
    pose(p, 'cheveux')
    p = Piece('barbe', 'cheveux'); o = PIVOT['barbe']
    with p.en(T(0, -o[1], COU - o[2])):
        def b(u, v):
            a = 98 - 196 * u; w = abs(a) / 98
            h = -72 + 74 * v if v < 1 else 2; h = -72 + (74 - 34 * (1 - w) ** .5 * (1 - w * .3)) * v
            q = crane(dirc(a, h), 1.09 + .05 * sin(pi * v)); s = (1 - v) ** 1.2 * (1 - w ** 1.5)
            return (q.x * (1 - .35 * s), q.y + .045 * s + .016 * (1 - w) + .006 * sin(a * .33), q.z - .13 * s + .006 * sin(a * .5 + v * 9))
        p.grille(b, 26, 8, 'cheveux', .02)
    pose(p, 'barbe')
    p = Piece('moustache', 'cheveux')
    for k in (-1, 1): p.tube([(0, .010, .004), (k * .022, .010, .0), (k * .047, -.004, -.010), (k * .072, -.024, -.008), (k * .092, -.036, .012), (k * .096, -.036, .034), (k * .084, -.031, .043)], [.010, .0155, .0145, .0105, .007, .005, .0022], 'cheveux', 8)
    pose(p, 'moustache')
    p = Piece('sourcil', 'cheveux')
    p.tube([(x, -5 * x * x, .009 - 7 * x * x) for x in (-.034, -.024, -.012, 0, .012, .024, .034)], [.004, .0085, .0105, .011, .0105, .0085, .004], 'cheveux', 7)
    for i in range(5): p.tube([(-.022 + .011 * i, 0, .012), (-.026 + .013 * i, .004, .024)], [.005, .001], 'cheveux', 4)
    pose(p, 'sourcil')
    p = Piece('oeil', 'email'); p.boule(.05, (0, 0, 0), 'email', 16, 10); p.boule(.0275, (0, .0315, 0), 'noir', 14, 8, (1, .78, 1)); p.boule(.008, (.010, .0505, .011), 'email', 6, 4); pose(p, 'oeil')


# ------------------------------------------------------------------ chapeaux : pivot au tour de tête
def anneau(p, r0, z, r, m, seg=24, ry=1.05): p.tube([(r0 * cos(2 * pi * i / seg), r0 * ry * sin(2 * pi * i / seg), z) for i in range(seg)], r, m, 7, ferme=True)


def chapeaux():
    p = Piece('chapeau_bonnet', 'chapeau')
    L = [(0, 0, -.02, .134), (0, 0, .06, .136), (0, -.005, .16, .125), (0, -.02, .28, .108), (.01, -.06, .39, .095), (.02, -.15, .455, .085), (.035, -.26, .43, .076), (.05, -.335, .33, .066), (.06, -.37, .20, .056), (.065, -.385, .06, .046), (.065, -.39, -.06, .034)]
    P = lisse([q for q in L], 2)
    n = len(P)
    q0 = Piece('t'); q0.tube([q[:3] for q in P], [q[3] for q in P], 'chapeau', 18)
    ms = ['chapeau'] * len(q0.f)
    for i in range(n - 1):
        for k in range(18): ms[i * 18 + k] = ('creme', 'chapeau', 'chapeau', 'orange', 'chapeau', 'chapeau')[(i + 1) % 6] if i > 3 else 'chapeau'
    p.brut(q0.v, q0.f, ms, q0.uv)
    for i in range(24):  # revers côtelé
        a = 2 * pi * i / 24; x, y = .138 * cos(a), .143 * sin(a); p.tube([(x, y, -.038), (x * 1.05, y * 1.05, -.01), (x * 1.05, y * 1.05, .035), (x * .99, y * .99, .055)], .0195, 'creme', 5, bouts=False)
    r = random.Random(2)
    for i in range(26):
        z = 1 - 2 * (i + .5) / 26; a = i * 2.4; s = math.sqrt(1 - z * z); p.boule(.03 + .008 * r.random(), (.065 + .05 * s * cos(a), -.39 + .05 * s * sin(a), -.12 + .05 * z), 'orange' if i % 3 else 'creme', 6, 4)
    pose(p, 'chapeau')
    p = Piece('chapeau_aquarium', 'chapeau')
    with p.en(T(0, 0, -.075)):
        R0 = .245; prof = [(R0 * sin(math.radians(a)), -R0 * cos(math.radians(a))) for a in range(38, 157, 9)]
        p.tour(prof, 'verre', 28); anneau(p, R0 * sin(math.radians(155)), R0 * .906, .009, 'verre', 20, 1)
        z0 = -R0 * cos(math.radians(38)); r0 = R0 * sin(math.radians(38))
        p.tour([(r0 - .045, z0 - .03), (r0 + .012, z0 - .03), (r0 + .018, z0 - .02), (r0 + .018, z0 + .006), (r0 + .008, z0 + .014), (r0 - .045, z0 + .014), (r0 - .045, z0 - .03)], 'chapeau', 24)
        for i in range(8): p.cyl(.007, .008, ((r0 + .019) * cos(i * pi / 4), (r0 + .019) * sin(i * pi / 4), z0 - .008), 'laiton', 6)
        p.tour([(r0 - .02, z0 + .012), (r0 + .012, z0 + .02), (r0 + .034, z0 + .04), (r0 + .028, z0 + .05), (r0 - .02, z0 + .035)], 'ocre', 22)  # gravier
        r = random.Random(6)
        for i in range(12): a = r.random() * 6.28; p.boule(.008 + r.random() * .006, ((r0 + .012) * cos(a), (r0 + .012) * sin(a), z0 + .043), ('orange', 'creme', 'ocre')[i % 3], 6, 4)
        for a, h in ((2.5, .20), (2.75, .13), (5.4, .17), (3.9, .22)):  # algues
            x, y = .165 * cos(a), .165 * sin(a); p.tube([(x + .012 * sin(i * 1.4) , y + .012 * cos(i * 1.7), z0 + .04 + h * i / 6) for i in range(7)], [.008, .009, .010, .010, .009, .007, .002], 'feuille', 4)
        with p.en(T(.145, .118, .07), R('Z', 129)):  # poisson rouge placide
            p.boule(.032, (0, 0, 0), 'orange', 12, 8, (1.2, .55, .8)); p.grille(lambda u, v: (-.034 - .036 * u, 0, (v - .5) * (.012 + .055 * u)), 3, 2, 'orange', .003)
            p.grille(lambda u, v: (-.018 + .036 * u, 0, .022 + v * .016 * (1 - u * .5)), 3, 1, 'orange', .003)
            for k in (-1, 1): p.boule(.0075, (.022, k * .0135, .006), 'email', 8, 6); p.boule(.004, (.0245, k * .0195, .006), 'noir', 6, 4)
        for i, (x, y, z) in enumerate(((-.15, .10, -.02), (-.145, .108, .035), (-.13, .10, .085), (.12, -.14, .06), (.105, -.13, .12))): p.boule(.009 - .0008 * i, (x, y, z), 'verre', 8, 6)
    pose(p, 'chapeau')
    p = Piece('chapeau_cone', 'chapeau')
    with p.en(T(0, -.01, .01), R('X', 7), R('Y', 5)):
        with p.en(T(0, 0, -.012)): p.plaque(arrondi(.35, .35, .05, 3), .026, 'chapeau', .006)
        p.tour([(.137, .012), (.132, .03), (.107, .15), (.0895, .235), (.076, .30), (.057, .385), (.036, .49), (.028, .497), (.026, .47), (0, .46)], ['chapeau', 'chapeau', 'email', 'chapeau', 'email', 'chapeau', 'chapeau', 'noir', 'noir'], 26)
        with p.en(T(.11, .11, .015), R('Z', 20)): p.boite((.07, .045, .002), m='papier', b=0)
        p.grille(lambda u, v: ((.1225 - .14 * v * .16) * sin(-.9 + .7 * u), (.1225 - .14 * v * .16) * cos(-.9 + .7 * u), .085 + .018 * v + .01 * sin(u * 5)), 6, 1, 'noir')  # trace de pneu
    pose(p, 'chapeau')
    p = Piece('chapeau_melon', 'chapeau')
    def bord(u, v):
        a = 2 * pi * u; r = .132 + .062 * v; return (r * sin(a), r * 1.06 * cos(a), .0 + .035 * v ** 2 * (.35 + .65 * sin(a) ** 2))
    p.grille(bord, 32, 4, 'chapeau', .008)
    p.tube([bord(i / 32, 1) for i in range(32)], .006, 'chapeau', 6, ferme=True)
    with p.en(S(1, 1.06, 1)):
        p.tour([(.133, -.004), (.134, .03), (.1335, .07), (.125, .108), (.105, .139), (.07, .160), (.03, .169), (0, .17)], 'chapeau', 28); p.tour([(.1345, .002), (.1365, .004), (.1365, .036), (.1345, .038)], 'orange', 28)
    with p.en(T(.139, .0, .02)):  # ruban et plume
        for k in (-1, 1): p.boule(.018, (0, k * .017, 0), 'orange', 8, 6, (.3, 1.1, .8))
        p.boule(.008, (.003, 0, 0), 'laiton', 8, 6)
        p.grille(lambda u, v: (.006 + .012 * u + .02 * (u * u), -.02 - .13 * u + (v - .5) * .034 * sin(pi * min(1, u * .9 + .12)), .02 + .14 * u + (v - .5) * .03 * sin(pi * min(1, u * .9 + .12))), 8, 2, 'ocre', .002)
    pose(p, 'chapeau')
    p = Piece('chapeau_yeux', 'chapeau')
    with p.en(S(1, 1.05, 1)):
        p.tour([(.137, -.01), (.139, .03), (.134, .075), (.118, .112), (.09, .124), (0, .128)], 'chapeau', 26)
        p.tour([(.137, -.012), (.165, -.022), (.198, -.05), (.203, -.052), (.200, -.044), (.168, -.012), (.139, .004)], 'chapeau', 26)
        for r0, z in ((.1575, -.0165), (.176, -.028), (.192, -.041)): p.tube([(r0 * cos(2 * pi * i / 26), r0 * sin(2 * pi * i / 26), z + .0028) for i in range(26)], .0016, 'creme', 3, ferme=True)
    for k in (-1, 1):  # orbites de grenouille ; le nœud « oeil » vient recouvrir ces globes
        c = Vector((k * .075, .06, .155))
        with p.en(T(*c)):
            p.boule(.0585, (0, -.006, 0), 'chapeau', 16, 10, f=lambda v: Vector((v.x, min(v.y, .15 if v.z < .55 else .62), v.z)))
            p.boule(.0495, (0, 0, 0), 'email', 14, 9); p.boule(.024, (0, .0305, 0), 'noir', 12, 6, (1, .78, 1))
            p.cyl(.05, .05, (0, -.006, -.045), 'chapeau', 14, r2=.045)
    p.tube([(-.05, .137, .034), (-.025, .147, .022), (0, .150, .018), (.025, .147, .022), (.05, .137, .034)], .004, 'noir', 5)  # sourire cousu
    pose(p, 'chapeau')


# ------------------------------------------------------------------ corps
TORSE = lisse([(-.03, .150, .112, 0, .0), (.06, .152, .115, 0, .008), (.16, .162, .122, 0, .012), (.27, .178, .125, 0, .008), (.36, .185, .115, 0, .0), (.415, .160, .094, 0, -.004), (.452, .105, .078, 0, -.004), (.485, .07, .07, 0, -.004)], 3)


def corps(z):
    for a, b in zip(TORSE, TORSE[1:]):
        if a[0] <= z <= b[0]: t = (z - a[0]) / (b[0] - a[0]); return [p + (q - p) * t for p, q in zip(a, b)]
    return TORSE[-1]


def sur(x, z, e=.004, s=1):
    """Point posé sur le torse, devant (s = 1) ou derrière."""
    _, rx, ry, _, cy = corps(z); q = math.sqrt(max(0, 1 - (x / rx) ** 2)); return (x, cy + s * (ry * q + e), z)


def tronc():
    p = Piece('torse', 'haut')
    loft(p, TORSE, 'haut', 24, 1)
    # bavette de salopette, bretelles croisées, poche et outil
    lb = lambda z: .118 - .10 * max(0, z - .02) ** 1.0
    p.grille(lambda u, v: sur((1 - 2 * u) * lb(.0 + .27 * v), .0 + .27 * v, .010), 10, 8, 'bas', .012)
    p.grille(lambda u, v: sur(-(1 - 2 * u) * .150 * .97, -.02 + .10 * v, .008, -1), 10, 2, 'bas', .01)
    p.grille(lambda u, v: sur((1 - 2 * u) * .052, .155 + .075 * v, .0165), 4, 3, 'bas', .006)
    couture = [sur(x, .222, .0185) for x in (.046, .02, 0, -.02, -.046)]; p.tube(couture, .0014, 'ocre', 4)
    for k in (-1, 1):
        def br(u, v):
            d = (u - .5) * .034; t = 2 * v
            if t <= 1: w = 1 - (1 - t) ** 2.2; z = .235 + .216 * w; x = k * (.078 + .022 * t); q = sur(x, z, .011)
            else: t -= 1; w = t ** 2.2; z = .451 - .38 * w; x = k * (.10 - .13 * t); q = sur(x, z, .011 + .004 * (k > 0) * (t > .5), -1)
            return (x - d, q[1] * (1 if z < .44 else (.451 - z) / .011 * .6 + .4 if z < .4509 else 0), z + .012 * max(0, (z - .38) / .071))
        p.grille(br, 2, 22, 'bas', .008)
        c = sur(k * .080, .238, .018); p.cyl(.0135, .006, c, 'laiton', 12, 'Y', b=.002); p.boite((.036, .004, .028), (c[0], c[1] - .003, c[2] + .02), 'laiton', .001)
    q = sur(.012, .21, .012); p.tube([(q[0], q[1], .19), (q[0] + .002, q[1] + .001, .265)], .0055, 'acier', 6); p.boite((.022, .008, .018), (q[0] + .002, q[1] + .001, .272), 'acier', .003)
    p.tube([(.074 * cos(a), -.004 + .078 * sin(a), .462 - .012 * sin(a)) for a in [2 * pi * i / 18 for i in range(18)]], .011, 'ocre', 6, ferme=True)
    pose(p, 'torse')
    p = Piece('ventre', 'bas')
    p.boule(.19, (0, .055, 0), 'bas', 22, 14, (.98, .92, .88), lambda v: Vector((v.x, v.y, v.z - .10 * max(0, v.y))))
    f = lambda x, z, e=0: (x, .055 + .92 * .19 * math.sqrt(max(0, 1 - (x / .186) ** 2 - (z / .167) ** 2)) + .001 + e, z - .10 * .167 * math.sqrt(max(0, 1 - (x / .186) ** 2 - (z / .167) ** 2)))
    p.tube([f(0, -.12 + .24 * i / 10) for i in range(11)], .0022, 'ocre', 4)
    for z in (.075, .02, -.035): c = f(0, z, .003); p.cyl(.0105, .006, c, 'laiton', 10, 'Y', b=.002)
    pose(p, 'ventre')
    p = Piece('bassin', 'bas')
    loft(p, [(.142, .157, .121, 0, .004), (.10, .162, .126, 0, .003), (.03, .166, .130, 0, -.006), (-.04, .166, .128, 0, -.008), (-.09, .13, .10, 0, -.004), (-.115, .07, .06)], 'bas', 20)
    for k in (-1, 1): p.boule(.085, (k * .068, -.072, -.012), 'bas', 12, 9, (1, .92, 1.05))
    c = (.115, -.142, .02); p.grille(lambda u, v: (.035 + .085 * u, -.158 + .55 * (.035 + .085 * u - .07) ** 2 * 8, .035 - .085 * v), 4, 3, 'tissu', .004)  # pièce au fond du pantalon
    p.tube([(-.158, .05, .08), (-.172, .06, .03), (-.176, .065, -.05), (-.170, .06, -.09)], .011, 'ocre', 6)  # chiffon qui pend
    pose(p, 'bassin')
    p = Piece('cravate', 'orange')
    ep = .009
    p.boite((.036, .02, .034), (0, .008, .0), 'orange', .007)
    def cr(u, v):
        z = -.012 - .43 * v; w = .017 + .034 * min(1, v / .86) if v < .87 else .051 * (1 - (v - .87) / .13)
        return ((.5 - u) * 2 * w, .022 + .055 * sin(min(1, v * 1.3) * pi / 2) - .006 * abs(2 * u - 1) + .01 * sin(v * 7), z)
    p.grille(cr, 4, 23, lambda u, v: 'orange' if int(v * 23 + 2 * u) % 5 > 1 else ('creme' if int(v * 23 + 2 * u) % 5 else 'vert'), ep)
    pose(p, 'cravate')


def membres():
    for k, s in ((-1, 'G'), (1, 'D')):
        p = Piece('bras_' + s, 'haut')
        loft(p, [(.062, .022, .022, k * -.012), (.048, .046, .046, k * -.008), (.005, .063, .063, k * .002), (-.06, .059, .058, k * .010), (-.16, .050, .051, k * .019), (-.24, .050, .052, k * .027), (-.285, .044, .046, k * .03), (-.305, .02, .02, k * .03)], 'haut', 14); pose(p, 'bras', k)
        p = Piece('avantbras_' + s, 'haut')
        loft(p, [(.045, .02, .02), (.03, .042, .044), (-.02, .052, .053), (-.10, .049, .049, k * .003, .003), (-.19, .040, .042, k * .005, .008), (-.225, .039, .041, k * .005, .009)], 'haut', 14)
        loft(p, [(-.205, .042, .044, k * .005, .009), (-.21, .046, .048, k * .005, .009), (-.245, .045, .047, k * .005, .01), (-.253, .040, .042, k * .005, .01)], 'ocre', 14, 1)
        if k < 0:
            p.boule(.035, (0, -.034, .0), 'tissu', 8, 6, (1, .7, 1.1))  # coude rapiécé
        pose(p, 'avantbras', k)
        p = Piece('mainlibre_' + s, 'peau')  # paume vers la cuisse, pouce devant
        loft(p, [(.02, .026, .030), (-.01, .027, .033), (-.04, .027, .043, 0, .002), (-.08, .026, .046, 0, .003), (-.105, .020, .041, 0, .002)], 'peau', 12)
        for i in range(4):
            y = .034 - .0225 * i; l = (.075, .086, .08, .062)[i]
            p.tube([(0, y, -.088), (k * -.003, y * 1.06, -.10 - l * .35), (k * -.012, y * 1.08, -.10 - l * .75), (k * -.028, y * 1.08, -.10 - l)], [.0125, .0135, .0125, .009], 'peau', 7); p.boule(.0095, (k * -.028, y * 1.08, -.10 - l), 'peau', 7, 5)
        p.tube([(k * -.004, .022, -.03), (k * -.012, .052, -.058), (k * -.018, .066, -.09), (k * -.022, .066, -.115)], [.019, .0175, .0145, .0115], 'peau', 8); p.boule(.0125, (k * -.022, .066, -.115), 'peau', 7, 5)
        pose(p, 'mainlibre', k)
        p = Piece('cuisse_' + s, 'bas')
        loft(p, [(.06, .03, .03), (.045, .068, .07), (-.02, .094, .098), (-.12, .085, .09, k * .003), (-.26, .068, .072, k * .005, .004), (-.35, .064, .070, k * .005, .008), (-.40, .056, .058, k * .005, .004), (-.42, .02, .02, k * .005)], 'bas', 16)
        pose(p, 'cuisse', k)
        p = Piece('tibia_' + s, 'bas')
        loft(p, [(.05, .02, .02), (.035, .055, .058), (-.03, .066, .07, 0, .004), (-.14, .064, .072, 0, -.008), (-.25, .060, .064, 0, -.004), (-.285, .064, .068, 0, -.002)], 'bas', 16)
        loft(p, [(-.262, .066, .070, 0, -.002), (-.267, .0715, .0755, 0, -.002), (-.302, .0725, .0765, 0, -.002), (-.308, .064, .068, 0, -.002)], 'bas', 16, 1)
        for i in range(6): z = -.292 - .017 * i; loft(p, [(z, .043, .046), (z - .017, .043, .046)], 'orange' if i % 2 else 'creme', 12, 1)  # chaussette rayée
        if k > 0:
            p.grille(lambda u, v: (.034 - .068 * u, .0665 - 6 * (.034 - .068 * u) ** 2, -.055 + .085 * v), 4, 3, 'tissu', .004); p.tube([(x, .072 - 6 * x * x, .024) for x in (-.03, -.015, 0, .015, .03)], .0018, 'ocre', 4)
        pose(p, 'tibia', k)
        # croquenots démesurés : bout rond, semelle épaisse, lacets
        m = 'chaussure_' + s; p = Piece('pied_' + s, m)
        def forme(z):
            q = [(cos(a), sin(a)) for a in [2 * pi * i / 22 for i in range(22)]]
            return [(x * (.052 + .026 * max(0, y + .2)) + k * .008 * max(0, y), .075 + y * .165, z) for x, y in q]
        for z0, z1, e0, e1, mm in ((-.09, -.066, 1.03, 1.07, 'caoutchouc'), (-.066, -.052, 1.03, 1.02, 'creme')):
            A = [(x * e0, .075 + (y - .075) * e0, z0) for x, y, _ in forme(0)]; B = [(x * e1, .075 + (y - .075) * e1, z1) for x, y, _ in forme(0)]
            p.brut(A + B, [[i, (i + 1) % 22, 22 + (i + 1) % 22, 22 + i] for i in range(22)] + [list(range(22))[::-1], [22 + i for i in range(22)]], mm)
        def dessus(u, v):
            a = 2 * pi * u; r = 1 - v; x, y = cos(a), sin(a); h = .052 + .02 * max(0, y) - .012 * max(0, -y)
            bx, by = x * (.050 + .026 * max(0, y + .2)) + k * .008 * max(0, y), .075 + y * .160
            t = v ** 1.0; H = (.085 + .010 * max(0, y)) * math.sqrt(1 - (1 - t) ** 2); cy = .055 - .055 * t
            return (bx * r, by * r + cy * t, -.054 + H)
        p.grille(dessus, 22, 6, m)
        loft(p, [(-.045, .050, .066, 0, -.006), (-.01, .050, .060, 0, -.008), (.03, .050, .054, 0, -.006), (.045, .052, .056, 0, -.006)], m, 16)
        p.tour([(.047, .035), (.055, .04), (.055, .05), (.047, .053)], 'creme', 16)
        for i in range(4):
            y, z = .118 - .021 * i, .006 + .013 * i
            p.tube([(-.027, y, z - .006), (0, y + .003, z + .008), (.027, y, z - .006)], .0042, 'creme', 5)
        for j in (-1, 1): p.tube([(0, .062, .055), (j * .02, .078, .068), (j * .036, .082, .055), (j * .022, .078, .046), (0, .064, .053)], .0035, 'creme', 5)
        pose(p, 'pied', k)


tete(); poils(); chapeaux(); tronc(); membres()
exporte('personnages.glb')
