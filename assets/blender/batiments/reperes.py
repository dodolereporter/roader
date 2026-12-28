"""Repères : ce qui se voit de loin dans un pays. Percements d'église et couronnements de clocher, puis ouvrages entiers
(phare, châteaux d'eau, silos, cheminée, moulin, éolienne, pylônes, tour de guet, grue de quai) que repere.ts pose à la place d'une tour.
Un ouvrage entier a son pivot au sol, au centre ; il s'enfonce de 1,5 m pour rester ancré sur un terrain en pente."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *


# ------------------------------------------------------------------ percements
def cintre(w, h, ogive):
    """Hauteur de l'arc en x : plein cintre, ou deux arcs brisés."""
    r = w / 2
    if not ogive: return lambda x: h - r + math.sqrt(max(0, r * r - x * x))
    z0 = h - math.sqrt(w * w - r * r); return lambda x: z0 + math.sqrt(max(0, w * w - (abs(x) + r) ** 2))


def baie(o, w, h, ogive=False, m='pierre_t', fond='vitre', y0=-.03, y1=-.24, cadre=.10):
    """Remplit un percement rectangulaire : écoinçons de pierre, ébrasement, fond plat."""
    f = cintre(w - 2 * cadre, h - cadre, ogive); W = w / 2 - cadre; X = lambda u: W * cos(pi * u); N = 20
    o.nappe(lambda u, v: (X(u), y0, f(X(u)) + v * (h - f(X(u)))), N, 1, m)                              # écoinçons
    for s in (-1, 1): o.boite((cadre, .10, h), (s * (w / 2 - cadre / 2), y0 - .05, h / 2), m, 0, 1, 0)
    o.nappe(lambda u, v: (X(u), y0 + (y1 - y0) * (1 - v), f(X(u))), N, 1, m)                             # intrados
    for s in (-1, 1): o.nappe(lambda u, v, s=s: (s * W, (y1 + (y0 - y1) * u) if s < 0 else (y0 + (y1 - y0) * u), v * f(s * W)), 1, 1, m)
    o.nappe(lambda u, v: (X(u), y1, v * f(X(u))), N, 1, fond)
    o.boite((w, .10, .10), (0, .03, -.06), m, .01, 1, 0); return f, W


for _k, _w, _h, _o in (('vitrail', 1.0, 3.0, False), ('vitrail_ogive', 1.1, 3.6, True)):
    @decor(_k, 'Vitrail', reduit=(.6, .35), mural=1)
    def _(o, w=_w, h=_h, og=_o):
        f, W = baie(o, w, h, og); y = -.215; xs = [W * k / 20 for k in range(21)]
        for i in range(1, 4): x = -W + 2 * W * i / 4; o.boite((.018, .02, f(x) - .1), (x, y, f(x) / 2 + .05), 'acier_n', 0, 1, 0)
        n = int(h / .42)
        for i in range(1, n): z = h * i / n; o.boite((2 * max([x for x in xs if f(x) > z] or [.05]), .02, .016), (0, y, z), 'acier_n', 0, 1, 0)
        if og: o.boite((.11, .12, h - 1.0), (0, -.17, (h - 1.0) / 2 + .1), 'pierre_t', .015, 1, 0)

@decor('rosace', 'Rosace', reduit=(.6, .35), mural=1)
def _(o):
    R_ = 1.06; a = lambda u: 2 * pi * u; co = lambda t: 1.2 / max(abs(cos(t)), abs(sin(t))); r = lambda u, v: R_ + (co(a(u)) - R_) * (1 - v)
    o.nappe(lambda u, v: (r(u, v) * cos(a(u)), -.03, 1.2 + r(u, v) * sin(a(u))), 48, 1, 'pierre_t')
    with o.en(T(0, 0, 1.2), R('X', -90)): o.tour([(R_, -.24), (R_, -.02), (R_ + .02, .05), (R_ + .12, .05), (R_ + .13, -.03)], 'pierre_t', 40); o.tour([(.20, -.23), (.20, -.12), (.32, -.12), (.32, -.23)], 'pierre_t', 20)
    o.nappe(lambda u, v: (R_ * (1 - v) * cos(a(u)), -.23, 1.2 + R_ * (1 - v) * sin(a(u))), 32, 1, 'vitre')
    for i in range(12):
        with o.en(T(0, -.18, 1.2), R('Y', i * 30)): o.boite((.055, .09, R_ - .30), (0, 0, .31 + (R_ - .30) / 2), 'pierre_t', .012, 1, 0)

@decor('portail_eglise', 'Portail d’église', teinte=('bois_t',), reduit=(.5, .3), mural=1)
def _(o):
    w, h = 2.4, 3.6; f, W = baie(o, w, h, False, fond='bois_t', y1=-.42, cadre=.14)
    for k in range(2):                                                                                    # voussures en retrait
        e = .07 + .10 * k; g = cintre(2 * W - 2 * e, h - .14 - e, False); Wk = W - e; y = -.12 - .14 * k; zb = h - .14 - e - Wk
        o.tube([(-Wk, y, 0), (-Wk, y, zb)] + [(-Wk * cos(pi * i / 14), y, g(-Wk * cos(pi * i / 14))) for i in range(1, 14)] + [(Wk, y, zb), (Wk, y, 0)], .055, 'pierre_t', 8)
    for i in range(10): l = (2 * W - .2) / 10; x = -W + .1 + (i + .5) * l; o.boite((l - .008, .03, f(x) - .05), (x, -.395, f(x) / 2), 'bois_t', .004, 1, 0)
    for s in (-1, 1):
        for z in (.45, 1.35, 2.2): o.boite((.78, .014, .06), (s * (W - .50), -.370, z), 'acier_n', .003, 1, 0)
    with o.en(T(-.12, -.36, 1.15), R('X', 90)): o.tour([(.065, 0), (.075, -.012), (.085, 0), (.075, .012), (.065, 0)], 'acier_n', 16)

