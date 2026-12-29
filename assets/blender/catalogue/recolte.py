"""Famille récolte : gisements en trois états (plein, entamé, vide) et trousses. Les états d'un gisement ont la même emprise et la même origine, au sol et au centre ; leur base descend de 12 cm sous le sol."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

ENFOUI = .12
PARTOUT = ()


def eclats(p, X, Y, m, graine=1, pos=(0, 0)):
    """Pied caché sous l'objet : il s'enfonce sur un sol en pente. Aucun débris isolé, il flotterait."""
    p.boite((.12, .12, .03), (*pos, .015 - ENFOUI), m, 0, 1)


def rang(g, L): return L[g.randrange(len(L))]


def buche(p, a, b, r, m='ecorce', n=34, deux=True):
    """Bûche : section jamais ronde, écorce en crêtes rompues, tranche à cernes qui suivent le contour, cœur décentré et fentes de séchage."""
    a, b = Vector(a), Vector(b); L = (b - a).length; g = random.Random(round(a[0] * 971 + a[2] * 389 + r * 7919)); f = [g.random() * 6.28 for _ in range(7)]; q = [g.uniform(.03, .07), g.uniform(.02, .045), g.uniform(-.16, .16), g.uniform(-.16, .16), g.uniform(-.03, .03)]
    forme = lambda t: 1 + q[0] * sin(2 * t + f[0]) + q[1] * sin(3 * t + f[1]) + .012 * sin(5 * t + f[2])
    def ec(t, z):  # crêtes le long du fil, décalées et coupées d'une plaque à l'autre
        u = t + .35 * sin(z / L * 3 + f[3]); c = abs(sin(5.5 * u + 1.1 * sin(z * 14 + f[4]) + .7 * sin(3 * u + f[5]))) ** .6; return .075 * (c * (.6 + .4 * abs(sin(z * 23 + 3 * sin(2 * u + f[6])))) - .45)
    P = lambda z, k, e=1.: [(r * k * (forme(t) + e * ec(t, z)) * cos(t) + r * (1 - k) * q[2] + z * q[4], r * k * (forme(t) + e * ec(t, z)) * sin(t) + r * (1 - k) * q[3], z) for t in (2 * pi * i / n for i in range(n))]
    with p.en(T(*a), (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()):
        c = ((.05, 'bois_clair'), (.34, 'noyer'), (.365, 'bois_clair'), (.63, 'noyer'), (.65, 'bois_clair'), (.90, 'noyer'), (.925, 'ecorce')); h = lambda k: .004 * (1 - k); bas = [P(-h(k) * 0, k, k ** 6) for k, _ in c] if deux else [P(0, .05, 0), P(0, .925, .6)]; mb = [x for _, x in c] if deux else ['bois_clair', 'ecorce']
        A = bas + [P(.003 + (L - .006) * i / 4, 1) for i in range(5)] + [P(L, k, k ** 6) for k, _ in reversed(c)]; ms = mb + ['ecorce'] * 5 + [x for _, x in reversed(c[:-1])]; p.loft(A, ms, True, True, True)
        for z, s_ in ((L + .0008, 1),) + (((-.0008, -1),) if deux else ()):  # fentes : du cœur vers l'écorce, jamais droites
            for t in (f[0], f[0] + 2.3): R_ = r * g.uniform(.55, .85); o = (r * q[2] + (z if z > 0 else 0) * q[4], r * q[3]); V = [(o[0] + R_ * k * cos(t + .18 * sin(4 * k + f[1])) + w * -sin(t), o[1] + R_ * k * sin(t + .18 * sin(4 * k + f[1])) + w * cos(t), z) for k, w in ((.05, .0), (.4, .0022), (.75, .0016), (1, 0), (.75, -.0016), (.4, -.0022))]; p.tube([V[0], V[1], V[2], V[3]], [.0008, .0022, .0016, .0004], 'noyer', 3)


# ------------------------------------------------------------------ tissu
CHIFFONS = ['laine', 'toile', 'laine', 'tissu', 'velours']


def ballot(p, M_, w, d, h, g, sangles=True, couches=9):
    """Balle de chiffons : enveloppe de toile tendue par les chiffons pressés, froncée aux liens ; aux deux bouts, les étoffes débordent en bourrelets."""
    f = [g.random() * 6.28 for _ in range(9)]; N, K = 40, 13; liens = (-.27, .27) if sangles else ()
    def an(u):  # section à l'abscisse u (-1..1) : coins ronds, ventre, creux des liens, plis qui en partent
        x = u * w / 2; bout = 1 - .16 * max(0, abs(u) - .72) / .28; o = []
        for i in range(N):
            t = 2 * pi * i / N; c, s_ = cos(t), sin(t); q = (abs(c) ** 3.6 + abs(s_) ** 3.6) ** (-1 / 3.6); pr = min([abs(x - k * w) for k in liens] or [1]); se = math.exp(-(pr / .024) ** 2) * .030; pl = math.exp(-pr / .085) * .010 * sin(17 * t + f[0] + 3 * u)
            b = 1 + .045 * sin(2.3 * x / w * 3 + f[1]) * sin(2 * t + f[2]) + .035 * sin(3 * t + 5 * u + f[3]); z = s_ * q * h / 2 * b * bout; y = c * q * d / 2 * b * bout; l = math.hypot(y, z) or 1; e = pl - se + .006 * sin(9 * t + 11 * u + f[4]) + .004 * sin(23 * u + 4 * t + f[5]); o.append((x, y + y / l * e, max(.002, h / 2 + z + z / l * e)))
        return o
    with p.en(M_):
        U = sorted([-1 + 2 * i / (K - 1) for i in range(K)] + [k * 2 + e for k in liens for e in (-.10, .10)] + [k * 2 for k in liens]); A = [an(u) for u in U]; p.loft([[(x * .97, y * .80, h / 2 + (z - h / 2) * .80) for x, y, z in A[0]]] + A + [[(x * .97, y * .80, h / 2 + (z - h / 2) * .80) for x, y, z in A[-1]]], ['jute'] * (len(U) + 1), True, True)
        for e in (-1, 1):  # bouts : étoffes tassées, repliées l'une sur l'autre
            z = .035
            while z < h - .035:
                y = -d / 2 * .78; ep = g.uniform(.026, .042)
                while y < d / 2 * .70:
                    l = min(g.uniform(.10, .21), d / 2 * .82 - y); m = rang(g, CHIFFONS); s1, s2 = g.uniform(.010, .034), g.random() * 6; C = [(e * (w / 2 - .02 + (s1 + .012 * sin(3 * k + s2)) * sin(pi * min(1, max(0, .08 + .84 * k)))), y + l * k, z + ep * .35 * sin(5 * k + s2)) for k in (0, .2, .4, .6, .8, 1)]; p.tube(C, [ep * .30, ep * .58, ep * .64, ep * .60, ep * .56, ep * .28], m, 7); y += l * .93
                z += ep * 1.02
        for k in liens: C = an(k * 2); p.tube([(x, y, z) for x, y, z in C[::2]], .0055, 'corde', 6, ferme=True); x, y, z = max(C, key=lambda v: v[2]); p.boule(.013, (x, y, z + .004), 'corde', 8, 6); [p.lisse([(x, y, z + .006), (x + a, y + .03, z + .012), (x + 1.7 * a, y + .07, z - .001)], .0045, 'corde', 5, 3) for a in (-.022, .026)]


def chiffon(p, x, y, s, m, g, z=.004):
    """Étoffe tombée : plis francs, bords au sol."""
    a, b, c, r = (g.random() * 6 for _ in range(4))
    with p.en(T(x, y, z), R('Z', math.degrees(r))):
        p.nappe(lambda u, v: (s * (u - .5) * (1 + .12 * sin(5 * v + a)), s * .75 * (v - .5) * (1 + .15 * sin(4 * u + b)), .006 + s * .16 * max(0, sin(pi * u) * sin(pi * v)) * (.55 + .45 * sin(9 * u + 3 * v + a) * cos(7 * v + c))), 12, 9, m, ep=.004)


def palette(p, w, d, casse=()):
    for k in (-1, 0, 1): p.boite((w, .09, .075 + ENFOUI), (0, k * (d / 2 - .045), (.075 - ENFOUI) / 2), 'vieux_bois', .004, 1, 0)
    for i in range(7):
        if i not in casse: p.boite((w / 7 * .82, d, .020), (-w / 2 + w / 7 * (i + .5), 0, .085), 'vieux_bois', .003, 1, 1)


def gis_ballots(p, etat):
    g = random.Random(5); palette(p, 1.08, .78, () if etat else (2,))
    if etat: ballot(p, T(-.275, .01, .096) @ R('Z', 91), .70, .48, .40, g)
    if etat == 2: ballot(p, T(.265, -.02, .096) @ R('Z', 88), .72, .48, .42, g); ballot(p, T(.02, .02, .515) @ R('Z', 7), .78, .52, .38, g); chiffon(p, .46, .33, .22, 'velours', g)
    elif etat == 1: ballot(p, T(.265, -.02, .096) @ R('Z', 88), .72, .50, .17, g, False, 5); chiffon(p, .27, .02, .40, 'velours', g, .300); chiffon(p, .44, .32, .28, 'tissu', g); chiffon(p, .10, -.36, .20, 'velours', g)
    else:
        for x, y, s, m in ((.36, .30, .28, 'velours'), (.22, -.34, .22, 'tissu'), (-.44, .32, .20, 'toile')): chiffon(p, x, y, s, m, g)
        chiffon(p, -.16, .05, .34, 'tissu', g, .096); p.lisse([(-.45, -.10, .101), (-.30, .12, .101), (-.02, .20, .101), (.18, .04, .101), (.36, .14, .101), (.44, -.12, .101)], .0055, 'corde', 6, 6)


# ------------------------------------------------------------------ ferraille
def tole(p, M_, w, l, m, onde=True, pli=0., coin=0.):
    """Tôle ondulée ou plane, cintrée, un coin relevé."""
    k = round(w / .076)
    with p.en(M_): p.nappe(lambda u, v: (w * (u - .5), l * (v - .5), (.009 * cos(2 * pi * u * k) if onde else .003 * sin(9 * u) * sin(7 * v)) + pli * (2 * v - 1) ** 2 + coin * u ** 4 * v ** 5), k * 8 if onde else 10, 8, m, ep=.0016)


def jante(p, M_, m='rouille'):
    with p.en(M_):
        p.tour([(.170, -.065), (.182, -.075), (.186, -.066), (.172, -.050), (.156, -.030), (.156, .030), (.172, .050), (.186, .066), (.182, .075), (.168, .064), (.148, .040), (.148, -.010), (.120, -.020), (.075, .012), (.040, .014), (.040, .008), (.075, .005), (.122, -.028), (.150, -.040), (.170, -.065)], m, 36)
        for i in range(5): a = 2 * pi * i / 5; p.cyl(.007, .012, (.058 * cos(a), .058 * sin(a), .014), 'acier', 8)


def gis_rebuts(p, etat):
    if etat:
        tole(p, T(-.16, .05, .06) @ R('Z', 14) @ R('X', 3), .80, .98, 'rouille', pli=.05); tole(p, T(.22, -.08, .13) @ R('Z', -22) @ R('Y', -5), .74, .88, 'acier', pli=.05, coin=.10); jante(p, T(.52, -.36, .15) @ R('X', 72) @ R('Z', 20), 'rouille')
        if etat == 2: tole(p, T(-.05, .06, .23) @ R('Z', 47) @ R('X', -4), .68, .86, 'rouille', pli=.06); tole(p, T(.16, .10, .33) @ R('Z', 5) @ R('Y', 8), .62, .72, 'acier', False, .05, .12); jante(p, T(-.34, -.18, .40) @ R('X', 24) @ R('Y', 14))
        z = .47 if etat == 2 else .20
        for a, y, r, m in ((9, .16, .024, 'rouille'), (-6, .02, .017, 'acier'), (21, -.10, .013, 'rouille')):
            with p.en(T(.02, y, z), R('Z', a), R('Y', 5)): p.lisse([(-.62, 0, 0), (-.2, .02, .01), (.3, -.01, 0), (.60, .03, -.02)], r, m, 10, 4)
        p.boite((.20, .13, .16), (-.58, .38, .02), 'rouille', .012, 2); p.cyl(.05, .04, (-.58, .38, .115), 'acier', 20, b=.004)
        with p.en(T(-.60, -.34, .012), R('Z', 30)): p.boite((.34, .07, .008), (0, 0, 0), 'rouille', .002); p.boite((.34, .008, .06), (0, .031, .028), 'rouille', .002)
    else:
        tole(p, T(.24, .10, .012) @ R('Z', 33), .30, .34, 'rouille', coin=.05)
        with p.en(T(-.30, -.16, .012), R('Z', 24)): p.lisse([(-.24, 0, 0), (0, .03, .004), (.22, -.01, 0)], .013, 'rouille', 8, 4)


# ------------------------------------------------------------------ bois
def tronc(p, x0, x1, scie):
    """Fût couché le long de X, racines du côté +X ; `scie` : bout de gauche coupé net, sinon rompu en éclats."""
    g = random.Random(3); ph = [g.random() * 6 for _ in range(6)]; N = 44
    ray = lambda x: (.228 - .125 * (1.5 - x) / 3 + .10 * max(0, x - 1.10) ** 1.4) * (1 + .05 * sin(3.1 * x + 1) + .03 * sin(7.3 * x)); axe = lambda x: (.105 * sin(1.35 * x + .4) + .025 * sin(3.7 * x), .150 + .045 * sin(1.9 * x + .3))
    def r_(x, t):  # crêtes d'écorce qui filent en torsade, se rejoignent et se rompent en plaques
        q = t + .55 * x; c = abs(sin(6.5 * q + .9 * sin(5.2 * x + ph[0]) + .5 * sin(2 * q + ph[1]))) ** .55; pl = abs(sin(9.5 * x + 2.1 * sin(3 * q + ph[2]) + ph[3])) ** .35
        return ray(x) * (.90 + .05 * sin(2 * q + ph[4]) + .04 * sin(3 * q + ph[5] + x) + .155 * (c * (.55 + .45 * pl) - .35))
    def an(x, k=1., f=None): y, z = axe(x); return [(x + (f(t) if f else 0), y + r_(x, t) * k * cos(t), z + r_(x, t) * k * sin(t)) for t in (2 * pi * i / N for i in range(N))]
    n = max(3, round((x1 - x0) / .068)); H = [g.random() for _ in range(N)]; ecl = lambda a, b: lambda t: a - b * H[round(t * N / 2 / pi) % N] * (1 + .8 * sin(t + 1))
    A = [an(x0, .35), an(x0, .90)] if scie else [an(x0, .22, ecl(.05, .02)), an(x0, .55, ecl(-.02, .20)), an(x0, .88, ecl(.02, .10))]; ms = ['bois_clair', 'ecorce'] if scie else ['vieux_bois', 'vieux_bois', 'ecorce']
    for i in range(n + 1): A.append(an(x0 + (.0 if scie else .05) + (x1 - x0 - (.0 if scie else .05)) * i / n)); ms.append('ecorce')
    A.append(an(x1, .35)); p.loft(A, ms, True, True, True)
    if scie:
        y, z = axe(x0)
        for k in (.31, .57, .82): p.tube([(x0 - .001, b_ + .004 * sin(3 * i + k * 9), c_ + .004 * sin(2 * i + k * 5)) for i, (_, b_, c_) in enumerate(an(x0, k)[::2])], .0012, 'noyer', 3, ferme=True)
        p.tube([(x0 - .001, y + .01, z), (x0 - .001, y + .06, z + .035), (x0 - .001, y + .11, z + .05)], [.001, .003, .0008], 'noyer', 3)
    for c, L, t0, w in ((-1.02, .30, 1.75, .62), (-.30, .42, 1.35, .75), (.55, .36, 1.9, .70), (1.18, .20, 1.3, .8)):  # mousse sur le dessus, à l'ombre
        if c - L < x0 + .04: continue
        def m(u, v, c=c, L=L, t0=t0, w=w):
            a, b = 2 * u - 1, 2 * v - 1; d = 1 + .22 * sin(5 * math.atan2(b, a) + c * 9) + .12 * sin(9 * math.atan2(b, a)); k = max(abs(a), abs(b)); h = math.hypot(a, b) or 1; a, b = a / h * k * d, b / h * k * d
            x = c + L * a * .8; t = t0 + w * b * .8; y, z = axe(x); q = ray(x) * 1.0 + (.020 - .055 * k ** 3) + .004 * sin(31 * a) * sin(27 * b); return (x, y + q * cos(t), z + q * sin(t))
        p.nappe(m, 12, 8, 'mousse_verte')


def branche(p, a, b, r):
    a, b = Vector(a), Vector(b); C = courbe([a, (a + b) / 2 + Vector((.03, .02, .05)), b], 5); n = len(C); p.tube(C, [r * (1 - .6 * i / (n - 1)) for i in range(n)], 'ecorce', 7)


def racines(p):
    """Motte arrachée : terre en paquets, grosses racines rompues qui serpentent, radicelles pendantes. Rien de rayonnant ni de régulier."""
    g = random.Random(8); cy, cz = .05, .17
    def motte(u, v):  # rayon commun aux deux axes, périodique : ni couture ni arête
        t = 2 * pi * u; q = v * (.265 + .022 * sin(2 * t + 1) + .016 * sin(3 * t + 2) + .010 * sin(7 * t + 3 * v)); return (1.41 + .10 * (1 - v * v) + .020 * sin(3 * t + 5 * v) * v + .012 * sin(6 * t + 9 * v) * v, cy + q * cos(t), max(-.09, cz + q * .95 * sin(t)))
    p.nappe(motte, 36, 7, 'terre', ep=.06)
    def racine(a, q0, L, r, tombe, n=7):
        P = [Vector((1.30 + g.uniform(0, .05), cy + q0 * cos(a), cz + q0 * sin(a)))]; d = Vector((g.uniform(.55, 1.2), .8 * cos(a), .8 * sin(a))).normalized(); L *= .85
        for i in range(n): d = (d + Vector((g.uniform(-.40, .30), g.uniform(-.42, .42), g.uniform(-.38, .30) - tombe))).normalized(); k = P[-1] + d * L / n; k.z = max(k.z, -.04); P.append(k)
        C = courbe(P, 3); m = len(C); p.tube(C, [max(.0035, r * (1 - .80 * (i / (m - 1)) ** .8) * (1 + .10 * sin(2.1 * i + a))) for i in range(m)], 'ecorce', 9); return P, r
    for a, L, r, t in ((.25, .46, .060, .04), (1.15, .30, .048, .02), (1.75, .52, .055, .10), (2.75, .34, .066, .06), (3.55, .50, .050, .0), (4.20, .24, .058, .0), (5.35, .40, .052, -.02), (5.95, .22, .040, .05)):
        P, r = racine(a, .15, L, r, t)
        for i in (2, 4, 5):
            if g.random() < .75: o = P[i]; d = Vector((g.uniform(-.1, .5), g.uniform(-1, 1), g.uniform(-1, .4))).normalized(); l = g.uniform(.08, .20); C = courbe([o, o + d * l * .5 + Vector((0, g.uniform(-.03, .03), 0)), o + d * l + Vector((0, 0, -.06))], 3); C = [Vector((v.x, v.y, max(v.z, -.05))) for v in C]; p.tube(C, [r * .30 * (1 - .8 * k / (len(C) - 1)) + .002 for k in range(len(C))], 'ecorce', 5)


def sciure(p, x, y, s):
    g = random.Random(4); p.nappe(lambda u, v: (x + s * (u - .5) * (1 + .2 * sin(6 * v)), y + s * .7 * (v - .5) * (1 + .2 * sin(5 * u)), -.030 + .065 * max(0, 1 - ((2 * u - 1) ** 2 + (2 * v - 1) ** 2)) ** .6 + .004 * sin(17 * u) * sin(15 * v)), 12, 10, 'bois_clair')
    for _ in range(14): a, q = g.random() * 6.28, s * (.45 + .30 * g.random()); p.boite((.020, .010, .005), (x + q * cos(a), y + q * .7 * sin(a), .003), 'bois_clair', 0)


def gis_bois_mort(p, etat):
    racines(p)
    if etat == 2:
        tronc(p, -1.38, 1.44, False)
        for a, b, r in (((-.9, -.03, .22), (-1.25, .40, .70), .040), ((-.3, .0, .22), (-.05, -.44, .50), .034), ((-1.2, -.08, .18), (-1.50, -.40, .42), .030), ((.35, .12, .33), (.12, .38, .78), .036), ((-.55, -.01, .24), (-.62, -.16, .84), .030)): branche(p, a, b, r)
    elif etat == 1:
        tronc(p, -.18, 1.44, True); branche(p, (.35, .12, .33), (.12, .38, .78), .036); sciure(p, -.36, .04, .50)
        for x, y, a, r in ((-.92, .18, 82, .170), (-1.32, -.20, 24, .150)):
            with p.en(T(x, y, r - .03), R('Z', a)): buche(p, (-.20, 0, 0), (.20, 0, 0), r, 'ecorce')
        branche(p, (-.70, -.38, .01), (-.15, -.42, .02), .022)
    else: tronc(p, 1.02, 1.44, True); sciure(p, .80, .06, .46); branche(p, (.30, -.34, .0), (.86, -.22, .02), .020)


# ------------------------------------------------------------------ cuivre
def touret(p, M_, tours, m='caoutchouc'):
    """Touret de bois debout sur ses joues ; `tours` : rangs de câble restants."""
    R1, L_, n = .44, .46, 13; pas = (L_ - .05) / n
    with p.en(M_):
        for k in (-1, 1):
            y = k * L_ / 2; hh = lambda x: max(.03, (R1 * R1 - min(abs(x), R1 * .995) ** 2) ** .5)
            for i in range(9):  # joue en planches, arrondie au disque
                x0 = -R1 + 2 * R1 * i / 9; x1 = x0 + 2 * R1 / 9 - .004; X = [x0 + (x1 - x0) * j / 3 for j in range(4)]
                with p.en(T(0, y - .014, 0), XZ): p.plaque([(x, -hh(x)) for x in X] + [(x, hh(x)) for x in X[::-1]], .028, 'vieux_bois', .002, 1)
            for z in (-.17, .17): p.boite((.62, .020, .075), (0, y + k * .022, z), 'vieux_bois', .003, 1, 0)
            p.cyl(.050, .012, (0, y + k * .020, 0), 'rouille', 20, 'Y', b=.002)
            for a in (45, 135, 225, 315): p.cyl(.010, .012, (.13 * cos(math.radians(a)), y + k * .036, .13 * sin(math.radians(a))), 'rouille', 6, 'Y')
        p.cyl(.170, L_ - .03, (0, 0, 0), 'vieux_bois', 24, 'Y')
        if tours: r = .186 + .031 * (tours - 1); p.cyl(r - .006, L_ - .05, (0, 0, 0), m, 32, 'Y'); [p.tube(cercle(r, (0, -L_ / 2 + .025 + pas * (i + .5), 0), 36, 'xz'), .0165, m, 7, ferme=True) for i in range(n)]


def couronne(p, x, y, r, n, m, ep, g):
    """Câble lové au sol."""
    P = []
    for i in range(n * 14 + 1): a = 2 * pi * i / 14; q = r * (1 + .05 * sin(a * .37 + 1)) + g.uniform(-.006, .006); P.append((x + q * cos(a), y + q * .92 * sin(a), ep + ep * 1.35 * (i // 14) + .004 * sin(a * 2.3)))
    p.tube(P, ep, m, 6)


def brins(p, a, dirv, ep=.012):
    """Bout de câble dénudé : brins de cuivre écartés."""
    a, d = Vector(a), Vector(dirv).normalized()
    for i in range(5): t = 2 * pi * i / 5; o = Vector((0, cos(t), sin(t))) * ep * .45; p.lisse([a + o, a + d * .05 + o * 1.6, a + d * .10 + o * 4], .0028, 'cuivre', 5, 3)


def gis_cables(p, etat):
    g = random.Random(12); touret(p, T(-.16, .08, .42) @ R('Z', 8), {2: 6, 1: 3, 0: 0}[etat]); [p.boite((.10, .56, .20), (-.16 + k * .20, .08, -.03), 'vieux_bois', .006, 1, 1) for k in (-1, 1)]
    if etat: couronne(p, .44, -.26, .19, 5 if etat == 2 else 2, 'caoutchouc', .013, g)
    if etat == 2: p.lisse([(.23, .0, .60), (.33, -.04, .38), (.36, -.08, .12), (.30, -.20, .02), (.18, -.36, .013), (-.10, -.44, .013)], .0145, 'caoutchouc', 8, 6); brins(p, (-.10, -.44, .013), (-1, -.05, .1))
    elif etat == 1: p.lisse([(.10, -.06, .28), (.28, -.12, .08), (.30, -.28, .013), (.05, -.42, .013), (-.22, -.40, .013)], .0145, 'caoutchouc', 8, 6); brins(p, (-.22, -.40, .013), (-1, .1, .1))
    for i, (x, y, a) in enumerate(((.42, .32, 20), (-.42, -.36, 70), (.10, -.34, -30), (.52, .05, 100), (-.50, .34, 10))[:{2: 1, 1: 3, 0: 5}[etat]]):  # gaines fendues
        with p.en(T(x, y, .004), R('Z', a)): p.nappe(lambda u, v: (.30 * (u - .5), .012 * cos(pi * (.1 + v)) + .02 * sin(4 * u + i), .013 * sin(pi * (.1 + v))), 8, 6, 'caoutchouc', ep=.0025)


# ------------------------------------------------------------------ machine rouillée
def volant_fonte(p, M_, r):
    with p.en(M_):
        p.tour([(r - .045, -.035), (r, -.035), (r, .035), (r - .045, .035), (r - .045, -.035)], 'fonte', 40); p.cyl(.060, .10, (0, 0, 0), 'fonte', 20, b=.004)
        for i in range(6): a = 2 * pi * i / 6; p.tube([(.05 * cos(a), .05 * sin(a), 0), ((r - .03) * cos(a + .10), (r - .03) * sin(a + .10), 0)], .017, 'fonte', 8)


def gis_carcasse(p, etat):
    for k in (-1, 1): p.boite((1.70, .075, .10 + ENFOUI), (0, k * .30, (.10 - ENFOUI) / 2), 'rouille', .006, 1); p.boite((1.70, .11, .010), (0, k * .30, .102), 'rouille', .002)
    for x in (-.72, -.05, .66): p.boite((.075, .54, .08), (x, 0, .065), 'rouille', .004, 1)
    for x in (-.55, .15, .60):
        for k in (-1, 1): p.cyl(.013, .030, (x, k * .30, .118), 'acier', 6)
    if etat == 0:
        p.boite((.30, .22, .016), (-.30, .02, .118), 'rouille', .003); p.boite((.10, .07, .06), (.40, .30, .137), 'fonte', .008, 2)
        with p.en(T(.30, -.44, .010), R('Z', 14)): p.boite((.40, .10, .006), (0, 0, 0), 'rouille', .002)
        for x, y in ((-.62, .45), (.05, .44), (.62, -.10), (-.10, -.46)): p.cyl(.012, .014, (x, y, .007), 'rouille', 6)
        return
    # bâti moteur, cylindres à ailettes, carter et boîte
    p.boite((.62, .38, .30), (-.30, 0, .255), 'fonte', .020, 2); p.boite((.66, .42, .022), (-.30, 0, .410), 'fonte', .004)
    for x in (-.46, -.16):
        p.cyl(.095, .24, (x, 0, .540), 'rouille', 24)
        for i in range(7): p.cyl(.128, .010, (x, 0, .450 + .031 * i), 'rouille', 24, b=.002)
        if etat == 2: p.cyl(.115, .050, (x, 0, .685), 'fonte', 20, b=.008); p.cyl(.012, .06, (x + .03, .05, .730), 'acier', 10); [p.cyl(.010, .012, (x + .085 * cos(a), .085 * sin(a), .715), 'acier', 6) for a in (.8, 2.4, 3.9, 5.5)]
        else: p.cyl(.074, .012, (x, 0, .655), 'noir', 20)
    p.boite((.42, .30, .26), (.30, 0, .235), 'fonte', .03, 3); p.cyl(.115, .16, (.30, 0, .30), 'fonte', 24, 'X', b=.01); p.cyl(.030, .34, (.62, 0, .27), 'acier', 16, 'X'); p.cyl(.032, .16, (-.68, 0, .34), 'acier', 16, 'X')
    for i in range(4): p.cyl(.012, .014, (-.52 + .147 * i, .195, .20), 'acier', 6, 'Y')
    if etat == 2:
        volant_fonte(p, T(-.70, 0, .34) @ R('Y', 90), .30); p.lisse([(-.46, -.13, .55), (-.46, -.24, .58), (-.30, -.27, .62), (-.05, -.27, .62), (.18, -.26, .70), (.22, -.24, .96)], .032, 'rouille', 12, 6)
        with p.en(T(.34, .02, .34), R('X', 7), R('Y', -5)): p.nappe(lambda u, v: (.46 * (u - .5), .23 * cos(pi * v), .02 + .24 * sin(pi * v) ** .6), 8, 14, 'vert', ep=.003); p.cyl(.030, .030, (-.08, .02, .272), 'acier', 16, b=.004)
        p.lisse([(-.16, .13, .56), (-.05, .25, .52), (.10, .26, .44), (.20, .17, .36)], .013, 'noir', 8, 5)
    else:
        p.lisse([(-.46, -.13, .55), (-.46, -.24, .58), (-.34, -.27, .62)], .032, 'rouille', 12, 5); p.lisse([(-.16, .13, .56), (-.05, .25, .48), (-.02, .29, .30)], .013, 'noir', 8, 5)
        with p.en(T(.50, -.42, .008), R('Z', 20)): p.nappe(lambda u, v: (.40 * (u - .5), .24 * (v - .5), .006 + .05 * sin(pi * v)), 6, 8, 'vert', ep=.003)


# ------------------------------------------------------------------ transformateur
def bobine(p, x, z0, h, r=.105):
    n = 10; p.cyl(r - .012, h, (x, 0, z0 + h / 2), 'cuivre', 24)
    for i in range(n): p.tube(cercle(r, (x, 0, z0 + h * (i + .5) / n), 20), h / n * .50, 'cuivre', 5, ferme=True)
    for k in (0, 1): p.cyl(r + .016, .012, (x, 0, z0 + h * k), 'terre_cuite', 24)


def gis_transfo(p, etat):
    w, d, h, z0, m, e = .74, .38, .64, .10, 'olive', .008; zt = z0 + h
    for k in (-1, 1): p.boite((.90, .08, .10 + ENFOUI), (0, k * .15, (.10 - ENFOUI) / 2), 'rouille', .005, 1)
    for k in (-1, 1):
        if k < 0 or etat != 1: p.boite((w, e, h), (0, k * d / 2, z0 + h / 2), m, .002, 1)
        p.boite((e, d, h), (k * w / 2, 0, z0 + h / 2), m, .002, 1); p.boite((w + .05, .035, .012), (0, k * (d / 2 + .012), zt), m, .002); p.boite((.035, d + .05, .012), (k * (w / 2 + .012), 0, zt), m, .002)
    p.boite((w, d, e), (0, 0, z0 + e / 2), m, .001)
    for k in ((-1,) if etat == 1 else (-1, 1)):  # ailettes de refroidissement ; la face avant est déposée quand on a commencé
        for i in range(11): p.boite((.012, .09, h * .70), (-w / 2 + .05 + (w - .10) * i / 10, k * (d / 2 + .047), z0 + h * .47), m, 0)
        for z in (.13, .82): p.cyl(.016, w - .05, (0, k * (d / 2 + .084), z0 + h * z), m, 10, 'X')
    def couvercle(M_, n):
        with p.en(M_):
            p.boite((w + .06, d + .06, .014), (0, 0, .007), 'rouille', .003, 1); [p.cyl(.010, .010, (sx * (w / 2 + .012), sy * d * .36, .018), 'acier', 6) for sx in (-1, 1) for sy in (-1, 1)]
            for i in range(n):
                with p.en(T(-.22 + .22 * i, 0, .014)): p.tour([(0, 0), (.046, 0), (.046, .012), (.030, .020)] + [q for j in range(4) for q in ((.026, .028 + .036 * j), (.050, .034 + .036 * j), (.050, .040 + .036 * j), (.026, .052 + .036 * j))] + [(.018, .175), (0, .175)], 'terre_cuite', 20); p.cyl(.008, .05, (0, 0, .195), 'cuivre', 10)
    if etat == 2: couvercle(T(0, 0, zt + .006), 3); p.cyl(.055, .30, (.14, -.24, zt + .10), m, 20, 'X', b=.01); p.lisse([(.02, -.24, zt + .08), (-.01, -.19, zt + .06), (-.01, -.14, zt + .02)], .012, m, 8, 4)
    elif etat == 1: couvercle(T(.02, .0, zt + .006), 3)
    else: couvercle(T(.10, -.05, zt + .008) @ R('Z', 17), 0)
    if etat:  # noyau feuilleté et enroulements, visibles une fois la cuve ouverte
        for x in () if etat == 2 else (-.23, .0): bobine(p, x, z0 + .10, .44, .098)
        for z in (.055, .585): p.boite((.66, .10, .07), (0, 0, z0 + z), 'fonte', .004, 1)
        for x in ((-.32, .32) if etat == 2 else (-.32, .23, .32)): p.cyl(.026, .46, (x, 0, z0 + .32), 'fonte', 10)


EMPRISE = {'ballots': (1.20, .90), 'rebuts': (1.60, 1.20), 'bois_mort': (3.40, 1.00), 'cables': (1.40, 1.10), 'carcasse': (1.80, 1.10), 'transfo': (1.10, .90)}
FAIRE = {'ballots': (gis_ballots, 'Ballots de chiffons', 'velours', 'vieux_bois', (1.05, .65, .25)), 'rebuts': (gis_rebuts, 'Rebuts de tôle', 'rouille', 'rouille', (.70, .45, .20)), 'bois_mort': (gis_bois_mort, 'Arbre tombé', 'ecorce', 'ecorce', (1.00, .95, .65)), 'cables': (gis_cables, 'Câbles abandonnés', 'caoutchouc', 'vieux_bois', (1.0, 1.0, 1.0)), 'carcasse': (gis_carcasse, 'Machine rouillée', 'rouille', 'rouille', (1.12, .85, .30)), 'transfo': (gis_transfo, 'Transformateur déposé', 'olive', 'rouille', (1.10, .90, .90))}
for _k, (_f, _n, _m, _d, _h) in FAIRE.items():
    for _e, _s, _t in ((2, '', ''), (1, '_entame', ', entamé'), (0, '_vide', ', vidé')):
        def _dessine(p, o, f=_f, e=_e, xy=EMPRISE[_k], d=_d, g=len(_k), k=_k): o.prises = (Vector((-.2, 0, .06)), Vector((.2, 0, .06))); f(p, e); eclats(p, *xy, d, g, {'bois_mort': (1.25, .05), 'rebuts': (.24, .10)}.get(k, (0, 0)))
        fiche('gis_' + _k + _s, _n + _t, (EMPRISE[_k][0], _h[2 - _e], EMPRISE[_k][1]), (60, 220, 400)[_e], 1, 'casse', 'commun', PARTOUT, _m, [_m], decor=True)(_dessine)


# ------------------------------------------------------------------ trousses
def pied_biche(p, M_):
    with p.en(M_): p.lisse([(-.20, 0, 0), (.13, 0, 0), (.175, 0, .008), (.196, 0, .034), (.190, 0, .058)], .0085, 'rouge', 8, 5); p.boite((.045, .022, .006), (-.215, 0, 0), 'acier', .002)


def scie_bois(p, M_):
    with p.en(M_):
        with p.en(XZ): p.plaque([(-.18, -.004), (.12, -.014), (.12, .060), (-.18, .030)], .0016, 'acier', 0, 1); p.plaque([(.10, -.018), (.185, -.026), (.205, .010), (.190, .050), (.205, .072), (.10, .066)], .022, 'bois', .005, 1)
        z = lambda i: -.004 - .00027 * i; p.brut([v for i in range(36) for v in ((-.18 + .0082 * i, -.0008, z(i)), (-.18 + .0082 * (i + 1), -.0008, z(i + 1)), (-.18 + .0082 * (i + .5), -.0008, z(i) - .008))], [[3 * i, 3 * i + 2, 3 * i + 1] for i in range(36)] + [[3 * i, 3 * i + 1, 3 * i + 2] for i in range(36)], 'acier')


def tenaille(p, M_, m='rouge'):
    with p.en(M_):
        for k in (-1, 1): p.lisse([(-.13, k * .030, 0), (-.05, k * .024, 0), (.0, k * .004, k * .002), (.030, -k * .014, k * .002), (.052, -k * .004, 0)], .0058, 'acier', 8, 5); p.lisse([(-.135, k * .031, 0), (-.09, k * .029, 0), (-.05, k * .0245, 0)], .0082, m, 8, 3)
        p.cyl(.009, .016, (.004, 0, 0), 'acier', 12)


@fiche('trousse_recup', 'Trousse de récupération', (.44, .24, .19), 3.2, 24, 'atelier', 'commun', PARTOUT, 'toile', ['toile', 'cuir', 'ocre'], decor=True)
def _(p, o):
    w, d, h = .40, .16, .17; N = 28
    def an(z, k): return [(c * q * w / 2 * k, s * q * d / 2 * k * (1 + .10 * sin(pi * z / h)), z) for c, s, q in ((cos(a), sin(a), (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** -.2) for a in (2 * pi * i / N for i in range(N)))]
    p.loft([an(0, .90), an(.004, .97), an(.03, 1.0), an(.09, 1.01), an(.14, .99), an(h, .97), an(h, .945), an(.12, .95), an(.05, .94)], ['cuir', 'cuir', 'toile', 'toile', 'toile', 'cuir', 'toile', 'noir'], True, True)
    for x in (-.11, .11): p.nappe(lambda u, v: (x + .030 * (u - .5), d / 2 * 1.10 + .003, .02 + .13 * v), 1, 4, 'cuir', ep=.004); p.boite((.036, .006, .026), (x, d / 2 * 1.10 + .006, .112), 'laiton', .002)
    for k in (-1, 1): p.lisse([(-.11, k * .078, .150), (-.09, k * .066, .195), (-.03, k * .050, .226), (.03, k * .050, .226), (.09, k * .066, .195), (.11, k * .078, .150)], .0065, 'cuir', 8, 5)
    scie_bois(p, T(.015, -.030, .155) @ R('Y', -4)); pied_biche(p, T(.0, .012, .150) @ R('Y', -7)); tenaille(p, T(-.03, .045, .160)); p.cyl(.013, .10, (.13, .035, .168), 'bois', 12, 'X', b=.004); p.cyl(.004, .08, (.05, .035, .168), 'acier', 8, 'X')


@fiche('trousse_atelier', 'Trousse d’atelier', (.49, .26, .24), 7.5, 68, 'atelier', 'peu commun', PARTOUT, 'rouge', ['rouge', 'bleu', 'vert', 'ocre'], verbe=('Ouvrir la trousse', 'Fermer la trousse'), decor=True)
def _(p, o):
    w, d, h, e = .48, .22, .15, .0025
    p.boite((w, d, e), (0, 0, .006), 'rouge', 0); [p.boite((w, e, h), (0, k * d / 2, .006 + h / 2), 'rouge', .001) for k in (-1, 1)]; [p.boite((e, d, h), (k * w / 2, 0, .006 + h / 2), 'rouge', .001) for k in (-1, 1)]
    for k in (-1, 1): p.tube([(-w / 2, k * d / 2, .006 + h), (w / 2, k * d / 2, .006 + h)], .0032, 'rouge', 6); p.boite((w + .004, .004, .020), (0, k * d / 2, .020), 'noir', .001); [p.boite((.020, .008, .10), (x, k * (d / 2 + .003), .085), 'acier', .002) for x in (-.18, .18)]
    [p.cyl(.012, .006, (sx * .20, sy * .085, .003), 'caoutchouc', 12) for sx in (-1, 1) for sy in (-1, 1)]; p.boite((w - .01, d - .01, .003), (0, 0, .080), 'noir', 0)
    scie_bois(p, T(.0, -.075, .096)); pied_biche(p, T(.0, -.040, .090)); tenaille(p, T(-.08, .0, .090)); tenaille(p, T(.09, .035, .090) @ R('Z', 184), 'bleu')
    for i in range(5): p.cyl(.010 + .0012 * i, .035, (-.19 + .030 * i, .075, .098), 'chrome', 14)
    p.cyl(.012, .14, (.08, .078, .094), 'bois', 12, 'X', b=.004); p.boite((.050, .034, .034), (.17, .078, .098), 'fonte', .005, 1)
    for k in (-1, 1):  # deux volets qui se rejoignent au milieu
        q = o.mobile('volet_' + ('a' if k > 0 else 'b'), (0, k * d / 2, .158), 'X', -128 * k); q.nappe(lambda u, v: (w * (u - .5) * -k, k * (d / 2 - (d / 2 - .002) * v), .159 + .028 * sin(pi / 2 * v)), 2, 6, 'rouge', ep=.0022)
        for x in (-w / 2 + .002, w / 2 - .002): L = [(x, k * d / 2, .158), (x, k * .002, .158), (x, k * .002, .186), (x, k * d / 4, .178)]; q.brut(L, [[0, 1, 2, 3], [3, 2, 1, 0]], 'rouge')
        if k > 0: q.boite((.030, .012, .010), (0, .012, .190), 'chrome', .002); q.lisse([(-.075, .012, .188), (-.070, .010, .226), (-.05, .008, .240), (.05, .008, .240), (.070, .010, .226), (.075, .012, .188)], .006, 'acier', 8, 4); q.cyl(.010, .09, (0, .008, .240), 'caoutchouc', 12, 'X', b=.003)


def scie_metaux(p, M_, m='orange'):
    """Scie à métaux : arc en tube plat, lame tendue entre deux tenons, poignée fermée."""
    with p.en(M_):
        p.lisse([(-.165, 0, -.004), (-.168, 0, .050), (-.150, 0, .082), (.110, 0, .088), (.135, 0, .070), (.138, 0, .012)], .0068, m, 8, 5); p.boite((.300, .0014, .013), (-.014, 0, .000), 'acier', 0)
        for x in (-.163, .136): p.cyl(.0052, .020, (x, 0, .000), 'chrome', 10, 'Y')
        p.cyl(.0045, .032, (-.182, 0, .000), 'chrome', 8, 'X'); p.boite((.012, .030, .006), (-.196, 0, .000), 'chrome', .002)
        p.lisse([(.140, 0, .074), (.200, 0, .070), (.226, 0, .030), (.214, 0, -.024), (.180, 0, -.036), (.158, 0, -.018), (.142, 0, .010)], .0115, 'noir', 9, 4)


def coupe_boulons(p, M_, L=.60, m='rouge'):
    """Coupe-boulons, mâchoires vers +x : becs trapus, biellettes boulonnées, longs bras à poignées de caoutchouc."""
    with p.en(M_):
        for k in (-1, 1):
            with p.en(XZ @ T(0, 0, k * .0035 - .004)): p.plaque([(-v[0], k * v[1]) for v in ((.105, .002), (.098, .024), (.060, .034), (.010, .026), (-.020, .012), (-.018, -.006), (.050, -.004), (.070, .004))][::-k], .010, 'fonte', .001, 1)
            p.lisse([(-.010, 0, k * .012), (-.060, 0, k * .030), (-.140, 0, k * .042), (.105 - L * .75, 0, k * .062), (.105 - L, 0, k * .070)], .0092, m, 10, 4); p.cyl(.0135, L * .24, (.105 - L * .87, 0, k * .0665), 'caoutchouc', 12, 'X', b=.004); p.cyl(.008, .024, (-.012, 0, k * .013), 'acier', 6, 'Y')
        p.boite((.052, .005, .030), (.034, .011, 0), 'acier', .002); p.cyl(.0085, .030, (.046, 0, 0), 'chrome', 6, 'Y')


def rebuts(p, w, d, z, g, n=9):
    """Métal en vrac dans un bac : chutes de tube, fers plats, tôles et une roue dentée ; tout touche le fond ou le bord."""
    p.boite((w * .96, d * .94, .010), (0, 0, z - .030), 'rouille', 0)
    for i in range(n):
        x, y, a, t = g.uniform(-.30, .30) * w, g.uniform(-.28, .28) * d, g.uniform(-40, 40), g.uniform(-16, 16); l = g.uniform(.45, .72) * w; k = i % 3
        with p.en(T(x * .5, y, z + .004 * i - .012) @ R('Z', a * (d / w)) @ R('Y', t)):
            if k == 0: p.tube([(-l / 2, 0, 0), (l / 2, 0, 0)], .013, ('acier', 'cuivre', 'rouille')[i // 3 % 3], 12); [p.cyl(.0100, .003, (e * l / 2, 0, 0), 'noir', 12, 'X') for e in (-1, 1)]
            elif k == 1: p.boite((l, .034, .005), (0, 0, 0), ('rouille', 'alu', 'acier')[i // 3 % 3], .001)
            else: p.nappe(lambda u, v: ((u - .5) * l, (v - .5) * d * .42, .012 * sin(u * 7) + .030 * max(0, u + v - 1.3)), 8, 3, ('acier', 'rouille', 'cuivre')[i // 3 % 3], ep=.0022)


@fiche('caisse_ferrailleur', 'Caisse de ferrailleur', (.55, .57, .46), 14, 150, 'atelier', 'rare', PARTOUT, 'bleu', ['bleu', 'olive', 'ocre', 'rouge'], decor=True)
def _(p, o):
    w, d, h, e = .52, .22, .165, .003
    cuve(p, w, d, h, (0, 0, .012), 'bleu', e, .001, 'rouille'); p.boite((w - .008, d - .008, .002), (0, 0, .075), 'noir', 0)
    for k in (-1, 1):  # bas mangé par la rouille, bord roulé usé jusqu'au métal, équerres rivetées
        p.boite((w + .004, .0035, .022), (0, k * d / 2, .024), 'rouille', .001); p.boite((.0035, d + .004, .022), (k * w / 2, 0, .024), 'rouille', .001); p.tube([(-w / 2, k * d / 2, .012 + h), (w / 2, k * d / 2, .012 + h)], .0042, 'acier', 7); p.tube([(k * w / 2, -d / 2, .012 + h), (k * w / 2, d / 2, .012 + h)], .0042, 'acier', 7)
        for s in (-1, 1):
            p.boite((.034, .0035, .034), (s * (w / 2 - .017), k * (d / 2 + .001), .154), 'acier', .001); p.cyl(.013, .010, (s * .21, k * .080, .005), 'caoutchouc', 12)
            for x in (.010, .024): p.cyl(.0032, .004, (s * (w / 2 - x), k * (d / 2 + .003), .154), 'laiton', 8, 'Y')
        p.boite((w * .72, .004, .012), (0, k * (d / 2 + .001), .100), 'bleu', .002)
        for x, z, l, a, m in ((-.150, .060, .052, 12, 'rouille'), (.095, .135, .040, -8, 'rouille'), (.170, .052, .034, 30, 'rouille'), (-.045, .148, .026, 5, 'rouille'), (-.205, .120, .018, 60, 'rouille')):  # éclats de peinture, à bords rompus
            with p.en(T(x * k, k * (d / 2 + .0008), z) @ R('Y', a)): p.brut([(l * (.55 + .45 * abs(sin(2.3 * i + z * 90))) * cos(i * pi / 5.5), 0, l * .36 * (.5 + .5 * abs(cos(1.7 * i + x * 40))) * sin(i * pi / 5.5)) for i in range(11)], [list(range(11))[::-k]], m)  # une seule face, posée sur la tôle
        with p.en(T(0, k * .172, .250)):  # plateau déployé sur ses bras
            cuve(p, w - .010, .112, .050, (0, 0, 0), 'bleu', .0025, .0008, 'noir'); [p.tube([(-w / 2 + .005, s * .056, .050), (w / 2 - .005, s * .056, .050)], .0034, 'acier', 6) for s in (-1, 1)]; p.boite((.002, .104, .040), (-.045, 0, .022), 'acier', 0); p.boite((.002, .104, .040), (.105, 0, .022), 'acier', 0)
        for s in (-1, 1):
            for a, b in ((.030, .140), (.090, .200)): p.tube([(s * (w / 2 + .004), k * a, .135), (s * (w / 2 + .004), k * b, .270)], .0050, 'acier', 6); p.cyl(.0075, .010, (s * (w / 2 + .004), k * a, .135), 'laiton', 8, 'X'); p.cyl(.0075, .010, (s * (w / 2 + .004), k * b, .270), 'laiton', 8, 'X')
    # plateau avant : douilles, tournevis, boulons ; arrière : clés et burins
    for i in range(6): p.cyl(.0105 + .0014 * i, .036, (-.225 + .031 * i, .200, .271), 'chrome', 14); p.cyl(.0065 + .001 * i, .002, (-.225 + .031 * i, .200, .290), 'noir', 6)
    for i, m in enumerate(('rouge', 'ocre')): p.cyl(.0125, .085, (-.180 + .012 * i, .146 + .026 * i, .268), m, 10, 'X', b=.004); p.cyl(.0036, .080, (-.098 + .012 * i, .146 + .026 * i, .268), 'acier', 8, 'X')
    g = random.Random(5)
    for i in range(9): p.cyl(.0095, .009, (-.020 + g.uniform(0, .100), .140 + g.uniform(0, .062), .259 + .004 * (i % 3)), ('laiton', 'acier', 'rouille')[i % 3], 6)
    tenaille(p, T(.180, .172, .262) @ R('Z', 6), 'rouge')
    for i in range(3): p.boite((.170 - .02 * i, .014, .005), (-.150, -.200 + .026 * i, .262), 'chrome', .002); [p.cyl(.0135, .007, (-.150 + s * (.085 - .01 * i), -.200 + .026 * i, .262), 'chrome', 10) for s in (-1, 1)]
    p.cyl(.008, .130, (.180, -.170, .264), 'fonte', 8, 'X')
    # corps : les trois gros outils, dressés pour être lus de loin
    pied_biche(p, T(-.075, -.055, .255) @ R('Y', -52) @ S(1.3, 1.3, 1.3)); coupe_boulons(p, T(.120, -.008, .385) @ R('Y', -58), .48); scie_metaux(p, T(-.055, .052, .318) @ R('Y', 7), 'orange')
    p.boite((.080, .046, .046), (.190, .070, .105), 'fonte', .005, 1); p.cyl(.011, .180, (.100, .070, .105), 'bois', 10, 'X', b=.003)


@fiche('chariot_demontage', 'Chariot de démontage', (.66, 1.10, .60), 34, 340, 'atelier', 'épique', PARTOUT, 'ocre', ['ocre', 'rouge', 'bleu', 'vert'], decor=True)
def _(p, o):
    for k in (-1, 1):  # diable en tube cintré, montants et poignées
        p.lisse([(k * .195, -.115, .030), (k * .195, -.115, .45), (k * .195, -.120, .80), (k * .192, -.150, .92), (k * .188, -.235, .985)], .0155, 'ocre', 12, 5); p.lisse([(k * .188, -.205, .963), (k * .187, -.300, 1.02)], .0205, 'caoutchouc', 12, 3)
        with p.en(T(k * .275, -.185, .155)):  # roue : pneu, jante de tôle, moyeu
            p.cyl(.153, .064, (0, 0, 0), 'caoutchouc', 32, 'X', b=.020); p.cyl(.092, .068, (0, 0, 0), 'ocre', 24, 'X', b=.004); p.cyl(.054, .072, (0, 0, 0), 'acier', 20, 'X', b=.003); p.cyl(.019, .090, (0, 0, 0), 'chrome', 12, 'X', b=.003); [p.cyl(.006, .076, (0, .038 * cos(a), .038 * sin(a)), 'laiton', 6, 'X') for a in (pi / 4 + i * pi / 2 for i in range(4))]
        p.boite((.010, .085, .100), (k * .206, -.150, .150), 'acier', .003); p.tube([(k * .195, -.112, .38), (k * .206, -.182, .180)], .0085, 'ocre', 8)
    p.cyl(.011, .55, (0, -.185, .155), 'acier', 12, 'X')
    for z in (.20, .40, .60, .82): p.tube([(-.195, -.117, z), (.195, -.117, z)], .0115, 'ocre', 10)
    p.boite((.48, .335, .007), (0, .055, .022), 'acier', .002); p.boite((.48, .010, .075), (0, -.108, .055), 'acier', .002); p.boite((.46, .012, .006), (0, .226, .024), 'rouille', .002)
    # bac de tôle nervuré, plein de métal
    z0, w, d, h = .027, .46, .310, .250; cuve(p, w, d, h, (0, .064, z0), 'alu', .004, .001, 'rouille'); y0, y1 = .064 - d / 2, .064 + d / 2
    for z in (.085, .185): p.boite((w + .006, .007, .014), (0, y1, z0 + z), 'alu', .003); [p.boite((.007, d, .014), (k * w / 2, .064, z0 + z), 'alu', .003) for k in (-1, 1)]
    p.tube([(-w / 2, y0, z0 + h), (w / 2, y0, z0 + h), (w / 2, y1, z0 + h), (-w / 2, y1, z0 + h)], .0072, 'acier', 8, ferme=True)
    with p.en(T(0, .064, 0)): rebuts(p, w - .02, d - .02, z0 + h + .006, random.Random(9), 12)
    p.cyl(.052, .016, (.130, .150, z0 + h + .040), 'rouille', 20, 'Y'); p.cyl(.017, .020, (.130, .150, z0 + h + .040), 'noir', 12, 'Y'); [p.boite((.014, .015, .014), (.130 + .055 * cos(a), .150, z0 + h + .040 + .055 * sin(a)), 'rouille', .001) for a in (i * pi / 5 for i in range(10))]
    # deux sangles à cliquet : du plateau aux montants, tendues sur la face du bac
    for x in (-.140, .030):
        C = [(y1 + .004, .030), (y1 + .010, .10), (y1 + .010, z0 + h - .01), (y1 + .006, z0 + h + .012), (y0 + .02, .395), (-.128, .402)]
        def ruban(u, v, C=C, x=x): i = min(len(C) - 2, int(u * (len(C) - 1))); t = u * (len(C) - 1) - i; return (x + .034 * (v - .5), C[i][0] + (C[i + 1][0] - C[i][0]) * t, C[i][1] + (C[i + 1][1] - C[i][1]) * t)
        p.nappe(ruban, len(C) - 1, 1, 'orange_tissu', ep=.003); p.boite((.044, .016, .062), (x, y1 + .017, .165), 'acier', .003); p.cyl(.008, .052, (x, y1 + .026, .182), 'chrome', 10, 'X')
    # tablette haute : douilles, marteau, tenaille et pied-de-biche
    with p.en(T(0, .018, .485)):
        cuve(p, .43, .225, .075, (0, 0, 0), 'ocre', .003, .001, 'noir'); p.tube([(-.215, -.1125, .075), (.215, -.1125, .075), (.215, .1125, .075), (-.215, .1125, .075)], .0045, 'acier', 7, ferme=True)
        for k in (-1, 1): p.tube([(k * .195, -.133, -.120), (k * .195, .080, -.004)], .0075, 'ocre', 8)
        for i in range(6): p.cyl(.0120 + .0014 * i, .050, (-.165 + .034 * i, .082, .030), 'chrome', 14)
        pied_biche(p, T(.010, .020, .062) @ R('Z', 8) @ R('Y', -8)); tenaille(p, T(-.060, -.030, .058) @ R('Z', -10)); p.cyl(.0125, .190, (.060, -.070, .052), 'bois', 12, 'X', b=.004); p.boite((.036, .086, .036), (.158, -.066, .062), 'fonte', .005, 1)
    # accrochés aux montants : coupe-boulons à gauche, scie en travers, corde de sangle à droite
    coupe_boulons(p, T(-.150, -.086, .710) @ R('Y', 90), .48); scie_metaux(p, T(.060, -.088, .690) @ S(.94, 1, 1), 'orange')
    for z in (.640, .820): p.boite((.120, .022, .012), (-.150, -.102, z), 'cuir', .003)
    for i in range(4): p.tube([(.205 + .050 * cos(t) * (1 + .05 * i), -.092 + .010 * i, .690 + .092 * sin(t) * (1 + .03 * i)) for t in (2 * pi * j / 20 for j in range(20))], .0075, 'orange_tissu', 6, ferme=True)
    p.cyl(.0065, .070, (.205, -.080, .778), 'acier', 8, 'Y')


# ------------------------------------------------------------------ matières en vignette : petites, lisibles à 48 points, une couleur franche chacune
def vignette(cle, nom, taille, m): return fiche(cle, nom, taille, 3, 1, 'atelier', 'commun', PARTOUT, m, [m], decor=True)


def feuille(p, w, d, m, M_, plis=0., coin=0., nu=16, nv=6):
    """Feuille de tôle : `plis` hauteur des ondes, `coin` relevé d'un angle."""
    with p.en(M_): p.nappe(lambda u, v: ((u - .5) * w, (v - .5) * d, plis * sin(u * 6 * pi) + coin * max(0, u + v - 1.25) ** 1.6 * 2), nu, nv, m, None, .005)


