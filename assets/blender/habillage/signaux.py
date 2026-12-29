"""Panneaux d'approche : « GARAGE » et sa flèche, quatre façons selon le pays, un côté par clé (_d : à droite, _g : à gauche, vu du conducteur).
Lettres et flèche en vrai relief : lisibles de loin sans texture, et rien de confondu qui scintille."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *

LARGE, HAUT, BAS = 2.4, 1.16, 1.25  # le bas passe au-dessus des herbes
H['planche_p'] = ('#b34a30', 0, .75, 'planches', 1.1, 2); H['lettre_b'] = ('#f6f1e4', 0, .6, 'patine', .7, 1); H['lettre_n'] = ('#0a1428', 0, .85, 'grain', .7, 0);  # bleu nuit, mat : il reste sombre dans les phares
base.BOIS.add('planche_p')
for _n in ('planche_p', 'lettre_b', 'lettre_n'): outils2.MATS[_n] = (H[_n][0], H[_n][1], H[_n][2], {})
PLATS = []
MODE = ''  # '' : tout en relief ; 'fond' : sans lettres ; 1 ou 2 : lettres seules, à plat, pour les niveaux lointains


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
          'R': [([(.10, 0), (.10, .90), (.58, .90), (.58, .47), (.30, .47)], .17), ([(.12, .47), (.42, .47)], 0), ([(.33, .47), (.57, 0)], 0)], 'E': [([(.58, .90), (.10, .90), (.10, .10), (.58, .10)], 0), ([(.12, .50), (.50, .50)], 0)]}


def _pose(p, poly, y, ep, m, b=.002):
    """Contour (u, z), u vers la droite du lecteur placé en +Y, posé sur le plan y. Le repère XZ retourne déjà l'axe des x."""
    q = [(u, z) for u, z in poly]; aire = sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(q, q[1:] + q[:1])); q = q if aire > 0 else q[::-1]
    with p.en(T(0, y, 0), XZ): p.plaque(q, ep, m, b, 1)


def _plat(p, poly, y, m, bande=True):
    """Même contour, face avant seule : l'allègement automatique rongeait les barres du A, du G et du E."""
    n = len(poly) // 2; PLATS.append(([(-u, y, z) for u, z in poly], [[i, 2 * n - 1 - i, 2 * n - 2 - i, i + 1] for i in range(n - 1)] if bande else [list(range(len(poly)))], m))


