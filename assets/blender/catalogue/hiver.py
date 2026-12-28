"""Famille hiver : montagne, neige et chaleur du refuge."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

MONT = ('haute', 'montagne', 'toundra')
PEINT = ['rouge', 'bleu', 'vert', 'ocre', 'orange', 'creme', 'noir']
LAINES = ['laine', 'orange_tissu', 'velours_vert', 'rideau', 'laine_blanche']


@fiche('luge', 'Luge en frêne', (.36, .30, 1.05), 5, 34, 'campagne', 'commun', MONT, 'bois_clair', ['bois_clair', 'noyer', 'rouge'], surface=True, seat=True, plan=.255)
def _(p, o):
    for k in (-1, 1):
        x = k * .150; P = courbe([(x, -.50, .012), (x, -.2, .010), (x, .20, .010), (x, .36, .030), (x, .465, .110), (x, .485, .215), (x, .440, .282)], 6)
        p.loft([[(x + a, q.y - n.y * 0 + b * n.y, q.z + b * n.z) for a, b in ((-.011, -.013), (.011, -.013), (.011, .013), (-.011, .013))] for q, n in ((q, Vector((0, -(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).z, (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).y)).normalized()) for i, q in enumerate(P))], 'bois_clair', True, True)
        p.nappe(lambda u, v, x=x, P=P: (lambda q, n: (x + .010 * (1 - 2 * u), q.y - n.y * .0145, q.z - n.z * .0145))(P[int(v * 28)], Vector((0, -(P[min(int(v * 28) + 1, len(P) - 1)] - P[max(int(v * 28) - 1, 0)]).z, (P[min(int(v * 28) + 1, len(P) - 1)] - P[max(int(v * 28) - 1, 0)]).y)).normalized()), 1, 28, 'acier', ep=.0018)
        for y in (-.36, -.02, .28): p.boite((.024, .032, .205), (x, y, .118), 'bois_clair', .004, 1, 2)
        p.boite((.026, .80, .022), (x, -.06, .229), 'bois_clair', .004, 1, 1)
    for y in (-.36, -.02, .28): p.boite((.33, .030, .022), (0, y, .208), 'bois_clair', .004, 1, 0)
    for i in range(6): x = -.125 + .05 * i; p.boite((.036, .86, .013), (x, -.05, .2455), 'bois_clair', .003, 1, 1); p.vis([(x, y, .253) for y in (-.36, -.02, .28)], 'acier', .004, 'Z')
    p.cyl(.011, .335, (0, .440, .278), 'bois_clair', 12, 'X'); p.lisse([(-.10, .445, .285), (-.115, .47, .265), (-.05, .50, .18), (.04, .515, .19), (.115, .47, .262), (.10, .445, .285)], .0042, 'corde', 6, 4)


@fiche('traineau', 'Grand traîneau de portage', (.62, .92, 1.95), 24, 110, 'campagne', 'rare', ('toundra', 'haute'), 'vieux_bois', ['vieux_bois', 'bois_clair', 'rouge'], surface=True, plan=.345, conteneur=80)
def _(p, o):
    for k in (-1, 1):
        x = k * .265; P = courbe([(x, -.95, .016), (x, -.4, .014), (x, .35, .014), (x, .70, .05), (x, .90, .18), (x, .93, .36), (x, .80, .47)], 5)
        p.tube(P, .019, 'vieux_bois', 8); p.boite((.030, 1.32, .006), (x, -.29, .003), 'acier', .001)
        for y in (-.70, -.22, .26, .62): p.boite((.032, .040, .29 if y < .6 else .25), (x, y, .175 if y < .6 else .200), 'vieux_bois', .005, 1, 2)
        p.boite((.036, 1.50, .030), (x, -.10, .315), 'vieux_bois', .005, 1, 1)
        p.lisse([(x, -.80, .325), (x, -.90, .62), (x, -.945, .86), (x, -.945, .90)], .015, 'vieux_bois', 8, 5); p.tube([(x, -.70, .34), (x, -.895, .60)], .010, 'vieux_bois', 7)
        for y in (-.70, -.22, .26): p.lisse([(x + k * .018, y - .02, .30), (x + k * .022, y, .285), (x + k * .018, y + .02, .30), (x + k * .022, y, .325), (x + k * .018, y - .02, .30)], .0035, 'corde', 5, 3)
    p.cyl(.016, .56, (0, -.945, .895), 'vieux_bois', 12, 'X'); p.cyl(.013, .53, (0, -.878, .56), 'vieux_bois', 10, 'X'); p.cyl(.017, .55, (0, .80, .468), 'vieux_bois', 12, 'X')
    for y in (-.70, -.22, .26, .62): p.boite((.53, .036, .026), (0, y, .290), 'vieux_bois', .004, 1, 0)
    for i in range(7): x = -.234 + .078 * i; p.boite((.064, 1.46 - .03 * (i % 2), .016), (x, -.10, .338), 'vieux_bois', .003, 1, 1)
    p.lisse([(-.262, .915, .25), (-.12, .955, .21), (0, .965, .20), (.12, .955, .21), (.262, .915, .25)], .009, 'corde', 7, 5); p.tube(cercle(.03, (0, .972, .172), 14, 'xz'), .0045, 'acier', 6, ferme=True)
    for i in range(3): p.lisse([(-.26, -.50 + .35 * i, .332), (0, -.43 + .35 * i, .352), (.26, -.36 + .35 * i, .332)], .004, 'corde', 5, 4)


@fiche('poele_refuge', 'Poêle rond de refuge', (.42, 1.62, .46), 62, 160, 'campagne', 'peu commun', MONT, 'fonte', ['fonte', 'noir', 'vert'], chauffe=3, light=dict(color='#ff9a4a', power=1.4))
def _(p, o):
    for a in (45, 135, 225, 315): t = math.radians(a); c, s = cos(t), sin(t); p.lisse([(c * .140, s * .140, .118), (c * .165, s * .165, .085), (c * .160, s * .160, .035), (c * .180, s * .180, .006)], .013, 'fonte', 8, 4)
    # corps tourné ; la gueule est une embrasure rapportée, fermée par la porte
    p.tour([(0, .10), (.165, .10), (.175, .106), (.175, .128), (.160, .138), (.164, .20)], 'fonte', 36); p.tour([(.170, .54), (.158, .62), (.160, .628), (.186, .634), (.188, .650), (.178, .658), (.075, .660), (.070, .652), (0, .650)], 'fonte', 36)
    corps = lambda a, z: (lambda r: (r * cos(a), r * sin(a), z))(.164 + .012 * sin(pi * (z - .20) / .34 * .75))
    a0, a1 = math.radians(90 + 38), math.radians(90 - 38 + 360); p.nappe(lambda u, v: corps(a0 + (a1 - a0) * u, .20 + .34 * v), 30, 6, 'fonte', ep=.012)
    b0, b1 = math.radians(90 - 38), math.radians(90 + 38)
    for z0, z1 in ((.20, .245), (.50, .54)): p.nappe(lambda u, v: corps(b0 + (b1 - b0) * u, z0 + (z1 - z0) * v), 8, 1, 'fonte', ep=.012)
    p.tour([(0, .205), (.150, .205), (.150, .215), (0, .215)], 'fonte', 24)
    for i in range(5): y = -.08 + .04 * i; p.boite((.22, .012, .012), (0, y, .221), 'fonte', .002)
    for i, (x, y, z, a) in enumerate(((-.05, .02, .246, 20), (.05, .0, .246, -25), (.0, .02, .284, 80))):
        with p.en(T(x, y, z), R('Z', a), R('X', 90)): p.cyl(.026, .17, (0, 0, 0), 'braise_froide', 10, b=.004)
    q = o.mobile('porte', (-.112, .150, .372), 'Z', 115)
    q.nappe(lambda u, v: (lambda r, a: (r * cos(a), r * sin(a), .238 + .272 * v))(.186, b0 - .02 + (b1 - b0 + .04) * u), 10, 6, 'fonte', ep=.010)
    for z in (.29, .46): q.nappe(lambda u, v: (lambda r, a: (r * cos(a), r * sin(a), z - .010 + .020 * v))(.190, b0 + .05 + (b1 - b0 - .1) * u), 8, 1, 'fonte', ep=.004)
    q.lisse([(.075, .172, .375), (.080, .205, .375), (.075, .222, .372), (.045, .226, .365)], .0065, 'laiton', 7, 4); [q.cyl(.010, .035, (-.118, .150, z), 'fonte', 10) for z in (.29, .46)]
    p.tour([(0, .656), (.062, .656), (.064, .660), (.064, .664), (.056, .667), (0, .667)], 'fonte', 24); p.lisse([(-.02, 0, .666), (-.012, 0, .682), (.012, 0, .682), (.02, 0, .666)], .004, 'laiton', 6, 3)
    p.cyl(.056, .90, (0, -.115, 1.10), 'fonte', 24)
    with p.en(T(0, -.115, 0)): p.tour([(.055, .650), (.074, .652), (.070, .670), (.058, .678), (.055, .678)], 'fonte', 24); p.tour([(.056, 1.10), (.0605, 1.102), (.0605, 1.122), (.056, 1.124)], 'fonte', 24); p.tour([(.050, 1.548), (.058, 1.55), (.0605, 1.62), (.056, 1.62), (.053, 1.555)], 'fonte', 24)
    p.cyl(.003, .15, (0, -.115, .92), 'laiton', 6, 'X'); p.boule(.012, (.082, -.115, .92), 'laiton', 10, 7)
    for i in range(5):
        with p.en(T(0, 0, .169), R('Z', -24 + 12 * i)): p.boite((.014, .010, .034), (0, .160, 0), 'noir', .001)
    l = o.allume(); [l.boule(.030, (x, y, .30), 'braise', 8, 6, (1.3, .9, .6)) for x, y in ((-.05, .02), (.05, .0), (0, -.05))]
    for i in range(5):
        with l.en(T(0, 0, .169), R('Z', -24 + 12 * i)): l.boite((.010, .002, .029), (0, .1656, 0), 'lampe', 0)
    for x, y, h in ((-.045, .02, .10), (.04, .01, .12), (0, -.03, .14)):
        with l.en(T(x, y, .30)): l.tour([(0, 0), (.022, .015), (.026, .035), (.014, h * .7), (0, h)], 'flamme', 8); l.tour([(0, .004), (.012, .018), (.013, .035), (0, h * .6)], 'flamme_coeur', 6)


@fiche('seau_charbon', 'Seau à charbon et sa pelle', (.34, .42, .40), 7, 22, 'campagne', 'commun', MONT, 'noir', ['noir', 'fonte', 'olive'])
def _(p, o):
    n = 28; f = lambda r, z, k, y0=0: [(r * cos(t), y0 + r * sin(t) * 1.0 + (.055 * max(0, sin(t)) ** 3 * k), z + .07 * k * max(0, sin(t)) ** 2 + .045 * k * max(0, -sin(t)) ** 2) for t in (2 * pi * i / n for i in range(n))]
    p.loft([f(.090, .012, 0), f(.095, 0, 0), f(.105, 0, 0), f(.108, .008, 0), f(.128, .11, 0), f(.150, .215, 1), f(.153, .220, 1), f(.149, .219, 1), f(.125, .11, 0), f(.103, .016, 0)], 'noir', True, True)
    p.tube([(.1295 * cos(t), .1295 * sin(t), .112) for t in (2 * pi * i / n for i in range(n))], .003, 'noir', 5, ferme=True)
    for k in (-1, 1): p.cyl(.013, .012, (k * .147, 0, .200), 'acier', 12, 'X')
    p.lisse([(-.155, 0, .200), (-.150, -.02, .29), (-.09, -.03, .385), (0, -.032, .405), (.09, -.03, .385), (.150, -.02, .29), (.155, 0, .200)], .0042, 'acier', 7, 5); p.cyl(.011, .10, (0, -.032, .404), 'noyer', 12, 'X', b=.003)
    r = p.rnd
    for i in range(20):
        a, q, z = r.random() * 6.28, r.random() ** .5 * .102, .135 + r.random() * .045; s = r.uniform(.020, .032)
        with p.en(T(q * cos(a), q * sin(a), z), R('Z', r.random() * 180), R('X', r.random() * 90)): p.boite((s * 1.3, s, s * .9), (0, 0, 0), 'braise_froide', 0)
    p.tour([(0, .10), (.118, .10), (.121, .142), (0, .150)], 'braise_froide', 20)
    with p.en(T(.045, .03, .19), R('Z', 60), R('Y', 28)): p.nappe(lambda u, v: (.10 * v - .10, .045 * (1 - 2 * u), .022 * abs(1 - 2 * u) ** 3 + .010 * (1 - v)), 8, 4, 'acier', ep=.002); p.tube([(-.095, 0, .010), (-.13, 0, .022), (-.225, 0, .030)], .006, 'acier', 7); p.cyl(.010, .07, (-.215, 0, .029), 'noyer', 10, 'X', b=.002)


@fiche('piolet', 'Piolet de guide', (.29, .78, .035), .9, 45, 'voyageur', 'peu commun', MONT, 'bois_clair', ['bois_clair', 'noyer'])
def _(p, o):
    p.loft([[(.0145 * k * cos(t), .0105 * k * sin(t), z) for t in (2 * pi * j / 14 for j in range(14))] for z, k in ((.055, .85), (.075, 1), (.40, 1.08), (.70, 1), (.735, 1))], 'bois_clair', True, True)
    p.tour([(0, 0), (.0035, .012), (.0068, .055), (.0125, .058), (.0135, .10), (.0120, .102), (0, .102)], 'acier', 12)
    with p.en(T(0, -.0085, 0), XZ): p.plaque([(-x, z) for x, z in ((-.020, .725), (-.020, .775), (.05, .778), (.115, .765), (.158, .728), (.150, .722), (.10, .738), (.045, .742), (.020, .725))], .017, 'acier', .003, 1)
    p.loft([[(-.018, y, z) for y, z in ((-.009, .735), (.009, .735), (.009, .772), (-.009, .772))], [(-.060, y, z) for y, z in ((-.012, .740), (.012, .740), (.012, .768), (-.012, .768))], [(-.115, y, z) for y, z in ((-.034, .738), (.034, .738), (.034, .742), (-.034, .742))]][::-1], 'acier', True, True)
    for i in range(5): x = .070 + .014 * i; p.boite((.004, .018, .010), (x, 0, .7395 - .0009 * i * i), 'acier', .001)
    p.lisse([(0, .011, .66), (.035, .013, .60), (.040, .010, .47), (.018, .012, .42), (-.018, .012, .43), (-.034, .010, .52), (0, .012, .655)], .0045, 'orange_tissu', 6, 4); p.tour([(.0150, .652), (.0185, .654), (.0185, .672), (.0150, .674)], 'cuir', 14)


@fiche('corde_montagne', 'Corde de cordée', (.30, .52, .14), 3.2, 38, 'voyageur', 'commun', MONT + ('canyon', 'falaises'), 'orange_tissu', ['orange_tissu', 'velours_vert', 'rideau', 'corde'], wall=True, lot=True)
def _(p, o):
    r = p.rnd; q = [(x, z) for x, z in ((0, .47), (.07, .455), (.115, .36), (.125, .24), (.110, .12), (.055, .035), (0, .015), (-.055, .035), (-.110, .12), (-.125, .24), (-.115, .36), (-.07, .455))]
    for i in range(9):
        s, y = .86 + .018 * (i % 5) + r.uniform(-.01, .01), .012 + .0105 * i; dx = r.uniform(-.008, .008); p.lisse([(x * s + dx, y + .004 * sin(j * 2.1 + i), .475 + (z - .475) * (s + .10)) for j, (x, z) in enumerate(q)], .0062, 'orange_tissu', 7, 3, ferme=True)
    for k in range(6): z = .345 + .0125 * k; p.tube([(.0 + .1 * 0 + (.135) * cos(t) * 1.0, .054 + .064 * sin(t), z + .003 * sin(t)) for t in (2 * pi * j / 20 for j in range(20))], .0062, 'orange_tissu', 7, ferme=True)
    p.lisse([(.02, .05, .47), (.012, .055, .50), (0, .055, .515), (-.012, .055, .50), (-.02, .05, .47)], .0062, 'orange_tissu', 7, 4)
    with p.en(T(.02, .118, .30)): p.lisse([(0, 0, .055), (.022, 0, .045), (.026, 0, -.025), (0, 0, -.048), (-.020, 0, -.030), (-.018, 0, .040)], .0048, 'alu', 8, 4, ferme=True); p.cyl(.0062, .03, (.025, 0, .012), 'alu', 10)


@fiche('crampons', 'Paire de crampons', (.24, .09, .30), 1.1, 40, 'voyageur', 'peu commun', ('haute', 'toundra'), 'acier', ['acier', 'orange'], lot=True)
def _(p, o):
    for k in (-1, 1):
        with p.en(T(k * .065, 0, 0), R('Z', k * -4)):
            c = [(.042, .10), (.040, .02), (.030, -.05), (.032, -.12), (0, -.138), (-.032, -.12), (-.030, -.05), (-.040, .02), (-.042, .10), (0, .13)]
            p.tube([(x, y, .038) for x, y in courbe(c, 3, True) and [(q[0], q[1]) for q in courbe([(a, b, 0) for a, b in c], 3, True)]], .0042, 'acier', 6, ferme=True); [p.boite((2 * w, .014, .004), (0, y, .038), 'acier', .001) for w, y in ((.040, .08), (.036, 0), (.031, -.09))]
            for x, y in ((.042, .10), (.041, .035), (.032, -.045), (.032, -.115), (-.032, -.115), (-.032, -.045), (-.041, .035), (-.042, .10)): p.loft([[(x + a * s, y + b * s, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, s in ((0, .0008), (.040, .006))], 'acier', True, True)
            for x in (-.022, .022): p.loft([[(x + a, .125, .038 + b) for a, b in ((-.005, .004), (.005, .004), (.005, -.004), (-.005, -.004))], [(x + a * .2, .160, .022 + b * .2) for a, b in ((-.005, .004), (.005, .004), (.005, -.004), (-.005, -.004))]], 'acier', True, True)
            p.lisse([(-.041, .08, .040), (-.046, .075, .070), (-.03, .06, .086), (.03, .06, .086), (.046, .075, .070), (.041, .08, .040)], .0048, 'cuir', 6, 4); p.lisse([(-.032, -.10, .040), (-.038, -.09, .072), (-.02, -.07, .084), (.02, -.07, .084), (.038, -.09, .072), (.032, -.10, .040)], .0048, 'cuir', 6, 4); p.boite((.018, .012, .014), (.030, .061, .085), 'acier', .002)
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    for k in (-1, 1):
        q.tube([(k * .065 + x, y, .038) for x, y in ((.042, .10), (.030, -.05), (.025, -.13), (-.025, -.13), (-.030, -.05), (-.042, .10), (0, .13))], .009, 'acier', 3, ferme=True); q.boite((.085, .016, .045), (k * .065, .07, .062), 'cuir', 0); q.boite((.070, .016, .045), (k * .065, -.08, .062), 'cuir', 0)


def chaussure(p, m='cuir', tige=.12, sem='caoutchouc', n=22):
    """Chaussure lacée pointe vers +Y, posée en z = 0, longueur 0,29."""
    f = lambda z, l0, l1, w, k=2.4: [(w * (abs(cos(t)) ** (2 / k)) * (1 if cos(t) > 0 else -1), (l0 + l1) / 2 + (l1 - l0) / 2 * (abs(sin(t)) ** (2 / k)) * (1 if sin(t) > 0 else -1), z) for t in (2 * pi * i / n for i in range(n))]
    p.loft([f(0, -.135, .145, .044), f(.004, -.140, .150, .048), f(.026, -.140, .150, .048), f(.028, -.137, .147, .045)], sem, True, True)
    p.loft([f(.026, -.134, .143, .042), f(.050, -.134, .142, .044), f(.075, -.130, .120, .043), f(.095, -.126, .070, .040), f(.120, -.122, .030, .038), f(.120 + tige * .55, -.118, .012, .038), f(.120 + tige, -.122, .014, .041), f(.123 + tige, -.119, .010, .038), f(.10 + tige, -.113, .002, .033), f(.10, -.10, .02, .028)], m, False, True)
    p.tube(f(.120 + tige, -.124, .016, .043), .006, 'ras', 6, ferme=True)
    for i in range(6):
        t = i / 5; y, z = .098 - .075 * min(1, t * 1.7), .083 + .045 * min(1, t * 1.7) + max(0, t - .55) * tige * 1.4; w = .021; p.lisse([(-w, y - .006, z - .006), (-w * .4, y + .004, z + .004), (w * .4, y + .004, z + .004), (w, y - .006, z - .006)], .0024, 'corde', 5, 3); [p.boule(.0038, (k * w, y - .005, z - .004), 'laiton', 8, 5) for k in (-1, 1)]


@fiche('chaussures_montagne', 'Chaussures de montagne', (.23, .25, .31), 2.4, 48, 'voyageur', 'commun', MONT + ('canyon', 'volcan'), 'cuir', ['cuir', 'noir', 'skai'], lot=True)
def _(p, o):
    with p.en(T(-.058, 0, 0), R('Z', 5)): chaussure(p)
    with p.en(T(.058, .008, 0), R('Z', -7)): chaussure(p)


@fiche('batons_ski', 'Bâtons de ski en bambou', (.24, 1.20, .16), .7, 18, 'voyageur', 'commun', MONT, 'bois_clair', ['bois_clair', 'noir', 'rouge'], wall=True)
def _(p, o):
    for k in (-1, 1):
        with p.en(T(k * .045, .055 + .012 * k, 0), R('Y', k * -2.2)):
            p.tube([(0, 0, .055), (0, 0, 1.06)], .0072, 'bois_clair', 10); [p.tour([(.0070, z - .004), (.0088, z), (.0070, z + .004)], 'bois_clair', 10) for z in (.25, .47, .68, .88)]
            p.tour([(0, 0), (.0025, .006), (.0055, .06), (.009, .062), (.009, .085), (0, .085)], 'acier', 10); p.tube(cercle(.055, (0, 0, .105), 20), .0042, 'bois_clair', 6, ferme=True); [p.tube([(.055 * cos(a), .055 * sin(a), .105), (0, 0, .110)], .0022, 'cuir', 5) for a in (.4, 1.97, 3.54, 5.11)]
            p.tour([(0, 1.05), (.0125, 1.05), (.0135, 1.06), (.0120, 1.10), (.0135, 1.15), (.0150, 1.175), (.010, 1.186), (0, 1.187)], 'cuir', 14); p.lisse([(0, .010, 1.172), (.012, .038, 1.13), (.010, .042, 1.02), (-.006, .040, .99), (-.014, .036, 1.04), (0, .012, 1.168)], .0035, 'cuir', 5, 4)
    p.boite((.17, .020, .040), (0, .010, 1.00), 'noyer', .004, 1, 0); [p.boite((.013, .055, .013), (x, .045, 1.000), 'noyer', .003, 1, 1) for x in (-.020, .055, -.073)]
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    for k in (-1, 1):
        with q.en(T(k * .045, .055 + .012 * k, 0), R('Y', k * -2.2)): q.tube([(0, 0, 0), (0, 0, 1.06)], .011, 'bois_clair', 4); q.cyl(.055, .012, (0, 0, .105), 'bois_clair', 8); q.cyl(.017, .135, (0, 0, 1.118), 'cuir', 5)
    q.boite((.17, .020, .040), (0, .010, 1.00), 'noyer', 0)


@fiche('patins_glace', 'Patins à glace blancs', (.24, .29, .31), 1.9, 36, 'voyageur', 'peu commun', MONT, 'cuir_blanc', ['cuir_blanc', 'noir', 'cuir'], lot=True)
def _(p, o):
    for k, y, a in ((-1, 0, 4), (1, .012, -6)):
        with p.en(T(k * .060, y, 0), R('Z', a)):
            with p.en(T(0, 0, .052)): chaussure(p, 'cuir_blanc', .115, 'cuir')
            with p.en(T(-.0015, 0, 0), YZ): p.plaque([(-.150, .004), (-.140, 0), (.12, 0), (.150, .010), (.158, .026), (.150, .030), (.130, .020), (-.145, .020)], .003, 'inox', 0, 1)
            for y0, w in ((-.095, .050), (.085, .060)): p.loft([[(a * w * .55, y0 + b * w * .5, .053) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(a * .004, y0 + b * w * .42, .018) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]][::-1], 'inox', True, True)


@fiche('pelle_neige', 'Pelle à neige', (.46, 1.42, .16), 2.1, 20, 'campagne', 'commun', MONT, 'bois_clair', ['bois_clair', 'rouge', 'bleu', 'alu'], wall=True)
def _(p, o):
    p.nappe(lambda u, v: (.225 * (1 - 2 * u) * (1 - .06 * v), .035 + .07 * (1 - v) ** 1.6 - .018 * (1 - (1 - 2 * u) ** 2), .008 + .40 * v), 12, 8, 'bois_clair', ep=.007); p.boite((.462, .010, .030), (0, .100, .015), 'acier', .002)
    p.tube([(0, .036, .16), (0, .034, .30), (0, .034, .44), (0, .034, 1.30)], [.007, .014, .0155, .0145], 'noyer', 12); p.boite((.42, .018, .030), (0, .030, .392), 'noyer', .004, 1, 0); p.vis([(x, .040, .392) for x in (-.17, 0, .17)], 'acier', .006, 'Y', .004)
    with p.en(T(0, .034, 0)): p.tour([(.0150, 1.28), (.018, 1.282), (.018, 1.32), (0, 1.322)], 'acier', 14); p.lisse([(0, 0, 1.31), (-.045, 0, 1.335), (-.055, 0, 1.40)], .0055, 'acier', 7, 4); p.lisse([(0, 0, 1.31), (.045, 0, 1.335), (.055, 0, 1.40)], .0055, 'acier', 7, 4); p.cyl(.0145, .125, (0, 0, 1.402), 'noyer', 14, 'X', b=.004)


def moufle(p, m='laine', dos='laine_blanche'):
    """Moufle pendue pouce à droite, bord en haut à z = 0, ouverture vers le haut."""
    n = 16; e = lambda z, w, d, x=0: [(x + w * cos(t), d * sin(t), z) for t in (2 * pi * i / n for i in range(n))]
    p.loft([e(-.225, .004, .003), e(-.218, .028, .012), e(-.195, .042, .018), e(-.14, .047, .021), e(-.08, .041, .021), e(-.065, .036, .020)], m, True); p.loft([e(-.066, .038, .022), e(-.055, .042, .025), e(-.005, .044, .027), e(0, .041, .024), e(-.004, .037, .020), e(-.05, .033, .016)], dos, False, True)
    p.lisse([(.028, 0, -.098), (.052, 0, -.105), (.064, 0, -.135), (.062, 0, -.162)], .0155, m, 10, 4); p.boule(.0152, (.062, 0, -.163), m, 10, 7)


@fiche('sechoir_moufles', 'Séchoir à moufles', (.62, .40, .16), 1.6, 26, 'campagne', 'commun', MONT, 'orange_tissu', LAINES, wall=True)
def _(p, o):
    p.facade(.60, .085, .018, (0, .009, .345), 'noyer', .012, .003)
    for x in (-.24, -.12, 0, .12, .24): p.cyl(.0065, .10, (x, .066, .345), 'bois_clair', 10, 'Y', b=.002); p.boule(.0095, (x, .117, .345), 'bois_clair', 10, 7)
    p.vis([(-.28, .018, .345), (.28, .018, .345)], 'laiton', .006)
    for i, (x, a) in enumerate(((-.24, 3), (-.12, -4))):
        with p.en(T(x, .090, .323), R('Y', a)): moufle(p, 'orange_tissu'); p.lisse([(-.010, 0, -.004), (-.008, 0, .022), (0, 0, .031), (.008, 0, .022), (.010, 0, -.004), (0, .024, -.010)], .0024, 'corde', 5, 3, ferme=True)
    # bonnet à pompon enfilé sur une patère, écharpe sur les deux dernières
    with p.en(T(0, .082, .250)): p.tour([(.082, 0), (.090, .004), (.091, .048), (.086, .052)], 'laine_blanche', 24); p.tour([(.086, .050), (.084, .085), (.062, .125), (.030, .145), (0, .150)], 'orange_tissu', 24); p.boule(.030, (0, 0, .165), 'laine_blanche', 12, 9); p.tour([(0, .10), (.075, .06), (.082, 0)], 'orange_tissu', 20)
    p.nappe(lambda u, v: ((lambda t: (.102 + .156 * t, .058 + .052 * v, .3535 - .035 * sin(pi * t)))(u)), 12, 5, 'orange_tissu', ep=.008)
    for x, l in ((.262, .25), (.098, .19)): p.nappe(lambda u, v: (x + .004 * sin(v * 5) + (.012 if x > .2 else -.012) * min(1, v * 8) * .6, .058 + .052 * u, .354 - l * v), 5, 10, 'orange_tissu', ep=.008); [p.tube([(x + (.007 if x > .2 else -.007), .060 + .008 * i, .356 - l), (x + (.007 if x > .2 else -.007), .060 + .008 * i, .330 - l)], .0022, 'laine_blanche', 4) for i in range(7)]


@fiche('caquelon', 'Caquelon à fondue', (.34, .27, .30), 3.4, 42, 'campagne', 'peu commun', MONT, 'rouge', ['rouge', 'orange', 'vert', 'creme'], light=dict(color='#ffb060', power=.4))
def _(p, o):
    p.dalle(.30, .30, .014, (0, 0, 0), 'noyer', .15, .003)
    for a in (90, 210, 330): t = math.radians(a); p.lisse([(.082 * cos(t), .082 * sin(t), .014), (.092 * cos(t), .092 * sin(t), .06), (.086 * cos(t), .086 * sin(t), .108), (.070 * cos(t), .070 * sin(t), .112)], .0048, 'fonte', 7, 4)
    p.tube(cercle(.086, (0, 0, .106), 28), .0048, 'fonte', 7, ferme=True); p.tube(cercle(.0835, (0, 0, .018), 28), .0042, 'fonte', 6, ferme=True)
    p.tour([(0, .014), (.036, .014), (.038, .018), (.038, .048), (.030, .056), (.018, .058), (.018, .066), (.014, .066), (0, .060)], 'laiton', 24); p.lisse([(.037, 0, .035), (.075, .03, .035), (.112, .045, .036)], .0032, 'laiton', 6, 4); p.boule(.008, (.116, .047, .036), 'noyer', 10, 7)
    p.tour([(0, .108), (.080, .108), (.096, .116), (.106, .145), (.110, .195), (.113, .200), (.110, .203), (.105, .198), (.101, .150), (.090, .122), (0, .120)], 'rouge', 36); p.tour([(0, .166), (.1032, .166), (.1035, .1675), (.05, .1695), (0, .170)], 'cire', 30)
    p.lisse([(.104, 0, .180), (.135, 0, .184), (.182, 0, .196)], .0105, 'rouge', 10, 4)
    r = p.rnd
    for i, (a, m) in enumerate(((60, 'rouge'), (115, 'bleu'), (175, 'ocre'), (250, 'vert'))):
        t = math.radians(a); d = Vector((cos(t), sin(t), 0)); a0, b0 = d * .040 + Vector((0, 0, .160)), d * .150 + Vector((0, 0, .262)); p.tube([a0, a0.lerp(b0, .62)], .0022, 'inox', 6); p.tube([a0.lerp(b0, .60), b0], .0058, 'noyer', 8); p.boule(.0066, b0, m, 8, 6)
    for i in range(6): t = .3 + i * 1.05; q = .131; p.boite((.024, .022, .018), (q * cos(t), q * sin(t), .0225), 'pain', .004, 2) if abs(t - .35) > .2 else None
    l = o.allume(); l.tour([(0, .064), (.012, .070), (.014, .080), (.006, .096), (0, .104)], 'gaz', 10)


@fiche('cloche_vache', 'Cloche d’alpage', (.22, .40, .16), 3.6, 55, 'campagne', 'peu commun', ('haute', 'montagne'), 'laiton', ['laiton', 'cuivre', 'fonte'], wall=True)
def _(p, o):
    n = 28; e = lambda z, w, d: [(w * cos(t), .078 + d * sin(t), z) for t in (2 * pi * i / n for i in range(n))]
    p.loft([e(.010, .084, .066), e(0, .094, .073), e(.003, .098, .076), e(.012, .095, .074), e(.05, .088, .068), e(.11, .083, .063), e(.155, .072, .055), e(.180, .048, .036), e(.186, .016, .012)], 'laiton', False, True); p.loft([e(.172, .02, .014), e(.15, .064, .047), e(.05, .081, .061), e(.010, .084, .066)], 'laiton', True, False)
    [p.tube(e(z, w, d), .0022, 'laiton', 5, ferme=True) for z, w, d in ((.040, .0905, .0700), (.118, .0825, .0625))]
    p.lisse([(-.032, .078, .176), (-.034, .078, .215), (0, .078, .226), (.034, .078, .215), (.032, .078, .176)], .008, 'laiton', 9, 4); p.tube([(0, .078, .178), (0, .078, .045)], .0045, 'fonte', 7); p.boule(.017, (0, .078, .032), 'fonte', 12, 8)
    # courroie brodée passée dans l'anse et pendue à un clou
    f = lambda u: (lambda t: (.062 * cos(t) * (1 - .10 * sin(t)), .078 - .040 * max(0, sin(t)) ** 1.5 * 0, .300 + .092 * sin(t)))(2 * pi * u - pi / 2)
    p.nappe(lambda u, v: (f(u)[0], .055 + .046 * v, f(u)[2]), 28, 2, 'cuir', ep=.006)
    p.cyl(.007, .105, (0, .0525, .3835), 'fonte', 10, 'Y', b=.002)


@fiche('panneau_sentier', 'Poteau de sentier', (.62, 2.05, .16), 19, 46, 'route', 'commun', MONT + ('foret', 'falaises', 'canyon'), 'ocre', ['ocre', 'blanc', 'rouge', 'vert'], lot=False)
def _(p, o):
    p.tour([(0, 0), (.055, 0), (.055, .006), (.052, 1.98), (.040, 2.02), (0, 2.045)], 'vieux_bois', 16); [p.tour([(.0525, z), (.0555, z + .002), (.0555, z + h - .002), (.0525, z + h)], m, 16) for z, h, m in ((1.13, .045, 'blanc'), (1.18, .045, 'rouge'))]
    for i, (z, k, L, a) in enumerate(((1.80, 1, .40, 0), (1.62, -1, .44, 0), (1.44, 1, .34, 0))):
        F = [(-.10, -.062), (L - .07, -.062), (L, 0), (L - .07, .062), (-.10, .062)]
        with p.en(T(0, .052, z), XZ): p.plaque([(-x * k, y) for x, y in F][::(-1 if k > 0 else 1)], .018, 'ocre', .003, 1)
        with p.en(T(0, .0702, z)):
            for j, (w, dz, h) in enumerate(((.20, .022, .020), (.13, -.022, .014))): p.boite((w, .0016, h), (k * (.02 + w / 2 - .04), 0, dz), 'noir', 0)
            p.boite((.020, .0016, .05), (k * (L - .095), 0, 0), 'rouge', 0); p.boite((.020, .0017, .05), (k * (L - .115), 0, 0), 'blanc', 0)
        p.vis([(-.028, .070, z), (.028, .070, z)], 'acier', .007, 'Y', .005)
    r = p.rnd
    for i in range(9): t = i * .698; q = .072 + r.uniform(-.004, .006); p.boule(r.uniform(.032, .046), (q * cos(t), q * sin(t), .022), 'pierre', 9, 6, (1.2, 1, .8))


@fiche('jalon_neige', 'Jalon de déneigement', (.20, 2.10, .20), 4, 12, 'route', 'commun', MONT, 'rouge', ['rouge', 'orange', 'bleu'])
def _(p, o):
    p.tour([(0, 0), (.098, 0), (.100, .004), (.096, .030), (.034, .060), (.032, .12), (.024, .124), (0, .124)], 'fonte', 20)
    for i in range(8): z = .12 + .24 * i; p.cyl(.0205, .2402, (0, 0, z + .12), 'rouge' if i % 2 else 'blanc', 14)
    p.tour([(.0205, 2.03), (.023, 2.034), (.022, 2.08), (0, 2.094)], 'noir', 14); [p.tour([(.0206, z), (.0216, z + .001), (.0216, z + .049), (.0206, z + .05)], 'optique', 14) for z in (1.70, 1.94)]
    q = o.lointain()
    q.cyl(.085, .05, (0, 0, .025), 'fonte', 6)
    for i in range(8): z = .12 + .24 * i; q.cyl(.028, .24, (0, 0, z + .12), 'rouge' if i % 2 else 'blanc', 4)


@fiche('bonhomme_neige', 'Bonhomme de neige', (1.10, 1.66, .74), 95, 5, 'animaux', 'peu commun', MONT, 'orange_tissu', LAINES)
def _(p, o):
    g = p.rnd; ph = [g.random() * 6 for _ in range(6)]; bos = lambda d: 1 + .025 * sin(5 * d.x + ph[0]) * sin(4 * d.y + ph[1]) + .02 * sin(7 * d.z + ph[2] + 3 * d.x)
    for r, z, e in ((.36, .30, .90), (.265, .800, .94), (.185, 1.195, 1)):
        n, m = (24, 16); f = lambda u, v: (lambda d: (r * d.x * bos(d), r * d.y * bos(d), max(0, z + r * e * d.z * bos(d))))(Vector((cos(2 * pi * u) * sin(pi * (1 - v) * .9999 + 1e-4), sin(2 * pi * u) * sin(pi * (1 - v) * .9999 + 1e-4), cos(pi * (1 - v))))); p.nappe(f, n, m, 'neige')
    for k in (-1, 1): p.boule(.020, (k * .062, .165, 1.235), 'braise_froide', 9, 6); p.lisse([(k * .22, 0, .86), (k * .36, .02, .96), (k * .45, .03, 1.09), (k * .53, .02, 1.17)], [.014 - .0004 * i for i in range(13)], 'vieux_bois', 7, 4); p.tube([(k * .44, .03, 1.075), (k * .47, .06, 1.17)], [.008, .004], 'vieux_bois', 6); p.tube([(k * .45, .03, 1.09), (k * .545, .035, 1.10)], [.008, .004], 'vieux_bois', 6)
    with p.en(T(0, .170, 1.185), R('X', -98)): p.tour([(0, -.02), (.021, 0), (.018, .06), (.010, .12), (0, .165)], 'orange', 12); [p.tube(cercle(q, (0, 0, z), 12), .0012, 'orange', 3, ferme=True) for q, z in ((.0195, .035), (.0165, .075), (.0125, .105))]
    for i in range(5): t = math.radians(-32 + 16 * i); p.boule(.011, (.115 * sin(t), .152, 1.120 - .030 * cos(t) + .0), 'braise_froide', 8, 5)
    for z in (.72, .82, .92): p.boule(.019, (0, .262 * (1 - ((z - .80) / .26) ** 2 * .5) - .004, z), 'braise_froide', 9, 6)
    # écharpe et chapeau cabossé
    p.tube([(.168 * cos(t), .160 * sin(t) + .005, 1.035 + .012 * sin(2 * t)) for t in (2 * pi * i / 24 for i in range(24))], .036, 'orange_tissu', 10, ferme=True); p.nappe(lambda u, v: (.075 + .075 * u + .01 * sin(4 * v), .175 + .070 * v ** .5 - .02 * (u - .5) ** 2 + .012 * sin(v * 6), 1.045 - .34 * v), 5, 12, 'orange_tissu', ep=.014); [p.tube([(.082 + .013 * i, .238, .720), (.082 + .013 * i, .243, .665)], .004, 'orange_tissu', 4) for i in range(6)]
    with p.en(T(.01, -.01, 1.345), R('Y', 6), R('X', 5)): p.tour([(0, 0), (.175, 0), (.200, .006), (.203, .012), (.198, .014), (.130, .012), (.124, .02), (.116, .10), (.122, .205), (.118, .216), (.06, .206), (0, .204)], 'noir', 28); p.tour([(.1262, .014), (.1315, .018), (.1290, .052), (.1210, .056)], 'orange_tissu', 28)


@fiche('peau_mouton', 'Peau de mouton', (.78, .06, 1.10), 1.8, 40, 'campagne', 'peu commun', MONT + ('steppe', 'bocage'), 'laine_blanche', ['laine_blanche', 'laine', 'maille'])
def _(p, o):
    n = 60
    def bord(t):
        a = (t + pi) % (2 * pi) - pi; r = .40 + .13 * abs(sin(a)) ** 1.5; pat = sum(.13 * math.exp(-((((a - c + pi) % (2 * pi)) - pi) / .20) ** 2) for c in (.72, pi - .72, pi + .80, -.80)); tete = .06 * math.exp(-((((a - pi / 2 + pi) % (2 * pi)) - pi) / .22) ** 2); return r + pat * .8 + tete
    ph = [p.rnd.random() * 6 for _ in range(3)]
    def f(u, v):
        t = 2 * pi * u; r = bord(t) * (1 - v) * (1 + .012 * sin(23 * t + ph[0])); x, y = r * cos(t) * .86, r * sin(t); e = min(1, (v) * 6) ** .5; return (x, y, .006 + .032 * e + .009 * e * sin(38 * x + ph[1]) * sin(34 * y + ph[2]) + .006 * e * sin(71 * x) * sin(67 * y))
    # toison : mèches serrées, irrégulières, plus courtes au bord
    boucle = lambda x, y: abs(sin(31 * x + 2.2 * sin(9 * y) + ph[1]) * sin(29 * y + 2.0 * sin(8 * x) + ph[2])) ** .6
    def toison(u, v): q = f(u, min(v, .97)); e = min(1, v * 5); return (q[0] + .006 * sin(57 * q[1]) * e, q[1] + .006 * sin(61 * q[0]) * e, .006 + e * (.020 + .030 * boucle(q[0], q[1])))
    p.nappe(toison, 72, 26, 'laine_blanche'); p.nappe(lambda u, v: (lambda q: (q[0], q[1], .001))(f(1 - u, v * .98)), n, 2, 'cuir'); p.nappe(lambda u, v: (lambda q: (q[0], q[1], .001 + v * (q[2] - .001)))(toison(u, 0)), 72, 1, 'laine_blanche')


construit('hiver', 'Hiver et montagne')