@decor('abat_son', 'Abat-son', teinte=('bois_g',), reduit=(.6, .35), mural=1)
def _(o):
    f, W = baie(o, 1.2, 2.3, False, fond='noir', y1=-.40)
    for i in range(8):
        z = .22 + i * .26; q = max([x for x in [W * k / 20 for k in range(21)] if f(x) > z + .08] or [0])
        if q > .08:
            with o.en(T(0, -.20, z), R('X', -42)): o.boite((2 * q, .26, .025), (0, 0, 0), 'bois_g', 0, 1, 0)

@decor('horloge', 'Horloge de clocher', reduit=(.6, .3), mural=1)
def _(o):
    with o.en(T(0, 0, 1.0), R('X', -90)): o.tour([(1.0, 0), (1.0, .13), (.93, .15), (.90, .10)], 'fonte', 40); o.tour([(.91, .10), (.01, .101)], 'chaux', 40)
    for i in range(12):
        with o.en(T(0, .122, 1.0), R('Y', i * 30)): o.boite((.05 if i % 3 else .085, .02, .17), (0, 0, .76), 'peint_n', 0, 1, 0)
    for an, l, e, y in ((305, .52, .075, .140), (60, .78, .05, .160)):
        with o.en(T(0, y, 1.0), R('Y', an)): o.boite((e, .014, l + .15), (0, 0, l / 2 - .07), 'peint_n', .004, 1, 0)
    o.cyl(.07, .05, (0, .16, 1.0), 'peint_n', 14, 'Y')


# ------------------------------------------------------------------ couronnements
def croix(o, z, k=1.):
    o.cyl(.035 * k, .5 * k, (0, 0, z + .2 * k), 'acier_n', 8); o.boule(.13 * k, (0, 0, z + .5 * k), 'cuivre', 14, 9); o.boite((.055 * k, .055 * k, 1.5 * k), (0, 0, z + 1.3 * k), 'acier_n', .006, 1, 0); o.boite((.95 * k, .05 * k, .055 * k), (0, 0, z + 1.55 * k), 'acier_n', .006, 1, 0)
    for x, q in ((-.48, 1.55), (.48, 1.55), (0, 2.06)): o.boule(.055 * k, (x * k, 0, z + q * k), 'acier_n', 8, 6)

@decor('croix_faitage', 'Croix de faîtage', reduit=(.6, .3))
def _(o): croix(o, -.1)
@decor('girouette', 'Girouette', reduit=(.6, .3))
def _(o):
    o.cyl(.03, 2.0, (0, 0, .8), 'acier_n', 8); o.boule(.10, (0, 0, .55), 'cuivre', 12, 8)
    for a in (0, 90):
        with o.en(R('Z', a)): o.boite((.9, .025, .025), (0, 0, 1.0), 'acier_n', 0, 1, 0)
    P = [(-.42, 1.75), (-.30, 2.12), (-.12, 1.92), (.10, 1.95), (.20, 2.20), (.30, 2.26), (.42, 2.14), (.32, 2.08), (.26, 1.84), (.06, 1.70), (-.20, 1.70)][::-1]; n = len(P); e = .012
    o.brut([(x, -e, z) for x, z in P] + [(x, e, z) for x, z in P], [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[(i + 1) % n, i, i + n, (i + 1) % n + n] for i in range(n)], 'cuivre')

@decor('bulbe', 'Clocher à bulbe', teinte=('cuivre',), reduit=(.6, .25))
def _(o):
    o.tour([(3.05, -.05), (3.05, .10), (2.55, .55), (2.35, .95), (2.45, 1.35), (2.75, 1.95), (2.85, 2.55), (2.65, 3.20), (2.15, 3.80), (1.60, 4.25), (1.25, 4.65), (1.15, 4.95)], 'cuivre', 40); o.tour([(1.30, 4.93), (1.32, 5.08), (.02, 5.09)], 'pierre_t', 24)
    for i in range(8): a = i * pi / 4; o.boite((.16, .16, 1.3), (1.0 * cos(a), 1.0 * sin(a), 5.70), 'bois_b', .01, 1, 0)
    o.cyl(.45, .5, (0, 0, 5.6), 'fonte', 16, r2=.28); o.tour([(.02, 6.32), (1.32, 6.33), (1.32, 6.45), (1.05, 6.70), (1.0, 6.95), (1.12, 7.25), (1.05, 7.60), (.70, 7.95), (.32, 8.25), (.16, 8.70), (.05, 9.1)], 'cuivre', 32); croix(o, 9.0, .9)

@decor('lanternon', 'Lanternon et cloche', teinte=('bois_t',), reduit=(.6, .3))
def _(o):
    for x in (-1, 1):
        for y in (-1, 1): o.boite((.18, .18, 2.4), (x * .95, y * .95, 1.1), 'bois_t', .012, 1, 0)
    for z in (.08, 2.24): [o.boite((1.72, .16, .16), (0, s * .95, z), 'bois_t', .01, 1, 0) for s in (-1, 1)]; [o.boite((.16, 1.72, .16), (s * .95, 0, z), 'bois_t', .01, 1, 0) for s in (-1, 1)]
    [o.boite((1.75, .08, .10), (0, s * .95, .85), 'bois_t', .008, 1, 0) for s in (-1, 1)]; [o.boite((.08, 1.75, .10), (s * .95, 0, .85), 'bois_t', .008, 1, 0) for s in (-1, 1)]
    o.tour([(.52, 1.05), (.50, 1.12), (.40, 1.30), (.33, 1.62), (.27, 1.82), (.10, 1.92), (.01, 1.93)], 'fonte', 20); o.boite((1.8, .14, .14), (0, 0, 2.02), 'bois_f', .01, 1, 0)
    with o.en(R('Z', 45)): o.tour([(.02, 2.36), (1.95, 2.35), (1.95, 2.45), (1.10, 3.05), (.45, 4.0), (.06, 5.2)], 'ardoise_e', 4)
    croix(o, 5.0, .6)

