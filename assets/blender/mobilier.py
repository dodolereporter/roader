"""Mobilier et objets de ROADER. Lancer : blender -b -P assets/blender/mobilier.py
Cotes : ITEMS de packages/content (x, hauteur, profondeur). Face utile vers +Y, pivot dessous au centre."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils2 import *

vide()
OUT = []


def fini(p, x, h, d, z0=0):
    p.ajuste((x, d, h), z0=z0); OUT.append(p)


def face(y, z0=0, e=.0006, x0=0):
    """Projecteur du motif sur un plan vertical tourné vers +Y."""
    return lambda x, z, c: (x0 - x, y + c * e, z0 + z)


def poignee(p, c, l, m='laiton', r=.005, sail=.024):
    x, y, z = c
    p.tube([(x - l / 2, y, z), (x - l / 2, y + sail * .7, z), (x - l / 2 + .012, y + sail, z), (x + l / 2 - .012, y + sail, z), (x + l / 2, y + sail * .7, z), (x + l / 2, y, z)], r, m, 6)
    for k in (-1, 1): p.cyl(r * 2, .004, (x + k * l / 2, y + .002, z), m, 8, 'Y')


def vis(p, pts, m='laiton', r=.005, axe='Y'):
    for c in pts: p.cyl(r, .004, c, m, 6, axe)


def lampe():
    p = Piece('lampe', 'vert')
    p.tour([(0, 0), (.076, 0), (.083, .006), (.083, .03), (.074, .045), (.045, .056), (.036, .07), (0, .07)], 'vert', 20)
    p.tour([(.084, .012), (.0855, .014), (.0855, .021), (.084, .023)], 'orange', 20)
    p.cyl(.034, .016, (0, 0, .074), 'laiton', 14, b=.002)
    p.tour([(.034, .08), (.052, .1), (.058, .125), (.054, .155), (.038, .185)], 'verre', 18)
    p.tour([(0, .082), (.012, .083), (.019, .105), (.015, .13), (.006, .15), (0, .157)], 'lampe', 10)
    p.tour([(0, .184), (.045, .184), (.05, .19), (.05, .198), (.034, .206), (.034, .222), (.041, .226), (.025, .242), (0, .246)], 'vert', 18)
    for k in (-1, 1):
        p.tube([(k * .07, 0, .038), (k * .079, 0, .07), (k * .079, 0, .17), (k * .066, 0, .2), (k * .034, 0, .214)], .0055, 'acier', 6)
        p.cyl(.008, .006, (k * .081, 0, .175), 'laiton', 8, 'X')
    p.tube([(.081 * cos(a), 0, .175 + .122 * sin(a)) for a in [pi * i / 12 for i in range(13)]], .0028, 'acier', 5)
    p.tube([(-.02, 0, .2955), (.02, 0, .2955)], .006, 'bois', 6)
    for z in (.112, .142): p.tube([(.0605 * cos(2 * pi * i / 14), .0605 * sin(2 * pi * i / 14), z) for i in range(14)], .0014, 'acier', 4, ferme=True)
    p.cyl(.009, .02, (.03, .055, .05), 'laiton', 8, 'Y')
    fini(p, .17, .30, .17)


def couture(p, pts, n=None, m='creme', r=.0016, l=.55):
    """Points de couture en pointillé."""
    P = [Vector(q) for q in pts]
    for a, b in zip(P, P[1:]):
        k = max(1, round((b - a).length / .016)) if n is None else n
        for i in range(k): p.tube([a.lerp(b, (i + .5 - l / 2) / k), a.lerp(b, (i + .5 + l / 2) / k)], r, m, 3, bouts=False)


def piece_rapportee(p, c, w=.13):
    """Pièce de toile cousue à la main, un peu de travers."""
    with p.en(T(*c), R('Z', 8)):
        p.grille(lambda u, v: ((u - .5) * w * (1 + .05 * sin(v * 5)), (v - .5) * w * (1 + .06 * sin(u * 4)), 0), 4, 4, 'tissu', .006)
        k = w / 2 - .01
        couture(p, [(-k, -k, .003), (k, -k, .003), (k, k, .003), (-k, k, .003), (-k, -k, .003)], 6)


def banquette():
    p = Piece('banquette', 'velours', pieds=.14)
    # caisson de bois clair
    p.boite((1.53, .60, .15), (0, -.035, .225), 'bois_clair', .008)
    p.boite((1.55, .015, .022), (0, .268, .151), 'alu', .003)
    for k in (-1, 1): p.boite((.70, .014, .10), (k * .37, .268, .228), 'bois_clair', .006, fil=0)
    # poignée visible sous l'assise, celle que l'on tire pour déplier
    p.boite((.20, .006, .055), (0, .277, .245), 'laiton', .002)
    p.tube([(-.075, .27, .245), (-.075, .345, .238), (-.06, .368, .232), (.06, .368, .232), (.075, .345, .238), (.075, .27, .245)], .010, 'laiton', 8)
    p.tube([(-.055, .368, .232), (.055, .368, .232)], .0135, 'bois', 8)
    # étiquette de voyage, sous l'assise
    p.boite((.07, .002, .035), (.55, .277, .19), 'papier', 0); vis(p, [(.525, .278, .2)], r=.003)
    # assise en deux coussins, dossier en deux coussins inclinés
    for k in (-1, 1):
        p.coussin((.765, .62, .155), (k * .385, .045, .372), 'velours', .045, .022, (3, 3), 'velours')
        with p.en(T(k * .385, -.245, .635), R('X', -82)):
            p.coussin((.765, .43, .16), (0, 0, 0), 'velours', .05, .02, (3, 2), 'velours')
            for x in (-.128, .128): p.tube([(x, -.17 + .034 * i, .0995 - .006 * abs(i - 5) ** 2 / 25) for i in range(11)], .0028, 'velours', 4)
    p.boite((1.50, .03, .52), (0, -.345, .53), 'bois_clair', .008, fil=0)
    with p.en(T(.52, -.245, .635), R('X', -82)): piece_rapportee(p, (0, -.085, .1035), .135)
    couture(p, [(-.62, .24, .4715), (-.55, .16, .4735), (-.50, .13, .4735)], m='ocre', r=.002)
    # flancs découpés
    for k in (-1, 1):
        with p.en(T(k * .765 - .01, 0, 0), Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))):
            p.plaque([(-.36, .145), (.265, .145), (.28, .16), (.28, .33), (.26, .37), (-.05, .40), (-.14, .46), (-.24, .60), (-.30, .62), (-.36, .62)], .02, 'bois_clair', .004)
    fini(p, 1.55, .71, .75, .14)
    q = Piece('banquette_pieds')
    for x in (-.68, .68):
        for y in (-.29, .22):
            q.tour([(0, 0), (.017, 0), (.017, .02), (.015, .021), (.028, .135), (.028, .14), (0, .14)], ['laiton'] * 3 + ['bois'] * 3, 12)
            q.boite((.075, .075, .008), (0, 0, .136), 'acier', .002)
            _dep(q, x, y)
    fini(q, 1.46, .14, .61)
    p = Piece('banquette_ouvert', 'velours')
    p.boite((1.53, .60, .20), (0, -.40, .13), 'bois_clair', .008)
    p.boite((1.55, .018, .025), (0, -.092, .05), 'alu', .003)
    for k in (-1, 1): p.boite((.70, .014, .13), (k * .37, -.094, .14), 'bois_clair', .006, fil=0)
    p.boite((.17, .006, .05), (0, .702, .235), 'laiton', .002); p.tube([(-.06, .70, .235), (-.06, .717, .23), (.06, .717, .23), (.06, .70, .235)], .007, 'laiton', 6)
    for k in (-1, 1):
        p.boite((.03, .82, .05), (k * .735, .29, .235), 'bois_clair', .006)
        p.tube([(k * .70, .60, .23), (k * .70, .66, .0)], .014, 'acier', 8); p.cyl(.018, .02, (k * .70, .659, .012), 'caoutchouc', 8)
        p.boite((.10, .10, .03), (k * .66, -.62, .015), 'bois', .006); p.boite((.10, .10, .03), (k * .66, -.18, .015), 'bois', .006)
        for j, (y, d) in enumerate(((-.51, .43), (-.02, .55), (.49, .47))):
            p.coussin((.765, d, .16), (k * .385, y, .325), 'velours', .035, .013, (1, 2), 'velours')
    p.boite((1.50, .03, .05), (0, .69, .235), 'bois_clair', .006, fil=0)
    for i in range(6): p.boite((1.44, .06, .014), (0, .02 + i * .12, .243), 'bois_clair', .003)
    piece_rapportee(p, (.52, .52, .421), .135)
    fini(p, 1.55, .42, 1.45)


_marque = {}
def _dep(q, x, y):
    """Déplace ce qui a été ajouté depuis le dernier appel."""
    d = _marque.get(id(q), 0)
    for i in range(d, len(q.v)): q.v[i] = q.v[i] + Vector((x, y, 0))
    _marque[id(q)] = len(q.v)


def couverture(p, x0, x1, y0, y1, z, ep=.014, bord='orange'):
    """Couverture qui retombe devant et derrière, avec liserés."""
    def f(u, v):
        y = y0 + (y1 - y0) * v; t = max(0, (abs(v - .5) - .44) / .06)
        return (x0 + (x1 - x0) * u, y, z + ep - .05 * t * t + .003 * sin(u * 19) * sin(v * 9))
    p.grille(f, 14, 10, lambda u, v: 'tissu' if not .06 < u < .2 else ('creme' if .11 < u < .15 else 'ocre'), ep)


def lit():
    p = Piece('lit', 'tissu')
    p.boite((1.85, .45, .035), (0, 0, .165), 'bois_clair', .006)
    for k in (-1, 1):
        p.boite((.03, .45, .43), (k * .91, 0, .235), 'bois_clair', .01, fil=2)
        p.boite((.05, .06, .03), (k * .90, .17, .015), 'caoutchouc', .005); p.boite((.05, .06, .03), (k * .90, -.17, .015), 'caoutchouc', .005)
    p.boite((1.79, .02, .27), (0, -.214, .31), 'bois_clair', .005, fil=0)
    p.boite((1.79, .016, .09), (0, .205, .115), 'bois_clair', .005)
    p.boite((1.76, .012, .012), (0, .215, .115), 'alu', .002)
    # matelas replié en deux
    p.coussin((1.76, .40, .125), (0, .0, .247), 'tissu', .045, .004, (10, 4), 'creme')
    p.coussin((1.76, .39, .115), (0, .0, .37), 'tissu', .045, .014, (10, 4), 'creme')
    for x in (-.55, .55):
        p.grille(lambda u, v: (x - .02 + .04 * u, *[(.212, .19), (.216, .40), (.17, .447), (-.17, .447), (-.205, .42)][round(v * 4)]), 1, 4, 'orange')
        p.boite((.052, .008, .035), (x, .219, .31), 'laiton', .002)
    fini(p, 1.85, .45, .45)
    p = Piece('lit_ouvert', 'tissu')
    for k in (-1, 1):
        p.boite((.03, .45, .43), (k * .91, -.30, .235), 'bois_clair', .01, fil=2)
        p.boite((.05, .06, .03), (k * .90, -.13, .015), 'caoutchouc', .005); p.boite((.05, .06, .03), (k * .90, -.47, .015), 'caoutchouc', .005)
        p.tube([(k * .84, .40, .20), (k * .84, .45, .0)], .013, 'acier', 8); p.cyl(.017, .02, (k * .84, .448, .011), 'caoutchouc', 8)
        p.boite((.03, .60, .045), (k * .88, .22, .2), 'bois_clair', .005)
    p.boite((1.79, .02, .27), (0, -.514, .31), 'bois_clair', .005, fil=0)
    p.boite((1.82, .022, .055), (0, .512, .2), 'bois_clair', .006)
    for i in range(8): p.boite((1.76, .07, .014), (0, -.44 + i * .125, .212), 'bois_clair', .003)
    for y in (-.255, .255): p.coussin((1.78, .50, .125), (0, y, .284), 'creme', .035, .004, (8, 4), 'tissu')
    couverture(p, -.42, .895, -.505, .518, .3515)
    with p.en(T(-.66, 0, .352)):
        def oreiller(s): return lambda u, v: ((u - .5) * .36 * (1 + .06 * abs(2 * v - 1) ** 3), (.5 - v if s < 0 else v - .5) * .62, .042 + s * .055 * max(0, (1 - (2 * u - 1) ** 4) * (1 - (2 * v - 1) ** 4)) ** .5)
        p.grille(oreiller(1), 8, 10, 'creme'); p.grille(oreiller(-1), 8, 10, 'creme')
    fini(p, 1.85, .45, 1.05)


def placard():
    for ouvert in (False, True):
        p = Piece('placard_ouvert' if ouvert else 'placard', 'bois_clair')
        w, d, h, e = .70, .40, 1.55, .02
        for k in (-1, 1): p.boite((e, d, h - .05), (k * (w / 2 - e / 2), -.01, .05 + (h - .05) / 2), 'bois_clair', .006, fil=2)
        p.boite((w - .012, d - .03, e), (0, -.015, h - e / 2), 'bois_clair', .006); p.boite((w - .04, d - .03, e), (0, -.015, .07), 'bois_clair', .002)
        p.boite((w - .04, .012, h - .08), (0, -.2, h / 2 + .02), 'bois_clair', .002, fil=2)
        p.boite((w - .06, d - .06, .06), (0, -.015, .03), 'noir', .004)
        p.boite((w - .04, d - .03, e), (0, -.015, .52), 'bois_clair', .002)
        p.boite((w + 0, .012, .018), (0, .196, h - .012), 'alu', .003)
        # tiroirs verts à poignées de laiton
        for i, z in enumerate((.185, .4)):
            p.boite((w - .05, .02, .205), (0, .188, z), 'vert', .006); poignee(p, (0, .198, z + .03), .13, r=.0045, sail=.012)
        if not ouvert:
            for k in (-1, 1):
                with p.en(T(k * .1655, .178, 1.03), R('X', 90), R('Z', 0), T(0, 0, -.02)):
                    p.plaque(arrondi(.325, .96, .055, 3), .02, 'bois_clair', .004, fil=1)
                with p.en(T(k * .055, .1985, 1.03)):  # trou de doigt cerclé
                    p.cyl(.021, .003, m='noir', seg=14, axe='Y'); p.tube([(.021 * cos(2 * pi * i / 14), .001, .021 * sin(2 * pi * i / 14)) for i in range(14)], .003, 'laiton', 4, ferme=True)
            with p.en(T(-.17, .1985, 1.27)):
                p.sommets(lambda x, y, c: (-x, c * .0005, y), .17, .13, n=8)
        else:
            for k in (-1, 1):  # portes escamotées le long des flancs
                p.boite((.016, .34, .93), (k * .315, .02, 1.03), 'bois_clair', .005, fil=2); p.cyl(.012, .004, (k * .305, .15, 1.03), 'laiton', 10, 'X')
            for z in (.86, 1.2): p.boite((.61, .34, .016), (0, -.02, z), 'bois_clair', .003); p.boite((.61, .008, .035), (0, .152, z + .02), 'laiton', .002)
            r = random.Random(4); x = -.27
            for i in range(9):  # carnets de route
                l, hh = .022 + r.random() * .02, .17 + r.random() * .07
                p.boite((l, .13, hh), (x + l / 2, .04, .868 + hh / 2), ('orange', 'vert', 'ocre', 'creme', 'bois')[i % 5], .003); x += l + .002
            with p.en(T(.16, .03, .868)): pot(p, .05, .11, 'creme')
            for i, c in enumerate(('tissu', 'ocre', 'tissu', 'creme')): p.coussin((.25, .24, .05), (-.13, .0, .56 + i * .048), c, .02, .006, (1, 1))
            for i in range(2): tasse_(p, T(.10 + i * .11, .06, 1.208) @ R('Z', -30), .08, seg=12)
            with p.en(T(-.15, .02, 1.208)): p.tour([(0, 0), (.055, 0), (.055, .13), (.04, .15), (.04, .16), (0, .16)], 'verre', 12); p.tour([(0, .003), (.051, .003), (.051, .10), (0, .1)], 'terre_cuite', 12); p.cyl(.043, .02, (0, 0, .165), 'laiton', 12, b=.003)
            p.boite((.16, .14, .13), (.17, .02, .605), 'carton', .004); p.boite((.05, .002, .04), (.17, .091, .62), 'papier', 0)
            p.boite((.3, .02, .012), (0, .1, 1.515), 'lampe', .003)
        fini(p, .7, 1.55, .42)


def pot(p, r, h, m='creme'):
    p.tour([(0, 0), (r * .72, 0), (r * .95, h * .8), (r, h * .8), (r, h), (r * .88, h), (r * .84, h * .85), (0, h * .85)], [m] * 6 + ['terre'], 16)


def table():
    p = Piece('table', 'bois_clair')
    with p.en(T(0, 0, .692)): p.plaque(arrondi(.745, .595, .09, 5), .026, 'bois_clair', .003)
    P = arrondi(.744, .594, .09, 5)
    with p.en(T(0, 0, .705)): p.tube([(x, y, 0) for x, y in P], .0115, 'alu', 6, ferme=True)
    p.boite((.42, .05, .03), (0, 0, .677), 'fonte', .004); p.boite((.05, .34, .03), (0, 0, .677), 'fonte', .004)
    p.tour([(.034, .05), (.03, .1), (.042, .12), (.024, .15), (.02, .3), (.028, .33), (.028, .36), (.02, .39), (.02, .58), (.036, .62), (.05, .665)], 'fonte', 14)
    for i in range(4):
        with p.en(R('Z', 45 + 90 * i)):
            p.tube([(.0, 0, .10), (.09, 0, .115), (.19, 0, .075), (.275, 0, .03), (.31, 0, .022)], [.026, .023, .018, .017, .021], 'fonte', 8); p.cyl(.02, .012, (.305, 0, .006), 'caoutchouc', 8)
            p.tube([(.02, 0, .46), (.07, 0, .52), (.085, 0, .58), (.14, 0, .665)], .008, 'fonte', 6)
    p.cyl(.03, .02, (0, 0, .605), 'laiton', 14, b=.003)
    # rond laissé par une tasse
    p.tube([(.18 + .037 * cos(a * pi / 8), .1 + .037 * sin(a * pi / 8), .7175) for a in range(14)], .0014, 'bois', 3)
    fini(p, .75, .72, .60)


def tablette():
    p = Piece('tablette', 'bois_clair')
    p.boite((.8, .25, .02), (0, .005, .025), 'bois_clair', .005); p.boite((.796, .008, .024), (0, .126, .025), 'alu', .002)
    p.boite((.78, .012, .05), (0, -.124, .025), 'bois_clair', .003)
    for x in (-.28, .28):
        p.boite((.022, .20, .015), (x, -.01, .0075), 'laiton', .003)
        p.boite((.03, .006, .045), (x, -.115, .024), 'laiton', .002)
    p.tube([(-.385, .10, .034), (-.385, .115, .046), (.385, .115, .046), (.385, .10, .034)], .0035, 'laiton', 6)
    for i in range(4): p.cyl(.003, .014, (-.24 + .16 * i, .115, .04), 'laiton', 6)
    fini(p, .8, .05, .26)


def chaise():
    p = Piece('chaise', 'velours')
    for k in (-1, 1):
        x = k * .207
        with p.en(T(x - .012, 0, 0), Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))):
            p.plaque([(-.21, 0), (-.12, 0), (-.10, .035), (.10, .035), (.12, 0), (.21, 0), (.215, .02), (.15, .07), (.115, .16), (.12, .42), (.19, .55), (.19, .585), (-.13, .585), (-.17, .70), (-.215, .70), (-.17, .45), (-.12, .3), (-.13, .12), (-.20, .03)], .024, 'fonte', .005)
        p.boite((.038, .30, .025), (x, .06, .597), 'bois', .008, 2)
        p.cyl(.026, .008, (k * .222, 0, .27), 'laiton', 14, 'X', b=.002)
        for y in (-.17, .17): p.cyl(.008, .012, (x, y, .012), 'laiton', 6)
    with p.en(T(0, .055, .425), R('X', 4)):
        p.coussin((.385, .39, .085), (0, 0, .01), 'velours', .035, .022, (5, 5), 'velours'); p.boite((.375, .37, .02), (0, 0, -.04), 'bois', .006)
    with p.en(T(0, -.175, .655), R('X', -78)):
        p.coussin((.385, .40, .065), (0, 0, .02), 'velours', .03, .02, (5, 5), 'velours')
        with p.en(T(0, .0, -.028)): p.plaque(arrondi(.395, .415, .07, 4), .02, 'bois', .004, fil=0)
    with p.en(T(0, .252, .40)): p.cyl(.018, .006, m='laiton', seg=12, axe='Y')
    with p.en(T(0, .2565, .40)): p.texte('17', .02, 'noir', .001)
    p.tube([(-.2, 0, .30), (.2, 0, .30)], .009, 'acier', 6)
    fini(p, .45, .86, .48)


def tasse_(p, M, s=.09, m='email', motif=False, seg=20):
    with p.en(M, S(s / .09, s / .09, s / .09)):
        p.tour([(0, 0), (.033, 0), (.036, .004), (.036, .086), (.0375, .0885), (.036, .09), (.034, .088), (.033, .01), (0, .007)], [m] * 3 + ['noir'] * 3 + [m] * 2, seg)
        p.tube([(.034, 0, .074), (.05, 0, .075), (.057, 0, .062), (.056, 0, .04), (.047, 0, .026), (.034, 0, .023)], .0042, m, 6)
        if motif:
            for a in (0, 180): p.sommets(lambda x, y, c: ((.0367 + c * .0003) * cos(pi / 2 + x / .036 + math.radians(a)), (.0367 + c * .0003) * sin(pi / 2 + x / .036 + math.radians(a)), .014 + y), .06, .056, n=8)


def tasse():
    p = Piece('tasse', 'email'); tasse_(p, S(.923, 1.24, 1), .09, 'email', True); fini(p, .09, .09, .09)


def feuille(p, base, dirh, lg, inc, r, m='feuille'):
    """Tige et feuille ronde de pilea."""
    b = Vector(base); a = math.radians(dirh); d = Vector((cos(a) * cos(inc), sin(a) * cos(inc), sin(inc)))
    c = b + d * lg; mi = b.lerp(c, .5) + Vector((0, 0, lg * .13))
    p.tube([b, mi, c], .0016, m, 3, bouts=False)
    n = (Vector((cos(a), sin(a), 0)) * .55 + Vector((0, 0, 1))).normalized(); q = n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    with p.en(T(*c), q): p.brut([(0, 0, -.12 * r)] + [(r * cos(pi * i / 5), r * sin(pi * i / 5), .10 * r ) for i in range(10)], [[0, 1 + i, 1 + (i + 1) % 10] for i in range(10)], m)


def plante():
    p = Piece('plante', 'feuille'); pot(p, .062, .115, 'terre_cuite')
    p.tour([(0, 0), (.07, 0), (.076, .012), (.07, .012), (.0, .006)], 'terre_cuite', 16)
    p.tour([(.0565, .045), (.0585, .046), (.0605, .062), (.0585, .063)], 'creme', 16)
    p.tube([(0, 0, .09), (.004, .003, .15), (-.003, .002, .215)], .005, 'bois', 6)
    r = random.Random(8)
    for i in range(30):
        t = i / 29; feuille(p, (0, 0, .11 + .10 * t), i * 137.5, .085 - .03 * t + r.random() * .012, .05 + 1.1 * t + r.random() * .2, .021 + .007 * r.random() * (1.2 - t))
    fini(p, .22, .34, .22)


def coussin():
    p = Piece('coussin', 'tissu')
    ht = lambda x, y: .074 * max(0, (1 - abs(x) ** 3.2) * (1 - abs(y) ** 3.2)) ** .55
    def nap(s):
        def f(u, v):
            x, y = 2 * u - 1, 2 * v - 1
            x, y = sin(x * pi / 2) * .35 + x * .65, sin(y * pi / 2) * .35 + y * .65
            k = 1 - .07 * (1 - abs(x) ** 2) * abs(y) ** 4, 1 - .07 * (1 - abs(y) ** 2) * abs(x) ** 4
            return (x * .205 * k[1], (y if s > 0 else -y) * .205 * k[0], .08 + s * ht(x, y))
        return f
    p.grille(nap(1), 16, 16, 'tissu'); p.grille(nap(-1), 12, 12, 'tissu')
    c = []
    for x0, y0, dx, dy in ((-1, -1, 1, 0), (1, -1, 0, 1), (1, 1, -1, 0), (-1, 1, 0, -1)):
        for i in range(8):
            x, y = x0 + dx * i / 4, y0 + dy * i / 4
            k = 1 - .07 * (1 - abs(x) ** 2) * abs(y) ** 4, 1 - .07 * (1 - abs(y) ** 2) * abs(x) ** 4
            c.append((x * .206 * k[1], y * .206 * k[0], .08))
    p.tube(c, .004, 'creme', 5, ferme=True)
    p.sommets(lambda x, y, l: (-x, .125 - y, .0805 + ht(x / .2, (.125 - y) / .2) + l * .0016), .30, .27, n=14, rangs=5)
    fini(p, .42, .16, .42)


def radio():
    p = Piece('radio', 'bois')
    with p.en(R('X', 90), T(0, .113, -.07)): p.plaque(arrondi(.34, .196, .045, 5), .135, 'bois', .006, 2, fil=0)
    with p.en(R('X', 90), T(0, .113, -.074)): p.plaque(arrondi(.31, .168, .035, 5), .006, 'creme', .002)
    with p.en(R('X', 90), T(.062, .125, -.0765)): p.plaque(arrondi(.165, .115, .02, 3), .004, 'tissu', .001)
    for i in range(6): p.boite((.006, .005, .115), (-.01 + .029 * i - .0, .0775, .125), 'bois', .002)
    p.cyl(.036, .006, (-.093, .076, .142), 'lampe', 20, 'Y'); p.tube([(-.093 + .037 * cos(2 * pi * i / 20), .079, .142 + .037 * sin(2 * pi * i / 20)) for i in range(20)], .0035, 'laiton', 5, ferme=True)
    for i in range(9):
        a = math.radians(-20 + 27.5 * i); p.tube([(-.093 + .024 * cos(a), .0795, .142 + .024 * sin(a)), (-.093 + .031 * cos(a), .0795, .142 + .031 * sin(a))], .0009, 'noir', 3)
    p.tube([(-.093, .080, .142), (-.076, .080, .163)], .0014, 'orange', 4); p.cyl(.004, .006, (-.093, .080, .142), 'laiton', 8, 'Y')
    for x, r in ((-.122, .015), (-.066, .015), (.02, .009), (.062, .009), (.104, .009)):
        z = .068 if r > .01 else .046
        p.cyl(r, .014, (x, .081, z if r > .01 else .043), 'laiton', 12, 'Y', b=.002)
    for x in (-.13, .13): p.boite((.03, .12, .016), (x, 0, .008), 'noir', .004)
    p.tube([(-.10, 0, .208), (-.092, 0, .218), (.092, 0, .218), (.10, 0, .208)], .0045, 'laiton', 6)
    p.boite((.2, .004, .1), (0, -.0685, .11), 'noir', .001)
    fini(p, .34, .22, .16)


def carte():
    p = Piece('carte', 'papier')
    y = lambda x: .0035 * (x / .075) ** 2
    p.grille(lambda u, v: (.075 - .15 * u, .0012 + y(.075 - .15 * u), .1 * v), 8, 1, 'papier', .0012)
    f = lambda x, z, c: (-x, .0013 + y(-x) + c * .0004, .009 + z)
    p.bande(lambda x, z: f(x, z, .5), lambda x: 0, lambda x: .082, -.067, .067, 8, 'ocre')
    p.bande(lambda x, z: f(x, z, .8), lambda x: .0, lambda x: .022, -.067, .067, 8, 'vert')
    p.sommets(lambda x, z, c: f(x, z + .02, c), .134, .06, n=10, bandes=False)
    p.bande(lambda x, z: f(x, z, 1.4), lambda x: .012, lambda x: .0135, -.05, .02, 6, 'creme'); p.bande(lambda x, z: f(x, z, 1.4), lambda x: .006, lambda x: .0075, -.03, .05, 6, 'creme')
    p.cyl(.004, .005, (0, .0045, .094), 'laiton', 8, 'Y')
    fini(p, .15, .10, .01)


def demibatterie():
    p = Piece('demibatterie', 'ocre')
    p.boite((.48, .32, .25), (0, 0, .135), 'ocre', .012, 2); p.boite((.5, .34, .025), (0, 0, .0125), 'noir', .006); p.boite((.49, .33, .03), (0, 0, .262), 'noir', .008)
    for x in (-.16, 0, .16):
        for k in (-1, 1):
            if x or k < 0: p.boite((.014, .008, .20), (x * 1.35, k * .162, .14), 'ocre', .003)
    for k in (-1, 1):
        p.tube([(k * .17, -.09, .272), (k * .17, -.09, .32), (k * .17, -.07, .331), (k * .17, .07, .331), (k * .17, .09, .32), (k * .17, .09, .272)], .009, 'acier', 8); p.cyl(.015, .11, (k * .17, 0, .325), 'caoutchouc', 8, 'Y')
        p.cyl(.019, .03, (k * .06, -.08, .288), 'laiton', 12, b=.004); p.cyl(.027, .008, (k * .06, -.08, .28), 'feu_rouge' if k > 0 else 'noir', 12)
    p.tube([(.06, -.08, .30), (.06, -.03, .325), (0, .03, .30), (-.05, .08, .29), (-.02, .13, .285)], .008, 'orange', 6)
    # demi-connecteur : il manque visiblement l'autre moitié
    p.boite((.02, .16, .12), (.245, 0, .15), 'acier', .004)
    for y in (-.045, 0, .045): p.cyl(.011, .02, (.25, y, .15), 'laiton', 8, 'X')
    with p.en(T(0, .163, .15)):
        p.boite((.2, .003, .13), m='creme', b=.001)
        p.brut([(.012, .003, .05), (-.022, .003, -.004), (-.001, .003, -.004), (-.012, .003, -.05), (.022, .003, .008), (.002, .003, .008)], [[5, 2, 1, 0], [5, 4, 3, 2]], 'orange')
    for i in range(6): p.brut([(-.2 + .07 * i, .1612, .036), (-.165 + .07 * i, .1612, .036), (-.145 + .07 * i, .1612, .06), (-.18 + .07 * i, .1612, .06)][::-1], [[0, 1, 2, 3]], 'noir')
    fini(p, .5, .34, .34)


def pneuneige():
    p = Piece('pneuneige', 'caoutchouc')
    p.tour([(.18, .03), (.19, .012), (.215, .004), (.25, .012), (.268, .035), (.272, .07), (.272, .13), (.268, .165), (.25, .188), (.215, .196), (.19, .188), (.18, .17), (.185, .13), (.225, .10), (.185, .07), (.18, .03)], 'caoutchouc', 32)
    for i in range(24):
        with p.en(R('Z', 15 * i)):
            p.boite((.022, .042, .055), (.278, 0, .046), 'caoutchouc', .004)
            with p.en(R('Z', 7.5)): p.boite((.022, .042, .055), (.278, 0, .154), 'caoutchouc', .004)
            p.boite((.022, .036, .034), (.279, .0, .10), 'caoutchouc', 0)
    p.tour([(.2, .1965), (.206, .1995), (.212, .1965)], 'creme', 32)
    with p.en(T(.235, 0, .1955), R('Y', 8)): p.boite((.03, .055, .002), m='papier', b=0)
    fini(p, .58, .20, .58)


def phare():
    p = Piece('phare', 'chrome')
    p.tour([(0, 0), (.07, 0), (.075, .006), (.07, .016), (.025, .024), (.02, .05), (0, .05)], 'noir', 18)
    p.tube([(-.112, 0, .165), (-.112, 0, .09), (-.085, 0, .055), (0, 0, .045), (.085, 0, .055), (.112, 0, .09), (.112, 0, .165)], .008, 'acier', 8)
    for k in (-1, 1): p.cyl(.016, .02, (k * .110, 0, .165), 'laiton', 10, 'X', b=.003)
    with p.en(T(0, 0, .168), R('X', -90)):
        p.tour([(0, -.10), (.03, -.10), (.045, -.09), (.075, -.05), (.096, .0), (.102, .045), (.108, .05), (.108, .07), (.102, .076), (.094, .076)], 'chrome', 24)
        p.tour([(.095, .066), (.07, .082), (.035, .092), (0, .095)], 'optique', 20)
        p.tour([(0, -.02), (.018, .0), (.02, .03), (0, .05)], 'lampe', 8)
    p.tube([(0, -.10, .17), (0, -.115, .15), (.01, -.11, .08), (.02, -.07, .03)], .005, 'caoutchouc', 6)
    for i in (-1, 0, 1): p.tube([(i * .045, .075 + .026 * math.sqrt(1 - q * q), .168 + q * math.sqrt(.104 ** 2 - (i * .045) ** 2)) for q in (-1, -.8, -.45, 0, .45, .8, 1)], .0025, 'acier', 4)
    p.boite((.05, .05, .02), (0, .03, .272), 'noir', .004)
    fini(p, .24, .28, .24)


def piece():
    """Aile avant récupérée : arc de roue, tôle galbée, rouille et apprêt."""
    p = Piece('piece', 'peinture')
    haut = lambda x: .5 - .10 * max(0, (x - .12) / .33) ** 2 - .025 * max(0, (-x - .3) / .15) ** 2
    def bas(x):
        k = (x - .02) / .27
        return .30 * math.sqrt(max(0, 1 - k * k)) if abs(k) < 1 else 0
    def f(u, v):
        x = -.45 + .9 * u; z = bas(x) + (haut(x) - bas(x)) * v
        dent = .022 * math.exp(-(((x + .33) / .07) ** 2 + ((z - .27) / .08) ** 2))
        t = max(0, (z - (haut(x) - .10)) / .10)
        r = math.hypot((x - .02) / .27, z / .30)
        return (-x, .085 - .17 * t ** 2.4 + .015 * math.exp(-((r - 1) / .16) ** 2) - dent + .02 * (1 - (x / .45) ** 2), z)
    us = 30
    def m(u, v):
        x = -.45 + .9 * u; n = noise.noise((x * 9, v * 6, 2))
        if v < .1 + .1 * n: return 'rouille'
        return 'peinture'
    p.grille(f, us, 12, m, .006)
    def tache(u, v):  # reprise à l'apprêt, bords irréguliers
        a = 2 * pi * u; r = v * (1 + .16 * sin(a * 3 + 1) + .05 * sin(a * 7)); q = f(.36 + .16 * r * cos(a), .58 - .22 * r * sin(a)); return (q[0], q[1] + .005, q[2] + .003)
    p.grille(tache, 24, 4, 'apprêt')
    p.boite((.05, .06, .035), (.35, .03, .17), 'feu_orange', .008); p.boite((.056, .05, .042), (.35, .02, .17), 'noir', .004)
    for x in (-.3, -.1, .1, .3): p.boite((.035, .03, .004), (x, -.085, haut(-x) - .003), 'rouille', .001)
    fini(p, .9, .5, .2)


def canard():
    p = Piece('canard', 'ocre'); J = 'ocre'
    def corps(v):
        q = v.copy()
        if q.y < 0: q.z += .75 * q.y * q.y; q.x *= 1 + .35 * q.y
        if q.z < -.55: q.z = -.55
        return q
    p.boule(.056, (0, -.004, .034), J, 18, 12, (.93, 1.02, .85), corps)
    for k in (-1, 1): p.boule(.03, (k * .049, -.012, .04), J, 10, 7, (.35, 1.0, .62), lambda v: Vector((v.x, v.y, v.z + .5 * max(0, -v.y) ** 2)))
    p.boule(.034, (0, .014, .099), J, 16, 12)
    p.boule(.0355, (0, .0115, .1035), 'bois', 16, 12, (1.02, 1.0, 1.0), lambda v: Vector((v.x, min(v.y, .55 - .55 * max(0, -v.z)), max(v.z, -.35 if v.y < .3 else .12))))
    for k in (-1, 1):
        p.boule(.012, (k * .034, .012, .09), 'bois', 8, 6, (.45, .8, 1.2)); p.cyl(.004, .004, (k * .0395, .012, .087), 'laiton', 8, 'X')
        p.cyl(.0052, .003, (k * .0125, .0452, .1045), 'email', 10, 'Y'); p.cyl(.0034, .004, (k * .0125, .0462, .1045), 'noir', 8, 'Y')
        with p.en(T(k * .0135, .0395, .1235), R('X', 28), R('Z', -k * 14)):
            p.cyl(.0105, .005, m='verre', seg=12, axe='Y'); p.tube([(.0112 * cos(2 * pi * i / 12), .001, .0112 * sin(2 * pi * i / 12)) for i in range(12)], .0024, 'laiton', 5, ferme=True)
    p.tube([(.0315 * cos(a), .0115 + .0315 * sin(a), .121 + .001 * sin(a)) for a in [pi * (-1.25 + i * 1.5 / 12) for i in range(13)]], .003, 'noir', 4)
    p.boule(.0165, (0, .0475, .0915), 'orange', 12, 8, (1, .85, .38), lambda v: Vector((v.x, v.y, v.z + .35 * max(0, v.y) ** 2)))
    fini(p, .12, .15, .12)


def bouilloire():
    p = Piece('bouilloire', 'email')
    prof = [(0, 0), (.066, 0), (.072, .005), (.0755, .03), (.073, .07), (.064, .1), (.05, .113), (.047, .115)]
    p.tour(prof, 'email', 24)
    p.tour([(.049, .1135), (.0495, .118), (.045, .1195), (.03, .13), (.012, .136), (0, .137)], ['noir', 'noir', 'email', 'email', 'email'], 24)
    p.tour([(0, .135), (.006, .136), (.006, .143), (.013, .149), (.013, .158), (.007, .164), (0, .165)], 'noir', 12)
    p.tour([(.0725, .004), (.0755, .006), (.0765, .012), (.075, .014)], 'noir', 24)
    p.tube([(.066, 0, .045), (.088, 0, .058), (.099, 0, .085), (.108, 0, .112), (.118, 0, .122)], [.017, .014, .010, .008, .0085], 'noir', 10)
    p.tube([(-.055, 0, .108), (-.082, 0, .118), (-.102, 0, .108), (-.105, 0, .078), (-.093, 0, .048), (-.074, 0, .036)], .0062, 'noir', 8)
    p.tube([(-.045, 0, .118), (-.043, 0, .165), (-.02, 0, .19), (.02, 0, .19), (.043, 0, .165), (.045, 0, .118)], .0035, 'acier', 6); p.cyl(.008, .05, (0, 0, .192), 'bois', 8, 'X', b=.002)
    r = lambda z: .0762 if z < .03 else .0762 - .0025 * (z - .03) / .04 if z < .07 else .0737 - .009 * (z - .07) / .03
    for a in (90, 270): p.sommets(lambda x, z, c: ((r(.018 + z) + c * .0004) * cos(x / .074 + math.radians(a)), (r(.018 + z) + c * .0004) * sin(x / .074 + math.radians(a)), .018 + z), .13, .075, n=10, rangs=2)
    p.v = [Vector((v.x, v.y * 1.17, v.z)) for v in p.v]
    fini(p, .22, .20, .18)


def plaid():
    p = Piece('plaid', 'maille'); r = random.Random(3)
    for i, (z, dy) in enumerate(((.0, 0), (.018, .012), (.036, -.004))):
        def f(s): return lambda u, v: ((u - .5) * (.60 - .012 * i), (v - .5 if s > 0 else .5 - v) * .42 + dy, z + .010 + s * (.0085 * (1 - (2 * v - 1) ** 6) ** .5 * (1 - .4 * (2 * u - 1) ** 8)) + .003 * sin(u * 17 + i) * (s > 0) * (i == 2))
        col = lambda u, v: 'maille' if not (.08 < u < .24 and i == 2) else ('vert' if .13 < u < .19 else 'orange')
        p.grille(f(1), 24, 8, col); p.grille(f(-1), 12, 6, 'maille')
    for i in range(27):  # franges
        x = -.285 + .57 * i / 26; k = (i % 2) * .018
        for s in (-1, 1):
            e = (r.random() - .5) * .012; p.tube([(x, s * .20, .012 + k), (x + e, s * .225, .009 + k * .5), (x + 2 * e, s * .25, .004)], [.0045, .0055, .003], 'maille', 4)
    fini(p, .60, .06, .50)


def affiche():
    p = Piece('affiche', 'papier')
    y = lambda x, z: .004 + .003 * ((2 * z / .62 - 1) ** 2) * (x / .22) ** 2
    p.grille(lambda u, v: (.22 - .44 * u, y(.22 - .44 * u, .62 * v) - .0005, .004 + .612 * v), 6, 6, 'papier', .0015)
    f = lambda x, z, c: (-x, y(x, z) + .0004 + c * .0006, z)
    p.sommets(lambda x, z, c: f(x, z + .11, c), .38, .44, soleil=.34, n=16, rangs=3)
    for dx in (0,):
        with p.en(T(0, .0062, .066)): p.texte('COL DU SILENCE', .042, 'vert', .001)
    p.bande(lambda x, z: f(x, z, 1), lambda x: .03, lambda x: .034, -.19, .19, 4, 'orange')
    for sx in (-1, 1):
        for z in (.018, .6): p.cyl(.006, .006, (sx * .205, .0105, z), 'laiton', 8, 'Y', b=.001)
    p.boite((.45, .008, .01), (0, .004, .615), 'bois', .002); p.boite((.45, .008, .01), (0, .004, .005), 'bois', .002)
    fini(p, .45, .62, .015)


def quille():
    p = Piece('quille', 'email')
    P = [(0, 0), (.095, 0), (.105, .012), (.125, .12), (.155, .26), (.17, .38), (.163, .50), (.135, .62), (.095, .73), (.07, .80), (.0635, .84), (.066, .885), (.082, .945), (.092, 1.0), (.086, 1.05), (.06, 1.085), (.028, 1.099), (0, 1.1)]
    ms = ['noir'] * 2 + ['email'] * 15; ms[9] = 'orange'; ms[11] = 'orange'; ms[7] = 'email'
    p.tour(P, ms, 28)
    p.tube([(r + .001, 0, z) for r, z in P[2:-1]], .0022, 'creme', 4)
    def ray(z):
        for (a, s), (b, t) in zip(P, P[1:]):
            if z <= t: return a + (b - a) * (z - s) / (t - s)
    p.sommets(lambda x, z, c: ((ray(.27 + z) + .002 + c * .0012) * cos(pi / 2 + x / .17), (ray(.27 + z) + .002 + c * .0012) * sin(pi / 2 + x / .17), .27 + z), .27, .24, n=14, rangs=4)
    fini(p, .34, 1.10, .34)


for f in (lampe, banquette, lit, placard, table, tablette, chaise, tasse, plante, coussin, radio, carte, demibatterie, pneuneige, phare, piece, canard, bouilloire, plaid, affiche, quille): f()
for o in OUT: o.objet()
exporte('mobilier.glb')
