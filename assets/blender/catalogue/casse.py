"""Famille casse : pièces et épaves de carrosserie récupérées, usées mais entières."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

TOLE = ['rouge', 'bleu', 'vert', 'ocre', 'olive', 'orange', 'creme', 'blanc', 'rouille']
LIEUX = ('plaine', 'steppe', 'canyon', 'bocage')


def pneu(p, r=.30, l=.18, ri=.19, pas=40, crampon=.0032):
    """Pneu couché, centré sur l'axe Z, posé en z = 0 : flancs galbés, carcasse creuse, sculptures en relief."""
    p.tour([(ri + .008, l * .16), (ri, l * .06), (ri + .012, l * .02), (ri + (r - ri) * .5, 0), (r - .022, l * .07), (r - .006, l * .16), (r - .004, l * .5), (r - .006, l * .84), (r - .022, l * .93), (ri + (r - ri) * .5, l), (ri + .012, l * .98), (ri, l * .94), (ri + .008, l * .84), (r - .026, l * .80), (r - .020, l * .5), (r - .026, l * .20), (ri + .008, l * .16)], 'caoutchouc', 36)
    for i in range(pas):
        for k in (-1, 1):
            with p.en(R('Z', 360 * (i + .25 * k) / pas), T(r - .004, 0, l * (.5 + .27 * k)), R('X', 14 * k)): p.boite((crampon * 2, 2 * pi * r / pas * .74, l * .40), (0, 0, 0), 'caoutchouc', 0)
    for z in (l * .015, l * .985): p.tube(cercle(ri + (r - ri) * .55, (0, 0, z), 36), .0022, 'caoutchouc', 4, ferme=True)


def jante(p, r=.19, l=.15, m='acier', trous=8):
    """Jante de tôle, face extérieure vers +Z."""
    p.tour([(r + .010, 0), (r + .012, .004), (r - .004, .016), (r - .022, .045), (r - .022, l * .62), (r - .004, l - .016), (r + .012, l - .004), (r + .010, l), (r + .004, l - .004), (r - .010, l - .018), (r - .028, l * .64), (r * .70, l * .70), (r * .52, l * .80), (r * .36, l * .74), (.030, l * .74), (.030, l * .70), (r * .36, l * .70), (r * .52, l * .76), (r * .70, l * .66), (r - .026, l * .58), (r - .026, .045), (r - .010, .018), (r + .010, 0)], m, 40)
    for i in range(trous): a = 2 * pi * i / trous; p.cyl(.014, .0025, (r * .63 * cos(a), r * .63 * sin(a), l * .757), 'noir', 14)
    for i in range(4): a = 2 * pi * i / 4 + .4; p.cyl(.0095, .014, (r * .27 * cos(a), r * .27 * sin(a), l * .74 + .006), 'acier', 6)


@fiche('pile_pneus', 'Pile de pneus', (.64, .60, .64), 27, 24, 'casse', 'commun', LIEUX, 'caoutchouc', ['caoutchouc'], surface=True)
def _(p, o):
    for i, (dx, dy, r, l) in enumerate(((0, 0, .305, .185), (.012, -.010, .300, .180), (-.010, .012, .295, .175))):
        with p.en(T(dx, dy, (0, .1842, .3635)[i]), R('Z', 31 * i), R('X', (0, .25, -.25)[i])): pneu(p, r, l, .185, 36)


@fiche('roue_secours', 'Roue de secours', (.60, .19, .60), 16, 38, 'casse', 'commun', LIEUX, 'acier', ['acier', 'rouille', 'blanc', 'noir'])
def _(p, o):
    pneu(p, .30, .18, .185, 40)
    with p.en(T(0, 0, .015)): jante(p, .180, .155)
    p.cyl(.004, .035, (.150, .03, .150), 'caoutchouc', 8)


@fiche('jante_table', 'Table basse sur jante', (.62, .42, .62), 14, 42, 'casse', 'peu commun', LIEUX, 'rouille', ['rouille', 'acier', 'noir', 'orange'], surface=True)
def _(p, o):
    with p.en(T(0, 0, .0)): jante(p, .19, .15, 'rouille')
    for i in range(3): a = 2 * pi * i / 3; p.tube([(.06 * cos(a), .06 * sin(a), .108), (.105 * cos(a + .7), .105 * sin(a + .7), .25), (.19 * cos(a + 1.2), .19 * sin(a + 1.2), .388)], .0115, 'rouille', 8)
    p.tube(cercle(.112, (0, 0, .255), 32), .008, 'rouille', 6, ferme=True); p.dalle(.62, .62, .030, (0, 0, .388), 'vieux_bois', .3095, .006, 14)


