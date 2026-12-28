"""Éléments de mobilier communs à plusieurs familles : caissons, portes, tiroirs, pots, livres, vaisselle."""
from base import *

DX = .018  # épaisseur des panneaux


def caisson(p, w, h, d, z0=.0, plinthe=.08, m='bois_clair', etageres=(), y0=0, dessus=True, fond='bois_clair'):
    """Carcasse ouverte devant. Le dos est en y0 - d/2, la face avant des chants en y0 + d/2."""
    e = DX; b = z0 + plinthe
    for k in (-1, 1): p.boite((e, d, h - plinthe), (k * (w / 2 - e / 2), y0, b + (h - plinthe) / 2), m, .0015, 1, 2)
    if plinthe: p.boite((w - .02, d - .06, plinthe), (0, y0 - .02, z0 + plinthe / 2), 'noir', .002)
    p.boite((w - 2 * e, d - .004, e), (0, y0 - .002, b + e / 2), m, .001, 1, 0)
    if dessus: p.boite((w - 2 * e, d - .004, e), (0, y0 - .002, z0 + h - e / 2), m, .001, 1, 0)
    p.boite((w - 2 * e, .008, h - plinthe - e), (0, y0 - d / 2 + .006, b + (h - plinthe) / 2), fond, 0, 1, 2)
    for z in etageres: p.boite((w - 2 * e, d - .04, .016), (0, y0 - .016, z), m, .001, 1, 0)


def porte(o, nom, x0, x1, z0, z1, y, gauche, m='vert', poig='etrier', ep=.019, angle=100, decor=None, mp='laiton', r=.008, fil=2):
    """Porte à charnières ; `gauche` : charnière du côté x0."""
    p = o.mobile(nom, (x0 if gauche else x1, y, (z0 + z1) / 2), 'Z', angle if gauche else -angle); w, h = x1 - x0 - .003, z1 - z0 - .003; c = ((x0 + x1) / 2, y + ep / 2, (z0 + z1) / 2)
    p.facade(w, h, ep, c, m, r, .003, fil); k = 1 if gauche else -1; xf = c[0] + k * (w / 2 - .035)
    if poig == 'etrier': p.poignee((xf, y + ep, z1 - .11 if z0 < .8 else z0 + .11), .12, mp, axe='Z')
    elif poig == 'trou':
        p.cyl(.0185, .002, (xf - k * .012, y + ep + .0005, c[2] - h * .28), 'noir', 20, 'Y'); p.tube(cercle(.0195, (xf - k * .012, y + ep + .0006, c[2] - h * .28), 20, 'xz'), .0032, 'bois', 6, ferme=True)
    elif poig == 'bouton': p.bouton((xf, y + ep, c[2]), .014, mp)
    for z in (z0 + .08, z1 - .08): p.cyl(.006, .035, ((x0 + .004 if gauche else x1 - .004), y + ep * .4, z), mp, 8)
    if decor: decor(p, c, w, h, y + ep)
    return p


def tiroir(o, nom, w, h, d, c, y, m='vert', mp='laiton', poig='etrier', course=.34, dedans=None, r=.008, fil=0):
    """Tiroir : façade en y, caisse derrière."""
    p = o.mobile(nom, (c[0], y, c[1]), 'Y', course=course); p.facade(w - .003, h - .003, .019, (c[0], y + .0095, c[1]), m, r, .003, fil)
    wi, hi = w - .05, h * .68; z = c[1] - .01
    for k in (-1, 1): p.boite((.011, d, hi), (c[0] + k * wi / 2, y - d / 2, z), 'bois_clair', .0015, 1, 1)
    p.boite((wi, .011, hi), (c[0], y - d, z), 'bois_clair', .001, 1, 0); p.boite((wi, d, .006), (c[0], y - d / 2, z - hi / 2 + .01), 'bois_clair', 0, 1, 1)
    if poig == 'etrier': p.poignee((c[0], y + .019, c[1] + h * .12), min(.13, w * .4), mp)
    elif poig == 'bouton': p.bouton((c[0], y + .019, c[1]), .014, mp)
    elif poig == 'coquille':
        with p.en(T(c[0], y + .019, c[1])): p.nappe(lambda u, v: (.038 * cos(pi * u), .020 * sin(pi * u) * sin(pi / 2 * v + .1), .012 - .026 * v), 10, 4, mp, ep=.0015)
    if dedans: dedans(o.contenu(nom, nom), c[0], y, z - hi / 2 + .013)
    return p


