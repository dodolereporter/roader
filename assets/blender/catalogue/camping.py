"""Famille camping : sièges pliants, abris, feu et lumière du dehors."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *
from formes import _sous

TOILES = ['toile', 'velours_vert', 'orange_tissu', 'rideau', 'tissu', 'carreaux']


def toile(p, f, nu, nv, m, ep=.003, rect=None): p.nappe(f, nu, nv, m, rect, ep, m if rect else None)


@fiche('chaise_pliante', 'Chaise pliante de camping', (.56, .86, .60), 3.2, 24, 'camping', 'commun', ('montagne', 'plages', 'bocage'), 'toile', TOILES, seat=True, verbe=('Déplier la chaise', 'Plier la chaise'), inverse=True, deplie=True)
def _(p, o):
    for k in (-1, 1):
        x = k * .245; p.lisse([(x, .26, .01), (x, .02, .30), (x, -.20, .57), (x, -.235, .62)], .0105, 'alu', 10, 4); p.lisse([(x + k * .018, -.25, .01), (x + k * .018, -.03, .30), (x + k * .018, .19, .555), (x + k * .018, .220, .590)], .0105, 'alu', 10, 4); p.lisse([(x, -.12, .43), (x, -.20, .62), (x, -.275, .85)], .0105, 'alu', 10, 4); p.cyl(.013, .022, (x, -.275, .853), 'noir', 12)
        p.cyl(.009, .034, (x + k * .009, -.008, .325), 'acier', 12, 'X'); [p.cyl(.014, .03, (x + k * d, y, .012), 'caoutchouc', 12) for d, y in ((0, .262), (.018, -.252))]
        p.lisse([(x + k * .018, .235, .590), (x + k * .018, .06, .600), (x + k * .018, -.18, .600)], .0085, 'alu', 8, 3); p.boite((.038, .30, .018), (x + k * .018, .085, .612), 'bois_clair', .007, 3, 1)
        p.lisse([(x, .20, .415), (x, -.18, .385)], .0095, 'alu', 8, 1)
    p.lisse([(-.245, .20, .415), (.245, .20, .415)], .0095, 'alu', 8, 1); p.lisse([(-.262, -.240, .03), (.262, -.240, .03)], .008, 'alu', 8, 1); p.lisse([(-.245, .26, .03), (.245, .26, .03)], .008, 'alu', 8, 1)
    toile(p, lambda u, v: ((u - .5) * .498, .212 - .40 * (1 - v), .425 - .032 * (1 - v) - .030 * sin(pi * u) * (.4 + sin(pi * v))), 16, 14, 'toile', .004)
    dos = lambda u, v: ((.5 - u) * .505, -.168 - .108 * v - .026 * sin(pi * u) * (.5 + .5 * sin(pi * v)), .47 + .37 * v); toile(p, dos, 16, 14, 'toile', .004)
    dec = lambda u, v: tuple(Vector(dos(.22 + .56 * u, .16 + .70 * v)) + Vector((0, .0016, 0))); p.nappe(dec, 14, 12, 'imprime_tissu', _sous('coussin', .1, .13, .9, .87))
    q = o.ouvert((.56, .095, .98))
    for k in (-1, 1):
        x = k * .245
        for d, z, a, b in ((0, .022, -.48, .40), (k * .018, .040, -.42, .44), (0, .058, -.10, .48)): q.tube([(x + d, a, z), (x + d, b, z)], .0105, 'alu', 10)
        q.boite((.038, .30, .018), (x + k * .018, .10, .078), 'bois_clair', .007, 3, 1)
    for y, z in ((-.47, .022), (.39, .022), (.42, .040)): q.tube([(-.245, y, z), (.245, y, z)], .0085, 'alu', 8)
    toile(q, lambda u, v: ((u - .5) * .50, .08 + .39 * v, .070 + .006 * sin(u * 9) * sin(v * 7)), 14, 12, 'toile', .004); toile(q, lambda u, v: ((u - .5) * .50, -.34 + .40 * v, .052 + .006 * sin(u * 8 + 1) * sin(v * 6)), 14, 12, 'toile', .004)


@fiche('fauteuil_toile', 'Fauteuil de réalisateur', (.60, .88, .46), 4.2, 34, 'camping', 'commun', ('mediterranee', 'plages', 'delta'), 'orange_tissu', TOILES, seat=True)
def _(p, o):
    for k in (-1, 1):
        x = k * .275; p.boite((.028, .42, .028), (x, 0, .014), 'bois_clair', .005, 2, 1); p.boite((.050, .44, .020), (x, 0, .625), 'bois_clair', .007, 3, 1); [p.boite((.026, .026, .18), (x, y, .535), 'bois_clair', .004, 2, 2) for y in (-.17, .16)]; p.boite((.026, .40, .032), (x, 0, .445), 'bois_clair', .004, 2, 1); p.boite((.024, .034, .30), (x, -.17, .755), 'bois_clair', .005, 2, 2); p.cyl(.006, .034, (x, -.17, .66), 'laiton', 10, 'X')
    for y in (-.13, .13):
        for k in (-1, 1):
            with p.en(T(0, y + k * .014, .235), R('Y', k * 53)): p.boite((.024, .022, .68), (0, 0, 0), 'bois_clair', .004, 2, 2)
        p.cyl(.008, .06, (0, y, .235), 'laiton', 12, 'Y')
    toile(p, lambda u, v: ((u - .5) * .55, (v - .5) * .40, .458 - .040 * sin(pi * u)), 18, 8, 'orange_tissu', .004); toile(p, lambda u, v: ((.5 - u) * .575, -.150 - .034 * sin(pi * u) , .715 + .165 * v), 18, 6, 'orange_tissu', .004)
    for k in (-1, 1): toile(p, lambda u, v: (k * .275 + .022 * cos(2 * pi * u), -.17 + .024 * sin(2 * pi * u), .715 + .165 * v), 16, 2, 'orange_tissu', .002); p.couture([(k * .262, -.1500, .72), (k * .262, -.1500, .875)], 'creme_tissu')


@fiche('transat', 'Transat rayé', (.58, .92, 1.05), 5, 32, 'marin', 'commun', ('plages', 'mediterranee', 'falaises'), 'rideau', TOILES, seat=True)
def _(p, o):
    for k in (-1, 1):
        x = k * .262
        with p.en(T(x, 0, 0)): p.tube([(0, .50, .06), (0, -.44, .90)], .0175, 'bois_clair', 8); p.tube([(k * .024, .40, .30), (k * .024, -.52, .02)], .0165, 'bois_clair', 8); p.tube([(-k * .022, -.36, .06), (-k * .022, -.20, .68)], .0125, 'bois_clair', 8); [p.cyl(.008, .05, (0, y, z), 'laiton', 12, 'X') for y, z in ((.0, .165), (-.18, .665))]
    for y, z in ((.50, .06), (-.44, .90), (.40, .30), (-.52, .02), (-.36, .06)): p.tube([(-.285, y, z), (.285, y, z)], .0135, 'bois_clair', 12)
    def f(u, v): c = Vector((0, .40, .315)).lerp(Vector((0, -.44, .915)), v); s = 4 * v * (1 - v); return ((u - .5) * .475, c.y - .055 * s * .6, c.z - .190 * s * (1 - .25 * v))
    toile(p, f, 21, 24, lambda u, v: ('rideau', 'creme_tissu', 'creme_tissu')[int(u * 21) % 3] if .14 < u < .86 else 'rideau', .003)


@fiche('table_pliante', 'Table de camping à lattes', (.80, .56, .60), 5.5, 34, 'camping', 'commun', ('montagne', 'plages', 'bocage'), 'bois_clair', ['bois_clair', 'noyer', 'alu', 'vert'], surface=True, verbe=('Déplier la table', 'Plier la table'), inverse=True, deplie=True)
def _(p, o):
    for i in range(10): p.boite((.074, .60, .014), (-.363 + .0807 * i, 0, .552), 'bois_clair', .004, 2, 1)
    for y in (-.24, .24): p.boite((.78, .022, .022), (0, y, .533), 'alu', .003)
    for k in (-1, 1):
        y = k * .225
        for s in (-1, 1): p.lisse([(s * .33, y + .008 * s, .528), (-s * .33, y + .008 * s, .015)], .0100, 'alu', 10, 1); p.cyl(.0145, .03, (-s * .328, y + .008 * s, .015), 'caoutchouc', 12)
        p.cyl(.009, .04, (0, y, .272), 'acier', 12, 'Y')
    for x in (-.31, .31): p.tube([(x, -.225, .035), (x, .225, .035)], .008, 'alu', 8)
    q = o.ouvert((.84, .14, .16))
    for i in range(10): a, b = i % 5, i // 5; q.boite((.60, .060, .014), (0, (-.034 if b else .034), .012 + .0165 * a), 'bois_clair', .004, 2, 0)
    for i in range(4): q.tube([(-.41, -.045 + .030 * i, .104 + .010 * (i % 2)), (.41, -.045 + .030 * i, .104 + .010 * (i % 2))], .010, 'alu', 10)
    for x in (-.20, .20): q.tube([(x, y, .0655 + z) for y, z in arrondi(.136, .122, .022, 5)], .0045, 'cuir', 6, ferme=True)


@fiche('auvent', 'Auvent de toile et mâts', (2.6, 2.15, 2.1), 11, 75, 'camping', 'commun', ('plages', 'mediterranee', 'steppe', 'plaine'), 'creme_tissu', TOILES, abri=True)
def _(p, o):
    """Le bord arrière (Y négatif) s'accroche au toit du véhicule ; deux mâts et leurs haubans devant."""
    def f(u, v):
        x = (u - .5) * 2.35; y = -1.05 + 1.80 * v; s = sin(pi * u) * sin(pi * v); c = abs(2 * u - 1); return (x * (1 - .05 * sin(pi * v)), y - .06 * (1 - c * c) * v ** 6 * 1.6, 2.13 - .34 * v - .10 * s + .012 * sin(u * 19) * sin(v * 5))
    toile(p, f, 28, 20, lambda u, v: 'creme_tissu' if .05 < v < .93 else 'orange_tissu', .004)
    p.nappe(lambda u, v: tuple(Vector(f(1 - u, 1)) + Vector((0, .004, -.11 * (1 - v) * (.55 + .45 * abs(cos(pi * u * 9))))))[:3], 72, 3, 'orange_tissu', None, .002); p.tube([f(i / 24, 0) for i in range(25)], .009, 'alu', 8)
    for k in (-1, 1):
        a = Vector(f(0 if k < 0 else 1, 1)); p.tube([a + Vector((0, 0, .03)), Vector((a.x + k * .02, a.y + .02, .95)), Vector((a.x + k * .02, a.y + .02, 0))], [.0105, .0125, .0125], 'bois_clair', 12); p.cyl(.017, .06, (a.x + k * .02, a.y + .02, .98), 'laiton', 14); p.cyl(.006, .05, tuple(a + Vector((0, 0, .04))), 'acier', 8)
        for e in (Vector((k * 1.28, 1.0, .02)), ): p.tube([a + Vector((0, 0, .025)), e], .0022, 'corde', 5); p.boite((.022, .010, .05), tuple(a.lerp(e, .55)), 'bois_clair', .002); p.lisse([e + Vector((-.01 * k, -.01, .02)), e + Vector((0, 0, .055)), e + Vector((.012 * k, .015, -.02))], .005, 'acier', 7, 3)