@fiche('batterie_usee', 'Batterie automobile', (.24, .20, .175), 13, 22, 'casse', 'commun', (), 'noir', ['noir', 'plastique', 'blanc'], energie=45)
def _(p, o):
    p.boite((.236, .170, .150), (0, 0, .075), 'noir', .005, 2); p.boite((.240, .174, .032), (0, 0, .164), 'plastique', .004, 2)
    for i in range(7): p.boite((.004, .1725, .085), (-.099 + .033 * i, 0, .065), 'noir', .001)
    for i in range(6): p.cyl(.0115, .005, (-.085 + .034 * i, -.018, .182), 'noir', 14, b=.001); p.boite((.015, .003, .002), (-.085 + .034 * i, -.018, .185), 'plastique', 0)
    for x, m in ((-.090, 'feu_rouge'), (.090, 'plastique')): p.cyl(.0095, .020, (x, .050, .189), 'acier', 16, r2=.0085, b=.001); p.cyl(.014, .003, (x, .050, .181), m, 16)
    p.lisse([(-.121, -.05, .162), (-.127, -.045, .150), (-.128, 0, .118), (-.127, .045, .150), (-.121, .05, .162)], .004, 'noir', 6, 4); p.boite((.13, .0015, .070), (0, .0855, .075), 'papier', 0); p.boite((.13, .0018, .016), (0, .0856, .096), 'rouge', 0); p.boite((.13, .0018, .010), (0, .0856, .050), 'ocre', 0)


@fiche('radiateur_auto', 'Radiateur de voiture', (.58, .46, .10), 7, 30, 'casse', 'commun', LIEUX, 'noir', ['noir', 'cuivre', 'acier'])
def _(p, o):
    for z in (.030, .418): p.boite((.54, .055, .056), (0, 0, z), 'noir', .012, 2)
    for k in (-1, 1): p.boite((.014, .050, .36), (k * .262, 0, .224), 'noir', .002); p.boite((.030, .004, .050), (k * .282, 0, .33), 'noir', .001); p.boite((.030, .004, .050), (k * .282, 0, .11), 'noir', .001)
    p.boite((.512, .022, .345), (0, 0, .224), 'acier', 0)
    for i in range(24): p.boite((.0035, .036, .345), (-.247 + .0215 * i, 0, .224), 'cuivre', 0)
    for i in range(20): p.boite((.512, .031, .0022), (0, 0, .062 + .0171 * i), 'acier', 0)
    p.cyl(.019, .05, (-.17, .045, .420), 'noir', 18, 'Y', b=.002); p.cyl(.019, .05, (.17, .045, .032), 'noir', 18, 'Y', b=.002); p.cyl(.021, .016, (.12, 0, .450), 'laiton', 18); p.cyl(.026, .012, (.12, 0, .4615), 'laiton', 18, b=.003); p.tube([(.12, .015, .447), (.16, .024, .443), (.21, .024, .443)], .0035, 'caoutchouc', 6)


@fiche('silencieux', 'Ligne d’échappement', (1.32, .19, .28), 9, 18, 'casse', 'commun', LIEUX, 'rouille', ['rouille', 'acier', 'chrome'])
def _(p, o):
    f = lambda k, x: [(x, .105 * k * cos(t), .078 + .068 * k * sin(t)) for t in (2 * pi * i / 28 for i in range(28))]
    p.loft([f(.35, .06), f(.93, .062), f(1.03, .070), f(1.03, .082), f(1, .09), f(1, .47), f(1.03, .478), f(1.03, .490), f(.93, .498), f(.35, .5)], 'rouille', True, True); [p.loft([f(1.004, x), f(1.018, x + .004), f(1.004, x + .008)], 'rouille') for x in (.20, .28, .36)]
    p.lisse([(.075, -.03, .080), (-.10, -.03, .080), (-.22, -.01, .085), (-.33, .06, .130), (-.46, .075, .130), (-.64, .075, .065)], .021, 'rouille', 14, 6); p.cyl(.027, .030, (-.055, -.03, .080), 'rouille', 16, 'X', b=.003)
    p.lisse([(.485, .03, .078), (.55, .03, .078), (.60, .05, .070), (.655, .07, .048)], .0195, 'rouille', 14, 6); p.tube(cercle(.0205, (.652, .069, .049), 16, 'yz'), .003, 'chrome', 6, ferme=True)
    with p.en(T(-.635, .075, .067), R('Y', 90)): p.tour([(0, -.004), (.045, -.004), (.045, .004), (0, .004)], 'rouille', 3)
    for x, y, z in ((.28, 0, .142), (-.42, .075, .150)): p.lisse([(x, y, z - .003), (x, y, z + .022), (x + .025, y, z + .032), (x + .045, y, z + .024)], .0045, 'acier', 6, 4)
    p.boite((.10, .13, .012), (.28, 0, .006), 'rouille', .002)


