"""Famille époques : deux ensembles à poser ensemble ou séparément, « années 70 » et « moderne sobre »."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

ANS70, SOBRE = 'années 70', 'moderne sobre'
TISSU70 = ['orange_tissu', 'velours', 'velours_vert', 'tweed', 'toile']; COQUE = ['vinyl_orange', 'vinyl_blanc', 'vinyl_ocre', 'vinyl_vert', 'vinyl_rouge', 'vinyl_bleu']
CLAIR = ['bois_clair', 'noyer', 'blanc', 'noir', 'bois_peint']; NEUTRE = ['tweed', 'laine', 'toile', 'creme_tissu', 'velours', 'velours_vert']
rond = lambda r, a, z: (r * cos(a), r * sin(a), z)


def boudins(p, w, prof, m, pas=.082):
    """Assise ou dossier en gros boudins cousus : `prof` est la suite des points (y, z) suivis par l'étoffe."""
    P = courbe([(0, y, z) for y, z in prof], 8); L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (Vector(b) - Vector(a)).length)
    n = max(3, round(L[-1] / pas))
    def au(t):
        s = t * L[-1]; i = next((k for k in range(1, len(L)) if L[k] >= s), len(L) - 1); f = (s - L[i - 1]) / max(1e-6, L[i] - L[i - 1]); a, b = Vector(P[i - 1]), Vector(P[i]); d = (b - a).normalized(); return a.lerp(b, f), Vector((0, d.z, -d.y))
    def f(u, v):
        q, no = au(v); x = 2 * u - 1; bord = max(0, 1 - abs(x) ** 7) ** .5; g = .030 * abs(sin(pi * n * v)) ** .6; return q + Vector((x * w / 2, 0, 0)) + no * ((g + .035) * bord - .030)
    p.nappe(f, 14, n * 6, m)
    p.nappe(lambda u, v: au(v)[0] + Vector(((1 - 2 * u) * w / 2, 0, 0)) - au(v)[1] * .055, 1, 20, m)
    for k in (-1, 1): p.nappe(lambda u, v: au(v)[0] + Vector((k * w / 2, 0, 0)) + au(v)[1] * (-.055 + .027 * (u if k > 0 else 1 - u)), 1, 40, m)


# ------------------------------------------------------------------ années 70
@fiche('chauffeuse_70', 'Chauffeuse à gros boudins', (.74, .70, .80), 13, 74, ANS70, 'peu commun', ('bocage', 'plaine', 'delta'), 'orange_tissu', TISSU70, seat=True)
def _(p, o):
    p.coussin((.70, .70, .20), (0, .01, .125), 'orange_tissu', .045, .004, (4, 3), 'orange_tissu'); boudins(p, .72, [(.37, .16), (.36, .31), (.22, .355), (-.06, .32), (-.21, .36), (-.27, .52), (-.32, .66)], 'orange_tissu')
    p.coussin((.68, .10, .56), (0, -.388, .32), 'orange_tissu', .05, .01, (4, 3), 'orange_tissu')
    for x in (-.29, .29):
        for y in (-.29, .29): p.cyl(.028, .026, (x, y, .013), 'noir', 14, b=.003)


@fiche('table_tulipe', 'Table ronde à pied tulipe', (.80, .72, .80), 19, 78, ANS70, 'peu commun', ('mediterranee', 'plaine', 'plages'), 'email', ['email', 'vinyl_orange', 'vinyl_vert', 'noyer'], surface=True)
def _(p, o):
    p.tour([(0, 0), (.235, 0), (.240, .004), (.236, .011), (.17, .026), (.095, .062), (.050, .13), (.033, .24), (.030, .40), (.036, .54), (.062, .64), (.115, .686), (.16, .697), (0, .697)], 'email', 40); p.tour([(0, .697), (.360, .697), (.392, .707), (.400, .714), (.398, .7195), (.392, .720), (0, .720)], 'email', 56)


