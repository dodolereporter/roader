"""Famille commerce : café, boulangerie, épicerie et marché de village."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

BOISERIES = ['noyer', 'bois_clair', 'vert', 'creme', 'rouge', 'bleu', 'bois_peint']
VILLAGE = ('bocage', 'mediterranee', 'delta', 'montagne')


def baguette(p, M_, l=.56, r=.030):
    """Baguette bombée, grignes claires sur le dessus."""
    with p.en(M_):
        p.tube([(-l / 2 + l * i / 12, 0, 0) for i in range(13)], [r * (.25 + .75 * (1 - abs(2 * i / 12 - 1) ** 4)) * (1 + .05 * (i % 2)) for i in range(13)], 'pain', 8)
        for i in range(5):
            x = -l * .36 + l * .18 * i; p.boule(.5, (x, 0, r * .80), 'creme_tissu', 8, 5, (.066, .016, .013))


def miche(p, c, r):
    with p.en(T(*c)):
        p.boule(r, (0, 0, r * .52), 'pain', 16, 10, (1, 1, .55), None)
        for a in (0, 90):
            with p.en(R('Z', a)): p.boule(.5, (0, 0, r * 1.035), 'creme_tissu', 8, 5, (r * 1.1, r * .12, r * .06))


def cagette(p, w=.50, d=.32, h=.17, m='bois_clair'):
    for sx in (-1, 1):
        for sy in (-1, 1): p.boite((.022, .022, h + .02), (sx * (w / 2 - .018), sy * (d / 2 - .018), (h + .02) / 2), m, .001, 1, 2)
        for i in range(3): p.boite((.006, d - .006, .040), (sx * (w / 2 - .004), 0, .032 + i * .055), m, .001, 1, 1)
    for sy in (-1, 1):
        for i in range(3): p.boite((w, .006, .040), (0, sy * (d / 2 - .004), .032 + i * .055), m, .001, 1, 0)
    for i in range(6): p.boite((w - .012, .044, .006), (0, -d / 2 + .035 + i * (d - .07) / 5, .012), m, .001, 1, 0)


@fiche('comptoir_bar', 'Comptoir de café en zinc', (1.80, 1.10, .62), 92, 260, 'années 60', 'peu commun', VILLAGE, 'noyer', BOISERIES, surface=True, plan=1.10, conteneur=80)
def _(p, o):
    w = 1.74
    p.boite((w - .06, .46, .08), (0, 0, .04), 'noir', .003); p.boite((w, .022, .94), (0, .245, .55), 'noyer', .002, 1, 2)
    for k in (-1, 1): p.boite((.022, .50, .94), (k * (w / 2 - .011), .006, .55), 'noyer', .002, 1, 2)
    p.boite((w - .044, .48, .020), (0, -.004, .09), 'noyer', .001, 1, 0); p.boite((w - .044, .44, .018), (0, -.02, .56), 'noyer', .001, 1, 0); p.boite((.02, .46, .92), (0, -.014, .55), 'noyer', .001, 1, 2); p.boite((w - .04, .48, .02), (0, -.004, 1.02), 'noyer', .001, 1, 0)
    for i in range(5):  # façade à cadres et moulures
        x = -.68 + .34 * i
        for k in (-1, 1): p.boite((.030, .012, .72), (x + k * .13, .261, .56), 'noyer', .004, 1, 2); p.boite((.29, .012, .030), (x, .2612, .56 + k * .345), 'noyer', .004, 1, 0)
        p.boite((.20, .006, .60), (x, .258, .56), 'noyer', .003, 1, 2)
    p.dalle(1.80, .62, .040, (0, 0, 1.028), 'noyer', .035, .006); p.dalle(1.798, .618, .030, (0, 0, 1.068), 'inox', .034, .010); p.vis([(x, .310, 1.083) for x in (-.8, -.4, 0, .4, .8)], 'laiton', .006)
    # barre de pieds en laiton
    p.tube([(-.86, .345, .16), (.86, .345, .16)], .016, 'laiton', 14)
    for x in (-.8, 0, .8): p.lisse([(x, .254, .16), (x, .30, .150), (x, .345, .16)], .009, 'laiton', 8, 4); p.cyl(.026, .008, (x, .259, .16), 'laiton', 16, 'Y', b=.002)
    c = o.contenu('verres')
    for i in range(6):
        for j in range(2): c.tourne((-.72 + .10 * i, -.10 + .11 * j, .569), 1, [(0, 0), (.026, 0), (.034, .10), (.032, .10), (.025, .008), (0, .008)], 'verre', 14)


@fiche('machine_cafe', 'Machine à café à leviers', (.62, .60, .46), 38, 380, 'années 60', 'rare', VILLAGE, 'chrome', None, chauffe=1)
def _(p, o):
    for sx in (-1, 1):
        for sy in (-1, 1): p.cyl(.018, .04, (sx * .24, sy * .15, .02), 'caoutchouc', 14, b=.004)
    p.boite((.60, .42, .07), (0, 0, .073), 'inox', .012, 2); p.boite((.52, .20, .006), (0, .10, .110), 'acier', .001)
    for i in range(16): p.boite((.010, .18, .006), (-.24 + .032 * i, .10, .115), 'chrome', .001)
    p.boite((.58, .17, .20), (0, -.115, .205), 'rouge', .010, 2); p.boite((.60, .36, .15), (0, -.02, .375), 'chrome', .035, 3); p.boite((.46, .006, .05), (0, .160, .385), 'rouge', .002); p.facade(.10, .05, .006, (0, .165, .385), 'laiton', .01, .001)
    for k in (-1, 1):  # groupes, porte-filtres et leviers
        x = k * .15; p.cyl(.042, .055, (x, .115, .285), 'chrome', 24, b=.005); p.cyl(.036, .028, (x, .115, .247), 'chrome', 24, b=.004); p.tube([(x, .150, .247), (x, .20, .246), (x, .262, .236)], [.008, .014, .016], 'noir', 12); [p.tube([(x + s * .004, .115, .236), (x + s * .014, .115, .214)], .005, 'chrome', 8) for s in (-1, 1)]
        p.cyl(.026, .10, (x, .115, .48), 'chrome', 22, b=.006); p.lisse([(x, .115, .505), (x, .155, .535), (x, .165, .58)], .007, 'chrome', 8, 4); p.boule(.018, (x, .166, .582), 'noir', 14, 10)
        p.lisse([(k * .272, .13, .33), (k * .272, .16, .325), (k * .272, .165, .27), (k * .272, .155, .20)], .005, 'chrome', 8, 4); p.cyl(.014, .02, (k * .272, .165, .34), 'noir', 14, 'Y', b=.003)
    for z, l in ((.455, .57), (.535, .57)):  # galerie chauffe-tasses
        if z > .5: p.tube([(-.285, .13, z), (.285, .13, z), (.285, -.17, z), (-.285, -.17, z)], .005, 'chrome', 8, ferme=True)
    [p.cyl(.004, .10, (sx * .285, y, .485), 'chrome', 8) for sx in (-1, 1) for y in (.13, -.17)]
    for i in range(5): tasse(p, T(-.21 + .105 * i, -.10, .4495) @ R('Z', 40 * i), 'ceramique', 'ceramique', .058, .034, False, 18)
    with p.en(T(0, .1595, .455)): p.cyl(.030, .02, (0, 0, 0), 'chrome', 24, 'Y', b=.003)
    p.cyl(.025, .003, (0, .170, .455), 'ceramique', 24, 'Y'); p.boite((.002, .002, .018), (.004, .172, .460), 'rouge', 0)


@fiche('tabouret_bar', 'Tabouret de comptoir', (.40, .80, .40), 6, 34, 'années 60', 'commun', VILLAGE, 'skai', ['skai', 'cuir', 'noyer', 'vert'], seat=True)
def _(p, o):
    p.tour([(0, .004), (.17, .004), (.19, 0), (.20, .006), (.195, .016), (.06, .034), (.034, .05), (.030, .09), (.028, .40), (.022, .41), (.021, .70), (.06, .712), (0, .712)], 'chrome', 36)
    p.tube(cercle(.15, (0, 0, .30), 36), .010, 'chrome', 10, ferme=True); [p.tube([(.024 * cos(a), .024 * sin(a), .30), (.15 * cos(a), .15 * sin(a), .30)], .007, 'chrome', 8) for a in (0, 2.094, 4.188)]
    p.tour([(0, .708), (.165, .708), (.178, .720), (.185, .745), (.178, .778), (.150, .795), (.08, .800), (0, .796)], 'skai', 40); p.tube(cercle(.1835, (0, 0, .738), 44), .006, 'chrome', 8, ferme=True); p.tube(cercle(.150, (0, 0, .7945), 40), .003, 'skai', 6, ferme=True); p.cyl(.012, .008, (0, 0, .797), 'skai', 14, b=.003)
    q = o.lointain(); q.tour([(0, 0), (.195, 0), (.19, .02), (.035, .06), (.022, .40)], 'chrome', 8); q.tour([(.022, .40), (.022, .70)], 'chrome', 6); q.tour([(0, .69), (.18, .70), (.195, .745), (.17, .79), (0, .80)], 'rouge', 9)



@fiche('gueridon', 'Guéridon de terrasse', (.60, .74, .60), 14, 48, 'années 60', 'commun', VILLAGE, 'pierre', None, surface=True, plan=.74)
def _(p, o):
    for i in range(3):
        a = 2 * pi * i / 3 + pi / 2; c, s = cos(a), sin(a); p.lisse([(.022 * c, .022 * s, .20), (.09 * c, .09 * s, .13), (.17 * c, .17 * s, .045), (.235 * c, .235 * s, .016), (.262 * c, .262 * s, .030)], [.016 - .0003 * k for k in range(21)], 'fonte', 10, 5); p.cyl(.017, .012, (.238 * c, .238 * s, .006), 'fonte', 12, b=.002)
    p.tour([(0, .15), (.030, .15), (.036, .18), (.028, .21), (.020, .24), (.018, .40), (.028, .42), (.028, .44), (.018, .46), (.019, .64), (.034, .67), (.040, .69), (0, .69)], 'fonte', 20)
    for i in range(4): a = pi / 2 * i + .78; p.tube([(.025 * cos(a), .025 * sin(a), .685), (.20 * cos(a), .20 * sin(a), .706)], .008, 'fonte', 8)
    p.tour([(0, .704), (.285, .704), (.294, .710), (.296, .722), (.292, .735), (.284, .740), (0, .740)], 'pierre', 56); p.tour([(.2945, .708), (.300, .709), (.300, .733), (.2945, .734)], 'laiton', 56)


@fiche('chaise_terrasse', 'Chaise de terrasse cannée', (.46, .88, .54), 3.6, 46, 'années 60', 'commun', VILLAGE, 'vert', ['vert', 'rouge', 'bleu', 'creme', 'noir'], seat=True)
def _(p, o):
    for k in (-1, 1):
        p.lisse([(k * .205, -.235, 0), (k * .200, -.205, .24), (k * .196, -.185, .45), (k * .200, -.215, .66), (k * .175, -.245, .80)], .0125, 'rotin', 10, 5); p.lisse([(k * .195, .215, 0), (k * .192, .205, .24), (k * .188, .190, .445)], .0125, 'rotin', 10, 5)
        p.lisse([(k * .200, -.225, .13), (k * .198, 0, .15), (k * .196, .212, .13)], .008, 'rotin', 8, 5); p.lisse([(k * .197, -.19, .28), (k * .200, 0, .405), (k * .192, .195, .28)], .008, 'rotin', 8, 6)
    p.lisse([(-.175, -.245, .80), (-.10, -.256, .858), (0, -.260, .868), (.10, -.256, .858), (.175, -.245, .80)], .0125, 'rotin', 10, 5)
    for y, z in ((-.222, .16), (.209, .16)): p.tube([(-.198, y, z), (.198, y, z)], .008, 'rotin', 8)
    p.tube([(x, y, .447) for x, y in arrondi(.40, .40, .06, 5)], .0125, 'rotin', 10, ferme=True)
    f = lambda u, v: 'vert' if int(u * 9) % 2 == 1 or int(v * 9) % 2 == 1 else 'creme'
    p.nappe(lambda u, v: (.194 * (2 * u - 1), .194 * (2 * v - 1), .455 - .012 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)), 9, 9, f, ep=.005)
    p.nappe(lambda u, v: (-(.192 - .02 * v * v) * (2 * u - 1), -.197 - .055 * v - .012 * (1 - (2 * u - 1) ** 2), .50 + .32 * v + .032 * v * (1 - (2 * u - 1) ** 2)), 9, 9, f, ep=.005); p.tube([(-.197, -.193, .50), (0, -.206, .50), (.197, -.193, .50)], .008, 'rotin', 8)
    q = o.lointain(); q.boite((.41, .41, .024), (0, 0, .447), 'rotin', 0); q.boite((.37, .37, .004), (0, 0, .461), 'creme', 0)
    for k in (-1, 1): q.boite((.024, .024, .44), (k * .193, .205, .22), 'rotin', 0); q.boite((.024, .024, .46), (k * .200, -.215, .23), 'rotin', 0); q.boite((.012, .42, .016), (k * .197, 0, .14), 'rotin', 0)
    with q.en(T(0, -.222, .66), R('X', 9)): q.boite((.41, .020, .36), (0, 0, .01), 'rotin', 0); q.boite((.36, .026, .31), (0, 0, .01), 'creme', 0); [q.boite((w, .028, h), (x, 0, z), 'vert', 0) for w, h, x, z in ((.030, .31, -.10, .01), (.030, .31, .10, .01), (.36, .030, 0, -.06), (.36, .030, 0, .08))]



@fiche('ardoise_menu', 'Ardoise de trottoir', (.60, 1.05, .52), 7, 24, 'route', 'commun', VILLAGE, 'noyer', BOISERIES)
def _(p, o):
    for k in (-1, 1):
        with p.en(T(0, k * .018, 1.02), R('X', k * 13)):
            for sx in (-1, 1): p.boite((.040, .022, 1.04), (sx * .270, 0, -.505), 'noyer', .003, 1, 2)
            for z in (-.025, -.86): p.boite((.50, .022, .050), (0, 0, z), 'noyer', .003, 1, 0)
            p.boite((.505, .008, .80), (0, 0, -.44), 'cadran', 0)
            with p.en(Matrix() if k > 0 else R('Z', 180)): p.image(.50, .785, (0, .0048, -.44), 'ardoise', 'imprime')
        p.boite((.05, .02, .03), (k * .2, 0, 1.025), 'laiton', .003); 
    for s in (-1, 1): p.tube([(s * .27, -.150, .40), (s * .27, .150, .40)], .003, 'acier', 6)


@fiche('presentoir_pain', 'Présentoir à baguettes', (1.10, 1.70, .46), 28, 95, 'route', 'peu commun', VILLAGE, 'bois_clair', ['bois_clair', 'noyer', 'vieux_bois'], conteneur=60)
def _(p, o):
    w = 1.10
    for k in (-1, 1): p.flanc([(-.22, 0), (.23, 0), (.23, .55), (.10, 1.60), (.04, 1.70), (-.22, 1.70)], .024, k * (w / 2 - .012) - .012, 'bois_clair', .003, 2)
    p.boite((w - .048, .010, 1.60), (0, -.214, .88), 'bois_clair', 0, 1, 2); p.boite((w - .048, .018, .10), (0, .205, .055), 'bois_clair', .002, 1, 0); p.boite((w - .048, .42, .018), (0, -.004, .11), 'bois_clair', .001, 1, 0)
    # bac haut incliné pour les baguettes debout
    with p.en(T(0, 0, .66), R('X', 12)): p.boite((w - .05, .37, .016), (0, -.012, 0), 'bois_clair', .001, 1, 0)
    p.boite((w - .048, .016, .14), (0, .186, .72), 'bois_clair', .002, 1, 0); [p.boite((.010, .30, .30), (x, -.05, .80), 'bois_clair', .001, 1, 1) for x in (-.26, 0, .26)]; p.tube([(-w / 2 + .02, .085, 1.15), (w / 2 - .02, .085, 1.15)], .009, 'laiton', 10); p.boite((w - .048, .24, .018), (0, -.095, 1.36), 'bois_clair', .002, 1, 0)
    p.image(.50, .173, (0, -.2085, 1.545), 'ens_boulangerie', 'imprime'); [p.facade(.07, .046, .004, (x, .1955, .72), 'papier', .003, .0005) for x in (-.39, -.13, .13, .39)]; [p.image(.062, .040, (x, .1978, .72), 'prix') for x in (-.39, -.13, .13, .39)]
    c = o.contenu('pain'); r = c.rnd
    for i in range(12): x = -.39 + .26 * (i // 3) + .072 * (i % 3 - 1); baguette(c, T(x, .02 - .04 * (i % 2), .985) @ R('X', 9) @ R('Y', 90), .56, .029)
    for i in range(4): miche(c, (-.38 + .25 * i, 0, .120), .105)


@fiche('vitrine_patisserie', 'Vitrine à pâtisseries', (1.20, 1.28, .70), 88, 310, 'années 60', 'rare', VILLAGE, 'creme', ['creme', 'vert', 'rose', 'bleu', 'noyer'], surface=True, conteneur=40, light=dict(color='#ffe6bd', power=1.0))
def _(p, o):
    w = 1.20
    p.boite((w - .06, .58, .07), (0, 0, .035), 'noir', .003); p.boite((w, .66, .64), (0, 0, .39), 'creme', .014, 2); p.boite((w + .0, .68, .018), (0, 0, .715), 'chrome', .004)
    for x in (-.39, 0, .39): p.boite((.34, .008, .48), (x, .332, .39), 'creme', .003); [p.boite((.30, .008, .016), (x, .338, .39 + k * .21), 'creme', .003) for k in (-1, 1)]; [p.boite((.016, .008, .436), (x + k * .142, .338, .39), 'creme', .003) for k in (-1, 1)]
    for k in (-1, 1): p.boite((.014, .62, .010), (k * .590, 0, .729), 'chrome', .001); [p.boite((.016, .016, .54), (k * .588, y, .995), 'chrome', .002) for y in (-.31, )]; p.lisse([(k * .588, .312, .72), (k * .588, .322, .95), (k * .588, .255, 1.19), (k * .588, .10, 1.262)], .008, 'chrome', 8, 5)
    p.nappe(lambda u, v: (.582 * (1 - 2 * u), *[(.312, .73), (.322, .84), (.318, .95), (.295, 1.08), (.255, 1.18), (.185, 1.235), (.10, 1.262)][round(v * 6)]), 1, 6, 'verre'); p.dalle(w, .44, .016, (0, -.10, 1.262), 'chrome', .012, .003)
    for k in (-1, 1): p.brut([(k * .584, y, z) for y, z in [(-.30, .73), (.312, .73), (.318, .95), (.255, 1.18), (.10, 1.262), (-.30, 1.262)]], [list(range(6)) if k > 0 else list(range(6))[::-1]], 'verre')
    for z, d in ((.735, .56), (.985, .44)): p.boite((1.166, d, .010), (0, -.02 - (.56 - d) / 2, z), 'ceramique' if z < .8 else 'verre', .001)
    [p.boite((1.17, .012, .012), (0, y, .976), 'chrome', .002) for y in (-.31, .13)]; [p.tube([(k * .585, .13, .976), (k * .588, .318, .975)], .005, 'chrome', 6) for k in (-1, 1)]; p.tube([(-.55, .075, 1.252), (.55, .075, 1.252)], .010, 'tube_froid', 10)
    c = o.contenu('gateaux')
    for i in range(7): x = -.48 + .16 * i; c.tourne((x, .12, .740), 1, [(0, 0), (.040, 0), (.052, .022), (.049, .024), (0, .021)], 'pain', 20); [c.boule(.012, (x + .026 * cos(a), .12 + .026 * sin(a), .768), 'rouge', 8, 6) for a in (0, 1.26, 2.51, 3.77, 5.03)]
    for i in range(6): x = -.45 + .18 * i; c.boite((.12, .045, .030), (x, -.08, .755), 'pain', .014, 2); c.boite((.10, .036, .008), (x, -.08, .773), 'cuir', .004, 2)
    for i in range(5): c.tourne((-.44 + .22 * i, -.10, .990), 1, [(0, 0), (.075, 0), (.078, .055), (.070, .062), (0, .064)], ('creme_tissu', 'cuir')[i % 2], 24); c.boule(.012, (-.44 + .22 * i, -.10, 1.062), 'rouge', 10, 6)


@fiche('caisse_enregistreuse', 'Caisse enregistreuse à manivelle', (.44, .46, .42), 24, 180, 'années 30', 'rare', VILLAGE, 'laiton', ['laiton', 'acier', 'cuivre'], conteneur=2)
def _(p, o):
    p.boite((.42, .38, .014), (0, 0, .007), 'noyer', .004); [p.boite((.012, .38, .10), (k * .204, 0, .063), 'noyer', .002, 1, 1) for k in (-1, 1)]; p.boite((.40, .012, .10), (0, -.184, .063), 'noyer', .001); p.boite((.44, .40, .016), (0, 0, .120), 'noyer', .005)
    d = o.mobile('tiroir', (0, .19, .064), 'Y', course=.24); d.facade(.392, .092, .016, (0, .184, .064), 'noyer', .004, .003); d.bouton((0, .192, .064), .013, 'laiton'); [d.boite((.008, .33, .070), (k * .186, .010, .050), 'bois_clair', .001) for k in (-1, 1)]; d.boite((.372, .33, .006), (0, .010, .020), 'bois_clair', 0); d.boite((.372, .008, .06), (0, -.151, .056), 'bois_clair', .001); [d.boite((.006, .32, .04), (x, .012, .050), 'bois_clair', 0) for x in (-.09, 0, .09)]
    p.flanc([(-.17, .127), (.18, .127), (.175, .165), (.03, .29), (.03, .345), (-.17, .345)], .36, -.18, 'laiton', .010); [p.flanc([(-.175, .127), (.185, .127), (.180, .170), (.036, .295), (.036, .355), (-.175, .355)], .016, k * .190 - .008, 'laiton', .004) for k in (-1, 1)]
    n = Vector((0, .125, .145)).normalized(); q = n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for j in range(4):
        for i in range(7):
            c = Vector((-.138 + .046 * i, .150 - .031 * j, .1865 + .0267 * j))
            with p.en(T(*c), q): p.cyl(.004, .026, (0, 0, .008), 'chrome', 6); p.cyl(.0125, .006, (0, 0, .022), 'rouge' if i == 6 else 'ceramique', 14, b=.0015); p.tube(cercle(.0125, (0, 0, .022), 14), .0016, 'chrome', 4, ferme=True)
    p.boite((.34, .11, .10), (0, -.075, .392), 'laiton', .012, 2); p.boite((.30, .006, .056), (0, -.020, .398), 'cadran', .002)
    for i, s in enumerate((-.09, -.03, .03, .09)): p.boite((.044, .003, .044), (s, -.0165, .398), 'ceramique', .001); p.boite((.008 if i else .018, .002, .026), (s, -.0145, .398), 'noir', 0)
    p.boite((.26, .07, .018), (0, -.075, .449), 'laiton', .006, 2)
    p.cyl(.016, .03, (.205, -.02, .24), 'laiton', 16, 'X', b=.003); p.tube([(.214, -.02, .24), (.214, .035, .295)], .006, 'chrome', 8); p.cyl(.011, .05, (.232, .035, .295), 'noyer', 14, 'X', b=.004)


@fiche('balance_plateaux', 'Balance à deux plateaux', (.56, .30, .26), 7, 65, 'années 30', 'peu commun', VILLAGE, 'rouge', ['rouge', 'vert', 'bleu', 'creme', 'fonte'])
def _(p, o):
    p.flanc([(-.09, 0), (.09, 0), (.09, .02), (.055, .055), (-.055, .055), (-.09, .02)], .42, -.21, 'rouge', .006); p.boite((.07, .06, .10), (0, 0, .10), 'rouge', .012, 2); p.flanc([(-.02, .14), (.02, .14), (.014, .185), (-.014, .185)], .40, -.20, 'rouge', .004)
    for k in (-1, 1):
        x = k * .165; p.cyl(.010, .06, (x, 0, .205), 'laiton', 12); p.cyl(.050, .008, (x, 0, .236), 'laiton', 24, b=.002); [p.boite((.10, .010, .006), (x, 0, .241), 'fonte', .001) if a == 0 else p.boite((.010, .10, .006), (x, 0, .2412), 'fonte', .001) for a in (0, 1)]
        p.tourne((x, 0, .243), 1, [(0, 0), (.075, .001), (.108, .022), (.110, .026), (.106, .025), (.074, .005), (0, .004)], 'laiton', 36)
    p.facade(.05, .05, .006, (0, .032, .115), 'ceramique', .02, .001); p.boite((.003, .002, .030), (0, .0365, .115), 'noir', 0); p.vis([(k * .15, .087, .012) for k in (-1, 1)], 'laiton', .006)
    for i, (r, h) in enumerate(((.020, .036), (.016, .028), (.012, .022))): x = .115 + .043 * i; p.cyl(r, h, (x, 0, .2465 + h / 2 + (.004 if x > .235 else 0)), 'laiton', 16, b=.002); p.cyl(r * .3, .01, (x, 0, .2465 + h + .003 + (.004 if x > .235 else 0)), 'laiton', 8); p.boule(r * .45, (x, 0, .2465 + h + .009 + (.004 if x > .235 else 0)), 'laiton', 10, 6)


@fiche('cageot', 'Cageot de légumes', (.50, .19, .32), 1.1, 5, 'route', 'commun', VILLAGE, 'bois_clair', ['bois_clair', 'vieux_bois'], conteneur=15)
def _(p, o):
    cagette(p); c = o.contenu('pommes'); r = c.rnd
    for j in range(3):
        for i in range(5): c.boule(.038, (-.184 + .092 * i, -.094 + .094 * j, .052), ('rouge', 'fruit', 'feuille_claire')[(i + j) % 3], 12, 8, (1, 1, .92))
    for j in range(2):
        for i in range(4): c.boule(.038, (-.138 + .092 * i, -.047 + .094 * j, .114), ('fruit', 'rouge')[(i + j) % 2], 12, 8, (1, 1, .92))


@fiche('etal_marche', 'Étal de marché', (2.00, 2.30, 1.40), 46, 140, 'route', 'peu commun', VILLAGE, 'rouge', ['rouge', 'vert', 'bleu', 'orange', 'ocre'], surface=True, plan=.86, abri=True, conteneur=90)
def _(p, o):
    for sx in (-1, 1):
        p.boite((.045, .045, 2.24), (sx * .955, -.56, 1.12), 'bois_clair', .003, 1, 2); p.boite((.045, .045, 2.00), (sx * .955, .50, 1.00), 'bois_clair', .003, 1, 2); p.boite((.035, 1.02, .06), (sx * .955, -.03, .80), 'bois_clair', .002, 1, 1); p.boite((.030, 1.02, .045), (sx * .955, -.03, .24), 'bois_clair', .002, 1, 1)
        p.tube([(sx * .955, -.58, 2.232), (sx * .955, .52, 1.985), (sx * .955, .66, 1.955)], .014, 'acier', 8)
    for y, z in ((-.56, 2.20), (.50, 1.97), (-.56, .24), (.50, .24)): p.boite((1.88, .035, .05), (0, y, z), 'bois_clair', .002, 1, 0)
    p.tube([(-.97, .66, 1.955), (.97, .66, 1.955)], .012, 'acier', 8)
    for y in (-.56, .50): p.boite((1.88, .035, .06), (0, y, .80), 'bois_clair', .002, 1, 0)
    for i in range(7): p.boite((1.90, .142, .020), (0, -.485 + .152 * i, .842), 'bois_clair', .002, 1, 0)
    for k in (-1, 1): p.boite((1.92, .018, .11), (0, -.03 + k * .54, .892), 'bois_clair', .002, 1, 0)
    # toile rayée, tombante entre les traverses, avec lambrequin
    f = lambda u, v: 'rouge' if int(u * 10) % 2 < 1 else 'creme_tissu'; bord = lambda u: .022 * abs(sin(u * pi * 10))
    p.nappe(lambda u, v: (.985 * (2 * u - 1), -.60 + 1.275 * v, 2.262 - .287 * v - .018 * sin(pi * v) * (.6 + .4 * cos(u * 2 * pi * 2))), 10, 4, f, ep=.003)
    p.nappe(lambda u, v: (-.985 * (2 * u - 1), .675 + .004 * sin(u * 40) * v, 1.973 - (.13 + bord(u)) * v), 40, 2, lambda u, v: 'rouge' if int((1 - u) * 20) % 4 < 2 else 'creme_tissu', ep=.003)
    p.facade(.60, .24, .012, (0, .528, .62), 'noyer', .01, .002); p.image(.56, .21, (0, .5345, .62), 'ens_marche'); p.boite((.60, .034, .040), (0, .508, .752), 'noyer', .002)
    c = o.contenu('primeurs')
    for i, m in enumerate(('fruit', 'feuille_claire', 'rouge', 'fleur_jaune')):
        with c.en(T(-.70 + .465 * i, .16, .852)):
            cagette(c, .44, .32, .12, 'bois_clair'); [c.boule(.036, (-.15 + .075 * a, -.11 + .073 * b, .050), m, 8, 5) for a in range(5) for b in range(4)]
    q = o.lointain()
    for sx in (-1, 1): q.boite((.045, .045, 2.24), (sx * .955, -.56, 1.12), 'bois_clair', 0); q.boite((.045, .045, 2.00), (sx * .955, .50, 1.00), 'bois_clair', 0)
    q.boite((1.90, 1.06, .09), (0, -.03, .85), 'bois_clair', 0)
    a = math.degrees(math.atan2(.287, 1.275))
    with q.en(T(0, .0375, 2.112), R('X', -a)):
        q.boite((1.97, 1.307, .012), (0, 0, 0), 'rouge', 0); [q.boite((.394, 1.311, .020), (x, 0, .002), 'creme_tissu', 0) for x in (-.394, .394)]



@fiche('rayon_epicerie', 'Rayon d’épicerie', (1.20, 1.90, .42), 34, 90, 'route', 'commun', VILLAGE, 'vert', BOISERIES + ['ocre'], surface=True, conteneur=120)
def _(p, o):
    w, d = 1.20, .42
    for k in (-1, 1): p.boite((.024, d, 1.72), (k * (w / 2 - .012), 0, .86), 'vert', .003, 1, 2)
    p.boite((w - .048, .010, 1.64), (0, -d / 2 + .008, .90), 'bois_clair', 0, 1, 2); p.boite((w - .048, d - .03, .08), (0, -.01, .04), 'vert', .002)
    for z in (.09, .50, .90, 1.30, 1.70):
        e = d - .02 if z < .4 else .34 if z < 1.6 else d - .02; p.boite((w - .046, e, .022), (0, -d / 2 + .010 + e / 2, z), 'bois_clair', .002, 1, 0)
        if z < 1.6: p.boite((w - .048, .008, .036), (0, -d / 2 + .013 + e, z + .004), 'vert', .001); [p.image(.040, .027, (-.40 + .20 * i, -d / 2 + .0176 + e, z + .004), 'prix') for i in range(5)]
    p.boite((w, .026, .20), (0, .195, 1.80), 'vert', .006); p.image(.46, .1725, (0, .2086, 1.80), 'ens_epicerie'); [p.boite((.024, .38, .09), (k * (w / 2 - .012), 0, 1.755), 'vert', .003, 1, 1) for k in (-1, 1)]
    c = o.contenu('boites'); S = [('prod_1', 0), ('prod_2', 0), ('prod_3', 1), ('prod_4', 1), ('prod_5', 1), ('prod_6', 1)]
    for j, z in enumerate((.101, .511, .911, 1.311)):
        for i in range(6):
            q, b = S[(i + 2 * j) % 6]; x = -.46 + .184 * i; y = -.06
            if b:
                for e in range(2 - (i + j) % 2): c.boite((.135, .09, .085), (x, y, z + .0425 + .085 * e), 'carton', .002); c.image(.128, .076, (x, y + .0455, z + .0425 + .085 * e), q)
            else:
                for e in range(2):
                    for s in (-1, 1): c.cyl(.040, .096, (x + s * .042, y, z + .048 + .096 * e), 'acier', 14, b=.002); c.nappe(lambda u, v: (x + s * .042 - .0406 * cos(pi * (.1 + .8 * u)) * -1 * -1, y + .0406 * sin(pi * (.1 + .8 * u)), z + .008 + .080 * v + .096 * e), 8, 1, 'imprime_email', q)


@fiche('sac_farine', 'Sacs de farine', (.80, .42, .60), 50, 16, 'route', 'commun', VILLAGE, 'jute', ['jute', 'toile', 'creme_tissu'], lot=True)
def _(p, o):
    def sac(M_, w=.40, d=.56, h=.17):
        with p.en(M_):
            p.coussin((d, w, h * 1.02), (0, 0, h / 2), 'jute', .078, .022, (9, 7)); [p.boule(.5, (a * (d / 2 - .03), b * (w / 2 - .035), h / 2), 'jute', 8, 6, (.085, .075, .05)) for a in (-1, 1) for b in (-1, 1)]
            p.lisse([(-d / 2 + .02, -w * .36, h / 2 + .004), (-d / 2 + .010, 0, h / 2 + .002), (-d / 2 + .02, w * .36, h / 2 + .004)], .006, 'corde', 6, 5)
    sac(T(-.195, 0, .005) @ R('Z', 88)); sac(T(.195, .01, .005) @ R('Z', 93)); sac(T(.0, -.005, .150) @ R('Z', 4), .42, .60)
    with p.en(T(.0, .0, .3515)): p.image_sol(.20, .10, (0, 0, .0), ret('boite_2'), 'imprime_tissu')


@fiche('enseigne_cafe', 'Enseigne en drapeau du café', (.10, .62, .86), 9, 55, 'années 60', 'commun', VILLAGE, 'fonte', None, wall=True)
def _(p, o):
    p.boite((.06, .014, .30), (0, -.423, .43), 'fonte', .004); p.vis([(0, -.415, z) for z in (.32, .54)], 'fonte', .009, 'Y', .006); p.tube([(0, -.42, .54), (0, .41, .54)], .012, 'fonte', 10); p.boule(.020, (0, .415, .54), 'fonte', 14, 10)
    p.lisse([(0, -.418, .33), (0, -.30, .36), (0, -.20, .46), (0, -.17, .535)], .008, 'fonte', 8, 5); p.lisse([(0, -.30, .53), (0, -.26, .585), (0, -.30, .62), (0, -.335, .59), (0, -.315, .565)], .006, 'fonte', 8, 5)
    p.boite((.020, .66, .32), (0, .06, .27), 'fonte', .004); [p.tube([(0, y, .425), (0, y, .54)], .005, 'fonte', 8) for y in (-.20, .32)]
    with p.en(R('Z', 90)): p.image(.62, .2536, (.06, .0106, .27), 'ens_cafe', 'imprime_email')
    with p.en(R('Z', -90)): p.image(.62, .2536, (-.06, .0106, .27), 'ens_cafe', 'imprime_email')
    [p.tube([(k * .0104, -.268, .112), (k * .0104, .388, .112), (k * .0104, .388, .428), (k * .0104, -.268, .428)], .004, 'laiton', 6, ferme=True) for k in (-1, 1)]


construit('commerce', 'Café, boulangerie, épicerie et marché')
