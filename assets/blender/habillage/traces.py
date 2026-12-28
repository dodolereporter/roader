"""Traces de passage : bivouacs, départs, oublis."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *


@decor('feu_eteint', 'Feu éteint')
def _(p):
    g = p.rnd; p.tas(.36, .06, 'cendre', n=24, rang=6, bosse=.6)
    for i in range(11): a = 2 * pi * i / 11 + g.uniform(-.1, .1); p.caillou(g.uniform(.085, .125), (.46 * cos(a), .46 * sin(a), .045), 'roche', (1.15, .95, .8), 10)
    for a in (.3, 1.5, 2.6, 4.1, 5.2): p.lisse([(.07 * cos(a), .07 * sin(a), .07), (.33 * cos(a + .2), .33 * sin(a + .2), .10)], [.022, .034], 'charbon', 8, 1); p.lisse([(.33 * cos(a + .2), .33 * sin(a + .2), .10), (.42 * cos(a + .22), .42 * sin(a + .22), .115)], [.034, .035], 'ecorce', 8, 1)


@decor('rondins', 'Rondins d’assise', solide=True)
def _(p):
    for x, y, a in ((0, -.95, 4), (-.98, .15, 82), (.95, .25, 101)):
        with p.en(T(x, y, .155), R('Z', a), R('Y', 90)): p.tour([(0, -.62), (.145, -.62), (.155, -.60), (.15, 0), (.16, .60), (.15, .62), (0, .62)], ['planche', 'planche', 'ecorce', 'ecorce', 'planche', 'planche'], 16)


@decor('valise', 'Valises oubliées', solide=True)
def _(p):
    for z, w, d, h, m, a in ((0, .72, .48, .20, 'cuir', 4), (.205, .60, .40, .17, 'toile_v', -11)):
        with p.en(T(0, 0, z), R('Z', a)): p.dalle(w, d, h, (0, 0, 0), m, .035, .014); p.tube([(q[0], q[1], h / 2) for q in cercle(1, n=4)] if False else [(-w / 2 - .001, -d / 2, h / 2), (w / 2, -d / 2 - .001, h / 2), (w / 2 + .001, d / 2, h / 2), (-w / 2, d / 2 + .001, h / 2)], .004, 'laiton', 5, ferme=True); p.lisse([(-.08, d / 2, h / 2), (-.06, d / 2 + .04, h / 2), (.06, d / 2 + .04, h / 2), (.08, d / 2, h / 2)], .010, m, 8, 3); [p.boite((.045, .012, .05), (s * w * .3, d / 2 + .003, h / 2), 'laiton', .003) for s in (-1, 1)]; [p.boite((.03, d + .008, h + .006), (s * w * .3, 0, h / 2), 'cuir', .003) for s in (-1, 1)] if m != 'cuir' else None


@decor('bouteilles', 'Bouteilles vides')
def _(p):
    for x, y, a, c in ((0, 0, 0, 0), (.11, .05, 0, 0), (-.13, .10, 0, 0), (.24, -.12, 35, 1), (-.22, -.10, 120, 1)): p.bouteille_(T(x, y, .036 if c else 0) @ R('Z', a) @ R('X', 90 if c else 0), ('bouteille', 'verre')[int(abs(x) * 100) % 2])


@decor('papiers', 'Journaux et cartes')
def _(p):
    for x, y, a, r, w in ((0, 0, 12, 'journal', .42), (.36, .22, -28, 'carte', .46), (-.38, .16, 64, 'aff_bal', .28)): w_ = p.en(T(x, y, .012), R('Z', a)); w_.__enter__(); h = w * (.7 if r != 'aff_bal' else 1.4); k = x * 9; p.nappe(lambda u, v: (w * (u - .5), h * (v - .5), .006 + .022 * abs(sin(u * 4 + k)) * v + .03 * max(0, u - .8) * 4 * v), 8, 6, 'affiche', r, .001); w_.__exit__(None, None, None)
    p.boule(.045, (.10, -.28, .04), 'papier', 9, 6, (1.1, .9, .85), lambda v: v * (1 + .25 * noise.noise(v * 4)))


def _sac(v):
    """Profil d'un sac posé : fond plat, ventre bas, col serré."""
    return v / .10 * .80 if v < .10 else (.80 + .26 * sin(pi * min(1, (v - .10) / .55)) if v < .375 else 1.06 - .96 * ((v - .375) / .625) ** 1.7)


@decor('sac_poubelle', 'Sacs', solide=True)
def _(p):
    for x, y, r, k in ((-.22, 0, .29, 1), (.27, .06, .25, 7)): p.nappe(lambda u, v: ((r * _sac(v) * (1 + .09 * noise.noise(Vector((cos(6.28 * u) * 3, sin(6.28 * u) * 3, v * 5 + k))) + .03 * sin(u * 50) * v)) * cos(2 * pi * u) + x, (r * _sac(v) * (1 + .09 * noise.noise(Vector((cos(6.28 * u) * 3, sin(6.28 * u) * 3, v * 5 + k))))) * sin(2 * pi * u) + y, r * 1.72 * max(0, v - .10) / .90 + .004), 34, 16, 'plast_n'); p.tourne((x, y, r * 1.70), 1, [(.03, 0), (.022, .03), (.05, .10), (.03, .11), (0, .05)], 'plast_n', 12); p.tube(cercle(.026, (x, y, r * 1.70 + .03), 12), .005, 'plast_o', 4, ferme=True)


@decor('tente', 'Tente canadienne', solide=True, teinte=('toile_v',))
def _(p):
    L, W, H_ = 2.3, 1.7, 1.25
    for s in (-1, 1): p.nappe(lambda u, v: (s * W / 2 * v + s * .0, (u - .5) * L * (1 + .02 * v), H_ * (1 - v) + .03 - .05 * sin(pi * u) * (1 - v) - .05 * sin(pi * v)), 16, 12, 'toile_v', None, .004); [p.tube([(s * W / 2, y, .04), (s * (W / 2 + .5), y, .01)], .003, 'corde_c', 4) for y in (-1.1, 0, 1.1)]; [p.lisse([(s * (W / 2 + .50), y, -.03), (s * (W / 2 + .53), y, .08)], .007, 'fer', 6, 1) for y in (-1.1, 0, 1.1)]
    p.nappe(lambda u, v: ((u - .5) * W * v, -L / 2 + .02, H_ * (1 - v) + .02), 10, 8, 'toile_v', None, .003)
    for s in (-1, 1): p.nappe(lambda u, v: (s * (W / 2 * v * (1 - .75 * u * (1 - .6 * abs(v - .5))) + .02), L / 2 + .05 * u + .03 * sin(v * 9) * u, H_ * (1 - v) + .02), 6, 10, 'toile_v', None, .004)
    [p.tube([(0, y, 0), (0, y, H_ + .06)], .014, 'chene_h', 8) for y in (-L / 2 + .03, L / 2 - .03)]; p.tube([(0, L / 2, H_ + .02), (0, L / 2 + .95, .02)], .003, 'corde_c', 4); p.dalle(1.5, 2.1, .012, (0, 0, 0), 'toile_g', .04, .003); p.oreiller(.6, 1.7, .10, (.28, -.05, .02), 'toile_b', 10)


exporte_lot('traces', 'Traces de passage')
