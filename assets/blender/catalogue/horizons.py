"""Famille horizons : trois ensembles à poser ensemble ou séparément, « bohème », « chalet » et « bord de mer »."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

BOHEME, CHALET, MER = 'bohème', 'chalet', 'bord de mer'
ETOFFES = ['tissu', 'laine', 'toile', 'velours', 'orange_tissu', 'fleuri', 'tweed', 'creme_tissu']; BOIS_ = ['vieux_bois', 'bois_clair', 'noyer', 'bois_peint']
rond = lambda r, a, z: (r * cos(a), r * sin(a), z)


def buche(p, a, b, r, m='vieux_bois', seg=14, graine=0):
    """Rondin écorcé : fût un peu irrégulier, bouts sciés plus clairs."""
    a, b = Vector(a), Vector(b); g = random.Random(graine); n = 5; d = (b - a).normalized(); ph = g.random() * 6
    w = Vector((0, 0, 1)) if abs(d.z) < .8 else Vector((1, 0, 0)); s = d.cross(w).normalized(); t = d.cross(s)
    A = [[a.lerp(b, i / n) + (s * cos(q) + t * sin(q)) * r * (1 + .05 * sin(3 * q + ph) + .035 * sin(i * 2.1 + ph + q)) for q in (2 * pi * k / seg for k in range(seg))] for i in range(n + 1)]
    p.loft(A, m, False, False)
    for e, k in ((A[0], -1), (A[-1], 1)): c = sum(e, Vector()) / seg; p.loft([[c + (v - c) * f + d * k * h for v in e] for f, h in ((1, 0), (.93, .004), (.05, .004))][::(1 if k > 0 else 1)], 'bois_clair', False, True)


# ------------------------------------------------------------------ bohème
@fiche('fauteuil_paon', 'Fauteuil paon en rotin', (.86, 1.24, .66), 8.5, 86, BOHEME, 'épique', ('mediterranee', 'plages', 'dunes'), 'rotin', ['rotin', 'bois_clair', 'noyer', 'vinyl_blanc'], seat=True)
def _(p, o):
    p.tour([(0, .0), (.215, 0), (.222, .012), (.205, .06), (.150, .19), (.160, .30), (.235, .385), (.240, .400), (0, .400)], 'rotin', 32)
    for z, r in ((.012, .224), (.19, .154), (.395, .243)): p.tube(cercle(r, (0, 0, z), 32), .0115, 'rotin', 8, ferme=True)
    dos = lambda a, r: (r * cos(a) * 1.0, -.215 - .10 * max(0, sin(a)) * r / .42 * .9 + .10 * abs(cos(a)) ** 2 * r / .42, .78 + r * sin(a) * (1.05 if sin(a) > 0 else .92))
    N = 34
    for i in range(N + 1): a = -.62 + (pi + 1.24) * i / N; p.lisse([(.155 * cos(a) * .9, -.205, .425 + .05 * max(0, sin(a))), dos(a, .22), dos(a, .385)], .0042, 'rotin', 5, 3)
    for r, e in ((.17, .005), (.255, .006), (.335, .0065), (.392, .0125), (.418, .0105)): p.lisse([dos(-.66 + (pi + 1.32) * i / 26, r) for i in range(27)], e, 'rotin', 7, 1)
    for i in range(N): a = -.62 + (pi + 1.24) * (i + .5) / N; p.lisse([dos(a - .042, .262), dos(a, .328), dos(a + .042, .262)], .0033, 'rotin', 4, 2)
    for k in (-1, 1): p.lisse([(k * .335, -.10, .56), (k * .335, .06, .60), (k * .295, .17, .575), (k * .235, .205, .46), (k * .20, .16, .39)], .0125, 'rotin', 8, 5); [p.tube([(k * (.335 - .004 * j * j), -.07 + .065 * j, (.568, .586, .592, .580)[j]), (k * (.225 - .01 * j), -.06 + .06 * j, .40)], .0045, 'rotin', 5) for j in range(4)]
    p.oreiller(.45, .44, .11, (0, .0, .445), 'creme_tissu', 14, passepoil='creme_tissu')


@fiche('macrame', 'Macramé sur branche', (.62, .82, .05), .8, 24, BOHEME, 'commun', (), 'corde', ['corde', 'laine', 'creme_tissu', 'jute'], wall=True)
def _(p, o):
    p.lisse([(-.31, -.002, .752), (-.12, .004, .764), (.10, -.003, .757), (.31, .003, .766)], [.010, .011, .012, .012, .012, .011, .011, .010, .010, .010, .009, .009, .008, .008, .007, .007], 'vieux_bois', 8, 5); p.lisse([(-.24, 0, .765), (0, -.012, .812), (.24, 0, .770)], .0032, 'corde', 6, 5)
    n = 20; g = p.rnd
    for i in range(n):
        x = -.25 + .50 * i / (n - 1); long = .30 + .36 * (1 - abs(x) / .25); p.tube([(x, .0145 * cos(a), .759 + .0145 * sin(a)) for a in (2 * pi * k / 8 for k in range(8))], .0045, 'corde', 5, ferme=True)
        s = 1 if i % 2 else -1; pas = .0263; Z = [.742 - .052 * j for j in range(7)]; pts = [(x + (s * (-1) ** j * pas / 2 if 0 < j else 0), .004 * (1 if (i + j) % 2 else -1), z) for j, z in enumerate(Z) if z > .742 - long * .62]; e = pts[-1]
        for d in (-.004, .004): p.lisse(pts + [(e[0] + d + g.uniform(-.004, .004), 0, .742 - long * .8), (e[0] + d * 1.6 + g.uniform(-.008, .008), .002, .742 - long)], [.0034] * (len(pts) * 2 + 3), 'corde', 4, 2)
        for j in range(1, len(pts)):
            if (i + j) % 2: p.boule(.0085, (x + pas / 2 * (0 if abs(pts[j][0] - x) < 1e-6 else (1 if pts[j][0] > x else -1)), .002, pts[j][2]), 'corde', 7, 5, (1, .8, 1.1))


@fiche('table_plateau', 'Table à plateau de laiton', (.60, .46, .60), 6, 52, BOHEME, 'peu commun', ('dunes', 'mediterranee', 'steppe'), 'laiton', ['laiton', 'cuivre', 'acier'], surface=True)
def _(p, o):
    p.tour([(0, .420), (.262, .420), (.284, .436), (.297, .455), (.300, .458), (.297, .460), (.290, .457), (.278, .440), (.258, .4255), (0, .4255)], 'laiton', 56)
    for r in (.06, .13, .145, .225): p.tube(cercle(r, (0, 0, .4255), 40), .0016, 'laiton', 4, ferme=True)
    for i in range(24): a = 2 * pi * i / 24; p.lisse([rond(.150, a, .4258), rond(.185, a + .085, .4258), rond(.220, a, .4258), rond(.185, a - .085, .4258)], .0012, 'laiton', 4, 2, ferme=True)
    for i in range(6): a = 2 * pi * i / 6; p.lisse([rond(.235, a, .006), rond(.02, a + 1.45, .235), rond(.235, a + 2.9, .414)], .0105, 'noyer', 8, 1); [p.boule(.0165, rond(.235, a + s, z), 'noyer', 10, 6) for s, z in ((0, .016), (2.9, .404))]
    p.tube(cercle(.236, (0, 0, .413), 36), .0055, 'noyer', 6, ferme=True)


@fiche('coussin_sol', 'Grand coussin de sol', (.70, .24, .70), 2.8, 26, BOHEME, 'commun', ('dunes', 'mediterranee', 'steppe', 'delta'), 'fleuri', ETOFFES, seat=True)
def _(p, o):
    p.oreiller(.68, .68, .22, (0, 0, .11), 'fleuri', 16, passepoil='creme_tissu')
    for sx in (-1, 1):
        for sy in (-1, 1): p.boule(.013, (sx * .325, sy * .325, .112), 'creme_tissu', 8, 6); [p.tube([(sx * .328, sy * .328, .110), (sx * (.334 + .010 * cos(k)), sy * (.334 + .010 * sin(k)), .055 + .004 * k)], .0030, 'creme_tissu', 4) for k in range(6)]


@fiche('lampe_tressee', 'Lampe boule tressée', (.30, .34, .30), 1.1, 32, BOHEME, 'peu commun', ('mediterranee', 'plages', 'delta'), 'rotin', ['rotin', 'jute', 'bois_clair', 'noyer'], light=dict(color='#ffc27e', power=.8))
def _(p, o):
    for k in range(3): a = 2 * pi * k / 3; p.lisse([rond(.095, a, .005), rond(.070, a, .05)], .008, 'noyer', 8, 1)
    p.tube(cercle(.078, (0, 0, .053), 24), .0075, 'noyer', 8, ferme=True); q = lambda t, a: (.150 * sin(t) * cos(a), .150 * sin(t) * sin(a), .188 - .148 * cos(t))
    for s in (-1, 1):
        for i in range(16): a = 2 * pi * i / 16; p.tube([q(.42 + 2.38 * j / 12, a + s * (.42 + 2.38 * j / 12) * .85) for j in range(13)], .0034, 'rotin', 4)
    for t in (.42, .95, 1.57, 2.2, 2.80): p.tube(cercle(.151 * sin(t), (0, 0, .188 - .148 * cos(t)), 32), .0044, 'rotin', 5, ferme=True)
    p.cyl(.016, .05, (0, 0, .085), 'laiton', 12); p.boule(.036, (0, 0, .150), 'lampe', 14, 10); p.tube([(-.07, 0, .055), (.07, 0, .055)], .006, 'noyer', 6)
    l = o.allume(); l.boule(.045, (0, 0, .150), 'abat_jour', 14, 10)


# ------------------------------------------------------------------ chalet
@fiche('fauteuil_rondins', 'Fauteuil en rondins', (.78, .86, .76), 24, 82, CHALET, 'peu commun', ('montagne', 'foret', 'toundra'), 'tweed', ['tweed', 'carreaux', 'laine', 'velours', 'cuir'], seat=True)
def _(p, o):
    for k in (-1, 1):
        x = k * .335; buche(p, (x, .30, .0), (x, .30, .60), .040, graine=k + 3); buche(p, (x, -.30, .0), (x * .98, -.345, .84), .040, graine=k + 5); buche(p, (x, .37, .605), (x, -.36, .605), .036, graine=k + 7); buche(p, (x, .28, .26), (x, -.30, .26), .028, 'vieux_bois', 10, k + 9)
    for z, y, r in ((.26, .30, .034), (.26, -.31, .034), (.80, -.342, .034), (.50, -.322, .026)): buche(p, (-.33, y, z), (.33, y, z), r, 'vieux_bois', 12, int(z * 100))
    p.boite((.60, .58, .022), (0, -.01, .300), 'vieux_bois', .004, 1, 0); p.coussin((.575, .59, .13), (0, .0, .378), 'tweed', .045, .020, (7, 7), 'tweed')
    with p.en(T(0, -.262, .62), R('X', 7)): p.coussin((.575, .12, .38), (0, 0, 0), 'tweed', .05, .010, (7, 4), 'tweed')


@fiche('table_tranche', 'Table basse en tranche de tronc', (.84, .40, .60), 21, 70, CHALET, 'peu commun', ('montagne', 'foret', 'toundra'), 'vieux_bois', BOIS_, surface=True)
def _(p, o):
    N = 44; f = lambda a: 1 + .045 * sin(3 * a + .6) + .03 * sin(5 * a + 2) + .018 * sin(11 * a); C = lambda k, z: [(.400 * cos(a) * f(a) * k, .283 * sin(a) * f(a) * k, z) for a in (2 * pi * i / N for i in range(N))]
    p.loft([C(.93, .335), C(.97, .345), C(1.0, .372), C(.995, .392)], 'terre', True, False); p.loft([C(.985, .3925), C(.965, .399), C(.90, .400)], 'vieux_bois', False, True); p.loft([C(.996, .390), C(.985, .3945)], 'bois_clair')
    for k in (.12, .26, .42, .57, .71, .83): p.tube([(x + .04 * (1 - k), y - .02 * (1 - k), .4003) for x, y, _ in C(k * .9, 0)[::2]], .0013, 'terre', 4, ferme=True)
    for x, y in ((-.24, .12), (.24, .13), (.22, -.13), (-.22, -.12)): buche(p, (x * 1.14, y * 1.14, 0), (x, y, .345), .030, 'vieux_bois', 10, int(x * 50 + y * 9))


@fiche('porte_buches', 'Porte-bûches garni', (.62, .56, .32), 17, 40, CHALET, 'commun', ('montagne', 'foret', 'toundra'), 'noir', ['noir', 'acier', 'cuivre'])
def _(p, o):
    for y in (-.13, .13): p.lisse([(-.30, y, .52), (-.297, y, .30), (-.285, y, .10), (-.23, y, .045), (0, y, .035), (.23, y, .045), (.285, y, .10), (.297, y, .30), (.30, y, .52)], .0085, 'noir', 8, 4); [p.cyl(.009, .035, (x, y, .0175), 'noir', 8) for x in (-.19, .19)]
    for k in (-1, 1): p.lisse([(k * .30, -.13, .52), (k * .302, -.08, .548), (k * .302, .08, .548), (k * .30, .13, .52)], .0085, 'noir', 8, 4)
    for x in (-.15, .15): p.tube([(x, -.13, .037), (x, .13, .037)], .007, 'noir', 6)
    g = p.rnd; k = 0
    for j, (n, z) in enumerate(((5, .100), (4, .188), (5, .276), (4, .362))):
        for i in range(n): r = g.uniform(.044, .053); x = (i - (n - 1) / 2) * .104 + g.uniform(-.004, .004); k += 1; buche(p, (x, -.145 + g.uniform(-.008, .008), z + g.uniform(-.004, .004)), (x + g.uniform(-.01, .01), .145 + g.uniform(-.008, .008), z), r, 'terre' if k % 3 else 'vieux_bois', 10, k)


@fiche('horloge_souche', 'Horloge en rondelle de bois', (.34, .33, .04), 1.3, 26, CHALET, 'commun', ('montagne', 'foret', 'toundra'), 'bois_clair', ['bois_clair', 'vieux_bois', 'noyer'], wall=True)
def _(p, o):
    f = lambda a: 1 + .025 * sin(3 * a) + .020 * sin(7 * a + 1); C = lambda r, y: [(-r * f(a) * cos(a), y, .165 + r * f(a) * sin(a)) for a in (2 * pi * i / 40 for i in range(40))]
    p.loft([C(.155, -.020), C(.165, -.015), C(.166, .006), C(.160, .011)], 'terre', True, False); p.loft([C(.1595, .0112), C(.155, .013), C(.02, .013)], 'bois_clair', False, True)
    for r in (.045, .078, .108): p.tube([(-r * f(a) * cos(a), .0131, .165 + r * f(a) * sin(a)) for a in (2 * pi * i / 32 for i in range(32))], .0011, 'vieux_bois', 4, ferme=True)
    for i in range(12): a = pi * i / 6; q = lambda r: (r * sin(a), .0145, .165 + r * cos(a)); p.tube([q(.120 if i % 3 else .112), q(.138)], .0030 if i % 3 else .0046, 'noir', 6)
    for a, L, e in ((-1.05, .070, .0044), (.95, .105, .0032)): p.tube([(-.014 * sin(a), .0185, .165 - .014 * cos(a)), (L * sin(a), .0185, .165 + L * cos(a))], [e, e * .45], 'noir', 6)
    p.cyl(.0085, .010, (0, .017, .165), 'laiton', 14, 'Y', b=.002)


# ------------------------------------------------------------------ bord de mer
@fiche('coffre_marin', 'Coffre de marin', (.84, .48, .46), 19, 76, MER, 'peu commun', ('falaises', 'plages', 'delta'), 'bleu', ['bleu', 'bois_peint', 'vert', 'noyer', 'blanc'], surface=True, verbe=('Ouvrir le coffre', 'Fermer le coffre'))
def _(p, o):
    w, d, h, e = .80, .43, .36, .020
    for k in (-1, 1): p.boite((w, e, h), (0, k * (d / 2 - e / 2), .04 + h / 2), 'bleu', .003, 1, 0); p.boite((e, d - 2 * e, h), (k * (w / 2 - e / 2), 0, .04 + h / 2), 'bleu', .003, 1, 1)
    p.boite((w - 2 * e, d - 2 * e, .014), (0, 0, .052), 'bois_clair', 0, 1, 0); p.boite((w + .02, d + .02, .055), (0, 0, .0275), 'vieux_bois', .006, 2, 0)
    for z in (.165, .285): [p.boite((w - .004, .002, .003), (0, k * (d / 2 + .0002), z), 'noir', 0) for k in (-1, 1)]
    q = o.mobile('couvercle', (0, -d / 2 + .004, .402), 'X', 82); q.boite((w + .03, d + .03, .026), (0, 0, .417), 'bleu', .006, 2, 0); q.boite((w - .05, d - .05, .014), (0, 0, .398), 'bois_clair', .002, 1, 0)
    for x in (-.27, .27): q.boite((.040, d + .036, .0035), (x, 0, .4315), 'laiton', .001); q.boite((.040, .0035, .045), (x, d / 2 + .0165, .409), 'laiton', .001); p.boite((.040, .0035, .15), (x, d / 2 + .0015, .325), 'laiton', .001); p.vis([(x + s, d / 2 + .0040, z) for s in (-.012, .012) for z in (.27, .375)], 'laiton', .0035)
    p.boite((.070, .004, .085), (0, d / 2 + .0018, .345), 'laiton', .001); p.cyl(.008, .003, (0, d / 2 + .0045, .335), 'noir', 12, 'Y'); q.boite((.034, .005, .075), (0, d / 2 + .0180, .393), 'laiton', .0015)
    for k in (-1, 1):
        p.boite((.022, .20, .032), (k * (w / 2 + .010), 0, .29), 'vieux_bois', .004, 2, 1); p.lisse([(k * (w / 2 + .012), -.075, .275), (k * (w / 2 + .026), -.066, .20), (k * (w / 2 + .030), 0, .175), (k * (w / 2 + .026), .066, .20), (k * (w / 2 + .012), .075, .275)], .0085, 'corde', 8, 5)


@fiche('banc_ponton', 'Banc en planches de ponton', (1.10, .45, .34), 13, 44, MER, 'commun', ('plages', 'falaises', 'delta'), 'bois_peint', ['bois_peint', 'vieux_bois', 'bois_clair'], seat=True, surface=True)
def _(p, o):
    g = p.rnd
    for i in range(3): p.boite((1.10 - g.uniform(0, .014), .104, .032), (g.uniform(-.004, .004), -.112 + .112 * i, .434 + g.uniform(-.0015, .0015)), 'bois_peint', .005, 2, 0)
    for k in (-1, 1):
        for y in (-.115, .115): p.boite((.055, .062, .40), (k * .43, y, .20), 'bois_peint', .005, 2, 2)
        p.boite((.040, .32, .070), (k * .43, 0, .383), 'bois_peint', .005, 2, 1); p.boite((.036, .20, .050), (k * .43, 0, .13), 'bois_peint', .004, 1, 1); p.vis([(k * .43 + s, y, .4505) for s in (-.013, .013) for y in (-.112, 0, .112)], 'rouille', .0050, 'Z', .003)
    p.boite((.82, .040, .050), (0, 0, .13), 'bois_peint', .004, 2, 0)
    for k in (-1, 1): [p.tube([(k * .33 + .013 * j, .0225 * cos(a) * 1.05, .13 + .0275 * sin(a) * 1.12) for a in (2 * pi * i / 10 for i in range(10))], .0062, 'corde', 5, ferme=True) for j in range(4)]


@fiche('lampe_corde', 'Lampe à pied de corde', (.28, .44, .28), 2.1, 34, MER, 'commun', ('plages', 'falaises', 'delta'), 'creme_tissu', ['creme_tissu', 'toile', 'rideau', 'tissu'], light=dict(color='#ffcf98', power=.9))
def _(p, o):
    p.cyl(.074, .014, (0, 0, .007), 'vieux_bois', 28, b=.003); P = [(.066, .024), (.076, .045), (.081, .067), (.081, .089), (.076, .111), (.066, .133), (.052, .154), (.038, .173), (.027, .191), (.021, .209)]
    for r, z in P: p.tube(cercle(r - .010, (0, 0, z), 26), .0122, 'corde', 7, ferme=True)
    p.cyl(.010, .06, (0, 0, .235), 'laiton', 12); p.boule(.030, (0, 0, .295), 'lampe', 14, 10); p.nappe(lambda u, v: (*rond(.140 - .035 * v, 2 * pi * u, 0)[:2], .245 + .195 * v), 36, 2, 'creme_tissu', None, .0018)
    for r, z in ((.140, .246), (.105, .439)): p.tube(cercle(r, (0, 0, z), 36), .0030, 'corde', 6, ferme=True)
    for k in range(3): a = 2 * pi * k / 3; p.tube([(0, 0, .262), rond(.126, a, .33)], .0015, 'laiton', 5)
    p.lisse([(0, -.070, .010), (0, -.10, .004), (-.03, -.125, .003)], .0026, 'noir', 6, 5); l = o.allume(); l.nappe(lambda u, v: (*rond(.1409 - .035 * v, 2 * pi * u, 0)[:2], .249 + .187 * v), 36, 2, 'abat_jour')


@fiche('miroir_corde', 'Miroir cerclé de corde', (.44, .60, .04), 2.3, 28, MER, 'commun', ('plages', 'falaises', 'delta'), 'corde', ['corde', 'jute', 'creme_tissu'], wall=True)
def _(p, o):
    p.cyl(.200, .012, (0, -.012, .22), 'vieux_bois', 48, 'Y', b=.002); p.cyl(.182, .003, (0, -.0045, .22), 'miroir', 48, 'Y')
    for s in (0, pi): n = 132; p.tube([(-(.197 + .0088 * cos(a * 22 + s)) * cos(a), .004 + .0088 * sin(a * 22 + s), .22 + (.197 + .0088 * cos(a * 22 + s)) * sin(a)) for a in (2 * pi * i / n for i in range(n))], .0100, 'corde', 5, ferme=True)
    p.lisse([(-.165, .0, .345), (-.09, -.004, .46), (0, -.008, .575), (.09, -.004, .46), (.165, 0, .345)], .0062, 'corde', 7, 5); p.cyl(.011, .034, (0, -.002, .582), 'laiton', 14, 'Y', b=.003)


@fiche('etagere_rame', 'Étagères suspendues à une rame', (1.00, .62, .20), 5.4, 48, MER, 'peu commun', ('plages', 'falaises', 'delta'), 'bois_peint', ['bois_peint', 'vieux_bois', 'bois_clair', 'bleu'], wall=True, surface=True)
def _(p, o):
    p.lisse([(-.30, -.07, .575), (.36, -.07, .575)], .0150, 'bois_clair', 12, 1); p.loft([[(x, -.07 + a * e, .575 + b * h) for a, b in ((-1, -.2), (-.6, -1), (.6, -1), (1, -.2), (1, .2), (.6, 1), (-.6, 1), (-1, .2))] for x, e, h in ((-.27, .014, .015), (-.33, .012, .034), (-.40, .009, .043), (-.48, .007, .043), (-.50, .005, .036))], 'bleu', True, True)
    p.boite((.030, .034, .100), (.372, -.07, .575), 'bois_clair', .008, 2, 2); p.cyl(.0165, .07, (-.215, -.07, .575), 'blanc', 14, 'X')
    for z in (.024, .285): p.boite((.78, .185, .020), (0, 0, z), 'bois_peint', .004, 2, 0)
    for k in (-1, 1):
        x = k * .33
        for y in (-.075, .075): p.tube([(x, -.07 + .012 * (1 if y > 0 else -1), .560), (x, y, .285), (x, y, .008)], .0050, 'corde', 6); [p.boule(.0115, (x, y, z), 'corde', 8, 6) for z in (.0085, .272)]
        [p.tube([(x + .010 * j, -.07 + .0195 * cos(a), .575 + .0195 * sin(a)) for a in (2 * pi * i / 10 for i in range(10))], .0050, 'corde', 5, ferme=True) for j in (-1, 0, 1)]
        p.boite((.022, .030, .044), (k * .245, -.082, .590), 'laiton', .003)


if __name__ == '__main__': construit('horizons', 'Horizons')