@fiche('fut_metal', 'Fût de deux cents litres', (.60, .88, .60), 19, 32, 'casse', 'commun', LIEUX, 'bleu', TOLE, surface=True, conteneur=200)
def _(p, o):
    P = [(0, .012), (.272, .012), (.280, 0), (.288, .001), (.290, .012), (.286, .020)]
    for z in (.30, .58): P += [(.286, z - .024), (.290, z - .014), (.299, z - .004), (.299, z + .004), (.290, z + .014), (.286, z + .024)]
    p.tour(P + [(.286, .858), (.290, .866), (.288, .878), (.280, .880), (.273, .868), (0, .868)], 'bleu', 44)
    p.cyl(.036, .008, (.17, .08, .871), 'bleu', 20, b=.002); p.cyl(.026, .012, (.17, .08, .876), 'acier', 8, b=.002); p.cyl(.018, .008, (-.19, -.09, .871), 'acier', 14, b=.002)


@fiche('portiere', 'Portière d’épave', (1.02, 1.08, .16), 19, 46, 'casse', 'peu commun', LIEUX, 'ocre', TOLE, wall=True)
def _(p, o):
    # peau galbée : bas droit, avant incliné ; x vers l'avant de la voiture
    av = lambda z: .50 - .03 * max(0, (z - .55)) - .06 * max(0, .16 - z); ar = lambda z: -.50 + .05 * max(0, .22 - z)
    y_ = lambda v: .045 + .030 * sin(pi * min(1, v * 1.05)) ** .8
    p.nappe(lambda u, v: (av(.66 * v) + (ar(.66 * v) - av(.66 * v)) * u, y_(v) + (.006 if .60 < v < .66 else 0), .66 * v), 14, 22, 'ocre', ep=.012)
    P = [(ar(z), z) for z in np.linspace(.66, .0, 8)] + [(av(z), z) for z in np.linspace(.0, .66, 8)]
    with p.en(T(0, -.008, 0), XZ): p.plaque([(-x * .985, z) for x, z in P], .055, 'ocre', .004, 1)
    p.facade(.86, .50, .008, (0, -.0100, .33), 'skai', .05, .003); p.facade(.60, .10, .012, (-.03, -.0140, .43), 'noir', .03, .003)
    p.boite((.30, .055, .035), (-.06, -.038, .36), 'noir', .010, 2); p.lisse([(.24, -.016, .46), (.23, -.045, .46), (.17, -.050, .455), (.15, -.045, .45)], .006, 'chrome', 7, 4); p.cyl(.018, .012, (.24, -.020, .46), 'chrome', 16, 'Y', b=.002); p.cyl(.017, .02, (.30, -.022, .27), 'chrome', 16, 'Y', b=.002); p.tube([(.30, -.034, .27), (.36, -.040, .24)], .006, 'chrome', 8); p.cyl(.010, .025, (.36, -.050, .24), 'noir', 12, 'Y', b=.002)
    # cadre de vitre, joint, vitre à demi baissée
    C = [(-.485, .03, .655), (-.470, .018, .92), (-.40, .010, 1.045), (-.30, .008, 1.066), (.02, .008, 1.066), (.12, .010, 1.045), (.26, .016, .90), (.468, .03, .665)]; p.lisse(C, .0135, 'ocre', 8, 5); p.lisse([(x * .965 - .002, y, z - .016 * (z > .8)) for x, y, z in C], .006, 'caoutchouc', 6, 5); p.tube([(.10, .010, 1.045), (.10, .028, .655)], .008, 'noir', 8)
    p.brut([(-.470, .026, .655), (.10, .026, .655), (.10, .018, .86), (-.462, .018, .86)], [[0, 1, 2, 3]], 'verre'); p.boite((.96, .016, .014), (-.008, .052, .662), 'chrome', .003)
    p.boite((.13, .012, .030), (-.36, .074, .555), 'chrome', .004); p.lisse([(-.415, .070, .555), (-.41, .096, .557), (-.36, .100, .557), (-.31, .096, .557), (-.305, .070, .555)], .007, 'chrome', 8, 4); p.cyl(.009, .014, (-.36, .074, .515), 'chrome', 14, 'Y')
    p.boite((.94, .010, .018), (0, .0765, .24), 'chrome', .003)
    for z in (.15, .52): p.boite((.035, .03, .075), (av(z) + .004, .02, z), 'acier', .003); p.cyl(.008, .085, (av(z) + .020, .02, z), 'acier', 10)