@fiche('parasol', 'Parasol à franges', (1.90, 2.20, 1.90), 7, 46, 'marin', 'commun', ('plages', 'mediterranee', 'dunes', 'saline'), 'rideau', TOILES, abri=True, verbe=('Ouvrir le parasol', 'Fermer le parasol'), inverse=True)
def _(p, o):
    n = 8
    def mat_(q): q.tour([(0, 0), (.21, 0), (.22, .008), (.215, .035), (.07, .06), (.032, .07), (.030, .22), (0, .22)], 'fonte', 36); q.tube([(0, 0, .1), (0, 0, 2.14)], .019, 'bois_clair', 16); q.tour([(0, 2.13), (.020, 2.13), (.026, 2.145), (.020, 2.165), (.010, 2.18), (.012, 2.19), (0, 2.20)], 'laiton', 16); q.cyl(.027, .06, (0, 0, 1.16), 'laiton', 16, b=.004); q.boule(.012, (.040, 0, .19), 'noir', 10, 8)
    mat_(p)
    def f(u, v):
        a = 2 * pi * u; s = abs(sin(a * n / 2)); r = .94 * v * (1 - .055 * s * v); return (r * cos(a), r * sin(a), 2.12 - .46 * v ** 1.35 - .040 * s * v)
    toile(p, f, n * 10, 12, lambda u, v: 'rideau' if int(u * n * 2 + .5) % 2 else 'creme_tissu', .002)
    p.nappe(lambda u, v: tuple(Vector(f(u, 1)) + Vector((0, 0, -.075 * (1 - v) * (.7 + .3 * abs(cos(pi * u * 48))) - .001))), 192, 2, 'creme_tissu', None, .0015)
    for i in range(n): a = 2 * pi * i / n; p.tube([Vector(f(i / n, v)) - Vector((0, 0, .009)) for v in (j / 8 for j in range(1, 9))], .0045, 'bois_clair', 6); p.tube([(.03 * cos(a), .03 * sin(a), 1.62), Vector(f(i / n, .52)) - Vector((0, 0, .012))], .0045, 'bois_clair', 6)
    p.cyl(.033, .05, (0, 0, 1.62), 'bois_clair', 18, b=.005); q = o.ouvert((.44, 2.20, .44)); mat_(q)
    q.nappe(lambda u, v: ((.0165 + .0755 * v ** .8) * (1 + .22 * cos(2 * pi * u * n)) * cos(2 * pi * u), (.0165 + .0755 * v ** .8) * (1 + .22 * cos(2 * pi * u * n)) * sin(2 * pi * u), 2.12 - .96 * v), n * 10, 12, lambda u, v: 'rideau' if int(u * n * 2 + .5) % 2 else 'creme_tissu', None, .002); q.tube([(.085 * cos(a), .085 * sin(a), 1.42) for a in (2 * pi * i / 30 for i in range(30))], .008, 'orange_tissu', 6, ferme=True)


