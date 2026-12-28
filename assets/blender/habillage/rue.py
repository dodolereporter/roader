"""Rue et place : mobilier public, terrasses fermées, étals, réseaux."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *


def fleurs(p, x0, x1, y, z, n=46, coul=('rose_f', 'blanc_f'), haut=.26, prof=.12, retombe=.12):
    """Massif : feuilles réelles et corolles, serrées, un peu retombantes."""
    g = p.rnd
    for i in range(n):
        x = g.uniform(x0, x1); d = Vector((g.uniform(-.7, .7), g.uniform(-.9, .9), g.uniform(.25, 1))); b = Vector((x, y + g.uniform(-prof, prof), z + g.uniform(0, haut * .55)))
        for k in range(3): e = (d + Vector((g.uniform(-.7, .7), g.uniform(-.7, .7), g.uniform(-.3, .3)))).normalized(); p.feuille(b, e, g.uniform(.06, .10), g.uniform(.04, .06), ('verdure', 'verdure_c')[(i + k) % 3 == 0], 'ovale', .35, nu=2, nv=3)
    for i in range(int(n * 1.15)):
        x = g.uniform(x0 - .02, x1 + .02); dy = g.uniform(-1, 1); c = Vector((x, y + dy * prof * 1.25, z + haut * (1 - .55 * dy * dy) * g.uniform(.65, 1.12) - (retombe * abs(dy) if g.random() < .5 else 0))); m = coul[int(g.random() * len(coul))]; q = Vector((g.uniform(-.5, .5), dy * .8 + g.uniform(-.3, .3), .8)).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4(); r = g.uniform(.020, .031)
        p.tube([(x, y + dy * prof * .5, z), tuple(c)], .0022, 'verdure', 3, bouts=False)
        with p.en(T(*c), q): p.brut([(0, 0, .002)] + [(r * (1 if k % 2 == 0 else .62) * cos(k * pi / 5), r * (1 if k % 2 == 0 else .62) * sin(k * pi / 5), .009 * (k % 2 == 0)) for k in range(10)], [[0, k + 1, (k + 1) % 10 + 1] for k in range(10)], m); p.boule(r * .24, (0, 0, .004), 'fleur_jaune', 6, 4)


@decor('banc_fonte', 'Banc de fonte et lattes', solide=True)
def _(p):
    for x in (-.72, .72):
        with p.en(T(x, 0, 0)):
            p.lisse([(0, .30, .012), (0, .27, .03), (0, .235, .22), (0, .25, .40), (0, .18, .425), (0, -.10, .40), (0, -.20, .42), (0, -.25, .60), (0, -.30, .84)], [.019] * 41, 'fonte_v', 10, 5); p.lisse([(0, -.33, .012), (0, -.27, .05), (0, -.19, .22), (0, -.17, .40)], .019, 'fonte_v', 10, 5); p.lisse([(0, .24, .24), (0, .10, .16), (0, -.05, .16), (0, -.19, .24)], .012, 'fonte_v', 8, 5); p.lisse([(0, .24, .42), (0, .29, .56), (0, .22, .645), (0, .02, .62), (0, -.20, .635)], .015, 'fonte_v', 8, 5)
            p.lisse([(0, .10, .20), (0, .04, .28), (0, -.03, .30), (0, -.06, .25), (0, -.02, .22), (0, .02, .245)], .008, 'fonte_v', 7, 4)
    for k in range(5): p.planche_((-.88, .22 - k * .092, .447 - .006 * (2 - abs(k - 2)) + .004 * k * 0), (.88, .22 - k * .092, .447 - .006 * (2 - abs(k - 2))), .078, .032, 'bois_v')
    for z, y in ((.56, -.225), (.67, -.25), (.78, -.275)):
        with p.en(T(0, y, z), R('X', 103)): p.boite((1.76, .085, .030), (0, 0, 0), 'bois_v', .006, 2)
    for x in (-.72, .72): p.vis([(x, .22 - k * .092, .464) for k in range(5)], 'fer', .008, 'Z', .004)


@decor('banc_pierre', 'Banc de pierre', solide=True)
def _(p):
    p.dalle(1.9, .46, .13, (0, 0, .33), 'pierre_t', .035, .018, 4); [p.dalle(.26, .38, .34, (x, 0, 0), 'pierre_g', .03, .02) for x in (-.62, .62)]


@decor('borne_pierre', 'Chasse-roue de pierre', solide=True)
def _(p): p.tour([(0, 0), (.235, 0), (.235, .06), (.20, .10), (.185, .42), (.17, .58), (.125, .69), (.06, .735), (0, .745)], 'pierre_g', 26); p.v = [v + Vector((noise.noise(v * 5) * .012, noise.noise(v * 5 + Vector((9, 0, 0))) * .012, 0)) for v in p.v]


@decor('borne_chaine', 'Bornes et chaîne', solide=True)
def _(p):
    for x in (-1.1, 1.1): p.tour([(0, 0), (.115, 0), (.115, .03), (.085, .06), (.07, .12), (.062, .60), (.082, .63), (.082, .66), (.055, .69), (.075, .75), (.06, .81), (0, .84)], 'fonte_n', 22) if x > 9 else p.tourne((x, 0, 0), 1, [(0, 0), (.115, 0), (.115, .03), (.085, .06), (.07, .12), (.062, .60), (.082, .63), (.082, .66), (.055, .69), (.075, .75), (.06, .81), (0, .84)], 'fonte_n', 22)
    a, b = Vector((-1.03, 0, .62)), Vector((1.03, 0, .62)); n = 34
    for i in range(n):
        t = (i + .5) / n; c = a.lerp(b, t) - Vector((0, 0, .20 * 4 * t * (1 - t))); q = Vector((2.06, 0, -.8 * (1 - 2 * t))).to_track_quat('X', 'Z').to_matrix().to_4x4()
        with p.en(T(*c), q, R('X', 90 * (i % 2))): p.tube([(.044 * cos(w), .022 * sin(w), 0) for w in (2 * pi * j / 10 for j in range(10))], .0062, 'fonte_n', 5, ferme=True)


@decor('fontaine', 'Fontaine de village', solide=True)
def _(p):
    W, D_, H_ = 2.1, 1.0, .62
    p.dalle(2.5, 1.5, .10, (0, .05, 0), 'pierre_g', .05, .02); p.loft([anneau(W, D_, .10, .10), anneau(W + .03, D_ + .03, .10, .16), anneau(W - .02, D_ - .02, .10, .50), anneau(W + .08, D_ + .08, .12, .54), anneau(W + .08, D_ + .08, .12, H_), anneau(W - .18, D_ - .18, .07, H_), anneau(W - .20, D_ - .20, .06, .20), anneau(.2, .1, .02, .20)], 'pierre_t', False, True); p.dalle(W - .19, D_ - .19, .006, (0, 0, .535), 'eau_h', .06, 0)
    with p.en(T(0, -.66, 0)):
        p.dalle(.46, .40, 1.42, (0, 0, .08), 'pierre_t', .03, .02); p.dalle(.62, .54, .10, (0, 0, 1.46), 'pierre_t', .04, .025); p.tour([(0, 1.55), (.20, 1.55), (.22, 1.60), (.13, 1.66), (.10, 1.72), (.16, 1.80), (.17, 1.90), (.12, 2.0), (.03, 2.06), (0, 2.07)], 'pierre_t', 26)
        with p.en(T(0, .205, 1.02)): p.tour([(0, 0), (.01, 0)], 'fer', 4) if False else p.cyl(.085, .03, (0, .01, 0), 'fonte_r', 22, 'Y', b=.008)
        p.lisse([(0, .20, 1.02), (0, .34, 1.045), (0, .44, 1.02), (0, .47, .96)], .021, 'laiton', 12, 5); p.tube([(0, .47, .96), (0, .485, .80), (0, .50, .54)], [.011, .009, .012], 'verre', 8)
    p.tas(.20, .02, 'verdure', (.75, .62, .10), 12, 3)


@decor('boite_lettres', 'Boîte aux lettres', solide=True)
def _(p):
    p.boite((.09, .09, .75), (0, 0, .37), 'fonte_n', .008); p.dalle(.26, .26, .03, (0, 0, 0), 'beton', .02, .005); p.dalle(.48, .32, .60, (0, 0, .70), 'peint_j', .05, .012); p.dalle(.52, .36, .035, (0, .01, 1.30), 'peint_j', .06, .014)
    p.boite((.34, .012, .035), (0, .162, 1.17), 'noir', .003); p.boite((.38, .05, .012), (0, .18, 1.20), 'peint_j', .003); p.image(.20, .20, (0, .1625, .98), 'poste', 'affiche_e'); p.cyl(.012, .01, (.17, .163, .84), 'laiton', 12, 'Y')


@decor('poubelle_rue', 'Corbeille de rue', solide=True)
def _(p):
    p.tourne((0, 0, 0), 1, [(0, .06), (.185, .06), (.19, .08), (.20, .70), (.19, .70), (.178, .10), (0, .10)], 'zinc', 24)
    for i in range(18): a = 2 * pi * i / 18; [p.boite((.024, .048, .66), (.226, 0, .42), 'bois_v', .005) for _ in (0,)] if False else None; q = R('Z', math.degrees(a)); w = p.en(q); w.__enter__(); p.boite((.022, .058, .66), (.228, 0, .42), 'bois_v', .005, 1, 2); w.__exit__(None, None, None)
    for z in (.17, .66): p.tube(cercle(.244, (0, 0, z), 36), .008, 'fonte_n', 6, ferme=True)
    p.tube(cercle(.225, (0, 0, .765), 36), .016, 'fonte_n', 8, ferme=True); [p.lisse([(.21 * cos(a), .21 * sin(a), .02), (.215 * cos(a), .215 * sin(a), .40), (.222 * cos(a), .222 * sin(a), .765)], .012, 'fonte_n', 8, 2) for a in (0, pi / 2, pi, 3 * pi / 2)]
    p.oreiller(.33, .30, .14, (0, 0, .70), 'affiche' if False else 'papier', 10, plis=2.5)


@decor('poteau_elec', 'Poteau électrique de bois', solide=True, reduit=(.30, .08))
def _(p):
    p.tube([(0, 0, -.6), (0, 0, 2), (.01, 0, 5), (.03, 0, 8.3)], [.155, .145, .125, .10], 'pieu', 16); p.tour([(0, 8.3), (.115, 8.29), (.10, 8.36), (0, 8.42)], 'zinc', 16)
    for z, l in ((7.95, 1.7), (7.25, 1.3)):
        p.boite((l, .10, .12), (.02, .13, z), 'pieu', .008); [p.boite((.035, .008, .62), (s * l * .20, .19, z - .24), 'fer', .002) for s in ()]
        for x in np.linspace(-l / 2 + .10, l / 2 - .10, 4 if l > 1.5 else 2):
            p.cyl(.012, .10, (x, .13, z + .09), 'fer', 8); p.tourne((x, .13, z + .12), 1, [(0, 0), (.036, 0), (.046, .02), (.036, .035), (.046, .055), (.034, .075), (.036, .10), (.022, .12), (0, .125)], 'ceramique', 14)
    p.dalle(.46, .34, .62, (0, .32, 5.9), 'peint_g', .08, .02); [p.boite((.012, .05, .50), (x, .51, 6.2), 'peint_g', .003) for x in np.linspace(-.17, .17, 6)]; [p.tourne((x, .32, 6.52), 1, [(0, 0), (.03, 0), (.04, .03), (.025, .05), (.035, .08), (.02, .16), (0, .17)], 'ceramique', 12) for x in (-.13, 0, .13)]
    [p.lisse([(x, .32, 6.69), (x * 1.4, .25, 6.95), (x * 2.2, .16, 7.36)], .008, 'noir', 5, 5) for x in (-.13, 0, .13)]
    p.lisse([(.12, .05, 0), (.135, .05, 2.2), (.12, .05, 5.7), (.08, .22, 5.95)], .016, 'noir', 6, 3); p.image(.18, .13, (0, .150, 1.75), 'danger', 'affiche_e', .003)
    for z in (2.6, 3.1, 3.6, 4.1, 4.6): s = 1 if int(z * 2) % 2 else -1; p.lisse([(s * .10, 0, z), (s * .27, 0, z), (s * .28, 0, z + .04)], .010, 'fer', 6, 2)


@decor('cable', 'Câble tendu', suspendu=True, reduit=(.5, .3))
def _(p):
    # longueur 1 vers l'avant, flèche 1 sous les attaches : l'instance étire l'une et l'autre
    p.tube([(0, t, -4 * t * (1 - t)) for t in np.linspace(0, 1, 25)], .011, 'noir', 4)


@decor('plaque_egout', 'Plaque de fonte', fin=.6)
def _(p):
    p.tour([(0, 0), (.40, 0), (.40, .006), (.345, .010), (.34, .006), (.33, .012), (0, .012)], ['pierre_g', 'pierre_g', 'fonte_n', 'fonte_n', 'fonte_n', 'fonte_n'], 44)
    for i in range(-5, 6):
        for j in range(-5, 6):
            if math.hypot(i, j) < 5.3 and (i or j): p.boite((.034, .034, .005), (i * .056, j * .056, .0135), 'fonte_n', .002)


@decor('grille_eau', 'Grille d’avaloir')
def _(p): [p.boite((.03, .48, .02), (x, 0, .006), 'fonte_n', .003) for x in np.linspace(-.22, .22, 9)]; [p.boite((.52, .03, .022), (0, y, .006), 'fonte_n', .003) for y in (-.25, 0, .25)]; [p.boite((.03, .52, .022), (x, 0, .006), 'fonte_n', .003) for x in (-.25, .25)]; p.boite((.46, .46, .004), (0, 0, .001), 'charbon', 0)


def _chaise(p, M_, m='peint_v'):
    with p.en(M_):
        for s in (-1, 1): p.lisse([(s * .19, .20, 0), (s * .185, .185, .44)], .009, m, 7, 2); p.lisse([(s * .20, -.24, 0), (s * .185, -.17, .44), (s * .180, -.20, .66), (s * .165, -.235, .84)], .009, m, 7, 4)
        p.lisse([(-.165, -.235, .84), (-.10, -.25, .885), (.10, -.25, .885), (.165, -.235, .84)], .009, m, 7, 4)
        for k in range(6): p.boite((.40, .045, .012), (0, -.16 + k * .066, .447), 'bois_v', .003)
        for z in (.60, .71, .80): p.boite((.34, .010, .05), (0, -.205 - (z - .6) * .12, z), 'bois_v', .003)


def _gueridon(p, M_, m='peint_v'):
    with p.en(M_): p.tour([(0, 0), (.21, 0), (.215, .012), (.05, .035), (.028, .07), (.024, .69), (.05, .705), (.30, .710), (.31, .715), (.31, .735), (0, .738)], m, 30)


@decor('terrasse', 'Guéridon et chaises', solide=True, teinte=('peint_v',), reduit=(.28, .06))
def _(p): _gueridon(p, Matrix()); _chaise(p, T(.08, -.62, 0) @ R('Z', 6)); _chaise(p, T(-.05, .66, 0) @ R('Z', 190)); p.cyl(.05, .022, (.10, .05, .75), 'ceramique', 16, b=.004); [p.lisse([(.10, .05, .765), (.12 + k * .01, .05, .775)], .0045, 'papier', 6, 1) for k in range(2)]


@decor('terrasse_rangee', 'Terrasse rangée pour l’hiver', solide=True, fin=.8, teinte=('peint_v', 'toile_v'), reduit=(.26, .06))
def _(p):
    for x in (-.60, .42): _gueridon(p, T(x, .10, 0))
    for x, a in ((-.62, 4), (.44, -7)):
        with p.en(T(x, .10, .755 + .46), R('Z', a), R('X', 180)): _chaise(p, T(0, .02, 0))
    for k in range(5): _chaise(p, T(1.18 + .012 * k, .02 + k * .055, k * .115) @ R('X', -4 * k) @ R('Z', 178))
    p.chaine((-.80, .33, .52), (.62, .33, .52), 'fer', .045, .006, .10); p.lisse([(-.80, .33, .52), (-.85, .1, .52), (-.80, -.15, .52), (.6, -.17, .5), (1.0, -.1, .52), (1.35, .1, .50), (1.1, .42, .50), (.62, .33, .52)], .007, 'fer', 6, 5); p.boite((.05, .025, .055), (.62, .345, .48), 'laiton', .005)


@decor('parasol_ferme', 'Parasol fermé sous housse', solide=True, teinte=('toile_v',))
def _(p):
    p.dalle(.62, .62, .09, (0, 0, 0), 'beton', .08, .02); p.cyl(.036, .30, (0, 0, .22), 'fer', 16); p.cyl(.024, 2.60, (0, 0, 1.36), 'chene_h', 14)
    p.nappe(lambda u, v: ((.045 + .075 * sin(min(1, v * 1.25) * pi) ** .8 * (1 + .18 * sin(2 * pi * u * 8 + 2 * sin(v * 4)))) * cos(2 * pi * u), (.045 + .075 * sin(min(1, v * 1.25) * pi) ** .8 * (1 + .18 * sin(2 * pi * u * 8 + 2 * sin(v * 4)))) * sin(2 * pi * u), .98 + 1.62 * v), 40, 14, 'toile_v'); p.boule(.035, (0, 0, 2.68), 'chene_h', 12, 8)
    for z in (1.30, 1.85): p.tube(cercle(.105 if z < 1.5 else .115, (0, 0, z), 20), .008, 'corde_c', 6, ferme=True)


@decor('etal_ferme', 'Étal de marché bâché', solide=True, teinte=('toile_r',), reduit=(.30, .07))
def _(p):
    W, D_ = 2.4, 1.3
    for x in (-W / 2, W / 2):
        for y in (-D_ / 2, D_ / 2): p.boite((.055, .055, 2.25 if y < 0 else 2.0), (x, y, 1.12 if y < 0 else 1.0), 'chene_h', .006)
    for x in (-W / 2, 0, W / 2): p.planche_((x, -D_ / 2 - .05, 2.27), (x, D_ / 2 + .35, 1.93), .05, .05, 'chene_h')
    for y, z in ((-D_ / 2, 2.22), (D_ / 2, 1.98), (-D_ / 2, .80), (D_ / 2, .78)): p.boite((W + .1, .05, .07), (0, y, z), 'chene_h', .005)
    n = 48; ray = lambda u, v: 'toile_r' if int(u * 12) % 2 == 0 else 'toile_c'
    p.nappe(lambda u, v: (-W / 2 - .10 + (W + .2) * u, -D_ / 2 - .12 + (D_ + .55) * v, 2.325 - .30 * v - .045 * sin(pi * ((u * 2) % 1)) * sin(pi * v)), n, 8, ray, None, .004)
    p.nappe(lambda u, v: (-W / 2 - .10 + (W + .2) * u, D_ / 2 + .43 + .008 * sin(u * 70), 2.02 - (.17 + .05 * abs(sin(u * 12 * pi))) * (1 - 0) * v), 96, 2, ray, None, .003)
    for i in range(9): p.planche_((-W / 2, -D_ / 2 + .07 + i * .145, .85), (W / 2, -D_ / 2 + .07 + i * .145, .85), .135, .025, 'planche')
    # marchandise bâchée, ficelée
    p.nappe(lambda u, v: (-W / 2 + .06 + (W - .12) * u, -.62 + 1.30 * v, .87 + .30 * (sin(pi * u) ** .35) * (sin(pi * min(1, v * 1.02)) ** .5) * (1 + .22 * sin(u * 13 + 1) * sin(v * 5) + .1 * sin(u * 31))), 40, 16, 'toile_g'); p.nappe(lambda u, v: (-W / 2 + .02 + (W - .04) * u, .675 + .03 * sin(u * 26) * v + .01, .88 - .62 * v - .04 * sin(u * 9) * v), 44, 5, 'toile_g', None, .003)
    for x in (-.55, .5): p.lisse([(x, -.64, .86), (x, -.3, 1.19), (x + .03, .3, 1.20), (x, .67, .90), (x, .71, .55)], .007, 'corde_c', 5, 5)


@decor('arceau_velo', 'Arceaux à vélos', solide=True)
def _(p): [p.lisse([(x, -.38, 0), (x, -.38, .62), (x, -.28, .78), (x, .28, .78), (x, .38, .62), (x, .38, 0)], .025, 'zinc', 12, 5) for x in (-.8, 0, .8)]


@decor('grille_arbre', 'Grille et corset d’arbre')
def _(p):
    for r in (.42, .56, .70, .84): p.tube(cercle(r, (0, 0, .012), 44), .013, 'fonte_n', 5, ferme=True)
    for i in range(24): a = 2 * pi * i / 24; w = p.en(R('Z', math.degrees(a))); w.__enter__(); p.boite((.54, .022, .022), (.65, 0, .012), 'fonte_n', .004); w.__exit__(None, None, None)
    p.cyl(.42, .012, (0, 0, .003), 'terreau', 30); [p.boite((.09, 1.9, .05), (s * .95, 0, .02), 'pierre_g', .012) for s in (-1, 1)]; [p.boite((1.99, .09, .05), (0, s * .95, .02), 'pierre_g', .012) for s in (-1, 1)]; p.boite((1.86, 1.86, .010), (0, 0, .002), 'terreau', 0)


@decor('panneau_affichage', 'Panneau d’affichage', solide=True)
def _(p):
    for x in (-.80, .80): p.boite((.10, .10, 2.15), (x, 0, 1.075), 'bois_v', .01)
    p.boite((1.62, .05, 1.12), (0, 0, 1.38), 'planche_n', .006); [p.boite((1.72, .075, .07), (0, .01, z), 'bois_v', .008) for z in (.80, 1.96)]
    for s in (-1, 1):
        for k in range(3): p.planche_((-1.0, s * (.07 + k * .10), 2.30 - k * .075), (1.0, s * (.07 + k * .10), 2.30 - k * .075), .125, .02, 'planche')
    g = p.rnd
    for x, z, w, r in ((-.55, 1.42, .40, 'aff_bac'), (-.09, 1.48, .36, 'aff_bal'), (.34, 1.36, .38, 'aff_col'), (.66, 1.55, .20, 'aff_avis'), (.67, 1.18, .22, 'journal')):
        h = w * 1.41 if r != 'journal' else w * .7; a = g.uniform(-3, 3); q = g.uniform(.01, .035)
        with p.en(T(x, .028, z), R('Y', a)): p.nappe(lambda u, v: (w * (.5 - u), .002 + q * max(0, v * .0 + (1 - v) - .72) ** 1.5 * 6 * (1 + sin(u * 5)), h * (v - .5)), 6, 8, 'affiche', r, .001); p.vis([(s * w * .46, .006, h * .47) for s in (-1, 1)], 'laiton', .006, 'Y', .004)


@decor('jardiniere_pierre', 'Grand bac fleuri', solide=True)
def _(p):
    p.loft([anneau(1.25, .56, .06, 0), anneau(1.27, .58, .07, .05), anneau(1.21, .52, .06, .08), anneau(1.25, .56, .06, .47), anneau(1.33, .64, .08, .50), anneau(1.33, .64, .08, .59), anneau(1.15, .46, .05, .59), anneau(1.13, .44, .05, .52)], 'pierre_t', True, True); p.dalle(1.12, .43, .01, (0, 0, .53), 'terreau', .05, 0); fleurs(p, -.52, .52, 0, .53, 74, ('rose_f', 'rose_f', 'blanc_f'), .34, .19, .12)


@decor('pot_fleuri', 'Pot de fleurs')
def _(p): pot(p, (0, 0, 0), .19, .33); fleurs(p, -.12, .12, 0, .28, 26, ('rouge_f', 'rouge_f', 'blanc_f'), .28, .12, .05)


@decor('bac_bois', 'Bac de bois et buis taillé', solide=True)
def _(p):
    for z in (.08, .20, .32, .44):
        for s in (-1, 1): p.boite((.56, .025, .112), (0, s * .27, z), 'bois_v', .004); p.boite((.025, .56, .112), (s * .27, 0, z), 'bois_v', .004)
    [p.boite((.05, .05, .56), (a * .27, b * .27, .28), 'bois_v', .006) for a in (-1, 1) for b in (-1, 1)]; p.boite((.52, .52, .01), (0, 0, .47), 'terreau', 0); g = p.rnd; p.cyl(.02, .3, (0, 0, .58), 'ecorce', 8); p.boule(.30, (0, 0, .86), 'verdure', 16, 12)
    for i in range(420): d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized(); p.feuille(Vector((0, 0, .86)) + d * .285, d + Vector((g.uniform(-.8, .8), g.uniform(-.8, .8), g.uniform(-.5, .8))), .055, .036, ('verdure', 'verdure_c')[i % 4 == 0], 'ovale', .3, nu=1, nv=2)


@decor('armoire_elec', 'Armoire de rue', solide=True)
def _(p):
    p.dalle(.92, .42, .10, (0, 0, 0), 'beton', .02, .01); p.dalle(.84, .34, 1.12, (0, 0, .10), 'peint_g', .025, .010); p.dalle(.90, .40, .045, (0, 0, 1.22), 'peint_g', .03, .012); p.boite((.006, .004, 1.02), (0, .171, .67), 'noir', 0); [p.boite((.14, .006, .008), (x, .172, .30 + k * .025), 'noir', 0) for x in (-.24, .24) for k in range(6)]; p.poignee((.05, .170, .72), .10, 'fer', axe='Z'); p.image(.15, .10, (-.22, .1715, .95), 'danger', 'affiche_e'); p.image(.22, .30, (.22, .1715, .80), 'aff_bal', 'affiche')


@decor('cabine_tel', 'Cabine téléphonique', solide=True, reduit=(.34, .10))
def _(p):
    W, H_ = .92, 2.30; p.dalle(W + .06, W + .06, .08, (0, 0, 0), 'beton', .03, .012); m = 'peint_g'
    for a in (-1, 1):
        for b in (-1, 1): p.boite((.055, .055, H_ - .1), (a * (W / 2 - .03), b * (W / 2 - .03), .08 + (H_ - .1) / 2), m, .008, 2)
    p.dalle(W + .04, W + .04, .20, (0, 0, H_ - .04), m, .05, .02); p.dalle(W - .1, W - .1, .05, (0, 0, H_ + .16), m, .05, .02); [p.boite((.66, .008, .11), (0, s * (W / 2 + .021), H_ + .06), 'peint_b', .003) for s in (-1, 1)]
    for z in (.30, .95, 1.60, H_ - .06): [p.boite((W - .06, .03, .035), (0, -W / 2 + .03, z), m, .004)]; [p.boite((.03, W - .06, .035), (s * (W / 2 - .03), 0, z), m, .004) for s in (-1, 1)]
    for z0, z1 in ((.32, .93), (.97, 1.58), (1.62, H_ - .08)): [p.boite((.006, W - .1, z1 - z0), (s * (W / 2 - .03), 0, (z0 + z1) / 2), 'vitre', 0) for s in (-1, 1)]
    p.boite((W - .1, .006, .62), (0, -W / 2 + .03, .62), m, 0); p.boite((W - .1, .006, 1.25), (0, -W / 2 + .03, 1.6), 'vitre', 0)
    p.dalle(.30, .16, .48, (0, -.33, 1.10), 'plast_n', .02, .01); p.lisse([(-.09, -.22, 1.22), (-.11, -.19, 1.30), (-.11, -.19, 1.46), (-.09, -.22, 1.54)], .022, 'plast_n', 10, 4); p.lisse([(-.09, -.22, 1.21), (-.12, -.18, .95), (.02, -.17, .84), (.10, -.24, 1.02), (.09, -.26, 1.12)], .006, 'fer', 6, 7); [p.boite((.024, .008, .018), (.02 + (k % 3) * .035, -.248, 1.32 - (k // 3) * .03), 'fer', .002) for k in range(12)]; p.boite((.44, .22, .02), (0, -.30, 1.02), 'fer', .004); p.boite((.17, .10, .035), (.05, -.27, 1.045), 'papier', .003)


@decor('kiosque_menu', 'Ardoise de trottoir')
def _(p):
    for s in (-1, 1):
        with p.en(T(0, s * .02, .82), R('X', s * 14)): p.boite((.56, .02, .80), (0, s * .01, -.42), 'chene_h', .005); (p.image(.48, .60, (0, .0215, -.38), 'menu', 'affiche') if s > 0 else None)
    p.lisse([(.25, -.12, .35), (.25, 0, .30), (.25, .12, .35)], .004, 'fer', 5, 4)


import exterieur, camping  # noqa: E402  (catalogue)
emprunte({'velo': dict(fin=.75, solide=True, teinte=('peinture',), reduit=(.22, .05)), 'chaise_pliante': dict(solide=True), 'table_pliante': dict(solide=True), 'transat': dict(solide=True)})
exporte_lot('rue', 'Rue et place')