@fiche('siege_auto', 'Siège de voiture récupéré', (.52, .96, .62), 15, 48, 'casse', 'peu commun', (), 'cuir', ['cuir', 'skai', 'velours', 'carreaux', 'noir'], seat=True)
def _(p, o):
    for k in (-1, 1): p.boite((.028, .48, .020), (k * .17, .02, .010), 'acier', .002); p.boite((.040, .42, .014), (k * .17, .0, .025), 'noir', .002); [p.boite((.022, .04, .10), (k * .17, y, .075), 'noir', .003) for y in (-.17, .18)]
    p.tube([(-.17, .20, .10), (.17, .20, .10)], .010, 'noir', 8); p.tube([(-.17, -.17, .10), (.17, -.17, .10)], .010, 'noir', 8); p.lisse([(-.09, .205, .10), (-.09, .27, .095), (.09, .27, .095), (.09, .205, .10)], .006, 'acier', 8, 4)
    p.boite((.44, .46, .03), (0, .02, .130), 'noir', .008); p.matelas(.32, .47, .12, (0, .045, .200), 'cuir', .045, .012, True, (6, 7))
    for k in (-1, 1):
        with p.en(T(k * .200, .045, .200), R('Y', 10 * k)): p.coussin((.115, .47, .155), (0, 0, .008), 'cuir', .045, .008, (3, 7), 'cuir')
    for i in range(4): p.tube([(-.135, -.10 + .085 * i, .2705), (0, -.10 + .085 * i, .275), (.135, -.10 + .085 * i, .2705)], .003, 'cuir', 5)
    with p.en(T(0, -.175, .19), R('X', 14)):
        p.boite((.40, .05, .56), (0, -.045, .30), 'noir', .02, 2)
        with p.en(T(0, 0, .30), R('X', -90)):
            p.coussin((.30, .56, .10), (0, 0, .015), 'cuir', .04, .014, (6, 8), 'cuir')
            for i in range(5): p.tube([(-.125, -.20 + .09 * i, .068), (0, -.20 + .09 * i, .076), (.125, -.20 + .09 * i, .068)], .003, 'cuir', 5)
            for k in (-1, 1):
                with p.en(T(k * .185, .03, .015), R('Y', -12 * k)): p.coussin((.115, .46, .135), (0, 0, .012), 'cuir', .045, .008, (3, 7), 'cuir')
        for k in (-1, 1): p.cyl(.006, .09, (k * .055, -.01, .60), 'chrome', 10)
        with p.en(T(0, -.005, .68), R('X', -90)): p.coussin((.25, .13, .08), (0, 0, 0), 'cuir', .035, .008, (5, 3), 'cuir')
    p.cyl(.032, .022, (.228, -.165, .19), 'noir', 20, 'X', b=.004); p.lisse([(.238, -.165, .19), (.248, -.13, .205), (.250, -.06, .215)], .008, 'noir', 8, 4); p.boite((.09, .09, .11), (.19, -.18, .175), 'noir', .012)


@fiche('volant_ancien', 'Volant ancien', (.42, .42, .10), 1.6, 34, 'casse', 'peu commun', (), 'creme', ['creme', 'noir', 'noyer', 'rouge'], wall=True)
def _(p, o):
    c = (0, .045, .21); p.tube(cercle(.196, c, 52, 'xz'), .0128, 'creme', 12, ferme=True); [p.boule(.0085, (c[0] + .196 * cos(a), c[1] - .0095, c[2] + .196 * sin(a)), 'creme', 8, 5) for a in (2 * pi * i / 26 for i in range(26))]
    for a in (-pi / 2, pi / 6, 5 * pi / 6):
        for k in (-1, 1): n = (-sin(a), cos(a)); p.lisse([(.035 * cos(a) + k * .008 * n[0], .020, c[2] + .035 * sin(a) + k * .008 * n[1]), (.11 * cos(a) + k * .010 * n[0], .026, c[2] + .11 * sin(a) + k * .010 * n[1]), (.19 * cos(a) + k * .012 * n[0], .045, c[2] + .19 * sin(a) + k * .012 * n[1])], .0045, 'chrome', 8, 4)
    with p.en(T(0, 0, c[2]), R('X', -90)): p.tour([(0, -.042), (.026, -.042), (.028, .0), (.045, .012), (.048, .022), (.044, .032), (.030, .040), (0, .043)], 'creme', 32); p.tour([(.0455, .014), (.050, .016), (.050, .022), (.0455, .024)], 'chrome', 32)
    p.disque(.024, (0, .0436, c[2]), 'pastille', seg=24); p.tube(cercle(.125, (0, .031, c[2]), 44, 'xz')[23:44], .004, 'chrome', 7)


