"""Famille bivouac : abri, feu, pêche et petit matériel de plein air."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

TOILES = ['toile', 'orange_tissu', 'rideau', 'velours_vert', 'creme_tissu']
PEINT = ['olive', 'rouge', 'bleu', 'vert', 'ocre', 'orange', 'creme', 'noir']


def buche(p, a, b, r, m='vieux_bois'):
    """Bûche : écorce irrégulière et tranches claires."""
    a, b = Vector(a), Vector(b); L = (b - a).length; g = p.rnd; ph = g.random() * 6
    with p.en(T(*a), (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()):
        n = 14; f = lambda z, k: [(k * r * (1 + .06 * sin(3 * t + ph) + .04 * sin(5 * t + ph * 2 + z * 9)) * cos(t), k * r * (1 + .06 * sin(3 * t + ph) + .04 * sin(5 * t + ph * 2 + z * 9)) * sin(t), z) for t in (2 * pi * i / n for i in range(n))]
        p.loft([f(0, .3), f(0, .90), f(.004, 1), f(L * .5, 1.02), f(L - .004, 1), f(L, .90), f(L, .3)], ['bois_clair', 'terre', m, m, 'terre', 'bois_clair'], True, True)


@fiche('tente_canadienne', 'Tente canadienne', (1.50, 1.12, 2.05), 5.5, 78, 'route', 'commun', ('montagne', 'foret', 'plaine', 'haute'), 'toile', TOILES, abri=True, couchage=True)
def _(p, o):
    w, h, d = .72, 1.05, .95; pli = lambda y: .045 * (1 - (y / d) ** 2)
    for k in (-1, 1):
        f = lambda u, v, k=k: (k * (w * (1 - v) + .012), -k * d * (2 * u - 1) * 1., .02 + (h - .02) * v - pli(d * (2 * u - 1)) * v - .05 * sin(pi * v) * (1 - .3 * cos(2 * pi * u)))
        p.nappe(f, 16, 8, 'toile', ep=.003)
    # fond, plancher et rabats de façade roulés
    p.nappe(lambda u, v: ((w * (1 - v) + .012) * (2 * u - 1), -d + .004, .02 + (h - .02) * v - .035 * sin(pi * v)), 6, 6, 'toile', ep=.003); p.boite((w * 2, d * 2, .008), (0, 0, .012), 'bleu', .002)
    for k in (-1, 1):
        p.nappe(lambda u, v: (k * (w * (1 - v)) * (1 - .30 * u * (1 - v) ** .5), d - .004 + .02 * sin(pi * u), .02 + (h - .025) * v - .035 * sin(pi * v)), 4, 6, 'toile', ep=.003) if k > 0 else p.nappe(lambda u, v: (k * (w * (1 - v)) * (1 - .30 * (1 - u) * (1 - v) ** .5), d - .004 + .02 * sin(pi * u), .02 + (h - .025) * v - .035 * sin(pi * v)), 4, 6, 'toile', ep=.003)
        for y in (-.93, 0, .93): p.tube([(k * .71, y, .04), (k * .745, y, .012)], .0028, 'corde', 5); p.cyl(.004, .05, (k * .745, y, .025), 'alu', 6)
        p.cyl(.011, h + .055, (0, k * .93, (h + .055) / 2 + .008), 'bois_clair', 12); p.lisse([(0, k * .93, h + .02), (0, k * .975, h * .55), (0, k * 1.02, .012)], .0028, 'corde', 5, 3); p.cyl(.0045, .06, (0, k * 1.02, .03), 'alu', 6)
    p.tube([(0, y, h - pli(y) + .004) for y in np.linspace(-d, d, 9)], .006, 'corde', 6)


@fiche('fagot', 'Tas de bûches', (.62, .30, .36), 9, 8, 'campagne', 'commun', ('foret', 'montagne', 'bocage', 'toundra'), 'vieux_bois', ['vieux_bois', 'noyer', 'bois_clair'])
def _(p, o):
    r = .052
    for n, z in ((3, r), (2, r + .088), (1, r + .176)):
        for i in range(n): x = (i - (n - 1) / 2) * .104; buche(p, (-.28 + p.rnd.uniform(-.02, .02), x, z), (.28 + p.rnd.uniform(-.02, .02), x + p.rnd.uniform(-.004, .004), z), r)
    for x in (-.15, .15): p.lisse([(x, 0, .284), (x, .055, .245), (x, .110, .150), (x, .162, .06), (x, .150, .004), (x, 0, .001), (x, -.150, .004), (x, -.162, .06), (x, -.110, .150), (x, -.055, .245)], .0045, 'corde', 5, 3, ferme=True)


@fiche('hache', 'Hache de bûcheron', (.22, .72, .045), 1.7, 20, 'campagne', 'commun', ('foret', 'montagne', 'toundra'), 'bois_clair', ['bois_clair', 'noyer', 'rouge'])
def _(p, o):
    P = [(.0, .0, 0), (.012, 0, .03), (.006, 0, .10), (-.006, 0, .30), (.002, 0, .50), (.004, 0, .70)]; C = courbe(P, 5)
    p.loft([[(c.x + (.017 + .006 * max(0, 1 - i / 4)) * cos(t), .0115 * sin(t), c.z) for t in (2 * pi * j / 14 for j in range(14))] for i, c in enumerate(C)], 'bois_clair', True, True)
    with p.en(T(0, -.015, 0), XZ): p.plaque([(-x, z) for x, z in ((-.045, .635), (-.045, .685), (.02, .690), (.075, .694), (.135, .720), (.150, .665), (.135, .592), (.075, .636), (.02, .636))], .030, 'fonte', .004, 1)
    p.loft([[(.120, .0155, .605), (.120, .0155, .708), (.120, -.0155, .708), (.120, -.0155, .605)], [(.146, .003, .600), (.146, .003, .716), (.146, -.003, .716), (.146, -.003, .600)], [(.158, .0004, .618), (.158, .0004, .698), (.158, -.0004, .698), (.158, -.0004, .618)]], 'inox', True, True)


@fiche('pelle', 'Pelle pliable', (.17, .60, .07), 1.2, 15, 'route', 'commun', ('dunes', 'toundra', 'montagne'), 'olive', PEINT)
def _(p, o):
    p.nappe(lambda u, v: ((.082 * (1 - .9 * max(0, .35 - v) ** 1.0 * 1.9)) * (1 - 2 * u), .012 - .022 * (1 - (2 * u - 1) ** 2) + .02 * (1 - v) ** 2, .002 + .22 * v + .045 * (2 * u - 1) ** 2 * (1 - v) ** 2), 10, 10, 'olive', ep=.0025)
    p.tube([(0, -.012, .11), (0, -.008, .20), (0, 0, .25)], [.007, .011, .013], 'olive', 10); p.cyl(.017, .035, (0, 0, .255), 'noir', 16, b=.004); p.cyl(.012, .26, (0, 0, .385), 'olive', 14)
    p.lisse([(0, 0, .51), (0, 0, .535), (-.045, 0, .555), (-.052, 0, .592)], .009, 'olive', 9, 4); p.lisse([(0, 0, .535), (.045, 0, .555), (.052, 0, .592)], .009, 'olive', 9, 4); p.cyl(.013, .105, (0, 0, .588), 'noir', 14, 'X', b=.003)


@fiche('lampe_torche', 'Lampe torche en aluminium', (.055, .055, .23), .35, 14, 'route', 'commun', (), 'alu', ['alu', 'noir', 'rouge', 'olive'], light=dict(color='#fff0c8', power=1.2))
def _(p, o):
    with p.en(T(0, -.115, .0275), R('X', -90)):
        p.tour([(0, 0), (.015, 0), (.0175, .003), (.0175, .135), (.019, .140), (.026, .165), (.0275, .17), (.0275, .222), (.0265, .226), (.0235, .226), (.021, .205), (.006, .185), (0, .185)], 'alu', 30); p.tour([(0, .216), (.0232, .216), (.0235, .218), (0, .219)], 'verre', 24); p.boule(.004, (0, 0, .192), 'lampe', 8, 6)
        for i in range(12): p.tube(cercle(.0176, (0, 0, .022 + .008 * i), 24), .0009, 'noir', 4, ferme=True)
        p.boite((.012, .006, .022), (0, .0178, .150), 'noir', .002)
    l = o.allume()
    with l.en(T(0, -.115, .0275), R('X', -90)): l.tour([(0, .2130), (.0215, .2130), (.0217, .2140), (0, .2150)], 'lampe', 20)
    p.lisse([(0, -.113, .028), (.006, -.120, .018), (.018, -.112, .004), (.022, -.085, .003), (.020, -.06, .003)], .0016, 'corde', 5, 4)


@fiche('jumelles', 'Jumelles', (.19, .075, .16), .8, 42, 'voyageur', 'peu commun', ('falaises', 'haute', 'saline'), 'noir', ['noir', 'cuir', 'olive'])
def _(p, o):
    for k in (-1, 1):
        with p.en(T(k * .048, -.075, .036), R('X', -90)): p.tour([(0, .004), (.013, .004), (.0165, 0), (.018, .006), (.017, .020), (.014, .024), (.014, .040), (.026, .050), (.027, .085), (.030, .110), (.034, .135), (.036, .140), (.036, .152), (.034, .155), (.031, .155), (.030, .146), (0, .146)], ['verre_fume'] + ['noir'] * 14 + ['verre_fume'], 30); p.tube(cercle(.0365, (0, 0, .146), 28), .0012, 'laiton', 5, ferme=True)
        p.boite((.052, .046, .052), (k * .046, -.018, .036), 'cuir', .012, 3)
    p.cyl(.009, .105, (0, -.010, .038), 'noir', 16, 'Y', b=.002); p.cyl(.014, .022, (0, -.030, .038), 'laiton', 20, 'Y', b=.002); p.boite((.05, .012, .012), (0, .035, .036), 'noir', .003); p.boite((.05, .012, .012), (0, -.045, .036), 'noir', .003)
    p.lisse([(-.075, -.02, .04), (-.098, -.045, .010), (-.07, -.10, .004), (0, -.112, .004), (.07, -.10, .004), (.098, -.045, .010), (.075, -.02, .04)], .0032, 'cuir', 6, 5)


@fiche('boussole', 'Boussole de laiton', (.075, .085, .105), .16, 34, 'voyageur', 'peu commun', ('haute', 'toundra', 'saline', 'dunes'), 'laiton', ['laiton', 'acier', 'cuivre'])
def _(p, o):
    p.tour([(0, 0), (.033, 0), (.0355, .002), (.0355, .012), (.034, .0135), (.032, .0135), (.032, .0095), (0, .0095)], 'laiton', 44); p.cyl(.0316, .0006, (0, 0, .0098), 'creme', 36)
    for i in range(24):
        a = pi / 12 * i; g = i % 6 == 0; r = .0275 if not g else .0258
        with p.en(T(r * sin(a), -r * cos(a), .0102), R('Z', 15 * i)): p.boite((.0016 if g else .0007, .0080 if g else .0040, .0004), (0, 0, 0), 'feu_rouge' if i == 0 else 'noir', 0)
    with p.en(T(0, 0, .0112), R('Z', 24)): p.brut([(-.004, 0, 0), (0, -.025, 0), (.004, 0, 0), (0, 0, .001)], [[0, 1, 3], [1, 2, 3], [2, 0, 3], [2, 1, 0]], 'acier'); p.brut([(.004, 0, 0), (0, .025, 0), (-.004, 0, 0), (0, 0, .001)], [[0, 1, 3], [1, 2, 3], [2, 0, 3], [2, 1, 0]], 'feu_rouge')
    p.cyl(.0018, .004, (0, 0, .0112), 'laiton', 10)
    with p.en(T(0, -.037, .0130), R('X', 82)): p.tourne((0, .0355, 0), 1, [(0, 0), (.0345, 0), (.0355, .0015), (.0350, .0035), (.030, .005), (0, .006)], 'laiton', 40)
    p.cyl(.0028, .018, (0, -.0372, .0125), 'laiton', 10, 'X'); p.cyl(.0035, .007, (0, .0385, .007), 'laiton', 10, 'Y'); p.tube(cercle(.0075, (0, .0475, .0065), 18), .0014, 'laiton', 6, ferme=True)


@fiche('thermos', 'Bouteille thermos', (.105, .30, .095), .9, 18, 'route', 'commun', (), 'vert', ['vert', 'rouge', 'bleu', 'inox', 'carreaux'])
def _(p, o):
    p.tour([(0, 0), (.042, 0), (.044, .003), (.044, .022)], 'inox', 32); p.tour([(.044, .022), (.0446, .023), (.0446, .205), (.044, .207)], 'vert', 32); p.tour([(.044, .207), (.043, .216), (.034, .232), (.034, .238)], 'inox', 32); p.tour([(.0375, .236), (.039, .238), (.037, .290), (.034, .297), (0, .299), ], 'inox', 32); p.tour([(0, .236), (.0375, .236)], 'inox', 32)
    p.lisse([(.043, 0, .195), (.060, 0, .190), (.063, 0, .14), (.060, 0, .085), (.043, 0, .080)], .0055, 'noir', 8, 4); [p.tube(cercle(.0448, (0, 0, z), 32), .0012, 'inox', 5, ferme=True) for z in (.055, .175)]


@fiche('canne_peche', 'Canne à pêche', (.13, 1.75, .10), .6, 32, 'route', 'commun', ('delta', 'plages', 'falaises'), 'liege', ['liege', 'noir'], sans_volume=True)
def _(p, o):
    p.tube([(0, 0, 0), (0, 0, .008), (0, 0, .012), (0, 0, .30), (0, 0, .315)], [.011, .014, .0125, .0135, .010], 'liege', 14); p.tube([(0, 0, .31), (0, .002, .9), (0, .008, 1.40), (0, .020, 1.75)], [.0065, .0050, .0032, .0014], 'noir', 9)
    for i, z in enumerate((.55, .82, 1.06, 1.27, 1.45, 1.60, 1.745)): y = .002 + .018 * max(0, (z - .9) / .85) ** 2; r = .012 - .0014 * i; p.tube(cercle(r, (0, y + r + .0045, z), 14, 'xy'), .0011, 'chrome', 5, ferme=True); p.cyl(.0062 - .0006 * i, .022, (0, y, z), 'rouge' if i % 2 else 'laiton', 8)
    # moulinet
    p.boite((.010, .012, .070), (0, .013, .215), 'chrome', .003); p.boite((.010, .035, .012), (0, .032, .215), 'chrome', .003); p.boite((.028, .036, .044), (0, .058, .213), 'noir', .010, 3); p.cyl(.021, .030, (0, .062, .252), 'laiton', 26, b=.003); p.cyl(.0165, .032, (0, .062, .252), 'creme', 24); p.cyl(.0225, .004, (0, .062, .270), 'laiton', 26, b=.001); p.lisse([(-.024, .062, .242), (-.028, .062, .262), (-.012, .082, .282), (.012, .082, .282), (.028, .062, .262), (.024, .062, .242)], .0014, 'chrome', 5, 4)
    p.cyl(.020, .012, (0, .062, .236), 'noir', 24); p.boite((.054, .006, .010), (0, .062, .242), 'noir', .002)
    m = o.mobile('manivelle', (.014, .058, .213), 'X', 360); m.cyl(.004, .024, (.022, .058, .213), 'chrome', 10, 'X'); m.lisse([(.033, .058, .213), (.036, .058, .19), (.038, .058, .168)], .0032, 'chrome', 7, 3); m.cyl(.0065, .024, (.049, .058, .168), 'noir', 12, 'X', b=.002)
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    q.tube([(0, 0, 0), (0, 0, .315)], .015, 'liege', 5); q.tube([(0, 0, .31), (0, .004, 1.1), (0, .020, 1.75)], [.010, .008, .005], 'noir', 3); q.cyl(.022, .060, (0, .058, .235), 'laiton', 8); q.boite((.055, .012, .012), (.030, .058, .213), 'noir', 0)


@fiche('boite_peche', 'Boîte de pêche', (.36, .20, .21), 1.9, 24, 'route', 'commun', ('delta', 'plages', 'falaises'), 'olive', PEINT, conteneur=6, verbe=('Ouvrir la boîte', 'Fermer la boîte'))
def _(p, o):
    w, d = .34, .19; e = .003
    for k in (-1, 1): p.boite((w, e, .115), (0, k * (d / 2 - e / 2), .0605), 'olive', .001); p.boite((e, d - .004, .115), (k * (w / 2 - e / 2), 0, .0605), 'olive', .001); p.boite((w + .006, .006, .008), (0, k * d / 2, .115), 'olive', .002); p.boite((.006, d + .004, .008), (k * w / 2, 0, .115), 'olive', .002)
    p.boite((w - .002, d - .002, .004), (0, 0, .004), 'olive', 0); [p.boite((.002, d - .006, .035), (-w / 2 + w * i / 4, 0, .022), 'creme', 0) for i in (1, 2, 3)]
    for x in (-.09, .09): p.boite((.028, .006, .034), (x, d / 2 + .0035, .098), 'acier', .002)
    c = o.contenu('leurres'); g = c.rnd
    for i in range(8):
        x = -.128 + .085 * (i % 4); y = -.045 + .09 * (i // 4)
        with c.en(T(x, y, .0165), R('Z', g.uniform(20, 70))): c.boule(.0105, (0, 0, 0), ('rouge', 'ocre', 'vert', 'orange')[(i * 3) % 4], 12, 8, (2.3, .9, .95)); c.boule(.0025, (.016, .006, .003), 'noir', 6, 4); c.lisse([(-.022, 0, -.001), (-.030, 0, -.003), (-.034, 0, .003), (-.029, 0, .006)], .0009, 'acier', 4, 3)
    q = o.mobile('couvercle', (0, -d / 2 - .002, .120), 'X', 105); A = [anneau(w + .006, d + .006, .012, .1195), anneau(w + .006, d + .006, .012, .160), anneau(w - .006, d - .006, .014, .172), anneau(w - .03, d - .03, .010, .175)]; q.loft(A, 'olive', False, True); q.loft([[(x, y, z) for x, y, z in a][::-1] for a in (anneau(w, d, .010, .1195), anneau(w, d, .010, .160), anneau(w - .02, d - .02, .010, .170))], 'olive', False, False)
    for x in (-.09, .09): q.boite((.022, .005, .040), (x, d / 2 + .0055, .128), 'chrome', .002)
    q.lisse([(-.055, 0, .1775), (-.052, 0, .192), (-.03, 0, .198), (.03, 0, .198), (.052, 0, .192), (.055, 0, .1775)], .005, 'noir', 8, 4)


@fiche('bottes', 'Paire de bottes', (.28, .34, .30), 1.8, 18, 'campagne', 'commun', ('delta', 'bocage', 'toundra'), 'olive', ['olive', 'caoutchouc', 'rouge', 'ocre', 'bleu'], lot=True)
def _(p, o):
    for k in (-1, 1):
        with p.en(T(k * .070, 0, 0), R('Z', -7 * k)):
            def an(z, cy, a, b, n=22): return [(a * math.copysign(abs(cos(t)) ** .82, cos(t)) * (1 + .10 * k * max(0, sin(t)) * cos(t)), cy + b * math.copysign(abs(sin(t)) ** .82, sin(t)) * (1 if sin(t) > 0 else .92), z) for t in (2 * pi * i / n for i in range(n))]
            p.loft([an(0, .005, .046, .138), an(.020, .005, .047, .140)], 'caoutchouc', True, True)
            p.loft([an(.018, .004, .0445, .136), an(.045, .000, .0450, .132), an(.068, -.012, .0440, .116), an(.090, -.034, .0425, .088), an(.112, -.050, .0415, .066), (an(.150, -.056, .0430, .058)), an(.22, -.056, .0500, .062), an(.30, -.058, .0550, .067), an(.330, -.058, .0560, .068), an(.332, -.058, .0585, .0705), an(.340, -.058, .0585, .0705), an(.340, -.058, .054, .066), an(.30, -.058, .0525, .0645), an(.12, -.052, .034, .052)], 'olive', True, True)
            p.tube(an(.306, -.058, .0560, .0680), .0022, 'creme', 4, ferme=True)


@fiche('panier_osier', 'Panier de pique-nique', (.44, .34, .30), 2.1, 28, 'campagne', 'commun', ('bocage', 'mediterranee', 'plaine'), 'rotin', ['rotin', 'paille'], conteneur=20, verbe=('Ouvrir le panier', 'Fermer le panier'))
def _(p, o):
    e = .008; A = [anneau(.38, .24, .03, .002), anneau(.42, .28, .035, .200), anneau(.42 - 2 * e, .28 - 2 * e, .03, .200), anneau(.38 - 2 * e, .24 - 2 * e, .025, .012)]; p.loft(A, 'rotin', True, True); p.tube(anneau(.42, .28, .035, .200), .0065, 'rotin', 6, ferme=True); p.tube(anneau(.385, .245, .03, .008), .006, 'rotin', 6, ferme=True)
    p.lisse([(-.208, 0, .15), (-.212, 0, .24), (-.17, 0, .315), (0, 0, .338), (.17, 0, .315), (.212, 0, .24), (.208, 0, .15)], .0085, 'rotin', 8, 5); p.boite((.41, .016, .010), (0, 0, .2085), 'bois_clair', .002, 1, 0)
    for k, n in ((1, 'avant'), (-1, 'arriere')):
        q = o.mobile('volet_' + n, (0, k * .010, .2135), 'X', k * 115); q.boite((.40, .134, .008), (0, k * .079, .2125), 'rotin', .003); q.tube([(-.20, k * .013, .2125), (.20, k * .013, .2125), (.20, k * .143, .2125), (-.20, k * .143, .2125)], .005, 'rotin', 6, ferme=True); q.boite((.03, .03, .006), (0, k * .130, .2185), 'cuir', .002)
    c = o.contenu('nappe'); c.boite((.30, .17, .05), (0, 0, .040), 'carreaux', .02, 3); c.tourne((.09, 0, .064), .034, [(0, 0), (.95, 0), (1, .003), (1, .07), (.4, .10), (.4, .115), (0, .115)], 'verre_teinte', 18); c.boule(.036, (-.08, .03, .092), 'fruit', 14, 10); c.boule(.034, (-.10, -.04, .090), 'pain', 14, 10, (1.7, .9, .8))


@fiche('ballon', 'Ballon de cuir', (.22, .22, .22), .43, 12, 'loisirs', 'commun', (), 'creme', ['creme', 'orange', 'cuir', 'rouge'])
def _(p, o):
    g = (1 + 5 ** .5) / 2; S = [Vector(v).normalized() for a in (-1, 1) for b in (-g, g) for v in ((0, a, b), (a, b, 0), (b, 0, a))]; r = .1085
    p.boule(r, (0, 0, .11), 'creme', 28, 18)
    for c in S:
        s = c.orthogonal().normalized(); u = c.cross(s); q = min((v for v in S if v is not c), key=lambda v: (v - c).length); e = (q - c * q.dot(c)).normalized(); u = c.cross(e); Q = [(c * cos(.35) + (e * cos(2 * pi * (i + .5) / 5) + u * sin(2 * pi * (i + .5) / 5)) * sin(.35)) for i in range(5)]
        M_ = [(Q[i] + Q[(i + 1) % 5]).normalized() for i in range(5)]; V = [c * (r + .0032)] + [x.normalized() * (r + .0022) for i in range(5) for x in (Q[i], M_[i])] + [x.normalized() * (r - .002) for i in range(5) for x in (Q[i], M_[i])]
        with p.en(T(0, 0, .11)): p.brut(V, [[0, 1 + i, 1 + (i + 1) % 10] for i in range(10)] + [[1 + i, 11 + i, 11 + (i + 1) % 10, 1 + (i + 1) % 10] for i in range(10)], 'noir')


@fiche('cerf_volant', 'Cerf-volant', (.86, 1.02, .06), .3, 16, 'loisirs', 'peu commun', ('plages', 'plaine', 'dunes', 'saline'), 'orange_tissu', TOILES, wall=True)
def _(p, o):
    H, B, G, D = (0, 0, 1.0), (0, 0, .20), (-.42, 0, .68), (.42, 0, .68); c = (0, .018, .68)
    for (a, b), m in zip(((H, D), (D, B), (B, G), (G, H)), ('orange_tissu', 'velours_vert', 'orange_tissu', 'rideau')):
        A_, B_, C_ = Vector(a), Vector(b), Vector(c); p.nappe(lambda u, v: A_.lerp(B_, u).lerp(C_, v) + Vector((0, .010 * sin(pi * u) * sin(pi * v), 0)), 6, 5, m, ep=.0012)
    p.tube([(0, .010, .19), (0, .016, .68), (0, .0, 1.01)], .0042, 'bois_clair', 7); p.tube([(-.43, -.004, .68), (0, .010, .68), (.43, -.004, .68)], .0042, 'bois_clair', 7); p.tube([H, D, B, G], .0022, 'corde', 4, ferme=True); Q = courbe([(0, .006, .20), (.05, .004, .15), (-.02, .004, .10), (.06, .004, .055), (.14, .004, .010)], 6); p.tube(Q, .0018, 'corde', 5)
    for i in (5, 11, 17, 22):
        q = Q[i]
        for k in (-1, 1): p.brut([tuple(q + Vector(v)) for v in ((0, .0015, 0), (k * .032, .004, .016), (k * .032, .004, -.012), (0, -.0015, 0), (k * .032, .001, .016), (k * .032, .001, -.012))], [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], ('rideau', 'orange_tissu')[i % 2])


@fiche('raquettes_neige', 'Raquettes à neige', (.50, .86, .06), 1.6, 36, 'route', 'peu commun', ('haute', 'toundra', 'montagne'), 'bois_clair', ['bois_clair', 'noyer', 'rouge'], wall=True, lot=True)
def _(p, o):
    for k in (-1, 1):
        x0 = k * .13; C = courbe([(0, 0, .02), (.018, 0, .20), (.085, 0, .42), (.105, 0, .62), (.070, 0, .79), (0, 0, .85), (-.070, 0, .79), (-.105, 0, .62), (-.085, 0, .42), (-.018, 0, .20)], 4, True); p.tube([(x0 + q.x, -.012, q.z) for q in C], .0105, 'bois_clair', 8, ferme=True)
        L = lambda z: max((abs(q.x) for q in C if abs(q.z - z) < .035), default=.05)
        for z in (.44, .70): p.boite((2 * L(z), .010, .022), (x0, -.012, z), 'bois_clair', .003, 1, 0)
        for i in range(9): z = .475 + .025 * i; l = L(z); p.tube([(x0 - l, -.012, z), (x0 + l, -.012, z)], .0018, 'cuir', 4)
        for i in range(-3, 4): p.tube([(x0 + .026 * i, -.012, .44), (x0 + .026 * i, -.012, .70)], .0018, 'cuir', 4)
        for s in (-1, 1): p.tube([(x0 + s * .055, -.010, .70), (x0 + s * .012, -.010, .83)], .0018, 'cuir', 4); p.tube([(x0 + s * .06, -.010, .44), (x0 + s * .008, -.010, .22)], .0018, 'cuir', 4)
        p.boite((.085, .006, .09), (x0, -.006, .57), 'cuir', .002); p.lisse([(x0 - .045, -.006, .585), (x0 - .035, .022, .585), (x0 + .035, .022, .585), (x0 + .045, -.006, .585)], .006, 'cuir', 6, 4)
    # de loin : peu de traits, un peu plus épais que nature pour rester lisibles
    q = o.lointain()
    for k in (-1, 1): x0 = k * .13; q.tube([(x0 + a, -.012, z) for a, z in ((0, .02), (.085, .42), (.105, .62), (.06, .80), (0, .85), (-.06, .80), (-.105, .62), (-.085, .42))], .014, 'bois_clair', 3, ferme=True); q.boite((.18, .012, .25), (x0, -.012, .57), 'cuir', 0); [q.boite((2 * a, .014, .024), (x0, -.012, z), 'bois_clair', 0) for a, z in ((.085, .44), (.090, .70))]


construit('bivouac', 'Bivouac')
