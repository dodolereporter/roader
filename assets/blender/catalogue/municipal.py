"""Famille municipal : équipements du camping municipal et de la place."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

PEINT = ['vert', 'bleu', 'rouge', 'ocre', 'olive', 'creme', 'orange']
BOISERIES = ['bois_clair', 'vieux_bois', 'noyer', 'vert', 'bleu']
CAMP = ('bocage', 'foret', 'mediterranee', 'montagne', 'delta')


@fiche('borne_electrique', 'Borne électrique d’emplacement', (.26, 1.10, .22), 14, 60, 'route', 'commun', CAMP, 'vert', PEINT, energie=230)
def _(p, o):
    p.boite((.24, .20, .05), (0, 0, .025), 'pierre', .006, 2); p.boite((.17, .13, .94), (0, 0, .51), 'vert', .014, 3); p.boite((.21, .17, .030), (0, 0, .990), 'vert', .010, 2); p.boite((.17, .13, .05), (0, 0, 1.028), 'optique', .008, 2); p.boite((.23, .19, .045), (0, 0, 1.0745), 'vert', .014, 3)
    for z in (.62, .78):
        p.facade(.090, .095, .010, (0, .069, z), 'bleu', .010, .002); p.cyl(.030, .022, (0, .082, z - .004), 'bleu', 20, 'Y', b=.003); p.facade(.074, .070, .008, (0, .097, z - .002), 'bleu', .012, .002); p.cyl(.004, .078, (0, .094, z + .036), 'acier', 8, 'X')
    p.image(.055, .038, (0, .0656, .90), 'n221', 'imprime_email'); p.cyl(.016, .012, (0, .068, .50), 'laiton', 14, 'Y', b=.002); p.boite((.10, .003, .11), (0, .066, .36), 'ocre', .002); p.brut([(.030, .0680, .33), (-.030, .0680, .33), (0, .0680, .385)], [[0, 1, 2]], 'noir')


@fiche('point_eau', 'Point d’eau potable', (.62, 1.255, .62), 95, 75, 'route', 'commun', CAMP, 'pierre', None)
def _(p, o):
    p.tour([(0, .0), (.30, .0), (.31, .02), (.31, .13), (.295, .15), (.255, .15), (.245, .13), (.23, .07), (0, .06)], 'pierre', 36); p.tube(cercle(.06, (0, .10, .0655), 20), .005, 'fonte', 6, ferme=True); [p.boite((.11, .008, .006), (0, .075 + .0165 * i, .0655), 'fonte', .001) for i in range(4)]
    p.boite((.17, .17, 1.02), (0, -.12, .57), 'pierre', .014, 2); p.boite((.21, .21, .05), (0, -.12, 1.10), 'pierre', .012, 2); p.image(.105, .149, (0, -.0342, .56), 'eau', 'imprime_email')
    p.cyl(.030, .012, (0, -.032, .84), 'laiton', 20, 'Y', b=.002); p.lisse([(0, -.035, .84), (0, .02, .845), (0, .07, .835), (0, .085, .79)], .014, 'laiton', 12, 5); p.cyl(.019, .018, (0, .0855, .783), 'laiton', 16, b=.003); p.cyl(.013, .05, (0, .015, .875), 'laiton', 14); p.boite((.095, .014, .010), (0, .015, .902), 'laiton', .003); p.boite((.014, .095, .010), (0, .015, .902), 'laiton', .003)
    with p.en(T(0, -.12, 1.12)): p.tour([(0, 0), (.075, 0), (.070, .015), (.035, .028), (.032, .040), (0, .042)], 'pierre', 20); p.boule(.050, (0, 0, .085), 'pierre', 18, 12)


@fiche('evier_collectif', 'Bac à vaisselle collectif', (1.60, 1.24, .60), 85, 120, 'route', 'peu commun', CAMP, 'inox', None, surface=True, conteneur=30)
def _(p, o):
    for k in (-1, 1): [p.boite((.05, .05, .80), (k * .74, y, .40), 'acier', .003, 1, 2) for y in (-.22, .22)]; p.boite((.036, .42, .036), (k * .74, 0, .18), 'acier', .002)
    p.boite((1.46, .036, .036), (0, -.22, .18), 'acier', .002); z = .86; A = lambda w, d, r, h, c: anneau(w, d, r, h, c)
    p.boite((1.60, .024, .40), (0, -.288, 1.02), 'inox', .004)
    for k in (-1, 1): c = (k * .40, 0); p.loft([A(.80, .56, .01, z - .05, c), A(.80, .56, .01, z, c), A(.62, .42, .06, z, c), A(.60, .40, .06, z - .02, c), A(.57, .37, .07, z - .20, c), A(.10, .10, .05, z - .215, c)], 'inox', haut=True); p.loft([A(.80, .56, .01, z - .05, c)[::-1], A(.64, .44, .06, z - .05, c)[::-1], A(.60, .40, .07, z - .225, c)[::-1]], 'inox', haut=True); p.cyl(.022, .10, (c[0], 0, z - .27), 'acier', 14); p.tube([(c[0], 0, z - .31), (c[0], -.22, z - .40), (c[0], -.22, .02)], .018, 'acier', 10)
    p.tube([(-.70, -.262, 1.13), (.70, -.262, 1.13)], .012, 'cuivre', 10); [p.cyl(.018, .020, (x, -.268, 1.13), 'cuivre', 12, 'Y') for x in (-.7, 0, .7)]
    for x in (-.55, -.25, .25, .55): p.lisse([(x, -.262, 1.13), (x, -.20, 1.13), (x, -.12, 1.125), (x, -.10, 1.08)], .011, 'chrome', 10, 5); p.cyl(.010, .035, (x, -.225, 1.150), 'chrome', 10); p.boite((.060, .012, .010), (x, -.225, 1.170), 'chrome', .003)
    p.image(.085, .120, (0, -.2754, .985), 'eau', 'imprime_email')
    c = o.contenu('vaisselle'); [c.tourne((0, 0, z + .0003 + .0085 * i), .080, [(0, 0), (.55, 0), (1, .012), (1, .016), (.6, .007), (0, .006)], 'ceramique', 20) for i in range(4)]
    q = o.lointain()
    for k in (-1, 1):
        for y in (-.22, .22): q.boite((.05, .05, .82), (k * .74, y, .41), 'acier', 0)
        q.boite((.60, .40, .20), (k * .40, 0, .735), 'inox', 0); q.boite((.56, .36, .004), (k * .40, 0, .862), 'acier', 0)
    q.boite((1.60, .56, .05), (0, 0, .835), 'inox', 0); q.boite((1.60, .024, .40), (0, -.288, 1.02), 'inox', 0); q.boite((1.40, .03, .03), (0, -.262, 1.13), 'cuivre', 0); q.boite((1.46, .036, .036), (0, -.22, .18), 'acier', 0)



@fiche('panneau_camping', 'Panneau d’accueil du camping', (1.50, 2.14, .50), 38, 65, 'route', 'commun', CAMP, 'vieux_bois', BOISERIES)
def _(p, o):
    for k in (-1, 1): p.cyl(.050, 1.94, (k * .62, 0, .97), 'vieux_bois', 14, b=.006)
    p.boite((1.18, .030, .74), (0, 0, 1.24), 'bois_clair', .003, 1, 0); [p.boite((1.20, .046, .050), (0, 0, z), 'vieux_bois', .005, 1, 0) for z in (.87, 1.61)]; p.boite((1.18, .034, .32), (0, 0, 1.775), 'vieux_bois', .005, 1, 0) ; p.image(.74, .303, (0, .0178, 1.775), 'ens_camping')
    p.image(.44, .557, (-.33, .0158, 1.24), 'tarifs'); p.image(.56, .39, (.24, .0158, 1.32), 'carte'); p.boite((.56, .003, .10), (.24, .0164, 1.03), 'ocre', 0); [p.boite((.46 - .1 * i, .001, .010), (.24, .0184, 1.05 - .03 * i), 'noir', 0) for i in range(2)]
    for s in (-1, 1):
        for i in range(3):
            with p.en(T(0, s * (.045 + .078 * i), 2.090 - .046 * i), R('X', -s * 30)): p.boite((1.50, .098, .018), (0, 0, 0), 'vieux_bois', .003, 1, 0)
    [p.flanc([(-.20, 1.955), (.20, 1.955), (.02, 2.075), (-.02, 2.075)], .04, k * .62 - .02, 'vieux_bois', .003) for k in (-1, 1)]; p.boite((1.50, .04, .03), (0, 0, 2.110), 'vieux_bois', .004, 1, 0)
    q = o.lointain(); q.boite((1.18, .04, 1.08), (0, 0, 1.39), 'vieux_bois', 0); q.boite((.74, .046, .29), (0, 0, 1.775), 'creme', 0); q.boite((.42, .046, .54), (-.33, 0, 1.24), 'papier', 0); q.boite((.54, .046, .38), (.24, 0, 1.32), 'papier', 0)
    for k in (-1, 1): q.boite((.09, .09, 1.96), (k * .62, 0, .98), 'vieux_bois', 0)
    q.flanc([(-.25, 1.97), (.25, 1.97), (0, 2.12)], 1.50, -.75, 'vieux_bois', 0)



@fiche('tableau_cles', 'Tableau des clés', (.60, .66, .08), 4, 45, 'route', 'commun', CAMP, 'noyer', ['noyer', 'bois_clair', 'vert', 'rouge'], wall=True, conteneur=2)
def _(p, o):
    p.boite((.58, .014, .64), (0, -.030, .33), 'bois_clair', .002, 1, 0); [p.boite((.60, .040, .026), (0, -.018, z), 'noyer', .004, 1, 0) for z in (.013, .647)]; [p.boite((.026, .040, .62), (k * .287, -.018, .33), 'noyer', .004, 1, 2) for k in (-1, 1)]
    for j in range(4):
        z = .55 - .135 * j; p.boite((.54, .010, .034), (0, -.019, z + .012), 'noyer', .002, 1, 0)
        for i in range(5):
            x = -.20 + .10 * i; p.lisse([(x, -.016, z + .010), (x, .000, z + .008), (x, .004, z + .018)], .0022, 'laiton', 6, 3); p.boite((.026, .0012, .014), (x, -.0135, z + .020), 'ceramique', 0)
            if (i + 2 * j) % 5 == 3: continue
            p.tube(cercle(.010, (x, .0, z - .0030), 12, 'yz'), .0014, 'acier', 4, ferme=True); p.boite((.022, .006, .040), (x, 0, z - .033), ('rouge', 'bleu', 'vert', 'ocre')[j], .003); p.boite((.006, .002, .042), (x + .006, .0045, z - .034), 'acier', .0005)


@fiche('table_pingpong', 'Table de ping-pong en béton', (1.52, .92, 2.74), 420, 160, 'années 80', 'peu commun', CAMP, 'vert', PEINT, surface=True, plan=.76, jeu='pingpong')
def _(p, o):
    for y in (-.85, .85): p.boite((1.05, .20, .68), (0, y, .34), 'pierre', .02, 2); p.boite((1.20, .34, .05), (0, y, .025), 'pierre', .012, 2)
    p.boite((1.52, 2.74, .080), (0, 0, .715), 'pierre', .010, 2); p.boite((1.49, 2.71, .005), (0, 0, .757), 'vert', .001); [p.boite((.018, 2.70, .001), (x, 0, .7600), 'blanc', 0) for x in (-.733, 0, .733)]; [p.boite((1.48, .018, .001), (0, y, .7602), 'blanc', 0) for y in (-1.344, 1.344)]
    for k in (-1, 1): p.cyl(.016, .17, (k * .74, 0, .835), 'acier', 12); p.boite((.05, .07, .010), (k * .73, 0, .763), 'acier', .002)
    p.boite((1.48, .006, .008), (0, 0, .912), 'acier', .001); p.boite((1.48, .006, .008), (0, 0, .770), 'acier', .001)
    for i in range(37): p.boite((.0035, .003, .145), (-.72 + .04 * i, 0, .840), 'acier', 0)
    for j in range(4): p.boite((1.46, .003, .0035), (0, 0, .795 + .028 * j), 'acier', 0)
    q = o.lointain(); q.boite((1.52, 2.74, .08), (0, 0, .715), 'pierre', 0); q.boite((1.44, 2.66, .005), (0, 0, .757), 'vert', 0); q.boite((.03, 2.70, .002), (0, 0, .7605), 'blanc', 0); q.boite((1.52, .006, .13), (0, 0, .845), 'acier', 0)
    for y in (-.85, .85): q.boite((1.05, .20, .68), (0, y, .34), 'pierre', 0)



@fiche('barbecue_pierre', 'Barbecue maçonné', (1.20, 1.95, .76), 520, 150, 'route', 'peu commun', CAMP, 'pierre', None, chauffe=4, light=dict(color='#ff9a4a', power=1.6), surface=True)
def _(p, o):
    r = p.rnd
    def mur(x0, x1, y0, y1, z0, z1, h=.13):
        """Assises de pierres irrégulières."""
        n = max(1, round((z1 - z0) / h)); L = x1 - x0
        for j in range(n):
            z = z0 + (z1 - z0) * (j + .5) / n; m = max(1, round(L / .24)); C = [0] + [(i + (.5 if j % 2 else 0) + r.uniform(-.10, .10)) / m for i in range(1 if not j % 2 else 0, m)] + [1]
            for a, b in zip(C, C[1:]):
                if b - a > .01: k = r.uniform(-.008, .008); p.boite(((b - a) * L + .002, y1 - y0 + k, (z1 - z0) / n + .002), (x0 + L * (a + b) / 2, (y0 + y1) / 2 + k / 2, z), 'pierre', .012, 1)
    mur(-.60, -.42, -.36, .34, 0, .78); mur(.42, .60, -.36, .34, 0, .78); mur(-.43, .43, -.36, -.22, 0, 1.18); mur(-.60, -.42, -.36, .10, .78, 1.18); mur(.42, .60, -.36, .10, .78, 1.18)
    p.boite((.86, .58, .07), (0, .05, .745), 'pierre', .006); p.boite((.80, .50, .012), (0, .05, .786), 'fonte', .003); p.boite((1.20, .50, .06), (0, -.12, 1.205), 'pierre', .010, 2)
    p.loft([anneau(1.00, .44, .01, 1.23, (0, -.14)), anneau(.46, .32, .01, 1.52, (0, -.18)), anneau(.42, .30, .01, 1.86, (0, -.18))], 'pierre'); p.loft([anneau(.30, .18, .01, 1.86, (0, -.18)), anneau(.30, .18, .01, 1.60, (0, -.18))], 'noir', haut=True); p.loft([anneau(.42, .30, .01, 1.86, (0, -.18)), anneau(.30, .18, .01, 1.86, (0, -.18))], 'pierre'); p.boite((.50, .38, .05), (0, -.18, 1.925), 'pierre', .008, 2); [p.boite((.05, .05, .05), (sx * .17, -.18 + sy * .11, 1.88), 'pierre', .003) for sx in (-1, 1) for sy in (-1, 1)]
    for i in range(17): p.cyl(.004, .50, (-.40 + .05 * i, .08, .935), 'acier', 6, 'Y')
    p.tube([(-.424, -.165, .928), (.424, -.165, .928), (.424, .325, .928), (-.424, .325, .928)], .007, 'acier', 8, ferme=True); [p.boite((.03, .40, .02), (k * .413, .08, .912), 'acier', .002) for k in (-1, 1)]
    l = o.allume(); [l.boule(r.uniform(.020, .034), (r.uniform(-.28, .28), r.uniform(-.08, .20), .802), 'braise', 7, 5, (1, 1, .7)) for _ in range(26)]; [flamme(l, (-.20 + .08 * i, .06 + .05 * (-1) ** i, .80), .016, .085 + .02 * (i % 3)) for i in range(6)]


@fiche('bacs_tri', 'Bacs de tri', (1.62, 1.12, .62), 34, 60, 'route', 'commun', CAMP, 'vert', None, lot=True, conteneur=120)
def _(p, o):
    for i, (m, n) in enumerate((('vert', 'verre'), ('ocre', 'papier'), ('bleu', 'reste'))):
        x = -.54 + .54 * i; q = lambda w, d, z, e=.03: anneau(w, d, e, z, (x, 0), 4)
        p.loft([q(.40, .42, .06), q(.42, .44, .08), q(.50, .54, .94), q(.53, .57, .955), q(.53, .57, .985), q(.495, .535, .985), q(.40, .42, .10)], m, bas=True, haut=True); [p.cyl(.075, .045, (x + k * .225, -.215, .075), 'caoutchouc', 20, 'X', b=.006) for k in (-1, 1)]; p.cyl(.010, .46, (x, -.215, .075), 'acier', 8, 'X'); [p.boite((.05, .06, .062), (x + k * .15, .16, .031), 'noir', .004) for k in (-1, 1)]
        c = o.mobile('couvercle_' + n, (x, -.292, .994), 'X', 100); c.loft([q(.535, .575, .987), q(.55, .59, .990), q(.55, .59, 1.010), q(.46, .48, 1.055), q(.30, .30, 1.066)], m, bas=True, haut=True); c.poignee((x, .287, 1.000), .20, 'noir', .008, .022)
        p.cyl(.009, .40, (x, -.293, .975), 'noir', 10, 'X'); 
        with p.en(T(x, .2475, .62), R('X', -3.3)): p.boite((.19, .010, .19), (0, 0, 0), 'creme', .003); p.disque(.068, (0, .0056, 0), 'pastille', 'imprime_email', 24)
    q = o.lointain()
    for i, m in enumerate(('vert', 'ocre', 'bleu')):
        x = -.54 + .54 * i; C = lambda w, d, z: [(x + a * w / 2, b * d / 2, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; q.loft([C(.40, .42, .02), C(.53, .57, .985), C(.55, .59, .99), C(.55, .59, 1.015), C(.36, .38, 1.066)], m, bas=True, haut=True); q.boite((.18, .02, .18), (x, .245, .62), 'creme', 0); q.boite((.46, .13, .13), (x, -.215, .075), 'caoutchouc', 0)



@fiche('etendoir', 'Étendoir et linge de vacances', (1.90, 1.72, .62), 8, 30, 'route', 'commun', CAMP, 'bois_clair', ['bois_clair', 'vieux_bois', 'vert', 'blanc'])
def _(p, o):
    for k in (-1, 1): p.boite((.05, .05, 1.70), (k * .90, 0, .85), 'bois_clair', .004, 1, 2); p.boite((.06, .60, .05), (k * .90, 0, .025), 'bois_clair', .005, 1, 1); [p.tube([(k * .90, s * .24, .045), (k * .90, s * .022, .40)], .013, 'bois_clair', 8) for s in (-1, 1)]; p.boite((.05, .40, .04), (k * .90, 0, 1.70), 'bois_clair', .004, 1, 1)
    p.boite((1.76, .04, .05), (0, 0, .20), 'bois_clair', .004, 1, 0); L = [(y, [(-.90, y, 1.70), (-.45, y, 1.687), (0, y, 1.682), (.45, y, 1.687), (.90, y, 1.70)]) for y in (-.16, .16)]
    for y, P in L: p.lisse(P, .0028, 'corde', 5, 5)
    def linge(x, y, w, h, m, g):
        z = 1.6845; p.nappe(lambda u, v: [(x + w * (.5 - u), y + (.0035 if v < .5 else -.0035) + (.012 * sin(u * 9 + g) * abs(2 * v - 1) if v not in (.5,) else 0), z + .0035 - (h if v < .5 else h * .72) * abs(2 * v - 1))][0], 12, 10, m, ep=.002)
        for k in (-1, 1): p.boite((.010, .012, .050), (x + k * w * .42, y, z + .004), 'bois_clair', .002)
    linge(-.58, .16, .42, .62, 'eponge', 0); linge(-.08, .16, .40, .46, 'carreaux', 2); linge(.46, .16, .50, .70, 'orange_tissu', 4); linge(-.35, -.16, .70, .60, 'creme_tissu', 1); linge(.40, -.16, .44, .52, 'velours_vert', 3)
    q = o.lointain()
    for k in (-1, 1): q.boite((.05, .05, 1.70), (k * .90, 0, .85), 'bois_clair', 0); q.boite((.06, .60, .05), (k * .90, 0, .025), 'bois_clair', 0); q.boite((.05, .40, .04), (k * .90, 0, 1.70), 'bois_clair', 0)
    q.boite((1.76, .04, .05), (0, 0, .20), 'bois_clair', 0); [q.boite((1.76, .008, .008), (0, y, 1.685), 'corde', 0) for y in (-.16, .16)]
    for x, y, w, h, m in ((-.58, .16, .42, .62, 'eponge'), (-.08, .16, .40, .46, 'carreaux'), (.46, .16, .50, .70, 'orange_tissu'), (-.35, -.16, .70, .60, 'creme_tissu'), (.40, -.16, .44, .52, 'velours_vert')): q.boite((w, .014, h), (x, y, 1.688 - h / 2), m, 0)



@fiche('fontaine_place', 'Fontaine de la place', (1.60, 1.90, 1.60), 900, 400, 'ancien', 'rare', CAMP, 'pierre', None, son='eau')
def _(p, o):
    q = lambda r, z, n=8: [(r * cos(2 * pi * (i + .5) / n), r * sin(2 * pi * (i + .5) / n), z) for i in range(n)]
    p.loft([q(.85, 0), q(.86, .08), q(.81, .12), q(.80, .46), q(.865, .50), q(.865, .57), q(.71, .57), q(.69, .52), q(.67, .14)], 'pierre', bas=True, haut=True); p.brut(q(.695, .485), [list(range(8))], 'eau')
    p.tour([(0, .13), (.20, .13), (.21, .20), (.15, .26), (.13, .34), (.12, .92), (.16, .97), (.17, 1.02), (.30, 1.10), (.40, 1.20), (.41, 1.235), (.38, 1.235), (.30, 1.16), (.10, 1.14), (.085, 1.20), (.075, 1.42), (.11, 1.46), (.11, 1.50), (.06, 1.55), (0, 1.56)], 'pierre', 32); p.cyl(.345, .003, (0, 0, 1.208), 'eau', 32); p.boule(.095, (0, 0, 1.62), 'pierre', 20, 14); p.tour([(0, 1.70), (.03, 1.70), (.045, 1.74), (.02, 1.80), (.012, 1.87), (0, 1.90)], 'laiton', 16)
    for i in range(4): a = pi / 2 * i + pi / 4; c, s = cos(a), sin(a); p.lisse([(.11 * c, .11 * s, .80), (.20 * c, .20 * s, .815), (.27 * c, .27 * s, .80), (.285 * c, .285 * s, .765)], .014, 'laiton', 10, 5); p.boule(.034, (.125 * c, .125 * s, .80), 'laiton', 12, 8); p.tube([(.285 * c, .285 * s, .768), (.310 * c, .310 * s, .66), (.322 * c, .322 * s, .485)], [.006, .007, .010], 'eau', 6)


@fiche('boite_livres', 'Boîte à livres', (.70, 1.76, .46), 24, 75, 'route', 'peu commun', CAMP, 'rouge', PEINT + ['noyer'], conteneur=20)
def _(p, o):
    p.boite((.09, .09, .98), (0, -.02, .49), 'vieux_bois', .005, 1, 2); p.boite((.30, .30, .04), (0, -.02, .02), 'vieux_bois', .006, 1, 0); p.boite((.30, .22, .04), (0, -.02, .97), 'vieux_bois', .004); w, d, z0, h = .62, .32, .99, .56
    p.boite((w, d, .018), (0, 0, z0 + .009), 'rouge', .002, 1, 0); p.boite((w, d, .018), (0, 0, z0 + h - .009), 'rouge', .002, 1, 0); [p.boite((.018, d, h - .03), (k * (w / 2 - .009), 0, z0 + h / 2), 'rouge', .002, 1, 2) for k in (-1, 1)]; p.boite((w - .03, .010, h - .03), (0, -d / 2 + .005, z0 + h / 2), 'rouge', 0); p.boite((w - .034, d - .03, .014), (0, -.012, z0 + .275), 'bois_clair', .001, 1, 0)
    for s in (-1, 1):
        with p.en(T(s * .180, .0, z0 + h + .093), R('Y', s * 27)): p.boite((.40, .44, .016), (0, 0, 0), 'noyer', .003, 1, 1)
    [p.brut([(k_x, y, z) for k_x, z in ((w / 2, z0 + h - .001), (-w / 2, z0 + h - .001), (0, z0 + h + .165))], [[0, 1, 2]] if y > 0 else [[2, 1, 0]], 'rouge') for y in (d / 2 - .002, -d / 2 + .002)]; p.boite((.05, .46, .022), (0, 0, z0 + h + .185), 'noyer', .004, 1, 1)
    q = o.mobile('porte', (-w / 2 + .004, d / 2 + .004, z0 + h / 2), 'Z', 110); y = d / 2 + .012; [q.boite((.045, .018, h - .006), (k * (w / 2 - .0245), y, z0 + h / 2), 'rouge', .003, 1, 2) for k in (-1, 1)]; [q.boite((w - .09, .018, .045), (0, y, z0 + h / 2 + k * (h / 2 - .0255)), 'rouge', .003, 1, 0) for k in (-1, 1)]; q.boite((w - .08, .004, h - .08), (0, y, z0 + h / 2), 'verre', 0); q.bouton((w / 2 - .025, y + .008, z0 + h / 2), .012, 'laiton'); [p.cyl(.006, .04, (-w / 2 - .001, d / 2 + .006, z), 'laiton', 8) for z in (z0 + .09, z0 + h - .09)]
    c = o.contenu('livres'); rang_livres(c, -.28, .20, .045, z0 + .0185, .23, .17, 11, False); rang_livres(c, -.28, .27, .045, z0 + .2825, .22, .17, 23, False)


construit('municipal', 'Camping municipal et place')