@decor('cloche', 'Cloche sous son joug', reduit=(.6, .3))
def _(o): o.tour([(.46, .0), (.44, .07), (.35, .24), (.29, .54), (.24, .74), (.09, .84), (.01, .85)], 'fonte', 22); o.boite((1.5, .16, .20), (0, 0, .95), 'bois_f', .012, 1, 0); o.boule(.07, (0, 0, .03), 'fonte', 8, 6)


# ------------------------------------------------------------------ ouvrages entiers
def treillis(o, b0, b1, z0, z1, n, m='galva', c=.10, d=.05, pied=1.5):
    """Pylône carré : quatre montants, ceintures et croisillons."""
    L = lambda z: b0 / 2 + (b1 - b0) / 2 * (z - z0) / (z1 - z0); C = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    for x, y in C:
        o.profil((x * b0 / 2, y * b0 / 2, z0), (x * b1 / 2, y * b1 / 2, z1), c, c, m, 'L', c * .12)
        if pied: o.boite((.55, .55, pied + .25), (x * b0 / 2, y * b0 / 2, z0 + .12 - pied / 2), 'beton', .02, 1, 0)
    k = (b1 / b0) ** (1 / n); Z, s = [z0], sum(k ** i for i in range(n))
    for i in range(n): Z.append(Z[-1] + (z1 - z0) * k ** i / s)
    for i in range(n):
        a, b = Z[i], Z[i + 1]; p, q = L(a), L(b)
        for j in range(4):
            (x0, y0), (x1, y1) = C[j], C[(j + 1) % 4]; o.profil((x0 * q, y0 * q, b), (x1 * q, y1 * q, b), d, d, m, 'L', .007); o.profil((x0 * p, y0 * p, a), (x1 * q, y1 * q, b), d, d, m, 'L', .007); o.profil((x1 * p, y1 * p, a), (x0 * q, y0 * q, b), d, d, m, 'L', .007)

def echelle(o, y, z0, z1, m='galva', crin=True):
    [o.boite((.035, .035, z1 - z0), (s * .21, y, (z0 + z1) / 2), m, 0) for s in (-1, 1)]; [o.cyl(.012, .42, (0, y, z0 + .3 * i + .2), m, 6, 'X') for i in range(int((z1 - z0 - .2) / .3))]
    if crin:
        for i in range(int((z1 - z0 - 2.4) / 1.1)): z = z0 + 2.4 + i * 1.1; o.tube([(-.21, y, z), (-.34, y + .35, z), (0, y + .68, z), (.34, y + .35, z), (.21, y, z)], .014, m, 5)

def anneau(o, r, z, ep, m, n=33): o.tube([(r * cos(2 * pi * i / (n - 1)), r * sin(2 * pi * i / (n - 1)), z) for i in range(n)], ep, m, 6)
def garde_corps(o, r, z, n=16, m='acier_n', h=1.05):
    for q in (.5, 1.): anneau(o, r, z + h * q, .022, m)
    for i in range(n): a = 2 * pi * i / n; o.cyl(.018, h, (r * cos(a), r * sin(a), z + h / 2), m, 6)

@decor('phare', 'Phare', teinte=('chaux',), reduit=(.45, .16))
def _(o):
    R_ = lambda z: 2.45 - .75 * (z / 22) ** .8; o.tour([(2.95, -1.5), (2.95, .6), (2.75, .8), (2.4, .9)], 'moellon', 40)
    for a, b, m in ((.8, 7.5, 'chaux'), (7.5, 11.5, 'peint_r'), (11.5, 16.5, 'chaux'), (16.5, 20.5, 'peint_r'), (20.5, 22.0, 'chaux')): o.tour([(R_(a), a), (R_((a + b) / 2), (a + b) / 2), (R_(b), b)], m, 40)
    o.tour([(1.7, 21.6), (2.35, 22.3), (2.5, 22.3), (2.5, 22.55), (.02, 22.56)], 'beton_c', 40); garde_corps(o, 2.38, 22.55, 20)
    o.tour([(1.35, 22.5), (1.35, 23.5), (1.42, 23.55), (1.25, 23.6)], 'peint_x', 32); o.tour([(1.28, 23.6), (1.28, 25.6)], 'vitre_s', 24); o.tour([(1.31, 23.95), (1.31, 25.25)], 'lueur', 24)
    for i in range(12): a = i * pi / 6; o.boite((.06, .06, 2.05), (1.33 * cos(a), 1.33 * sin(a), 24.6), 'peint_n', 0, 1, 0)
    for z in (23.95, 24.6, 25.25): anneau(o, 1.34, z, .025, 'peint_n', 25)
    o.tour([(1.55, 25.6), (1.55, 25.72), (1.30, 26.1), (.75, 26.6), (.22, 26.85), (.20, 27.1), (.01, 27.12)], 'peint_r', 32); o.boule(.24, (0, 0, 27.2), 'cuivre', 14, 9); o.cyl(.018, 1.6, (0, 0, 28.0), 'galva', 6)
    o.boite((1.3, .35, 2.5), (0, 2.38, 2.0), 'pierre_t', .03, 1, 0); o.boite((1.0, .1, 2.15), (0, 2.55, 1.9), 'peint_n', .01, 1, 0); o.boite((1.7, 1.3, 1.9), (0, 2.9, -.1), 'pierre_t', .03, 1, 0); o.boite((1.7, 1.0, 1.55), (0, 3.7, -.35), 'pierre_t', .03, 1, 0)
    for i, z in enumerate((6, 10, 14, 18)):
        with o.en(R('Z', 95 * i + 50)): r = R_(z); o.boite((.75, .20, 1.15), (0, r - .02, z), 'pierre_t', .015, 1, 0); o.boite((.5, .1, .9), (0, r + .06, z), 'vitre', 0, 1, 0)