def _tapis(p):
    """Le motif kilim tourné d'un quart : U de l'imprimé suit la largeur du tapis."""
    u0, v0, u1, v1 = IMP['kilim']; nu, nv = 24, 16; f = lambda u, v: ((u - .5) * 2.0, (v - .5) * 1.35, .0045 + .0050 * abs(sin(u * 5 + v * 9) * sin(v * 6 + 1)) * (abs(u - .5) + abs(v - .5)))
    V = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; ix = lambda i, j: j * (nu + 1) + i; uv = lambda i, j: (u0 + (u1 - u0) * (1 - j / nv), v0 + (v1 - v0) * i / nu); q = [(i, j) for j in range(nv) for i in range(nu)]
    p.brut(V, [[ix(i, j), ix(i + 1, j), ix(i + 1, j + 1), ix(i, j + 1)] for i, j in q], 'imprime_tissu', [[uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)] for i, j in q]); p.boite((1.995, 1.345, .003), (0, 0, .0015), 'jute', 0)


@fiche('tapis_exterieur', 'Tapis d’auvent', (2.0, .010, 1.35), 3.4, 30, 'camping', 'commun', ('steppe', 'plages', 'bocage'), None, None)
def _(p, o): _tapis(p)


@fiche('lanterne_tempete', 'Lanterne tempête', (.17, .34, .15), 1.1, 22, 'camping', 'commun', ('falaises', 'delta', 'montagne'), 'vert', ['vert', 'rouge', 'ocre', 'bleu', 'laiton', 'noir'], light=dict(color='#ffb15c', power=1))
def _(p, o):
    p.tour([(0, 0), (.066, 0), (.071, .004), (.072, .032), (.066, .042), (.034, .052), (.032, .062), (0, .062)], 'vert', 36); p.cyl(.010, .012, (.045, .02, .052), 'laiton', 14, b=.002); p.tour([(0, .060), (.026, .060), (.030, .066), (.030, .078), (.020, .086), (.010, .092), (0, .092)], 'laiton', 28)
    p.tour([(.029, .078), (.044, .100), (.049, .122), (.046, .146), (.034, .172), (.030, .178)], 'verre', 32); p.tour([(.031, .176), (.036, .180), (.036, .190), (.030, .196), (.030, .214), (.042, .222), (.043, .228), (.032, .240), (.012, .250), (0, .251)], 'vert', 32); [p.boite((.010, .004, .010), (.0305 * cos(a), .0305 * sin(a), .205), 'noir', 0) for a in (0, pi)]
    for k in (-1, 1): p.lisse([(k * .055, 0, .036), (k * .076, 0, .055), (k * .079, 0, .12), (k * .074, 0, .185), (k * .056, 0, .214), (k * .034, 0, .216)], .0062, 'vert', 10, 5)
    for z in (.108, .142): p.tube(cercle(.0525, (0, 0, z), 28), .0013, 'acier', 5, ferme=True)
    for a in (pi / 4, 3 * pi / 4): p.lisse([(.031 * cos(a) * s, .031 * sin(a) * s, z) for s, z in ((1, .08), (1.7, .108), (1.7, .142), (1.05, .178))], .0013, 'acier', 5, 3); p.lisse([(-.031 * cos(a) * s, -.031 * sin(a) * s, z) for s, z in ((1, .08), (1.7, .108), (1.7, .142), (1.05, .178))], .0013, 'acier', 5, 3)
    p.lisse([(-.079, 0, .165), (-.076, .01, .25), (-.045, .015, .315), (0, .016, .334), (.045, .015, .315), (.076, .01, .25), (.079, 0, .165)], .0021, 'acier', 6, 6); p.cyl(.0065, .05, (0, .016, .334), 'bois', 12, 'X', b=.001); p.boite((.012, .004, .010), (0, 0, .096), 'corde', 0); l = o.allume(); flamme(l, (0, 0, .098), .0095, .044, 'flamme', 12)


