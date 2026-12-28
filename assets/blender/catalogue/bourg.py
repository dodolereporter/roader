"""Famille bourg : bureau de poste, salle de classe et chapelle, avec les traces discrètes d'un détective de passage."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

BOISERIES = ['noyer', 'bois_clair', 'vieux_bois', 'vert', 'creme', 'bleu', 'bois_peint']
VILLAGE = ('bocage', 'mediterranee', 'delta', 'montagne')


def enveloppe(p, M_, l=.16, h=.11):
    with p.en(M_): p.boite((l, h, .0015), (0, 0, 0), 'papier', 0); p.image_sol(.020, .025, (l / 2 - .016, h / 2 - .018, .0010), 'timbre'); [p.boite((l * .4, .0025, .0004), (-.005, -.012 - .013 * i, .0009), 'noir', 0) for i in range(2)]


# ------------------------------------------------------------------ poste
@fiche('boite_lettres', 'Boîte aux lettres publique', (.36, 1.32, .30), 26, 60, 'années 60', 'commun', VILLAGE, 'ocre', ['ocre', 'bleu', 'rouge'], conteneur=6)
def _(p, o):
    p.boite((.26, .22, .02), (0, 0, .01), 'fonte', .005); p.cyl(.035, .72, (0, 0, .37), 'fonte', 20); p.tour([(0, .02), (.07, .02), (.055, .05), (.036, .07), (0, .07)], 'fonte', 20)
    p.boite((.20, .18, .02), (0, 0, .735), 'fonte', .003); w, h, z0 = .34, .52, .745
    p.boite((w, .012, h), (0, -.125, z0 + h / 2), 'ocre', .003); [p.boite((.012, .25, h), (k * (w / 2 - .006), 0, z0 + h / 2), 'ocre', .003) for k in (-1, 1)]; p.boite((w - .02, .25, .012), (0, 0, z0 + .006), 'ocre', .002); p.boite((w - .02, .012, .17), (0, .119, z0 + h - .085), 'ocre', .002)
    p.loft([anneau(w + .02, .29, .02, z0 + h), anneau(w + .02, .29, .02, z0 + h + .014), anneau(w - .02, .24, .03, z0 + h + .040), anneau(.20, .12, .03, z0 + h + .054)], 'ocre', bas=True, haut=True)
    p.boite((.24, .010, .030), (0, .127, z0 + h - .055), 'noir', .002); p.nappe(lambda u, v: (.125 * (1 - 2 * u), .126 + .022 * v, z0 + h - .030 - .012 * v), 6, 2, 'ocre', ep=.002); p.image(.20, .080, (0, .1262, z0 + h - .117), 'lettres', 'imprime_email')
    d = o.mobile('porte', (-w / 2 + .014, .125, z0 + .18), 'Z', 105); d.facade(.312, .325, .014, (0, .122, z0 + .177), 'ocre', .010, .003); d.cyl(.012, .006, (.115, .131, z0 + .20), 'laiton', 16, 'Y', b=.001); d.facade(.15, .10, .003, (0, .1300, z0 + .20), 'ceramique', .004, .0005); [d.boite((.11, .001, .004), (0, .1318, z0 + .225 - .018 * i), 'noir', 0) for i in range(4)]
    [p.cyl(.006, .04, (-w / 2 + .012, .131, z0 + z), 'fonte', 8) for z in (.06, .30)]
    c = o.contenu('courrier'); [enveloppe(c, T(-.05 + .05 * i, 0, z0 + .0128 + .0016 * i) @ R('Z', 25 * i - 20)) for i in range(3)]
    q = o.lointain(); q.boite((.07, .07, .74), (0, 0, .37), 'fonte', 0); q.boite((.26, .22, .03), (0, 0, .015), 'fonte', 0); q.boite((.34, .25, .52), (0, 0, 1.005), 'ocre', 0); q.boite((.36, .29, .03), (0, 0, 1.28), 'ocre', 0); q.boite((.24, .26, .03), (0, 0, 1.305), 'ocre', 0); q.boite((.24, .26, .03), (0, .003, 1.21), 'noir', 0); q.boite((.20, .26, .08), (0, .002, 1.145), 'creme', 0)



@fiche('guichet_poste', 'Guichet de bois vitré', (1.40, 2.10, .62), 78, 240, 'années 30', 'peu commun', VILLAGE, 'noyer', BOISERIES, surface=True, plan=1.05, conteneur=50)
def _(p, o):
    w = 1.36; p.boite((w - .04, .46, .08), (0, 0, .04), 'noir', .003); p.boite((w, .024, .94), (0, .236, .55), 'noyer', .002, 1, 2); [p.boite((.024, .48, .94), (k * (w / 2 - .012), -.008, .55), 'noyer', .002, 1, 2) for k in (-1, 1)]; p.boite((w - .046, .46, .02), (0, -.01, .09), 'noyer', .001, 1, 0); p.boite((w - .046, .42, .018), (0, -.03, .56), 'noyer', .001, 1, 0)
    for i in range(4): p.facade(.27, .72, .012, (-.495 + .33 * i, .252, .55), 'noyer', .004, .005, 2); p.facade(.20, .62, .010, (-.495 + .33 * i, .259, .55), 'noyer', .004, .004, 2)
    p.dalle(1.40, .62, .034, (0, 0, 1.016), 'noyer', .012, .008); p.tube([(-.66, .305, 1.0), (.66, .305, 1.0)], .010, 'laiton', 8); [p.tube([(x, .24, .99), (x, .305, 1.0)], .006, 'laiton', 8) for x in (-.6, 0, .6)]
    for x in (-.677, -.225, .225, .677): p.boite((.046, .05, 1.0), (x, 0, 1.55), 'noyer', .004, 1, 2)
    p.boite((1.40, .07, .07), (0, 0, 2.045), 'noyer', .010); p.boite((1.40, .10, .02), (0, 0, 2.090), 'noyer', .006); p.boite((1.33, .04, .035), (0, 0, 1.067), 'noyer', .002, 1, 0); p.boite((1.33, .04, .035), (0, 0, 1.80), 'noyer', .002, 1, 0)
    for x in (-.451, .451): p.boite((.408, .006, .70), (x, 0, 1.434), 'verre', 0)
    for x in (-.451, 0, .451): p.boite((.408, .006, .195), (x, 0, 1.913), 'verre_teinte', 0)
    p.boite((.408, .006, .40), (0, 0, 1.585), 'verre', 0); p.boite((.408, .035, .026), (0, 0, 1.375), 'noyer', .002, 1, 0); [p.cyl(.005, .29, (-.17 + .068 * i, 0, 1.222), 'laiton', 8) for i in range(6)]
    p.image(.34, .083, (0, .0365, 2.045), 'guichet', 'imprime'); p.tourne((.42, .17, 1.05), 1, [(0, 0), (.035, 0), (.040, .008), (.030, .022), (.012, .030), (.010, .045), (0, .048)], 'laiton', 20)  # sonnette
    c = o.contenu('formulaires'); [c.boite((.21, .30, .03), (-.4 + .27 * i, -.05, .584), 'papier', .001) for i in range(4)]
    q = o.lointain(); q.boite((1.36, .47, 1.0), (0, 0, .50), 'noyer', 0); q.boite((1.40, .62, .034), (0, 0, 1.016), 'noyer', 0); q.boite((1.40, .09, .09), (0, 0, 2.055), 'noyer', 0)
    for x in (-.677, -.225, .225, .677): q.boite((.046, .05, 1.0), (x, 0, 1.53), 'noyer', 0)
    q.boite((1.33, .04, .035), (0, 0, 1.80), 'noyer', 0); q.boite((1.33, .008, .19), (0, 0, 1.912), 'vert', 0)



@fiche('casier_tri', 'Casier de tri postal', (1.10, 1.20, .30), 22, 70, 'années 30', 'peu commun', VILLAGE, 'bois_clair', BOISERIES, wall=True, conteneur=30)
def _(p, o):
    w, h, d = 1.10, 1.20, .30; n, m = 6, 7
    p.boite((w, .010, h), (0, -d / 2 + .005, h / 2), 'bois_clair', 0, 1, 2); [p.boite((.018, d - .01, h), (k * (w / 2 - .009), .005, h / 2), 'bois_clair', .002, 1, 2) for k in (-1, 1)]
    for j in range(m + 1): p.boite((w - .034, d - .012, .014), (0, .004, .010 + j * (h - .02) / m), 'bois_clair', .001, 1, 0)
    for i in range(1, n): p.boite((.010, d - .02, h - .02), (-w / 2 + i * w / n, .001, h / 2), 'bois_clair', .001, 1, 2)
    for j in range(m):
        for i in range(n): p.boite((.062, .002, .013), (-w / 2 + (i + .5) * w / n, d / 2 - .001, .010 + j * (h - .02) / m), 'papier', 0)
    p.image(.070, .046, (-w / 2 + 3.5 * w / n, -d / 2 + .0112, .10), 'n221', 'imprime_email')
    c = o.contenu('courrier'); r = c.rnd
    for j in range(m):
        for i in range(n):
            if (i * 5 + j * 3) % 4 == 0 or (i, j) == (3, 0): continue
            for e in range(1 + (i + j) % 3): enveloppe(c, T(-w / 2 + (i + .5) * w / n, .02 + r.uniform(-.01, .02), .0185 + j * (h - .02) / m + .0016 * e) @ R('Z', r.uniform(-4, 4)), .15, .11)


@fiche('pese_lettres', 'Pèse-lettres', (.17, .24, .12), 1.1, 24, 'années 30', 'peu commun', VILLAGE, 'laiton', ['laiton', 'acier', 'fonte'])
def _(p, o):
    p.tourne((0, 0, 0), 1, [(0, 0), (.055, 0), (.060, .006), (.055, .014), (.020, .024), (.010, .034), (.008, .12), (0, .125)], 'laiton', 28)
    p.nappe(lambda u, v: ((.060 + .024 * v) * cos(pi * (.12 + .62 * u)), 0, .11 + (.060 + .024 * v) * sin(pi * (.12 + .62 * u))), 20, 1, 'ceramique', ep=.0016); p.tube([(.060 * cos(pi * a), 0, .11 + .060 * sin(pi * a)) for a in (.12 + .62 * i / 16 for i in range(17))], .003, 'laiton', 6); p.tube([(0, 0, .11), (.018, 0, .166)], .003, 'laiton', 6)
    [p.boite((.0014, .0006, .010), (.077 * cos(pi * a), .0008, .11 + .077 * sin(pi * a)), 'noir', 0) for a in (.2, .3, .4, .5, .6, .7)]
    p.cyl(.008, .018, (0, 0, .11), 'laiton', 14, 'Y', b=.001); p.tube([(0, .008, .11), (.030, .008, .175)], .0014, 'noir', 5); p.tube([(0, .007, .11), (-.055, .003, .135), (-.055, 0, .205)], .0035, 'laiton', 8)
    p.tourne((-.055, 0, .200), 1, [(0, 0), (.040, .004), (.044, .012), (.042, .012), (.038, .007), (0, .004)], 'laiton', 28); p.cyl(.012, .016, (.045, .007, .095), 'laiton', 14, 'Y', b=.002); p.tube([(0, .007, .11), (.045, .007, .095)], .003, 'laiton', 6)


@fiche('colis', 'Pile de colis ficelés', (.52, .52, .40), 9, 12, 'route', 'commun', VILLAGE, 'carton', ['carton', 'papier'])
def _(p, o):
    def colis(w, d, h, M_, m):
        with p.en(M_):
            p.boite((w, d, h), (0, 0, h / 2), m, .004, 2); e = .0022; p.tube([(x, 0, z) for x, z in ((-w / 2 - e, -0 + e), (w / 2 + e, e), (w / 2 + e, h + e), (-w / 2 - e, h + e))], .0024, 'corde', 5, ferme=True); p.tube([(0, y, z) for y, z in ((-d / 2 - e, e), (d / 2 + e, e), (d / 2 + e, h + e), (-d / 2 - e, h + e))], .0024, 'corde', 5, ferme=True)
            for a in (-1, 1): p.lisse([(0, 0, h + .004), (a * .022, .014, h + .012), (a * .034, 0, h + .005), (0, 0, h + .004)], .002, 'corde', 5, 4)
            p.boite((.11, .075, .0012), (w * .22, d * .20, h + .0003), 'papier', 0); p.image_sol(.026, .032, (w * .22 + .036, d * .20 + .018, h + .0012), 'timbre'); [p.boite((.05, .003, .0004), (w * .22 - .02, d * .20 - .004 - .013 * i, h + .0011), 'noir', 0) for i in range(2)]
    colis(.50, .38, .22, T(0, 0, 0), 'carton'); colis(.36, .28, .17, T(-.04, .01, .2246) @ R('Z', 9), 'papier'); colis(.22, .16, .09, T(-.02, -.02, .3992) @ R('Z', -14), 'carton')


# ------------------------------------------------------------------ école
@fiche('pupitre_ecole', 'Pupitre d’écolier à deux places', (1.10, .78, .88), 24, 75, 'années 30', 'commun', VILLAGE, 'bois_clair', BOISERIES, seat=True, surface=True, conteneur=8)
def _(p, o):
    for k in (-1, 1):
        x = k * .47; p.boite((.05, .84, .035), (x, 0, .0175), 'bois_clair', .004, 1, 1); p.boite((.045, .06, .56), (x, .20, .31), 'bois_clair', .003, 1, 2); p.boite((.045, .06, .36), (x, -.30, .21), 'bois_clair', .003, 1, 2); p.boite((.030, .50, .05), (x, -.05, .16), 'bois_clair', .003, 1, 1)
        p.flanc([(-.02, .50), (.41, .50), (.41, .74), (.30, .74), (-.02, .67)], .022, k * .498 - .011, 'bois_clair', .003)
    p.boite((1.02, .43, .014), (0, .195, .575), 'bois_clair', .001, 1, 0); p.boite((.976, .016, .17), (0, .400, .655), 'bois_clair', .002, 1, 0); p.boite((.976, .016, .085), (0, -.010, .622), 'bois_clair', .002, 1, 0); p.boite((.014, .40, .11), (0, .195, .625), 'bois_clair', .001, 1, 1)
    p.boite((1.04, .13, .020), (0, .345, .748), 'bois_clair', .004, 1, 0); p.boite((.94, .28, .030), (0, -.30, .405), 'bois_clair', .008, 2, 0)
    a = math.degrees(math.atan2(.07, .32))
    for k, n in ((-1, 'G'), (1, 'D')):
        q = o.mobile('abattant_' + n, (k * .26, .278, .7485), 'X', -55)
        with q.en(T(k * .260, .278, .7485), R('X', a)): q.boite((.512, .325, .018), (0, -.1655, 0), 'bois_clair', .004, 1, 0); q.boite((.44, .010, .008), (0, -.316, .012), 'bois_clair', .002, 1, 0)
        p.cyl(.021, .004, (k * .30, .355, .759), 'laiton', 20, b=.001); p.cyl(.015, .004, (k * .30, .355, .7605), 'ceramique', 18); p.cyl(.011, .002, (k * .30, .355, .7625), 'noir', 14); p.boite((.17, .010, .003), (k * .30, .322, .757), 'noir', .001)
    c = o.contenu('cahiers')
    for k in (-1, 1): [c.boite((.17, .22, .008), (k * .26, .17, .5866 + .0082 * i), ('bleu', 'rouge', 'papier')[i], .001) for i in range(3)]
    q = o.lointain()
    for k in (-1, 1): x = k * .47; q.boite((.05, .84, .035), (x, 0, .0175), 'bois_clair', 0); q.boite((.03, .06, .53), (x, .20, .30), 'bois_clair', 0); q.boite((.03, .06, .36), (x, -.30, .21), 'bois_clair', 0)
    q.boite((1.04, .42, .16), (0, .195, .66), 'bois_clair', 0); q.boite((.94, .28, .03), (0, -.30, .405), 'bois_clair', 0)



@fiche('tableau_noir', 'Tableau noir de classe', (2.00, 1.86, .60), 32, 85, 'années 30', 'peu commun', VILLAGE, 'bois_clair', BOISERIES)
def _(p, o):
    for k in (-1, 1): p.boite((.05, .04, 1.86), (k * .93, 0, .93), 'bois_clair', .004, 1, 2); p.boite((.06, .60, .05), (k * .93, 0, .025), 'bois_clair', .006, 1, 1); [p.tube([(k * .93, s * .24, .045), (k * .93, s * .015, .42)], .014, 'bois_clair', 8) for s in (-1, 1)]
    p.boite((1.82, .03, .06), (0, 0, .22), 'bois_clair', .004, 1, 0); p.boite((1.82, .024, 1.04), (0, 0, 1.24), 'bois_clair', .002, 1, 0)
    with p.en(T(0, .0125, 1.24)): p.image(1.74, .95, (0, .0004, 0), 'tableau', 'imprime')
    for z in (.735, 1.745): p.boite((1.84, .040, .045), (0, .004, z), 'bois_clair', .005, 1, 0)
    for k in (-1, 1): p.boite((.045, .040, 1.05), (k * .893, .004, 1.24), 'bois_clair', .005, 1, 2); p.cyl(.022, .05, (k * .975, 0, 1.24), 'laiton', 16, 'X', b=.004)
    p.boite((1.70, .075, .012), (0, .055, .722), 'bois_clair', .003, 1, 0); p.boite((1.70, .010, .024), (0, .090, .732), 'bois_clair', .003, 1, 0)
    for i, m in enumerate(('blanc', 'blanc', 'ocre', 'rouge')): p.cyl(.006, .07, (-.30 + .10 * i, .055, .7335), m, 10, 'X')
    p.boite((.15, .05, .022), (.42, .052, .738), 'bois_clair', .005); p.boite((.145, .046, .014), (.42, .052, .7525), 'laine', .004)


@fiche('boulier', 'Boulier de classe', (.60, .82, .26), 5, 38, 'années 30', 'peu commun', VILLAGE, 'bois_clair', ['bois_clair', 'noyer', 'rouge', 'bleu'])
def _(p, o):
    for k in (-1, 1): p.boite((.026, .030, .79), (k * .28, 0, .42), 'bois_clair', .004, 1, 2); p.boite((.034, .26, .030), (k * .28, 0, .015), 'bois_clair', .005, 1, 1)
    p.boite((.60, .034, .026), (0, 0, .807), 'bois_clair', .005, 1, 0); p.boite((.54, .026, .026), (0, 0, .12), 'bois_clair', .004, 1, 0)
    C = ['rouge', 'ocre', 'bleu', 'vert', 'blanc', 'orange', 'rouge', 'bleu']
    for j in range(8):
        z = .185 + .077 * j; p.cyl(.003, .55, (0, 0, z), 'acier', 8, 'X'); n = (3, 7, 2, 10, 5, 8, 1, 6)[j]
        for i in range(10): x = -.250 + .036 * i if i < n else .250 - .036 * (9 - i); p.boule(.5, (x, 0, z), C[j], 10, 6, (.034, .042, .042))


@fiche('carte_murale', 'Carte murale du pays', (1.10, .82, .06), 2.6, 42, 'années 30', 'peu commun', VILLAGE, 'noyer', ['noyer', 'bois_clair', 'noir'], wall=True)
def _(p, o):
    for z in (.745, .035): p.cyl(.014, 1.08, (0, 0, z), 'noyer', 14, 'X'); [p.boule(.020, (k * .535, 0, z), 'noyer', 12, 8) for k in (-1, 1)]
    p.nappe(lambda u, v: (.50 * (1 - 2 * u), .0135 + .006 * sin(pi * v) + .003 * sin(u * 9 + v * 4), .037 + .706 * v), 14, 10, 'imprime_tissu', 'carte', .0015); [p.lisse([(k * .30, 0, .756), (k * .16, -.010, .790), (0, -.016, .812)], .003, 'corde', 6, 4) for k in (-1, 1)]; p.cyl(.006, .03, (0, -.015, .814), 'laiton', 10, 'Y')
    q = o.lointain(); [q.boite((1.09, .028, .028), (0, 0, z), 'noyer', 0) for z in (.745, .035)]; q.nappe(lambda u, v: (.50 * (1 - 2 * u), .014, .037 + .706 * v), 3, 3, 'imprime_tissu', 'carte', .0015)



@fiche('bureau_maitre', 'Bureau du maître sur estrade', (1.50, .98, .90), 46, 110, 'années 30', 'peu commun', VILLAGE, 'noyer', BOISERIES, surface=True, plan=.98, conteneur=20)
def _(p, o):
    p.boite((1.50, .90, .018), (0, 0, .171), 'vieux_bois', .003, 1, 0); [p.boite((1.48, .02, .164), (0, k * .43, .082), 'vieux_bois', .002, 1, 0) for k in (-1, 1)]; [p.boite((.02, .86, .164), (k * .73, 0, .082), 'vieux_bois', .002, 1, 1) for k in (-1, 1)]
    for sx in (-1, 1):
        for sy in (-1, 1): p.loft([anneau(.040, .040, .004, .18, (sx * .60, sy * .26)), anneau(.060, .060, .005, .58, (sx * .60, sy * .26)), anneau(.060, .060, .005, .95, (sx * .60, sy * .26))], 'noyer', bas=True, haut=True)
        p.boite((.02, .50, .17), (sx * .60, 0, .864), 'noyer', .002, 1, 1)
    p.boite((1.18, .02, .17), (0, -.26, .864), 'noyer', .002, 1, 0); p.dalle(1.36, .66, .030, (0, 0, .950), 'noyer', .015, .008); p.boite((.92, .42, .0025), (0, -.02, .9806), 'cuir', .001)
    p.boite((.02, .50, .17), (0, 0, .864), 'noyer', .001, 1, 1); p.boite((1.18, .022, .018), (0, .262, .787), 'noyer', .002, 1, 0); p.boite((1.18, .50, .010), (0, 0, .8065), 'noyer', 0, 1, 0)
    for k, n in ((-1, 'G'), (1, 'D')): tiroir(o, 'tiroir_' + n, .552, .148, .44, (k * .291, .872), .262, 'noyer', 'laiton', 'bouton', .30, lambda q, x, y, z: [q.boite((.16, .22, .010), (x - .1 + .2 * i, y - .20, z + .006), ('rouge', 'bleu')[i], .001) for i in range(2)])
    q = o.lointain(); q.boite((1.50, .90, .18), (0, 0, .09), 'vieux_bois', 0); q.boite((1.22, .54, .17), (0, 0, .864), 'noyer', 0); q.boite((1.36, .66, .03), (0, 0, .950), 'noyer', 0); q.boite((.92, .42, .004), (0, -.02, .967), 'cuir', 0)
    for sx in (-1, 1):
        for sy in (-1, 1): q.boite((.05, .05, .62), (sx * .60, sy * .26, .48), 'noyer', 0)



# ------------------------------------------------------------------ chapelle
@fiche('banc_chapelle', 'Banc de chapelle', (1.60, .92, .62), 28, 60, 'ancien', 'commun', VILLAGE, 'vieux_bois', ['vieux_bois', 'noyer', 'bois_clair'], seat=True)
def _(p, o):
    for k in (-1, 1): p.flanc([(-.24, 0), (.30, 0), (.30, .06), (.22, .10), (.20, .40), (.16, .47), (-.10, .50), (-.19, .88), (-.25, .92), (-.29, .88), (-.24, .45)], .040, k * .78 - .020, 'vieux_bois', .006)
    p.boite((1.53, .36, .034), (0, -.005, .447), 'vieux_bois', .006, 2, 0)
    with p.en(T(0, -.205, .69), R('X', 12)): p.boite((1.53, .022, .36), (0, 0, 0), 'vieux_bois', .004, 1, 0)
    p.boite((1.53, .05, .03), (0, -.252, .885), 'vieux_bois', .008, 2, 0); p.boite((1.53, .024, .08), (0, .10, .16), 'vieux_bois', .003, 1, 0); p.boite((1.53, .15, .024), (0, -.285, .56), 'vieux_bois', .004, 1, 0); p.boite((1.53, .025, .10), (0, .10, .39), 'vieux_bois', .003, 1, 0)
    q = o.lointain(); q.boite((1.53, .36, .034), (0, -.005, .447), 'vieux_bois', 0); q.boite((1.53, .04, .13), (0, .10, .37), 'vieux_bois', 0)
    with q.en(T(0, -.21, .72), R('X', 12)): q.boite((1.53, .030, .40), (0, 0, 0), 'vieux_bois', 0)
    for k in (-1, 1): q.flanc([(-.24, 0), (.30, 0), (.18, .46), (-.10, .50), (-.21, .92), (-.29, .88)], .040, k * .78 - .020, 'vieux_bois', 0)



@fiche('autel', 'Petit autel de pierre et sa nappe', (1.50, .98, .72), 190, 160, 'ancien', 'rare', VILLAGE, 'pierre', None, surface=True)
def _(p, o):
    p.boite((1.36, .60, .10), (0, 0, .05), 'pierre', .012, 2); p.boite((1.16, .46, .70), (0, 0, .45), 'pierre', .010, 2); p.boite((1.36, .60, .06), (0, 0, .82), 'pierre', .016, 2); p.boite((1.50, .70, .10), (0, 0, .90), 'pierre', .012, 2)
    for x in (-.36, 0, .36): p.facade(.26, .50, .020, (x, .236, .46), 'pierre', .06, .006); p.facade(.20, .44, .014, (x, .246, .46), 'pierre', .05, .005)
    with p.en(T(0, .254, .47)): p.boite((.030, .010, .24), (0, 0, 0), 'laiton', .003); p.boite((.13, .010, .030), (0, .0004, .045), 'laiton', .003)
    p.nappe(lambda u, v: [(.60 * (1 - 2 * u), y + .003 * sin(u * 34) * (1 if v in (0, 1) else 0), z) for y, z in ((.357, .74), (.357, .85), (.354, .953), (0, .955), (-.354, .953), (-.357, .85), (-.357, .74))][round(v * 6)], 10, 6, 'creme_tissu', ep=.0025); [p.boite((1.18, .003, .010), (0, k * .361, .758), 'ocre', 0) for k in (-1, 1)]
    q = o.lointain(); q.boite((1.36, .60, .10), (0, 0, .05), 'pierre', 0); q.boite((1.16, .46, .75), (0, 0, .45), 'pierre', 0); q.boite((1.50, .70, .14), (0, 0, .88), 'pierre', 0); q.boite((1.20, .72, .215), (0, 0, .8475), 'creme_tissu', 0); q.boite((.03, .03, .24), (0, .245, .47), 'laiton', 0); q.boite((.13, .03, .03), (0, .245, .515), 'laiton', 0)



@fiche('porte_cierges', 'Porte-cierges', (.60, 1.05, .34), 8, 70, 'ancien', 'peu commun', VILLAGE, 'fonte', ['fonte', 'laiton'], light=dict(color='#ffb45a', power=.9))
def _(p, o):
    for i in range(3): a = 2 * pi * i / 3 + pi / 2; p.lisse([(0, 0, .16), (.07 * cos(a), .07 * sin(a), .10), (.13 * cos(a), .13 * sin(a), .03), (.165 * cos(a), .165 * sin(a), .008)], .009, 'fonte', 8, 5)
    p.cyl(.011, .74, (0, 0, .50), 'fonte', 14); p.boule(.022, (0, 0, .50), 'fonte', 14, 10); l = o.allume(); H = (.12, .15, .09, .14, .11, .13, .16, .08, .12, .10)
    for j, (y, z) in enumerate(((.085, .72), (-.085, .86))):
        p.boite((.58, .07, .006), (0, y, z), 'fonte', .002); [p.boite((.58, .004, .020), (0, y + s * .034, z + .007), 'fonte', .001) for s in (-1, 1)]; p.lisse([(0, 0, z - .09), (0, y * .6, z - .05), (0, y, z - .002)], .008, 'fonte', 8, 4)
        for i in range(5):
            h = H[j * 5 + i]; x = -.23 + .115 * i; p.tourne((x, y, z + .003), 1, [(0, 0), (.020, 0), (.022, .010), (.015, .012), (0, .012)], 'laiton', 14); p.cyl(.0105, h, (x, y, z + .014 + h / 2), 'cire', 12, b=.002); p.cyl(.0012, .012, (x, y, z + .018 + h), 'noir', 5); flamme(l, (x, y, z + .018 + h), .0065, .030)


@fiche('benitier', 'Bénitier de pierre', (.42, .96, .42), 70, 80, 'ancien', 'rare', VILLAGE, 'pierre', None)
def _(p, o):
    p.boite((.36, .36, .08), (0, 0, .04), 'pierre', .010, 2); p.tour([(0, .08), (.13, .08), (.14, .11), (.10, .15), (.085, .20), (.078, .60), (.10, .68), (.12, .70), (.17, .76), (.205, .86), (.21, .94), (.200, .96), (.175, .955), (.165, .90), (.11, .83), (0, .81)], 'pierre', 32)
    p.cyl(.158, .004, (0, 0, .895), 'eau', 32); [p.cyl(.012, .03, (.2065 * cos(a), .2065 * sin(a), .90), 'pierre', 10, b=.003) for a in (pi * i / 4 for i in range(8))]


@fiche('lutrin', 'Lutrin et grand livre', (.52, 1.22, .46), 13, 90, 'ancien', 'peu commun', VILLAGE, 'noyer', ['noyer', 'vieux_bois', 'bois_clair'])
def _(p, o):
    p.boite((.44, .06, .05), (0, 0, .025), 'noyer', .008, 2, 0); p.boite((.06, .40, .05), (0, 0, .0252), 'noyer', .008, 2, 1); p.tour([(0, .04), (.045, .04), (.05, .07), (.030, .10), (.024, .14), (.034, .50), (.026, .54), (.042, .57), (.026, .60), (.022, .96), (.040, .99), (.040, 1.03), (0, 1.03)], 'noyer', 24)
    with p.en(T(0, 0, 1.06), R('X', -28)):  # le pupitre penche vers le lecteur, côté utile
        p.boite((.50, .36, .020), (0, 0, 0), 'noyer', .005, 1, 0); p.boite((.50, .022, .035), (0, .172, .022), 'noyer', .005, 1, 0); p.boite((.41, .27, .008), (0, .008, .0140), 'cuir', .002)
        for k in (-1, 1): p.nappe(lambda u, v: (k * .192 * (u if k > 0 else 1 - u), .135 - .25 * (1 - v), .018 + .024 * sin(pi * min(1, (u if k > 0 else 1 - u) * .9 + .12)) ** .7), 10, 1, 'papier', ep=.006)
        for k in (-1, 1): [p.boite((.13, .0025, .0006), (k * .098, .10 - .022 * i, .0424), 'noir', 0) for i in range(9)]
        p.boite((.012, .30, .0012), (.004, .012, .031), 'rouge', 0)


@fiche('cloche_chapelle', 'Cloche de bronze sur potence', (.62, 1.10, .50), 46, 190, 'ancien', 'rare', VILLAGE, 'cuivre', ['cuivre', 'laiton', 'fonte'], son='cloche')
def _(p, o):
    for k in (-1, 1): p.boite((.05, .05, .98), (k * .26, 0, .53), 'vieux_bois', .004, 1, 2); p.boite((.06, .46, .05), (k * .26, 0, .025), 'vieux_bois', .006, 1, 1); [p.tube([(k * .26, s * .19, .045), (k * .26, s * .018, .34)], .015, 'vieux_bois', 8) for s in (-1, 1)]
    p.boite((.62, .07, .07), (0, 0, 1.055), 'vieux_bois', .008, 2, 0); p.boite((.47, .03, .05), (0, 0, .16), 'vieux_bois', .004, 1, 0)
    m = o.mobile('cloche', (0, 0, .97), 'X', 28); m.cyl(.011, .475, (0, 0, .97), 'acier', 12, 'X'); m.boite((.14, .06, .07), (0, 0, .965), 'vieux_bois', .006, 1, 0); [m.tube([(k * .035, 0, .94), (k * .030, 0, .88)], .009, 'cuivre', 8) for k in (-1, 1)]
    m.tour([(0, .900), (.060, .895), (.085, .875), (.095, .83), (.105, .74), (.125, .66), (.160, .60), (.172, .575), (.168, .560), (.158, .565), (.118, .66), (.095, .74), (.085, .83), (.070, .870), (0, .880)][::-1], 'cuivre', 40); m.tube([(0, 0, .882), (0, 0, .62)], .007, 'acier', 8); m.boule(.026, (0, 0, .60), 'fonte', 14, 10); [m.tube(cercle(r, (0, 0, z), 40), .003, 'cuivre', 5, ferme=True) for r, z in ((.1052, .74), (.099, .79), (.147, .625))]


# ------------------------------------------------------------------ le détective de passage
@fiche('avis_detective', 'Avis d’un détective-conseil', (.30, .42, .02), .3, 22, 'ancien', 'rare', VILLAGE, 'noyer', ['noyer', 'noir', 'bois_clair'], wall=True)
def _(p, o):
    p.boite((.278, .008, .398), (0, -.004, .21), 'carton', 0); p.image(.255, .34, (0, .0006, .21), 'avis')
    for k in (-1, 1): p.boite((.022, .020, .42), (k * .139, 0, .21), 'noyer', .004, 1, 2); p.boite((.27, .020, .022), (0, 0, .21 + k * .199), 'noyer', .004, 1, 0)


@fiche('affiche_chien', 'Affiche du ciné-club', (.50, .70, .02), .4, 26, 'années 60', 'rare', VILLAGE, 'noir', ['noir', 'noyer', 'laiton'], wall=True)
def _(p, o):
    p.boite((.478, .008, .678), (0, -.004, .35), 'carton', 0); p.image(.465, .656, (0, .0006, .35), 'affiche_chien')
    for k in (-1, 1): p.boite((.016, .020, .70), (k * .242, 0, .35), 'noir', .004, 2, 2); p.boite((.48, .020, .016), (0, 0, .35 + k * .342), 'noir', .004, 2, 0)


@fiche('necessaire_enquete', 'Loupe, pipe et carnet', (.34, .06, .26), .6, 60, 'ancien', 'rare', VILLAGE, 'cuir', ['cuir', 'noir', 'vert'], lot=True)
def _(p, o):
    with p.en(T(-.06, -.01, 0), R('Z', 8)):  # carnet ouvert au crayon
        p.boite((.21, .15, .004), (0, 0, .002), 'cuir', .001); [p.boite((.098, .142, .008), (k * .050, 0, .0078), 'papier', .001) for k in (-1, 1)]; [p.boite((.07, .0018, .0005), (-.05, .045 - .014 * i, .0120), 'noir', 0) for i in range(7)]; p.boite((.05, .0018, .0005), (.045, .045, .0120), 'noir', 0); p.tube([(.02, -.05, .0152), (.085, .035, .0152)], .0036, 'ocre', 6)
    with p.en(T(.030, .035, .0118), R('Z', -38)):  # loupe posée sur la page
        p.tube(cercle(.038, (0, 0, .005), 32), .0042, 'laiton', 8, ferme=True); p.boule(.036, (0, 0, .005), 'verre', 18, 8, (1, 1, .10)); p.tube([(.038, 0, .005), (.055, 0, .004)], .0045, 'laiton', 8); p.tube([(.053, 0, .004), (.075, 0, .003), (.115, 0, -.003), (.135, 0, -.0045)], [.006, .0065, .0085, .007], 'noyer', 10)
    with p.en(T(.115, -.065, .020), R('Z', 150)):  # pipe courbe
        p.tour([(0, -.020), (.012, -.018), (.018, -.008), (.020, .010), (.019, .028), (.015, .028), (.013, .010), (0, .004)], 'noyer', 18); p.lisse([(.014, 0, -.008), (.040, 0, -.010), (.066, 0, .000), (.095, 0, .010), (.118, 0, .008)], [.0080 - .00022 * i for i in range(21)], 'noir', 8, 5)


construit('bourg', 'Poste, école et chapelle')