@decor('chateau_eau', 'Château d’eau', teinte=('beton_c',), reduit=(.5, .18))
def _(o):
    o.tour([(2.0, -1.5), (2.0, .25), (1.62, .35), (1.45, 4), (1.38, 12), (1.45, 16.5), (1.9, 18), (2.9, 19.7), (3.45, 20.6), (3.6, 21.0), (3.6, 24.6), (3.72, 24.65), (3.72, 24.95), (3.5, 25.0), (2.4, 25.5), (1.1, 25.8), (.01, 25.88)], 'beton_c', 56)
    RR, ZZ = (1.40, 1.85, 2.85, 3.48), (16.4, 18, 19.7, 20.9)
    for i in range(16):                                                                                   # nervures de la cuve
        with o.en(R('Z', 22.5 * i)):
            for k in range(3): o.profil((RR[k] + .06, 0, ZZ[k]), (RR[k + 1] + .06, 0, ZZ[k + 1]), .16, .22, 'beton_c', 'O')
    o.tour([(3.60, 22.5), (3.64, 22.52), (3.64, 23.1), (3.60, 23.12)], 'peint_b', 56); o.boite((1.15, .4, 2.3), (0, 1.55, 1.45), 'beton', .02, 1, 0); o.boite((.95, .08, 2.1), (0, 1.78, 1.35), 'peint_v', .01, 1, 0); garde_corps(o, 1.0, 25.75, 10, 'galva', .9); o.cyl(.02, 2.2, (.3, 0, 26.8), 'galva', 6)
    with o.en(R('Z', 90)):
        for z in (5, 9, 13): o.boite((.45, .20, .8), (0, 1.40, z), 'vitre', .01, 1, 0)

@decor('citerne_haute', 'Citerne sur pylône', teinte=('tole_t',), reduit=(.45, .16))
def _(o):
    treillis(o, 3.7, 2.7, .1, 10, 3, 'acier_g', .16, .07); o.boite((3.6, 3.6, .14), (0, 0, 10.05), 'bois_g', .01, 1, 0); garde_corps(o, 1.75, 10.1, 12)
    o.tour([(1.52, 10.12), (1.54, 10.2), (1.54, 13.6), (1.66, 13.62), (1.64, 13.75), (.9, 14.4), (.2, 14.75), (.18, 14.95), (.01, 15.0)], 'tole_t', 36)
    for z in (10.9, 11.8, 12.7): o.tour([(1.53, z), (1.575, z + .02), (1.575, z + .07), (1.53, z + .09)], 'acier_n', 36)
    o.cyl(.09, 11.4, (0, 0, 4.4), 'acier_n', 10); echelle(o, 1.98, .3, 11.2, crin=False)

@decor('silo_beton', 'Silos à grain', teinte=('beton_c',), reduit=(.5, .2))
def _(o):
    for x in (-1.55, 1.55):
        for y in (-1.55, 1.55):
            with o.en(T(x, y, 0)): o.tour([(1.55, -1.5), (1.55, 6), (1.55, 12), (1.55, 19), (1.62, 19.05), (1.62, 19.3), (.01, 19.32)], 'beton_c', 28)
    o.boite((6.3, 3.4, 2.7), (0, 0, 20.62), 'tole_t', .02, 1, 0); o.boite((6.7, 3.8, .16), (0, 0, 22.02), 'tole_g', .02, 1, 0); o.boite((2.2, 2.4, 2.4), (-1.6, 0, 23.2), 'tole_t', .02, 1, 0); o.boite((2.5, 2.7, .14), (-1.6, 0, 24.45), 'tole_g', .02, 1, 0)
    for x in (-2.1, -.7, .7, 2.1): [o.boite((.85, .06, .85), (x, s * 1.72, 20.8), 'vitre_s', .01, 1, 0) for s in (-1, 1)]
    o.boite((1.5, 3.4, 3.0), (0, 1.6, .9), 'beton', .02, 1, 0); o.boite((1.2, .1, 2.2), (0, 3.33, 1.2), 'peint_v', .02, 1, 0)
    with o.en(T(1.55, 0, 0)): echelle(o, 3.28, .8, 20.2)
    o.tube([(-1.5, 1.9, 21.3), (-1.5, 3.3, 20.0), (-1.5, 3.3, 5.0), (-1.5, 3.7, 3.4)], .16, 'galva', 12)

@decor('silo_tole', 'Cellule à grain', teinte=('tole_g',), reduit=(.4, .14))
def _(o):
    r, n = 3.0, 48; o.tour([(3.2, -1.5), (3.2, .25), (2.9, .26)], 'beton', n)
    for k in range(15): z = .26 + k * .88; o.tour([(r, z), (r + .035, z + .06), (r, z + .12), (r + .02, z + .44), (r, z + .88)], 'tole_g', n)
    o.tour([(r - .1, 13.38), (r + .12, 13.4), (r + .12, 13.52), (.55, 15.2), (.55, 15.5), (.62, 15.52), (.01, 15.75)], 'tole_g', n)
    for i in range(16): a = i * pi / 8 + .1; o.boite((.12, .12, 13.2), ((r + .04) * cos(a), (r + .04) * sin(a), 6.85), 'galva', 0, 1, 0)
    echelle(o, r + .2, .5, 14.2)
    with o.en(R('Z', -28)): o.boite((.95, .20, 1.9), (0, r, 1.3), 'galva', .02, 1, 0)

@decor('cheminee_usine', 'Cheminée d’usine', teinte=('brique',), reduit=(.5, .2))
def _(o):
    o.boite((3.9, 3.9, 4.6), (0, 0, .8), 'brique', .02, 1, 0); o.boite((4.15, 4.15, .3), (0, 0, 3.2), 'pierre_t', .03, 1, 0); R_ = lambda z: 1.75 - .78 * (z - 3.3) / 25
    o.tour([(R_(z), z) for z in (3.3, 9, 15, 21, 26.2)] + [(1.25, 26.6), (1.38, 27.0), (1.38, 27.5), (1.22, 28.0), (.85, 28.02), (.85, 27.2)], 'brique', 36)
    for z in range(6, 27, 3): r = R_(z); o.tour([(r - .02, z), (r + .035, z + .01), (r + .035, z + .09), (r - .02, z + .10)], 'acier_n', 36)
    o.boite((1.3, .2, 2.2), (0, 1.95, 1.1), 'pierre_t', .02, 1, 0); o.boite((1.05, .1, 1.95), (0, 2.05, 1.0), 'rouille', .01, 1, 0)
    for i in range(52): z = 3.7 + i * .44; r = R_(z); o.tube([(-.2, r - .02, z), (-.2, r + .16, z), (.2, r + .16, z), (.2, r - .02, z)], .014, 'rouille', 4)
    o.cyl(.02, 2.4, (0, -.95, 28.6), 'galva', 6)