@vignette('recolte_ferraille', 'Ferraille', (.40, .24, .34), 'rouille')
def _(p, o):
    feuille(p, .38, .28, 'rouille', T(0, 0, .018), .0, .10); feuille(p, .34, .20, 'acier', T(-.01, .0, .075) @ R('Z', 24) @ R('X', 9), .014, 0, 30, 4); feuille(p, .30, .16, 'rouille', T(.02, -.03, .135) @ R('Z', -32) @ R('Y', -16), .0, .16)
    p.tube([(-.17, .10, .10), (-.02, .05, .165), (.15, -.02, .225)], .014, 'rouille', 10); p.cyl(.030, .035, (-.10, .115, .045), 'acier', 6, 'Y', b=.003); p.cyl(.015, .037, (-.10, .115, .045), 'noir', 12, 'Y')


@vignette('recolte_bois', 'Bois', (.40, .27, .30), 'ecorce')
def _(p, o):
    for k, (x, z, r) in enumerate(((-.122, .070, .068), (.022, .066, .064), (.146, .055, .053), (-.052, .184, .062), (.080, .173, .055))): dy = (.010, -.014, .004, -.006, .015)[k]; buche(p, (x, .14 + dy, z), (x + .004 * (-1) ** k, -.14 + dy, z), r, n=36)