def pot(p, c, r, h, m='terre_cuite', evase=.78, bord=.18, terre=True):
    with p.en(T(*c)):
        p.tour([(0, 0), (r * evase - .003, 0), (r * evase, .003), (r * .95, h * (1 - bord)), (r * 1.0, h * (1 - bord) + .002), (r * 1.03, h - .004), (r * 1.01, h), (r * .93, h), (r * .90, h * .86), (0, h * .86)] if terre else [(0, 0), (r * evase - .003, 0), (r * evase, .003), (r * .95, h * (1 - bord)), (r, h * (1 - bord) + .002), (r * 1.03, h - .004), (r * 1.01, h), (r * .93, h), (r * .7, h * .1), (0, h * .1)], [m] * 8 + ['terre'] if terre else m, 28)
        if terre:
            r2 = p.rnd
            for _ in range(10): a, q = r2.random() * 6.28, r2.random() ** .5 * r * .8; p.boule(.004 + r2.random() * .005, (q * cos(a), q * sin(a), h * .862), 'terre', 6, 4)


def tasse(p, M_, m='email', bord='noir', h=.085, r=.041, motif=True, seg=28):
    """Tasse émaillée cerclée, avec la pastille de ROADER."""
    with p.en(M_):
        p.tour([(0, .002), (r * .9, .002), (r * .93, 0), (r * .98, .005), (r, .012), (r, h - .005), (r + .0022, h - .002), (r + .0018, h + .001), (r - .001, h + .001), (r - .0018, h - .006), (r - .002, .01), (0, .006)], [m] * 5 + [bord] * 4 + [m] * 2, seg)
        p.lisse([(r - .001, 0, h * .82), (r + .012, 0, h * .86), (r + .028, 0, h * .72), (r + .028, 0, h * .42), (r + .015, 0, h * .20), (r - .001, 0, h * .20)], .0042, m, 8, 4)
        if motif:
            for a0 in (90, 270): p.nappe(lambda u, v: ((r + .0005) * cos(math.radians(a0) + 1.9 * (u - .5)), (r + .0005) * sin(math.radians(a0) + 1.9 * (u - .5)), .008 + (h - .022) * v), 14, 2, 'imprime_email', _sous('coussin', .09, .12, .91, .88))


def _sous(rect, a, b, c, d):
    """Sous-rectangle d'un imprimé, en fractions."""
    x0, y0, x1, y1 = IMP[rect]; return [x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, x0 + (x1 - x0) * c, y0 + (y1 - y0) * d]


def livre(p, i, ep, h, d, M_):
    """Livre debout, dos vers +Y ; i : numéro du dos imprimé (0 à 11)."""
    u0, v0, u1, v1 = IMP['livres']; w = (u1 - u0) / 12; m = ('rouge', 'orange', 'vert', 'bleu', 'rouge', 'ocre', 'cuir', 'papier', 'vert', 'velours', 'orange', 'noir')[i % 12]; r = [u0 + w * (i % 12 + .05), v0, u0 + w * (i % 12 + .95), v1]
    with p.en(M_):
        for k in (-1, 1): p.boite((.0024, d, h), (k * (ep / 2 - .0012), -d / 2, h / 2), m, .0008, 1, 2)
        p.boite((ep - .005, d - .008, h - .008), (0, -d / 2 - .002, h / 2), 'papier', 0)
        p.nappe(lambda u, v: (ep / 2 * cos(pi * u), .005 * sin(pi * u), h * v), 8, 1, 'imprime', r)


def rang_livres(p, x0, x1, y, z, hmax=.24, d=.14, seed=1, penche=True):
    r = random.Random(seed); x = x0; i = r.randrange(12)
    while True:
        e = r.uniform(.016, .038); h = hmax * r.uniform(.72, 1); pe = penche and r.random() < .10
        if x + e + (h * .12 if pe else 0) > x1: break
        livre(p, i, e, h, d * r.uniform(.8, 1), T(x + e / 2, y - r.random() * .012, z) @ (R('Y', 6) if pe else Matrix())); x += e + .001 + (h * .105 if pe else 0); i += 1


def bocal(p, c, r, h, m='verre', dedans='terre_cuite', niveau=.6, couv='laiton'):
    with p.en(T(*c)):
        p.tour([(0, 0), (r * .92, 0), (r, .006), (r, h * .78), (r * .8, h * .88), (r * .8, h * .92)], m, 20)
        if dedans: p.tour([(0, .004), (r * .93, .004), (r * .94, h * niveau), (r * .5, h * (niveau + .02)), (0, h * (niveau + .015))], dedans, 18)
        if couv: p.tour([(0, h * .88), (r * .86, h * .88), (r * .88, h * .9), (r * .88, h * .985), (r * .82, h), (0, h)], couv, 20)


def flamme(p, c, r, h, m='flamme', seg=8):
    """Cœur clair en bas, orangé au milieu, pointe sombre : la teinte suit la hauteur de chaque face."""
    k0 = len(p.f); _flamme(p, c, r, h, m, seg)
    if m != 'flamme': return
    z0 = (p.m @ Vector(c)).z
    for i in range(k0, len(p.f)):
        t = (sum(p.v[k].z for k in p.f[i]) / len(p.f[i]) - z0) / h; p.mi[i] = p._mi('flamme_coeur' if t < .36 else 'flamme' if t < .66 else 'flamme_pointe')


