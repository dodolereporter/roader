"""Salles ouvertes au public : boiseries, papiers peints, poutres, suspensions et mobilier que le catalogue n'a pas ; puis sa part empruntée.
Les modules muraux font un mètre : le moteur de placement les étire de quelques centièmes pour finir juste. Dos en y = 0, face utile vers +Y.
Murs, plancher et plafond nus appartiennent à la coque du bâtiment."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *

MUR = dict(mural=True, reduit=(.5, .2)); H_HAUT = 1.6  # hauteur nominale du papier peint, au-dessus du soubassement


# ------------------------------------------------------------------ murs
@decor('lambris_frises', 'Lambris à frises', teinte=('bois_v',), **MUR)
def _(p):
    for i in range(10): p.boite((.097, .014, .90), (-.45 + .1 * i, .009, .55), 'bois_v', .004, 1, 2)
    p.boite((1, .024, .11), (0, .012, .055), 'bois_v', .004, 1, 0); p.boite((1, .040, .030), (0, .020, 1.012), 'bois_v', .008, 2, 0); p.boite((1, .024, .05), (0, .012, .975), 'bois_v', .004, 1, 0)


@decor('lambris_panneaux', 'Lambris à panneaux', teinte=('bois_v',), **MUR)
def _(p):
    p.boite((1, .012, 1.10), (0, .006, .57), 'bois_v', 0, 1, 2)
    for x in (-.46, .46): p.boite((.08, .014, .86), (x, .018, .62), 'bois_v', .003, 1, 2)
    for z, h in ((.075, .15), (1.09, .08)): p.boite((1, .016, h), (0, .019, z), 'bois_v', .003, 1, 0)
    p.boite((.66, .012, .72), (0, .016, .60), 'bois_v', .010, 1, 2)
    for x in (-.40, .40): p.cyl(.008, .86, (x, .018, .60), 'bois_v', 8, 'Z')
    p.boite((1, .046, .028), (0, .023, 1.144), 'bois_v', .009, 2, 0)


@decor('faience', 'Soubassement de faïence', teinte=('email_t',), **MUR)
def _(p):
    p.boite((1, .008, 1.2), (0, .004, .6), 'joint_c', 0)
    for j in range(8):
        for i in range(8):
            bande = j == 6; z = .085 + .127 * j + (.01 if j > 5 else 0); p.boite((.119, .008, .119), (-.4375 + .125 * i, .011, z), 'email_t' if bande or (i + j) % 2 == 0 else 'email_c', 0)
            if bande:
                with p.en(T(-.4375 + .125 * i, .0155, z), R('Y', 45)): p.boite((.052, .003, .052), (0, 0, 0), 'email_c', 0)
    p.boite((1, .026, .028), (0, .013, 1.115), 'email_t', .008, 2, 0); p.boite((1, .012, .07), (0, .006, 1.165), 'joint_c', 0)


@decor('papier_raye', 'Papier peint à rayures', teinte=('papier_t',), **MUR)
def _(p):
    for i in range(10): p.boite((.0705, .004, H_HAUT), (-.465 + .1 * i, .002, H_HAUT / 2), 'papier_t', 0); p.boite((.0305, .004, H_HAUT), (-.4145 + .1 * i, .002, H_HAUT / 2), 'papier_c', 0); p.boite((.003, .0046, H_HAUT), (-.423 + .1 * i, .0023, H_HAUT / 2), 'papier_o', 0)


@decor('papier_medaillons', 'Papier peint à médaillons', teinte=('papier_t',), **MUR)
def _(p):
    p.boite((1, .003, H_HAUT), (0, .0015, H_HAUT / 2), 'papier_t', 0)
    def petale(c, a, l, w, m):
        with p.en(T(c[0], .0036, c[1]), R('Y', a)): p.brut([(0, 0, .006), (-w, 0, l * .55), (0, 0, l), (w, 0, l * .55)], [[0, 1, 2, 3]], m)
    for j in range(8):
        for i in range(5):
            x, z = -.4 + .2 * i + (.1 if j % 2 else 0), .1 + .2 * j
            if x > .45: continue
            for k in range(6): petale((x, z), 60 * k, .052, .013, 'papier_c')
            for a in (152, 180, 208): petale((x, z - .05), a, .05, .008, 'papier_o')


@decor('corniche', 'Corniche', teinte=('bois_v',), **MUR)
def _(p): p.boite((1, .030, .10), (0, .015, .05), 'bois_v', .006, 1, 0); p.boite((1, .070, .030), (0, .035, .085), 'bois_v', .010, 2, 0); p.boite((1, .045, .018), (0, .022, .062), 'bois_v', .006, 1, 0)


@decor('poutre', 'Poutre de plafond', teinte=('chene_h',), suspendu=True, reduit=(.6, .3))
def _(p): p.boite((1, .15, .16), (0, 0, -.08), 'chene_h', .012, 2, 0)


@decor('porte_reserve', 'Porte de la réserve', teinte=('bois_v',), mural=True)
def _(p):
    for x in (-.45, .45): p.boite((.09, .045, 2.12), (x, .0225, 1.06), 'bois_v', .006, 2, 2)
    p.boite((.99, .045, .09), (0, .0225, 2.125), 'bois_v', .006, 2, 0); p.boite((.81, .025, 2.08), (0, .0125, 1.04), 'bois_v', .003, 1, 2)
    for z, h in ((.48, .66), (1.50, 1.00)):
        for x in (-.18, .18): p.boite((.28, .012, h), (x, .028, z), 'bois_v', .009, 1, 2)
    p.boite((.045, .006, .16), (.34, .028, 1.03), 'laiton', .002); p.boule(.025, (.34, .062, 1.06), 'laiton', 16, 10); p.cyl(.008, .03, (.34, .045, 1.06), 'laiton', 10, 'Y')


@decor('estrade', 'Estrade de bois', teinte=('chene_h',), solide=True, reduit=(.6, .3))
def _(p):
    for i in range(8): p.boite((1, .122, .022), (0, -.4375 + .125 * i, .149), 'chene_h', .003, 1, 0)
    p.boite((.99, .98, .138), (0, 0, .069), 'planche_n', 0, 1, 0)


# ------------------------------------------------------------------ lumières
def ampoule(p, z, r=.034): p.boule(r, (0, 0, z), 'lueur', 16, 10); p.cyl(.017, .05, (0, 0, z + .045), 'laiton', 14, 'Z')


@decor('suspension_email', 'Suspension de tôle émaillée', teinte=('peint_v',), suspendu=True)
def _(p):
    p.cyl(.05, .03, (0, 0, -.015), 'laiton', 20, 'Z'); p.cyl(.004, .42, (0, 0, -.23), 'noir', 6, 'Z')
    with p.en(T(0, 0, .20)): p.tour([(.20, -.86), (.205, -.852), (.17, -.80), (.09, -.735), (.045, -.70), (.040, -.64), (0, -.635)], 'peint_v', 36); p.tour([(.198, -.86), (.166, -.806), (.086, -.742), (0, -.735)][::-1], 'email_l', 36); ampoule(p, -.822, .040)


@decor('suspension_opaline', 'Globe d’opaline', suspendu=True)
def _(p): p.cyl(.055, .03, (0, 0, -.015), 'laiton', 20, 'Z'); p.cyl(.007, .28, (0, 0, -.16), 'laiton', 10, 'Z'); p.tour([(.060, -.33), (.055, -.31), (.030, -.28), (0, -.275)], 'laiton', 24); p.boule(.13, (0, 0, -.44), 'opaline_l', 28, 18, (1, 1, .92))


@decor('lanterne_fer', 'Lanterne de fer ajouré', suspendu=True)
def _(p):
    p.chaine((0, 0, 0), (0, 0, -.22), 'noir', .035, .0035); n = 6; r = .10
    with p.en(T(0, 0, .18)):
        p.tour([(.12, -.53), (.115, -.52), (.02, -.42), (0, -.40)], 'fer', n); p.tour([(0, -.80), (.115, -.80), (.115, -.785), (0, -.785)], 'fer', n); p.boule(.018, (0, 0, -.82), 'fer', 10, 8)
        for k in range(n):
            a = 2 * pi * k / n; b = 2 * pi * (k + 1) / n; p.cyl(.006, .26, (.108 * cos(a), .108 * sin(a), -.655), 'fer', 6, 'Z'); q = [(r * cos(a), r * sin(a)), (r * cos(b), r * sin(b))]
            p.brut([(*q[0], -.785), (*q[1], -.785), (*q[1], -.53), (*q[0], -.53)], [[0, 1, 2, 3]], ('ambre_l', 'lueur')[k % 2]); c = ((q[0][0] + q[1][0]) / 2 * 1.02, (q[0][1] + q[1][1]) / 2 * 1.02, -.655)
            for s in (-55, 55):
                with p.en(T(*c), R('Z', math.degrees((a + b) / 2) + 90), R('Y', s)): p.boite((.17, .004, .006), (0, 0, 0), 'fer', 0)


@decor('couronne_lumiere', 'Couronne de cierges', suspendu=True)
def _(p):
    for k in range(3): a = 2 * pi * k / 3; p.chaine((0, 0, -.05), (.40 * cos(a), .40 * sin(a), -.75), 'noir', .045, .004)
    p.cyl(.012, .06, (0, 0, -.03), 'fer', 10, 'Z'); p.tube(cercle(.42, (0, 0, -.78), 40, 'xy'), .014, 'fer', 8, ferme=True)
    for k in range(8):
        a = 2 * pi * k / 8 + .2; x, y = .42 * cos(a), .42 * sin(a); p.tourne((x, y, -.78), .038, [(0, 0), (.6, .002), (1, .022), (.95, .024), (0, .016)], 'laiton', 16); p.cyl(.013, .12, (x, y, -.705), 'cire', 10, 'Z'); p.boule(.011, (x, y, -.625), 'lueur', 8, 6, (1, 1, 2.1))


# ------------------------------------------------------------------ café
def bouteilles(p, x0, x1, y, z, mats, pas=.085):
    g = p.rnd; x = x0
    while x < x1:
        if g.random() < .9:
            with p.en(T(x + g.uniform(-.008, .008), y + g.uniform(-.015, .015), z)): h = g.uniform(.24, .32); r = g.uniform(.030, .037); p.bouteille_(T(0, 0, 0), g.choice(mats), h, r); p.cyl(r + .0008, h * .22, (0, 0, h * .30), g.choice(('papier', 'papier_o', 'peint_c')), 12, 'Z')
        x += pas


@decor('etagere_bar', 'Buffet du bar, bouteilles et glace', teinte=('bois_v',), solide=True)
def _(p):
    p.boite((1.9, .40, .86), (0, .0, .43), 'bois_v', .006, 1, 0); p.boite((1.98, .46, .035), (0, .0, .878), 'marbre_h', .008, 2)
    for x in (-.72, -.24, .24, .72): p.boite((.42, .014, .66), (x, .205, .44), 'bois_v', .010, 1, 2); p.boule(.014, (x + .15, .222, .50), 'laiton', 10, 8)
    p.boite((1.9, .03, 1.25), (0, -.19, 1.52), 'bois_v', .003, 1, 2); p.boite((1.70, .006, 1.02), (0, -.171, 1.48), 'glace_h', 0)
    for x in (-.92, 0, .92): p.boite((.07, .19, 1.25), (x, -.105, 1.52), 'bois_v', .006, 1, 2)
    p.boite((2.02, .30, .07), (0, -.06, 2.18), 'bois_v', .012, 2, 0); p.boite((2.10, .34, .03), (0, -.05, 2.225), 'bois_v', .010, 2, 0)
    for z in (1.20, 1.56): p.boite((1.78, .17, .022), (0, -.10, z), 'bois_v', .004, 1, 0); p.lisse([(-.88, -.018, z + .045), (.88, -.018, z + .045)], .004, 'laiton', 6, 1)
    V_ = ('bouteille', 'verre_a', 'verre_r', 'verre_b', 'bouteille')
    for a, b in ((-.84, -.07), (.09, .86)): bouteilles(p, a, b, -.10, 1.215, V_); bouteilles(p, a, b, -.10, 1.575, V_)
    for i in range(7):
        with p.en(T(-.80 + .10 * i, .05, .897)): p.tour([(0, 0), (.030, 0), (.036, .10), (.034, .10), (.028, .006), (0, .006)], 'verre_v', 14)
    for i in range(5):
        for k in range(3): p.tourne((.30 + .12 * i, .02, .897 + .045 * k), .045, [(0, 0), (.6, 0), (1, .042), (.94, .042), (.55, .008), (0, .008)], 'ceramique', 16)


@decor('table_nappe', 'Table dressée', teinte=('nappe_t',), solide=True)
def _(p):
    for x in (-.33, .33):
        for y in (-.33, .33): p.cyl(.022, .72, (x, y, .36), 'bois_clair', 10, 'Z')
    n = 12; w = .80
    def m(u, v): a, b = int(u * n) % 2, int(v * n) % 2; return 'nappe_t' if a and b else 'nappe_m' if a or b else 'nappe_c'
    p.nappe(lambda u, v: (w * (u - .5), w * (v - .5), .742), n, n, m)
    for k in range(4):
        with p.en(R('Z', 90 * k)): p.nappe(lambda u, v: (w * (.5 - u), w / 2 + .004 + .018 * (1 - v) * (1 + sin(u * 19)), .742 - .27 * (1 - v)), 24, 4, m)
    for s in (-1, 1):
        with p.en(R('Z', 90 + 90 * s), T(0, -.24, .744)):
            p.tour([(0, 0), (.07, 0), (.115, .014), (.113, .017), (.07, .005), (0, .005)], 'ceramique', 28); p.boite((.014, .17, .003), (.155, 0, .002), 'argent', .001); p.boite((.014, .17, .003), (-.155, 0, .002), 'argent', .001); p.boite((.07, .11, .012), (-.215, 0, .006), 'nappe_t', .003)
            with p.en(T(.12, .15, 0)): p.tour([(0, 0), (.026, 0), (.027, .003), (.005, .008), (.004, .06), (.026, .085), (.031, .115), (.026, .145), (.024, .145), (.028, .115), (.022, .088), (0, .070)], 'verre_v', 16)
    p.bouteille_(T(-.06, .02, .744), 'verre_v', .25, .040)
    with p.en(T(.05, -.02, 0)):
        p.tour([(0, .744), (.030, .744), (.034, .78), (.020, .83), (.022, .845), (0, .845)], 'peint_b', 16)
        for k in range(5): a = k * 1.3; c = (.03 * cos(a), .03 * sin(a), .93 + .02 * (k % 3)); p.tube([(0, 0, .84), c], .0018, 'verdure', 4, bouts=False); p.boule(.017, c, ('rouge_f', 'blanc_f')[k % 2], 8, 6, (1, 1, .7))


@decor('banquette_cafe', 'Banquette capitonnée', teinte=('moleskine',), solide=True)
def _(p):
    p.boite((1, .44, .30), (0, .22, .15), 'noyer', .004, 1, 0); p.boite((.995, .48, .14), (0, .25, .37), 'moleskine', .035, 3)
    p.boite((1, .05, 1.10), (0, .025, .55), 'noyer', .004, 1, 0); p.boite((1, .10, .04), (0, .05, 1.11), 'noyer', .010, 2, 0)
    for i in range(4): p.boite((.246, .09, .50), (-.375 + .25 * i, .09, .76), 'moleskine', .030, 3)
    p.lisse([(-.5, .10, 1.20), (.5, .10, 1.20)], .010, 'laiton', 10, 1); [p.cyl(.007, .08, (x, .10, 1.16), 'laiton', 8, 'Z') for x in (-.4, .4)]


@decor('ardoise_murale', 'Ardoise du jour', mural=True)
def _(p): p.boite((.66, .022, .96), (0, .011, .48), 'noyer', .006, 2, 2); p.image(.58, .86, (0, .0232, .485), 'menu', 'affiche'); p.boite((.40, .05, .012), (0, .035, .02), 'noyer', .003, 1, 0); p.cyl(.006, .06, (.08, .045, .032), 'blanc_f', 8, 'X')


@decor('miroir_bistrot', 'Grande glace au cadre doré', mural=True)
def _(p):
    p.boite((1.30, .012, .80), (0, .006, .43), 'glace_h', 0)
    for z in (.035, .825): p.boite((1.40, .035, .07), (0, .018, z), 'dorure', .012, 2, 0)
    for x in (-.66, .66): p.boite((.07, .035, .80), (x, .018, .43), 'dorure', .012, 2, 2)


@decor('brise_bise', 'Rideau de vitrine', teinte=('voile_t',), mural=True)
def _(p):
    p.lisse([(-.5, .03, .66), (.5, .03, .66)], .007, 'laiton', 10, 1); p.nappe(lambda u, v: (.49 - .98 * u, .03 + .014 * sin(u * 62) * (.4 + .6 * (1 - v)), .035 * abs(sin(u * 31)) * (1 - v) + .66 * v), 40, 4, 'voile_t', ep=.002); [p.boule(.013, (x, .03, .66), 'laiton', 12, 8) for x in (-.5, .5)]


@decor('rideau_long', 'Paire de longs rideaux', teinte=('rideau_t',), mural=True)
def _(p):
    p.lisse([(-.66, .05, 1.45), (.66, .05, 1.45)], .012, 'laiton', 12, 1); [p.boule(.024, (x, .05, 1.45), 'laiton', 14, 10) for x in (-.67, .67)]; serre = lambda v: 1 - .45 * math.exp(-((v - .42) / .16) ** 2)
    for s in (-1, 1): p.nappe(lambda u, v: ((.64 - .30 * u * serre(v)) if s > 0 else (-.64 + .30 * (1 - u) * serre(v)), .05 + .022 * sin(u * 34) * (.6 + .4 * (1 - v)), 1.45 * v), 36, 12, 'rideau_t', ep=.004); p.boite((.21, .075, .035), (s * .555, .05, .61), 'dorure', .010, 2)


@decor('tapis_passage', 'Tapis de passage', teinte=('laine_t',), reduit=(.6, .3))
def _(p):
    p.boite((1, 1, .008), (0, 0, .004), 'laine_t', 0)
    for s in (-1, 1): p.boite((.035, 1, .0024), (s * .40, 0, .0086), 'laine_c', 0); p.boite((.012, 1, .0024), (s * .455, 0, .0086), 'laine_o', 0); p.boite((.012, 1, .0024), (s * .35, 0, .0086), 'laine_o', 0)
    for j in range(4):
        with p.en(T(0, -.375 + .25 * j, .0086), R('Z', 45)): p.boite((.11, .11, .0024), (0, 0, 0), 'laine_c', 0); p.boite((.055, .055, .0040), (0, 0, .0003), 'laine_o', 0)


# ------------------------------------------------------------------ épicerie et poste
@decor('comptoir_bois', 'Comptoir de boutique', teinte=('bois_v',), solide=True)
def _(p):
    p.boite((1.60, .54, .84), (0, 0, .46), 'bois_v', .004, 1, 0); p.boite((1.60, .50, .06), (0, -.02, .03), 'noyer', 0, 1, 0); p.boite((1.72, .66, .045), (0, 0, .902), 'chene_h', .012, 3, 0)
    for i in range(4): p.boite((.34, .016, .62), (-.585 + .39 * i, .278, .47), 'bois_v', .012, 1, 2); p.boite((.24, .012, .50), (-.585 + .39 * i, .288, .47), 'bois_v', .010, 1, 2)
    p.boite((1.60, .03, .05), (0, .285, .855), 'bois_v', .008, 2, 0)


@decor('rayon_bocaux', 'Rayonnage de bocaux et de paniers', teinte=('bois_v',), solide=True)
def _(p):
    g = p.rnd
    for x in (-.585, .585): p.boite((.03, .38, 2.05), (x, 0, 1.025), 'bois_v', .004, 1, 2)
    p.boite((1.17, .015, 2.0), (0, -.18, 1.02), 'bois_v', 0, 1, 2); p.boite((1.24, .42, .05), (0, 0, 2.07), 'bois_v', .012, 2, 0); Z = (.10, .52, .94, 1.32, 1.68)
    for z in Z: p.boite((1.16, .36, .024), (0, 0, z), 'bois_v', .004, 1, 0)
    for i in range(3):  # paniers du bas
        with p.en(T(-.38 + .38 * i, .01, .112)):
            p.tour([(0, 0), (.13, 0), (.165, .17), (.155, .17), (.12, .012), (0, .012)], 'osier', 18)
            for k in range(14): a = g.uniform(0, 6.28); r = .115 * math.sqrt(g.random()); p.boule(g.uniform(.030, .040), (r * cos(a), r * sin(a), .16 + g.uniform(0, .035)), ('fruit_r', 'fruit_j', 'fruit_v')[i], 8, 6)
    for i in range(8):  # bocaux
        with p.en(T(-.50 + .143 * i, .03, .532)): h = g.choice((.20, .26)); p.tour([(0, 0), (.052, 0), (.055, .01), (.055, h * .8), (.042, h * .92), (0, h * .92)], g.choice(('confit_r', 'confit_o', 'confit_v', 'confit_n')), 16); p.cyl(.044, .02, (0, 0, h * .95), 'laiton', 16, 'Z', b=.003); p.cyl(.0555, h * .26, (0, 0, h * .42), 'papier', 16, 'Z')
    for i in range(9):  # boîtes
        for k in range(2 if g.random() < .6 else 1): p.cyl(.050, .11, (-.50 + .124 * i, .02, 1.008 + .112 * k), ('peint_r', 'peint_b', 'peint_j', 'peint_v', 'peint_c')[(i * 2 + k) % 5], 16, 'Z', b=.003)
    x = -.55
    while x < .44: w = g.uniform(.09, .14); h = g.uniform(.17, .27); p.boite((w, .15, h), (x + w / 2, .03, 1.332 + h / 2), g.choice(('peint_c', 'carton', 'peint_r', 'peint_v', 'peint_o', 'peint_b')), .003); p.boite((w * .7, .003, h * .3), (x + w / 2, .106, 1.332 + h * .55), 'papier', 0); x += w + .012
    bouteilles(p, -.51, .52, .03, 1.692, ('bouteille', 'verre_a', 'verre_v'), .098)
    for z in Z[1:]:
        for i in range(5): p.boite((.06, .003, .032), (-.46 + .23 * i + g.uniform(-.03, .03), .182, z), 'papier', 0)


@decor('bocaux_comptoir', 'Bocaux de confiseries')
def _(p):
    g = p.rnd
    for i, m in enumerate(('confit_r', 'fruit_j', 'confit_v')):
        with p.en(T(-.16 + .16 * i, 0, 0)):
            p.tour([(0, 0), (.062, 0), (.068, .012), (.068, .05), (0, .05)], 'verre_v', 18)
            for _k in range(26): a = g.uniform(0, 6.28); r = .045 * math.sqrt(g.random()); p.boule(.016, (r * cos(a), r * sin(a), .055 + .10 * g.random()), m, 7, 5)
            for a in range(6): p.cyl(.0025, .16, (.064 * cos(a * pi / 3), .064 * sin(a * pi / 3), .12), 'verre_v', 5, 'Z')
            p.tour([(0, .20), (.066, .20), (.070, .205), (.066, .222), (.02, .232), (.016, .25), (0, .252)], 'argent', 18)


@decor('jambons', 'Jambons et saucissons pendus', suspendu=True)
def _(p):
    p.lisse([(-.7, 0, -.06), (.7, 0, -.06)], .012, 'fer', 10, 1); [p.cyl(.006, .06, (x, 0, -.03), 'fer', 8, 'Z') for x in (-.6, .6)]
    for i, x in enumerate((-.56, -.38, -.22, -.02, .16, .34, .52)):
        p.tube([(x, 0, -.05), (x, 0, -.16)], .003, 'corde_c', 5)
        with p.en(T(x, 0, 0)):
            if i % 3 == 0: p.tour([(0, -.62), (.06, -.60), (.092, -.50), (.085, -.40), (.045, -.26), (.022, -.17), (0, -.155)], 'jambon', 18)
            else: p.tour([(0, -.50), (.020, -.49), (.027, -.45), (.026, -.22), (.018, -.17), (0, -.16)], 'saucisson', 12)


def _affiche(cle, titre, rect, w=.50, h=.72):
    @decor(cle, titre, mural=True)
    def _(p):
        p.boite((w - .02, .008, h - .02), (0, .006, h / 2), 'papier', 0); p.image(w - .05, h - .05, (0, .0115, h / 2), rect, 'affiche')
        for z in (.012, h - .012): p.boite((w, .020, .026), (0, .012, z), 'noyer', .005, 1, 0)
        for x in (-w / 2 + .012, w / 2 - .012): p.boite((.026, .020, h), (x, .012, h / 2), 'noyer', .005, 1, 2)


_affiche('cadre_lac', 'Affiche encadrée « Le Grand Lac »', 'aff_bac'); _affiche('cadre_bal', 'Affiche encadrée « Grand bal »', 'aff_bal'); _affiche('cadre_cols', 'Affiche encadrée « La route des cols »', 'aff_col'); _affiche('cadre_avis', 'Avis au public', 'aff_avis', .40, .56); _affiche('cadre_journal', 'Une du journal encadrée', 'journal', .62, .46)


# ------------------------------------------------------------------ chapelle
@decor('retable', 'Retable peint et doré', teinte=('bois_v',), mural=True)
def _(p):
    p.boite((2.30, .08, .50), (0, .04, .25), 'bois_v', .008, 2, 0); p.boite((2.10, .05, 1.70), (0, .025, 1.35), 'bois_v', .004, 1, 2); p.boite((2.44, .20, .08), (0, .10, .53), 'dorure', .018, 2, 0); p.boite((2.44, .22, .09), (0, .11, 2.24), 'dorure', .020, 2, 0)
    for x in (-1.0, -.42, .42, 1.0): p.tourne((x, .12, .57), .062, [(0, 0), (1.25, 0), (1.25, .05), (1, .07), (.92, .8), (.82, 1.46), (1.05, 1.50), (1.25, 1.58), (1.25, 1.62), (0, 1.62)], 'dorure', 18)
    for x in (-.71, .71):
        p.boite((.40, .012, 1.24), (x, .055, 1.24), 'fond_b', 0); p.tube([(x - .20, .065, .62), (x - .20, .065, 1.66), (x - .14, .065, 1.80), (x, .065, 1.87), (x + .14, .065, 1.80), (x + .20, .065, 1.66), (x + .20, .065, .62)], .013, 'dorure', 8)
        with p.en(T(x, .085, .66)): p.tour([(0, 0), (.10, 0), (.115, .06), (.085, .45), (.10, .62), (.045, .72), (0, .725)], ('toile_r', 'toile_b')[x > 0], 18); p.boule(.058, (0, 0, .79), 'peau_c', 16, 12, (1, 1, 1.2)); p.tube(cercle(.095, (0, -.01, .81), 24, 'xz'), .005, 'dorure', 6, ferme=True)
    p.boite((.70, .012, 1.40), (0, .055, 1.36), 'fond_r', 0); p.boite((.05, .04, 1.02), (0, .085, 1.38), 'dorure', .008, 2, 2); p.boite((.56, .04, .05), (0, .085, 1.60), 'dorure', .008, 2, 0)
    for k in range(16):
        with p.en(T(0, .070, 1.60), R('Y', 11 + 22.5 * k)): p.boite((.007, .010, .19), (0, 0, .15), 'dorure', 0)
    p.nappe(lambda u, v: (1.05 * (1 - 2 * u), .10, 2.28 + v * .48 * (1 - (2 * u - 1) ** 2)), 24, 2, 'bois_v', ep=.06); p.boule(.13, (0, .11, 2.46), 'dorure', 20, 14, (1, .35, 1))


@decor('croix_tenture', 'Croix de bois sur tenture', teinte=('rideau_t',), mural=True)
def _(p):
    p.lisse([(-.95, .05, 2.40), (.95, .05, 2.40)], .014, 'fer', 10, 1); p.nappe(lambda u, v: (.88 - 1.76 * u, .05 + .025 * sin(u * 46) * (.5 + .5 * (1 - v)), .05 + 2.35 * v), 60, 6, 'rideau_t', ep=.004)
    p.boite((.12, .06, 1.60), (0, .125, 1.42), 'chene_h', .012, 2, 2); p.boite((1.02, .06, .12), (0, .13, 1.80), 'chene_h', .012, 2, 0)


@decor('ex_voto', 'Bateau votif suspendu', teinte=('peint_b',), suspendu=True)
def _(p):
    with p.en(T(0, 0, .25)):
        for x in (-.32, .32): p.tube([(x, 0, -.85), (0, 0, -.25)], .0025, 'corde_c', 5)
        def coque(u, v): x = -.42 + .84 * u; l = .115 * max(0, 1 - abs(2 * u - 1) ** 2.6) + .004; a = pi * v; return (x, -l * cos(a), -.92 - .14 * sin(a) * (1 - .35 * abs(2 * u - 1) ** 3) + .05 * abs(2 * u - 1) ** 2.4)
        p.nappe(lambda u, v: coque(1 - u, v), 26, 10, lambda u, v: 'peint_b' if .25 < v < .75 else 'peint_c', ep=.006); p.boite((.74, .17, .008), (0, 0, -.915), 'chene_h', 0, 1, 0)
        for x, h in ((-.18, .46), (.10, .54)):
            p.cyl(.007, h, (x, 0, -.91 + h / 2), 'chene_h', 8, 'Z')
            for z0, w, q in ((.08, .30, .20), (.31, .22, .15)): p.nappe(lambda u, v: (x + .02 + .035 * sin(pi * v), w * (u - .5), -.91 + z0 + q * v), 6, 5, 'voile_c', ep=.002); p.cyl(.004, w + .03, (x, 0, -.91 + z0 + q), 'chene_h', 6, 'Y')
        p.tube([(.40, 0, -.88), (.60, 0, -.80)], .005, 'chene_h', 6)


@decor('harmonium', 'Harmonium de chapelle', solide=True)
def _(p):
    p.boite((1.18, .42, .72), (0, -.05, .36), 'noyer', .006, 2, 0); p.boite((1.24, .30, .50), (0, -.12, .97), 'noyer', .008, 2, 0); p.boite((1.30, .38, .035), (0, -.09, 1.235), 'noyer', .010, 2, 0); p.boite((1.18, .26, .035), (0, .20, .70), 'noyer', .006, 2, 0)
    for i in range(29):
        p.boite((.0345, .15, .014), (-.504 + .036 * i, .235, .725), 'ivoire', .002)
        if i % 7 in (0, 1, 3, 4, 5): p.boite((.018, .09, .014), (-.486 + .036 * i, .205, .737), 'noir', .002)
    for i in range(9): p.cyl(.014, .03, (-.40 + .10 * i, .045, .86), 'ivoire', 12, 'Y')
    p.boite((.62, .02, .26), (0, .055, 1.08), 'noyer', .004, 1, 0); p.image(.24, .20, (.02, .068, 1.08), 'aff_avis', 'affiche')
    for x in (-.17, .17): p.boite((.26, .30, .03), (x, .28, .09), 'cuir', .006, 2)
    for x in (-.55, .55): p.boite((.07, .07, .70), (x, .30, .35), 'noyer', .012, 2, 2)


# ------------------------------------------------------------------ part du catalogue : ses imprimés prennent alors leur place dans la planche du village
base.IMP.update(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'village.json'))))
import bivouac, bourg, equipement, exterieur, commerce, confort, cuisine, deco, ferme, fete, hiver, loisirs, mer, plantes, salon, service, souvenirs, vie  # noqa: E401,E402

F, S, M_, L_ = {}, dict(solide=True), dict(mural=True), dict(allume=True)
EMPRUNTS = {
    'applique': {**M_, **L_}, 'bougies': L_, 'lanterne_marine': L_, 'barometre': M_, 'miroir_soleil': M_, 'hublot_miroir': M_, 'roue_barre': M_, 'bouee_couronne': M_, 'chalet_coucou': M_, 'cloche_vache': M_, 'skis': M_, 'raquettes_neige': M_, 'casseroles': M_, 'ail_tresse': M_, 'portemanteau': M_, 'fer_bonheur': M_, 'cigale_faience': M_, 'tambourin_nord': M_,
    'pothos': F, 'monstera': S, 'fougere': F, 'cactus': F, 'succulentes': F, 'bouquet': F, 'tapis_rond': F, 'poele_refuge': S, 'seau_charbon': S, 'fauteuil': S, 'chaise_bistrot': S, 'tonneau_bois': S, 'baby_foot': S, 'poste_radio': F, 'gramophone': F, 'accordeon': F, 'contrebasse': S,
    'pichet_verres': F, 'cafetiere': F, 'theiere_service': F, 'moulin_cafe': F, 'panier_oeufs': F, 'huche_pain': F, 'theiere_dunes': F, 'bateau_bouteille': F, 'assiette_peinte': F, 'sonnaille': F, 'phare_souvenir': F, 'boule_neige': F, 'rose_sables': F, 'cactus_ceramique': F, 'moulin_plaine': F, 'sabots_fleuris': F, 'champignon_boite': F, 'gigognes': F, 'machine_ecrire': F, 'livres': F,
}
TRI = {f.cle: sum(len(a) - 2 for a in f.corps.f) + sum(len(a) - 2 for m in f.mobiles for a in m[0].f) + sum(len(a) - 2 for c in f.contenus for a in c[0].f) for f in base.OUT}
manque = [c for c in EMPRUNTS if c not in TRI]; assert not manque, manque
budget = lambda c: 1500 if EMPRUNTS[c].get('solide') else 800
part = lambda c: min(1, budget(c) / TRI[c])  # les niveaux se comptent sur le modèle entier
emprunte({c: {**o, 'reduit': (.38 * part(c), .09 * part(c)), **({'fin': part(c)} if part(c) < .84 else {})} for c, o in EMPRUNTS.items()})
exporte_lot('salles', 'Salles ouvertes au public')
