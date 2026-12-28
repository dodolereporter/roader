"""Famille mer : port, plage et pêche côtière."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

MER = ('plages', 'falaises', 'mediterranee', 'delta')
PEINT = ['bleu', 'rouge', 'vert', 'ocre', 'orange', 'creme', 'olive']


def corde_lovee(p, c, r, h, rc=.009, m='corde', tours=5, rnd=.006):
    """Glène posée à plat : tours empilés, légèrement déportés."""
    g = p.rnd; pts = []
    for i in range(tours * 16 + 1): t = 2 * pi * i / 16; k = i / 16; q = r * (1 - .10 * ((k * 1.7) % 1)); pts.append((c[0] + q * cos(t) + g.uniform(-rnd, rnd) * .5, c[1] + q * sin(t) + g.uniform(-rnd, rnd) * .5, c[2] + rc + h * k / tours))
    p.tube(pts, rc, m, 6)


@fiche('barque', 'Barque de pêche', (1.42, .72, 3.60), 88, 260, 'route', 'peu commun', MER, 'bleu', PEINT, conteneur=300)
def _(p, o):
    L = 1.80; S = [-1, -.80, -.55, -.25, .05, .35, .62, .82, .94, 1.0]; n = 12
    larg = lambda s: .70 * (1 - .22 * max(0, -s) ** 2.2) * (1 - max(0, s) ** 2.6) ** .62 + .012
    haut = lambda s: .44 + .06 * max(0, -s) ** 2 + .24 * max(0, s) ** 2.4
    fond = lambda s: .05 + .02 * max(0, -s) ** 2 + .30 * max(0, s - .45) ** 2
    def pt(s, u, e=0.):  # u de -1 (bâbord) à 1 : plat-bord, bouchain, quille
        a = abs(u); k = 1 if u > 0 else -1; w, h, f = larg(s) - e, haut(s), fond(s) + e
        P = [(0, f), (w * .55, f + .012), (w * .80, f + .07 + .06 * max(0, s)), (w * .93, f + (h - f) * .50), (w, h)]; t = a * 4; i = min(3, int(t)); q = t - i; return (k * (P[i][0] * (1 - q) + P[i + 1][0] * q), s * L, P[i][1] * (1 - q) + P[i + 1][1] * q)
    couche = lambda j: 'bleu' if j < 2 or j > 9 else 'creme' if j in (2, 9) else 'rouge'
    p.nappe(lambda u, v: pt(-1 + 2 * v if v < 1 else 1, 1 - 2 * u), 16, 20, lambda u, v: 'bleu' if abs(1 - 2 * u) > .78 else 'creme' if abs(1 - 2 * u) > .70 else 'rouge')
    p.nappe(lambda u, v: pt(-.985 + 1.925 * v, -1 + 2 * u, .020), 16, 20, lambda u, v: 'creme')
    # tableau arrière et liston
    A = [pt(-1, -1 + 2 * i / 16) for i in range(17)]; B = [(x * .985, y + .03, z + .004) for x, y, z in A]; p.brut(A + B, [list(range(17)), list(range(17, 34))[::-1]], ['bleu', 'creme']); p.boite((2 * larg(-1) * .97, .034, .030), (0, -L + .018, haut(-1) + .008), 'vieux_bois', .004, 1, 0)
    for k in (-1, 1): p.tube([(k * (larg(s) - .008), s * L, haut(s) + .004) for s in np.linspace(-1, .995, 26)], .021, 'vieux_bois', 7)
    p.tube([(0, L * s, fond(s) - .022) for s in np.linspace(-1, .9, 16)] + [(0, L * .985, .36), (0, L * 1.004, .56), (0, L * 1.004, .70)], .024, 'vieux_bois', 7)
    for s, d, w in ((-.70, .30, .0), (-.10, .24, 0), (.46, .24, 0)):
        x = larg(s) * .90; p.boite((2 * x - .03, d, .028), (0, s * L, .335), 'vieux_bois', .005, 1, 0); [p.boite((.03, d * .8, .030), (k * (x - .035), s * L, .308), 'vieux_bois', .003, 1, 1) for k in (-1, 1)]; p.boite((.05, .05, .25), (0, s * L, .20), 'vieux_bois', .004, 1, 2)
    for i in range(5): x = -.26 + .13 * i; p.boite((.105, 2.1 - .5 * abs(i - 2) * .5, .014), (x, -.12, .092), 'vieux_bois', .003, 1, 1)
    for y in (-.75, -.1, .5): p.boite((.62, .05, .018), (0, y, .078), 'vieux_bois', .003, 1, 0)
    for s in (-.85, -.52, -.32, .12, .28, .66):
        for k in (-1, 1): p.tube([(lambda q: (q[0], q[1], q[2] + .001))(pt(s, k * u, .026)) for u in (.18, .30, .5, .75, .97)], .0105, 'vieux_bois', 5)
    # dames de nage et avirons rangés sur les bancs
    for k in (-1, 1):
        x = k * (larg(.10) - .006); p.boite((.045, .16, .026), (x, .18, haut(.1) + .030), 'vieux_bois', .004, 1, 1); p.tube([(x + k * 0, .18 + .034 * cos(a), haut(.1) + .083 + .036 * sin(a)) for a in np.linspace(pi * .88, pi * 2.12, 10)], .0062, 'acier', 6); p.cyl(.007, .05, (x, .18, haut(.1) + .045), 'acier', 8)
        with p.en(T(k * .20, -.25, .366), R('Z', k * -3)): p.tube([(0, -1.0, 0), (0, .55, 0)], .018, 'bois_clair', 10); p.tube([(0, -1.10, 0), (0, -1.0, 0)], .0145, 'cuir', 9); p.loft([[(a * w, y, b * h) for a, b in ((-1, 0), (-.4, -1), (.4, -1), (1, 0), (.4, 1), (-.4, 1))] for y, w, h in ((.50, .018, .016), (.66, .045, .010), (.95, .066, .006), (1.12, .060, .005))][::-1], 'bois_clair', True, True)
    p.tube(cercle(.036, (0, L * 1.004 + .052, .60), 14, 'yz'), .006, 'acier', 6, ferme=True); corde_lovee(p, (.02, 1.20, .118), .12, .05, .008)
    q = o.lointain()
    S_ = (-1, -.5, 0, .5, .82, 1); U = (-1, -.75, -.5, 0, .5, .75, 1); q.brut([pt(s, u) for s in S_ for u in U] + [pt(s, u * .985, .03) for s in S_ for u in U], [[i * 7 + j, i * 7 + j + 1, i * 7 + j + 8, i * 7 + j + 7] for i in range(5) for j in range(6)] + [[42 + i * 7 + j, 42 + i * 7 + j + 7, 42 + i * 7 + j + 8, 42 + i * 7 + j + 1] for i in range(5) for j in range(6)] + [list(range(7))[::-1], list(range(42, 49))], [('bleu' if j in (0, 5) else 'rouge') for i in range(5) for j in range(6)] + ['creme'] * 60 + ['bleu', 'creme'])
    for s in (-.70, -.10, .46): q.boite((2 * larg(s) * .92, .26, .03), (0, s * L, .335), 'vieux_bois', 0)
    q.boite((.80, 2.0, .015), (0, -.12, .115), 'vieux_bois', 0)


@fiche('filet_peche', 'Tas de filets et flotteurs', (1.10, .44, .90), 16, 24, 'route', 'commun', MER, 'velours_vert', ['velours_vert', 'orange_tissu', 'toile', 'corde'], lot=True)
def _(p, o):
    g = p.rnd; ph = [g.random() * 6 for _ in range(6)]; H = lambda x, y: .32 * max(0, 1 - (x / .52) ** 2 - (y / .43) ** 2) ** .80 * (.92 + .20 * sin(11 * x + ph[0]) * cos(12 * y + ph[1]) + .13 * sin(21 * x + 15 * y + ph[4]) + .08 * sin(33 * x - 25 * y + ph[3])) + .010
    f = lambda u, v: (lambda a, r: (r * .52 * cos(a), r * .43 * sin(a), (lambda x, y: H(x, y))(r * .52 * cos(a), r * .43 * sin(a))))(2 * pi * u, 1 - v)
    p.nappe(lambda u, v: (lambda q: (q[0], q[1], q[2] - .012 if v > 0 else 0))(f(u, v)), 44, 14, 'velours_vert'); p.brut([(q[0], q[1], 0) for q in (f(i / 44, 0) for i in range(44))], [list(range(44))[::-1]], 'velours_vert')
    # mailles tendues sur le tas, en deux sens
    for s in (-1, 1):
        for i in range(17):
            P = []
            for j in range(26):
                a = -1.2 + 2.4 * j / 25; b = -1.05 + 2.1 * i / 16; x, y = (a + s * b) * .5, (a * s * -1 + b) * .5 if s > 0 else (a + b) * .5; e = (x / .53) ** 2 + (y / .44) ** 2
                if e < .97: P.append((x, y, H(x, y) + .006 + .006 * sin(9 * a + i)))
            if len(P) > 8: p.tube(P, .0036, 'toile', 4)
    P = [(x, y, H(x * .9, y * .9) + .016) for x, y in ((.50 * cos(t) * (1 - .55 * t / 9), .41 * sin(t) * (1 - .55 * t / 9)) for t in np.linspace(0, 9, 44))]; p.tube(P, .0075, 'corde', 6)
    for i in range(3, 42, 4):
        a, b = Vector(P[i]), Vector(P[i + 1])
        with p.en(T(*a), (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()): p.tour([(.006, -.042), (.024, -.036), (.031, -.012), (.031, .012), (.024, .036), (.006, .042)], 'orange' if i % 8 == 3 else 'liege', 12)


@fiche('casier_homard', 'Casier à homards', (.46, .36, .66), 5.5, 28, 'route', 'commun', ('falaises', 'plages', 'delta'), 'vieux_bois', ['vieux_bois', 'bois_clair', 'noyer'], conteneur=20)
def _(p, o):
    a = lambda t: (.205 * cos(t), .043 + .287 * max(0, sin(t)) ** .9)
    for i in range(6): p.boite((.040, .64, .014), (-.17 + .068 * i, 0, .021), 'vieux_bois', .003, 1, 1)
    for y in (-.29, 0, .29): p.boite((.43, .030, .020), (0, y, .040), 'vieux_bois', .003, 1, 0); p.tube([(a(t)[0], y, a(t)[1]) for t in np.linspace(-.02, pi + .02, 15)], .0088, 'vieux_bois', 7)
    for i in range(9):
        t = pi * (i + .5) / 9; x, z = a(t); n = math.degrees(math.atan2(z - .10, x))
        with p.en(T(x, 0, z), R('Y', -n + 90)): p.boite((.030, .635, .009), (0, 0, .011), 'vieux_bois', .002, 1, 1)
    # filets des deux bouts et goulot
    for y, k in ((-.30, -1), (.30, 1)):
        for s in (-1, 1):
            for i in range(-3, 4):
                P = [(x, y, z) for x, z in ((i * .062 + s * q * .30 - s * .0, .05 + q * .30) for q in np.linspace(0, 1, 12)) if abs(x) < .195 * max(0, 1 - ((z - .055) / .285) ** 2) ** .5 + .006]
                if len(P) > 1: p.tube(P, .0016, 'velours_vert', 4)
        p.tube([(.058 * cos(t), y - k * .10, .17 + .058 * sin(t)) for t in (2 * pi * i / 18 for i in range(18))], .0045, 'vieux_bois', 6, ferme=True); [p.tube([(.058 * cos(t), y - k * .10, .17 + .058 * sin(t)), (.12 * cos(t), y - k * .002, .175 + .115 * sin(t))], .0016, 'velours_vert', 4) for t in (2 * pi * i / 12 for i in range(12))]
    p.lisse([(-.06, -.05, .335), (-.03, -.03, .352), (.04, .02, .352), (.08, .06, .335), (.17, .16, .262), (.222, .24, .10), (.235, .26, .012)], .0062, 'corde', 6, 4)
    q = o.lointain()
    q.boite((.42, .64, .02), (0, 0, .025), 'vieux_bois', 0)
    for y in (-.29, 0, .29): q.tube([(a(t)[0], y, a(t)[1]) for t in np.linspace(0, pi, 6)], .012, 'vieux_bois', 3)
    for i in range(5):
        t = pi * (i + .5) / 5; x, z = a(t); n = math.degrees(math.atan2(z - .10, x))
        with q.en(T(x, 0, z), R('Y', -n + 90)): q.boite((.036, .635, .012), (0, 0, .011), 'vieux_bois', 0)


@fiche('bouee_couronne', 'Bouée couronne', (.74, .74, .13), 2.4, 26, 'route', 'commun', MER, 'vinyl_rouge', ['vinyl_rouge', 'vinyl_orange', 'vinyl_bleu', 'vinyl_vert'], wall=True)
def _(p, o):
    R0, r = .285, .062
    for i in range(8):
        a0, a1 = 2 * pi * i / 8 + pi / 8, 2 * pi * (i + 1) / 8 + pi / 8; m = 'vinyl_rouge' if i % 2 else 'vinyl_blanc'
        p.nappe(lambda u, v: (lambda a, b: ((R0 + r * cos(b)) * cos(a), .064 + r * .95 * sin(b), .37 + (R0 + r * cos(b)) * sin(a)))(a0 + (a1 - a0) * u, 2 * pi * v), 6, 14, m)
    for i in range(4):
        a = pi / 4 + i * pi / 2; p.tube([((R0 + (r + .006) * cos(b)) * cos(a) - .0 * sin(a), .064 + (r * .95 + .006) * sin(b), .37 + (R0 + (r + .006) * cos(b)) * sin(a)) for b in (2 * pi * j / 14 for j in range(14))], .009, 'corde', 6, ferme=True)
        b = a + pi / 2; p.lisse([((R0 + .066) * cos(a), .064, .37 + (R0 + .066) * sin(a)), ((R0 + .092) * cos(a + .35), .060, .37 + (R0 + .092) * sin(a + .35)), ((R0 + .088) * cos((a + b) / 2), .055, .37 + (R0 + .088) * sin((a + b) / 2)), ((R0 + .092) * cos(b - .35), .060, .37 + (R0 + .092) * sin(b - .35)), ((R0 + .066) * cos(b), .064, .37 + (R0 + .066) * sin(b))], .0058, 'corde', 6, 4)


@fiche('balise_mer', 'Balise de chenal échouée', (.84, 1.92, .84), 130, 90, 'route', 'rare', MER, 'rouge', ['rouge', 'vert', 'ocre'], light=dict(color='#ff5a4a', power=1.0))
def _(p, o):
    p.tour([(0, 0), (.30, 0), (.34, .02), (.40, .16), (.42, .30), (.415, .32), (.42, .34), (.40, .48), (.31, .60), (.16, .66), (0, .67)], 'rouge', 36); p.tour([(.414, .285), (.430, .290), (.430, .345), (.414, .350)], 'noir', 36)
    for i in range(4): a = pi / 4 + i * pi / 2; p.tube([(.20 * cos(a), .20 * sin(a), .635), (.085 * cos(a), .085 * sin(a), 1.62)], .0135, 'acier', 8); p.tube([(.395 * cos(a), .395 * sin(a), .455), (.425 * cos(a), .425 * sin(a), .52), (.375 * cos(a), .375 * sin(a), .555)], .012, 'acier', 7)
    for z, q in ((.95, .163), (1.28, .124)): p.tube([(q * cos(pi / 4 + i * pi / 2), q * sin(pi / 4 + i * pi / 2), z) for i in range(4)], .009, 'acier', 6, ferme=True)
    for k in range(4): a = pi / 4 + k * pi / 2; b = a + pi / 2; p.tube([(.163 * cos(a), .163 * sin(a), .95), (.124 * cos(b), .124 * sin(b), 1.28)], .006, 'acier', 5)
    p.tour([(0, 1.605), (.125, 1.605), (.130, 1.612), (.130, 1.632), (0, 1.636)], 'rouge', 24); p.tour([(0, 1.634), (.066, 1.634), (.068, 1.65), (.060, 1.655), (.066, 1.69), (.060, 1.72), (.066, 1.75), (.055, 1.80), (.02, 1.825), (0, 1.828)], 'feu_rouge', 24); p.tour([(0, 1.822), (.035, 1.822), (.030, 1.84), (0, 1.848)], 'acier', 16); [p.tube([(.095 * cos(a), .095 * sin(a), 1.63), (.10 * cos(a), .10 * sin(a), 1.76), (.03 * cos(a), .03 * sin(a), 1.90)], .006, 'acier', 6) for a in (0, 2.094, 4.189)]; p.boule(.02, (0, 0, 1.90), 'acier', 10, 7)
    g = p.rnd
    for i in range(26): a, z = g.random() * 6.28, g.uniform(.03, .20); q = .34 + .06 * min(1, z / .16); s = g.uniform(.014, .024); p.boule(s, (q * cos(a) * .99, q * sin(a) * .99, z), 'os', 6, 4, (1, 1, .9))
    l = o.allume(); l.tour([(0, 1.66), (.040, 1.66), (.044, 1.74), (.030, 1.79), (0, 1.80)], 'neon', 14); l.tour([(.0675, 1.660), (.0690, 1.690), (.0690, 1.752), (.0675, 1.755)], 'neon', 24)
    q = o.lointain()
    q.tour([(0, 0), (.30, 0), (.41, .16), (.415, .285)], 'rouge', 10); q.tour([(.415, .285), (.425, .345)], 'noir', 10); q.tour([(.415, .345), (.40, .48), (.31, .60), (0, .67)], 'rouge', 10)
    for i in range(4): a = pi / 4 + i * pi / 2; q.tube([(.20 * cos(a), .20 * sin(a), .60), (.085 * cos(a), .085 * sin(a), 1.62)], .019, 'acier', 3)
    q.boite((.24, .24, .03), (0, 0, 1.62), 'rouge', 0); q.cyl(.066, .20, (0, 0, 1.73), 'feu_rouge', 6); [q.boite((.25, .018, .018), (0, k * .115, 1.0), 'acier', 0) for k in (-1, 1)]


@fiche('cabine_plage', 'Cabine de plage rayée', (1.24, 2.28, 1.20), 140, 210, 'route', 'peu commun', ('plages', 'mediterranee'), 'bleu', PEINT, conteneur=200)
def _(p, o):
    w, d, h = .56, .52, 1.78; p.boite((1.20, 1.12, .07), (0, 0, .035), 'vieux_bois', .006, 1, 0)
    for i in range(8):
        x = -.49 + .14 * i; m = 'bleu' if i % 2 else 'blanc'; zt = h + (.36 * (1 - abs(x) / .56)); p.boite((.138, .022, zt - .07), (x, -d, .07 + (zt - .07) / 2 - .02), m, .003, 1, 2)
    for k in (-1, 1):
        for i in range(8): y = -.4375 + .125 * i; p.boite((.022, .123, h - .07), (k * w, y, .07 + (h - .07) / 2), 'bleu' if i % 2 else 'blanc', .003, 1, 2)
        for y in (-d + .012, d - .012): p.boite((.05, .05, h - .06), (k * (w - .03), y, .07 + (h - .07) / 2), 'blanc', .004, 1, 2)
        with p.en(T(k * .315, 0, 1.955), R('Y', k * 32.5)): p.boite((.765, 1.18, .020), (0, 0, .012), 'bleu', .003, 1, 0); [p.boite((.755, .028, .014), (0, -.56 + .16 * i, .028), 'blanc', .003, 1, 0) for i in range(8)]
    p.boite((.07, 1.19, .05), (0, 0, 2.175), 'blanc', .008, 1, 1)
    # façade : montants, linteau, fronton et petit hublot de tôle
    for k in (-1, 1): p.boite((.115, .024, h - .08), (k * .4925, d, .07 + (h - .08) / 2), 'blanc', .003, 1, 2)
    p.boite((.875, .024, .05), (0, d, h - .035), 'blanc', .003, 1, 0); p.brut([(x, y, z) for y in (d + .010, d - .012) for x, z in ((.55, h - .012), (-.55, h - .012), (0, h + .34))], [[0, 1, 2][::-1], [3, 4, 5], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], 'bleu'); p.tube(cercle(.062, (0, d + .012, h + .12), 20, 'xz'), .010, 'blanc', 6, ferme=True)
    p.boite((1.06, .30, .024), (0, -.355, .50), 'vieux_bois', .004, 1, 0); [p.boite((.05, .26, .40), (x, -.36, .28), 'vieux_bois', .004, 1, 2) for x in (-.48, .48)]; p.facade(.66, .06, .016, (0, -d + .020, 1.45), 'vieux_bois', .008, .002); [p.cyl(.008, .07, (x, -d + .058, 1.45), 'laiton', 8, 'Y') for x in (-.24, -.08, .08, .24)]
    q = o.mobile('porte', (-.430, d + .012, .9), 'Z', 105)
    for i in range(6): q.boite((.1395, .022, 1.62), (-.3575 + .143 * i, d + .001, .895), 'blanc' if i % 2 else 'bleu', .003, 1, 2)
    for z in (.32, 1.46): q.boite((.80, .018, .085), (0, d + .020, z), 'blanc', .004, 1, 0)
    q.bouton((.36, d + .012, .95), .017, 'laiton'); [q.cyl(.010, .09, (-.428, d + .018, z), 'laiton', 10) for z in (.32, 1.46)]
    for i in range(3): q.boite((.14, .008, .012), (0, d + .014, 1.24 + .035 * i), 'noir', .001)
    q = o.lointain()
    q.boite((1.20, 1.12, .07), (0, 0, .035), 'vieux_bois', 0); H_ = h + .02
    for s in (-1, 1):
        for i in range(8): y0, y1 = -.52 + .13 * i, -.39 + .13 * i; q.brut([(s * w, y0, .07), (s * w, y1, .07), (s * w, y1, H_), (s * w, y0, H_)], [[0, 1, 2, 3] if s > 0 else [3, 2, 1, 0]], 'bleu' if i % 2 else 'blanc')
        for i in range(8): x0, x1 = -.56 + .14 * i, -.42 + .14 * i; q.brut([(x0, s * d, .07), (x1, s * d, .07), (x1, s * d, H_), (x0, s * d, H_)], [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]], 'bleu' if i % 2 else 'blanc')
        q.brut([(-.56, s * d, H_), (.56, s * d, H_), (0, s * d, h + .35)], [[0, 1, 2] if s < 0 else [2, 1, 0]], 'bleu')
        with q.en(T(s * .315, 0, 1.955), R('Y', s * 32.5)): q.boite((.765, 1.18, .020), (0, 0, .012), 'bleu', 0); [q.brut([(-.38, y - .035, .0235), (.38, y - .035, .0235), (.38, y + .035, .0235), (-.38, y + .035, .0235)], [[0, 1, 2, 3]], 'blanc') for y in (-.48, -.16, .16, .48)]


@fiche('chaise_sauveteur', 'Chaise haute de surveillant', (.98, 2.30, 1.16), 46, 120, 'route', 'rare', ('plages', 'mediterranee'), 'blanc', ['blanc', 'bleu', 'rouge', 'creme'], seat=True, plan=1.55)
def _(p, o):
    zs = 1.52
    for k in (-1, 1):
        p.tube([(k * .47, .50, .02), (k * .335, .26, zs + .02)], .034, 'blanc', 4); p.tube([(k * .47, -.56, .02), (k * .335, -.26, zs - .02), (k * .315, -.335, zs + .70)], .034, 'blanc', 4)
        for z in (.42, 1.02): t = z / zs; p.tube([(k * (.47 - .135 * t), .50 - .24 * t, z), (k * (.47 - .135 * t), -.56 + .30 * t, z)], .024, 'blanc', 4)
        p.boite((.075, .60, .026), (k * .345, -.03, zs + .262), 'blanc', .008, 1, 1); p.tube([(k * .335, .20, zs), (k * .345, .21, zs + .25)], .024, 'blanc', 4)
    for i in range(5): z = .24 + .27 * i; t = z / zs; p.boite((2 * (.47 - .135 * t) + .05, .060, .030), (0, .515 - .24 * t, z), 'blanc', .006, 1, 0)
    for z in (.32, .92): t = z / zs; p.boite((2 * (.47 - .135 * t) + .02, .030, .060), (0, -.575 + .30 * t, z), 'blanc', .006, 1, 0)
    for k in (-1, 1): p.boite((.05, .56, .040), (k * .305, -.01, zs + .002), 'blanc', .004, 1, 1)
    for i in range(6): p.boite((.68, .083, .024), (0, .235 - .092 * i, zs + .030), 'blanc', .005, 1, 0)
    for i in range(4): z = zs + .19 + .135 * i; p.boite((.66, .022, .095), (0, -.268 - .075 * (z - zs) / .70 + .012, z), 'rouge' if i == 2 else 'blanc', .005, 1, 0)
    with p.en(T(.375, .235, zs - .30), R('Z', 90), R('X', 0)):
        for i in range(8): a0, a1 = 2 * pi * i / 8, 2 * pi * (i + 1) / 8; p.nappe(lambda u, v: (lambda a, b: ((.115 + .030 * cos(b)) * cos(a), -.040 + .028 * sin(b), (.115 + .030 * cos(b)) * sin(a)))(a0 + (a1 - a0) * u, 2 * pi * v), 3, 9, 'rouge' if i % 2 else 'blanc')
        p.lisse([(0, -.04, .085), (-.0, .0, .135), (.0, .035, .20)], .006, 'corde', 6, 3)
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    for k in (-1, 1): q.tube([(k * .47, .50, 0), (k * .335, .26, zs)], .040, 'blanc', 3); q.tube([(k * .47, -.56, 0), (k * .335, -.26, zs), (k * .315, -.335, zs + .70)], .040, 'blanc', 3); q.boite((.075, .60, .03), (k * .345, -.03, zs + .262), 'blanc', 0)
    for i in range(5): z = .24 + .27 * i; t = z / zs; q.boite((2 * (.47 - .135 * t), .055, .045), (0, .515 - .24 * t, z), 'blanc', 0)
    q.boite((.68, .56, .03), (0, .005, zs + .030), 'blanc', 0); [q.boite((.66, .03, .115), (0, -.268 - .075 * (z - zs) / .70 + .012, z), 'rouge' if i == 2 else 'blanc', 0) for i, z in enumerate(zs + .19 + .135 * i for i in range(4))]


@fiche('ancre', 'Ancre à jas', (.72, 1.08, .20), 42, 60, 'route', 'peu commun', MER, 'rouille', ['rouille', 'noir', 'fonte'], wall=True)
def _(p, o):
    y = .055; p.loft([[(a * w, y + b * w * .8, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w in ((.06, .034), (.20, .030), (.90, .022), (.985, .022))], 'rouille', True, True)
    P = courbe([(-.335, y, .335), (-.27, y, .16), (-.12, y, .055), (0, y, .034), (.12, y, .055), (.27, y, .16), (.335, y, .335)], 5); p.tube(P, [.012 + .024 * (1 - abs(i / (len(P) - 1) * 2 - 1)) ** .6 for i in range(len(P))], 'rouille', 9)
    for k in (-1, 1): p.loft([[(k * x + a, y + b, z + c) for a, b, c in ((-.008 * k, -.055 * s, .02 * s), (.010 * k, -.055 * s, -.0 * s), (.010 * k, .055 * s, 0), (-.008 * k, .055 * s, .02 * s))][::k] for x, z, s in ((.262, .165, .55), (.292, .235, 1), (.330, .335, .35), (.338, .365, .08))], 'rouille', True, True)
    p.tube([(-.30, y, .845), (.30, y, .845)], .0165, 'rouille', 10); [p.boule(.030, (k * .30, y, .845), 'rouille', 10, 8) for k in (-1, 1)]
    p.tube(cercle(.062, (0, y, 1.022), 20, 'xz'), .0105, 'rouille', 8, ferme=True); p.chaine((.010, y + .010, .965), (.055, y + .030, .56), 'rouille', .055, .0065); p.lisse([(0, y, 1.0), (-.03, y + .036, .95), (.02, y + .042, .88), (.045, y + .030, .80)], .0085, 'corde', 7, 4)


@fiche('roue_barre', 'Roue de gouvernail', (.78, .78, .10), 7, 95, 'voyageur', 'rare', MER, 'noyer', ['noyer', 'bois_clair', 'vieux_bois'], wall=True)
def _(p, o):
    c = .39; y = .055
    with p.en(T(0, y, c), R('X', -90)):
        p.tour([(.228, -.016), (.232, -.019), (.278, -.019), (.282, -.016), (.282, .016), (.278, .019), (.232, .019), (.228, .016), (.228, -.016)], 'noyer', 48); [p.tour([(q - .004, .0185), (q - .004, .0205), (q + .004, .0205), (q + .004, .0185)], 'laiton', 48) for q in (.255,)]
        p.tour([(0, -.050), (.040, -.050), (.040, -.026), (.062, -.024), (.064, .022), (.058, .027), (0, .027)], 'noyer', 32); p.tour([(0, .026), (.038, .026), (.038, .031), (.012, .035), (.010, .042), (0, .043)], 'laiton', 28)
        for i in range(8):
            with p.en(R('Z', 45 * i)): p.loft([[(q, a * cos(t), a * sin(t)) for t in (-2 * pi * j / 10 for j in range(10))][::-1] for q, a in ((.055, .013), (.075, .010), (.10, .0145), (.15, .0125), (.19, .0145), (.232, .0115), (.29, .0115), (.305, .015), (.335, .0165), (.370, .014), (.384, .008), (.387, .002))], 'noyer', True, True)


@fiche('lanterne_marine', 'Fanal de bateau', (.20, .34, .20), 1.9, 58, 'voyageur', 'peu commun', MER, 'laiton', ['laiton', 'cuivre', 'vert'], light=dict(color='#ffcf8a', power=1.3))
def _(p, o):
    p.tour([(0, 0), (.074, 0), (.080, .004), (.080, .016), (.070, .024), (.066, .052), (.072, .056), (.072, .064), (.052, .066), (0, .066)], 'laiton', 32); p.tour([(.050, .066), (.058, .090), (.064, .125), (.064, .150), (.058, .185), (.050, .206), (.0485, .206), (.0565, .184), (.0622, .150), (.0622, .125), (.0565, .091), (.0485, .066)], 'verre', 28)
    for z in (.105, .138, .171): p.tube(cercle(.0705 if z == .138 else .0665, (0, 0, z), 28), .0024, 'laiton', 6, ferme=True)
    for i in range(6): a = 2 * pi * i / 6; p.lisse([(.066 * cos(a), .066 * sin(a), .060), (.0695 * cos(a), .0695 * sin(a), .10), (.0735 * cos(a), .0735 * sin(a), .138), (.0695 * cos(a), .0695 * sin(a), .175), (.062 * cos(a), .062 * sin(a), .212)], .0024, 'laiton', 6, 3)
    p.tour([(0, .204), (.064, .204), (.070, .208), (.070, .218), (.056, .226), (.044, .252), (.030, .262), (.030, .272), (.036, .276), (.034, .284), (.012, .296), (0, .297)], 'laiton', 32)
    p.tour([(0, .066), (.020, .066), (.020, .082), (.010, .088), (0, .088)], 'laiton', 16); p.boite((.012, .003, .016), (0, 0, .094), 'creme_tissu', 0)
    p.lisse([(-.070, 0, .212), (-.088, 0, .225), (-.080, 0, .290), (-.03, 0, .333), (.03, 0, .333), (.080, 0, .290), (.088, 0, .225), (.070, 0, .212)], .0032, 'laiton', 7, 5); p.cyl(.0075, .055, (0, 0, .3345), 'noyer', 10, 'X', b=.002)
    l = o.allume(); l.tour([(0, .098), (.007, .104), (.0085, .114), (.004, .132), (0, .146)], 'lampe', 10); l.tour([(0, .100), (.004, .106), (0, .122)], 'flamme_coeur', 8)


@fiche('seau_plage', 'Seau, pelle et moules à sable', (.42, .24, .32), .6, 9, 'route', 'commun', ('plages', 'mediterranee', 'dunes'), 'vinyl_rouge', ['vinyl_rouge', 'vinyl_bleu', 'vinyl_ocre', 'vinyl_vert'], lot=True)
def _(p, o):
    with p.en(T(-.07, -.02, 0)):
        p.tour([(0, 0), (.066, 0), (.068, .003), (.090, .150), (.094, .154), (.092, .159), (.087, .157), (.065, .007), (0, .005)], 'vinyl_rouge', 28); p.tour([(.0805, .085), (.0830, .087), (.0845, .097), (.0830, .099)], 'vinyl_ocre', 28)
        p.tour([(0, .10), (.080, .10), (.079, .118), (.05, .131), (0, .136)], 'os', 24); [p.cyl(.008, .008, (k * .092, 0, .146), 'vinyl_ocre', 10, 'X') for k in (-1, 1)]
        p.lisse([(-.095, 0, .146), (-.093, .02, .19), (-.05, .038, .225), (0, .042, .235), (.05, .038, .225), (.093, .02, .19), (.095, 0, .146)], .0035, 'vinyl_ocre', 7, 4)
        with p.en(T(.02, .02, .10), R('X', -12), R('Y', 14)): p.nappe(lambda u, v: (.032 * (1 - 2 * u) * (1 - .25 * (1 - v) ** 2), .006 * (1 - (1 - 2 * u) ** 2), -.02 + .075 * v), 6, 5, 'vinyl_bleu', ep=.0025); p.tube([(0, .003, .05), (0, .001, .175)], .0055, 'vinyl_bleu', 8); p.tube([(-.022, .001, .178), (.022, .001, .178)], .006, 'vinyl_bleu', 8)
    for (x, y, a), m, b in zip(((.115, .06, 20), (.10, -.085, -15), (.165, -.02, 50)), ('vinyl_ocre', 'vinyl_vert', 'vinyl_orange'), (5, 8, 6)):
        with p.en(T(x, y, 0), R('Z', a)): e = lambda q, z: [(q * (1 + .24 * cos(b * t)) * cos(t), q * (1 + .24 * cos(b * t)) * sin(t), z) for t in (2 * pi * i / 40 for i in range(40))]; p.loft([e(.040, 0), e(.040, .003), e(.031, .034), e(.027, .037)], m, True, True)


@fiche('matelas_gonflable', 'Matelas pneumatique', (.72, .19, 1.80), 1.9, 16, 'route', 'commun', ('plages', 'mediterranee', 'delta'), 'vinyl_orange', ['vinyl_orange', 'vinyl_bleu', 'vinyl_rouge', 'vinyl_vert'], seat=True, plan=.11, lot=True)
def _(p, o):
    for i in range(6):
        x = -.29 + .116 * i; m = 'vinyl_orange' if i % 2 else 'vinyl_blanc'; n = 12
        e = lambda y, k: [(x + .0605 * k * cos(t), y, .058 + .056 * k * sin(t)) for t in (2 * pi * j / n for j in range(n))]; p.loft([e(-.88, .25), e(-.872, .7), e(-.84, 1), e(-.3, 1.02), e(.2, 1), e(.54, 1.02), e(.56, .8)][::-1], m, True, True)
    n = 12; e = lambda x, k: [(x, .715 + .15 * k * cos(t) * (1), .098 + .085 * k * sin(t)) for t in (2 * pi * j / n for j in range(n))]
    p.loft([e(-.355, .3), e(-.34, .75), e(-.30, 1), e(-.12, 1.03), e(.12, 1.03), e(.30, 1), e(.34, .75), e(.355, .3)], 'vinyl_orange', True, True); p.tube([(.30, .60, .06), (.312, .59, .115), (.318, .575, .12)], .007, 'vinyl_blanc', 8)


@fiche('bouee_canard', 'Bouée canard', (.78, .74, .92), 1.1, 24, 'animaux', 'peu commun', ('plages', 'mediterranee', 'delta'), 'vinyl_ocre', ['vinyl_ocre', 'vinyl_blanc', 'vinyl_rose', 'vinyl_orange'])
def _(p, o):
    p.nappe(lambda u, v: (lambda a, b: ((.255 + .125 * cos(b)) * cos(a), -.04 + (.255 + .125 * cos(b)) * sin(a) * 1.04, .122 + .120 * sin(b)))(2 * pi * u, 2 * pi * v), 32, 14, 'vinyl_ocre')
    p.loft([[(q * cos(t), y + q * .95 * sin(t), z) for t in (2 * pi * i / 18 for i in range(18))] for q, y, z in ((.10, .27, .17), (.098, .285, .26), (.090, .285, .34), (.105, .285, .42), (.135, .295, .50), (.146, .300, .58), (.132, .298, .66), (.09, .29, .715), (.03, .285, .738))], 'vinyl_ocre', True, True)
    p.loft([[(w * cos(t), y, z + h * sin(t)) for t in (2 * pi * i / 16 for i in range(16))] for y, w, h, z in ((.40, .085, .052, .555), (.45, .082, .034, .553), (.50, .070, .022, .551), (.53, .040, .012, .550))][::-1], 'vinyl_orange', True, True)
    for k in (-1, 1): p.boule(.030, (k * .088, .388, .632), 'vinyl_blanc', 12, 8, (.7, .6, 1)); p.boule(.017, (k * .095, .402, .634), 'noir', 10, 7, (.7, .6, 1)); p.boule(.10, (k * .362, -.06, .205), 'vinyl_ocre', 14, 9, (.30, 1.35, .62))
    p.loft([[(w * cos(t), -.40 - y, .17 + z + h * sin(t)) for t in (2 * pi * i / 12 for i in range(12))] for y, z, w, h in ((-.05, 0, .10, .055), (.0, .04, .085, .045), (.04, .10, .055, .025), (.052, .15, .015, .010))], 'vinyl_ocre', True, True)


@fiche('bocal_coquillages', 'Bocal de coquillages', (.16, .24, .16), 1.2, 14, 'voyageur', 'commun', MER, 'os', ['os', 'rose', 'creme'])
def _(p, o):
    p.tour([(0, .004), (.055, .004), (.066, .012), (.070, .04), (.070, .15), (.060, .178), (.048, .188), (.048, .200), (.0455, .200), (.0455, .186), (.0575, .175), (.067, .15), (.067, .04), (.063, .014), (.054, .007), (0, .007)], 'verre', 32); p.tour([(0, .0), (.050, .0), (.054, .004), (0, .0045)], 'verre', 24); p.tour([(0, .186), (.044, .186), (.046, .205), (.052, .212), (.052, .226), (0, .230)], 'liege', 24)
    p.tour([(0, .0075), (.0625, .0145), (.0665, .040), (.0665, .052), (.03, .058), (0, .055)], 'os', 24); g = p.rnd
    for i in range(22):
        a, q, z = g.random() * 6.28, g.random() ** .5 * .046, .058 + .060 * (i / 22); s = g.uniform(.013, .020); M_ = T(q * cos(a), q * sin(a), z) @ R('Z', g.random() * 360) @ R('X', g.uniform(-60, 60)); m = ('os', 'rose', 'creme', 'cuir')[i % 4 if i % 7 else 3]
        with p.en(M_):
            if i % 3: p.nappe(lambda u, v: (lambda t, r: (r * sin(t), r * cos(t) - s * .5, s * .45 * (1 - (r / s / 1.05) ** 2) + s * .05 * cos(t * 14)))((u - .5) * 2.2, s * 1.05 * v), 9, 2, m, ep=.0012)
            else: p.tour([(0, -s), (s * .30, -s * .72), (s * .26, -s * .6), (s * .46, -s * .30), (s * .42, -s * .16), (s * .62, s * .2), (s * .40, s * .62), (0, s * .8)], m, 9)


@fiche('bateau_bouteille', 'Voilier en bouteille', (.33, .155, .12), 1.1, 72, 'voyageur', 'épique', MER, 'bois_clair', ['bois_clair', 'noyer'])
def _(p, o):
    z0 = .078
    for x in (-.075, .055): p.boite((.016, .100, .032), (x, 0, .016), 'noyer', .003, 1, 1); p.lisse([(x, -.044, .028), (x, -.040, .050), (x, -.034, .0365)], .004, 'noyer', 6, 3); p.lisse([(x, .044, .028), (x, .040, .050), (x, .034, .0365)], .004, 'noyer', 6, 3)
    p.boite((.15, .014, .014), (-.010, 0, .012), 'noyer', .002, 1, 0)
    with p.en(T(-.165, 0, z0), R('Y', 90)): p.tour([(0, .010), (.020, .006), (.038, 0), (.045, .006), (.0465, .02), (.0465, .185), (.040, .212), (.022, .240), (.0165, .255), (.0165, .292), (.0195, .294), (.0195, .304), (.0135, .304), (.0135, .255), (.019, .238), (.037, .211), (.0435, .185), (.0435, .02), (.041, .008), (0, .013)], 'verre', 30); p.tour([(0, .280), (.0133, .280), (.0133, .320), (0, .322)], 'liege', 14)
    p.nappe(lambda u, v: (-.148 + .17 * u, (.0405 - .010 * max(0, u - .9) * 8) * (1 - 2 * v), z0 - .016 + .0022 * sin(u * 24) * cos(v * 9)), 16, 6, 'bleu'); p.nappe(lambda u, v: (-.148 + .17 * u, .0433 * sin((2 * v - 1) * 1.19), z0 - .0433 * cos((2 * v - 1) * 1.19)), 8, 8, 'bleu')
    X, Z = -.062, z0 - .018
    p.loft([[(X + x, w * cos(t), Z + h * (.5 + .5 * sin(t)) + s) for t in (2 * pi * i / 10 for i in range(10))][::-1] for x, w, h, s in ((-.040, .004, .008, .004), (-.034, .008, .012, 0), (0, .0095, .012, 0), (.030, .006, .013, .001), (.046, .001, .007, .008))][::-1], 'noyer', True, True)
    for x, h in ((-.016, .036), (.013, .040)): p.tube([(X + x, 0, Z + .010), (X + x, 0, Z + .010 + h)], .0009, 'bois_clair', 5); [p.nappe(lambda u, v: (X + x + .0035 * sin(pi * u) * sin(pi * v) + .0008, w * (1 - 2 * u), Z + .010 + a + b * v), 4, 3, 'papier', ep=.0004) for a, b, w in ((.005, .014, .0125), (.021, .011, .0095))]
    p.nappe(lambda u, v: (X + .016 + .028 * (1 - v) * (1 - u * .6), .001 * sin(pi * u), Z + .013 + .026 * v * (1 - u * .4)), 3, 3, 'papier', ep=.0004); p.tube([(X + .013, 0, Z + .048), (X + .052, 0, Z + .012)], .0004, 'noir', 3)


@fiche('bitte_amarrage', 'Bitte d’amarrage et son cordage', (.52, .52, .46), 120, 40, 'route', 'commun', MER, 'fonte', ['fonte', 'noir', 'rouille', 'rouge'])
def _(p, o):
    p.tour([(0, 0), (.200, 0), (.205, .006), (.205, .026), (.195, .034), (.125, .046), (.108, .075), (.102, .20), (.106, .31), (.125, .36), (.160, .385), (.168, .405), (.160, .430), (.115, .452), (0, .462)], 'fonte', 36)
    for i in range(6): a = 2 * pi * i / 6; p.cyl(.016, .014, (.168 * cos(a), .168 * sin(a), .040), 'acier', 6, b=.002)
    P = [(.121 * cos(t), .121 * sin(t), .105 + .034 * t / (2 * pi)) for t in np.linspace(0, 7 * pi, 58)]; P += [tuple(Vector(q)) for q in courbe([P[-1], (-.16, -.10, .19), (-.215, -.12, .09), (-.225, -.03, .024), (-.215, .10, .017), (-.12, .215, .017), (.05, .235, .017), (.20, .17, .017), (.245, .03, .017), (.22, -.10, .017), (.23, -.18, .017)], 5)[1:]]; p.tube(P, .0165, 'corde', 8)


@fiche('hublot_miroir', 'Miroir hublot', (.42, .42, .06), 4.2, 46, 'voyageur', 'peu commun', MER, 'laiton', ['laiton', 'cuivre', 'inox'], wall=True)
def _(p, o):
    with p.en(T(0, 0, .21), R('X', -90)):
        p.tour([(0, 0), (.208, 0), (.210, .003), (.210, .012), (.202, .018), (.176, .022), (.172, .036), (.160, .040), (.150, .036), (.148, .020), (0, .020)], 'laiton', 48); p.tour([(0, .0195), (.1485, .0195), (.1485, .0225), (0, .0226)], 'miroir', 40)
        for i in range(8): a = 2 * pi * (i + .5) / 8; p.cyl(.0095, .008, (.192 * cos(a), .192 * sin(a), .021), 'laiton', 6, b=.0015)
    p.cyl(.010, .075, (-.186, .042, .21), 'laiton', 12); p.boite((.05, .016, .030), (-.170, .034, .21), 'laiton', .004); p.boite((.036, .018, .022), (.178, .034, .21), 'laiton', .004); p.cyl(.007, .05, (.192, .046, .21), 'laiton', 10, 'Z', b=.002); p.boule(.011, (.192, .046, .238), 'laiton', 10, 7)
    q = o.lointain()
    with q.en(T(0, 0, .21), R('X', -90)): q.cyl(.208, .024, (0, 0, .012), 'laiton', 11, r2=.190); q.cyl(.150, .006, (0, 0, .026), 'miroir', 11)


construit('mer', 'Bord de mer')