def _flamme(p, c, r, h, m, seg):
    if h < .08:
        with p.en(T(*c)): p.tour([(0, 0), (r * .7, h * .06), (r, h * .22), (r * .8, h * .45), (r * .4, h * .75), (0, h)], m, seg)
        return
    # grande flamme : langue ondulante, large en bas, avec une langue secondaire
    g = p.rnd
    for k, (l, e) in enumerate(((1, 1), (.62, .7))):
        a, b = g.random() * 6.28, g.random() * 6.28; o = Vector((cos(a), sin(a), 0)) * r * .9 * k; q = Vector((cos(b), sin(b), 0)); n = 13
        P = [Vector(c) + o + q * r * (.75 * sin(t * 5 + a) * t) + Vector((0, 0, h * l * t)) for t in (i / 6 for i in range(7))]
        p.lisse(P, [r * e * (.55 + 1.5 * t) * max(0, 1 - t) ** 1.15 * 1.25 + .0003 for t in (i / 18 for i in range(19))], m, seg + 2, 3)


def casserole(p, M_, r, h, m, manche=True, couv=True):
    with p.en(M_):
        p.tour([(0, 0), (r * .92, 0), (r * .99, .006), (r, .014), (r, h - .004), (r + .004, h), (r - .002, h + .001), (r - .004, h - .004), (r - .005, .010), (0, .006)], [m] * 4 + ['noir'] * 3 + ['creme'] * 2, 30)
        if manche == 2: [p.lisse([(k * r * .98, -.03, h * .72), (k * (r + .03), -.024, h * .76), (k * (r + .034), 0, h * .77), (k * (r + .03), .024, h * .76), (k * r * .98, .03, h * .72)], .0052, 'noir', 8, 4) for k in (-1, 1)]
        elif manche: p.lisse([(r * .98, 0, h * .78), (r + .05, 0, h * .86), (r + .17, 0, h * .92)], [.008, .007, .007, .007, .008, .009, .010, .010, .010, .010, .008], 'noir', 8, 5)
        if couv: p.tour([(r - .003, h + .001), (r + .003, h + .003), (r * .8, h + .012), (r * .3, h + .022), (0, h + .023)], m, 30); p.tour([(0, h + .020), (.008, h + .022), (.008, h + .030), (.016, h + .036), (.015, h + .044), (0, h + .047)], 'noir', 14)


def cuve(p, w, d, h, c, m, e=.006, b=.001, fond=None):
    """Bac ouvert dessus : quatre parois et un fond ; c : milieu du dessous."""
    x, y, z = c
    for k in (-1, 1): p.boite((w, e, h), (x, y + k * (d / 2 - e / 2), z + h / 2), m, b, 1, 0); p.boite((e, d - 2 * e + .001, h), (x + k * (w / 2 - e / 2), y, z + h / 2), m, b, 1, 1)
    p.boite((w - 2 * e + .001, d - 2 * e + .001, e), (x, y, z + e / 2), fond or m, 0)


def cloche(q, w, d, h, c, m, e=.006, b=.001):
    """Couvercle creux, ouvert dessous ; c : milieu du dessous."""
    x, y, z = c
    for k in (-1, 1): q.boite((w, e, h), (x, y + k * (d / 2 - e / 2), z + h / 2), m, b, 1, 0); q.boite((e, d - 2 * e + .001, h), (x + k * (w / 2 - e / 2), y, z + h / 2), m, b, 1, 1)
    q.boite((w - 2 * e + .001, d - 2 * e + .001, e), (x, y, z + h - e / 2), m, 0)


def boudin(p, S_, m, n=16, bouts=True, ondes=None):
    """Volume à sections ovales le long d'une ligne du plan (x, z) : S_ = [(x, z, y, demi-largeur, demi-hauteur)]."""
    A = []
    for i, (x, z, y, w, h) in enumerate(S_):
        a, b = S_[max(0, i - 1)], S_[min(len(S_) - 1, i + 1)]; t = Vector((b[0] - a[0], 0, b[1] - a[1])).normalized(); A.append([(x - t.z * h * k * sin(q), y + w * k * cos(q), z + t.x * h * k * sin(q)) for j in range(n) for q in [2 * pi * j / n] for k in [1 + (ondes(i, j) if ondes else 0)]])
    p.loft(A, m, bouts, bouts)


def lisse_sections(S_, k=4):
    """Sections intermédiaires, interpolées sans cassure."""
    a = courbe([(s[0], s[1], s[2]) for s in S_], k); b = courbe([(s[3], s[4], 0) for s in S_], k); return [(u[0], u[1], u[2], max(.001, v[0]), max(.001, v[1])) for u, v in zip(a, b)]