@fiche('brasero', 'Brasero de tôle', (.56, .46, .56), 12, 48, 'camping', 'peu commun', ('steppe', 'toundra', 'plages', 'montagne'), 'rouille', ['rouille', 'fonte', 'noir'], light=dict(color='#ff8a35', power=1.5), chauffe=2)
def _(p, o):
    p.tour([(0, .16), (.10, .165), (.19, .205), (.255, .29), (.275, .38), (.280, .40), (.270, .40), (.262, .385), (.24, .29), (.18, .215), (.09, .175), (0, .17)], 'rouille', 48); p.tube(cercle(.276, (0, 0, .398), 48), .0085, 'rouille', 8, ferme=True)
    for i in range(3): a = 2 * pi * i / 3 + pi / 6; f = lambda r, z: (r * cos(a), r * sin(a), z); p.lisse([f(.17, .21), f(.20, .13), f(.235, .02), f(.245, 0)], .012, 'rouille', 8, 4)
    for k in (-1, 1): p.lisse([(k * .262, -.055, .36), (k * .278, -.045, .43), (k * .278, 0, .455), (k * .278, .045, .43), (k * .262, .055, .36)], .0065, 'rouille', 8, 4)
    r = p.rnd; [p.boule(r.uniform(.014, .030), (r.uniform(-.13, .13), r.uniform(-.13, .13), .215 + r.random() * .02), 'noir', 7, 5, (1, .8, .7)) for _ in range(34)]
    for i in range(6): a = i * 1.05; p.tube([(.17 * cos(a), .17 * sin(a), .255), (-.035 * cos(a + .5), -.035 * sin(a + .5), .315 + .014 * i)], [.024, .021], ('vieux_bois', 'noir')[i % 3 == 0], 11)
    l = o.allume(); [flamme(l, (.085 * q * cos(a), .085 * q * sin(a), .245), .030 - .006 * q, .30 - .13 * q + .05 * (i % 3), seg=10) for i, (a, q) in enumerate((j * 2.4, (j / 11) ** .5 * 1.3) for j in range(11))]; [l.boule(r.uniform(.013, .024), (r.uniform(-.14, .14), r.uniform(-.14, .14), .238), 'braise', 7, 5) for _ in range(26)]


