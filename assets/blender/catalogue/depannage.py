"""Famille dépannage : ce qu’on sort du coffre quand la route s’arrête."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

PEINT = ['rouge', 'bleu', 'vert', 'ocre', 'orange', 'noir']
LIEUX = ('plaine', 'canyon', 'steppe', 'dunes')


def fourche(p, M_, l=.18, m='chrome'):
    """Clé plate : tige, fourche et œil."""
    with p.en(M_):
        p.boite((l * .74, .010, .004), (0, 0, 0), m, .0015, 2, 0); p.tube(cercle(.0085, (l * .42, 0, 0), 14), .0032, m, 7, ferme=True); a0 = -l * .40
        p.tube([(a0 + .0105 * cos(a) - .004, .0105 * sin(a), 0) for a in (math.radians(-130 + 260 * i / 12) for i in range(13))], .0036, m, 7)


def crocodile(p, M_, m='rouge'):
    with p.en(M_):
        for k in (-1, 1): p.lisse([(-.045, 0, k * .016), (-.01, 0, k * .008), (.020, 0, k * .009), (.045, 0, k * .002)], [.0055] * 6 + [.004] * 5 + [.0028] * 5, m, 6, 5)
        p.cyl(.007, .014, (-.004, 0, 0), 'acier', 10, 'Y'); p.boite((.030, .008, .012), (.012, 0, 0), 'cuivre', .002)


def mallette(p, o, w, d, h, m, e=.004, angle=104):
    """Coffret à couvercle : coque, charnières, loquets et poignée devant."""
    cuve(p, w, d, h * .62, (0, 0, .004), m, e, .001); [p.boite((.03, .022, .004), (a * w * .38, b * d * .36, .002), 'caoutchouc', .001) for a in (-1, 1) for b in (-1, 1)]; z = .004 + h * .62
    q = o.mobile('couvercle', (0, -d / 2 - .002, z), 'X', angle); cloche(q, w, d, h * .38, (0, 0, z), m, e, .001); [q.boite((w * .86, .010, .003), (0, k * d * .24, z + h * .38), m, .001, 1, 0) for k in (-1, 1)]
    for k in (-1, 1): p.cyl(.004, .035, (k * w * .32, -d / 2 - .002, z), 'acier', 8, 'X'); p.boite((.022, .004, .018), (k * w * .30, d / 2 + .0015, z - .012), 'acier', .001); q.boite((.018, .005, .024), (k * w * .30, d / 2 + .0020, z + .010), 'chrome', .001)
    p.lisse([(-.045, d / 2 - .001, z - .022), (-.042, d / 2 + .020, z - .024), (0, d / 2 + .024, z - .024), (.042, d / 2 + .020, z - .024), (.045, d / 2 - .001, z - .022)], .0048, 'noir', 8, 4); return q, z


@fiche('cle_croix', 'Clé en croix', (.36, .03, .36), 1.6, 16, 'route', 'commun', (), 'acier', ['acier', 'noir', 'rouge'])
def _(p, o):
    for a in (0, 90):
        with p.en(T(0, 0, .015), R('Z', a)):
            p.cyl(.0082, .30, (0, 0, 0), 'acier', 14, 'X')
            for k in (-1, 1):
                with p.en(R('Y', 90 * k)): p.tour([(0, .135), (.0085, .135), (.0145, .146), (.0148, .178), (.0135, .180), (.0098, .180), (.0098, .160), (0, .160)], 'acier', 18)
    p.boule(.0145, (0, 0, .015), 'acier', 14, 9, (1, 1, .85))


@fiche('coffret_douilles', 'Coffret de douilles', (.36, .08, .24), 3.2, 46, 'atelier', 'peu commun', (), 'bleu', PEINT, conteneur=4, verbe=('Ouvrir le coffret', 'Fermer le coffret'))
def _(p, o):
    mallette(p, o, .36, .22, .072, 'bleu'); c = o.contenu('douilles')
    for i in range(10):
        r = .007 + .0008 * i
        with c.en(T(-.150 + .0325 * i, .062, .009)): c.tour([(0, 0), (r, 0), (r, .026), (r * .78, .026), (r * .78, .012), (0, .012)], 'chrome', 14)
    with c.en(T(-.03, .005, .018)): c.boite((.17, .014, .010), (0, 0, 0), 'chrome', .003, 2, 0); c.cyl(.017, .016, (.095, 0, 0), 'chrome', 18, b=.002); c.cyl(.0095, .07, (-.110, 0, 0), 'rouge', 12, 'X', b=.002)
    [fourche(c, T(.02 * i - .02, -.045 - .018 * i, .012) @ R('Z', 2 * i), .19 - .02 * i) for i in range(3)]
    q = o.lointain(); q.boite((.36, .22, .072), (0, 0, .040), 'bleu', 0); [q.boite((.022, .008, .034), (k * .108, .111, .052), 'chrome', 0) for k in (-1, 1)]; q.boite((.09, .010, .010), (0, .132, .025), 'noir', 0); [q.boite((.010, .024, .010), (k * .042, .120, .025), 'noir', 0) for k in (-1, 1)]


@fiche('manometre_pneu', 'Contrôleur de pression', (.09, .05, .26), .35, 18, 'route', 'commun', (), 'noir', ['noir', 'rouge', 'laiton'])
def _(p, o):
    p.cyl(.040, .024, (0, .085, .018), 'laiton', 36, b=.003); p.cyl(.042, .012, (0, .085, .017), 'noir', 36, b=.002); p.disque(.036, (0, .085, .0303), 'barometre', 'imprime', 32, 'Z')
    with p.en(T(0, .085, .0312), R('Z', 38)): p.boite((.0022, .030, .0008), (0, .010, 0), 'rouge', 0)
    p.cyl(.0032, .0022, (0, .085, .0315), 'laiton', 10); p.lisse([(0, .046, .017), (0, .02, .015), (.006, -.03, .009), (-.004, -.09, .009), (.002, -.128, .010)], .0062, 'caoutchouc', 10, 6)
    with p.en(T(.002, -.128, .010), R('X', 90)): p.tour([(0, -.006), (.009, -.004), (.010, .010), (.008, .022), (.0095, .026), (.0095, .034), (.006, .036), (0, .036)], 'laiton', 16)
    p.cyl(.0055, .014, (.022, .122, .018), 'laiton', 12, 'Y'); p.cyl(.004, .010, (.036, .110, .018), 'laiton', 10, 'X')


@fiche('pompe_pied', 'Pompe à pied', (.17, .22, .32), 1.9, 28, 'route', 'commun', (), 'rouge', PEINT, anim='pedale', verbe=('Appuyer', 'Relâcher'), sans_volume=True)
def _(p, o):
    for k in (-1, 1): p.boite((.012, .29, .012), (k * .055, 0, .006), 'noir', .002, 1, 1); p.boite((.004, .050, .042), (k * .030, -.115, .032), 'rouge', .001)
    for y in (-.135, 0, .135): p.boite((.122, .016, .010), (0, y, .010), 'rouge', .002, 1, 0)
    for y in (-.13, .13): p.boite((.140, .020, .007), (0, y, .0035), 'caoutchouc', .002)
    p.cyl(.006, .076, (0, -.115, .042), 'acier', 10, 'X')
    with p.en(T(0, .118, .034), R('X', 58)): p.tour([(0, 0), (.021, 0), (.023, .004), (.023, .120), (.020, .126), (.007, .127), (0, .127)], 'chrome', 24)
    p.boite((.046, .024, .030), (0, .118, .026), 'rouge', .003)
    q = o.mobile('pedale', (0, -.115, .042), 'X', -16)
    for k in (-1, 1): q.boite((.005, .030, .012), (k * .022, -.110, .046), 'rouge', .001); q.tube([(k * .022, -.115, .042), (k * .022, .012, .190)], .0062, 'rouge', 8)
    with q.en(T(0, .020, .196), R('X', 20)): q.boite((.075, .080, .012), (0, 0, 0), 'rouge', .003, 2); q.boite((.066, .070, .005), (0, 0, .008), 'caoutchouc', .001); [q.boite((.060, .005, .003), (0, -.026 + .013 * i, .0115), 'caoutchouc', .0008) for i in range(5)]
    q.tube([(-.026, .006, .183), (.026, .006, .183)], .005, 'acier', 8)
    p.lisse([(.018, .128, .030), (.052, .135, .030), (.075, .10, .012), (.074, .02, .008), (.078, -.06, .008), (.070, -.12, .012)], .0055, 'caoutchouc', 9, 6); p.cyl(.008, .030, (.0695, -.128, .013), 'laiton', 12, 'Y', b=.002)


@fiche('cables_demarrage', 'Câbles de démarrage', (.34, .10, .30), 2.2, 26, 'route', 'commun', (), 'rouge', None, lot=True)
def _(p, o):
    for j, (m, x) in enumerate((('vinyl_rouge', -.012), ('noir', .012))):
        P = [(x + (.105 + .010 * sin(3 * t + j)) * cos(t), (.090 + .008 * cos(2 * t)) * sin(t), .008 + .0125 * (t / 6.283) + .012 * j + .004 * sin(4 * t)) for t in (2 * pi * 2.8 * i / 58 for i in range(59))]; p.tube(P, .0062, m, 8)
        a, b = Vector(P[0]), Vector(P[-1]); s = 1 if j else -1
        for q0, d in ((a, Vector((.02 * s, -.045, 0))), (b, Vector((s * .045, .03, -.01)))):
            e = q0 + d; e.z = max(.018, e.z); p.lisse([tuple(q0), tuple(q0 + d * .5), tuple(e)], .0062, m, 8, 4); crocodile(p, T(*(e + Vector((d.x, d.y, 0)).normalized() * .006)) @ R('Z', math.degrees(math.atan2(d.y, d.x))), 'rouge' if not j else 'noir')
    for a in (.6, 3.4): p.tube([(.118 * cos(a) + .022 * cos(a) * cos(t), .098 * sin(a) + .022 * sin(a) * cos(t), .030 + .030 * sin(t)) for t in (2 * pi * i / 12 for i in range(12))], .0042, 'corde', 6, ferme=True)


@fiche('triangle_panne', 'Triangle de signalisation', (.44, .42, .16), 1.1, 14, 'route', 'commun', (), 'feu_rouge', None)
def _(p, o):
    G = lambda r: [(r * cos(math.radians(90 + 120 * i)), .008, .150 + r * sin(math.radians(90 + 120 * i))) for i in range(3)]
    for a, b in ((0, 1), (1, 2), (2, 0)):
        A, B = Vector(G(.232)[a]), Vector(G(.232)[b]); C, D = Vector(G(.150)[a]), Vector(G(.150)[b]); f = lambda t, s, y: tuple(A.lerp(B, t).lerp(C.lerp(D, t), s) + Vector((0, y, 0)))
        for y0, y1, s0, s1, m in ((-.004, .004, 0, 1, 'feu_rouge'), (.0035, .006, .16, .46, 'optique'), (.0035, .006, .56, .90, 'feu_orange')):
            V = [f(t, s, y) for y in (y0, y1) for t, s in ((0, s0), (1, s0), (1, s1), (0, s1))]; p.brut(V, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], m)
    for k in (-1, 1): p.tube([(k * .10, .004, .034), (k * .10, .075, .005)], .0042, 'acier', 8); p.tube([(k * .10, .004, .034), (k * .10, -.075, .005)], .0042, 'acier', 8); p.boite((.026, .020, .008), (k * .10, .075, .004), 'caoutchouc', .002); p.boite((.026, .020, .008), (k * .10, -.075, .004), 'caoutchouc', .002)


@fiche('lampe_frontale', 'Lampe frontale', (.18, .06, .20), .12, 22, 'voyageur', 'commun', (), 'orange_tissu', ['orange_tissu', 'velours_vert', 'noir'], light=dict(color='#f4f1e4', power=.8))
def _(p, o):
    f = lambda t: (.080 * cos(t), .092 * sin(t) - .006); p.nappe(lambda u, v: (*f(2 * pi * u), .012 + .026 * v), 36, 2, 'orange_tissu', None, .0018); p.boite((.052, .012, .038), (0, .088, .026), 'noir', .005, 2)
    with p.en(T(0, .094, .028), R('X', -82)): p.tour([(0, 0), (.023, 0), (.025, .004), (.025, .018), (.0225, .020), (.018, .010), (0, .008)], 'noir', 24); p.tour([(.0005, .0085), (.017, .0108), (.0215, .0185)], 'chrome', 20); p.boule(.006, (0, 0, .011), 'optique', 10, 7); p.cyl(.0225, .0016, (0, 0, .0185), 'verre', 20)
    p.boite((.050, .018, .034), (0, -.099, .026), 'noir', .004, 2); p.boite((.020, .007, .022), (.052, .072, .025), 'noir', .002); l = o.allume()
    with l.en(T(0, .094, .028), R('X', -82)): l.boule(.0068, (0, 0, .011), 'lampe', 10, 7); l.tour([(.0068, .0095), (.0168, .0113), (.0210, .0178)], 'lampe', 20)


@fiche('lampe_aimantee', 'Lampe d’atelier aimantée', (.07, .30, .06), .35, 24, 'atelier', 'commun', (), 'rouge', PEINT, wall=True, light=dict(color='#eaf1ff', power=1))
def _(p, o):
    p.cyl(.028, .010, (0, -.020, .235), 'acier', 24, 'Y', b=.002); p.boite((.016, .016, .026), (0, -.010, .235), 'noir', .003); p.boite((.050, .030, .275), (0, .008, .145), 'rouge', .010, 3); p.boite((.038, .004, .165), (0, .0225, .190), 'chrome', .001); p.boite((.036, .005, .162), (0, .0245, .190), 'optique', .002, 2)
    p.boite((.052, .034, .070), (0, .008, .045), 'caoutchouc', .010, 2); [p.boite((.053, .035, .004), (0, .008, .028 + .011 * i), 'caoutchouc', .001) for i in range(4)]; p.cyl(.006, .006, (0, .0265, .062), 'orange', 12, 'Y'); p.lisse([(-.010, 0, .280), (-.010, 0, .294), (.010, 0, .294), (.010, 0, .280)], .0022, 'acier', 7, 4)
    l = o.allume(); l.boite((.0366, .0052, .1626), (0, .0247, .190), 'tube_froid', .002, 2)


@fiche('boite_fusibles', 'Boîte de fusibles et ampoules', (.18, .06, .12), .4, 18, 'route', 'commun', (), 'vinyl_vert', ['vinyl_vert', 'vinyl_rouge', 'vinyl_bleu', 'vinyl_ocre'], conteneur=1, verbe=('Ouvrir la boîte', 'Fermer la boîte'))
def _(p, o):
    cuve(p, .18, .115, .038, (0, 0, 0), 'vinyl_vert', .003, .001); [p.boite((.0018, .108, .028), (x, 0, .017), 'vinyl_vert', 0) for x in (-.03, .03)]; p.boite((.056, .0018, .028), (-.059, 0, .017), 'vinyl_vert', 0)
    q = o.mobile('couvercle', (0, -.0585, .038), 'X', 110); cloche(q, .18, .115, .015, (0, 0, .038), 'verre', .0025, .0008); p.cyl(.003, .12, (0, -.0585, .038), 'vinyl_vert', 8, 'X'); q.boite((.030, .006, .012), (0, .0595, .041), 'vinyl_vert', .001)
    c = o.contenu('pieces'); r = c.rnd
    for i in range(8): c.boite((.018, .005, .010), (-.075 + .010 * (i % 4), .016 + .024 * (i // 4), .0085 + .0004), ('vinyl_rouge', 'vinyl_bleu', 'vinyl_ocre')[i % 3], .001)
    for i in range(3): c.cyl(.0065, .012, (.060, -.030 + .030 * i, .0095), 'laiton', 12, 'X'); c.boule(.0095, (.045, -.030 + .030 * i, .0125), 'verre', 12, 8)
    q = o.lointain(); q.boite((.18, .115, .038), (0, 0, .019), 'vinyl_vert', 0); q.boite((.178, .113, .015), (0, 0, .0455), 'verre', 0)


@fiche('necessaire_rustines', 'Nécessaire à rustines', (.14, .05, .09), .25, 14, 'route', 'commun', (), 'rouge', ['rouge', 'vert', 'bleu', 'ocre'], conteneur=1, sans_volume=True, verbe=('Ouvrir la boîte', 'Fermer la boîte'))
def _(p, o):
    p.loft([anneau(.134, .084, .014, .0012, (0, 0), 4), anneau(.138, .088, .016, .004, (0, 0), 4), anneau(.138, .088, .016, .034, (0, 0), 4), anneau(.134, .084, .014, .034, (0, 0), 4), anneau(.134, .084, .014, .004, (0, 0), 4)], 'rouge', True, True)
    q = o.mobile('couvercle', (0, -.0455, .032), 'X', 108); q.loft([anneau(.1385, .0885, .016, .028, (0, 0), 4), anneau(.142, .092, .018, .028, (0, 0), 4), anneau(.142, .092, .018, .040, (0, 0), 4), anneau(.136, .086, .015, .044, (0, 0), 4)], 'rouge', False, True); q.loft([anneau(.134, .084, .014, .0415, (0, 0), 4)[::-1], anneau(.138, .088, .016, .029, (0, 0), 4)[::-1]], 'acier', True, False)
    q.boite((.098, .046, .0012), (0, 0, .0442), 'creme', .0004); q.boite((.062, .005, .0012), (0, .010, .0450), 'rouge', 0); q.boite((.044, .004, .0012), (0, -.004, .0450), 'rouge', 0); p.cyl(.0028, .05, (0, -.0455, .032), 'acier', 8, 'X')
    c = o.contenu('rustines'); [c.cyl(.015 - .002 * i, .002, (-.040 + .032 * i, .012, .0052), 'caoutchouc', 18) for i in range(3)]; c.cyl(.0055, .060, (-.010, -.020, .0100), 'alu', 12, 'X', b=.001)
    q = o.lointain(); q.boite((.138, .088, .028), (0, 0, .014), 'rouge', 0); q.boite((.142, .092, .016), (0, 0, .036), 'rouge', 0); q.boite((.098, .046, .002), (0, 0, .0445), 'creme', 0)


@fiche('entonnoir', 'Entonnoir à bec souple', (.18, .24, .18), .3, 8, 'atelier', 'commun', (), 'vinyl_orange', ['vinyl_orange', 'vinyl_rouge', 'vinyl_bleu', 'inox'])
def _(p, o):
    p.tour([(.012, 0), (.014, .001), (.021, .100), (.085, .205), (.088, .235), (.091, .238), (.0885, .240), (.0855, .236), (.0825, .206), (.0185, .101), (.0115, .001)][::1], 'vinyl_orange', 40); [p.tube(cercle(.0145 + .0011 * i, (0, 0, .018 + .015 * i), 18), .0018, 'vinyl_orange', 5, ferme=True) for i in range(5)]; p.lisse([(.087, -.012, .226), (.104, -.012, .226), (.106, 0, .226), (.104, .012, .226), (.087, .012, .226)], .003, 'vinyl_orange', 7, 3)


@fiche('burette', 'Burette à huile', (.13, .20, .24), .5, 16, 'atelier', 'commun', (), 'vert', PEINT + ['cuivre'], anim='gachette', verbe=('Pomper', 'Relâcher'), sans_volume=True)
def _(p, o):
    p.tour([(0, 0), (.046, 0), (.050, .003), (.051, .010), (.049, .070), (.040, .082), (.019, .090), (.017, .104), (0, .104)], 'vert', 34); p.cyl(.019, .014, (0, 0, .108), 'laiton', 20, b=.002); p.lisse([(0, 0, .112), (0, .006, .135), (0, .045, .158), (0, .100, .176), (0, .145, .184)], [.0072] * 8 + [.006] * 4 + [.0045] * 5 + [.003] * 4, 'laiton', 10, 5)
    p.lisse([(0, -.016, .106), (0, -.050, .112), (0, -.078, .090), (0, -.078, .040), (0, -.050, .022)], .0065, 'vert', 10, 5); q = o.mobile('gachette', (0, -.012, .122), 'X', 14); q.lisse([(0, -.004, .121), (0, -.040, .136), (0, -.072, .128), (0, -.092, .108)], .005, 'acier', 9, 5); q.cyl(.005, .016, (0, -.012, .122), 'acier', 10, 'X'); p.boite((.012, .012, .016), (0, -.012, .120), 'laiton', .002)


@fiche('pompe_graisse', 'Pompe à graisse', (.10, .11, .46), 1.6, 26, 'atelier', 'commun', LIEUX, 'bleu', PEINT, sans_volume=True, anim='levier', verbe=('Pomper', 'Relâcher'))
def _(p, o):
    z = .030; p.cyl(.027, .22, (0, -.075, z), 'bleu', 28, 'Y', b=.003); [p.cyl(.0285, .012, (0, y, z), 'chrome', 28, 'Y', b=.002) for y in (.030, -.180)]; p.cyl(.0035, .10, (0, -.225, z), 'acier', 8, 'Y'); p.boite((.045, .008, .008), (0, -.276, z), 'acier', .002, 2); p.boite((.040, .060, .044), (0, .064, z), 'acier', .006, 2)
    p.lisse([(0, .092, z), (0, .13, z), (.01, .17, .022), (.025, .205, .012)], .0052, 'acier', 9, 5); p.cyl(.0082, .024, (.0275, .210, .011), 'laiton', 6, 'Y')
    q = o.mobile('levier', (0, .080, .058), 'X', -40); q.cyl(.006, .048, (0, .080, .058), 'acier', 10, 'X'); q.boite((.020, .026, .014), (0, .076, .062), 'acier', .002); q.lisse([(0, .070, .064), (0, .01, .078), (0, -.07, .080), (0, -.135, .076)], .0062, 'chrome', 10, 5); q.lisse([(0, -.065, .080), (0, -.135, .076)], .0088, 'caoutchouc', 10, 3); [p.boite((.004, .022, .022), (k * .018, .080, .056), 'acier', .001) for k in (-1, 1)]


@fiche('cle_molette', 'Clé à molette', (.07, .02, .28), .5, 15, 'atelier', 'commun', (), 'acier', ['acier', 'chrome', 'rouge'])
def _(p, o):
    p.plaque([(-.010, -.130), (.010, -.130), (.0125, -.10), (.009, .03), (.022, .055), (.036, .080), (.034, .112), (.012, .128), (.012, .088), (-.020, .080), (-.020, .058), (-.009, .03), (-.0125, -.10)], .013, 'acier', .002, 2, 1); p.cyl(.0135, .013, (0, -.128, .0065), 'acier', 18, b=.002); p.boite((.012, .10, .0142), (0, -.055, .0065), 'noir', .002, 1, 1)
    p.plaque([(-.022, .074), (-.002, .078), (-.002, .124), (-.012, .120), (-.024, .098)], .011, 'chrome', .0015, 1, 1); p.cyl(.0075, .016, (.004, .073, .0075), 'laiton', 16, 'X', b=.001); [p.cyl(.0082, .0014, (.004 - .006 + .003 * i, .073, .0075), 'laiton', 14, 'X') for i in range(5)]


@fiche('scie_metaux', 'Scie à métaux', (.03, .15, .42), .7, 17, 'atelier', 'commun', (), 'rouge', PEINT)
def _(p, o):
    p.lisse([(0, .185, .036), (0, .185, .110), (0, .165, .126), (0, -.095, .126), (0, -.120, .110), (0, -.125, .06)], .0065, 'acier', 10, 4); p.boite((.0014, .315, .014), (0, .030, .030), 'acier', 0); p.brut([v for i in range(52) for v in ((-.0008, -.124 + .006 * i, .0235), (.0008, -.124 + .006 * i, .0235), (0, -.121 + .006 * i, .0195), (-.0008, -.118 + .006 * i, .0235), (.0008, -.118 + .006 * i, .0235))], [f for i in range(52) for f in ([5 * i, 5 * i + 2, 5 * i + 1], [5 * i + 3, 5 * i + 4, 5 * i + 2], [5 * i, 5 * i + 3, 5 * i + 2], [5 * i + 1, 5 * i + 2, 5 * i + 4])], 'acier')
    p.cyl(.0055, .024, (0, .190, .030), 'laiton', 10, 'Y'); p.boite((.010, .016, .020), (0, .185, .032), 'acier', .002); p.boite((.010, .016, .030), (0, -.126, .036), 'acier', .002)
    p.flanc([(-.122, .050), (-.124, .022), (-.150, .006), (-.190, 0), (-.214, .012), (-.206, .030), (-.224, .090), (-.216, .116), (-.176, .120), (-.140, .112)], .024, -.012, 'rouge', .005); p.flanc([(-.146, .092), (-.150, .034), (-.176, .024), (-.190, .034), (-.200, .088), (-.180, .098)], .0246, -.0123, 'noir', .001)


@fiche('coffret_forets', 'Coffret de forets', (.17, .05, .11), .7, 24, 'atelier', 'commun', (), 'rouge', PEINT, conteneur=1, sans_volume=True, verbe=('Ouvrir le coffret', 'Fermer le coffret'))
def _(p, o):
    cuve(p, .165, .100, .028, (0, 0, 0), 'rouge', .0025, .0008); q = o.mobile('couvercle', (0, -.052, .028), 'X', 112); cloche(q, .165, .100, .017, (0, 0, .028), 'rouge', .0025, .0008); p.cyl(.003, .12, (0, -.052, .028), 'acier', 8, 'X'); q.boite((.026, .004, .014), (0, .0515, .031), 'chrome', .001); q.boite((.11, .040, .001), (0, .0, .0452), 'creme', 0)
    c = o.contenu('forets'); c.boite((.155, .014, .014), (0, -.012, .0102), 'noir', .001)
    for i in range(11): r = .0014 + .00038 * i; c.tube([(-.068 + .0135 * i, -.036 + .001 * i, .010), (-.068 + .0135 * i, .020 + .002 * i, .010)], r, 'acier', 7)
    q = o.lointain(); q.boite((.165, .100, .045), (0, 0, .0225), 'rouge', 0); q.boite((.11, .040, .002), (0, 0, .0455), 'creme', 0); q.boite((.026, .006, .014), (0, .051, .029), 'chrome', 0)


@fiche('fer_souder', 'Fer à souder et support', (.12, .14, .24), .8, 27, 'atelier', 'peu commun', (), 'noir', ['noir', 'bleu', 'rouge'], light=dict(color='#ff7a30', power=.15))
def _(p, o):
    p.boite((.10, .19, .012), (0, 0, .006), 'noir', .004, 2); p.lisse([(-.018, .050, .010), (-.018, .040, .060), (0, .035, .078), (.018, .040, .060), (.018, .050, .010)], .003, 'acier', 7, 4); A, B = Vector((0, .052, .057)), Vector((0, -.060, .027)); D = (B - A).normalized()
    n = 60; X = Vector((1, 0, 0)); Y = D.cross(X); p.tube([tuple(A + D * (.115 * i / n) + X * .017 * cos(2 * pi * 7 * i / n) + Y * .017 * sin(2 * pi * 7 * i / n)) for i in range(n + 1)], .0014, 'acier', 5)
    with p.en(Matrix.Translation(A) @ D.to_track_quat('Z', 'X').to_matrix().to_4x4()):
        p.cyl(.0042, .110, (0, 0, .045), 'acier', 12); p.tour([(.0042, .098), (.0042, .102), (.0008, .118), (0, .118)], 'cuivre', 12); p.tour([(0, -.012), (.010, -.010), (.0165, -.012), (.0165, -.020), (.011, -.026), (.0115, -.090), (.009, -.112), (.004, -.116), (0, -.116)][::-1], 'noir', 18)
    E_ = A - D * .114; p.lisse([tuple(E_), tuple(E_ - D * .03), (.03, .180, .060), (.045, .150, .006), (.052, .06, .004), (.058, -.02, .004)], .003, 'caoutchouc', 7, 6); p.boite((.036, .044, .010), (.026, -.066, .016), 'mousse', .003); [p.cyl(.012, .010, (-.030, -.066, .017), 'alu', 18)]
    l = o.allume()
    with l.en(Matrix.Translation(A) @ D.to_track_quat('Z', 'X').to_matrix().to_4x4()): l.tour([(.0046, .096), (.0046, .102), (.0012, .1185), (0, .1185)], 'braise', 12)


@fiche('rampes_levage', 'Paire de rampes de levage', (.62, .22, .92), 13, 48, 'garage', 'peu commun', LIEUX, 'rouge', PEINT, lot=True)
def _(p, o):
    P = [(-.45, .006), (.12, .19), (.36, .19), (.385, .215), (.45, .215)]
    for x in (-.165, .165):
        for k in (-1, 1):
            p.tube([(x + k * .125, y, z) for y, z in P], .011, 'rouge', 8); p.tube([(x + k * .125, -.45, .011), (x + k * .125, .44, .011)], .011, 'rouge', 8)
            for y, z in ((-.13, .108), (.12, .19), (.36, .19)): p.tube([(x + k * .125, y, .011), (x + k * .125, y, z)], .009, 'rouge', 8)
            p.tube([(x + k * .125, .12, .175), (x + k * .125, .36, .015)], .007, 'rouge', 8)
        for i in range(8): t = (i + .6) / 8; y, z = -.45 + .57 * t, .006 + .184 * t; p.boite((.25, .034, .005), (x, y, z + .004), 'acier', .001, 1, 0); [p.boite((.026, .006, .006), (x - .09 + .045 * j, y, z + .009), 'acier', .001) for j in range(5)]
        for i in range(4): p.boite((.25, .044, .005), (x, .152 + .058 * i, .196), 'acier', .001, 1, 0)
        p.tube([(x - .125, .45, .215), (x + .125, .45, .215)], .011, 'rouge', 8); p.tube([(x - .125, .44, .011), (x + .125, .44, .011)], .009, 'rouge', 8)
    q = o.lointain()
    for x in (-.165, .165): q.flanc([(-.45, .004), (.12, .180), (.38, .180), (.45, .206), (.45, .226), (.38, .200), (.12, .200), (-.45, .012)], .26, x - .13, 'acier', 0); [q.boite((.022, .022, z), (x + k * .125, y, z / 2), 'rouge', 0) for k in (-1, 1) for y, z in ((.12, .19), (.36, .19))]; [q.boite((.022, .89, .022), (x + k * .125, 0, .011), 'rouge', 0) for k in (-1, 1)]


@fiche('multimetre', 'Multimètre à aiguille', (.11, .05, .20), .4, 32, 'atelier', 'peu commun', (), 'noir', ['noir', 'rouge', 'vert'])
def _(p, o):
    p.boite((.098, .145, .036), (0, .012, .018), 'noir', .006, 3); p.boite((.082, .056, .003), (0, .050, .0365), 'papier', .001); p.tube([(.030 * cos(a) * 1.0, .030 + .034 * sin(a), .0384) for a in (math.radians(35 + 110 * i / 14) for i in range(15))], .0007, 'noir', 4); p.tube([(0, .030, .0386), (-.014, .066, .0386)], .0006, 'rouge', 4); p.cyl(.004, .003, (0, .030, .039), 'noir', 12)
    p.boite((.086, .060, .0012), (0, .050, .0412), 'verre', 0); [p.boite(d, c, 'noir', .001) for d, c in (((.090, .003, .006), (0, .0805, .0385)), ((.090, .003, .006), (0, .0195, .0385)), ((.003, .064, .006), (.0435, .050, .0385)), ((.003, .064, .006), (-.0435, .050, .0385)))]
    with p.en(T(0, -.018, .036)): p.cyl(.019, .008, (0, 0, .003), 'noir', 24, b=.002); p.boite((.006, .034, .009), (0, 0, .008), 'plastique', .002); p.boite((.0018, .010, .001), (0, .010, .0128), 'blanc', 0); [p.boite((.0014, .005, .0008), (.025 * cos(a), .025 * sin(a), .0002), 'blanc', 0) for a in (2 * pi * i / 12 for i in range(12))]
    for k, m in ((-1, 'vinyl_rouge'), (1, 'noir')):
        p.cyl(.005, .010, (k * .030, -.048, .039), m, 12); p.lisse([(k * .030, -.048, .042), (k * .034, -.074, .046), (k * .042, -.090, .012), (k * .030, -.108, .004), (k * .052, -.095, .004), (k * .0535, -.04, .0045)], .0021, m, 6, 5); p.cyl(.0045, .070, (k * .0535, -.005, .0052), m, 10, 'Y', b=.001); p.cyl(.0011, .026, (k * .0535, .043, .0052), 'acier', 6, 'Y')


@fiche('demarreur_secours', 'Démarreur de secours', (.26, .26, .22), 6.5, 64, 'garage', 'peu commun', LIEUX, 'rouge', PEINT, light=dict(color='#f0f4ff', power=.6), energie=60)
def _(p, o):
    p.boite((.24, .15, .17), (0, 0, .090), 'rouge', .014, 3); p.boite((.25, .16, .030), (0, 0, .020), 'noir', .008, 2); [p.lisse([(k * .095, 0, .172), (k * .092, 0, .225), (k * .06, 0, .245), (0, 0, .247)], .010, 'noir', 10, 5) for k in (-1, 1)]
    p.boite((.15, .005, .070), (-.028, .0755, .115), 'noir', .003, 2); p.disque(.024, (-.066, .0785, .115), 'barometre', 'imprime', 24); p.tube(cercle(.0245, (-.066, .0785, .115), 24, 'xz'), .002, 'chrome', 6, ferme=True); p.boite((.026, .008, .014), (-.010, .0785, .125), 'vinyl_rouge', .002); [p.cyl(.004, .004, (-.018 + .012 * i, .079, .100), ('vinyl_vert', 'vinyl_ocre', 'vinyl_rouge')[i], 10, 'Y') for i in range(3)]
    p.cyl(.026, .012, (.080, .077, .115), 'chrome', 24, 'Y', b=.003); p.cyl(.022, .003, (.080, .083, .115), 'optique', 24, 'Y')
    for k, m in ((-1, 'vinyl_rouge'), (1, 'noir')):
        p.lisse([(k * .118, .02, .040), (k * .140, .03, .045), (k * .142, .035, .10), (k * .135, .0, .135)], .0055, m, 8, 5); crocodile(p, T(k * .1335, 0, .150) @ R('Y', -90 * 1) @ R('X', 90), 'rouge' if k < 0 else 'noir'); p.boite((.020, .030, .012), (k * .126, 0, .150), 'noir', .002)
    l = o.allume(); l.cyl(.0224, .0036, (.080, .083, .115), 'tube_froid', 24, 'Y')


@fiche('tire_fort', 'Palan à cliquet', (.12, .10, .56), 3.8, 44, 'garage', 'peu commun', LIEUX, 'ocre', PEINT, levage=1000, sans_volume=True, anim='levier', verbe=('Tendre', 'Relâcher'))
def _(p, o):
    z = .040
    for k in (-1, 1): p.boite((.004, .15, .070), (k * .030, 0, z), 'ocre', .002, 1, 1)
    p.cyl(.026, .056, (0, 0, z), 'acier', 22, 'X'); [p.tube(cercle(.0275, (x, 0, z), 18, 'yz'), .003, 'acier', 5, ferme=True) for x in (-.018, -.010, -.002, .006, .014)]; p.cyl(.008, .080, (0, 0, z), 'chrome', 12, 'X'); [p.cyl(.005, .068, (0, y, z), 'acier', 10, 'X') for y in (-.065, .065)]
    with p.en(T(.038, 0, z), R('Y', 90)):
        p.cyl(.030, .006, (0, 0, 0), 'acier', 22); [p.boite((.008, .006, .006), (.031 * cos(a), .031 * sin(a), 0), 'acier', .001) for a in (2 * pi * i / 12 for i in range(12))]
    def crochet(y, s): p.lisse([(0, y, z), (0, y + s * .030, z), (0, y + s * .058, z - .012), (0, y + s * .078, z + .002), (0, y + s * .070, z + .022), (0, y + s * .050, z + .024)], [.007] * 14 + [.006] * 6 + [.0045] * 6, 'acier', 10, 5); p.cyl(.010, .020, (0, y + s * .012, z), 'acier', 12, 'Y')
    crochet(-.065, -1); p.tube([(-.004, .026, z), (-.002, .10, z), (0, .150, z)], .0032, 'acier', 8); p.boite((.016, .024, .012), (0, .155, z), 'acier', .002); crochet(.165, 1)
    q = o.mobile('levier', (.046, 0, z), 'X', -55); q.boite((.007, .044, .044), (.046, 0, z), 'ocre', .003); q.tube([(.046, -.010, z + .008), (.046, -.115, z + .048), (.046, -.175, z + .055)], .007, 'ocre', 10); q.tube([(.046, -.110, z + .046), (.046, -.175, z + .055)], .0105, 'caoutchouc', 10)


construit('depannage', 'Dépannage')