@vignette('recolte_cuivre', 'Cuivre', (.36, .15, .36), 'cuivre')
def _(p, o):
    P = []; n = 34  # couronne lâche : chaque tour a son rayon, sa pente et son jeu
    for i in range(7 * n + 1): a = 2 * pi * i / n; t = i / n; k = 1 + .5 * sin(2.4 * t + 1); r = .140 - .013 * k + .005 * sin(a + 1.7 * t) + .003 * sin(3 * a + 2 * t); P.append((r * cos(a), r * sin(a) * .97, .014 + .0150 * t + .006 * sin(a * 1.0 + 2.2 * t)))
    p.tube(P, .0095, 'cuivre', 8)
    for a in (.55, 2.75, 4.65): p.tube([((.129 + .030 * cos(t)) * cos(a + .05 * sin(t)), (.129 + .030 * cos(t)) * sin(a + .05 * sin(t)), .066 + .068 * sin(t)) for t in (2 * pi * (i / 10) for i in range(24))], .0048, 'cuivre', 6)
    p.lisse([P[-1], (.142, .035, .128), (.118, .082, .150), (.050, .098, .158), (-.012, .070, .142), (-.020, .020, .132)], .0092, 'cuivre', 8, 5)


@vignette('recolte_tissu', 'Tissu', (.38, .24, .30), 'velours')
def _(p, o):
    g = random.Random(12); z0 = .006
    for k, (m, w, d, plis, ep) in enumerate((('laine', .35, .27, 3, .0155), ('velours_vert', .335, .262, 4, .0120), ('tweed', .34, .268, 3, .0150), ('velours', .325, .255, 3, .0160))):  # chaque étoffe : une seule bande repliée sur elle-même, dos ronds, bords mous
        f = [g.random() * 6.28 for _ in range(4)]; C = []; sens = 1 if k % 2 else -1
        for i in range(plis):
            q = 1 if i % 2 == 0 else -1; jeu = g.uniform(0, .014); L = [-1, -.6, -.2, .2, .6, 1]; C += [(q * x * (w / 2 - jeu - ep / 2), i * ep) for x in L]
            if i < plis - 1: C += [(q * (w / 2 - jeu - ep / 2) + q * ep * .62 * cos(a), i * ep + ep / 2 + ep * .5 * sin(a)) for a in (-.75, 0, .75)]
        n = len(C) - 1; tour = R('Z', (4, -3, 2, -5)[k])
        def etoffe(u, v, C=C, n=n, f=f, d=d, z0=z0, ep=ep, plis=plis):
            i = min(n, max(0, round(u * n))); x, z = C[i]; y = (v - .5); b = 1 + .018 * sin(9 * x + f[0] + z * 60); mou = .0045 * sin(11 * x + 7 * y + f[1]) + .003 * sin(23 * y + f[2] + 5 * x); tombe = -.010 * max(0, abs(y) * 2 - .78) / .22 * (z / (plis * ep)); return (x + .004 * sin(12 * y + f[3]), y * d * b, z0 + z + mou * (.3 + z / (plis * ep)) + tombe)
        with p.en(T(.005 * sens, 0, 0), tour): p.nappe(etoffe, n, 8, m, ep=ep * .72)
        z0 += plis * ep + .0045
    h = z0 + .004; p.lisse([(-.055, y, z) for y, z in ((-.148, .015), (-.150, h * .55), (-.120, h + .002), (0, h - .003), (.120, h + .002), (.150, h * .55), (.148, .015), (0, .002))], .0042, 'corde', 7, 4, ferme=True); p.boule(.010, (-.055, .01, h + .004), 'corde', 10, 7); [p.lisse([(-.055, .01, h + .004), (-.055 + a, .035, h + .016), (-.055 + 1.9 * a, .020, h + .003)], .0036, 'corde', 6, 4) for a in (-.030, .034)]


