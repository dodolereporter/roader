"""Morceaux partagés par plusieurs familles : établi garni, fenêtre de bungalow, fût, ferraille mêlée."""
from socle import *


def etabli(o, L):
    g = o.rnd; o.boite((L, .72, .07), (0, 0, .90), 'chene_h', .008); [o.boite((.08, .08, .87), (x, y, .43), 'bois_f', .005) for x in (-L / 2 + .1, 0, L / 2 - .1) for y in (-.28, .28)]; o.boite((L - .2, .6, .03), (0, 0, .30), 'chene_h', .004); o.boite((L, .03, .95), (0, -.36, 1.55), 'cp', .004)
    o.boite((.16, .30, .16), (L / 2 - .45, .24, 1.02), 'peint_b', .02); o.boite((.22, .05, .10), (L / 2 - .45, .40, 1.08), 'acier_g', .008); o.cyl(.012, .28, (L / 2 - .45, .50, 1.0), 'galva', 8, 'X')
    for i in range(int(L / .22)): x = -L / 2 + .2 + i * .22; h = g.uniform(.16, .30); o.boite((.026, .012, h), (x, -.335, 1.85 - h / 2), 'acier_g', .003); o.boite((.055, .016, .05), (x, -.334, 1.85), 'acier_g', .004)
    for i in range(7): x = g.uniform(-L / 2 + .2, L / 2 - .8); s = g.uniform(.08, .22); o.boite((s, s * .8, s * .7), (x, g.uniform(-.2, .1), .935 + s * .35), g.choice(['peint_r', 'acier_n', 'fonte', 'peint_j', 'cp']), .008)
    for i in range(5): s = g.uniform(.2, .34); o.boite((s * 1.2, .4, s), (-L / 2 + .4 + i * (L - .8) / 4, 0, .32 + s / 2), g.choice(['cp', 'peint_g', 'peint_n']), .008)


def cadre_fen(o, x, z, w, h, y, n=1):
    for sx in (-1, 1): o.boite((.05, .11, h), (x + sx * (w / 2 - .025), y, z + h / 2), 'alu_v', .004)
    for sz in (0, 1): o.boite((w - .1, .11, .05), (x, y, z + .025 + sz * (h - .05)), 'alu_v', .004)
    o.boite((w - .1, .012, h - .1), (x, y - .01, z + h / 2), 'vitre', 0)
    for i in range(1, n): o.boite((.05, .05, h - .1), (x - w / 2 + w * i / n, y, z + h / 2), 'alu_v', .003)
    for i in range(int(w / .13)): o.cyl(.007, h, (x - w / 2 + .07 + i * .13, y + .075, z + h / 2), 'peint_b', 5)
    for sz in (.15, .85): o.boite((w, .02, .012), (x, y + .075, z + h * sz), 'peint_b', 0)


def fut(o, x, y, z, m='peint_b'):
    r = .29; o.tourne((x, y, z), 1, [(0, .012), (r - .015, .012), (r - .008, 0), (r, .012), (r, .28), (r + .012, .295), (r, .31), (r, .57), (r + .012, .585), (r, .60), (r, .865), (r - .008, .88), (r - .015, .865), (0, .862)], m, 24)


def debris(o, n, pos, f=1.):
    """Ferraille mêlée : tôles froissées, tubes, jantes, profilés, bouts de carrosserie."""
    g = o.rnd; C = ['peint_c', 'rouille', 'rouille', 'peint_b', 'tole_g', 'peint_v', 'peint_r', 'acier_n', 'acier_g', 'peint_x']
    for i in range(n):
        p = pos(); k = g.random()
        with o.en(T(*p), R('Z', g.uniform(0, 360)), R('X', g.uniform(-55, 55)), R('Y', g.uniform(-30, 30))):
            if k < .46: o.ondule(g.uniform(.4, 1.2) * f, g.uniform(.4, 1.0) * f, T(0, 0, -.3 * f), g.choice(C), pas=g.uniform(.25, .6), amp=g.uniform(.01, .06), froisse=.3 * f, nv=4)
            elif k < .66: L = g.uniform(.6, 1.9) * f; o.tube([(-L / 2, 0, 0), (0, g.uniform(-.1, .1), g.uniform(-.12, .12)), (L / 2, g.uniform(-.2, .2), 0)], g.uniform(.015, .04), g.choice(['rouille', 'acier_n', 'acier_g']), 7)
            elif k < .78: o.jante(Matrix(), g.uniform(.17, .22), .15, g.choice(['rouille', 'acier_g', 'acier_n']), 14)
            elif k < .90: L = g.uniform(.6, 1.7) * f; o.profil((-L / 2, 0, 0), (L / 2, 0, 0), .08, .09, g.choice(['rouille', 'acier_n']), g.choice(['L', 'U', 'I']), .008)
            else: s = g.uniform(.15, .4); o.boite((s, s * .7, s * .8), (0, 0, 0), g.choice(['fonte', 'acier_n', 'peint_g']), .03)