@fiche('glaciere', 'Glacière métallique', (.56, .42, .36), 7.5, 44, 'camping', 'commun', ('plages', 'plaine', 'saline', 'mediterranee'), 'vert', ['vert', 'rouge', 'bleu', 'creme', 'alu', 'ocre'], surface=True, seat=True, verbe=('Ouvrir la glacière', 'Fermer la glacière'))
def _(p, o):
    w, d = .52, .335; p.loft([anneau(w, d, .03, 0), anneau(w, d, .03, .315)], 'vert', True); p.loft([anneau(w, d, .03, .315), anneau(w - .05, d - .05, .025, .318), anneau(w - .06, d - .06, .025, .05)], 'blanc', haut=True); p.loft([anneau(w + .004, d + .004, .031, .270), anneau(w + .004, d + .004, .031, .300)], 'chrome')
    c = o.contenu('boissons'); [c.boule(.028 + .008 * p.rnd.random(), (p.rnd.uniform(-.18, .18), p.rnd.uniform(-.09, .09), .085 + .03 * p.rnd.random()), 'verre', 7, 5) for _ in range(20)]; [c.tourne((x, y, .055), .028, [(0, 0), (1, 0), (1, .11), (.4, .15), (.4, .185), (0, .185)], m, 18) for x, y, m in ((-.12, .03, 'verre_teinte'), (-.03, -.05, 'cuir'), (.08, .04, 'verre_teinte'), (.15, -.04, 'fruit'))]
    q = o.mobile('couvercle', (0, -d / 2 - .004, .325), 'X', 100); q.loft([anneau(w + .012, d + .012, .034, .318), anneau(w + .012, d + .012, .034, .356), anneau(w - .01, d - .01, .03, .372), anneau(w - .06, d - .06, .03, .374)], 'vert', True, True); q.boite((.05, .012, .06), (0, d / 2 + .010, .325), 'chrome', .004); q.loft([anneau(w + .014, d + .014, .035, .322), anneau(w + .014, d + .014, .035, .334)], 'chrome')
    p.disque(.075, (0, d / 2 + .0012, .145), 'pastille', 'imprime_email')
    for k in (-1, 1): p.boite((.008, .08, .05), (k * (w / 2 + .003), 0, .245), 'chrome', .002)
    p.lisse([(-.272, 0, .24), (-.274, .0, .33), (-.268, 0, .405), (-.24, 0, .418), (.24, 0, .418), (.268, 0, .405), (.274, 0, .33), (.272, 0, .24)], .0052, 'chrome', 8, 4); p.cyl(.0125, .14, (0, 0, .418), 'bois_clair', 16, 'X', b=.003); p.cyl(.012, .02, (.18, d / 2 + .006, .035), 'chrome', 14, 'Y', b=.003)