def mot(p, y, z, h, m, ep=.010, l=.785, trait=.185, bois=False, large=.475, x=0):
    """`h` : hauteur des lettres ; `large` : chasse. Hautes et étroites, elles remplissent la planche dans les deux sens."""
    if MODE == 'fond': return
    g = random.Random(6); pas = l * large; x0 = x - pas * 6 / 2 + (pas - .68 * large) / 2
    for i, c in enumerate('GARAGE'):
        dz, a = (g.uniform(-.008, .008), g.uniform(-1.6, 1.6)) if bois else (0, 0); ca, sa = cos(math.radians(a)), sin(math.radians(a))
        for k, (P, r) in enumerate(LETTRE[c]):
            Q = _trait(_arrondi(P, 0 if bois or MODE == 2 else r, 2 if MODE else 4), trait); Q = [(x0 + i * pas + large * u * ca - h * v * sa, z + dz + large * u * sa + h * v * ca) for u, v in (Q[len(Q) // 2:][::-1] + Q[:len(Q) // 2][::-1] if MODE else Q)]
            if MODE: _plat(p, Q, y + ep - .001 * k, m)
            else: _pose(p, Q, y - .003 * k, ep, m)


def fleche(p, s, y, z, l, h, m, ep=.010):
    """Flèche pleine ; s = 1 vers la droite du lecteur."""
    if MODE == 'fond': return
    t = h * .17; q = h * .62
    if MODE:
        for P in ([(-l / 2, -t), (l / 2 - q, -t), (l / 2 - q, t), (-l / 2, t)], [(l / 2 - q, -h / 2), (l / 2, 0), (l / 2 - q, h / 2)]): _plat(p, [(s * u, z + v) for u, v in (P if s > 0 else P[::-1])], y + ep, m, False)
        return
    _pose(p, [(s * u, z + v) for u, v in ((-l / 2, -t), (l / 2 - q, -t), (l / 2 - q, -h / 2), (l / 2, 0), (l / 2 - q, h / 2), (l / 2 - q, t), (-l / 2, t))], y, ep, m)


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
    p.facade(LARGE, HAUT, .008, (0, .008, BAS + HAUT / 2), 'peint_b', .07, .003); p.facade(LARGE - .004, HAUT - .004, .004, (0, .002, BAS + HAUT / 2), 'peint_g', .07, 0)
    for k in (-1, 1): p.boite((.012, .020, HAUT - .17), (k * (LARGE / 2 - .012), -.009, BAS + HAUT / 2), 'peint_g', .002); p.boite((LARGE - .17, .020, .012), (0, -.009, BAS + HAUT / 2 + k * (HAUT / 2 - .012)), 'peint_g', .002)  # dos gris, bords pliés
    p.facade(LARGE - .07, HAUT - .07, .008, (0, .015, BAS + HAUT / 2), 'peint_c', .05, .002)
    mot(p, .019, BAS + .445, .635, 'lettre_n', large=.482, trait=.205); fleche(p, s, .019, BAS + .235, 1.35, .35, 'peint_r')
    p.vis([(k * (LARGE / 2 - .10), .021, z) for k in (-1, 1) for z in (BAS + .10, BAS + HAUT - .10)], 'zinc', .012)


def bois(p, s):
    g = p.rnd; n = 5; H = HAUT / n; [p.poteau((k * .70, -.075, -.35), BAS + HAUT + .43 + .05 * k, .055, 'pieu', 12, penche=(.012 * k, 0)) for k in (-1, 1)]
    for i in range(n):  # planches taillées en pointe du côté où l'on tourne
        z0, z1 = BAS + i * H + .006, BAS + (i + 1) * H - .006; m = lambda z: LARGE / 2 + .20 - .34 * abs((z - BAS) / HAUT * 2 - 1); q = -LARGE / 2 + g.uniform(-.03, .03); d = g.uniform(-.004, .004)
        P = [(s * q, z0 + d), (s * m(z0), z0 + d), *([(s * m(BAS + HAUT / 2), BAS + HAUT / 2)] if i == n // 2 else []), (s * m(z1), z1 + d), (s * (q + g.uniform(-.012, .012)), z1 + d)]; y = g.uniform(-.002, .002)
        _pose(p, P, y - .006, .014, 'planche_p', .003); _pose(p, P, y - .020, .014, 'planche', .003)  # peintes devant, bois nu derrière
        p.vis([(k * .70 + j, .010, (z0 + z1) / 2 + j * .5) for k in (-1, 1) for j in (-.025, .025)], 'rouille', .007)
    for x in (-.24, .24): p.boite((.095, .024, HAUT - .10), (x, -.032, BAS + HAUT / 2), 'planche_n', .004, 1, 2); p.vis([(x + j, -.045, BAS + (i + .5) * H + j) for i in range(n) for j in (-.022, .022)], 'rouille', .006)  # tasseaux
    mot(p, .012, BAS + .455, .600, 'lettre_b', .014, trait=.205, bois=True, large=.472, x=-s * .045); fleche(p, s, .012, BAS + .235, 1.45, .40, 'lettre_b', .014)


def beton(p, s):
    pieds(p, 'beton', .055, .78, BAS + HAUT * .55, True, -.075)
    p.facade(LARGE, HAUT, .075, (0, -.018, BAS + HAUT / 2), 'pierre_t', .03, .010); e = .055
    for w, h, x, z in ((LARGE - .10, e, 0, .075), (LARGE - .10, e, 0, HAUT - .075), (e, HAUT - .15 - e, -LARGE / 2 + .0775, HAUT / 2), (e, HAUT - .15 - e, LARGE / 2 - .0775, HAUT / 2)): p.boite((w, .016, h), (x, .026, BAS + z), 'peint_r', .004)  # cadre moulé
    for w, h, x, z in ((LARGE - .06, .07, 0, .065), (LARGE - .06, .07, 0, HAUT - .065), (.07, HAUT - .20, -LARGE / 2 + .065, HAUT / 2), (.07, HAUT - .20, LARGE / 2 - .065, HAUT / 2), (LARGE - .20, .05, 0, HAUT * .62)): p.boite((w, .022, h), (x, -.062, BAS + z), 'beton', .005)  # nervures coulées au dos
    mot(p, .018, BAS + .430, .600, 'peint_r', .020, large=.462); fleche(p, s, .018, BAS + .262, 1.30, .315, 'peint_r', .020)
    for k in (-1, 1): p.boite((.16, .10, .05), (k * .78, -.075, BAS + .02), 'beton', .006)


def desert(p, s):
    """Tôle sablée, pointe découpée, bord gondolé, trous de rouille."""
    pieds(p, 'rouille', .028); brides(p, .028, m='rouille'); L, g = LARGE / 2, .0
    def f(u, v):
        z = BAS + v * HAUT; x = -L + u * (2 * L + .16 - .30 * abs(2 * v - 1)); bord = max(0, abs(2 * u - 1) - .86) / .14; return (-s * x, .002 * sin(9 * u + 1) * sin(5 * v) - .022 * bord ** 2 * (v if u > .5 else 1 - v) ** 3 - .004, z)  # seuls les coins sont tordus : les lettres restent collées
    p.nappe(f if s < 0 else (lambda u, v: f(1 - u, v)), 26, 10, 'zinc', None, .004, 'peint_j')  # la face lue est celle de l'épaisseur
    for z in (BAS + .22, BAS + HAUT - .22): p.boite((LARGE - .5, .020, .04), (0, -.024, z), 'rouille', .003)
    for x in (-.26, .26): p.boite((.045, .014, HAUT - .12), (x, -.024, BAS + HAUT / 2), 'zinc', .003)
    mot(p, .002, BAS + .430, .640, 'fonte_n', .009, large=.460, x=-s * .055); fleche(p, s, .002, BAS + .230, 1.40, .35, 'fonte_n', .009)
    r = p.rnd
    for _ in range(7): x, z = r.uniform(-.95, .95), BAS + r.uniform(.08, 1.0); p.cyl(r.uniform(.010, .017), .003, (x, .0075, z), 'rouille', 10, 'Y')  # impacts de gravier
    p.vis([(k * .72, .009, z) for k in (-1, 1) for z in (BAS + .22, BAS + HAUT - .22)], 'rouille', .011)


LOIN, _auto = {}, base._reduit


def _reduit(src, nom, cible, mini):
    """Fond allégé comme d'habitude, lettres dessinées à plat pour ce niveau."""
    global MODE
    if nom[:-3] not in LOIN: return _auto(src, nom, cible, mini)
    f, s = LOIN[nom[:-3]]; O = []
    for mode in ('fond', int(nom[-1])):
        MODE = mode; PLATS.clear(); q = Decor(nom[:-3], '', solide=True); f(q, s)
        if mode != 'fond':
            q = Decor(nom[:-3], '', solide=True)
            for a in PLATS: q.brut(*a)
        O.append(q.objet())
    MODE = ''; fond, mots = O; me = base._cuit(fond, nom + '_f'); n = base._tri(mots); a = _auto(me, nom, max(160, cible - n), mini); bpy.data.objects.remove(fond)
    bpy.context.view_layer.update(); x = base._cuit(a, nom + '_x'); a.modifiers.clear(); a.vertex_groups.clear(); a.data = x
    bpy.ops.object.select_all(action='DESELECT'); mots.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.join(); return a


base._reduit = _reduit
for _n, _f, _t in (('emaille', emaille, 'tôle émaillée'), ('bois', bois, 'planches peintes'), ('beton', beton, 'béton moulé'), ('desert', desert, 'tôle sablée')):
    for _c, _s, _q in (('d', 1, 'à droite'), ('g', -1, 'à gauche')): decor(f'panneau_garage_{_n}_{_c}', f'Garage {_q}, {_t}', solide=True, reduit=(.45, .22))(lambda p, f=_f, s=_s: f(p, s)); LOIN[f'panneau_garage_{_n}_{_c}'] = (_f, _s)

exporte_lot('signaux', 'Panneaux d’approche')
