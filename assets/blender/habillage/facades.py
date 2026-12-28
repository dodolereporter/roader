"""Façades : ce qui s'accroche aux murs, et ce que le temps y laisse. Dos au plan y = 0, face vers l'avant."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *


@decor('gouttiere', 'Descente de gouttière', mural=True)
def _(p):
    p.lisse([(0, .30, 2.95), (0, .24, 2.80), (0, .085, 2.62), (0, .075, 2.4), (0, .075, .30), (0, .085, .14), (0, .19, .05)], .042, 'zinc', 12, 4)
    for z in (.55, 1.35, 2.15): p.tube(cercle(.047, (0, .075, z), 18), .006, 'fer', 5, ferme=True); p.boite((.03, .05, .02), (0, .02, z), 'fer', .002)
    p.cyl(.052, .06, (0, .075, 1.0), 'zinc', 16, b=.004)


@decor('climatiseur', 'Groupe de climatisation', mural=True)
def _(p):
    p.dalle(.80, .28, .56, (0, .20, 2.10), 'plast_c', .02, .008); p.cyl(.215, .012, (-.13, .342, 2.38), 'plast_n', 34, 'Y'); [p.tube(cercle(r, (-.13, .35, 2.38), 30, 'xz'), .003, 'plast_c', 4, ferme=True) for r in (.05, .10, .15, .20)]; [p.boite((.006, .004, .42), (-.13, .352, 2.38), 'plast_c', 0) for _ in (0,)]
    [p.lisse([(x, 0, 2.02), (x, .36, 2.06), (x, .36, 2.10)], .012, 'zinc', 6, 1) for x in (-.28, .28)]; [p.boite((.03, .36, .03), (x, .18, 2.085), 'zinc', .003) for x in (-.28, .28)]; p.lisse([(.40, .20, 2.25), (.47, .16, 2.22), (.47, .05, 2.05), (.47, .035, 1.2)], .022, 'toile_x', 8, 5)


@decor('linge', 'Linge qui sèche', mural=True, teinte=('toile_b',))
def _(p):
    for x in (-1.15, 1.15): p.lisse([(x, 0, 2.25), (x, .42, 2.32)], .013, 'fer', 7, 1); p.lisse([(x, 0, 2.02), (x, .34, 2.30)], .008, 'fer', 6, 1)
    for y in (.16, .38): p.tube([(-1.15, y, 2.30), (0, y, 2.265), (1.15, y, 2.30)], .003, 'corde_c', 4)
    def pend(x0, w, y, h, m, k): p.nappe(lambda u, v: (x0 + w * u + .01 * sin(v * 5 + k), y + (.012 + .030 * v) * sin(u * w * 26 + k) * v ** .5, 2.27 - h * v + .012 * sin(u * 7 + k) * v), 16, 9, m, None, .003); [p.boite((.012, .02, .055), (x0 + w * t, y, 2.275), 'chene_h', .002) for t in (.06, .94)]
    pend(-1.05, .78, .38, .92, 'toile_c', 1); pend(-.18, .42, .38, .60, 'toile_b', 2); pend(.36, .62, .38, .78, 'toile_x', 4); pend(-.62, .40, .16, .55, 'toile_r', 5)
    for x in (.02, .16, .32, .46): p.nappe(lambda u, v: (x + .05 * u + .03 * max(0, v - .7), .16 + .012 * sin(u * 3), 2.27 - .24 * v), 3, 6, 'toile_c', None, .010)


@decor('applique', 'Lanterne murale', mural=True)
def _(p):
    p.dalle(.12, .025, .26, (0, .013, 2.32), 'fonte_n', .02, .004); p.lisse([(0, .02, 2.40), (0, .20, 2.60), (0, .32, 2.56), (0, .33, 2.50)], .012, 'fonte_n', 8, 5)
    p.loft([anneau(.11, .11, .01, 2.20, (0, .33)), anneau(.17, .17, .01, 2.44, (0, .33))], 'vitre', True, True); p.loft([anneau(.21, .21, .01, 2.44, (0, .33)), anneau(.20, .20, .01, 2.455, (0, .33)), anneau(.06, .06, .01, 2.52, (0, .33))], 'fonte_n', True, True); [p.tube([(a * .054, .33 + b * .054, 2.20), (a * .085, .33 + b * .085, 2.45)], .006, 'fonte_n', 5) for a in (-1, 1) for b in (-1, 1)]; p.dalle(.125, .125, .015, (0, .33, 2.19), 'fonte_n', .01, .003); p.boule(.040, (0, .33, 2.31), 'lueur', 14, 10, (1, 1, 1.4))


@decor('enseigne', 'Enseigne en potence', mural=True, teinte=('peint_v',))
def _(p):
    p.lisse([(0, 0, 3.02), (0, .95, 3.02)], .014, 'fonte_n', 8, 1); p.lisse([(0, .02, 2.62), (0, .20, 2.70), (0, .42, 2.98)], .010, 'fonte_n', 7, 5); p.tube([(0, .22 + .055 * cos(a) * (1 - a / 9), 2.90 + .055 * sin(a) * (1 - a / 9)) for a in np.linspace(0, 6.4, 22)], .006, 'fonte_n', 5); p.dalle(.03, .05, .52, (0, .012, 2.56), 'fonte_n', .005, .003)
    with p.en(T(0, .58, 2.62), R('Z', 90)): p.dalle(.62, .035, .46, (0, 0, -.12), 'peint_v', .012, .006); p.image(.54, .38, (0, .019, .11), 'cafe', 'affiche_e'); w = p.en(R('Z', 180)); w.__enter__(); p.image(.54, .38, (0, .019, .11), 'cafe', 'affiche_e'); w.__exit__(None, None, None)
    [p.chaine((0, y, 3.01), (0, y, 2.95), 'fer', .025, .003) for y in (.34, .82)]


@decor('store_banne', 'Store de boutique', mural=True, teinte=('toile_r',), suspendu=False)
def _(p):
    W = 2.6; ray = lambda u, v: 'toile_r' if int(u * 13) % 2 == 0 else 'toile_c'; p.boite((W + .1, .12, .14), (0, .06, 2.72), 'peint_c', .01); p.nappe(lambda u, v: (-W / 2 + W * u, .10 + 1.05 * v, 2.70 - .52 * v - .03 * sin(pi * v)), 52, 6, ray, None, .004); p.nappe(lambda u, v: (-W / 2 + W * u, 1.155 + .006 * sin(u * 60), 2.18 - (.15 + .035 * abs(sin(u * 13 * pi))) * v), 104, 2, ray, None, .003); [p.lisse([(s * W / 2, .05, 2.28), (s * W / 2, 1.14, 2.19)], .010, 'fer', 6, 1) for s in (-1, 1)]


@decor('echelle', 'Échelle appuyée', solide=True)
def _(p):
    with p.en(T(0, .82, 0), R('X', 15)):
        for s in (-1, 1): p.lisse([(s * .23, 0, 0), (s * .19, 0, 3.0)], .027, 'planche', 9, 1)
        for k in range(10): z = .28 + k * .28; w = .225 - .04 * z / 3; p.lisse([(-w, 0, z), (w, 0, z)], .015, 'planche', 7, 1)


@decor('outils_jardin', 'Outils de jardin', solide=True)
def _(p):
    for x, a, t in ((-.35, 9, 0), (0, 12, 1), (.33, 8, 2)):
        with p.en(T(x, .34, 0), R('X', a), R('Y', (x * 14))):
            p.lisse([(0, 0, .22 if t != 1 else .05), (0, 0, 1.45)], .016, 'chene_h', 8, 1)
            if t == 0: p.nappe(lambda u, v: ((u - .5) * .19 * (1 - .25 * v ** 3), .03 * sin(pi * u) - .01, .28 - .28 * v), 8, 6, 'fer', None, .003)
            elif t == 1: p.boite((.36, .02, .03), (0, 0, .05), 'fer', .004); [p.lisse([(-.17 + k * .031, 0, .05), (-.17 + k * .031, .05, .03), (-.17 + k * .031, .06, 0)], .004, 'fer', 5, 2) for k in range(12)]
            else: p.nappe(lambda u, v: ((u - .5) * (.10 + .24 * v), (.035 - .02 * v) * cos(pi * u * 1) , .34 - .34 * v), 18, 5, 'paille_h', None, .012)
    p.tourne((.62, .30, 0), 1, [(0, 0), (.13, 0), (.165, .26), (.17, .265), (.155, .26), (.12, .01), (0, .01)], 'zinc', 24); p.lisse([(.45, .30, .25), (.47, .30, .38), (.62, .30, .45), (.77, .30, .38), (.79, .30, .25)], .004, 'fer', 5, 5)


@decor('compteur', 'Coffret et conduites', mural=True)
def _(p): p.dalle(.40, .16, .52, (0, .08, .62), 'plast_c', .02, .008); p.boite((.34, .006, .44), (0, .163, .88), 'plast_c', .002); p.image(.10, .07, (.08, .168, .98), 'danger', 'affiche_e'); p.lisse([(-.10, .05, .62), (-.10, .05, 0)], .018, 'plast_n', 8, 1); p.lisse([(.10, .05, 1.14), (.10, .05, 2.6)], .014, 'zinc', 8, 1); [p.boite((.06, .02, .02), (.10, .02, z), 'zinc', .002) for z in (1.5, 2.2)]


@decor('jardiniere_mur', 'Balconnière fleurie', mural=True)
def _(p):
    g = p.rnd; p.dalle(.92, .19, .17, (0, .14, .98), 'terre_cuite', .02, .008); p.dalle(.86, .14, .01, (0, .14, 1.14), 'terreau', .02, 0); [p.lisse([(x, 0, 1.0), (x, .24, .97), (x, .245, 1.08)], .007, 'fonte_n', 6, 1) for x in (-.3, .3)]
    for i in range(210): x = g.uniform(-.46, .46); a = g.uniform(-.6, 1); p.feuille((x, .15 + g.uniform(-.06, .08), 1.13), (g.uniform(-.6, .6), a, g.uniform(-.3, 1)), g.uniform(.06, .12), .045, ('verdure', 'verdure_c')[i % 3 == 0], 'ovale', .8, nu=1, nv=2)
    for i in range(60): x = g.uniform(-.47, .47); t = g.random(); p.boule(g.uniform(.020, .030), (x, .16 + .16 * t, 1.33 - .36 * t * t + g.uniform(-.04, .05)), ('rouge_f', 'rose_f', 'blanc_f')[i % 3], 7, 5, (1, 1, .7))


exporte_lot('facades', 'Façades')