@decor('minaret_eau', 'Tour d’eau en terre', teinte=('enduit_t',), reduit=(.5, .2))
def _(o):
    with o.en(R('Z', 22.5)): o.tour([(2.35, -1.5), (2.3, .8), (2.1, .9), (1.85, 9), (1.7, 15), (1.95, 15.6), (2.3, 16.1), (2.3, 16.5), (.01, 16.52)], 'enduit_t', 8)
    for i in range(16):
        with o.en(R('Z', i * 22.5)): o.boite((.42, .20, .75), (0, 2.0, 16.85), 'enduit_t', .05, 2, 0)
    o.tour([(1.15, 16.5), (1.15, 19.3), (1.32, 19.4), (1.32, 19.6), (1.22, 19.62), (1.25, 20.1), (1.05, 20.8), (.55, 21.3), (.12, 21.55), (.05, 22.2)], 'enduit_t', 32)
    for i in range(4):
        with o.en(R('Z', i * 90)): o.boite((.55, .12, 1.5), (0, 1.12, 17.9), 'noir', .02, 1, 0); [o.boite((.42, .30, .95), (0, 1.83 - .022 * z, z), 'noir', .02, 1, 0) for z in (4.5, 9.8)]
    o.boite((1.4, .5, 2.5), (0, 1.95, 1.2), 'pierre_t', .03, 1, 0); o.boite((1.0, .1, 2.05), (0, 2.18, 1.05), 'bois_g', .01, 1, 0); o.boule(.16, (0, 0, 22.2), 'cuivre', 12, 8)

@decor('moulin', 'Moulin à vent', teinte=('chaux',), reduit=(.45, .18))
def _(o):
    o.tour([(3.0, -1.5), (2.95, .3), (2.80, .4), (2.45, 5), (2.15, 9.4), (2.25, 9.5), (2.25, 9.7), (.01, 9.71)], 'chaux', 40); o.tour([(2.55, 9.55), (2.55, 9.7), (1.6, 11.3), (.7, 12.6), (.08, 13.5)], 'bois_g', 24)
    for z in (4.4, 7.4):
        for i in range(3):
            with o.en(R('Z', 60 + i * 95 + z * 9)): r = 2.80 - .07 * z; o.boite((.8, .24, 1.0), (0, r - .02, z), 'pierre_t', .015, 1, 0); o.boite((.56, .12, .76), (0, r + .07, z), 'vitre', 0, 1, 0)
    with o.en(R('Z', 90)): o.boite((1.4, .40, 2.5), (0, 2.68, 1.45), 'pierre_t', .03, 1, 0); o.boite((1.1, .1, 2.1), (0, 2.86, 1.3), 'bois_g', .01, 1, 0); o.boite((1.7, 1.2, 1.7), (0, 3.2, -.62), 'pierre_t', .03, 1, 0)
    with o.en(T(0, 2.0, 10.9), R('X', 7)):
        o.cyl(.20, 2.4, (0, .1, 0), 'bois_f', 12, 'Y'); o.boite((.5, .4, .5), (0, 1.15, 0), 'bois_f', .03, 1, 0)
        for k in range(4):
            with o.en(R('Y', 24 + 90 * k)):
                o.boite((.17, .15, 7.0), (0, 1.15, 3.6), 'bois_f', .01, 1, 0); [o.boite((1.5, .04, .06), (.62, 1.2, 1.5 + i * .46), 'bois_g', 0, 1, 0) for i in range(12)]; [o.boite((.05, .04, 5.3), (x, 1.23, 4.05), 'bois_g', 0, 1, 0) for x in (.70, 1.34)]
                if k % 2: o.nappe(lambda u, v: (1.32 - 1.22 * u, 1.275 + .05 * sin(pi * u), 1.5 + 5.0 * v), 6, 3, 'papier', ep=.006)

@decor('eolienne', 'Éolienne de pompage', reduit=(.45, .16))
def _(o):
    treillis(o, 3.3, .5, .1, 14, 5, 'galva', .10, .05); o.boite((1.1, 1.1, .08), (0, 0, 12.6), 'bois_g', .01, 1, 0); o.cyl(.035, 13.6, (0, 0, 7.0), 'galva', 6); echelle(o, 1.35, .2, 2.4, crin=False)
    with o.en(T(0, 0, 14.4)):
        o.boite((.36, .7, .42), (0, 0, 0), 'fonte', .04, 2); o.cyl(.05, 1.0, (0, .6, 0), 'acier_g', 8, 'Y'); o.boite((.05, 2.3, .06), (0, -1.4, .05), 'galva', 0, 1, 0); o.boite((.02, 1.4, 1.2), (0, -2.9, .05), 'peint_r', 0, 1, 0)
        for r in (.85, 1.70): o.tube([(r * cos(2 * pi * i / 28), 1.02, r * sin(2 * pi * i / 28)) for i in range(29)], .016, 'galva', 5)
        for i in range(18):
            with o.en(R('Y', i * 20)): o.nappe(lambda u, v: ((.5 - u) * (.18 + .24 * v), 1.02 + .13 * (.5 - u) + .03 * sin(pi * u), .55 + 1.35 * v), 3, 1, 'galva', ep=.004)
        for i in range(6):
            with o.en(R('Y', i * 60)): o.boite((.03, .03, 1.7), (0, 1.0, .85), 'galva', 0, 1, 0)