@fiche('calandre', 'Calandre murale à phares', (1.12, .36, .17), 11, 72, 'casse', 'rare', (), 'chrome', ['chrome', 'noir', 'rouge', 'creme'], wall=True, light=dict(color='#ffe6b0', power=1.8))
def _(p, o):
    p.facade(1.12, .34, .030, (0, -.050, .18), 'chrome', .15, .008, n=10); p.facade(1.075, .295, .010, (0, -.044, .18), 'noir', .13, .003, n=10)
    for i in range(9): z = .065 + .0288 * i; w = .52; p.boite((w, .022, .010), (0, -.034, z), 'chrome', .003)
    for x in (-.255, 0, .255): p.boite((.014, .028, .27), (x, -.034, .18), 'chrome', .004)
    p.cyl(.048, .020, (0, -.012, .18), 'chrome', 32, 'Y', b=.004); p.disque(.041, (0, -.0015, .18), 'pastille', seg=28)
    for k in (-1, 1):
        with p.en(T(k * .405, -.06, .18), R('X', -90)): p.tour([(0, 0), (.110, 0), (.116, .03), (.124, .066), (.125, .080), (.119, .090), (.111, .086), (.107, .070), (0, .062)], 'chrome', 44); p.tour([(0, .024), (.03, .026), (.06, .036), (.09, .056), (.108, .076)], 'chrome', 40); p.cyl(.012, .03, (0, 0, .038), 'chrome', 14); p.boule(.014, (0, 0, .058), 'lampe', 12, 8); p.tour([(.108, .070), (.108, .076), (.09, .092), (.05, .104), (0, .108)], 'verre', 40)
        for i in range(7): x = -.075 + .025 * i; q = lambda s: .0755 + .0325 * max(0, 1 - (s / .108) ** 2) ** .8; p.tube([(k * .405 + x, -.06 + q(math.hypot(x, z)) + .0006, .18 + z) for z in np.linspace(-1, 1, 9) * math.sqrt(.098 ** 2 - x * x)], .0014, 'verre', 4)
        p.boite((.032, .02, .012), (k * .405, .025, .302), 'chrome', .003)


@fiche('pare_chocs', 'Pare-chocs chromé', (1.50, .20, .26), 9, 44, 'casse', 'peu commun', LIEUX, 'chrome', ['chrome', 'acier', 'rouille', 'noir'])
def _(p, o):
    axe = lambda u: Vector(((u - .5) * 1.50 * (1 - .02 * abs(2 * u - 1) ** 6), .115 - .20 * abs(2 * u - 1) ** 5, .10))
    pr = [(0, -.070), (.020, -.074), (.034, -.050), (.038, -.015), (.031, 0), (.038, .015), (.034, .050), (.020, .074), (0, .070)]
    def f(u, v): i = min(len(pr) - 2, int(v * (len(pr) - 1))); t = v * (len(pr) - 1) - i; a, b = pr[i], pr[i + 1]; e = 1 - .25 * abs(2 * u - 1) ** 10; q = axe(u); n = (axe(min(1, u + .01)) - axe(max(0, u - .01))).normalized(); n = Vector((-n.y, n.x, 0)); return q + n * (a[0] + (b[0] - a[0]) * t) + Vector((0, 0, (a[1] + (b[1] - a[1]) * t) * e))
    p.nappe(lambda u, v: f(1 - u, v), 44, 16, 'chrome', ep=.0025)
    for k in (-1, 1):
        x = k * .30; p.loft([[(x + a * s, .112 + .052 * t * s * .9, z) for a, t in ((-.022, 0), (.022, 0), (.024, .6), (.012, 1), (-.012, 1), (-.024, .6))] for z, s in ((.012, .7), (.035, 1), (.165, 1), (.188, .7))], 'chrome', True, True); p.boite((.008, .012, .11), (x, .1635, .10), 'caoutchouc', .003); p.boite((.05, .214, .008), (k * .42, .027, .10), 'rouille', .002); p.boite((.05, .008, .05), (k * .42, -.076, .10), 'rouille', .002)
    p.facade(.24, .055, .003, (0, .1472, .10), 'ceramique', .006, .001)