@fiche('chaise_coque', 'Chaise coque moulée', (.50, .80, .52), 4.6, 30, ANS70, 'commun', ('plaine', 'plages', 'delta'), 'vinyl_orange', COQUE, seat=True)
def _(p, o):
    def f(u, v):
        x = 2 * u - 1; q = [(.245, .425), (.20, .455), (.05, .440), (-.10, .435), (-.17, .47), (-.205, .56), (-.235, .68), (-.25, .795)]; P = f.P; k = P[min(len(P) - 1, round(v * (len(P) - 1)))]; w = .235 - .025 * v - .07 * max(0, (v - .86) / .14) ** 2 - .05 * max(0, (.10 - v) / .10) ** 2; dos = max(0, min(1, (v - .45) / .3))
        return (x * w, k[1] + dos * .055 * x * x, k[2] + (1 - dos) * .038 * abs(x) ** 2.4)
    f.P = courbe([(0, .245, .425), (0, .20, .455), (0, .05, .440), (0, -.10, .435), (0, -.17, .47), (0, -.205, .56), (0, -.235, .68), (0, -.25, .795)], 4)
    p.nappe(f, 16, 28, 'vinyl_orange', None, .006); b = [f(i / 16, 0) for i in range(17)] + [f(1, i / 28) for i in range(1, 29)] + [f(1 - i / 16, 1) for i in range(1, 17)] + [f(0, 1 - i / 28) for i in range(1, 28)]; p.tube([(x, y, z - .002) for x, y, z in b], .0052, 'vinyl_orange', 6, ferme=True)
    for k in (-1, 1):
        p.lisse([(k * .235, .235, .006), (k * .185, .165, .39), (k * .165, .14, .425), (k * .150, 0, .428), (k * .165, -.13, .420), (k * .185, -.155, .39), (k * .235, -.245, .006)], .0085, 'chrome', 10, 4)
        for y in (.235, -.245): p.cyl(.013, .014, (k * .235, y, .007), 'noir', 12, b=.002)
    for y in (.10, -.10): p.tube([(-.155, y, .424), (.155, y, .424)], .007, 'chrome', 8)


@fiche('lampe_champignon', 'Lampe champignon', (.30, .34, .30), 1.6, 34, ANS70, 'peu commun', ('mediterranee', 'plaine', 'bocage'), 'vinyl_orange', COQUE, light=dict(color='#ffb46e', power=.9))
def _(p, o):
    p.tour([(0, 0), (.088, 0), (.092, .005), (.086, .016), (.060, .050), (.046, .100), (.042, .160), (.046, .185), (0, .185)], 'vinyl_orange', 36); D = [(.147, .175)] + [(.150 * cos(a) ** .82, .180 + .160 * sin(a)) for a in (pi / 2 * i / 12 for i in range(12))] + [(0, .340)]
    p.tour(D, 'vinyl_orange', 44); p.tour([(max(0, r - .004), z - .003) for r, z in D][::-1], 'blanc', 44); p.boule(.030, (0, 0, .225), 'lampe', 16, 12); p.cyl(.016, .025, (0, 0, .195), 'laiton', 14); p.cyl(.006, .006, (.070, 0, .046), 'noir', 10, 'X'); p.lisse([(0, -.085, .008), (0, -.115, .004), (-.03, -.135, .003)], .0028, 'noir', 6, 5)
    l = o.allume(); l.tour([(max(0, r - .0046), z - .0036) for r, z in D][::-1], 'abat_jour', 44)


@fiche('lampadaire_arc', 'Lampadaire en arc', (1.05, 1.72, .32), 17, 96, ANS70, 'rare', ('mediterranee', 'plaine'), 'chrome', ['chrome', 'laiton', 'noir'], light=dict(color='#ffd2a0', power=1.2))
def _(p, o):
    p.cyl(.150, .060, (-.36, 0, .030), 'pierre', 44, b=.005); p.cyl(.022, .05, (-.36, 0, .082), 'chrome', 20, b=.002); A = [(-.36, 0, .09), (-.372, 0, .55), (-.345, 0, 1.05), (-.22, 0, 1.46), (.03, 0, 1.69), (.26, 0, 1.655), (.365, 0, 1.50)]; p.lisse(A[:4], .0125, 'chrome', 12, 6); p.lisse(A[2:], .0098, 'chrome', 12, 6)
    p.cyl(.015, .03, (-.345, 0, 1.05), 'chrome', 16, b=.002)
    D = [(.158, 1.300)] + [(.160 * cos(a) ** .85, 1.305 + .185 * sin(a)) for a in (pi / 2 * i / 10 for i in range(10))] + [(0, 1.490)]
    with p.en(T(.365, 0, 0)): p.tour(D, 'chrome', 44); p.tour([(max(0, r - .004), z - .003) for r, z in D][::-1], 'blanc', 44); p.boule(.040, (0, 0, 1.375), 'lampe', 18, 12); p.cyl(.018, .05, (0, 0, 1.44), 'noir', 14); p.cyl(.014, .03, (0, 0, 1.50), 'chrome', 14, b=.002)
    p.lisse([(-.36, -.145, .012), (-.38, -.157, .004), (-.44, -.158, .004)], .003, 'noir', 6, 4)


