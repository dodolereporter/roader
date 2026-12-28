"""Décor des Rives. Lancer : blender -b -P assets/blender/decor.py
Pivot au sol, au centre ; les éléments muraux s'adossent au plan y = 0 et dépassent vers +Y (l'avant, +z du jeu)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils2 import *

vide()
CYCLE = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # polygone (y, z) extrudé selon x


def flanc(p, poly, x, ep, m, b=0):
    with p.en(T(x - ep / 2, 0, 0), CYCLE): p.plaque(poly, ep, m, b)


def anneau(p, c, r, e, m, seg=16, plan='xy', t=5): p.tube(arc(c, r, 0, 360 - 360 / seg, seg - 1, plan), e, m, t, ferme=True)


# ------------------------------------------------------------------ façades (instanciées par centaines : très légères)
def fenetre():
    p = Piece('fenetre_volets', 'vert')
    p.boite((.86, .02, 1.16), (0, .012, .68), 'vitre_maison', 0)
    for x in (-.465, .465): p.boite((.07, .10, 1.24), (x, .05, .66), 'pierre', 0)
    p.boite((1.0, .11, .08), (0, .055, 1.26), 'pierre', 0); p.boite((1.12, .17, .07), (0, .085, .035), 'pierre', 0)
    for x in (-.41, 0, .41): p.boite((.045, .04, 1.16), (x, .035, .66), 'creme', 0)
    for z in (.10, .47, .84, 1.20): p.boite((.86, .032, .04), (0, .033, z), 'creme', 0)
    for k in (-1, 1):
        with p.en(T(k * .505, .10, 0), R('Z', k * 7)):
            p.boite((.45, .03, 1.17), (k * .23, 0, .66), 'vert', 0)
            for z in (.24, .66, 1.08): p.boite((.45, .02, .07), (k * .23, .023, z), 'vert', 0)
            for i in range(2): p.boite((.012, .008, 1.17), (k * (.15 + .16 * i), .015, .66), 'noir', 0)
        p.boite((.03, .05, .05), (k * .97, .11, .16), 'fonte', 0)
    p.objet()


def porte():
    p = Piece('porte_maison', 'vert')
    for k in (-1, 1): p.boite((.16, .16, 2.18), (k * .56, .06, 1.09), 'pierre', .012)
    p.boite((1.42, .19, .2), (0, .075, 2.27), 'pierre', .015); p.boite((1.36, .42, .14), (0, .19, .07), 'pierre', .02)
    p.boite((.98, .05, 2.06), (0, .025, 1.14), 'vert', .004, fil=2)
    for z, h in ((.52, .56), (1.12, .42)):
        for k in (-1, 1): p.boite((.36, .02, h), (k * .215, .055, z), 'vert', .012)
    p.boite((.8, .012, .46), (0, .054, 1.68), 'vitre_maison', 0)
    for x in (-.4, 0, .4): p.boite((.035, .025, .5), (x, .062, 1.68), 'vert', .004)
    for z in (1.44, 1.92): p.boite((.84, .025, .035), (0, .062, z), 'vert', .004)
    p.cyl(.03, .05, (.41, .075, 1.12), 'laiton', 12, 'Y', b=.008); p.boite((.05, .012, .16), (.41, .055, 1.08), 'laiton', .004)
    anneau(p, (0, .075, 1.24), .04, .008, 'laiton', 12, 'xz')
    p.boite((.24, .012, .05), (0, .056, .84), 'laiton', .004)
    # lanterne et marquise
    p.tube([(.72, .0, 2.1), (.72, .13, 2.16), (.72, .17, 2.1)], .012, 'fonte', 6); p.boite((.11, .11, .16), (.72, .17, 1.98), 'lampe', .01)
    with p.en(T(.72, .17, 2.06), R('Z', 45)): p.tour([(.1, 0), (.02, .06), (0, .06)], 'fonte', 4)
    p.boite((.13, .13, .015), (.72, .17, 1.895), 'fonte', .003)
    p.boite((.6, .36, .02), (0, .56, .01), 'corde', .004)
    p.objet()


def lampadaire():
    p = Piece('lampadaire', 'fonte')
    p.tour([(0, 0), (.21, 0), (.21, .06), (.17, .1), (.15, .34), (.17, .4), (.12, .46), (.085, .75), (.095, .8), (.062, .86), (.048, 2.9), (.07, 2.94), (.07, 2.98), (.045, 3.02), (.04, 3.42), (.075, 3.46), (.10, 3.52), (0, 3.52)], 'fonte', 12)
    for i in range(8):
        a = i * pi / 4; p.tube([(.128 * cos(a), .128 * sin(a), .44), (.092 * cos(a), .092 * sin(a), .74)], .012, 'fonte', 4)
    p.tube([(-.34, 0, 3.06), (.34, 0, 3.06)], .016, 'fonte', 6)
    for k in (-1, 1): p.boule(.03, (k * .34, 0, 3.06), 'fonte', 8, 6); p.tube([(k * .05, 0, 2.8), (k * .15, 0, 2.86), (k * .22, 0, 2.96), (k * .2, 0, 3.05)], .012, 'fonte', 5)
    p.tour([(.10, 3.52), (.115, 3.55), (.20, 3.98), (0, 3.98)], 'lampe', 8)
    for i in range(8):
        a = i * pi / 4; p.tube([(.12 * cos(a), .12 * sin(a), 3.54), (.207 * cos(a), .207 * sin(a), 3.98)], .010, 'fonte', 4)
    p.tour([(.19, 3.97), (.245, 3.98), (.245, 4.0), (.14, 4.12), (.12, 4.13), (.10, 4.2), (.03, 4.25), (.035, 4.29), (0, 4.36)], 'fonte', 16)
    p.objet()


# ------------------------------------------------------------------ quai
def bitte():
    p = Piece('bitte', 'fonte')
    p.tour([(0, 0), (.25, 0), (.25, .035), (.225, .05), (.17, .07), (.145, .13), (.135, .34), (.15, .40), (.205, .44), (.225, .49), (.22, .545), (.18, .59), (.10, .615), (0, .62)], 'fonte', 22)
    for i in range(6): a = i * pi / 3; p.cyl(.02, .02, (.212 * cos(a), .212 * sin(a), .055), 'rouille', 6)
    p.tour([(.137, .30), (.142, .305), (.142, .32), (.137, .325)], 'rouille', 22)
    p.tour([(.2265, .485), (.2285, .492), (.226, .515)], 'rouille', 22)
    p.objet()
    p = Piece('cordage', 'corde'); r = random.Random(1)
    L = []; n = 118
    for i in range(n):
        t = i / (n - 1) * 6.6; a = t * 2 * pi; k = t % 2.2 / 2.2; e = int(t / 2.2)
        R0 = (.42 - .17 * k) * (1 - .10 * e) + .012 * sin(a * 1.7); L.append((R0 * cos(a), R0 * 1.05 * sin(a) + .01 * e, .026 + .047 * e + .012 * sin(a * 2.3 + e)))
    L += [(.36, .20, .13), (.45, .30, .04), (.55, .36, .026), (.68, .34, .026), (.78, .26, .026)]
    p.tube(L, .025, 'corde', 7); p.tube([(.755, .28, .026), (.80, .245, .026)], .029, 'orange', 7)
    p.objet()


def bouee_(p, r=.29, e=.075):
    n = 28
    q = Piece('t'); q.tube([(r * cos(2 * pi * i / n), 0, r * sin(2 * pi * i / n)) for i in range(n)], e, 'orange', 10, ferme=True)
    p.brut(q.v, q.f, ['creme' if (k // 10 + 2) % 7 < 2 else 'orange' for k in range(len(q.f))], q.uv)
    for j in range(4):
        a0 = j * 90 + 12.9; p.tube([((r + e + (.012 if i in (0, 6) else .035 + .008 * sin(i * pi / 6))) * cos(math.radians(a0 + 15 * i)), 0, (r + e + (.0 if i in (0, 6) else .02 + .012 * sin(i * pi / 6))) * sin(math.radians(a0 + 15 * i))) for i in range(7)], .009, 'corde', 5)


def bac():
    p = Piece('bac_cabine', 'creme')  # passerelle de 2,2 m de côté, fenêtre avant vers +Y
    w, d, h = 2.2, 2.2, 2.35
    p.boite((w, d, 1.0), (0, 0, .5), 'creme', .03); p.boite((w + .02, d + .02, .14), (0, 0, .16), 'vert', .01); p.boite((w + .02, d + .02, .05), (0, 0, .92), 'orange', .008)
    for x in (-1, 1):
        for y in (-1, 1): p.boite((.16, .16, 1.0), (x * (w / 2 - .08), y * (d / 2 - .08), 1.5), 'creme', .02, fil=2)
    p.boite((w - .1, d - .1, .92), (0, 0, 1.46), 'vitre_maison', .0)
    for k in (-1, 1):
        p.boite((.07, .08, .95), (k * .36, d / 2 - .06, 1.46), 'creme', .006); p.boite((.07, .08, .95), (k * .36, -d / 2 + .06, 1.46), 'creme', .006); p.boite((.08, .07, .95), (k * (w / 2 - .06), .25, 1.46), 'creme', .006)
    p.boite((w, d, .14), (0, 0, 2.0), 'creme', .02)
    p.boite((w + .4, d + .4, .10), (0, 0, 2.12), 'creme', .035); p.boite((w + .42, d + .42, .035), (0, 0, 2.08), 'vert', .008)
    # porte sur le flanc droit
    p.boite((.03, .72, 1.75), (w / 2 + .01, -.55, .93), 'vert', .012, fil=2); p.boite((.03, .5, .5), (w / 2 + .022, -.55, 1.42), 'vitre_maison', .006); p.boite((.05, .03, .14), (w / 2 + .035, -.27, 1.0), 'laiton', .006)
    for z, c in ((.62, 'creme'), (.52, 'orange')): p.boite((.034, .72, .05), (w / 2 + .012, -.55, z), c, .004)
    # toit : mât, projecteur, feux, radar, corne
    p.cyl(.05, 1.5, (0, -.6, 2.9), 'creme', 10, r2=.03); p.tube([(-.4, -.6, 3.2), (.4, -.6, 3.2)], .015, 'creme', 6); p.boule(.05, (0, -.6, 3.68), 'lampe', 10, 8); p.boite((.7, .1, .1), (0, -.45, 2.72), 'creme', .03); p.cyl(.06, .14, (0, -.45, 2.62), 'fonte', 10)
    for k, m in ((-1, 'feu_rouge'), (1, 'vert')): p.boite((.09, .14, .12), (k * (w / 2 + .1), .7, 2.23), 'noir', .01); p.cyl(.04, .08, (k * (w / 2 + .1), .78, 2.23), m, 10, 'Y')
    with p.en(T(.55, .85, 2.3), R('X', -90)): p.tour([(0, -.12), (.08, -.10), (.12, .02), (.12, .06), (.10, .06)], 'creme', 16); p.tour([(.105, .05), (.05, .07), (0, .075)], 'optique', 14)
    for k in (-1, 1): p.tube([(-.55 + k * .05, .55, 2.2), (-.55 + k * .05, .8, 2.2), (-.55 + k * .05, .92, 2.2)], [.018, .022, .055], 'laiton', 10)
    with p.en(T(-w / 2 - .06, -.2, .62), R('Z', 90), S(.8, .8, .8)): bouee_(p)
    for z in (.45, .75, 1.05, 1.35, 1.65, 1.95): p.tube([(-.25, -d / 2 - .1, z), (.25, -d / 2 - .1, z)], .014, 'acier', 6)
    for k in (-1, 1): p.tube([(k * .25, -d / 2 - .1, .2), (k * .25, -d / 2 - .1, 2.15), (k * .25, -d / 2 - .02, 2.45), (k * .25, -d / 2 + .25, 2.45), (k * .25, -d / 2 + .3, 2.17)], .017, 'acier', 6)
    p.sommets(lambda x, z, c: (-x, d / 2 + .012 + c * .002, .24 + z), 1.0, .6, n=14)
    p.objet()
    # rampe d'accès : pivot sur la charnière, s'étend de 3,5 m vers +Y, dessus à z = 0
    p = Piece('bac_rampe', 'acier')
    flanc(p, [(0, -.12), (3.1, -.10), (3.5, -.03), (3.5, 0), (0, 0)], 0, 6.4, 'acier', 0)
    for i in range(12): p.boite((6.1, .05, .022), (0, .3 + i * .27, .008), 'fonte', .006)
    for k in (-1, 1):
        flanc(p, [(-.05, -.14), (3.2, -.10), (3.3, .02), (2.9, .16), (.2, .20), (-.05, .16)], k * 3.24, .09, 'creme', .01)
        for i in range(5): p.boite((.1, .22, .06), (k * 3.24, .4 + i * .58, .12), 'orange', .004)
        p.tube([(k * 3.24, 2.6, .12), (k * 3.24, 1.2, .8), (k * 3.24, 0, 1.4)], .018, 'fonte', 6); p.cyl(.06, .14, (k * 3.24, 2.6, .12), 'acier', 10, 'X')
    for i in range(7): p.cyl(.05, .5, (-2.7 + i * .9, 0, -.05), 'fonte', 10, 'X')
    p.boite((6.2, .10, .012), (0, 3.36, .0), 'ocre', .003)
    p.objet()
    # travée de garde-corps de 2 m le long de X
    p = Piece('bac_garde_corps', 'creme')
    for z, r in ((1.1, .026), (.76, .016), (.43, .016)): p.tube([(-1, 0, z), (1, 0, z)], r, 'creme', 8)
    for x in (-.98, 0): p.tube([(x, 0, 0), (x, 0, 1.1)], .022, 'creme', 8); p.boite((.12, .12, .015), (x, 0, .0075), 'creme', .004); p.boule(.034, (x, 0, 1.1), 'creme', 8, 6)
    p.boite((2, .02, .14), (0, 0, .09), 'creme', .004); p.boite((2, .024, .04), (0, 0, .11), 'orange', .003)
    p.objet()
    p = Piece('panneau_bac', 'vert')  # panneau mécanique ; le client écrit l'état sur le volet « cadran »
    for k in (-1, 1): p.boite((.12, .12, 2.5), (k * .86, 0, 1.25), 'bois', .012); p.boite((.22, .22, .12), (k * .86, 0, .06), 'beton', .02); p.boite((.16, .16, .03), (k * .86, 0, 2.515), 'fonte', .006)
    p.boite((1.62, .09, 1.18), (0, .02, 1.78), 'vert', .012); p.boite((1.54, .03, 1.10), (0, .062, 1.78), 'creme', .006)
    p.boite((1.5, .012, .33), (0, .078, 2.13), 'vert', .004)
    with p.en(T(-.28, .0855, 2.125)): p.texte('BAC', .27, 'creme', .006)
    # petit bac stylisé
    with p.en(T(.38, .086, 2.05), R('Z', 180), R('X', 90)): p.plaque([(-.25, .03), (-.2, -.05), (.2, -.05), (.25, .03), (.09, .03), (.09, .13), (-.04, .13), (-.04, .03)], .004, 'orange')
    p.boite((1.36, .035, .30), (0, .08, 1.74), 'noir', .008); p.boite((1.28, .006, .22), (0, .0985, 1.74), 'cadran', .002)
    for x in (-.32, 0, .32): p.boite((.008, .004, .22), (x, .1025, 1.74), 'noir', 0)
    for i, m in enumerate(('feu_rouge', 'feu_orange', 'vert')): p.cyl(.045, .03, (-.52 + i * .16, .085, 1.42), 'noir', 14, 'Y'); p.cyl(.034, .035, (-.52 + i * .16, .095, 1.42), m, 12, 'Y')
    p.boite((.42, .05, .16), (.42, .085, 1.42), 'fonte', .01); p.tube([(.42, .11, 1.42), (.42, .17, 1.42), (.42, .19, 1.50), (.42, .19, 1.56)], .013, 'laiton', 7); p.boule(.026, (.42, .19, 1.58), 'orange', 10, 7)
    flanc(p, [(-.24, 2.55), (.22, 2.44), (.22, 2.47), (-.24, 2.585)], 0, 1.95, 'rouille', 0)
    p.tube([(-.7, .06, 1.2), (-.74, .07, .9), (-.80, .07, .5), (-.82, .07, .05)], .016, 'caoutchouc', 6)
    p.objet()
    p = Piece('bouee', 'orange')
    with p.en(T(0, .11, .40)): bouee_(p)
    p.boite((.10, .03, .16), (0, .015, .72), 'bois', .006); p.tube([(0, .02, .70), (0, .13, .70), (0, .16, .74)], .012, 'acier', 6)
    p.objet()


# ------------------------------------------------------------------ mobilier urbain
def rue():
    p = Piece('banc', 'bois')
    for i in range(4): p.boite((1.7, .085, .035), (0, -.12 + i * .105, .45 - .004 * i * (3 - i)), 'bois', .008)
    for i in range(3):
        with p.en(T(0, -.205 - .035 * i, .58 + i * .125), R('X', 14)): p.boite((1.7, .032, .10), m='bois', b=.008)
    for k in (-1, 1):
        x = k * .68
        p.tube([(x, .26, .0), (x, .22, .2), (x, .24, .42), (x, -.18, .42), (x, -.26, .2), (x, -.30, 0)], .02, 'fonte', 7); p.tube([(x, -.17, .42), (x, -.225, .55), (x, -.32, .9)], .02, 'fonte', 7)
        p.tube([(x, -.25, .66), (x, .0, .67), (x, .2, .66), (x, .26, .60), (x, .22, .54), (x, .24, .42)], .017, 'fonte', 7); p.tube([(x, .22, .2), (x, 0, .28), (x, -.26, .2)], .013, 'fonte', 6)
        for y in (.26, -.30): p.cyl(.035, .02, (x, y, .01), 'fonte', 8)
    p.objet()
    p = Piece('jardiniere', 'fleur')
    p.boite((1.1, .46, .40), (0, 0, .22), 'pierre', .02); p.boite((1.18, .54, .08), (0, 0, .42), 'pierre', .02); p.boite((1.16, .52, .06), (0, 0, .03), 'pierre', .015)
    p.boite((1.0, .36, .02), (0, 0, .455), 'terre', 0)
    r = random.Random(12)
    B = []
    for i in range(18):
        q = .10 + r.random() * .035; c = Vector((-.45 + .112 * (i % 9) + (r.random() - .5) * .05, (.09 if i < 9 else -.09) + (r.random() - .5) * .04, .52 + r.random() * .06)); B.append((c, q))
        p.boule(q, c, 'feuille', 7, 5, (1, 1, .9), lambda v: v * (1 + .16 * sin(v.x * 7 + i) * cos(v.y * 6 + v.z * 5)))
    fl = 0
    while fl < 66:  # fleurs posées à la surface du feuillage
        c, q = B[r.randrange(18)]; d = Vector((r.gauss(0, 1), r.gauss(0, 1) + .3, abs(r.gauss(0, 1)) + .3)).normalized(); o = c + d * (q * 1.03)
        if any((o - c2).length < q2 * .97 for c2, q2 in B if c2 is not c): continue
        fl += 1; i = fl; s = .024 + r.random() * .012
        with p.en(T(*o), d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), R('Z', r.random() * 360)):
            p.brut([(0, 0, .012)] + [((s if j % 2 else s * .62) * cos(j * pi / 5), (s if j % 2 else s * .62) * sin(j * pi / 5), .0) for j in range(10)], [[0, 1 + j, 1 + (j + 1) % 10] for j in range(10)], 'fleur' if i % 5 else 'creme')
    p.objet()
    p = Piece('longue_vue', 'vert')  # œilleton vers -Y, objectif vers +Y
    p.tour([(0, 0), (.22, 0), (.22, .03), (.16, .06), (.09, .09), (.07, .14), (.055, .95), (.075, .98), (.075, 1.04), (.04, 1.07), (.04, 1.14), (0, 1.14)], 'vert', 16)
    for i in range(4): a = pi / 4 + i * pi / 2; p.cyl(.016, .02, (.185 * cos(a), .185 * sin(a), .045), 'laiton', 6)
    p.tube([(-.13, 0, 1.30), (-.13, 0, 1.18), (0, 0, 1.12), (.13, 0, 1.18), (.13, 0, 1.30)], .02, 'laiton', 8)
    for k in (-1, 1): p.cyl(.036, .03, (k * .13, 0, 1.29), 'laiton', 12, 'X', b=.006)
    with p.en(T(0, 0, 1.30), R('X', -86)):
        p.tour([(.0, -.36), (.035, -.36), (.042, -.33), (.03, -.31), (.034, -.20), (.062, -.18), (.066, -.02), (.085, .02), (.092, .30), (.104, .31), (.104, .40), (.092, .40), (.088, .36)], ['noir', 'noir', 'laiton', 'laiton', 'laiton', 'vert', 'laiton', 'vert', 'laiton', 'laiton', 'laiton', 'noir'], 20)
        p.tour([(.09, .362), (.05, .374), (0, .378)], 'optique', 16)
        for z, q in ((.12, .0905), (.24, .0925)): anneau(p, (0, 0, z), q, .006, 'laiton', 20)
    p.boite((.09, .06, .13), (0, .085, .92), 'laiton', .01); p.boite((.03, .006, .004), (0, .117, .95), 'noir', 0)
    p.objet()
    p = Piece('borne_km', 'ocre')
    c = [(-.21, 0), (.21, 0), (.21, .56)] + [(.21 * cos(math.radians(a)), .56 + .21 * sin(math.radians(a))) for a in range(20, 180, 20)] + [(-.21, .56)]
    with p.en(T(0, .13, 0), R('X', 90)): p.plaque(c, .26, 'creme', .02)
    t = [(.216, .50), (.216, .56)] + [(.216 * cos(math.radians(a)), .56 + .216 * sin(math.radians(a))) for a in range(20, 180, 20)] + [(-.216, .56), (-.216, .50)]
    with p.en(T(0, .136, 0), R('X', 90)): p.plaque(t, .272, 'ocre', .018)
    p.boite((.56, .40, .10), (0, 0, .05), 'pierre', .025)
    with p.en(T(0, .131, .33)): p.texte('LES\nRIVES', .088, 'noir', .004)
    p.objet()


def transformateur():
    p = Piece('transformateur', 'fonte')  # même encombrement que la boîte de collision : 1,4 × 1,8 × 1,9 m, isolateurs jusqu'à 3 m
    p.boite((1.4, 1.8, .16), (0, 0, .08), 'beton', .02); p.boite((.96, 1.4, 1.42), (0, 0, .92), 'vert', .03); p.boite((1.06, 1.5, .08), (0, 0, 1.64), 'vert', .015)
    for k in (-1, 1):
        for i in range(8): p.boite((.17, .035, 1.12), (k * .575, -.56 + i * .16, .92), 'vert', .008)
        for z in (.42, 1.4): p.tube([(k * .62, -.62, z), (k * .62, .62, z)], .03, 'vert', 8)
    for i, y in enumerate((-.45, 0, .45)):
        q = [(0, 1.66), (.09, 1.66), (.09, 1.72)]
        for j in range(6): z = 1.76 + j * .14; q += [(.05, z), (.115 - .006 * j, z + .03), (.05, z + .07)]
        q += [(.045, 2.66), (0, 2.66)]
        p.tour(q, 'bois', 14); p.cyl(.028, .3, (0, y * 0, 2.8), 'laiton', 8); p.boule(.05, (0, 0, 2.95), 'laiton', 8, 6)
        n = (14 * (len(q) - 2) + 2) + len_cyl(8) + len_boule(8, 6)
        for a in range(len(p.v) - n, len(p.v)): p.v[a] = p.v[a] + Vector((0, y, 0))
    p.cyl(.16, .95, (-.3, 0, 1.92), 'vert', 14, 'Y', b=.03); p.boite((.10, .10, .2), (-.3, .3, 1.75), 'vert', .01)
    p.boite((.5, .10, .62), (.0, .75, .95), 'fonte', .015); p.boite((.42, .02, .54), (0, .805, .95), 'fonte', .008); p.cyl(.05, .02, (-.08, .82, 1.1), 'email', 14, 'Y'); p.cyl(.05, .02, (.08, .82, 1.1), 'email', 14, 'Y'); p.boite((.03, .04, .1), (.15, .825, .85), 'laiton', .006)
    with p.en(T(.33, .706, 1.35)):  # triangle de danger, muet et universel
        with p.en(R('Z', 180), R('X', 90)): p.plaque([(-.12, -.09), (.12, -.09), (0, .115)], .006, 'noir'); 
        with p.en(T(0, .006, 0), R('Z', 180), R('X', 90)): p.plaque([(-.098, -.077), (.098, -.077), (0, .09)], .003, 'ocre')
        with p.en(T(0, .009, -.01), R('Z', 180), R('X', 90)): p.plaque([(.012, .06), (-.026, -.008), (-.003, -.008), (-.012, -.058), (.026, .014), (.004, .014)], .002, 'noir')
    p.tube([(-.35, .7, .3), (-.42, .85, .2), (-.5, .88, .02)], .03, 'caoutchouc', 7)
    for x in (-.4, .4): p.cyl(.03, .05, (x, -.6, 1.69), 'rouille', 6)
    p.boite((.97, .3, .05), (0, .2, .235), 'rouille', .01)
    p.objet()


def len_cyl(seg): return 2 * seg + 2
def len_boule(seg, rang): return (rang - 1) * seg + 2


def etabli():
    p = Piece('etabli', 'bois')
    p.boite((2.0, .74, .07), (0, 0, .885), 'bois', .01, fil=0); p.boite((1.86, .05, .12), (0, .31, .79), 'bois', .006); p.boite((1.8, .56, .03), (0, -.02, .22), 'bois', .005, fil=0)
    for x in (-.88, .88):
        for y in (-.29, .29): p.boite((.09, .09, .85), (x, y, .425), 'bois', .008)
    for i in range(3): p.boite((.44, .03, .14), (-.62 + .46 * i, .335, .77), 'vert', .006); p.tube([(-.67 + .46 * i, .35, .77), (-.67 + .46 * i, .375, .77), (-.57 + .46 * i, .375, .77), (-.57 + .46 * i, .35, .77)], .006, 'laiton', 6)
    # panneau à outils
    p.boite((2.0, .03, 1.0), (0, -.355, 1.35), 'bois_clair', .006, fil=0); y = -.335
    p.tube([(-.82, y, 1.5), (-.82, y, 1.22)], .012, 'acier', 6); anneau(p, (-.82, y, 1.53), .03, .010, 'acier', 10, 'xz')
    p.tube([(-.70, y, 1.52), (-.70, y, 1.26)], .010, 'acier', 6); anneau(p, (-.70, y, 1.545), .024, .009, 'acier', 10, 'xz')
    p.boite((.03, .028, .28), (-.52, y + .01, 1.38), 'bois_clair', .006); p.boite((.15, .04, .04), (-.52, y + .01, 1.54), 'acier', .006)  # marteau
    with p.en(T(-.18, y, 1.52), R('X', 90)): p.plaque([(-.18, -.05), (.18, .02), (.18, .04), (-.18, .06)], .004, 'acier')
    p.boite((.11, .025, .12), (-.40, y + .005, 1.525), 'orange', .015)
    for i, m in enumerate(('orange', 'ocre', 'vert', 'feu_rouge')): p.cyl(.014, .10, (.12 + i * .07, y + .005, 1.56), m, 8, b=.003); p.cyl(.004, .14, (.12 + i * .07, y + .005, 1.44), 'acier', 5)
    anneau(p, (.62, y + .01, 1.48), .13, .022, 'caoutchouc', 18, 'xz'); anneau(p, (.62, y + .03, 1.48), .10, .020, 'orange', 16, 'xz')
    p.boite((1.0, .13, .02), (-.45, -.28, 1.72), 'bois_clair', .003)
    for i, m in enumerate(('vert', 'ocre', 'creme', 'orange', 'vert', 'creme')): p.cyl(.05, .12, (-.85 + i * .135, -.275, 1.79), m, 12, b=.004); p.cyl(.052, .012, (-.85 + i * .135, -.275, 1.855), 'acier', 12)
    # étau
    with p.en(T(.70, .20, .92)):
        p.cyl(.075, .03, (0, 0, .015), 'fonte', 14); p.boite((.10, .20, .07), (0, -.02, .065), 'vert', .012); p.boite((.17, .05, .09), (0, -.02, .14), 'vert', .01); p.boite((.17, .05, .12), (0, .10, .125), 'vert', .01)
        for a, b in ((.008, .012), (.072, -.012)): p.boite((.16, .012, .035), (0, a, .165), 'acier', .002)
        p.cyl(.017, .16, (0, .19, .10), 'acier', 8, 'Y'); p.tube([(-.09, .255, .10), (.09, .255, .10)], .008, 'acier', 6)
        for k in (-1, 1): p.boule(.014, (k * .09, .255, .10), 'acier', 6, 4)
    # caisse à outils, chiffon, burette, bidon
    p.boite((.40, .20, .15), (-.35, -.05, .995), 'feu_rouge', .012); p.boite((.41, .21, .02), (-.35, -.05, 1.07), 'feu_rouge', .006); p.tube([(-.46, -.05, 1.08), (-.45, -.05, 1.13), (-.25, -.05, 1.13), (-.24, -.05, 1.08)], .009, 'acier', 6)
    with p.en(T(.18, .05, .92)): p.tour([(0, 0), (.055, 0), (.055, .05), (.012, .10), (0, .10)], 'laiton', 14); p.tube([(0, 0, .09), (.03, 0, .16), (.10, 0, .20)], [.008, .005, .002], 'laiton', 6)
    p.grille(lambda u, v: (-.02 + .22 * u + .02 * v, .22 + .19 * v, .925 + .008 * sin(u * 9) * cos(v * 5) if v < .75 else .925 - .9 * (v - .75)), 6, 8, 'tissu', .004)
    p.boite((.26, .36, .28), (-.6, 0, .375), 'carton', .006); p.boite((.17, .30, .36), (.1, 0, .415), 'vert', .02); p.cyl(.025, .04, (.1, .08, .615), 'laiton', 8)
    with p.en(T(.6, 0, .235), R('Z', 20)): p.tour([(.09, 0), (.15, .02), (.16, .08), (.15, .14), (.09, .16)], 'caoutchouc', 18)
    p.objet()


# ------------------------------------------------------------------ épaves inertes
def passage(y, r, z0, n=8): return [(y + r * cos(math.radians(a)), z0 + r * sin(math.radians(a))) for a in [180 - 180 * i / n for i in range(n + 1)]]


def caisse(p, prof, w, m, taille=.92, ztaille=1.0, zt=2.0):
    """Coque extrudée d'un profil (y, z) dont les flancs rentrent au-dessus de la ceinture."""
    q = Piece('t'); flanc(q, prof, 0, w, m, .045)
    bm = bmesh.new(); bv = [bm.verts.new(v) for v in q.v]
    for f in q.f: bm.faces.new([bv[i] for i in f])
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, ztaille), plane_no=(0, 0, 1))
    ser = lambda x, z: x * (1 - (1 - taille) * max(0, (z - ztaille) / (zt - ztaille)))
    for v in bm.verts: v.co.x = ser(v.co.x, v.co.z)
    bm.normal_update(); p._bm(bm, m)
    return ser