@fiche('hamac', 'Hamac sur piètement', (2.60, 1.05, .95), 13, 70, 'voyageur', 'peu commun', ('plages', 'delta', 'mediterranee'), 'tissu', TOILES, seat=True, couchage=True)
def _(p, o):
    for k in (-1, 1):
        p.lisse([(0, 0, .045), (k * .75, 0, .05), (k * 1.05, 0, .28), (k * 1.27, 0, 1.01)], .024, 'bois_clair', 12, 6); p.lisse([(k * .72, -.45, .02), (k * .72, .45, .02)], .022, 'bois_clair', 12, 2); p.cyl(.030, .05, (k * .72, 0, .045), 'laiton', 16, 'X', b=.004); p.tube(cercle(.022, (k * 1.245, 0, .955), 18, 'xz'), .004, 'acier', 8, ferme=True)
        for i in range(13): y = -.33 + .055 * i; p.tube([(k * 1.225, 0, .955), (k * .849, y * 1.0, .650 - .13 * (1 - (y / .36) ** 2) + .02)], .0022, 'corde', 4)
    def f(u, v): x = (u - .5) * 1.70; y = (v - .5) * .92; c = 4 * u * (1 - u); w = y * (.78 + .22 * c); return (x, w, .668 - .36 * c ** .9 - .13 * (1 - (2 * v - 1) ** 2) + .006 * sin(v * 60) * (1 - c * .7))
    toile(p, f, 40, 27, lambda u, v: ('tissu', 'orange_tissu', 'tissu', 'velours_vert', 'tissu', 'rideau', 'tissu', 'velours_vert', 'tissu')[min(8, int(v * 9))], .005)
    for s in (0, 1): [p.lisse([f(i / 40, s), tuple(Vector(f(i / 40, s)) + Vector((.004, (.012 if s else -.012), -.045))), tuple(Vector(f(i / 40, s)) + Vector((0, (.008 if s else -.008), -.085)))], .0024, 'tissu', 4, 2) for i in range(1, 40)]