@fiche('bloc_moteur', 'Bloc moteur de casse', (.62, .60, .46), 78, 96, 'casse', 'peu commun', LIEUX, 'fonte', ['fonte', 'rouille', 'bleu', 'vert'], surface=True)
def _(p, o):
    # berceau en bois
    for k in (-1, 1): p.boite((.075, .44, .07), (k * .19, 0, .035), 'vieux_bois', .003, 1, 1)
    p.boite((.50, .06, .035), (0, .13, .0875), 'vieux_bois', .003, 1, 0); p.boite((.50, .06, .035), (0, -.13, .0875), 'vieux_bois', .003, 1, 0)
    p.boite((.42, .19, .085), (0, 0, .145), 'noir', .018, 2); p.boite((.47, .235, .012), (0, 0, .188), 'fonte', .003); p.boite((.46, .215, .20), (0, 0, .29), 'fonte', .012, 2)
    for i in range(4): p.cyl(.050, .010, (-.165 + .11 * i, .109, .30), 'fonte', 24, 'Y', b=.003); p.cyl(.020, .008, (-.165 + .11 * i, .114, .24), 'rouille', 16, 'Y', b=.002)
    p.boite((.465, .205, .010), (0, 0, .393), 'cuivre', .001); p.boite((.46, .20, .075), (0, 0, .434), 'alu', .008, 2); p.boite((.43, .135, .045), (0, 0, .492), 'rouge', .016, 3); p.cyl(.026, .022, (.13, 0, .522), 'noir', 20, b=.004); [p.cyl(.010, .008, (x, 0, .517), 'acier', 6) for x in (-.17, -.02)]
    for i in range(4):
        x = -.165 + .11 * i; p.lisse([(x, -.095, .43), (x, -.135, .425), (x + (0 - x) * .15, -.165, .37), (x + (0 - x) * .3, -.170, .33)], .0165, 'rouille', 10, 5); p.boite((.055, .010, .05), (x, -.104, .43), 'rouille', .002)
        p.lisse([(x, .095, .44), (x, .135, .45), (x, .165, .475)], .017, 'alu', 10, 4); p.cyl(.006, .035, (x, .06, .485), 'ceramique', 10); p.lisse([(x, .06, .50), (x + .01, .085, .535), (x * .6 + .06, .10, .545), (x * .3 + .11, .09, .52)], .0045, 'caoutchouc', 6, 5)
    p.tube([(-.13, -.170, .325), (.13, -.170, .325)], .021, 'rouille', 12); p.lisse([(0, -.170, .32), (0, -.185, .25), (0, -.19, .20)], .022, 'rouille', 12, 4); p.cyl(.026, .40, (0, .170, .483), 'alu', 16, 'X', b=.006)
    # distribution, poulies et courroie
    p.boite((.022, .20, .27), (-.240, 0, .32), 'alu', .008, 2)
    Q = [(0, .205, .070), (-.055, .405, .045), (.075, .37, .036)]
    for y, z, r in Q: p.cyl(r, .022, (-.264, y, z), 'acier', 28, 'X', b=.003); p.cyl(r * .35, .030, (-.264, y, z), 'noir', 14, 'X', b=.002)
    B = [(-.264, y + (r + .002) * cos(math.radians(a)), z + (r + .002) * sin(math.radians(a))) for (y, z, r), A in zip(Q, (range(190, 351, 20), range(75, 186, 18), range(0, 66, 16))) for a in A]; B = B[:9] + B[16:] + B[9:16]; p.tube(B, .005, 'caoutchouc', 5, ferme=True)
    p.cyl(.115, .022, (.246, 0, .235), 'acier', 40, 'X', b=.002); p.tube(cercle(.1155, (.246, 0, .235), 40, 'yz'), .004, 'acier', 4, ferme=True); [p.cyl(.008, .010, (.260, .045 * cos(a), .235 + .045 * sin(a)), 'acier', 6, 'X') for a in (2 * pi * i / 6 for i in range(6))]
    p.cyl(.040, .085, (.05, .150, .235), 'orange', 24, 'Y', b=.006); [p.lisse([(k * .20, 0, .47), (k * .20, 0, .50), (k * .20, .018, .515), (k * .20, 0, .53), (k * .20, -.016, .518)], .005, 'acier', 6, 4) for k in (-1, 1)]


@fiche('palette', 'Palette de manutention', (1.20, .145, .80), 18, 9, 'transport', 'commun', LIEUX, 'vieux_bois', ['vieux_bois', 'bois_clair'], surface=True)
def _(p, o):
    r = p.rnd
    for i in range(7): L = .143 if i in (0, 3, 6) else .098; p.boite((1.20, L, .021), (r.uniform(-.003, .003), (-.3285, -.198, -.099, 0, .099, .198, .3285)[i] + r.uniform(-.001, .001), .1340), 'vieux_bois', .002, 1, 0)
    for x in (-.5275, 0, .5275):
        p.boite((.143, .80, .021), (x, 0, .1135), 'vieux_bois', .002, 1, 1)
        for y in (-.35, 0, .35): p.boite((.143 if x else .10, .098, .083), (x, y, .062), 'vieux_bois', .003, 1, 0); p.vis([(x + a, y + b, .1448) for a, b in ((-.035, -.02), (.035, .02))], 'acier', .0045, 'Z', .0016)
    for y in (-.35, 0, .35): p.boite((1.20, .098, .021), (0, y, .0105), 'vieux_bois', .002, 1, 0)