@decor('pylone_radio', 'Pylône radio', reduit=(.4, .14))
def _(o):
    for i in range(4): treillis(o, 3.2 - i * .7, 2.5 - i * .7, .1 + i * 6.5, 6.6 + i * 6.5, 3, ('peint_r', 'peint_x')[i % 2], .12, .05, pied=1.5 if i == 0 else 0)
    o.cyl(.05, 5.0, (0, 0, 28.4), 'peint_r', 8); [o.boite((1.2 - i * .2, .03, .03), (0, 0, 27.6 + i * .7), 'galva', 0, 1, 0) for i in range(5)]
    for z, a, r in ((17.5, 20, .75), (20.4, 150, .55), (23.2, 260, .6)):
        with o.en(R('Z', a), T(0, 1.05 - (z - 17) * .055, z), R('X', -90)): o.tour([(.01, .10), (r * .5, .16), (r * .85, .32), (r, .46), (r + .02, .46), (r * .86, .28), (r * .5, .10), (.01, .02)], 'peint_x', 24); o.cyl(.03, .5, (0, 0, .3), 'galva', 6); o.cyl(.07, .5, (0, 0, -.18), 'galva', 8)
    o.boule(.14, (0, 0, 31.0), 'feu_r', 12, 8); o.boite((1.7, 1.4, 3.2), (.1, 0, .4), 'tole_t', .02, 1, 0); echelle(o, 1.42, 2.4, 9.5, crin=False)

@decor('pylone_cable', 'Pylône de téléphérique', reduit=(.45, .16))
def _(o):
    treillis(o, 3.4, 1.3, .1, 17, 6, 'peint_v', .15, .065); o.profil((-3.2, 0, 17.3), (3.2, 0, 17.3), .30, .42, 'peint_v', 'I', .025); o.boite((3.0, .9, .06), (0, 0, 17.56), 'galva', .005, 1, 0)
    for s in (-1, 1):
        o.boite((.12, 2.0, .24), (s * 2.9, 0, 17.0), 'peint_n', .02, 1, 0); [o.cyl(.20, .09, (s * 2.9 + .12, y, 17.08), 'gomme', 16, 'X') for y in (-.8, -.27, .27, .8)]; o.profil((s * .5, 0, 15.4), (s * 2.6, 0, 17.1), .10, .10, 'peint_v', 'O'); o.tube([(s * 2.9 + .12, -1.6, 17.26), (s * 2.9 + .12, 0, 17.30), (s * 2.9 + .12, 1.6, 17.26)], .025, 'acier_n', 6)
    echelle(o, 1.62, .3, 3.2, crin=False)

@decor('tour_guet', 'Tour de guet', teinte=('bois_g',), reduit=(.45, .18))
def _(o):
    P = ((-1, -1), (1, -1), (1, 1), (-1, 1)); b0, b1, H_ = 1.85, 1.35, 9.0; L = lambda z: b0 + (b1 - b0) * z / H_
    for x, y in P: o.tube([(x * b0 * 1.05, y * b0 * 1.05, -1.5), (x * b1, y * b1, H_)], .15, 'bois_n', 10)
    for a, b in ((.4, 3.2), (3.2, 6.1), (6.1, 9.0)):
        for j in range(4): (x0, y0), (x1, y1) = P[j], P[(j + 1) % 4]; p, q = L(a), L(b); o.planche_((x0 * p, y0 * p, a), (x1 * q, y1 * q, b), .18, .07); o.planche_((x1 * p, y1 * p, a), (x0 * q, y0 * q, b), .18, .07); o.planche_((x0 * q * 1.05, y0 * q * 1.05, b), (x1 * q * 1.05, y1 * q * 1.05, b), .22, .10)
    [o.boite((4.1, .27, .06), (0, -1.9 + i * .29, 9.12), 'bois_g', .004, 1, 0) for i in range(14)]
    for j in range(4):
        with o.en(R('Z', 90 * j)):
            for z in (9.65, 10.15): o.boite((3.9, .05, .14), (0, 1.93, z), 'bois_g', .006, 1, 0)
            [o.boite((.10, .10, 1.1), (x, 1.87, 9.65), 'bois_n', .006, 1, 0) for x in (-1.87, -.65, .65)]
            [o.boite((.285, .04, .95), (-1.05 + i * .30, 1.28, 9.63), 'bois_g', .004, 1, 0) for i in range(8)]; o.boite((.13, .13, 2.3), (-1.24, 1.24, 10.3), 'bois_n', .008, 1, 0); o.boite((2.3, .012, 1.05), (0, 1.25, 10.72), 'vitre', 0, 1, 0); o.boite((.05, .05, 1.1), (0, 1.28, 10.7), 'bois_n', 0, 1, 0); o.boite((2.6, .10, .14), (0, 1.27, 11.35), 'bois_n', .006, 1, 0)
    with o.en(R('Z', 45)): o.tour([(.02, 11.40), (2.95, 11.39), (2.95, 11.52), (.10, 13.1)], 'ardoise_e', 4)
    echelle(o, 2.35, -.4, 10.1, 'bois_n', crin=False); o.cyl(.02, 1.4, (0, 0, 13.6), 'galva', 6)