@fiche('cubes_empiles', 'Cubes de rangement empilés', (.74, .74, .36), 9.5, 46, ANS70, 'commun', ('plaine', 'delta', 'bocage'), 'vinyl_orange', COQUE, surface=True)
def _(p, o):
    c, e = .3702, .012
    for i, (x, z, m) in enumerate(((-.185, .185, 'vinyl_orange'), (.185, .185, 'vinyl_blanc'), (-.185, .555, 'vinyl_blanc'), (.185, .555, 'vinyl_orange'))):
        A = lambda w, r, y: [(x + a, y, z + b) for a, b in arrondi(w, w, r, 5)][::-1]
        p.loft([A(c - .020, .036, -.166), A(c, .046, -.156), A(c, .046, .172), A(c - .004, .044, .178), A(c - 2 * e, .036, .178), A(c - 2 * e, .036, -.150)], m, True, True)
    for x in (-.185, .185):
        for s in (-1, 1): p.cyl(.012, .010, (x + s * .13, 0, .003), 'noir', 10)


@fiche('miroir_galet', 'Miroir à cadre moulé', (.44, .58, .05), 2.4, 30, ANS70, 'commun', ('mediterranee', 'plages', 'plaine'), 'vinyl_orange', COQUE, wall=True)
def _(p, o):
    def bord(k, y): return [(k[0] * cos(a) * (1 - .10 * sin(a)), y, .29 + k[1] * sin(a)) for a in (2 * pi * i / 56 for i in range(56))]
    p.loft([bord((.200, .270), -.025), bord((.220, .290), -.012), bord((.218, .288), .010), bord((.200, .270), .024), bord((.178, .248), .020), bord((.166, .236), .002)], 'vinyl_orange', True, False); p.loft([bord((.167, .237), .0025), bord((.02, .03), .0025)], 'miroir', False, True)


@fiche('tapis_arcs', 'Tapis à arcs', (1.40, .018, .90), 4.2, 42, ANS70, 'peu commun', ('plaine', 'mediterranee', 'bocage'), 'orange_tissu', TISSU70)
def _(p, o):
    M = ['creme_tissu', 'orange_tissu', 'velours', 'creme_tissu', 'velours_vert', 'orange_tissu', 'velours']; nx, ny = 56, 36; r = p.rnd; B = [[r.random() for _ in range(nx + 1)] for _ in range(ny + 1)]
    n = len(M); R0, pas = .16, .105
    # fond, puis arcs en relief : chaque anneau est une bande à part, au contour net
    p.dalle(1.40, .90, .011, (0, 0, 0), 'creme_tissu', .02, .003, 4)
    def dans(c, a, R): x, y = c[0] + R * cos(a), c[1] + R * sin(a); return max(-.695, min(.695, x)), max(-.445, min(.445, y))
    for c, a0, a1 in (((-.70, -.45), 0, pi / 2), ((.70, .45), pi, 1.5 * pi)):
        for i, m in enumerate(M[:5]):
            if m == 'creme_tissu': continue
            a, b = R0 + pas * i, R0 + pas * (i + 1) - .012; q = lambda u, v: dans(c, a0 + (a1 - a0) * u, a + (b - a) * v)
            p.nappe(lambda u, v: (*q(u, v), .0115 + .0055 * min(1, 6 * min(v, 1 - v)) ** .5), 34, 6, m)