@fiche('tole_ondulee', 'Tôles ondulées', (.86, .075, 1.60), 12, 12, 'casse', 'commun', LIEUX, 'rouille', ['rouille', 'acier', 'alu', 'vert'], abri=True)
def _(p, o):
    for i, (dx, dy, a, m) in enumerate(((0, 0, 0, 'acier'), (0, -.015, .3, 'rouille'), (0, .012, -.3, 'rouille'))):
        with p.en(T(dx, dy, .010 + .0098 * i), R('Z', a)): p.nappe(lambda u, v: (.42 * (2 * u - 1), .78 * (2 * v - 1), .009 * cos(2 * pi * u * 11) + (.022 * u ** 5 * v ** 4 if i == 2 else 0)), 88, 4, m, ep=.0012)
    p.vis([(.42 * (2 * k / 11 - 1), y, .0405) for k in (2, 5, 8) for y in (-.70, .68)], 'acier', .008, 'Z', .005)
    q = o.lointain(); q.nappe(lambda u, v: (.42 * (2 * u - 1), .78 * (2 * v - 1), .034 + .010 * cos(2 * pi * u * 11)), 22, 1, 'rouille', ep=.030)


@fiche('caisse_pieces', 'Bac de pièces détachées', (.44, .26, .32), 4.5, 26, 'casse', 'commun', LIEUX, 'bleu', TOLE, conteneur=25)
def _(p, o):
    e = .0025; p.boite((.38, .27, e), (0, 0, .008), 'bleu', 0)
    for k in (-1, 1):
        p.nappe(lambda u, v: (k * (.19 + .015 * v), -k * (.135 + .012 * v) * (1 - 2 * u), .007 + .225 * v), 1, 1, 'bleu', ep=e); p.nappe(lambda u, v: (k * (.19 + .015 * v) * (1 - 2 * u), k * (.135 + .012 * v), .007 + .225 * v), 1, 1, 'bleu', ep=e)
        p.lisse([(k * .2035, -.055, .175), (k * .220, -.055, .165), (k * .222, 0, .160), (k * .220, .055, .165), (k * .2035, .055, .175)], .005, 'acier', 7, 4); p.boite((.030, .27, .010), (k * .16, 0, .005), 'bleu', .002)
    [p.boite((.420, .009, .009), (0, k * .147, .232), 'bleu', .002) for k in (-1, 1)]; [p.boite((.009, .300, .009), (k * .205, 0, .232), 'bleu', .002) for k in (-1, 1)]; p.boite((.12, .008, .055), (0, .143, .13), 'papier', .001)
    C = o.contenu('pieces')
    def engrenage(M_, r, l, n, m):
        with C.en(M_):
            C.tour([(.010, 0), (r, 0), (r, l), (r * .8, l), (r * .75, l * .7), (r * .4, l * .7), (r * .36, l), (.010, l), (.010, 0)], m, 28)
            for i in range(n):
                with C.en(R('Z', 360 * i / n)): C.boite((.009, 2 * pi * r / n * .5, l), (r + .003, 0, l / 2), m, .001)
    engrenage(T(-.09, 0, .012), .070, .022, 24, 'acier'); engrenage(T(.075, .03, .012), .048, .026, 18, 'rouille'); engrenage(T(-.06, -.02, .036) @ R('X', 12), .042, .02, 16, 'laiton')
    with C.en(T(.10, -.06, .050), R('Y', 90)): C.cyl(.026, .10, (0, 0, 0), 'acier', 20, b=.003); C.cyl(.034, .02, (0, 0, .02), 'acier', 20, b=.002)


@fiche('enjoliveurs', 'Collection d’enjoliveurs', (1.02, .72, .05), 3.6, 58, 'casse', 'peu commun', (), 'chrome', ['chrome', 'acier', 'laiton'], wall=True, lot=True)
def _(p, o):
    for i, (x, z, r, n) in enumerate(((-.33, .54, .175, 10), (.03, .52, .19, 0), (.36, .55, .155, 6), (-.30, .17, .165, 16), (.06, .15, .145, 5), (.36, .20, .185, 12))):
        with p.en(T(x, -.025, z), R('X', -90)):
            p.tour([(0, 0), (r * .97, 0), (r, .004), (r * .97, .012), (r * .86, .010), (r * .80, .014), (r * .55, .026), (r * .38, .024), (r * .33, .034), (r * .2, .042), (0, .044)], ['chrome'] * 4 + ['acier' if i % 2 else 'chrome'] * 2 + ['chrome'] * 4, 44)
            for k in range(n):
                with p.en(R('Z', 360 * k / n), T(r * .66, 0, .019), R('Y', 14)): p.boite((r * .24, .011 if n > 8 else .020, .010), (0, 0, 0), ('noir', 'chrome', 'rouge')[i % 3], .003)
        if i in (1, 5): p.disque(r * .17, (x, .0186, z), 'pastille', seg=20)