def vitre(p, poly, x, ser, k, m='habitacle', eps=.006, joint=.02):
    """Panneau (y, z) plaqué sur le flanc k, bordé d'un joint."""
    n = len(poly); a = sum((poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1]) for i in range(n))
    if (a > 0) != (k > 0): poly = poly[::-1]
    pts = [(k * (ser(x, z) + eps), y, z) for y, z in poly]
    p.brut(pts, [list(range(n))], m)
    if joint: p.tube(pts, joint * .5, 'caoutchouc', 4, ferme=True)


def tache(p, cy, cz, r, x, ser, k, g, m='rouille', eps=.004, n=12, bas=0, arcs=()):
    """Plaque de rouille aux bords déchiquetés."""
    ra = random.Random(g); P = [(cy + r * (.65 + .5 * ra.random()) * cos(2 * pi * i / n) * 1.3, cz + r * (.65 + .5 * ra.random()) * sin(2 * pi * i / n)) for i in range(n)]
    Q = []
    for y, z in P:  # la rouille s'arrête au bas de caisse et au bord des passages de roue
        z = max(z, bas)
        for ay, az, ar in arcs:
            d = math.hypot(y - ay, z - az)
            if d < ar: y, z = ay + (y - ay) * ar / max(d, .01), az + (z - az) * ar / max(d, .01)
        Q.append((y, z))
    vitre(p, Q, x, ser, k, m, eps, 0)


