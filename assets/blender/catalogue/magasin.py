"""Famille magasin : mobilier des magasins en libre-service. `etals` : places où le jeu pose un article (dessous, au centre ; cap en degrés ; taille acceptée)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

BOIS_ = ['bois_clair', 'noyer', 'vieux_bois', 'bois_peint']
METAL = ['acier', 'noir', 'creme', 'vert', 'rouge', 'bleu']


def places(o, L):
    """L : (x, y, z, cap, largeur, hauteur, profondeur) dans le repère du dessin ; rendu dans celui du jeu."""
    o.f['etals'] = [{'p': [round(x, 3), round(z, 3), round(y, 3)], 'yaw': a, 'dim': [w, h, d]} for x, y, z, a, w, h, d in L]


def roulette(p, x, y, r=.032, a=0):
    with p.en(T(x, y, 0), R('Z', a)):
        p.cyl(r, .022, (0, 0, r), 'caoutchouc', 18, 'X', b=.004); p.cyl(r * .55, .024, (0, 0, r), 'inox', 12, 'X'); p.cyl(.014, .012, (0, .012, r * 2 + .022), 'inox', 12)
        for k in (-1, 1): p.boite((.003, .034, r + .024), (k * .016, .006, r + .016), 'inox', .001)


def etiquettes(p, L):
    """Porte-étiquettes vides fixés aux chants : le jeu y pose ses prix."""
    for x, y, z in L: p.boite((.074, .003, .034), (x, y, z), 'plastique', .001); p.boite((.066, .0012, .026), (x, y + .0019, z), 'papier', 0)


@fiche('portant_habits', 'Portant à habits', (1.50, 1.65, .55), 14, 60, 'commerce', 'commun', (), 'acier', METAL)
def _(p, o):
    for s in (-1, 1):
        x = s * .715; p.lisse([(x, -.16, .30), (x, -.16, 1.40), (x, -.13, 1.55), (x, 0, 1.60), (x, .13, 1.55), (x, .16, 1.40), (x, .16, .30)], .0125, 'acier', 12, 4); p.tube([(x, -.250, .098), (x, .250, .098)], .0150, 'acier', 12)
        for k in (-1, 1): p.tube([(x, k * .16, .098), (x, k * .16, .32)], .0125, 'acier', 12); roulette(p, x, k * .232, .030, 20 * s * k); p.cyl(.018, .004, (x, k * .253, .098), 'plastique', 12, 'Y')
        p.tube([(x, -.16, .62), (x, .16, .62)], .008, 'acier', 10)
    p.tube([(-.735, 0, 1.60), (.735, 0, 1.60)], .0160, 'chrome', 16); [p.boule(.022, (s * .738, 0, 1.60), 'plastique', 14, 9, (.6, 1, 1)) for s in (-1, 1)]
    for y in (-.15, -.05, .05, .15): p.tube([(-.715, y, .112), (.715, y, .112)], .0065, 'acier', 8)
    # rayures d'usage sur la barre, bague de réglage
    for s in (-1, 1): p.cyl(.0175, .020, (s * .715, .16, 1.10), 'plastique', 14); p.bouton((s * .728, .16, 1.10), .010, 'plastique', 'X' if s > 0 else 'X', .014)
    q = o.lointain(); q.boite((1.47, .034, .034), (0, 0, 1.60), 'chrome', 0); q.boite((1.43, .32, .012), (0, 0, .112), 'acier', 0); [q.boite((.028, .028, 1.55), (s * .715, k * .15, .80), 'acier', 0) for s in (-1, 1) for k in (-1, 1)]; [q.boite((.032, .50, .032), (s * .715, 0, .085), 'acier', 0) for s in (-1, 1)]
    places(o, [(-.60 + .24 * i, 0, .74, 90, .50, .86, .20) for i in range(6)])


@fiche('etagere_magasin', 'Étagère de magasin', (1.20, 2.00, .45), 42, 90, 'commerce', 'commun', (), 'creme', METAL, surface=True)
def _(p, o):
    for s in (-1, 1):
        p.boite((.040, .060, 1.98), (s * .578, -.190, .99), 'creme', .003, 1, 2); p.boite((.036, .420, .070), (s * .578, .010, .035), 'creme', .003, 1, 1)
        for i in range(30): p.boite((.006, .001, .026), (s * .578, -.1596, .20 + .058 * i), 'noir', 0)
    p.boite((1.116, .006, 1.76), (0, -.205, 1.08), 'creme', .001)
    for i in range(6): p.boite((1.112, .004, .002), (0, -.2010, .34 + .28 * i), 'noir', 0)
    H = [.150, .620, 1.080, 1.540]; L = []
    for i, z in enumerate(H):
        d = .40 if i == 0 else .36; y = -.200 + d / 2; p.boite((1.112, d, .022), (0, y, z), 'creme', .003, 2); p.boite((1.112, .016, .040), (0, y + d / 2 - .002, z - .006), 'creme', .004, 2)
        for s in (-1, 1): p.brut([(s * .552, -.185, z - .010), (s * .552, y + d / 2 - .03, z - .010), (s * .552, -.185, z - .095)], [[0, 1, 2], [2, 1, 0]], 'creme')
        etiquettes(p, [(x, y + d / 2 + .0075, z - .006) for x in (-.28, .28)]); L += [(x, y + .01, z + .011, 0, .50, .42, d - .03) for x in (-.28, .28)]
    p.boite((1.112, .010, .110), (0, .195, .075), 'creme', .002); p.boite((1.20, .030, .05), (0, -.19, 1.975), 'creme', .004); places(o, L)


@fiche('table_presentation', 'Table de présentation', (1.60, .80, .90), 38, 110, 'commerce', 'commun', (), 'bois_clair', BOIS_, surface=True)
def _(p, o):
    g = p.rnd
    for i in range(6): p.boite((1.60, .1475, .032), (0, -.375 + .15 * i, .784 + g.uniform(-.0008, .0008)), 'bois_clair', .0035, 2, 0)
    for s in (-1, 1): p.boite((.050, .78, .070), (s * .66, 0, .733), 'bois_clair', .003, 1, 1); p.boite((.050, .74, .050), (s * .66, 0, .215), 'bois_clair', .003, 1, 1); [p.boite((.070, .070, .735), (s * .70, k * .36, .3675), 'bois_clair', .005, 2, 2) for k in (-1, 1)]
    for k in (-1, 1): p.boite((1.33, .026, .085), (0, k * .36, .725), 'bois_clair', .003, 1, 0)
    for i in range(6): p.boite((1.38, .105, .020), (0, -.29 + .116 * i, .250), 'bois_clair', .003, 1, 0)
    p.vis([(s * .66, -.375 + .15 * i + q, .8005) for s in (-1, 1) for i in range(6) for q in (-.035, .035)], 'acier', .0042, 'Z'); etiquettes(p, [(x, .4515, .784) for x in (-.52, 0, .52)])
    places(o, [(x, y, .80, 0 if y > 0 else 180, .48, .40, .40) for y in (.215, -.215) for x in (-.52, 0, .52)])


def cabine(p, tire):
    for s in (-1, 1): p.boite((.028, 1.16, 2.02), (s * .586, -.02, 1.11), 'bois_clair', .003, 1, 2); [p.boite((.045, .045, 2.16), (s * .5775, y, 1.08), 'noyer', .004, 1, 2) for y in (-.5775, .5775)]
    p.boite((1.146, .022, 2.02), (0, -.588, 1.11), 'bois_clair', .003, 1, 2); p.boite((1.20, .045, .070), (0, .5775, 2.165), 'noyer', .004, 1, 0); p.boite((1.20, .045, .070), (0, -.5775, 2.165), 'noyer', .004, 1, 0); [p.boite((.045, 1.12, .070), (s * .5775, 0, 2.165), 'noyer', .004, 1, 1) for s in (-1, 1)]
    # miroir en pied au fond : seule face à porter la matière « miroir »
    p.boite((.52, .018, 1.64), (-.10, -.566, 1.08), 'noyer', .004, 1, 2); p.nappe(lambda u, v: (-.10 + .46 * (.5 - u), -.5562, .29 + 1.58 * v), 1, 1, 'miroir')
    # assise, patères, tapis
    p.boite((.32, .34, .030), (.40, -.40, .46), 'bois_clair', .004, 2, 1); p.matelas(.30, .32, .05, (.40, -.40, .500), 'velours_vert', .02, .012, True, (6, 6)); [p.boite((.024, .30, .10), (.555, -.40, .40), 'noyer', .002, 1, 1), p.boite((.28, .024, .08), (.41, -.560, .41), 'noyer', .002, 1, 0)]
    p.boite((.020, .46, .07), (.562, .06, 1.70), 'noyer', .003, 1, 1)
    for y in (-.10, .06, .22): p.lisse([(.552, y, 1.71), (.515, y, 1.715), (.495, y, 1.745), (.500, y, 1.765)], .0055, 'laiton', 8, 4); p.boule(.0095, (.500, y, 1.768), 'laiton', 10, 7); p.lisse([(.552, y, 1.69), (.528, y, 1.675), (.520, y, 1.695)], .0045, 'laiton', 8, 3)
    p.nappe(lambda u, v: (.92 * (u - .5) - .03, .80 * (v - .5) + .06, .0075 + .0010 * sin(u * 21) * sin(v * 17)), 12, 10, 'jute', None, .0085)
    p.tube([(-.565, .545, 2.075), (.565, .545, 2.075)], .0125, 'laiton', 12); x0, x1 = (-.550, .545) if tire else (-.550, -.250); n = 11
    p.nappe(lambda u, v: (lambda a: (x0 + (x1 - x0) * u + (.008 if tire else .004) * sin(a * 2) * v, .545 + (.022 if tire else .046) * (.55 + .45 * v) * sin(a) + .006 * sin(v * 5 + u * 9), 2.060 - 1.94 * v + .008 * cos(a) * (v < .04)))(2 * pi * n * u), n * 8, 7, 'velours_vert', None, .004)
    for i in range(n): p.tube(cercle(.0165, (x0 + (x1 - x0) * (i + .25) / n, .545, 2.072), 10, 'yz'), .0022, 'laiton', 4, ferme=True)


@fiche('cabine_essayage', 'Cabine d’essayage', (1.20, 2.20, 1.20), 96, 190, 'commerce', 'commun', (), 'velours_vert', ['velours_vert', 'rideau', 'toile', 'orange_tissu', 'creme_tissu'], verbe=('Tirer le rideau', 'Ouvrir le rideau'))
def _(p, o): cabine(p, False); cabine(o.ouvert((1.20, 2.20, 1.20)), True)


@fiche('comptoir_automatique', 'Comptoir automatique', (1.80, 1.45, .70), 110, 390, 'commerce', 'commun', (), 'vert', METAL + ['ocre'], surface=True, plan=1.10)
def _(p, o):
    p.boite((1.72, .60, .08), (0, -.02, .04), 'noir', .003); p.boite((1.76, .64, .97), (0, -.01, .565), 'vert', .006, 2, 2); p.boite((1.80, .70, .050), (0, 0, 1.075), 'noyer', .006, 2, 0)
    for i in range(4): p.boite((.40, .010, .80), (-.645 + .43 * i, .3135, .575), 'vert', .004, 2, 2); p.boite((.36, .004, .76), (-.645 + .43 * i, .3195, .575), 'vert', .003, 1, 2)
    p.boite((1.76, .012, .030), (0, .318, .145), 'inox', .002)
    # borne : écran éteint, fente à monnaie, clavier, sébile
    p.flanc([(-.17, 1.10), (.13, 1.10), (.13, 1.17), (.02, 1.44), (-.17, 1.45)], .44, .34, 'inox', .006, 1)
    with p.en(T(.56, .078, 1.312), R('X', -22.2)):
        p.boite((.36, .010, .205), (0, .003, .010), 'noir', .003); p.nappe(lambda u, v: (.33 * (.5 - u), .0088, -.080 + .175 * v), 1, 1, 'cadran')
    for i in range(12): p.cyl(.0085, .006, (.455 + .024 * (i % 3), .132, 1.162 - .017 * (i // 3)), 'plastique', 10, 'Y', b=.001)
    p.boite((.070, .006, .050), (.62, .1325, 1.140), 'laiton', .002); p.boite((.034, .004, .0035), (.62, .1360, 1.148), 'noir', 0); p.cyl(.0070, .008, (.70, .134, 1.140), 'rouge', 14, 'Y', b=.001); p.vis([(.62 + a, .1355, 1.140 + b) for a in (-.029, .029) for b in (-.019, .019)], 'acier', .0028)
    p.tour([(.0, 1.1005), (.062, 1.1005), (.070, 1.108), (.074, 1.108), (.066, 1.1005), (.0, 1.1002)], 'laiton', 28)
    p.nappe(lambda u, v: (-.35 + .70 * (u - .5), .02 + .44 * (v - .5), 1.1012 + .0006 * sin(u * 30)), 8, 6, 'caoutchouc', None, .003)  # tapis de pose
    p.lisse([(.40, -.17, 1.13), (.30, -.24, 1.12), (.20, -.30, 1.06), (.18, -.338, .90)], .0055, 'caoutchouc', 7, 4)
    places(o, [(-.60, .02, 1.104, 0, .50, .60, .50), (-.10, .02, 1.104, 0, .46, .60, .50)])


@fiche('ratelier_roues', 'Râtelier à roues', (2.00, 2.10, .70), 48, 120, 'commerce', 'commun', (), 'acier', METAL)
def _(p, o):
    for s in (-1, 1):
        x = s * .970
        for y in (-.32, .32): p.boite((.045, .045, 2.09), (x, y, 1.045), 'acier', .004, 2, 2); p.boite((.085, .085, .008), (x, y, .004), 'acier', .002); p.cyl(.006, .012, (x + s * -.028, y, .013), 'inox', 6)
        for z in (.30, 1.24, 2.06): p.boite((.035, .60, .035), (x, 0, z), 'acier', .003, 1, 1)
        p.tube([(x, -.31, .34), (x, .31, 1.20)], .008, 'acier', 8); p.tube([(x, .31, 1.28), (x, -.31, 2.02)], .008, 'acier', 8)
    for z in (.24, 1.18): [p.tube([(-.968, y, z), (.968, y, z)], .0190, 'acier', 14) for y in (-.19, .19)]; [p.tube([(x, y, z), (x, y * 1.45, z + .16)], .0065, 'acier', 7) for x in (-.72, -.24, .24, .72) for y in (-.19, .19)]; [p.boite((.022, .125, .004), (x, .250, z + .018), 'acier', 0) for x in (-.72, -.24, .24, .72)]
    for z in (.24, 1.18): [p.boite((.036, .62, .036), (s * .966, 0, z), 'acier', .003, 1, 1) for s in (-1, 1)]
    p.boite((1.90, .012, .085), (0, .335, 2.045), 'acier', .003); etiquettes(p, [(-.72 + .48 * i, .3125, 1.18 - .94 * k + .03) for i in range(4) for k in (0, 1)]); [p.boite((.082, .10, .004), (-.72 + .48 * i, .262, 1.18 - .94 * k + .030), 'acier', 0) for i in range(4) for k in (0, 1)]
    q = o.lointain(); [q.boite((.05, .05, 2.09), (s * .97, y, 1.045), 'acier', 0) for s in (-1, 1) for y in (-.32, .32)]; [q.boite((1.90, .04, .04), (0, y, z), 'acier', 0) for y in (-.19, .19) for z in (.24, 1.18)]; q.boite((1.90, .02, .085), (0, .335, 2.045), 'acier', 0)
    places(o, [(-.72 + .48 * i, 0, z, 90, .66, .78, .40) for z in (.215, 1.155) for i in range(4)])


@fiche('support_parechocs', 'Support de pare-chocs', (2.20, 1.90, .60), 34, 95, 'commerce', 'commun', (), 'noir', ['noir', 'acier', 'creme', 'vert', 'rouge', 'bleu'])
def _(p, o):
    H = [.36, .92, 1.48]
    for s in (-1, 1):
        x = s * .72; p.boite((.060, .040, 1.88), (x, -.24, .95), 'noir', .004, 2, 2); p.boite((.070, .58, .050), (x, 0, .025), 'noir', .004, 2, 1); p.tube([(x, -.22, .30), (x, .10, .050)], .010, 'noir', 8)
        for z in H: p.lisse([(x, -.225, z), (x, .16, z + .004), (x, .235, z + .020), (x, .262, z + .075)], .0125, 'noir', 10, 4); p.nappe(lambda u, v: (x + .0150 * cos(2 * pi * u), -.16 + .33 * v, z + .001 + .0150 * sin(2 * pi * u)), 12, 5, 'caoutchouc'); p.boite((.050, .012, .10), (x, -.216, z - .02), 'noir', .002)
    for z in (.20, 1.86): p.boite((2.16, .032, .050), (0, -.262, z), 'noir', .003, 1, 0)
    p.boite((2.20, .010, .16), (0, -.250, 1.20), 'noir', .002); etiquettes(p, [(0, -.2435, 1.20)]); [p.boite((.004, .012, .16), (s * 1.098, -.250, 1.20), 'noir', 0) for s in (-1, 1)]
    places(o, [(0, .01, z + .016, 0, 2.10, .50, .42) for z in H])


@fiche('presentoir_pots', 'Présentoir à pots', (1.20, 1.90, .45), 36, 95, 'commerce', 'commun', (), 'bois_clair', BOIS_, surface=True)
def _(p, o):
    H = [.10, .46, .82, 1.18, 1.54]; L = []
    for s in (-1, 0, 1): p.boite((.024, .43, 1.90), (s * .588, -.01, .95), 'bois_clair', .003, 1, 2)
    p.boite((1.15, .010, 1.82), (0, -.218, .98), 'bois_clair', .001, 1, 2); p.boite((1.15, .40, .024), (0, -.02, 1.885), 'bois_clair', .003, 1, 0); p.boite((1.15, .02, .085), (0, .17, .045), 'noir', .002)
    for z in H:
        for s in (-1, 1): p.boite((.560, .40, .022), (s * .294, -.01, z), 'bois_clair', .003, 1, 0); p.boite((.560, .012, .042), (s * .294, .198, z + .010), 'bois_clair', .003, 1, 0)
        etiquettes(p, [(-.465 + .186 * i, .2055, z + .010) for i in range(6)]); L += [((-1 if i < 3 else 1) * .294 + (i % 3 - 1) * .186, .02, z + .011, 0, .185, .24, .20) for i in range(6)]
    # coulures séchées des pots, rien de lisible
    for x, z, t in ((-.41, .482, 'bleu'), (.18, .842, 'rouge'), (.43, 1.202, 'ocre'), (-.20, 1.562, 'vert')): p.cyl(.030, .0006, (x, .05, z - .0108), t, 18); p.cyl(.012, .0006, (x + .05, .09, z - .0108), t, 12)
    places(o, L)


@fiche('presentoir_planches', 'Tourniquet à planches', (.70, 1.75, .70), 15, 55, 'commerce', 'commun', (), 'noir', ['noir', 'acier', 'creme', 'rouge', 'vert', 'bleu'])
def _(p, o):
    p.tour([(0, 0), (.24, 0), (.25, .006), (.245, .018), (.05, .034), (.026, .050), (0, .052)], 'noir', 32); p.cyl(.016, 1.66, (0, 0, .87), 'chrome', 16); p.tour([(0, 1.695), (.030, 1.700), (.034, 1.720), (.020, 1.742), (0, 1.75)], 'noir', 18); L = []
    for k in range(4):
        a = 90 * k
        with p.en(R('Z', a)):
            for s in (-1, 1): p.tube([(s * .300, .190, .40), (s * .300, .190, 1.66)], .0050, 'noir', 6)
            for z in (.40, 1.66): p.tube([(-.300, .190, z), (.300, .190, z)], .0050, 'noir', 6); p.tube([(0, .012, z), (0, .190, z)], .0060, 'noir', 6)
            for i in range(3):
                z = .47 + .40 * i; [p.tube([(-.300, .190, z + h), (.300, .190, z + h)], .0032, 'noir', 5) for h in (0, .11)]
                for s in (-1, 1):
                    x = s * .148
                    p.lisse([(x - .125, .190, z + .11), (x - .125, .242, z + .055), (x - .125, .240, z), (x - .125, .190, z)], .0026, 'noir', 5, 2); p.lisse([(x + .125, .190, z + .11), (x + .125, .242, z + .055), (x + .125, .240, z), (x + .125, .190, z)], .0026, 'noir', 5, 2)
                    for y, h in ((.240, 0), (.242, .055), (.205, 0)): p.tube([(x - .125, y, z + h), (x + .125, y, z + h)], .0026, 'noir', 5)
                    r_ = math.radians(a); X, Y = x, .222; L.append((X * cos(r_) - Y * sin(r_), X * sin(r_) + Y * cos(r_), z + .003, (-a) % 360, .245, .34, .035))
    q = o.lointain(); q.cyl(.245, .03, (0, 0, .015), 'noir', 12); q.cyl(.018, 1.70, (0, 0, .87), 'chrome', 6); [q.boite((.60, .60, .010), (0, 0, z), 'noir', 0) for z in (.47, .87, 1.27)]; [q.boite((.014, .014, 1.26), (x, y, 1.03), 'noir', 0) for x in (-.30, .30) for y in (-.30, .30)]
    places(o, L)


@fiche('chariot_magasin', 'Chariot de magasin', (1.10, 1.00, .65), 19, 70, 'commerce', 'commun', (), 'bleu', ['bleu', 'rouge', 'vert', 'ocre', 'noir', 'acier'], surface=True, plan=.205)
def _(p, o):
    p.boite((.98, .62, .020), (.06, 0, .190), 'bois_clair', .003, 1, 0)
    for k in (-1, 1): p.boite((1.02, .035, .050), (.04, k * .305, .182), 'bleu', .005, 2, 0); p.boite((.060, .64, .050), (.52 if k > 0 else -.47, 0, .1815), 'bleu', .005, 2, 1); [roulette(p, x, k * .235, .056, 14 * k if x < 0 else 0) for x in (-.36, .42)]
    for x in (-.36, .42): p.boite((.11, .58, .012), (x, 0, .152), 'bleu', .002)
    p.lisse([(-.475, -.285, .19), (-.490, -.285, .70), (-.520, -.285, .94), (-.530, -.240, .982), (-.530, 0, .985), (-.530, .240, .982), (-.520, .285, .94), (-.490, .285, .70), (-.475, .285, .19)], .0145, 'bleu', 12, 4); p.nappe(lambda u, v: (-.530 + .0185 * cos(2 * pi * u), -.17 + .34 * v, .985 + .0185 * sin(2 * pi * u)), 14, 6, 'caoutchouc'); [p.tube([(-.482, -.285, z), (-.482, .285, z)], .0085, 'bleu', 9) for z in (.42, .64)]
    for x, l in ((-.10, .30), (.20, .22), (.33, .16)): p.nappe(lambda u, v: (x + l * u, -.05 + .10 * sin(x * 40) + .002 * v + .02 * u, .2006), 3, 1, 'noyer')  # griffures
    places(o, [(.06, 0, .205, 0, .96, .80, .58)])


@fiche('etiquette_prix', 'Porte-étiquette', (.12, .095, .05), .08, 5, 'commerce', 'commun', (), 'laiton', ['laiton', 'acier', 'noir'])
def _(p, o):
    p.boite((.080, .046, .006), (0, 0, .003), 'laiton', .002, 2); [p.tube([(x, -.004, .004), (x, -.010, .022)], .0022, 'laiton', 8) for x in (-.022, .022)]
    with p.en(T(0, -.006, .056), R('X', 12)): p.boite((.120, .0035, .074), (0, -.001, 0), 'laiton', .0012, 2); p.nappe(lambda u, v: (.110 * (.5 - u), .0012, .064 * (v - .5)), 1, 1, 'papier')  # face vide : le jeu y écrit


@fiche('habit_cintre', 'Vêtement sur cintre', (.46, .85, .12), .9, 14, 'commerce', 'commun', (), 'toile', ['toile', 'laine', 'velours_vert', 'rideau', 'orange_tissu', 'creme_tissu'], wall=True)
def _(p, o):
    Y = .055; p.lisse([(-.006, Y, .775), (0, Y, .795), (0, Y, .812), (.022, Y, .824), (.018, Y, .846), (-.006, Y, .846), (-.020, Y, .832)], .0021, 'acier', 7, 5); p.lisse([(-.195, Y, .705), (-.10, Y, .752), (0, Y, .776), (.10, Y, .752), (.195, Y, .705)], .0080, 'bois_clair', 10, 5)
    # corps : tour complet, épaules tombantes, plis qui s'ouvrent vers l'ourlet
    def corps(u, v):
        a = 2 * pi * u; s, c = sin(a), cos(a); k = min(1, v / .10); w = .062 + (.178 - .062) * k ** .5 + .012 * v; z = .770 - .740 * v - (.055 * abs(s) ** 1.5 * (1 - .4 * v) if v < .5 else .044 * abs(s) ** 1.5 * (1 - v) * 2 * .8); e = (.020 + .022 * min(1, v * 3)) * (1 + .22 * sin(5 * a + 1.3 * v) * v)
        return (w * math.copysign(abs(s) ** .72, s), Y + e * math.copysign(abs(c) ** .85, c) + .004 * sin(9 * a) * v, z)
    p.nappe(corps, 56, 18, 'toile', None, .0022)
    for s in (-1, 1): p.tube([(s * .118, Y, .716), (s * .166, Y + .002, .668), (s * .190, Y + .005, .590), (s * .200, Y + .010, .480), (s * .204, Y + .014, .340), (s * .206, Y + .016, .235)], [.026, .041, .043, .038, .033, .029], 'toile', 16); p.tube(cercle(.0290, (s * .206, Y + .016, .240), 16), .0042, 'toile', 6, ferme=True)
    p.nappe(lambda u, v: (lambda a: ((.060 + .006 * v) * sin(a), Y + (.030 + .010 * v) * cos(a), .768 - .030 * v + .014 * sin(pi * v) - .020 * max(0, cos(a))))(2 * pi * u), 26, 5, 'toile', None, .003)
    p.boite((.028, .004, .60), (0, Y + .0475, .400), 'toile', .0015, 1); [p.cyl(.0060, .0030, (0, Y + .0505, .16 + .10 * i), 'os', 12, 'Y', b=.0008) for i in range(6)]


@fiche('pochoir', 'Pochoir plié', (.50, .02, .40), .3, 9, 'commerce', 'commun', (), 'carton', ['carton', 'papier', 'vinyl_blanc'])
def _(p, o):
    # deux volets de carton huilé ; des découpes simples, sans motif reconnaissable
    p.boite((.50, .395, .0022), (0, 0, .0011), 'carton', .0004); f = lambda x, y: .0050 + .012 * (y + .2) / .4 + .0016 * sin(x * 9); T_ = [(-.13, .05, .055), (.03, .05, .075), (.16, .05, .040), (-.09, -.10, .045), (.10, -.10, .060)]
    p.nappe(lambda u, v: (.50 * (u - .5), .395 * (v - .5), f(.5 * (u - .5), .395 * (v - .5))), 14, 10, 'carton', None, .0018); p.nappe(lambda u, v: (.50 * (u - .5), -.1975 - .003 * sin(pi * v), .0011 + (f(.5 * (u - .5), -.1975) - .001) * v), 14, 4, 'carton')
    for x, y, r in T_: p.nappe(lambda u, v: (x + r * v * cos(2 * pi * u), y + r * .75 * v * sin(2 * pi * u), f(x + r * v * cos(2 * pi * u), y + r * .75 * v * sin(2 * pi * u)) + .0003), 28, 1, 'noir'); p.tube([(x + (r + .001) * cos(q), y + (r * .75 + .001) * sin(q), f(x + r * cos(q), y + r * .75 * sin(q)) + .0004) for q in (2 * pi * k / 28 for k in range(28))], .0009, 'bois', 4, ferme=True)


construit('magasin', 'Mobilier de magasin')
