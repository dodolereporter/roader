"""Campagne : clôtures, murets, foin, puits, pique-nique, bois."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *


@decor('cloture_bois', 'Clôture de perches', solide=True)
def _(p):
    for x in (-1.5, 0, 1.5): p.poteau((x, 0, -.3), 1.45, .062, 'pieu', 12, penche=(p.rnd.uniform(-.05, .05), p.rnd.uniform(-.04, .04)))
    for z in (.38, .92): p.lisse([(-1.72, .06, z + .02), (-.7, .075, z - .03), (.4, .07, z + .02), (1.70, .075, z - .01)], [.044, .048, .046, .04, .042, .045, .046, .043, .042, .041, .043, .044, .045, .043, .042, .040], 'pieu', 9, 5)


@decor('cloture_cassee', 'Clôture effondrée', solide=True)
def _(p):
    p.poteau((-1.4, 0, -.3), 1.40, .062, 'pieu', 12, penche=(-.10, .06)); p.poteau((.3, 0, -.3), 1.25, .06, 'pieu', 12, penche=(.30, .22)); p.lisse([(-1.6, .06, .90), (-.6, .10, .60), (.5, .25, .08)], .042, 'pieu', 9, 4); p.lisse([(-1.7, .12, .36), (.1, .16, .10), (1.6, .34, .05)], .044, 'pieu', 9, 4)


@decor('grillage', 'Clôture à moutons', solide=True)
def _(p):
    for x in (-1.5, 1.5): p.poteau((x, 0, -.3), 1.42, .05, 'pieu', 10)
    for z in (.10, .24, .40, .60, .84): p.tube([(-1.5, .05, z), (0, .05, z - .012), (1.5, .05, z)], .0024, 'zinc', 3)
    for i in range(19): x = -1.42 + i * .158; p.tube([(x, .05, .10), (x, .05, .84)], .0018, 'zinc', 3)
    p.tube([(-1.5, .05, 1.02), (0, .05, .995), (1.5, .05, 1.02)], .003, 'rouille', 3)


@decor('muret', 'Muret de pierres sèches', solide=True, reduit=(.34, .10))
def _(p):
    g = p.rnd
    for k in range(4):
        x = -1.28; z = k * .165
        while x < 1.22:
            l = g.uniform(.20, .42)
            for y in (-.13, .13): p.caillou(.5, (0, 0, 0), 'roche', (1, 1, 1), 9) if False else None; w = p.en(T(x + l / 2, y + g.uniform(-.02, .02), z + .085), R('Z', g.uniform(-9, 9)), R('X', g.uniform(-6, 6))); w.__enter__(); p.dalle(l * 1.02, .25, .175, (0, 0, -.088), ('roche', 'moellon', 'pierre_g')[int(g.random() * 3)], min(.07, l * .28), .028, 3, 0); w.__exit__(None, None, None)
            x += l
    x = -1.25
    while x < 1.2: l = g.uniform(.26, .40); w = p.en(T(x + l / 2, 0, .66), R('Y', g.uniform(-5, 5)), R('Z', g.uniform(-5, 5))); w.__enter__(); p.dalle(l, .46, .10, (0, 0, 0), 'roche', .06, .022, 3, 0); w.__exit__(None, None, None); x += l
    p.tas(.16, .05, 'verdure', (.5, .02, .74), 12, 4); p.tas(.13, .04, 'verdure_c', (-.7, .05, .74), 12, 4)


@decor('meule', 'Balle de foin ronde', solide=True, reduit=(.26, .06))
def _(p):
    g = p.rnd
    with p.en(T(0, 0, .70), R('Y', 90)):
        p.nappe(lambda u, v: ((.70 + .016 * sin(u * 2 * pi * 31) + .012 * noise.noise(Vector((u * 40, v * 9, 1)))) * cos(2 * pi * u), (.70 + .016 * sin(u * 2 * pi * 31) + .012 * noise.noise(Vector((u * 40, v * 9, 1)))) * sin(2 * pi * u), -.62 + 1.24 * v), 96, 8, 'paille_h')
        for s in (-1, 1): p.nappe(lambda u, v: ((.71 * v) * cos(2 * pi * u * s), (.71 * v) * sin(2 * pi * u * s), s * (.62 + .022 * sin(v * 46 + u * 6.28) + .015 * noise.noise(Vector((cos(6.28 * u) * v * 9, sin(6.28 * u) * v * 9, 3))))), 40, 14, 'paille_h')
        for z in (-.45, -.22, 0, .22, .45): p.tube(cercle(.716, (0, 0, z), 48), .0035, 'corde_b', 3, ferme=True)
    for i in range(50): a = g.uniform(0, 2 * pi); q = g.uniform(.2, .85); c = Vector((q * cos(a) * 1.1, q * sin(a), .008)); d = Vector((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(0, .2))).normalized() * g.uniform(.05, .14); p.tube([c, c + d], .0022, 'paille_h', 3)


@decor('table_piquenique', 'Table de pique-nique', solide=True)
def _(p):
    for k in range(5): p.planche_((-.95, -.30 + k * .15, .745), (.95, -.30 + k * .15, .745), .138, .042, 'planche')
    for s in (-1, 1): [p.planche_((-.95, s * (.66 + k * .145), .445), (.95, s * (.66 + k * .145), .445), .135, .042, 'planche') for k in (0, 1)]
    for x in (-.65, .65):
        p.boite((.05, .70, .09), (x, 0, .68), 'planche_n', .006); p.boite((.05, 1.66, .09), (x, 0, .375), 'planche_n', .006)
        for s in (-1, 1): p.planche_((x + .05, s * .68, 0), (x + .05, s * .20, .72), .10, .045, 'planche_n')


@decor('piquenique', 'Pique-nique oublié')
def _(p):
    p.nappe(lambda u, v: ((u - .5) * 1.7, (v - .5) * 1.3, .012 + .014 * abs(noise.noise(Vector((u * 5, v * 5, 4)))) + (.05 * max(0, u - .85) / .15 * (1 - v))), 30, 24, lambda u, v: 'toile_r' if (int(u * 10) + int(v * 8)) % 2 == 0 else 'toile_c')
    with p.en(T(.42, .24, .03), R('Z', 24)):
        p.loft([anneau(.36, .24, .06, 0), anneau(.40, .28, .07, .10), anneau(.42, .30, .07, .19), anneau(.38, .26, .06, .19), anneau(.34, .22, .05, .02)], 'osier', True, True); p.lisse([(0, -.145, .16), (0, -.13, .34), (0, 0, .42), (0, .13, .34), (0, .145, .16)], .010, 'osier', 8, 5); p.lisse([(-.215, -.1, .19), (-.30, 0, .24), (-.215, .1, .19)], .006, 'osier', 6, 3)
    p.bouteille_(T(-.20, .10, .06) @ R('Z', 40) @ R('X', 90)); p.bouteille_(T(.10, .34, .025)); [p.tourne((x, y, .024), .10, [(0, .004), (.6, .004), (1, .016), (.98, .022), (.62, .010), (0, .010)], 'ceramique', 26) for x, y in ((-.42, -.24), (.12, -.30))]
    with p.en(T(-.12, -.10, .05), R('Z', 70)): p.lisse([(-.17, 0, 0), (0, 0, .01), (.17, 0, 0)], [.018, .032, .039, .042, .043, .042, .039, .032, .018], 'paille_h', 12, 4)
    p.boule(.036, (.02, .06, .055), 'peint_r', 14, 10, (1, 1, .9)); p.boule(.035, (-.05, .16, .053), 'verdure_c', 14, 10, (1, 1, .9))


@decor('tas_bois', 'Tas de bûches', solide=True, reduit=(.30, .06))
def _(p):
    g = p.rnd
    for k in range(6):
        for i in range(12 - (k == 5) * 3):
            r = g.uniform(.062, .082); x = -.92 + i * .165 + (.08 if k % 2 else 0); z = .085 + k * .138; l = g.uniform(.40, .47); y = .27 + g.uniform(-.02, .02)
            with p.en(T(x, y, z), R('X', 90), R('Z', g.uniform(0, 360))): p.tour([(0, -l / 2), (r * .97, -l / 2), (r, -l / 2 + .006), (r, l / 2 - .006), (r * .97, l / 2), (0, l / 2)], ['planche', 'planche', 'ecorce', 'planche', 'planche'], 9)
    [p.poteau((x, .27, 0), 1.08, .04, 'pieu', 9) for x in (-1.06, 1.12)]


@decor('billot', 'Billot et hache', solide=True)
def _(p):
    p.tour([(0, .44), (.235, .44), (.25, .43), (.24, .2), (.27, .02), (.27, 0)], ['planche', 'planche', 'ecorce', 'ecorce', 'ecorce'], 26)
    with p.en(T(.02, 0, .47), R('Y', -34)): p.lisse([(0, 0, 0), (.02, 0, .30), (0, 0, .58), (.03, 0, .66)], [.016, .015, .014, .014, .014, .014, .015, .016, .018, .02], 'chene_h', 9, 3); p.boite((.17, .028, .075), (.05, 0, 0), 'fer', .006, 2)
    for a in (.4, 1.9, 3.6, 4.6): w = p.en(T(.42 * cos(a), .42 * sin(a), .05), R('Z', a * 57 + 40), R('Y', 90)); w.__enter__(); p.tour([(0, -.17), (.055, -.17), (.055, .17), (0, .17)], ['planche', 'ecorce', 'planche'], 5); w.__exit__(None, None, None)


@decor('puits', 'Puits de pierre', solide=True)
def _(p):
    p.tour([(.62, 0), (.64, .02), (.62, .72), (.70, .74), (.70, .86), (.44, .86), (.44, .74), (.44, .10), (0, .10)], ['moellon', 'moellon', 'pierre_t', 'pierre_t', 'pierre_t', 'pierre_t', 'moellon', 'charbon'], 40)
    for s in (-1, 1): p.poteau((s * .56, 0, .84), 1.05, .05, 'planche_n', 10)
    p.cyl(.085, .86, (0, 0, 1.55), 'chene_h', 16, 'X'); p.cyl(.02, 1.30, (.05, 0, 1.55), 'fer', 10, 'X'); p.lisse([(.70, 0, 1.55), (.72, 0, 1.36), (.86, 0, 1.36)], .012, 'fer', 8, 2); [p.tube(cercle(.092, (-.10 + k * .024, 0, 1.55), 16, 'yz'), .011, 'corde_c', 5, ferme=True) for k in range(8)]; p.tube([(-.10, .09, 1.55), (-.10, .09, 1.10)], .010, 'corde_c', 6)
    p.tourne((-.10, .09, .86), 1, [(0, 0), (.10, 0), (.125, .22), (.118, .22), (.095, .01), (0, .01)], 'zinc', 20)
    for s in (-1, 1):
        for k in range(5): p.planche_((-.80, s * (.08 + k * .13), 2.24 - k * .085), (.80, s * (.08 + k * .13), 2.24 - k * .085), .15, .022, 'planche')


@decor('abreuvoir', 'Abreuvoir de pierre', solide=True)
def _(p): p.loft([anneau(1.9, .72, .06, 0), anneau(1.92, .74, .07, .44), anneau(1.90, .72, .06, .50), anneau(1.62, .46, .06, .50), anneau(1.56, .40, .05, .16), anneau(.2, .1, .02, .15)], 'pierre_g', False, True); p.dalle(1.60, .44, .006, (0, 0, .41), 'eau_h', .05, 0); p.poteau((-.72, -.48, 0), 1.05, .05, 'pieu', 10); p.lisse([(-.72, -.46, .82), (-.72, -.25, .86), (-.72, -.12, .82), (-.72, -.10, .74)], .017, 'fonte_n', 10, 4)


@decor('ruches', 'Ruches', solide=True, teinte=('bois_b',))
def _(p):
    for x, m, h in ((-.62, 'bois_c', 2), (0, 'bois_b', 3), (.62, 'bois_c', 2)):
        [p.boite((.06, .36, .18), (x + s * .15, 0, .09), 'beton', .006) for s in (-1, 1)]
        for k in range(h): p.boite((.44, .44, .215), (x, 0, .30 + k * .222), m, .006); p.boite((.12, .016, .022), (x, .225, .33 + k * .222), 'planche', .003)
        z = .30 + h * .222 - .105; p.boite((.49, .49, .07), (x, 0, z + .03), 'zinc', .006); p.boite((.30, .05, .014), (x, .24, .20), 'planche', .002); p.boite((.24, .006, .012), (x, .222, .205), 'noir', 0); p.caillou(.09, (x + .05, 0, z + .12), 'roche', (1.2, .9, .7), 9)


@decor('boite_livres', 'Boîte à livres', solide=True)
def _(p):
    p.poteau((0, 0, 0), 1.0, .05, 'chene_h', 12); p.boite((.62, .36, .03), (0, 0, 1.0), 'bois_r', .004); [p.boite((.025, .34, .56), (s * .30, 0, 1.29), 'bois_r', .003) for s in (-1, 1)]; p.boite((.60, .02, .56), (0, -.16, 1.29), 'bois_r', .003); p.boite((.57, .30, .02), (0, 0, 1.28), 'bois_r', .002)
    for s in (-1, 1):
        with p.en(T(s * .18, 0, 1.655), R('Y', s * 28)): p.boite((.44, .46, .025), (0, 0, 0), 'zinc', .004)
    rang_livres(p, -.27, .22, -.14, 1.02, .22, .14, 5); rang_livres(p, -.26, .16, -.14, 1.295, .21, .14, 9); [p.boite((.024, .02, .54), (x, .175, 1.29), 'bois_c', .003) for x in (-.28, .28)]; [p.boite((.56, .02, .026), (0, .175, z), 'bois_c', .003) for z in (1.03, 1.55)]; p.boite((.53, .003, .49), (0, .175, 1.29), 'vitre', 0) if False else None; p.image(.34, .08, (0, .188, 1.555), 'livres_', 'affiche_e')


@decor('calvaire', 'Croix de chemin', solide=True)
def _(p): p.dalle(1.0, 1.0, .16, (0, 0, 0), 'pierre_g', .04, .02); p.dalle(.70, .70, .18, (0, 0, .16), 'pierre_g', .04, .02); p.dalle(.42, .42, .62, (0, 0, .34), 'pierre_t', .03, .02); p.dalle(.50, .50, .08, (0, 0, .96), 'pierre_t', .03, .02); p.dalle(.17, .17, 1.35, (0, 0, 1.04), 'pierre_t', .03, .018); p.dalle(.72, .16, .17, (0, 0, 1.86), 'pierre_t', .03, .018); pot(p, (.30, .30, .34), .075, .13); [p.feuille((.30, .30, .46), (cos(a), sin(a), 1.1), .12, .05, 'paille_h', 'ovale', .5, nu=2, nv=3) for a in np.linspace(0, 5.6, 7)]


@decor('charrette', 'Charrette abandonnée', solide=True, reduit=(.30, .06))
def _(p):
    with p.en(T(0, 0, .72), R('X', -9)):
        for k in range(8): p.planche_((-.56 + k * .16, -1.05, 0), (-.56 + k * .16, 1.05, 0), .15, .03, 'planche')
        for s in (-1, 1): [p.planche_((s * .66, -1.05, .12 + k * .17), (s * (.68 + .03 * k), 1.05, .12 + k * .17), .13, .026, 'planche') for k in range(2)]; [p.boite((.05, .06, .46), (s * .70, y, .16), 'planche_n', .006) for y in (-.8, 0, .8)]; p.planche_((s * .42, .6, -.06), (s * .40, 2.45, -.03), .085, .075, 'planche_n')
    for s in (-1, 1):
        with p.en(T(s * .88, -.15, .56), R('Y', 90 + s * 3)):
            p.tour([(.50, -.035), (.555, -.035), (.56, -.03), (.56, .03), (.555, .035), (.50, .035), (.50, -.035)], ['planche_n', 'rouille', 'rouille', 'rouille', 'planche_n', 'planche_n'], 40); p.cyl(.095, .20, (0, 0, 0), 'planche_n', 18); p.cyl(.05, .26, (0, 0, 0), 'rouille', 14)
            for k in range(12): a = 2 * pi * k / 12; p.tube([(.08 * cos(a), .08 * sin(a), 0), (.51 * cos(a), .51 * sin(a), 0)], [.026, .020], 'planche_n', 7)
    p.cyl(.03, 1.8, (0, -.15, .56), 'fer', 10, 'X'); p.tas(.62, .24, 'paille_h', (0, -.3, .80), 26, 8, .5, (.85, 1.1))


@decor('epouvantail', 'Épouvantail', solide=True)
def _(p):
    p.poteau((0, 0, -.2), 1.95, .035, 'pieu', 9); p.lisse([(-.72, 0, 1.30), (0, .02, 1.36), (.74, 0, 1.26)], .026, 'pieu', 8, 3); p.nappe(lambda u, v: ((.19 + .10 * v + .02 * sin(u * 30)) * cos(2 * pi * u), (.13 + .07 * v) * sin(2 * pi * u), 1.44 - .74 * v + .03 * sin(u * 23) * v), 34, 9, 'toile_b')
    for s in (-1, 1): p.nappe(lambda u, v: (s * (.12 + .50 * v), (.075 - .01 * v) * cos(2 * pi * u) + .01, 1.34 - .02 * v + (.085 + .02 * v) * sin(2 * pi * u) - .04 * v * (sin(2 * pi * u) < 0)), 16, 6, 'toile_b'); [p.tube([(s * .60, 0, 1.30), (s * (.76 + .02 * k), .05 * sin(k * 2), 1.24 + .06 * cos(k))], .0045, 'paille_h', 4) for k in range(7)]
    p.boule(.135, (0, .01, 1.62), 'osier', 18, 12, (.95, .95, 1.1)); p.tour([(.30, 1.70), (.31, 1.71), (.15, 1.75), (.13, 1.90), (.06, 1.95), (0, 1.95)], 'paille_h', 26)


import camping  # noqa: E402  (catalogue)
emprunte({'brasero': dict(solide=True), 'fauteuil_toile': dict(solide=True, teinte=('toile_verte', 'vert')), 'lanterne_tempete': {}, 'marmite_trepied': dict(solide=True), 'sac_dos': {}, 'hamac': dict(solide=True)})
exporte_lot('campagne', 'Campagne')
