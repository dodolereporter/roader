"""Panneaux d'approche : « GARAGE » et sa flèche, quatre façons selon le pays, un côté par clé (_d : à droite, _g : à gauche, vu du conducteur).
Lettres et flèche en vrai relief : lisibles de loin sans texture, et rien de confondu qui scintille."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *

LARGE, HAUT, BAS = 2.2, 1.10, 1.25  # le bas passe au-dessus des herbes


def _arrondi(P, r, n=4):
    """Ligne brisée aux coins arrondis."""
    if r <= 0: return P
    o = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        a, b, c = (Vector((*q, 0)) for q in (a, b, c)); u, v = (a - b), (c - b); k = min(r, u.length / 2, v.length / 2); p, q = b + u.normalized() * k, b + v.normalized() * k
        o += [tuple((p * (1 - t) ** 2 + b * 2 * t * (1 - t) + q * t * t)[:2]) for t in (i / n for i in range(n + 1))]
    return o + [P[-1]]


def _trait(P, e):
    """Contour d'un trait d'épaisseur e le long d'une ligne."""
    g, d = [], []
    for i, p in enumerate(P):
        a, b = Vector(P[max(0, i - 1)]), Vector(P[min(len(P) - 1, i + 1)]); u = (Vector(p) - a).normalized() if i else (b - Vector(p)).normalized(); v = (b - Vector(p)).normalized() if i < len(P) - 1 else u; t = (u + v).normalized(); n = Vector((-t.y, t.x)); k = e / 2 / max(.5, n.dot(Vector((-u.y, u.x)))); g.append(tuple(Vector(p) + n * k)); d.append(tuple(Vector(p) - n * k))
    return d + g[::-1]


LETTRE = {'G': [([(.58, .70), (.58, .90), (.10, .90), (.10, .10), (.58, .10), (.58, .47), (.34, .47)], .17)], 'A': [([(.10, 0), (.10, .90), (.58, .90), (.58, 0)], .22), ([(.12, .38), (.56, .38)], 0)],
          'R': [([(.10, 0), (.10, .90), (.58, .90), (.58, .47), (.12, .47)], .17), ([(.33, .47), (.57, 0)], 0)], 'E': [([(.58, .90), (.10, .90), (.10, .10), (.58, .10)], 0), ([(.12, .50), (.50, .50)], 0)]}


def _pose(p, poly, y, ep, m, b=.002):
    """Contour (u, z), u vers la droite du lecteur placé en +Y, posé sur le plan y."""
    q = [(-u, z) for u, z in poly]; aire = sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(q, q[1:] + q[:1])); q = q if aire > 0 else q[::-1]
    with p.en(T(0, y, 0), XZ): p.plaque(q, ep, m, b, 1)


def mot(p, y, z, h, m, ep=.010, l=.80, trait=.165, bois=False):
    g = p.rnd; pas = l * h; x0 = -pas * 6 / 2 + (pas - .68 * h) / 2
    for i, c in enumerate('GARAGE'):
        dz, a = (g.uniform(-.008, .008), g.uniform(-1.6, 1.6)) if bois else (0, 0); ca, sa = cos(math.radians(a)), sin(math.radians(a))
        for k, (P, r) in enumerate(LETTRE[c]):
            Q = _trait(_arrondi(P, 0 if bois else r), trait); _pose(p, [(x0 + i * pas + h * (u * ca - v * sa), z + dz + h * (u * sa + v * ca)) for u, v in Q], y - .0006 * k, ep, m)


def fleche(p, s, y, z, l, h, m, ep=.010):
    """Flèche pleine ; s = 1 vers la droite du lecteur."""
    t = h * .17; q = h * .62; _pose(p, [(s * u, z + v) for u, v in ((-l / 2, -t), (l / 2 - q, -t), (l / 2 - q, -h / 2), (l / 2, 0), (l / 2 - q, h / 2), (l / 2 - q, t), (-l / 2, t))], y, ep, m)


def pieds(p, m, r=.032, x=.72, haut=BAS + HAUT, carre=False, y=-.055):
    for k in (-1, 1):
        if carre: p.boite((r * 2, r * 1.6, haut + .30), (k * x, y, haut / 2 - .15), m, .006, 2)
        else: p.tube([(k * x, y, -.35), (k * x, y, haut)], r, m, 14); p.tourne((k * x, y, haut - .002), r, [(0, 0), (1.12, 0), (1.12, .012), (.8, .022), (0, .026)], m, 14)


def brides(p, r, x=.72, m='zinc', y=-.055):
    for k in (-1, 1):
        for z in (BAS + .22, BAS + HAUT - .22): p.tube([(k * x + (r + .004) * cos(a), y + (r + .004) * sin(a), z) for a in (2 * pi * i / 14 for i in range(14))], .006, m, 5, ferme=True); [p.cyl(.009, .016, (k * x + j * .062, .016, z), m, 6, 'Y') for j in (-1, 1)]