# ------------------------------------------------------------------ moderne sobre
@fiche('fauteuil_sobre', 'Fauteuil bas à structure bois', (.68, .72, .74), 13, 88, SOBRE, 'peu commun', ('toundra', 'falaises', 'foret'), 'tweed', NEUTRE, seat=True)
def _(p, o):
    for k in (-1, 1):
        x = k * .318; p.lisse([(x, .33, .015), (x, .325, .50)], .0165, 'bois_clair', 10, 1); p.lisse([(x, -.31, .015), (x, -.29, .50)], .0165, 'bois_clair', 10, 1); p.boite((.044, .70, .022), (x, 0, .511), 'bois_clair', .007, 3, 1); p.boite((.022, .60, .050), (x, .01, .245), 'bois_clair', .005, 2, 1)
    for y, z in ((.30, .245), (-.27, .245)): p.boite((.62, .022, .050), (0, y, z), 'bois_clair', .005, 2, 0)
    p.coussin((.585, .60, .15), (0, .035, .335), 'tweed', .05, .022, (7, 7), 'tweed')
    with p.en(T(0, -.235, .54), R('X', 14)): p.coussin((.585, .14, .40), (0, 0, 0), 'tweed', .055, .012, (7, 4), 'tweed'); p.boite((.60, .018, .05), (0, -.080, .10), 'bois_clair', .005, 2, 0)


@fiche('buffet_sobre', 'Buffet bas en chêne', (1.20, .62, .40), 34, 128, SOBRE, 'peu commun', ('toundra', 'falaises', 'montagne'), 'bois_clair', CLAIR, surface=True)
def _(p, o):
    with p.en(T(0, 0, .14)): caisson(p, 1.20, .48, .38, plinthe=0, etageres=(.24,)); p.boite((DX, .36, .444), (0, -.006, .24), 'bois_clair', .001, 1, 2)
    for i, (a, b, g) in enumerate(((-.582, -.001, True), (.001, .582, False))): q = porte(o, f'porte_{i + 1}', a, b, .160, .602, .172, g, 'bois_clair', None); q.boite((.012, .010, .20), ((b - .020 if g else a + .020), .196, .38), 'noir', .003, 2, 2)
    for x in (-.50, .50):
        for y in (-.14, .14): p.lisse([(x * 1.05, y * 1.08, .004), (x, y, .142)], .013, 'bois_clair', 10, 1)
        p.boite((.03, .30, .022), (x, 0, .133), 'bois_clair', .003, 1, 1)


@fiche('table_galet', 'Table basse à trois pieds', (.76, .37, .56), 7.5, 48, SOBRE, 'commun', ('toundra', 'falaises', 'foret'), 'bois_clair', CLAIR, surface=True)
def _(p, o):
    C = [(.378 * cos(a) * (1 + .05 * cos(2 * a)), .272 * sin(a) + .030 * cos(a) ** 2 - .012) for a in (2 * pi * i / 48 for i in range(48))]
    with p.en(T(0, 0, .344)): p.plaque(C, .026, 'bois_clair', .007, 3, 0)
    for x, y in ((-.24, .08), (.24, .09), (.0, -.17)): p.lisse([(x * 1.24, y * 1.24, .003), (x, y, .345)], .0150, 'bois_clair', 12, 1); p.cyl(.026, .010, (x, y, .340), 'bois_clair', 18, b=.002)


@fiche('lampadaire_lin', 'Lampadaire trépied en lin', (.46, 1.42, .46), 4.8, 62, SOBRE, 'peu commun', ('toundra', 'falaises', 'plages'), 'toile', ['toile', 'creme_tissu', 'tweed', 'ocre'], light=dict(color='#ffd9ad', power=1.1))
def _(p, o):
    for k in range(3): a = 2 * pi * k / 3 + pi / 2; p.lisse([rond(.225, a, .008), rond(.030, a, 1.03)], .0115, 'bois_clair', 10, 1); p.cyl(.013, .012, rond(.225, a, .006), 'noir', 10)
    p.cyl(.048, .026, (0, 0, 1.030), 'laiton', 26, b=.004); p.tube([rond(.105, 2 * pi * k / 3 + pi / 2, .64) for k in range(3)], .0040, 'laiton', 6, ferme=True); p.cyl(.008, .14, (0, 0, 1.10), 'laiton', 10); p.boule(.033, (0, 0, 1.20), 'lampe', 16, 12)
    p.nappe(lambda u, v: (*rond(.190 - .030 * v, 2 * pi * u, 0)[:2], 1.10 + .31 * v), 40, 2, 'toile', None, .002)
    for r, z in ((.190, 1.101), (.160, 1.409)): p.tube(cercle(r, (0, 0, z), 40), .0030, 'toile', 6, ferme=True)
    for k in range(3): a = 2 * pi * k / 3; p.tube([(0, 0, 1.165), rond(.166, a, 1.35)], .0016, 'laiton', 5)
    l = o.allume(); l.nappe(lambda u, v: (*rond(.1909 - .030 * v, 2 * pi * u, 0)[:2], 1.103 + .304 * v), 40, 2, 'abat_jour')