@fiche('marmite_trepied', 'Marmite sur trépied', (.74, 1.05, .70), 7, 36, 'camping', 'peu commun', ('steppe', 'foret', 'toundra', 'bocage'), 'fonte', ['fonte', 'cuivre', 'rouge'])
def _(p, o):
    for i in range(3): a = pi / 2 + 2 * pi * i / 3; p.lisse([(-.012 * cos(a), -.012 * sin(a), 1.045), (.37 * cos(a), .37 * sin(a), 0)], .0095, 'fonte', 8, 1)
    p.tube(cercle(.022, (0, 0, 1.00), 18), .005, 'fonte', 7, ferme=True); p.chaine((0, 0, .99), (0, 0, .60), 'fonte', .032, .0032); p.lisse([(0, 0, .60), (.012, 0, .585), (0, 0, .570), (-.012, 0, .578)], .004, 'fonte', 7, 4)
    p.tour([(0, .22), (.07, .222), (.13, .26), (.155, .32), (.148, .385), (.135, .405), (.148, .415), (.146, .421), (.128, .412), (.140, .32), (.115, .265), (0, .235)], 'fonte', 40); p.lisse([(-.146, 0, .40), (-.150, 0, .47), (-.09, 0, .555), (0, 0, .580), (.09, 0, .555), (.150, 0, .47), (.146, 0, .40)], .0050, 'fonte', 8, 5)
    p.tour([(0, .39), (.136, .39)], 'fruit', 36); r = p.rnd; [p.boule(.014, (r.uniform(-.09, .09), r.uniform(-.09, .09), .392), ('fruit', 'feuille_claire', 'savon')[i % 3], 7, 5) for i in range(16)]; p.lisse([(.02, .03, .37), (.07, .06, .46), (.115, .10, .54)], [.007] * 6 + [.009], 'bois_clair', 8, 3)