@fiche('amortisseur', 'Amortisseur à ressort', (.14, .13, .52), 5, 22, 'casse', 'commun', LIEUX, 'rouge', TOLE)
def _(p, o):
    with p.en(T(0, 0, .065), R('X', 90)):
        p.cyl(.027, .22, (0, 0, .13), 'noir', 22, b=.003); p.cyl(.010, .24, (0, 0, -.09), 'chrome', 14); p.tour([(.012, .16), (.055, .165), (.058, .172), (.050, .178), (.012, .178), (.012, .16)], 'acier', 28); p.tour([(.008, -.175), (.054, -.172), (.057, -.165), (.050, -.158), (.008, -.158), (.008, -.175)], 'acier', 28)
        p.ressort(.047, .325, 6.5, .0072, (0, 0, -.158), 'rouge', 16)
        for z in (.238, -.235): p.cyl(.021, .034, (0, 0, z), 'acier', 20, 'X', b=.002); p.cyl(.013, .046, (0, 0, z), 'caoutchouc', 16, 'X'); p.cyl(.006, .056, (0, 0, z), 'acier', 10, 'X')
        p.cyl(.013, .05, (0, 0, -.198), 'acier', 14)
    q = o.lointain()
    with q.en(T(0, 0, .065), R('X', 90)): q.tour([(0, -.175), (.054, -.172), (.054, -.158)] + [(.052 if i % 2 else .034, -.158 + .0406 * i) for i in range(1, 8)] + [(.054, .166), (.054, .178), (0, .18)], ['acier'] * 2 + ['rouge'] * 7 + ['acier'] * 3, 4, a0=45, a1=405); q.cyl(.021, .045, (0, 0, .238), 'acier', 4, 'X'); q.cyl(.021, .045, (0, 0, -.2), 'acier', 4, 'X')


@fiche('cone_chantier', 'Cône de chantier', (.36, .52, .36), 1.9, 8, 'route', 'commun', (), 'orange', ['orange', 'rouge', 'ocre'])
def _(p, o):
    p.dalle(.36, .36, .024, (0, 0, .0), 'noir', .05, .006); p.tourne((0, 0, .020), 1, [(.140, 0), (.135, .006), (.122, .012), (.086, .185), (.0855, .188)], 'orange', 36); p.tourne((0, 0, .020), 1, [(.0855, .188), (.0865, .189), (.062, .303), (.061, .304)], 'blanc', 36); p.tourne((0, 0, .020), 1, [(.061, .304), (.028, .468), (.026, .486), (.029, .494), (.025, .499), (.019, .494), (.018, .40), (0, .40)], 'orange', 36)


@fiche('panneau_route', 'Panneau de signalisation récupéré', (.60, .54, .045), 3.4, 26, 'route', 'peu commun', (), 'ocre', ['ocre', 'creme', 'blanc', 'rouille'], wall=True)
def _(p, o):
    def tri(s, r, z0): return [(x, z) for a in (90, 210, 330) for x, z in [(s * cos(math.radians(a)) * 1 + r * cos(math.radians(a + d)), z0 + s * sin(math.radians(a)) + r * sin(math.radians(a + d))) for d in (-60, -30, 0, 30, 60)]]
    for s, r, y, ep, m in ((.27, .055, -.014, .010, 'acier'), (.262, .050, -.005, .004, 'rouge'), (.190, .035, -.0025, .0030, 'ocre')):
        with p.en(T(0, y, 0), XZ): p.plaque(tri(s, r, .185), ep, m, .001, 1)
    # un virage dangereux : route en S
    C = courbe([(-.035, 0, .075), (-.030, 0, .125), (.030, 0, .175), (.028, 0, .225), (-.020, 0, .262)], 6)
    p.nappe(lambda u, v: (lambda i: tuple(C[i] + Vector(((u - .5) * -.030 * (1 - .0 * v), .0014, 0))))(min(len(C) - 1, int(round(v * (len(C) - 1))))), 1, len(C) - 1, 'noir', ep=.0012); p.brut([(.014, .0014, .247), (-.030, .0014, .300), (-.055, .0014, .250), (.014, -.001, .247), (-.030, -.001, .300), (-.055, -.001, .250)], [[2, 1, 0], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], 'noir')
    p.boite((.44, .024, .030), (0, -.017, .10), 'acier', .002); p.boite((.24, .024, .030), (0, -.017, .27), 'acier', .002)
    for x, z in ((-.12, .11), (.09, .30)): p.nappe(lambda u, v: (x + .045 * (.5 - u) * sin(pi * (.1 + .8 * v)), .0015, z + .05 * (v - .5)), 4, 4, 'rouille', ep=.0015)


construit('casse', 'Casse et récupération')