@fiche('pouf_maille', 'Pouf en boudins de laine', (.50, .34, .50), 3.6, 32, SOBRE, 'commun', ('toundra', 'montagne', 'falaises'), 'laine', ['laine', 'tweed', 'creme_tissu', 'velours_vert', 'orange_tissu'], seat=True, surface=True)
def _(p, o):
    for i in range(9):  # un seul gros boudin de laine, enroulé
        t = pi * (.13 + .74 * i / 8); r = .230 * sin(t) ** .60; z = .168 - .146 * abs(cos(t)) ** .85 * (1 if cos(t) > 0 else -1); m = 40; g = [p.rnd.uniform(-.0012, .0012) for _ in range(m)]
        p.tube([(*rond(r + g[k], 2 * pi * k / m, 0)[:2], z + g[-k] * 1.6) for k in range(m)], [.0245 + g[(k * 7) % m] for k in range(m)], 'laine', 8, ferme=True)
    p.boule(.212, (0, 0, .168), 'laine', 20, 10, (1, 1, .70)); p.tour([(0, .300), (.075, .300), (.070, .322), (.045, .331), (.012, .327), (0, .322)], 'laine', 20)


@fiche('miroir_rond_noir', 'Miroir rond cerclé', (.60, .60, .035), 3.2, 38, SOBRE, 'commun', ('toundra', 'falaises', 'plaine'), 'noir', ['noir', 'laiton', 'bois_clair', 'blanc'], wall=True)
def _(p, o):
    with p.en(T(0, -.0175, .30), R('X', -90)): p.tour([(0, 0), (.298, 0), (.300, .002), (.300, .033), (.2985, .035), (.2925, .035), (.2915, .0335), (.2915, .022)], 'noir', 64)
    p.cyl(.2920, .004, (0, .0035, .30), 'miroir', 64, 'Y')


@fiche('tapis_losanges', 'Tapis de laine à losanges', (1.50, .024, 1.00), 6.4, 56, SOBRE, 'peu commun', ('toundra', 'montagne', 'steppe'), 'creme_tissu', ['creme_tissu', 'laine', 'tweed', 'toile'])
def _(p, o):
    g = p.rnd; H = [[g.uniform(-.0012, .0012) for _ in range(61)] for _ in range(41)]
    def f(u, v): i, j = round(u * 60), round(v * 40); b = min(1, 9 * min(u, 1 - u, v, 1 - v)) ** .5; return ((u - .5) * 1.42, (v - .5) * 1.0, .004 + .013 * b + H[j][i])
    p.nappe(f, 60, 40, 'creme_tissu'); p.dalle(1.41, .99, .006, (0, 0, 0), 'creme_tissu', .01, 0, 2)
    for d in (-1, 1):
        for k in range(-3, 5):
            pts = []
            for i in range(41): x = -.68 + 1.36 * i / 40; y = d * (x * .72 + (k - .5) * .335 - .02); pts.append((x, y + .006 * sin(i * 1.9 + k), .0180)) if abs(y) < .47 else None
            if len(pts) > 2: p.tube(pts, .0062, 'noir', 4)
    for s in (-1, 1):
        for i in range(48): y = -.485 + .97 * i / 47; p.tube([(s * .705, y, .008), (s * .748, y + g.uniform(-.006, .006), .003)], .0036, 'creme_tissu', 4)


if __name__ == '__main__': construit('epoques', 'Époques')