@fiche('sac_dos', 'Sac à dos de randonnée', (.38, .64, .30), 3, 42, 'voyageur', 'commun', ('haute', 'montagne', 'volcan'), 'toile', ['toile', 'orange_tissu', 'velours_vert', 'cuir', 'bleu'])
def _(p, o):
    def bloc(w, d, h, c, m, n=16, bombe=.10):
        def f(u, v): a = 2 * pi * u; e = .36; cx, sy = cos(a), sin(a); t = pi * v; r = max(0, sin(t)) ** .28; X = abs(cx) ** e * (1 if cx > 0 else -1); Y = abs(sy) ** e * (1 if sy > 0 else -1); q = 1 + bombe * sin(t) * .5 + .012 * sin(a * 5 + v * 9); return (c[0] + w / 2 * X * r * q * .93, c[1] + d / 2 * Y * r * q * .93, c[2] + h / 2 - h / 2 * (abs(cos(t)) ** .8) * (1 if cos(t) > 0 else -1))
        p.nappe(f, n * 3, n, m)
    bloc(.31, .19, .50, (0, -.02, 0.0), 'toile', 20); bloc(.34, .22, .13, (0, -.015, .445), 'toile', 14); bloc(.23, .08, .22, (0, .095, .07), 'toile', 12); [bloc(.07, .13, .20, (k * .165, 0, .07), 'toile', 10) for k in (-1, 1)]
    p.nappe(lambda u, v: ((.5 - u) * .24, .1375 - .010 * (2 * u - 1) ** 2 + .004 * sin(pi * v), .19 + .115 * v), 10, 6, 'cuir', None, .004)
    for x in (-.075, .075): p.boite((.020, .004, .30), (x, .124, .375), 'cuir', .0015); p.boite((.026, .008, .022), (x, .1430, .195), 'laiton', .003); p.lisse([(x, .1395, .245), (x, .1435, .19), (x, .1375, .13)], .006, 'cuir', 6, 3)
    p.nappe(lambda u, v: (.19 * (2 * u - 1), -.02 + .070 * cos(2 * pi * v) * (1 + .08 * sin(u * 30)), .598 - .042 * sin(2 * pi * v)), 20, 22, 'laine'); [p.tube([(x, -.02 + .073 * cos(a), .598 + .045 * sin(a)) for a in (2 * pi * i / 22 for i in range(22))], .0042, 'cuir', 6, ferme=True) for x in (-.09, .09)]
    # bouts du tapis : fermés jusqu'au bord, et l'enroulement en spirale par-dessus
    for k, b in ((-1, .070), (1, .0645)):
        with p.en(T(k * .1845, -.02, .598) @ Matrix.Diagonal((1, 1, .0409 / (b - .0015), 1))): p.cyl(b - .0015, .004, (0, 0, 0), 'cuir', 22, 'X')
        p.tube([(k * .1876, -.02 + (b - .003) * q * cos(a), .598 + .039 * q * sin(a)) for q, a in ((.10 + .84 * i / 38, 2 * pi * 3.5 * i / 38) for i in range(39))], .0046, 'laine', 4)
    for k in (-1, 1): p.nappe(lambda u, v: (k * .085 + (u - .5) * .055, -.106 - .068 * sin(pi * v) ** .8, .10 + .36 * v), 3, 12, 'toile', None, .010)
    p.lisse([(-.03, -.11, .50), (-.02, -.135, .535), (.02, -.135, .535), (.03, -.11, .50)], .006, 'cuir', 7, 4); p.disque(.028, (0, .1420, .27), 'pastille', 'imprime_tissu', 24)


@fiche('gourde', 'Gourde et quart en alu', (.20, .25, .10), .5, 10, 'camping', 'commun', ('haute', 'canyon', 'dunes'), 'olive', ['olive', 'rouge', 'bleu', 'alu', 'ocre'], lot=True)
def _(p, o):
    with p.en(T(-.045, 0, 0)): p.tour([(0, 0), (.036, 0), (.041, .005), (.042, .15), (.036, .175), (.019, .192), (.018, .205), (0, .205)], 'olive', 32); p.tour([(0, .203), (.021, .203), (.022, .206), (.022, .228), (.018, .232), (0, .232)], 'noir', 24); p.lisse([(-.020, 0, .200), (-.028, 0, .225), (0, 0, .247), (.028, 0, .225), (.020, 0, .200)], .0022, 'acier', 6, 5)
    with p.en(T(.055, .01, 0)): p.tour([(0, .002), (.034, 0), (.037, .004), (.040, .070), (.042, .072), (.040, .073), (.036, .008), (0, .006)], 'alu', 32); p.lisse([(.039, 0, .058), (.060, 0, .060), (.062, 0, .030), (.038, 0, .018)], .0026, 'alu', 6, 5)


construit('camping', 'Camping et plein air')