def roue(p, c, k, r=.33, pneu=True, m='rouille', incl=0):
    with p.en(T(*c), R('Y', 90 * k), R('X', incl)):
        if pneu: p.tour([(.20, -.09), (r - .05, -.10), (r, -.06), (r, .06), (r - .05, .10), (.20, .09), (.19, 0), (.20, -.09)], 'caoutchouc', 18)
        p.tour([(0, -.03), (.19, -.05), (.205, -.08), (.205, .08), (.18, .07), (.16, .02), (.07, .03), (.06, .055), (0, .055)], m, 14)


def epaves():
    # 1 : fourgon à bout de souffle, cousin de l'utilitaire du joueur, donneur d'ailes et de portes
    p = Piece('epave_1', 'vert')
    prof = [(-2.05, .36)] + passage(-1.25, .42, .36) + passage(1.32, .42, .36) + [(2.08, .36), (2.14, .55), (2.12, .92), (2.02, 1.02), (1.22, 1.14), (.78, 1.86), (.62, 1.96), (-1.9, 1.99), (-2.06, 1.86), (-2.12, .9), (-2.12, .5)]
    s = caisse(p, prof, 1.72, 'vert', .86, 1.05, 2.0); hx = .86
    for k in (-1, 1):
        vitre(p, [(.98, 1.16), (.70, 1.76), (.20, 1.80), (.20, 1.16)], hx, s, k); vitre(p, [(.08, 1.16), (.08, 1.80), (-.80, 1.82), (-.80, 1.16)], hx, s, k, 'vitre_maison' if k > 0 else 'habitacle')
        for y in (1.05, .14): p.tube([(k * (s(hx, z) + .004), y, z) for z in (.42, .8, 1.1)], .006, 'noir', 4)
        for z, m in ((.93, 'orange'), (.87, 'ocre')): p.brut([(k * (hx + .004), -2.08, z), (k * (hx + .004), 2.0, z), (k * (hx + .004), 2.0, z + .045), (k * (hx + .004), -2.08, z + .045)][::k], [[0, 1, 2, 3]], m)
        for i, (y, z, r) in enumerate(((-.45, .5, .2), (.55, .46, .14), (-1.75, .62, .2), (1.86, .72, .13), (-1.35, 1.0, .12), (-.2, 1.93, .07), (-1.6, 1.6, .15))): tache(p, y, z, r, hx, s, k, i * 7 + (k > 0) * 50 + 3, bas=.385, arcs=((-1.25, .36, .43), (1.32, .36, .43)))
        for y in (-1.25, 1.32): p.cyl(.40, .02, (k * .60, y, .40), 'noir', 14, 'X')
    # porte arrachée du côté droit : trou sombre et montant nu
    p.boite((.03, .82, .60), (.862, .60, .77), 'habitacle', .004); p.boite((.5, .5, .10), (.42, .35, .72), 'feu_rouge', .02)
    # pare-brise étoilé, calandre, phare manquant
    p.brut([(-.70, 1.236, 1.17), (.70, 1.236, 1.17), (.64, .838, 1.80), (-.64, .838, 1.80)][::-1], [[0, 1, 2, 3]], 'vitre_maison')
    for a in range(7): t = a * .9; p.tube([(.2, 1.06, 1.462), (.2 + .24 * cos(t), 1.06 - .135 * sin(t), 1.462 + .214 * sin(t))], .003, 'creme', 3)
    p.boite((1.0, .03, .26), (0, 2.12, .74), 'noir', .01)
    for i in range(5): p.boite((.96, .02, .014), (0, 2.142, .65 + i * .045), 'acier', .002)
    for k in (-1, 1): p.cyl(.125, .05, (k * .64, 2.115, .76), 'chrome' if k < 0 else 'rouille', 18, 'Y', b=.01); p.cyl(.10, .055, (k * .64, 2.12, .76), 'optique' if k < 0 else 'noir', 16, 'Y')
    with p.en(T(-.05, 2.2, .44), R('Y', 7)): p.boite((1.75, .10, .15), m='rouille', b=.025)
    with p.en(T(0, 1.60, 1.092), R('X', -8.6)): p.boite((1.36, .80, .012), m='rouille', b=.003); tache_plate(p, .1, .05, .3, .0085, 'vert', 5)
    p.boite((1.5, .02, .85), (0, -2.115, 1.38), 'vert', .01); p.boite((1.2, .012, .45), (0, -2.12, 1.52), 'habitacle', .004)
    for k in (-1, 1): p.boite((.10, .03, .22), (k * .74, -2.12, .82), 'feu_rouge' if k > 0 else 'noir', .008)
    roue(p, (-.76, 1.32, .33), -1); roue(p, (-.76, -1.25, .30), -1, .30); roue(p, (.76, -1.25, .33), 1); roue(p, (.72, 1.32, .30), 1, pneu=False)
    for i in range(2): p.boite((.44, .24, .10), (.52, 1.32, .05 + i * .10), 'bois', .008)
    for i, (x, y) in enumerate(((-.45, -1.2), (.2, -.8), (.3, .1), (-.3, -.2))): tache_plate(p, x, y, .24, 1.992 + .001 * i, 'rouille', i + 20)
    herbe(p, [(-.95, .4), (.9, -.5), (1.0, 1.7), (-.9, 2.1), (.3, -2.2), (-.98, -1.9)]); p.objet()
    # 2 : petite citadine, capot ouvert et moteur envolé
    p = Piece('epave_2', 'ocre')
    prof = [(-1.72, .32)] + passage(-1.12, .36, .32) + passage(1.12, .36, .32) + [(1.68, .32), (1.76, .5), (1.72, .80), (.86, .96), (.42, 1.36), (.26, 1.41), (-.95, 1.40), (-1.22, 1.28), (-1.66, .90), (-1.76, .8), (-1.76, .5)]
    s = caisse(p, prof, 1.52, 'ocre', .84, .88, 1.41); hx = .76
    for k in (-1, 1):
        vitre(p, [(.66, .95), (.34, 1.29), (-.22, 1.32), (-.22, .93)], hx, s, k); vitre(p, [(-.32, .93), (-.32, 1.32), (-.92, 1.30), (-1.28, .97)], hx, s, k, 'vitre_maison')
        for y in (.74, -.27): p.tube([(k * (s(hx, z) + .004), y, z) for z in (.38, .7, .92)], .006, 'noir', 4)
        p.boite((.02, .14, .025), (k * .772, -.12, .80), 'chrome', .006)
        for i, (y, z, r) in enumerate(((.1, .42, .16), (-.5, .40, .13), (1.55, .55, .12), (-1.58, .6, .15), (.6, .66, .09), (-.75, .78, .10))): tache(p, y, z, r, hx, s, k, i * 5 + (k > 0) * 40 + 9, bas=.345, arcs=((-1.12, .32, .37), (1.12, .32, .37)))
        for y in (-1.12, 1.12): p.cyl(.35, .02, (k * .54, y, .36), 'noir', 14, 'X')
    vitre(p, [(.70, .37), (.70, .86), (-.24, .84), (-.24, .37)], hx, s, 1, 'apprêt', .006, .008)
    p.brut([(-.60, .875, .975), (.60, .875, .975), (.55, .455, 1.345), (-.55, .455, 1.345)][::-1], [[0, 1, 2, 3]], 'habitacle')
    # baie moteur vide et capot ouvert sur sa béquille
    p.brut([(-.58, .98, .952), (.58, .98, .952), (.58, 1.62, .828), (-.58, 1.62, .828)], [[0, 1, 2, 3]], 'noir')
    for x in (-.35, .3): p.tube([(x, 1.1, .94), (x + .1, 1.25, .97), (x + .05, 1.45, .88)], .018, 'caoutchouc', 6)
    p.boite((.22, .16, .10), (-.35, 1.35, .92), 'rouille', .01)
    with p.en(T(0, .93, .965), R('X', 52)): p.boite((1.22, .74, .022), (0, .37, 0), 'ocre', .008); p.boite((1.05, .56, .012), (0, .37, -.014), 'rouille', .004); tache_plate(p, -.2, .45, .17, .0125, 'rouille', 3)
    p.tube([(.5, 1.45, .86), (.5, 1.22, 1.33)], .008, 'acier', 5)
    for k in (-1, 1): p.cyl(.10, .05, (k * .55, 1.745, .64), 'chrome', 16, 'Y', b=.01); p.cyl(.082, .056, (k * .55, 1.75, .64), 'optique' if k > 0 else 'noir', 14, 'Y'); p.boite((.2, .03, .08), (k * .6, -1.755, .68), 'feu_rouge', .008)
    p.boite((.70, .02, .13), (0, 1.75, .64), 'noir', .006)
    with p.en(T(.12, 1.80, .40), R('Y', -5)): p.boite((1.5, .07, .10), m='chrome', b=.02)
    p.boite((1.5, .07, .10), (0, -1.79, .42), 'rouille', .02); p.brut([(-.5, -1.655, .935), (.5, -1.655, .935), (.47, -1.262, 1.27), (-.47, -1.262, 1.27)], [[0, 1, 2, 3]], 'vitre_maison')
    for k, y, r, t in ((-1, 1.12, .28, 1), (1, 1.12, .28, 1), (-1, -1.12, .25, 1), (1, -1.12, .28, 0)): roue(p, (k * .68, y, r), k, r, bool(t))
    p.boite((.36, .3, .16), (.45, -1.12, .08), 'beton', .02)
    for i, (x, y) in enumerate(((.25, -.2), (-.3, -.6))): tache_plate(p, x, y, .18, 1.4115 + .001 * i, 'rouille', i + 31)
    herbe(p, [(.85, .2), (-.85, -.4), (-.7, 1.8), (.8, -1.7), (.2, 1.95)]); p.objet()
    # 3 : caravane éventrée, bonne donneuse de coque, de baies et de roues
    p = Piece('epave_3', 'creme')
    prof = [(-1.45, .45)] + passage(-.15, .38, .45) + [(1.45, .45), (1.66, .62), (1.72, 1.25), (1.60, 1.85), (1.25, 2.12), (.5, 2.24), (-.6, 2.24), (-1.3, 2.10), (-1.62, 1.80), (-1.70, 1.25), (-1.66, .62)]
    s = caisse(p, prof, 1.96, 'creme', .93, 1.5, 2.24); hx = .98
    for k in (-1, 1):
        for z, m, h in ((.92, 'orange', .13), (.86, 'ocre', .04)): p.brut([(k * (hx + .004), -1.64, z), (k * (hx + .004), 1.64, z), (k * (hx + .004), 1.64, z + h), (k * (hx + .004), -1.64, z + h)][::k], [[0, 1, 2, 3]], m)
        for i, (y, z, r) in enumerate(((-1.2, .62, .17), (.8, .56, .16), (1.4, .8, .13), (-.6, 1.2, .09), (.3, 2.05, .10), (-1.3, 1.9, .13))): tache(p, y, z, r, hx, s, k, i * 9 + (k > 0) * 30 + 1, bas=.475, arcs=((-.15, .45, .39),))
        p.cyl(.36, .02, (k * .74, -.15, .47), 'noir', 14, 'X')
    vitre(p, [(.25, 1.28), (.25, 1.82), (1.25, 1.82), (1.25, 1.28)], hx, s, -1, 'vitre_maison'); vitre(p, [(-1.25, 1.28), (-1.25, 1.82), (-.35, 1.82), (-.35, 1.28)], hx, s, -1)
    for i in range(2):  # planches clouées en travers
        with p.en(T(-1.0, -.8, 1.45 + i * .2), R('X', 9 - 15 * i)): p.boite((.025, 1.15, .11), m='bois', b=.004)
    # déchirure du flanc droit : isolant et ossature visibles
    vitre(p, [(1.3, .72), (1.36, 1.3), (1.12, 1.62), (.82, 1.75), (.62, 1.5), (.35, 1.58), (.12, 1.2), (.28, .95), (.2, .66), (.75, .6)], hx, s, 1, 'habitacle', .006, 0)
    for y in (.42, .78, 1.12): p.boite((.02, .05, .92), (hx - .012 + .02, y, 1.10), 'bois_clair', .004)
    p.boite((.02, 1.0, .05), (hx + .008, .77, 1.12), 'bois_clair', .004)
    for y, z, a in ((.24, 1.0, 25), (1.28, 1.32, -30), (.85, 1.66, 80)):
        with p.en(T(hx + .05, y, z), R('X', a), R('Y', 50)): p.boite((.26, .30, .006), m='creme', b=.001)
    # porte dégondée, appuyée contre la coque
    vitre(p, [(-1.38, .58), (-1.38, 1.98), (-.72, 1.98), (-.72, .58)], hx, s, 1, 'habitacle', .006, .02)
    with p.en(T(1.30, -1.05, 0), R('Y', -11), R('Z', 4)): p.boite((.03, .66, 1.5), (0, 0, .76), 'creme', .012, fil=2); p.boite((.034, .4, .4), (0, 0, 1.15), 'vitre_maison', .01); p.boite((.036, .66, .1), (0, 0, .5), 'orange', .004); p.boite((.06, .03, .10), (.01, .24, .82), 'chrome', .006)
    p.brut([(-.70, 1.703, 1.32), (.70, 1.703, 1.32), (.66, 1.630, 1.80), (-.66, 1.630, 1.80)][::-1], [[0, 1, 2, 3]], 'vitre_maison')
    # timon tordu, posé au sol sur sa béquille
    for k in (-1, 1): p.tube([(k * .55, 1.4, .43), (k * .2, 2.1, .40), (0, 2.55, .36)], .035, 'rouille', 7)
    p.boite((.09, .24, .08), (0, 2.62, .36), 'rouille', .012); p.cyl(.025, .5, (.0, 2.35, .28), 'acier', 8); p.cyl(.07, .02, (0, 2.35, .02), 'rouille', 10)
    roue(p, (-.86, -.15, .31), -1, .31); p.boite((.3, .4, .18), (.80, -.15, .09), 'beton', .02); p.boite((.2, .3, .14), (.80, -.15, .25), 'bois', .01)
    for k in (-1, 1): p.boite((.12, .03, .10), (k * .72, -1.70, .8), 'feu_rouge', .008); p.tube([(k * .7, -1.4, .44), (k * .7, -1.45, 0)], .02, 'acier', 6)
    p.boite((.6, .6, .05), (0, -.3, 2.26), 'alu', .015)
    herbe(p, [(-1.05, .7), (1.15, .5), (.9, 1.8), (-.9, -1.7), (.2, -1.85), (1.1, -1.7)]); p.objet()


