"""Quai et port : amarrage, pêche, embarcations, pontons."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *


@decor('bitte_fonte', 'Bitte d’amarrage', solide=True)
def _(p):
    m = 'fonte_r'; p.tour([(0, 0), (.30, 0), (.315, .015), (.31, .05), (.27, .075), (.235, .10), (.205, .16), (.195, .30), (.20, .40), (.225, .455), (.275, .485), (.305, .52), (.31, .56), (.29, .60), (.235, .635), (.12, .655), (0, .66)], m, 40)
    for i in range(6): a = i * pi / 3 + .3; p.cyl(.026, .03, (.272 * cos(a), .272 * sin(a), .085), 'fer', 6, b=.004)


@decor('bitte_double', 'Bollard à deux fûts', solide=True)
def _(p):
    m = 'fonte_n'; p.dalle(1.05, .38, .045, (0, 0, 0), m, .06, .012)
    for x in (-.30, .30):
        with p.en(T(x, 0, .03), R('Y', 7 if x > 0 else -7)): p.tour([(.15, 0), (.125, .04), (.115, .12), (.115, .34), (.135, .37), (.15, .40), (.14, .435), (.07, .455), (0, .46)], m, 30); p.lisse([(-.21, 0, .27), (.21, 0, .27)], .025, m, 12, 2)
    for x in (-.45, .45):
        for y in (-.13, .13): p.cyl(.022, .022, (x, y, .054), 'fer', 6, b=.004)
    g = p.rnd  # tours morts d'aussière
    P = [(-.30 + (.6 if k % 2 else 0) + (.145 + .004 * k) * cos(a) * (1 if k % 2 else -1), (.145 + .004 * k) * sin(a), .10 + .030 * k + .012 * sin(a)) for k in range(5) for a in np.linspace(-pi * .62, pi * .62, 14)]
    p.tube(P, .017, 'corde_c', 8)


@decor('cordage_love', 'Aussière lovée')
def _(p): p.glene((0, 0, 0), .15, .40, 6, .0205, etages=2, seg=8, lache=.03); p.glene((.06, .03, .066), .17, .30, 3, .0205, seg=8, lache=.05)


@decor('amarre', 'Bout d’amarre au sol')
def _(p):
    p.lisse([(0, -.9, .022), (.12, -.5, .022), (-.10, -.05, .022), (.20, .30, .022), (.05, .62, .022), (-.22, .50, .024), (-.16, .22, .055), (.12, .18, .060), (.34, .42, .024), (.30, .85, .022)], .019, 'corde_c', 8, 9)
    p.tube(cercle(.15, (-.02, -1.05, .021), 26), .019, 'corde_c', 8, ferme=True); p.cyl(.027, .12, (0, -.86, .024), 'corde_b', 10, 'Y')


def _casier(p, M_, m='planche'):
    """Casier à crustacés : socle de lattes, arceaux et filet."""
    w, d, h = .62, .42, .34
    with p.en(M_):
        for k in range(5): p.boite((w, .045, .014), (0, -d / 2 + .04 + k * (d - .08) / 4, .012), m, .003)
        for x in (-w / 2 + .02, 0, w / 2 - .02): p.boite((.035, d, .022), (x, 0, .03), m, .004, 1, 1); p.lisse([(x, -d / 2 + .015, .03), (x, -d / 2 + .02, h * .55), (x, -d * .28, h * .93), (x, 0, h), (x, d * .28, h * .93), (x, d / 2 - .02, h * .55), (x, d / 2 - .015, .03)], .0095, 'osier', 7, 4)
        A = courbe([(-d / 2 + .02, .04), (-d / 2 + .024, h * .55), (-d * .28, h * .92), (0, h * .985), (d * .28, h * .92), (d / 2 - .024, h * .55), (d / 2 - .02, .04)] and [(-d / 2 + .02, .04, 0), (-d / 2 + .024, h * .55, 0), (-d * .28, h * .92, 0), (0, h * .985, 0), (d * .28, h * .92, 0), (d / 2 - .024, h * .55, 0), (d / 2 - .02, .04, 0)], 4)
        for s in (-1, 1):  # mailles en diagonale
            for k in range(-6, 13):
                P = [(x, a.x, a.y) for i, a in enumerate(A) for x in [-w / 2 + .02 + (k + s * i * .42 if s > 0 else 12 - k - i * .42 * 1) * .055 * 1] if -w / 2 + .01 <= x <= w / 2 - .01]
                if len(P) > 1: p.tube(P, .0024, 'corde_v', 3, bouts=False)
        for x in (-w / 2 + .02, w / 2 - .02):
            for k in range(1, 7): y = -d / 2 + k * d / 7; z = h * (1 - (abs(y) / (d / 2)) ** 3.2) * .98; p.tube([(x, y, .03), (x, y, z)], .0022, 'corde_v', 3, bouts=False)
            for z in (.09, .15, .21, .27): e = (d / 2 - .02) * (1 - (z / h) ** 3.5) ** .4; p.tube([(x, -e, z), (x, e, z)], .0022, 'corde_v', 3, bouts=False)
        p.tube(cercle(.075, (0, d / 2 - .055, h * .62), 18, 'xz'), .007, 'plast_o', 6, ferme=True)


@decor('casier', 'Casier à crustacés')
def _(p): _casier(p, Matrix()); p.lisse([(-.31, 0, .05), (-.40, .10, .012), (-.36, .24, .012), (-.18, .30, .012), (-.05, .36, .012)], .006, 'corde_b', 6, 6)


@decor('casiers_pile', 'Pile de casiers', solide=True, reduit=(.30, .06), fin=.6)
def _(p):
    g = p.rnd
    for x, y, z, a in ((-.34, 0, 0, 3), (.33, .03, 0, -5), (.99, -.02, 0, 2), (0, .02, .35, -4), (.68, 0, .35, 6), (.32, .01, .70, 12)): _casier(p, T(x - .33, y, z) @ R('Z', a + g.uniform(-3, 3)))
    p.boule(.095, (.93, .36, .09), 'plast_o', 18, 12, (1, 1, .95)); p.boule(.085, (.75, .42, .08), 'plast_j', 18, 12); p.lisse([(.93, .36, .18), (.86, .30, .30), (.60, .24, .38), (.35, .23, .20), (.30, .38, .012), (.05, .40, .012), (-.20, .33, .012)], .008, 'corde_b', 6, 7)


@decor('filet_tas', 'Tas de filets')
def _(p):
    p.tas(.72, .34, 'filet', n=36, rang=12, bosse=.55, ech=(1.15, .85)); p.tas(.42, .22, 'filet_o', (.46, .22, .0), 24, 8, .6)
    g = p.rnd
    for i in range(16): a = i * .42 + g.uniform(-.1, .1); q = .80 + g.uniform(-.09, .06); p.boule(.040, (1.12 * q * cos(a) * .92, .82 * q * sin(a), .036 + .02 * (i % 3 == 0)), 'liege_f', 10, 7, (1.35, 1, .8))
    p.tube([(1.12 * .8 * cos(i * .21) * .92, .82 * .8 * sin(i * .21), .035 + .008 * sin(i * 2.1)) for i in range(32)], .008, 'corde_c', 6)
    p.lisse([(-.5, .3, .22), (-.2, .1, .36), (.1, .2, .33), (.4, -.1, .24), (.7, -.35, .05), (1., -.5, .01), (1.25, -.35, .01)], .009, 'corde_b', 6, 6)


@decor('perche_filets', 'Perches et filet au séchage', solide=True)
def _(p):
    for x in (-1.45, 0, 1.45): p.poteau((x, 0, -.05), 1.95 + .06 * abs(x), .05, 'pieu', 10, penche=(.03 * x, .02))
    p.lisse([(-1.75, 0, 1.80), (0, .015, 1.76), (1.8, 0, 1.83)], [.034] * 21, 'pieu', 10, 10)
    f = lambda k, s: lambda u, v: (-1.35 + 2.7 * u + .03 * sin(v * 6 + u * 9), s * (.045 + .17 * v + .055 * sin(u * 23 + k) * v + .03 * sin(u * 51) * v), 1.83 - (1.25 + .28 * sin(u * 5 + k) + .12 * sin(u * 17)) * v)
    p.nappe(f(0, 1), 44, 9, 'filet'); p.nappe(lambda u, v: f(1.2, -1)(1 - u, v * .8), 44, 8, 'filet')
    for i in range(12): u = (i + .5) / 12; q = f(0, 1)(u, 1); p.boule(.036, q, 'liege_f', 9, 6, (1.4, 1, 1))


@decor('bouees_grappe', 'Bouées et pare-battages')
def _(p):
    for r, c, m in ((.21, (0, 0, .205), 'plast_o'), (.17, (.36, .10, .165), 'plast_c'), (.19, (.12, .36, .185), 'plast_o')): p.boule(r, c, m, 26, 18, (1, 1, .97)); p.tour([(0, 0), (.045, 0), (.04, .05), (.02, .06), (0, .06)], m, 12) if False else p.cyl(.035, .07, (c[0], c[1], c[2] + r * .97), m, 14, b=.008); p.tube(cercle(.03, (c[0], c[1], c[2] + r + .05), 14, 'xz'), .008, 'corde_c', 6, ferme=True)
    for x, y, a, m in ((-.36, .06, 20, 'plast_b'), (-.22, .36, 65, 'plast_c')):
        with p.en(T(x, y, .095), R('Z', a), R('Y', 90)): p.tour([(0, -.36), (.03, -.36), (.035, -.30), (.075, -.27), (.095, -.20), (.095, .20), (.075, .27), (.035, .30), (.03, .36), (0, .36)], m, 22)
    p.lisse([(0, 0, .46), (.14, -.12, .30), (.24, -.20, .02), (.05, -.34, .012), (-.25, -.28, .012), (-.42, -.12, .10)], .009, 'corde_c', 6, 7)


def _coque(L, B, H_, u, k, ep=0):
    """Barque à clins : u de l'arrière (0) à l'étrave (1), k angle de 0 (quille) à 1 (plat-bord), côté droit."""
    b = B / 2 * (max(0, 1 - max(0, (u - .42) / .58) ** 2.3)) ** .85 * (.80 + .20 * min(1, u / .3)); s = H_ * (.80 + .34 * (max(0, u - .35) / .65) ** 2 + .10 * (1 - u) ** 2)
    q = k ** .92; larg = b * sin(min(1, q * 1.08) * pi / 2) ** .62; z = s * (q ** 1.9) + .16 * H_ * max(0, u - .72) / .28 * (1 - q) + .02
    return Vector((larg - ep, -L / 2 + L * u, z))


def _barque(p, m1='peint_b', m2='peint_c', dedans=True, L=3.7, B=1.42, H_=.56):
    n = 7; nu = 26
    for s in (-1, 1):
        for c in range(n):  # bordés à recouvrement
            a, b = c / n, (c + 1.10) / n; m = m2 if c == n - 1 else m1
            def f(u, v, a=a, b=b, s=s):
                q = _coque(L, B, H_, u, min(1, a + (b - a) * v)); d = .013 * (1 - v) + .002; return (s * (q.x + d * (q.x > .004)), q.y, q.z - d * .3)
            p.nappe((lambda u, v, f=f: f(u, v)) if s > 0 else (lambda u, v, f=f: f(1 - u, v)), nu, 2, m); p.nappe((lambda u, v, f=f: Vector(f(1 - u, v)) - Vector((s * .024 * (abs(f(1 - u, v)[0]) > .03), 0, -.012))) if s > 0 else (lambda u, v, f=f: Vector(f(u, v)) - Vector((s * .024 * (abs(f(u, v)[0]) > .03), 0, -.012))), nu, 2, 'planche')
        P = [_coque(L, B, H_, i / 24, 1) for i in range(25)]; p.tube([(s * (q.x + .004), q.y, q.z + .004) for q in P], .024, 'chene_h', 8); p.tube([(s * (q.x + .012), q.y, q.z - .055) for q in P], .014, m2, 6)
    # tableau arrière, étrave, quille
    A = [_coque(L, B, H_, 0, k / 10) for k in range(11)]; pol = [(q.x, q.z) for q in A] + [(-q.x, q.z) for q in A[::-1]]
    with p.en(T(0, -L / 2 + .012, 0), Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))): p.plaque(pol[1:-1], .034, m1, .004)
    p.lisse([(0, -L / 2, .0), (0, 0, .0), (0, L * .36, .03), (0, L * .47, .22), (0, L / 2 + .01, H_ * 1.17)], .024, 'chene_h', 8, 6)
    if dedans:
        for u, h in ((.13, .62), (.42, .60), (.70, .64)): q = _coque(L, B, H_, u, .74); p.boite((q.x * 2 - .03, .24, .03), (0, q.y, q.z), 'chene_h', .006)
        for i in range(9): u = .08 + i * .095; P = [_coque(L, B, H_, u, k / 8) for k in range(9)]; p.tube([(-(q.x - .03), q.y, q.z + .012) for q in P[::-1]] + [((q.x - .03), q.y, q.z + .012) for q in P[1:]], .011, 'chene_h', 5)
        for x in (-.16, 0, .16): p.boite((.13, L * .62, .014), (x, -.15, .075), 'planche', .003)
        for s in (-1, 1): q = _coque(L, B, H_, .52, 1); p.cyl(.02, .07, (s * q.x, q.y, q.z + .04), 'fer', 8); p.tube(cercle(.034, (s * q.x, q.y, q.z + .095), 12, 'yz'), .008, 'fer', 6, ferme=True)


def _aviron(p, a, b):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); q = d.to_track_quat('X', 'Z').to_matrix().to_4x4(); L = (b - a).length
    with p.en(T(*a), q): p.tube([(0, 0, 0), (.16, 0, 0), (.18, 0, 0), (L * .72, 0, 0), (L * .78, 0, 0)], [.016, .016, .023, .021, .017], 'chene_h', 9); p.loft([[(L * .74 + t * L * .26, w * cos(k) * 1., .010 * sin(k)) for k in (2 * pi * i / 10 for i in range(10))] for t, w in ((0, .022), (.2, .05), (.5, .068), (.9, .070), (1, .058))][::-1], 'peint_c', True, True)


@decor('barque', 'Barque à clins', solide=True, teinte=('peint_b',), reduit=(.30, .07))
def _(p):
    with p.en(T(0, 0, .02)): _barque(p); _aviron(p, (-.28, -1.45, .50), (-.22, 1.10, .42)); _aviron(p, (.20, -1.40, .47), (.30, 1.15, .42)); p.glene((0, 1.28, .30), .05, .15, 4, .010, seg=6)


@decor('barque_retournee', 'Barque retournée sur chantiers', solide=True, teinte=('peint_b',), reduit=(.30, .07))
def _(p):
    with p.en(T(0, 0, .86), R('Y', 178)): _barque(p, dedans=False)
    for y in (-.95, .75): p.poteau((-.72, y, .10), .0001, .001, tete=False) if False else p.lisse([(-.80, y, .11), (0, y + .02, .115), (.82, y - .02, .11)], .105, 'pieu', 12, 4)
    _aviron(p, (1.02, -1.4, .03), (.96, 1.1, .04))


@decor('ponton', 'Travée de ponton', solide=True)
def _(p):
    # 2 m de large, 4 m de long vers l'avant (+Y = le large), dessus à z = 0 ; pieux plongeant sous l'eau
    for i in range(27): y = .075 + i * .148; p.planche_((-1.0, y, -.02), (1.0, y, -.02), .138, .036, 'planche')
    for x in (-.78, 0, .78): p.boite((.09, 4, .16), (x, 2, -.12), 'pieu', .008, 1, 1)
    for y in (.5, 3.5):
        for x in (-1.06, 1.06): p.poteau((x, y, -2.6), 3.05 + p.rnd.uniform(0, .18), .085, 'pieu', 12); p.cyl(.012, .30, (x * .93, y, -.13), 'fer', 6, 'X')
        p.boite((2.2, .10, .14), (0, y, -.26), 'pieu', .008)


@decor('ponton_bout', 'Tête de ponton à échelle', solide=True)
def _(p):
    for i in range(14): y = .075 + i * .148; p.planche_((-1.5, y, -.02), (1.5, y, -.02), .138, .036, 'planche')
    for x in (-1.3, 0, 1.3): p.boite((.09, 2.05, .16), (x, 1.02, -.12), 'pieu', .008, 1, 1)
    for y in (.3, 1.8):
        for x in (-1.56, 1.56): p.poteau((x, y, -2.8), 3.45 + p.rnd.uniform(0, .25), .09, 'pieu', 12)
    for x in (.55, .95): p.lisse([(x, 1.70, .62), (x, 1.95, .80), (x, 2.13, .62), (x, 2.13, -1.4)], .021, 'zinc', 10, 5)
    for z in (-.05, -.32, -.59, -.86, -1.13): p.cyl(.017, .40, (.75, 2.13, z), 'zinc', 8, 'X')
    p.glene((-1.05, 1.45, 0), .07, .17, 4, .012); p.cyl(.05, .16, (-1.05, 1.72, .08), 'fonte_n', 14, b=.01); p.lisse([(-1.21, 1.72, .13), (-.89, 1.72, .13)], .017, 'fonte_n', 8, 2)


@decor('poteau_bouee', 'Poteau de secours', solide=True)
def _(p):
    p.boite((.10, .10, 2.15), (0, 0, 1.075), 'bois_c', .008); p.boite((.62, .035, .62), (0, .065, 1.45), 'bois_r', .006)
    with p.en(T(0, .11, 1.45), R('X', -90)): p.tube(cercle(.225, (0, 0, .02), 44), .062, 'plast_c', 14, ferme=True)
    for a in (45, 135, 225, 315):
        w = [(.225 * cos(math.radians(a + d)), .13, 1.45 + .225 * sin(math.radians(a + d))) for d in (-13, -6, 0, 6, 13)]; p.tube(w, .0645, 'plast_o', 14)
    p.lisse([(.29 * cos(t), .125 + .02 * sin(4 * t), 1.45 + .29 * sin(t)) for t in np.linspace(0, 2 * pi, 17)], .006, 'corde_c', 6, 2)
    for s in (-1, 1): p.planche_((0, .06, 2.24), (s * .40, .06, 2.02), .30, .022, 'planche'); 
    p.image(.30, .11, (0, .083, 1.04), 'aff_avis', 'affiche') if False else p.image(.24, .32, (0, .053, .88), 'aff_avis', 'affiche', .004); p.lisse([(.12, .055, 1.12), (.17, .09, .95), (.13, .07, .80), (.09, .055, .95), (.12, .055, 1.10)], .006, 'corde_c', 6, 5)


@decor('pieux', 'Pieux d’amarrage liés', solide=True)
def _(p):
    for x, y, h, a, b in ((0, .16, 2.25, 0, -.12), (-.17, -.10, 2.05, .12, .07), (.17, -.10, 2.15, -.11, .06)): p.poteau((x, y, -.9), h + .4, .12, 'pieu', 14, penche=(a, b))
    for k in range(5): p.lisse([(.27 * cos(t) * (1 - .02 * k), .27 * sin(t) * (1 - .02 * k), .86 + k * .034 + .006 * sin(3 * t)) for t in np.linspace(0, 2 * pi, 15)], .016, 'corde_c', 7, 3)


@decor('caisses_poisson', 'Caisses de criée', teinte=('plast_b',))
def _(p):
    g = p.rnd
    for i, (x, y, z, a) in enumerate(((0, 0, 0, 0), (.01, .01, .185, 3), (-.01, 0, .37, -4), (.62, .06, 0, 14), (.60, .07, .185, 9))):
        m = 'plast_b' if i % 3 else 'plast_c'
        with p.en(T(x, y, z), R('Z', a)):
            p.loft([anneau(.50, .33, .03, 0), anneau(.55, .37, .035, .17), anneau(.585, .405, .04, .172), anneau(.585, .405, .04, .19), anneau(.545, .365, .035, .19), anneau(.49, .32, .03, .015), anneau(.05, .04, .01, .015)], m, True, True)
            for s in (-1, 1): [p.boite((.055, .006, .10), (k * .11, s * .184, .09), 'noir' if False else m, .002) for k in (-2, -1, 0, 1, 2)]
    for k in range(5): p.lisse([(-.18 + k * .085, -.12, .40), (-.17 + k * .085, 0, .415), (-.18 + k * .085, .12, .40)], [.008, .022, .027, .024, .016, .008, .012], 'aluh', 8, 3)


@decor('ancre', 'Vieille ancre', solide=True)
def _(p):
    m = 'fonte_r'
    with p.en(T(0, 0, .15), R('X', 78), R('Y', 6)):
        p.lisse([(0, 0, 0), (0, 0, 1.55)], [.062, .055, .05, .046], m, 12, 3); p.lisse([(-.62, 0, .42), (-.52, 0, .14), (-.26, 0, .0), (0, 0, -.05), (.26, 0, .0), (.52, 0, .14), (.62, 0, .42)], [.022, .034, .044, .050, .056, .060, .064, .066, .068, .066, .064, .060, .056, .050, .044, .034, .022, .018, .018], m, 12, 3)
        for s in (-1, 1): p.loft([[(s * (.52 + .02 * k) + dx * (1 - .3 * k), dy * (1 - .75 * k), .22 + .20 * k) for dx, dy in ((-.02, -.13), (.03, -.13), (.03, .13), (-.02, .13))][::1 if True else -1] for k in (0, 1)], m, True, True)
        p.lisse([(0, -.60, 1.36), (0, .60, 1.36)], .034, m, 10, 4); [p.boule(.055, (0, s * .60, 1.36), m, 14, 10) for s in (-1, 1)]; p.tube(cercle(.10, (0, 0, 1.66), 24, 'xz'), .021, m, 9, ferme=True)
    p.chaine((0, -1.50, .42), (.55, -1.55, .03), m, .11, .014); p.chaine((.55, -1.55, .02), (.95, -.75, .02), m, .11, .014)


@decor('treuil', 'Treuil de cale', solide=True)
def _(p):
    p.dalle(.95, .75, .14, (0, 0, 0), 'beton', .03, .015)
    for x in (-.30, .30): p.flanc([(-.26, .14), (.26, .14), (.10, .78), (.04, .84), (-.04, .84), (-.10, .78)], .022, x - .011, 'peint_v', .003); p.cyl(.05, .05, (x, 0, .70), 'fonte_n', 16, 'X', b=.006)
    p.cyl(.026, .98, (0, 0, .70), 'fer', 12, 'X'); p.cyl(.115, .50, (0, 0, .70), 'fonte_r', 26, 'X'); [p.cyl(.205, .018, (s * .25, 0, .70), 'fonte_r', 30, 'X', b=.004) for s in (-1, 1)]
    P = [(-.22 + .44 * t, .135 * cos(t * 56), .70 + .135 * sin(t * 56)) for t in np.linspace(0, 1, 150)]; p.tube(P, .0125, 'fer', 6); p.cyl(.22, .035, (.40, 0, .70), 'fonte_n', 40, 'X', b=.004)
    for i in range(40): a = 2 * pi * i / 40; p.boite((.034, .018, .020), (.40, .224 * cos(a), .70 + .224 * sin(a)), 'fonte_n', .002)
    with p.en(T(.49, 0, .70), R('X', 35)): p.boite((.018, .035, .40), (0, 0, .18), 'fer', .003); p.cyl(.017, .15, (.08, 0, .36), 'chene_h', 12, 'X', b=.005)
    p.lisse([(0, .13, .72), (.02, .30, .35), (.04, .52, .03), (.0, .95, .014), (.05, 1.3, .014)], .0125, 'fer', 6, 6)


emprunts = {'kayak': dict(solide=True), 'pagaie': {}, 'glaciere': {}}
import exterieur, camping  # noqa: E402  (catalogue)
emprunte(emprunts)
exporte_lot('quai', 'Quai et port')