def emaille(p, s):
    pieds(p, 'fonte_v'); brides(p, .032)
    for z in (BAS + .22, BAS + HAUT - .22): p.boite((LARGE - .24, .022, .045), (0, -.012, z), 'zinc', .003)
    p.facade(LARGE, HAUT, .012, (0, .006, BAS + HAUT / 2), 'peint_b', .07, .003); p.facade(LARGE - .07, HAUT - .07, .008, (0, .015, BAS + HAUT / 2), 'peint_c', .05, .002)
    mot(p, .019, BAS + .55, .42, 'peint_b'); fleche(p, s, .019, BAS + .29, 1.25, .34, 'peint_r')
    p.vis([(k * (LARGE / 2 - .10), .021, z) for k in (-1, 1) for z in (BAS + .10, BAS + HAUT - .10)], 'zinc', .012)


def bois(p, s):
    g = p.rnd; n = 5; H = HAUT / n; [p.poteau((k * .70, -.075, -.35), BAS + HAUT + .43 + .05 * k, .055, 'pieu', 12, penche=(.012 * k, 0)) for k in (-1, 1)]
    for i in range(n):  # planches taillées en pointe du côté où l'on tourne
        z0, z1 = BAS + i * H + .006, BAS + (i + 1) * H - .006; m = lambda z: LARGE / 2 + .20 - .34 * abs((z - BAS) / HAUT * 2 - 1); q = -LARGE / 2 + g.uniform(-.03, .03); d = g.uniform(-.004, .004)
        _pose(p, [(s * q, z0 + d), (s * m(z0), z0 + d), *([(s * m(BAS + HAUT / 2), BAS + HAUT / 2)] if i == n // 2 else []), (s * m(z1), z1 + d), (s * (q + g.uniform(-.012, .012)), z1 + d)], -.020 + g.uniform(-.002, .002), .028, 'planche', .003); p.vis([(k * .70 + j, .010, (z0 + z1) / 2 + j * .5) for k in (-1, 1) for j in (-.025, .025)], 'rouille', .007)
    mot(p, .012, BAS + .55, .42, 'bois_c', .014, bois=True); fleche(p, s, .012, BAS + .29, 1.35, .34, 'bois_c', .014)


def beton(p, s):
    pieds(p, 'beton', .055, .78, BAS + HAUT * .55, True, -.075)
    p.facade(LARGE, HAUT, .075, (0, -.018, BAS + HAUT / 2), 'pierre_t', .03, .010); e = .055
    for w, h, x, z in ((LARGE - .10, e, 0, .075), (LARGE - .10, e, 0, HAUT - .075), (e, HAUT - .10, -LARGE / 2 + .075, HAUT / 2), (e, HAUT - .10, LARGE / 2 - .075, HAUT / 2)): p.boite((w, .016, h), (x, .026, BAS + z), 'peint_r', .004)  # cadre moulé
    mot(p, .018, BAS + .535, .39, 'peint_r', .020, l=.79); fleche(p, s, .018, BAS + .305, 1.20, .32, 'peint_r', .020)
    for k in (-1, 1): p.boite((.16, .10, .05), (k * .78, -.075, BAS + .02), 'beton', .006)


def desert(p, s):
    """Tôle sablée, pointe découpée, bord gondolé, trous de rouille."""
    pieds(p, 'rouille', .028); brides(p, .028, m='rouille'); L, g = LARGE / 2, .0
    def f(u, v):
        z = BAS + v * HAUT; x = -L + u * (2 * L + .16 - .30 * abs(2 * v - 1)); bord = max(0, abs(2 * u - 1) - .86) / .14; return (-s * x, .004 * sin(9 * u + 1) * sin(5 * v) - .030 * bord ** 2 * (v if u > .5 else 1 - v) - .004, z)
    p.nappe(f if s < 0 else (lambda u, v: f(1 - u, v)), 26, 10, 'peint_j', None, .004)
    for z in (BAS + .22, BAS + HAUT - .22): p.boite((LARGE - .5, .020, .04), (0, -.024, z), 'rouille', .003)
    mot(p, .005, BAS + .55, .42, 'fonte_n', .009); fleche(p, s, .005, BAS + .29, 1.30, .34, 'fonte_n', .009)
    r = p.rnd
    for _ in range(7): x, z = r.uniform(-.95, .95), BAS + r.uniform(.08, 1.0); p.cyl(r.uniform(.010, .017), .003, (x, .0075, z), 'rouille', 10, 'Y')  # impacts de gravier
    p.vis([(k * .72, .009, z) for k in (-1, 1) for z in (BAS + .22, BAS + HAUT - .22)], 'rouille', .011)


for _n, _f, _t in (('emaille', emaille, 'tôle émaillée'), ('bois', bois, 'planches peintes'), ('beton', beton, 'béton moulé'), ('desert', desert, 'tôle sablée')):
    for _c, _s, _q in (('d', 1, 'à droite'), ('g', -1, 'à gauche')): decor(f'panneau_garage_{_n}_{_c}', f'Garage {_q}, {_t}', solide=True, reduit=(.45, .22))(lambda p, f=_f, s=_s: f(p, s))

exporte_lot('signaux', 'Panneaux d’approche')