def tache_plate(p, x, y, r, z, m, g, n=12):
    ra = random.Random(g); p.brut([(x + r * (.65 + .5 * ra.random()) * cos(2 * pi * i / n), y + r * 1.2 * (.65 + .5 * ra.random()) * sin(2 * pi * i / n), z) for i in range(n)], [list(range(n))], m)


def herbe(p, pts):
    """Touffes qui ont eu le temps de pousser."""
    r = random.Random(len(pts))
    for x, y in pts:
        for i in range(9):
            a, l, d = r.random() * 6.28, .16 + r.random() * .24, .03 + r.random() * .09; c = Vector((x + (r.random() - .5) * .25, y + (r.random() - .5) * .3, 0)); u = Vector((cos(a), sin(a), 0)); w = Vector((-sin(a), cos(a), 0)) * .014
            p.brut([c - w, c + w, c + u * d * .5 + w * .8 + Vector((0, 0, l * .6)), c + u * d * .5 - w * .8 + Vector((0, 0, l * .6)), c + u * d * 1.4 + Vector((0, 0, l))], [[0, 1, 2, 3], [3, 2, 4]], 'feuille')


fenetre(); porte(); lampadaire(); bitte(); bac(); rue(); transformateur(); etabli(); epaves()
exporte('decor.glb')