@decor('grue_quai', 'Grue de quai', teinte=('peint_j',), reduit=(.4, .15))
def _(o):
    for x in (-1.8, 1.8):
        for y in (-1.8, 1.8): o.profil((x, y, .3), (x * .62, y * .62, 6.2), .34, .34, 'peint_j', 'O'); o.boite((.7, .7, 1.9), (x, y, -.6), 'beton', .03, 1, 0)
        o.profil((x * .8, -1.45, 3.2), (x * .8, 1.45, 3.2), .2, .2, 'peint_j', 'O')
    for y in (-1.45, 1.45): o.profil((-1.45, y, 3.2), (1.45, y, 3.2), .2, .2, 'peint_j', 'O')
    o.boite((3.0, 3.0, .35), (0, 0, 6.3), 'peint_j', .03, 1, 0); o.cyl(1.1, .5, (0, 0, 6.7), 'acier_n', 28); o.boite((2.5, 4.4, .3), (0, -.7, 7.1), 'peint_j', .03, 1, 0); o.boite((2.2, 1.7, 2.0), (0, -1.9, 8.2), 'peint_g', .04, 1, 0); o.boite((2.3, .7, 1.1), (0, -3.15, 7.9), 'beton', .04, 1, 0)
    o.boite((1.1, 1.3, 1.9), (.70, .6, 8.2), 'peint_j', .04, 1, 0); o.boite((.9, .03, 1.0), (.70, 1.27, 8.5), 'vitre', 0, 1, 0); [o.boite((.03, .9, 1.0), (.70 + s * .57, .65, 8.5), 'vitre', 0, 1, 0) for s in (-1, 1)]
    A, B = Vector((-.5, .9, 7.4)), Vector((-.5, 9.5, 19.5)); d = B - A; q = d.to_track_quat('X', 'Z').to_matrix().to_4x4(); L = d.length; n = 15
    with o.en(T(*A), q):
        for y in (-.35, .35):
            for z in (-.35, .35): o.boite((L, .09, .09), (L / 2, y, z), 'peint_j', 0, 1, 0)
        for i in range(n):
            a, b = L * i / n, L * (i + 1) / n; s = 1 if i % 2 else -1
            for y in (-.35, .35): o.profil((a, y, -.35 * s), (b, y, .35 * s), .05, .05, 'peint_j', 'O'); o.profil((a, -.35 * s, y), (b, .35 * s, y), .05, .05, 'peint_j', 'O')
    o.profil((-.5, -1.6, 9.1), (-.5, -1.0, 13.0), .18, .18, 'peint_j', 'O'); o.tube([(-.5, -1.0, 13.0), tuple(B)], .025, 'acier_n', 6); o.tube([tuple(B), (-.5, 9.6, 6.6)], .02, 'acier_n', 6); o.cyl(.35, .14, (-.5, 9.5, 19.5), 'acier_n', 18, 'X')
    o.boite((.34, .22, .5), (-.5, 9.6, 6.4), 'peint_n', .03, 1, 0); o.tube([(-.5, 9.6, 6.15), (-.5, 9.6, 5.9), (-.5, 9.75, 5.75), (-.5, 9.6, 5.62), (-.5, 9.48, 5.72)], .04, 'acier_n', 7); echelle(o, 1.95, .4, 6.3, crin=False)


# ------------------------------------------------------------------ petits lieux du bord de route
def mur_ruine(o, a, b, h0, h1, ep=.5, graine=0., trou=None):
    """Mur de moellons à la crête rongée, de a à b ; `trou` : (début, fin, bas, haut) d'une baie, en mètres."""
    a, b = Vector((*a, 0)), Vector((*b, 0)); d = b - a; L = d.length; n = max(4, int(L / .32)); q = d.to_track_quat('X', 'Z').to_matrix().to_4x4()
    X = [L * i / n for i in range(n + 1)]; cr = [max(.35, (h0 + (h1 - h0) * i / n) * (1 + .30 * noise.noise(Vector((i * .5 + graine, graine, 2)))) + .13 * ((i * 7 + int(graine)) % 3 - 1)) for i in range(n + 1)]; y = ep / 2
    def pan(i, z0, z1, g, dr):                                                                             # tranche d'un pas : deux parements, crête, dessous et joues libres
        (a0, a1), (b0, b1) = z0, z1; x0, x1 = X[i], X[i + 1]; F = [[(x0, -y, a0), (x1, -y, a1), (x1, -y, b1), (x0, -y, b0)], [(x1, y, a1), (x0, y, a0), (x0, y, b0), (x1, y, b1)], [(x0, -y, b0), (x1, -y, b1), (x1, y, b1), (x0, y, b0)], [(x0, y, a0), (x1, y, a1), (x1, -y, a1), (x0, -y, a0)]]
        if g: F.append([(x0, y, a0), (x0, -y, a0), (x0, -y, b0), (x0, y, b0)])
        if dr: F.append([(x1, -y, a1), (x1, y, a1), (x1, y, b1), (x1, -y, b1)])
        for k, f in enumerate(F): o.brut(f, [[0, 1, 2, 3]], 'moellon', [[(p[0], p[2]) if k < 2 else (p[0], p[1]) if k < 4 else (p[1], p[2]) for p in f]])
    with o.en(T(*a), q):
        for i in range(n):
            t = lambda k: bool(trou) and 0 <= k < n and trou[0] < (X[k] + X[k + 1]) / 2 < trou[1]; c = (cr[i], cr[i + 1])
            if not t(i): pan(i, (-1.2, -1.2), c, i == 0 or t(i - 1), i == n - 1 or t(i + 1)); continue
            pan(i, (-1.2, -1.2), (trou[2], trou[2]), False, False)
            if min(c) > trou[3] + .25: pan(i, (trou[3], trou[3]), c, False, False)
        if trou: o.boite((trou[1] - trou[0] + .5, ep * 1.06, .22), ((trou[0] + trou[1]) / 2, 0, trou[3] + .08), 'bois_n', .02, 1, 0) if min(cr[int(n * trou[0] / L):int(n * trou[1] / L) + 2]) > trou[3] + .25 else None
        for i in range(2, n - 1, 3):                                                                       # moellons descellés sur la crête
            if not (trou and trou[0] - .3 < X[i] < trou[1] + .3): o.caillou(.15 + .05 * (i % 2), (X[i], (i % 3 - 1) * .08, cr[i] + .03), 'moellon', (1.2, .9, .7), 7)
def eboulis(o, c, r, n=16):
    g = o.rnd; o.tas(r, r * .35, 'moellon', (*c, 0), 16, 5)
    for _ in range(n): a, q = g.uniform(0, 6.28), r * g.uniform(.3, 1.3); o.caillou(g.uniform(.10, .24), (c[0] + q * cos(a), c[1] + q * sin(a), .08), 'moellon', (1, .8, .7), 7)