@vignette('recolte_tole', 'Tôle redressée', (.40, .07, .30), 'acier')
def _(p, o):
    for k, (x, y, a) in enumerate(((0, 0, 0), (.012, .008, 3), (-.006, -.004, -2))):
        with p.en(T(x, y, .013 * k), R('Z', a)): p.dalle(.38, .27, .006, (0, 0, 0), 'acier' if k < 2 else 'inox', .012, .0015, 4)
    with p.en(T(-.006, -.004, .034), R('Z', -2)): p.nappe(lambda u, v: (.19 - .055 * u * cos(1.1 * u), (v - .5) * .27, .034 * sin(1.5 * u)), 8, 2, 'inox', None, .004); p.vis([(x, y, .001) for x in (-.17, .10) for y in (-.115, .115)], 'noir', .006, 'Z', .002)


@vignette('recolte_planches', 'Planches', (.42, .17, .28), 'bois_clair')
def _(p, o):
    g = random.Random(2)
    for j in range(4):
        for i in range(2 if j < 3 else 1): p.boite((.41 - g.uniform(0, .025), .118, .030), (g.uniform(-.008, .008), (-.064 + .128 * i) if j < 3 else .012, .015 + .041 * j), 'bois_clair', .003, 2, 0)
        if j < 3: [p.boite((.022, .25, .011), (x, 0, .0355 + .041 * j), 'noyer', .001, 1, 1) for x in (-.13, .13)]


construit('recolte', 'Récolte')
