"""Famille loisirs : musique, jeux et objets drôles."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *
from formes import _sous


def caisse_guitare(p, P, ep, dessus, eclisse, trou=None):
    """Caisse à contour lissé, face vers +Y ; P en (x, z)."""
    n = len(P); c = Vector((sum(q[0] for q in P) / n, 0, sum(q[1] for q in P) / n)); k = lambda q, s: (c.x + (q[0] - c.x) * s, c.z + (q[1] - c.z) * s)
    p.loft([[(k(q, s)[0], y, k(q, s)[1]) for q in P] for y, s in ((-ep / 2, .30), (-ep / 2 - .004, .7), (-ep / 2, .985), (-ep / 2 + .003, 1), (ep / 2 - .003, 1))][::1], eclisse, True); p.loft([[(k(q, s)[0], y, k(q, s)[1]) for q in P] for y, s in ((ep / 2 - .003, 1), (ep / 2, .985), (ep / 2 + .002, .6), (ep / 2 + .002, .25))], dessus, haut=True); p.tube([(q[0], ep / 2 - .002, q[1]) for q in P], .0028, 'creme', 6, ferme=True)


@fiche('guitare', 'Guitare folk', (.40, 1.02, .13), 2.1, 60, 'route', 'peu commun', ('mediterranee', 'steppe', 'plages', 'canyon'), 'bois_clair', ['bois_clair', 'noyer', 'noir', 'orange'])
def _(p, o):
    D = [(0, .0), (.10, .008), (.172, .06), (.198, .15), (.180, .24), (.135, .305), (.128, .35), (.150, .40), (.147, .455), (.10, .495), (.04, .505), (0, .505)]; C = [q for q in courbe([(x, 0, z) for x, z in D], 5)]; P = [(q.x, q.z) for q in C[:-1]] + [(-q.x, q.z) for q in C[1:][::-1]]; P = P[::-1] if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) > 0 else P
    caisse_guitare(p, P, .10, 'bois_clair', 'noyer'); y = .0525
    p.cyl(.050, .0008, (0, y, .345), 'noir', 40, 'Y'); [p.tube(cercle(r, (0, y, .345), 40, 'xz'), .0014, m, 5, ferme=True) for r, m in ((.051, 'creme'), (.057, 'noir'), (.061, 'bois'))]
    p.nappe(lambda u, v: (-.030 - .062 * u + .016 * sin(v * 3), y + .0009, .235 + .085 * v + .02 * u), 6, 6, 'noir', None, .0008); p.boite((.155, .010, .026), (0, y + .004, .150), 'noyer', .004, 2); p.boite((.078, .004, .003), (0, y + .0105, .157), 'creme', .001); [p.cyl(.0032, .004, (-.0275 + .011 * i, y + .010, .143), 'creme', 10, 'Y', b=.001) for i in range(6)]
    # manche, touche, frettes et tête
    p.nappe(lambda u, v: ((.026 - .004 * v) * cos(pi * u), y - .010 - (.016) * sin(pi * u), .46 + .37 * v), 12, 4, 'noyer'); p.boite((.054, .007, .46), (0, y + .0045 - .008, .60), 'noyer', .002, 1, 2)
    z0 = .152; L = .678; [p.boite((.052 - .008 * i / 17, .0016, .0014), (0, y + .0012, z0 + L * 2 ** (-i / 12)), 'chrome', .0004) for i in range(1, 17)]; [p.cyl(.0030, .0006, (0, y + .0003, z0 + L * (2 ** (-i / 12) + 2 ** (-(i - 1) / 12)) / 2), 'creme', 10, 'Y') for i in (3, 5, 7, 9, 12)]; p.boite((.046, .008, .005), (0, y, z0 + L), 'creme', .001)
    with p.en(T(0, y - .010, .832), R('X', 11)): p.boite((.060, .014, .170), (0, 0, .088), 'noyer', .005, 2, 2); [(p.cyl(.0036, .016, (k * .016, .012, .045 + .042 * i), 'chrome', 10, 'Y'), p.cyl(.0028, .020, (k * .038, 0, .045 + .042 * i), 'chrome', 8, 'X'), p.boule(.0095, (k * .052, 0, .045 + .042 * i), 'creme', 10, 8, (.7, .55, 1))) for k in (-1, 1) for i in range(3)]
    for i in range(6): x = -.0275 + .011 * i; p.tube([(x, y + .011, .157), (x * .72, y + .0045, z0 + L), (.016 * (1 if i > 2 else -1), y + .006, .878 + .042 * (i % 3))], .0006 + .0001 * (5 - i), ('laiton' if i < 4 else 'chrome'), 4)


@fiche('ukulele', 'Ukulélé', (.21, .60, .075), .5, 24, 'voyageur', 'commun', ('plages', 'volcan'), 'orange', ['orange', 'bois_clair', 'bleu', 'ocre', 'rose'])
def _(p, o):
    D = [(0, 0), (.055, .005), (.092, .035), (.104, .08), (.092, .125), (.070, .155), (.068, .18), (.080, .205), (.076, .235), (.05, .255), (0, .260)]; C = courbe([(x, 0, z) for x, z in D], 4); P = [(q.x, q.z) for q in C[:-1]] + [(-q.x, q.z) for q in C[1:][::-1]]; P = P[::-1] if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) > 0 else P
    caisse_guitare(p, P, .058, 'orange', 'orange'); y = .0315; p.cyl(.027, .0008, (0, y, .175), 'noir', 32, 'Y'); p.tube(cercle(.0285, (0, y, .175), 32, 'xz'), .0014, 'creme', 5, ferme=True); p.boite((.075, .007, .012), (0, y + .002, .085), 'noyer', .002, 2); p.boite((.036, .012, .27), (0, y - .003, .375), 'noyer', .004, 2, 2); [p.boite((.035, .001, .0012), (0, y + .0034, .085 + .40 * 2 ** (-i / 12)), 'chrome', 0) for i in range(1, 13)]; p.boite((.050, .012, .100), (0, y - .008, .548), 'noyer', .006, 2, 2); [(p.cyl(.0026, .012, (k * .014, y + .002, .53 + .035 * i), 'chrome', 8, 'Y'), p.boule(.007, (k * .032, y - .008, .53 + .035 * i), 'creme', 10, 8, (1.1, .6, 1))) for k in (-1, 1) for i in range(2)]; p.boite((.034, .004, .003), (0, y + .004, .485), 'creme', 0)
    for i in range(4): x = -.0125 + .0083 * i; p.tube([(x, y + .0055, .088), (x, y + .0055, .485), (.014 * (1 if i > 1 else -1), y + .005, .53 + .035 * (i in (1, 2)))], .0006, 'papier', 4)


@fiche('tourne_disque', 'Tourne-disque de voyage', (.38, .16, .34), 4.5, 65, 'années 60', 'rare', ('falaises', 'bocage', 'delta'), 'rouge', ['rouge', 'creme', 'vert', 'bleu', 'ocre', 'cuir'], verbe=('Ouvrir la valise', 'Fermer la valise'), surface=False, son='disque')
def _(p, o):
    w, d = .37, .31; p.loft([anneau(w, d, .02, 0), anneau(w, d, .02, .088), anneau(w - .02, d - .02, .015, .090), anneau(w - .024, d - .024, .014, .082)], 'rouge', True, True); p.dalle(w - .028, d - .028, .003, (0, 0, .081), 'creme', .012, .001); c = (-.045, .0)
    q = o.mobile('plateau', (c[0], c[1], .09), 'Z', 360); q.tourne((*c, .085), .128, [(0, 0), (1, 0), (1, .007), (.97, .009), (0, .009)], 'chrome', 56); q.tourne((*c, .0945), .125, [(1, 0), (1, .0016), (.99, .002), (.42, .0014), (0, .0014)], 'cadran', 56); [q.tube(cercle(.055 + .0062 * i, (*c, .0962), 56), .00045, 'noir', 4, ferme=True) for i in range(11)]; q.disque(.046, (*c, .0966), 'disque', 'imprime', 40, 'Z'); q.cyl(.003, .018, (*c, .102), 'chrome', 10)
    b = o.mobile('bras', (.130, -.095, .09), 'Z', 26); b.tourne((.130, -.095, .084), .020, [(0, 0), (1, 0), (1, .010), (.6, .014), (.6, .026), (0, .027)], 'chrome', 24); b.lisse([(.130, -.112, .112), (.130, -.095, .112), (.132, .0, .113), (.128, .065, .110), (.112, .098, .106)], .0045, 'chrome', 10, 5); b.boite((.016, .030, .010), (.108, .106, .103), 'noir', .003); b.cyl(.010, .020, (.130, -.120, .112), 'chrome', 16, 'Y', b=.002)
    [p.tourne((.150, .06 + .035 * i, .084), .010, [(0, 0), (1, 0), (.95, .010), (0, .011)], 'noir', 18) for i in range(3)]; p.facade(.30, .050, .003, (0, d / 2 + .0015, .045), 'creme', .012, .001); [p.boite((.280, .002, .0022), (0, d / 2 + .0036, .028 + .0068 * i), 'noir', 0) for i in range(6)]
    v = o.mobile('couvercle', (0, -d / 2, .092), 'X', 98); v.loft([anneau(w, d, .02, .092), anneau(w, d, .02, .148), anneau(w - .008, d - .008, .018, .155), anneau(w - .03, d - .03, .014, .157)], 'rouge', False, True); v.loft([anneau(w - .012, d - .012, .016, .150), anneau(w - .008, d - .008, .017, .092)], 'creme', True)
    v.lisse([(-.055, d / 2, .118), (-.050, d / 2 + .022, .116), (.050, d / 2 + .022, .116), (.055, d / 2, .118)], .006, 'cuir', 8, 4); [v.boite((.022, .006, .034), (x, d / 2 + .003, .098), 'laiton', .002) for x in (-.13, .13)]


@fiche('disques', 'Caisse de disques', (.36, .37, .30), 7, 30, 'années 60', 'peu commun', ('falaises', 'bocage'), 'bois_clair', ['bois_clair', 'noyer', 'vieux_bois'], conteneur=20)
def _(p, o):
    for k in (-1, 1): p.boite((.012, .30, .22), (k * .174, 0, .11), 'bois_clair', .003, 1, 1); p.boite((.336, .012, .19), (0, k * .144, .095), 'bois_clair', .003, 1, 0)
    p.boite((.33, .28, .010), (0, 0, .008), 'bois_clair', 0); r = p.rnd
    for i in range(22):
        y = -.120 + .0115 * i; a = -8 + .5 * i + r.uniform(-1, 1); m = ('rouge', 'papier', 'bleu', 'vert', 'ocre', 'orange', 'noir', 'creme')[r.randrange(8)]
        with p.en(T(r.uniform(-.004, .004), y, .014), R('X', a)): p.boite((.315, .0042, .315), (0, 0, .158), m, .0008); (p.image(.311, .311, (0, .0023, .158), 'pochette') if i == 21 else None)
    q = o.lointain()
    for k in (-1, 1): q.boite((.012, .30, .22), (k * .174, 0, .11), 'bois_clair', 0); q.boite((.336, .012, .19), (0, k * .144, .095), 'bois_clair', 0)
    for i, m in enumerate(('rouge', 'papier', 'bleu', 'ocre')):
        with q.en(T(0, -.09 + .063 * i, .014), R('X', -6 + 2 * i)): q.boite((.315, .05, .315), (0, 0, .158), m, 0)


@fiche('borne_arcade', 'Borne d’arcade « Rallye du col »', (.62, 1.70, .74), 72, 320, 'années 80', 'légendaire', ('saline', 'plaine', 'canyon'), 'noir', None, light=dict(color='#8fa8ff', power=.6), jeu='rallye')
def _(p, o):
    F_ = [(-.36, 0), (.26, 0), (.26, .10), (.22, .74), (.37, .84), (.37, .93), (.17, 1.02), (.05, 1.40), (.17, 1.45), (.17, 1.68), (.13, 1.70), (-.30, 1.70), (-.36, 1.64)]
    for k in (-1, 1):
        p.flanc(F_, .022, k * .298 - .011, 'noir', .003); C = [(*q, ) for q in F_]; p.tube([(k * .298, y, z) for y, z in C], .0135, 'orange', 8, ferme=True); u0, v0, u1, v1 = IMP['arcade_flanc']; x = k * .3098; P = [(y, z) for y, z in F_]; uv = [(u0 + (u1 - u0) * (.5 - .5 * (y / .37) * -1), v0 + (v1 - v0) * z / 1.70) for y, z in P]; o_ = P if k > 0 else P[::-1]; p.brut([(x, y, z) for y, z in o_], [list(range(len(o_)))], 'imprime_email', [uv if k > 0 else uv[::-1]])
    S_ = lambda a, b, m, e=.012: p.nappe(lambda u, v: (.287 * (1 - 2 * u), a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v), 1, 1, m)
    S_((.24, 0), (.24, .10), 'noir'); S_((.245, .10), (.205, .74), 'noir'); S_((.205, .74), (.36, .845), 'noir'); S_((.36, .845), (.36, .925), 'noir'); S_((.36, .925), (.16, 1.015), 'noir'); S_((.155, 1.015), (.035, 1.40), 'cadran'); S_((.035, 1.40), (.155, 1.452), 'noir'); S_((.155, 1.46), (.155, 1.67), 'noir'); S_((.155, 1.67), (.13, 1.69), 'noir'); S_((.13, 1.69), (-.30, 1.69), 'noir'); S_((-.30, 1.69), (-.35, 1.63), 'noir'); S_((-.35, 1.63), (-.35, 0), 'noir')
    # écran bombé et encadrement
    n = Vector((0, .385, .12)).normalized(); t = Vector((0, -.12, .385)).normalized(); c = Vector((0, .098, 1.205)); p.nappe(lambda u, v: tuple(c + Vector((.225 * (1 - 2 * u), 0, 0)) + t * (.338 * (v - .5)) + n * (.012 - .010 * ((2 * u - 1) ** 2 + (2 * v - 1) ** 2) / 2)), 14, 12, 'ecran', 'arcade_ecran')
    for sx in (-1, 1): p.tube([c + Vector((sx * .238, 0, 0)) + t * s + n * .008 for s in (-.182, .182)], .013, 'noir', 8); p.tube([c + Vector((s, 0, 0)) + t * sx * .182 + n * .008 for s in (-.238, .238)], .013, 'noir', 8)
    p.nappe(lambda u, v: (.272 * (1 - 2 * u), .158, 1.478 + .165 * v), 1, 1, 'ecran', 'arcade_fronton'); [p.boite((.57, .012, .010), (0, .160, z), 'chrome', .003) for z in (1.473, 1.650)]
    # pupitre : volant, levier, boutons
    pt = lambda x, s: Vector((x, .345 - .17 * s, .935 + .076 * s)); m = Vector((0, .09, .2)).normalized(); q = m.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    with p.en(T(*pt(-.10, .45)), q): p.tour([(0, 0), (.032, 0), (.026, .02), (.018, .05), (0, .05)], 'noir', 24); p.tube(cercle(.078, (0, 0, .062), 40), .0115, 'caoutchouc', 10, ferme=True); [p.tube([(0, 0, .056), (.075 * cos(a), .075 * sin(a), .062)], .0065, 'chrome', 8) for a in (pi / 2, pi / 2 + 2.1, pi / 2 - 2.1)]; p.cyl(.020, .012, (0, 0, .062), 'orange', 24, b=.003)
    with p.en(T(*pt(.115, .5)), q): p.cyl(.022, .008, (0, 0, .004), 'chrome', 24, b=.002); p.cyl(.0055, .06, (0, 0, .034), 'chrome', 12); p.boule(.018, (0, 0, .072), 'rouge', 18, 12)
    for i, (x, s, mm) in enumerate(((.18, .25, 'rouge'), (.215, .5, 'ocre'), (.18, .75, 'bleu'), (.045, .15, 'blanc'))):
        with p.en(T(*pt(x, s)), q): p.cyl(.0165, .006, (0, 0, .003), mm, 20, b=.002); p.cyl(.0115, .008, (0, 0, .008), mm, 18, b=.002)
    p.boite((.24, .012, .30), (0, .228, .44), 'acier', .004); [(p.boite((.055, .010, .085), (x, .238, .50), 'noir', .003), p.boite((.018, .004, .030), (x, .245, .51), 'feu_rouge', .002)) for x in (-.05, .05)]; p.boite((.06, .010, .045), (0, .236, .36), 'noir', .003); [p.boite((.32, .004, .004), (0, .100 + .008 * i, 1.424 + .0035 * i), 'noir', 0) for i in range(4)]
    q = o.lointain(); q.flanc(F_, .598, -.299, 'noir', 0); mid = (-.04, .80)
    for k in (-1, 1):
        q.flanc(F_, .011, k * .3045 - .0055, 'orange', 0); G_ = [(mid[0] + (y - mid[0]) * .86, mid[1] + (z - mid[1]) * .94) for y, z in F_]
        for P, m, e in ((G_, 'vert', .0008), ([(-.31, .62), (.17, .92), (.17, 1.06), (-.31, .76)], 'rouge', .0016), ([(-.31, .76), (.17, 1.06), (.10, 1.18), (-.31, .92)], 'ocre', .0016)):
            P = P if k > 0 else P[::-1]; q.brut([(k * (.310 + e), y, z) for y, z in P], [list(range(len(P)))], m)
    q.nappe(lambda u, v: tuple(c + Vector((.225 * (1 - 2 * u), 0, 0)) + t * (.338 * (v - .5)) + n * .012), 2, 3, 'ecran', 'arcade_ecran'); q.nappe(lambda u, v: (.272 * (1 - 2 * u), .1712, 1.478 + .165 * v), 1, 2, 'ecran', 'arcade_fronton'); q.nappe(lambda u, v: (.12 * (1 - 2 * u), .240 - .012 * v, .29 + .30 * v), 1, 1, 'acier')


@fiche('boule_facettes', 'Boule à facettes', (.30, .42, .30), 2.4, 48, 'fête', 'rare', ('plages', 'saline', 'dunes'), 'miroir', ['miroir', 'laiton', 'rose'], anim='boule')
def _(p, o):
    R_ = .148; q = o.mobile('boule', (0, 0, .150), 'Z', 360); q.boule(R_ - .0012, (0, 0, .150), 'acier', 32, 20); n = 26
    for j in range(n):
        t = -pi / 2 + pi * (j + .5) / n; m = max(4, round(2 * n * cos(t))); h = R_ * pi / n * .44
        for i in range(m):
            a = 2 * pi * (i + .5 * (j % 2)) / m; w = R_ * cos(t) * pi / m * .90; c = Vector((cos(t) * cos(a), cos(t) * sin(a), sin(t))); e = Vector((-sin(a), cos(a), 0)); u = c.cross(e); g = (c + e * q.rnd.uniform(-.012, .012) + u * q.rnd.uniform(-.012, .012)).normalized(); e = u.cross(g).normalized(); u = g.cross(e); c = Vector((0, 0, .150)) + c * R_; q.brut([c - e * w - u * h, c + e * w - u * h, c + e * w + u * h, c - e * w + u * h], [[0, 1, 2, 3]], 'miroir')
    q.cyl(.028, .018, (0, 0, .302), 'chrome', 24, b=.003); p.cyl(.0022, .055, (0, 0, .335), 'chrome', 8); p.tour([(0, .360), (.030, .360), (.034, .364), (.034, .410), (.030, .415), (0, .420)], 'noir', 28)


@fiche('flamant', 'Flamant rose de pelouse', (.22, .88, .46), .8, 15, 'fête', 'peu commun', ('plages', 'saline', 'delta'), 'rose', ['rose', 'orange', 'bleu', 'blanc'])
def _(p, o):
    C = courbe([(0, -.20, .50), (0, -.12, .555), (0, .0, .570), (0, .085, .565), (0, .135, .60), (0, .150, .66), (0, .125, .72), (0, .108, .77), (0, .118, .825), (0, .150, .855), (0, .185, .848)], 7); prof = [(0, .012), (.10, .055), (.22, .088), (.32, .080), (.42, .044), (.50, .025), (.60, .019), (.78, .0165), (.88, .021), (.93, .029), (.97, .026), (1, .015)]
    def ray(t):
        for (a, x), (b, y) in zip(prof, prof[1:]):
            if t <= b: s = (t - a) / (b - a); s = s * s * (3 - 2 * s); return x + (y - x) * s
        return prof[-1][1]
    N = len(C)
    def f(u, v): i = min(N - 1, round(v * (N - 1))); t = (C[min(N - 1, i + 1)] - C[max(0, i - 1)]).normalized(); s = Vector((1, 0, 0)); w = s.cross(t); a = 2 * pi * u; r = ray(v); return C[i] + s * cos(a) * r * (.92 if v < .45 else 1) + w * sin(a) * r * (1.05 if v < .45 else 1)
    p.nappe(lambda u, v: f(u, v), 28, N - 1, 'rose'); p.lisse([(0, .178, .852), (0, .212, .846), (0, .232, .822), (0, .228, .795)], [.0165] * 4 + [.014] * 4 + [.010] * 5 + [.006] * 3, 'creme', 14, 5); p.lisse([(0, .231, .812), (0, .228, .796), (0, .221, .786)], [.0105, .0095, .008, .006, .003], 'noir', 12, 2); [p.boule(.0045, (k * .0245, .160, .866), 'noir', 10, 8) for k in (-1, 1)]
    for k in (-1, 1):
        p.boule(.1, (k * .070, -.045, .582), 'rose', 40, 30, (.26, 1.35, .62), lambda v: Vector((v.x * (1 + .16 * sin(16 * v.z + 5 * v.y * v.y) * min(1, max(0, .35 - v.y) * 2)), v.y * (1 + .05 * sin(16 * v.z + 5 * v.y * v.y) * (v.y < 0)), v.z * (1 - .30 * max(0, -v.y)) + .30 * max(0, -v.y) ** 2)))
        p.tube([(k * .022, -.02, .50), (k * .024, -.02, .28), (k * .024, -.015, .27), (k * .024, -.02, .0)], .0042, 'acier', 8); p.boule(.008, (k * .024, -.017, .275), 'rose', 10, 8)


@fiche('nain_jardin', 'Nain de jardin', (.20, .42, .19), 3.2, 18, 'fête', 'peu commun', ('bocage', 'plaine', 'foret'), 'rouge', ['rouge', 'bleu', 'vert', 'ocre'])
def _(p, o):
    p.tour([(0, 0), (.080, 0), (.086, .006), (.080, .018), (0, .022)], 'olive', 30); [p.boule(.034, (k * .036, .030, .034), 'noir', 18, 12, (.85, 1.45, .68)) for k in (-1, 1)]; [p.lisse([(k * .034, 0, .03), (k * .036, 0, .11)], .031, 'bleu', 18, 2) for k in (-1, 1)]
    p.tour([(0, .085), (.055, .088), (.074, .115), (.078, .150), (.068, .195), (.050, .228), (.030, .242), (0, .245)], 'rouge', 34); p.tube([(.0775 * cos(a), .0775 * sin(a), .138) for a in (2 * pi * i / 40 for i in range(40))], .0075, 'cuir', 8, ferme=True); p.boite((.024, .008, .020), (0, .0835, .138), 'laiton', .003); [p.boule(.0045, (0, .0765 - .012 * i, .160 + .020 * i), 'laiton', 10, 8) for i in range(2)]
    p.boule(.045, (0, .006, .272), 'peau', 26, 18, (1, .95, 1)); p.boule(.0125, (0, .054, .268), 'peau', 14, 10); [p.boule(.0125, (k * .024, .038, .262), 'peau', 12, 8, (1, .7, 1)) for k in (-1, 1)]; [(p.boule(.0052, (k * .0155, .0465, .284), 'email', 10, 8), p.boule(.0028, (k * .0152, .0512, .284), 'noir', 8, 6), p.lisse([(k * .008, .049, .293), (k * .017, .047, .297), (k * .025, .041, .292)], .0032, 'laine_blanche', 6, 3)) for k in (-1, 1)]
    def barbe(u, v):
        a = pi * (-.12 + 1.24 * u); r = (.047 + .010 * v) * (1 - .55 * v ** 2.2); return (r * cos(a) * 1.02, .006 + r * sin(a) * (1.05 + .25 * v), .262 - .115 * v + .0022 * sin(u * 60 + v * 10))
    p.nappe(lambda u, v: barbe(1 - u, 1 - v), 60, 16, 'laine_blanche', None, .008); [p.lisse([(k * .002, .058, .258), (k * .018, .058, .254), (k * .036, .044, .260)], [.007, .008, .008, .007, .006, .004, .003], 'laine_blanche', 10, 3) for k in (-1, 1)]
    p.tour([(.050, .294), (.053, .300), (.047, .312)], 'rouge', 32); p.lisse([(0, .002, .300), (0, -.004, .345), (0, -.014, .385), (.004, -.030, .415)], [.049, .046, .042, .037, .032, .028, .024, .020, .016, .012, .009, .006, .004][:13], 'rouge', 28, 4)
    p.lisse([(-.058, .0, .215), (-.088, .015, .178), (-.078, .055, .160)], [.022, .022, .021, .020, .018, .017, .016], 'rouge', 14, 3); p.boule(.017, (-.074, .066, .158), 'peau', 12, 10); p.lisse([(.058, 0, .215), (.086, .012, .180), (.082, .050, .172)], [.022, .022, .021, .020, .018, .017, .016], 'rouge', 14, 3); p.boule(.017, (.082, .060, .174), 'peau', 12, 10)
    p.tube([(.082, .066, .02), (.082, .066, .29)], .0045, 'bois', 10); p.boite((.06, .008, .035), (.082, .066, .30), 'bois_clair', .003); p.lisse([(-.074, .072, .165), (-.074, .080, .20)], .0014, 'laiton', 5, 1); p.cyl(.016, .030, (-.074, .078, .128), 'lampe', 14, b=.004); [p.cyl(.018, .005, (-.074, .078, z), 'laiton', 16, b=.001) for z in (.111, .146)]


@fiche('accordeon', 'Accordéon chromatique', (.40, .34, .20), 8, 85, 'fête', 'épique', ('bocage', 'delta', 'mediterranee'), 'rouge', ['rouge', 'noir', 'vert', 'creme', 'bleu'])
def _(p, o):
    n = 13
    for i in range(n):
        x0 = -.105 + .0165 * i; e = .0165; P = lambda x, k: [(x, y * k, .172 + z * k) for y, z in arrondi(.172, .312, .02, 4)]; p.loft([P(x0, .94), P(x0 + e / 2, 1.02), P(x0 + e, .94)], 'fleuri_rouge')
    for s, x0, l in ((-1, -.105, .075), (1, .1095, .080)): p.loft([[(x0 + s * a, y * k, .172 + z * k) for y, z in arrondi(.185, .33, .026, 5)][::1 if s > 0 else -1] for a, k in ((-.004, 1), (0, 1.012), (.012, 1), (l - .008, 1), (l, .96))], 'rouge', True, True); p.tube([(x0 + s * .006, y, z + .172) for y, z in arrondi(.188, .334, .028, 5)], .0042, 'chrome', 7, ferme=True); p.tube([(x0 + s * (l - .006), y, z + .172) for y, z in arrondi(.186, .331, .027, 5)], .0032, 'chrome', 7, ferme=True)
    with p.en(T(.150, .0935, .172)): p.facade(.060, .235, .005, (0, 0, 0), 'chrome', .012, .002); [p.boite((.046, .003, .007), (0, .0035, -.095 + .019 * i), 'noir', .002) for i in range(11)]
    p.boite((.030, .055, .31), (.205, .035, .172), 'noir', .006, 2); [p.cyl(.0062, .008, (.205 - .0095 + .0095 * k, .066, .045 + .0165 * i + .008 * (k % 2)), ('email', 'noir')[(i * 3 + k) % 5 == 0], 14, 'Y', b=.002) for i in range(16) for k in range(3)]
    [p.cyl(.0040, .006, (-.181, -.05 + .013 * k, .060 + .015 * i), 'email', 10, 'X', b=.001) for i in range(15) for k in range(7)]; p.nappe(lambda u, v: (-.1785 - .030 * sin(pi * v), .055 + .035 * (u - .5), .04 + .27 * v), 4, 12, 'cuir', None, .004); [p.lisse([(.12, -.088, .315), (.14, -.135, .27), (.14, -.140, .10), (.12, -.088, .035)], .008, 'cuir', 8, 6)]; p.disque(.030, (-.143, .0940, .23), 'pastille', 'imprime_email', 28)


@fiche('djembe', 'Djembé', (.33, .58, .33), 5, 40, 'voyageur', 'peu commun', ('steppe', 'dunes', 'plages'), 'noyer', ['noyer', 'bois_clair', 'vieux_bois'], seat=False)
def _(p, o):
    p.tour([(.105, .010), (.128, 0), (.134, .008), (.128, .05), (.100, .15), (.078, .235), (.078, .27), (.105, .34), (.140, .42), (.152, .50), (.150, .555)], 'noyer', 44); p.tour([(.150, .555), (.147, .570), (.120, .5755), (0, .576)], 'papier', 44); [p.tube([((r + .004 * abs(sin(a * 12))) * cos(a), (r + .004 * abs(sin(a * 12))) * sin(a), z) for a in (2 * pi * i / 72 for i in range(72))], .0052, 'corde', 7, ferme=True) for r, z in ((.153, .545), (.155, .530))]; p.tube(cercle(.0815, (0, 0, .272), 44), .0052, 'corde', 7, ferme=True)
    n = 24
    for i in range(n): a, b = 2 * pi * i / n, 2 * pi * (i + .5) / n; L = [((.156 if z > .5 else .144 if z > .40 else .112 if z > .33 else .084), z) for z in (.532, .43, .345, .276)]; [p.tube([(r * cos(t + s * (b - a) * (.532 - z) / .256), r * sin(t + s * (b - a) * (.532 - z) / .256), z) for r, z in ((.1555, .532), (.1535, .49), (.1435, .42), (.124, .375), (.1075, .335), (.083, .276))], .0021, 'corde', 5) for t, s in ((a, 1), (a, -1))]
    for z in (.05, .19): [p.boule(.006, ((.130 if z < .1 else .0905) * cos(a), (.130 if z < .1 else .0905) * sin(a), z), 'laiton', 8, 6) for a in (2 * pi * i / 18 for i in range(18))]


@fiche('echecs', 'Échiquier de voyage', (.34, .10, .34), 1.8, 32, 'voyageur', 'commun', ('bocage', 'falaises', 'toundra'), None, None, surface=False)
def _(p, o):
    p.boite((.34, .34, .022), (0, 0, .011), 'noyer', .004, 2); p.image_sol(.332, .332, (0, 0, .0224), 'echiquier'); s = .332 * .88 / 8; C = lambda i, j: (-.332 * .44 + s * (i + .5), -.332 * .44 + s * (j + .5), .0226)
    base = [(0, 0), (1, 0), (1, .14), (.80, .20), (.72, .34), (.45, .46)]
    H = {'pion': (.0105, base + [(.34, 1.7), (.62, 1.80), (.30, 1.9), (.52, 2.15), (.56, 2.45), (.42, 2.75), (0, 2.9)]), 'tour': (.0125, base + [(.50, 1.9), (.80, 2.1), (.82, 2.8), (.60, 2.8), (.58, 2.6), (0, 2.6)]), 'fou': (.0122, base + [(.36, 2.2), (.66, 2.35), (.34, 2.45), (.55, 2.9), (.42, 3.4), (.12, 3.7), (.16, 3.85), (0, 4.0)]), 'dame': (.0135, base + [(.40, 2.6), (.75, 2.8), (.42, 2.95), (.78, 4.0), (.55, 4.05), (.18, 4.2), (.20, 4.4), (0, 4.5)]), 'roi': (.0135, base + [(.42, 2.8), (.78, 3.0), (.46, 3.15), (.76, 4.2), (.5, 4.4), (0, 4.5)])}
    def pc(k, i, j, m):
        if k == 'cavalier':
            x, y, z = C(i, j); p.tourne((x, y, z), .0122, [(a, b * .0122) for a, b in base] + [(.45, .008), (0, .009)], m, 18); s_ = 1 if m == 'bois_clair' else -1; p.lisse([(x, y - .003 * s_, z + .006), (x, y - .005 * s_, z + .022), (x, y + .001 * s_, z + .033), (x, y + .012 * s_, z + .027)], [.0075, .0078, .0076, .0074, .0072, .0070, .0066, .0060, .0052, .0042], m, 10, 3); return
        r, P = H[k]; p.tourne(C(i, j), r, [(a, b * r) for a, b in P], m, 18)
        if k == 'roi': x, y, z = C(i, j); p.boite((.0022, .0022, .010), (x, y, z + .0645), m, .0005); p.boite((.0075, .0022, .0022), (x, y, z + .0655), m, .0005)
    rg = ['tour', 'cavalier', 'fou', 'dame', 'roi', 'fou', 'cavalier', 'tour']
    for i in range(8): (pc(rg[i], i, 0, 'bois_clair') if i != 6 else None); (pc(rg[i], i, 7, 'bois') if i != 1 else None)
    for i in range(8): pc('pion', i, 1 if i not in (3, 4) else 3, 'bois_clair'); pc('pion', i, 6 if i != 4 else 4, 'bois')
    pc('cavalier', 5, 2, 'bois_clair'); pc('cavalier', 2, 5, 'bois')


@fiche('telescope', 'Lunette d’observation', (.62, 1.42, .82), 5.5, 95, 'voyageur', 'épique', ('haute', 'dunes', 'saline', 'volcan'), 'creme', ['creme', 'laiton', 'vert', 'bleu', 'noir'])
def _(p, o):
    for i in range(3): a = -pi / 2 + 2 * pi * i / 3; f = lambda r, z: (r * cos(a), r * sin(a), z); p.tube([f(.045, 1.02), f(.215, .42)], .0155, 'bois_clair', 10); [p.tube([Vector(f(.13, .72)) + Vector((-sin(a), cos(a), 0)) * s * .020, Vector(f(.345, .01)) + Vector((-sin(a), cos(a), 0)) * s * .007], .0095, 'bois_clair', 9) for s in (-1, 1)]; p.boule(.014, f(.348, .012), 'caoutchouc', 10, 8); p.boite((.03, .03, .035), f(.17, .575), 'laiton', .005); p.tube([(0, 0, .60), f(.165, .59)], .0035, 'laiton', 7)
    p.tour([(0, .59), (.075, .59), (.078, .596), (0, .60)], 'laiton', 30); p.tour([(0, .99), (.055, .99), (.060, 1.0), (.055, 1.04), (.025, 1.055), (.022, 1.10), (0, 1.10)], 'laiton', 28); [p.boite((.008, .05, .09), (k * .046, 0, 1.13), 'laiton', .004) for k in (-1, 1)]; p.cyl(.012, .11, (0, 0, 1.155), 'laiton', 16, 'X', b=.003)
    with p.en(T(0, 0, 1.165), R('X', 112 - 180)):
        p.tour([(.046, .30), (.048, .30), (.048, .42), (.043, .42), (.043, .32)], 'laiton', 36); p.tour([(0, .345), (.043, .345)], 'cadran', 32); p.tour([(.0445, .32), (.040, .30), (.040, -.24), (.041, -.25), (.041, -.27), (.030, -.275), (.022, -.29), (.022, -.36), (.026, -.362), (.026, -.38), (.018, -.385), (.018, -.42), (.024, -.422), (.024, -.440), (.012, -.445), (0, -.440)][::-1], ['laiton'] * 10 + ['laiton'] * 3 + ['creme'] * 2, 36); [p.tour([(.0405, z), (.046, z), (.046, z + .018), (.0405, z + .018)], 'laiton', 34) for z in (-.06, .06)]
        p.lisse([(0, -.060, .02), (0, -.060, -.22)], .011, 'laiton', 16, 1); [p.cyl(.004, .025, (0, -.050, z), 'laiton', 10, 'Y') for z in (-.03, -.17)]; p.cyl(.011, .012, (.030, 0, -.32), 'laiton', 18, 'X', b=.002)


@fiche('planche_roulettes', 'Planche à roulettes', (.21, .13, .78), 2.4, 34, 'fête', 'commun', ('plages', 'plaine'), 'orange', ['orange', 'bois_clair', 'bleu', 'vert', 'rouge'])
def _(p, o):
    P = lambda u, v: ((u - .5) * .205 * math.sqrt(max(.0, 1 - max(0, abs(2 * v - 1) - .72) ** 2 / .0790)), (v - .5) * .78, .097 + .030 * max(0, abs(2 * v - 1) - .62) ** 1.4 * 3.2 + .007 * (2 * u - 1) ** 2); Q = lambda u, v: P(u, .5 - .5 * cos(pi * (.012 + .976 * v))); p.nappe(Q, 14, 44, 'caoutchouc', None, .0015, 'caoutchouc'); p.nappe(lambda u, v: tuple(Vector(Q(u, v)) - Vector((0, 0, .0016))), 14, 44, 'bois_clair', None, .0105, 'orange')
    for k in (-1, 1):
        y = k * .215; p.boite((.055, .075, .010), (0, y, .081), 'noir', .003, 2); p.boule(.020, (0, y, .068), 'acier', 14, 10, (1.2, 1, .9)); p.lisse([(-.075, y, .042), (0, y, .055), (.075, y, .042)], .0115, 'acier', 10, 4); p.cyl(.004, .20, (0, y, .030), 'acier', 10, 'X'); [p.vis([(x, y + s * .027, .0965)], 'chrome', .0035, 'Z', .002) for x in (-.02, .02) for s in (-1, 1)]
        for s in (-1, 1): p.cyl(.030, .036, (s * .082, y, .030), 'creme', 28, 'X', b=.007); p.cyl(.012, .038, (s * .082, y, .030), 'acier', 18, 'X', b=.002)


@fiche('tele', 'Télévision portative', (.38, .52, .32), 8, 45, 'années 60', 'peu commun', ('plaine', 'steppe', 'saline'), 'orange', ['orange', 'creme', 'vert', 'bleu', 'noyer'], light=dict(color='#a8c8ff', power=.5))
def _(p, o):
    P = lambda s, y, dz=0: [(-x * s, y, .175 + z * s + dz) for x, z in arrondi(.38, .30, .055, 7)]; p.loft([P(.55, -.16), P(.62, -.158), P(.70, -.10), P(.96, -.02), P(1, .0), P(1, .125), P(.985, .134), P(.95, .134), P(.93, .118)], 'orange', True); pts = P(.93, .118); p.brut(pts, [list(range(len(pts)))], 'noir')
    e = lambda u, v: (.045 + .132 * (1 - 2 * u) * (1 - .05 * (2 * v - 1) ** 2), .122 + .012 * (1 - ((2 * u - 1) ** 2 + (2 * v - 1) ** 2) / 2), .178 + .105 * (2 * v - 1) * (1 - .05 * (2 * u - 1) ** 2)); p.nappe(e, 14, 12, 'ecran', 'tele'); p.tube([(.045 + x, .124, .178 + z) for x, z in arrondi(.276, .222, .035, 6)], .0065, 'chrome', 8, ferme=True)
    for i, z in enumerate((.245, .185)): p.cyl(.019, .018, (-.135, .126, z), 'chrome', 24, 'Y', b=.003); p.boite((.004, .008, .030), (-.135, .138, z), 'noir', .001)
    [p.boite((.050, .003, .003), (-.135, .1195, .080 + .008 * i), 'chrome', .001) for i in range(8)]; [p.lisse([(k * .11, y, .060), (k * .13, y * 1.15, 0)], .011, 'noir', 10, 1) for k in (-1, 1) for y in (-.06, .09)]
    p.tourne((0, -.02, .322), .022, [(0, 0), (1, 0), (.8, .012), (0, .016)], 'noir', 20); [p.tube([(0, -.02, .334), (k * .10, -.03, .50 + .015 * k)], .0019, 'chrome', 6) for k in (-1, 1)]; [p.boule(.0045, (k * .10, -.03, .50 + .015 * k), 'chrome', 10, 8) for k in (-1, 1)]


@fiche('machine_ecrire', 'Machine à écrire portative', (.34, .22, .34), 5.2, 55, 'voyageur', 'rare', ('falaises', 'foret', 'toundra'), 'vert', ['vert', 'creme', 'rouge', 'bleu', 'noir', 'ocre'])
def _(p, o):
    p.flanc([(-.16, .0), (.17, .0), (.17, .022), (.06, .050), (.045, .085), (-.02, .100), (-.13, .100), (-.16, .085)], .30, -.15, 'vert', .008)
    for r in range(4):
        for i in range(10 if r else 9):
            x = .118 - .0262 * i - .006 * r + (.004 if not r else 0); y, z = .150 - .026 * r, .040 + .0125 * r; p.cyl(.0092, .004, (x, y, z), 'creme', 16, b=.001); p.cyl(.0100, .0026, (x, y, z - .0025), 'chrome', 16); p.cyl(.002, .020, (x, y, z - .012), 'acier', 6)
    p.boite((.16, .012, .006), (0, .168, .030), 'creme', .002); p.nappe(lambda u, v: (.060 * cos(pi * (.12 + .76 * u)) * (1 - .35 * v), -.005 + .055 * sin(pi * (.12 + .76 * u)) * (1 - .5 * v), .101 - .010 * v), 24, 3, 'noir', None, -.001); [p.tube([(.055 * cos(a), -.008 + .050 * sin(a), .100), (.018 * cos(a), -.030 + .012 * sin(a), .096)], .0009, 'chrome', 4) for a in (pi * (.12 + .76 * i / 21) for i in range(22))]; [p.tourne((k * .075, -.045, .100), .026, [(0, 0), (1, 0), (1, .006), (.25, .007), (.25, .012), (0, .012)], 'noir', 26) for k in (-1, 1)]
    p.cyl(.0175, .29, (0, -.095, .128), 'caoutchouc', 26, 'X'); [p.cyl(.019, .018, (k * .158, -.095, .128), 'noir', 24, 'X', b=.003) for k in (-1, 1)]; p.boite((.30, .040, .016), (0, -.105, .110), 'chrome', .003); p.lisse([(.150, -.08, .135), (.165, -.02, .145), (.163, .018, .143)], .0032, 'chrome', 8, 5); p.boite((.28, .003, .006), (0, -.070, .140), 'chrome', .001)
    p.nappe(lambda u, v: (.105 * (1 - 2 * u), -.080 - .020 * cos(pi * min(1, v * 3) * .5 + .4) - .050 * v, .118 + .100 * v), 2, 12, 'papier', None, .0004); p.nappe(lambda u, v: (.085 * (1 - 2 * u), -.0785 - .020 * cos(pi * min(1, (.35 + .6 * v) * 3) * .5 + .4) - .050 * (.35 + .6 * v), .118 + .100 * (.35 + .6 * v)), 1, 8, 'imprime', _sous('gazette', .05, .1, .32, .8))


construit('loisirs', 'Loisirs et objets drôles')