@decor('ruine_a', 'Maison en ruine', reduit=(.5, .2))
def _(o):
    mur_ruine(o, (-4.4, -3.2), (4.4, -3.2), 3.0, 5.2, graine=3, trou=(5.6, 6.7, .9, 2.4)); mur_ruine(o, (-4.4, -2.95), (-4.4, 3.2), 3.2, 1.2, graine=11, trou=(1.6, 2.5, .9, 2.1)); mur_ruine(o, (4.4, -2.95), (4.4, 1.4), 5.0, .9, graine=17); mur_ruine(o, (-4.4, 3.2), (-1.2, 3.2), 1.6, .6, graine=23)
    o.boite((1.7, .8, 6.2), (2.0, -2.6, 2.2), 'moellon', .04, 1, 0); o.boite((1.1, .5, 1.2), (2.0, -2.3, .6), 'noir', .02, 1, 0); eboulis(o, (1.6, 1.6), 1.7); eboulis(o, (-2.6, -.8), 1.1, 9)
    for a, b in (((-3.9, 2.7, .3), (.4, -2.6, 2.4)), ((-1.8, 2.2, .2), (2.9, .4, .9)), ((3.6, -2.4, 3.6), (.6, 2.0, .3))): o.planche_(a, b, .18, .20, 'bois_n')
@decor('ruine_b', 'Bergerie en ruine', reduit=(.5, .2))
def _(o):
    mur_ruine(o, (-4.4, -3.2), (4.4, -3.2), 1.8, 2.4, graine=41); mur_ruine(o, (4.4, -2.95), (4.4, 2.95), 2.6, 4.4, graine=47, trou=(2.4, 3.3, 1.0, 2.2)); mur_ruine(o, (-4.4, -2.95), (-4.4, 2.95), 2.2, 1.4, graine=53); mur_ruine(o, (4.4, 3.2), (1.0, 3.2), 4.0, 2.4, graine=59); mur_ruine(o, (-1.0, 3.2), (-4.4, 3.2), 2.2, 1.2, graine=61)
    for i in range(4): x = 3.7 - i * 1.15; o.planche_((x, -3.1, 2.4), (x, 3.0, 3.1 - i * .35), .16, .18, 'bois_n')
    for i in range(7): o.planche_((4.1, -2.6 + i * .5, 2.75 + i * .03), (1.6 + (i % 3) * .5, -2.6 + i * .5, 2.62 + i * .02), .34, .03)
    eboulis(o, (-1.8, .4), 1.9, 20); eboulis(o, (2.6, 1.8), 1.0, 8)
@decor('oratoire_a', 'Oratoire', teinte=('enduit_t',), reduit=(.55, .25))
def _(o):
    o.boite((1.7, 1.4, 2.2), (0, -.1, -.1), 'moellon', .03, 1, 0); o.boite((1.85, 1.55, .12), (0, -.1, 1.04), 'pierre_t', .02, 1, 0); f = cintre(.9, 1.35, False); X = lambda u: .45 * cos(pi * u)
    for s in (-1, 1): o.boite((.28, 1.2, 1.6), (s * .59, -.12, 1.9), 'enduit_t', .015, 1, 0)
    o.boite((.90, .25, 1.6), (0, -.59, 1.9), 'enduit_t', 0, 1, 0); o.nappe(lambda u, v: (X(u), .47, 1.1 + f(X(u)) + v * (1.6 - f(X(u)))), 14, 1, 'enduit_t'); o.nappe(lambda u, v: (X(u), .47 - .94 * (1 - v), 1.1 + f(X(u))), 14, 1, 'enduit_t')
    o.boite((1.5, 1.2, .16), (0, -.12, 2.75), 'pierre_t', .02, 1, 0)
    for s in (-1, 1):
        with o.en(T(s * .46, -.1, 3.12), R('Y', s * 36)): o.boite((1.18, 1.55, .09), (0, 0, 0), 'tuile', .01, 1, 0)
    o.brut([(-.72, .44, 2.83), (.72, .44, 2.83), (0, .44, 3.36), (-.72, -.70, 2.83), (.72, -.70, 2.83), (0, -.70, 3.36)], [[1, 0, 2], [3, 4, 5]], 'enduit_t'); o.tour([(.13, 1.12), (.17, 1.14), (.10, 1.45), (.13, 1.62), (.07, 1.78), (.01, 1.80)], 'peint_b', 14); o.boule(.075, (0, 0, 1.86), 'pierre_t', 12, 8); croix(o, 3.3, .45)
    for s in (-1, 1): o.tour([(.01, 0), (.07, 0), (.09, .15), (.08, .16)], 'terre_cuite', 12) if False else o.cyl(.08, .15, (s * .32, .30, 1.18), 'terre_cuite', 12, r2=.06)
@decor('oratoire_b', 'Calvaire', reduit=(.55, .25))
def _(o):
    for i, (l, z) in enumerate(((2.2, .10), (1.6, .36), (1.05, .62))): o.boite((l, l, .27 if i else 1.6), (0, 0, z if i else z - .66), 'pierre_t', .03, 1, 0)
    o.boite((.62, .62, .75), (0, 0, 1.12), 'pierre_t', .03, 1, 0); o.boite((.74, .74, .10), (0, 0, 1.53), 'pierre_t', .02, 1, 0); o.tour([(.17, 1.56), (.15, 2.4), (.12, 3.1), (.20, 3.18), (.20, 3.28), (.10, 3.3)], 'pierre_t', 8); o.boite((.16, .14, 1.15), (0, 0, 3.8), 'pierre_t', .025, 1, 0); o.boite((.80, .14, .16), (0, 0, 3.98), 'pierre_t', .025, 1, 0)

if __name__ == '__main__': exporte_lot('reperes', 'Clochers et repères')
