"""Famille vie à bord : ce qui plie, se range et éclaire dans une caravane ou un car aménagé."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

PEINT = ['creme', 'vert', 'ocre', 'bleu', 'rouge', 'blanc']
BOISE = ['bois_clair', 'noyer', 'bois_peint']


@fiche('poches_murales', 'Vide-poches en toile', (.46, .72, .08), .6, 16, 'caravane', 'commun', (), 'toile', ['toile', 'jute', 'orange_tissu', 'velours_vert', 'rideau'], wall=True)
def _(p, o):
    p.tube([(-.235, 0, .69), (.235, 0, .69)], .008, 'bois_clair', 12); p.nappe(lambda u, v: ((.5 - u) * .44, .004 + .004 * sin(u * 9) * (1 - v), .02 + .675 * v), 12, 8, 'toile', None, .003); p.nappe(lambda u, v: ((.5 - u) * .44, .0095 * cos(2 * pi * v), .69 + .0095 * sin(2 * pi * v)), 8, 10, 'toile')
    for z, n in ((.045, 2), (.255, 3), (.465, 2)):
        w = .43 / n
        for i in range(n):
            x = -.215 + w * (i + .5); p.nappe(lambda u, v: (x + (.5 - u) * (w - .008), .006 + (.016 + .022 * v) * max(0, 1 - (2 * u - 1) ** 4) ** .5, z + .165 * v), 14, 5, 'toile', None, .0022); p.nappe(lambda u, v: (x + (.5 - u) * (w - .012), .006 + .017 * v * max(0, 1 - (2 * u - 1) ** 4) ** .5, z + .002), 12, 1, 'toile', None, .002)
            p.tube([(x + (.5 - u) * (w - .008), .007 + .038 * max(0, 1 - (2 * u - 1) ** 4) ** .5, z + .165) for u in (k / 14 for k in range(15))], .0032, 'creme_tissu', 6)
    for k in (-1, 1): p.lisse([(k * .20, 0, .697), (k * .10, -.002, .72), (0, -.002, .725)], .0022, 'corde', 6, 3)


@fiche('tablette_murale', 'Tablette murale rabattable', (.60, .42, .06), 3.4, 28, 'caravane', 'commun', (), 'bois_clair', BOISE, wall=True, verbe=('Déplier la tablette', 'Replier la tablette'), sans_volume=True)
def _(p, o):
    p.boite((.60, .022, .07), (0, -.012, .385), 'bois_clair', .003, 2, 0); p.boite((.05, .022, .33), (0, -.012, .185), 'bois_clair', .003, 2, 2); p.vis([(x, -.0005, .395) for x in (-.24, -.08, .08, .24)])
    q = o.mobile('plateau', (0, .005, .352), 'X', 90); q.boite((.58, .020, .345), (0, .012, .176), 'bois_clair', .004, 2, 0); [q.boite((.55, .003, .012), (0, .0235, z), 'noyer', .001, 1, 0) for z in (.03, .32)]
    for x in (-.20, .20): p.cyl(.0055, .055, (x, .004, .353), 'laiton', 10, 'X'); q.boite((.05, .003, .03), (x, .001, .335), 'laiton', .0008)
    p.cyl(.011, .012, (0, .002, .386), 'laiton', 16, 'Y', b=.002)


@fiche('etagere_rebord', 'Étagère à rebord de route', (.62, .24, .15), 2.2, 24, 'caravane', 'commun', (), 'bois_clair', BOISE, wall=True, surface=True, plan=.03)
def _(p, o):
    p.boite((.60, .135, .018), (0, 0, .020), 'bois_clair', .003, 2, 0); p.boite((.60, .014, .10), (0, -.062, .075), 'bois_clair', .003, 2, 0)
    for k in (-1, 1): p.flanc([(-.069, 0), (.069, 0), (.069, .075), (.055, .095), (-.02, .13), (-.045, .20), (-.069, .20)], .016, k * .300 - .008, 'bois_clair', .003, 1)
    p.tube([(-.297, .058, .072), (.297, .058, .072)], .0055, 'laiton', 10); [p.tube([(x, .058, .026), (x, .058, .072)], .004, 'laiton', 8) for x in (-.15, 0, .15)]
    for k in (-1, 1): p.boite((.024, .004, .045), (k * .24, -.069, .105), 'laiton', .001)


@fiche('patere_rabattable', 'Patères rabattables', (.56, .14, .05), 1.1, 18, 'caravane', 'commun', (), 'noyer', ['noyer', 'bois_clair', 'creme', 'vert'], wall=True, verbe=('Abattre les patères', 'Relever les patères'), sans_volume=True)
def _(p, o):
    p.boite((.56, .020, .13), (0, -.012, .070), 'noyer', .005, 2, 0)
    for i in range(4):
        x = -.21 + .14 * i; p.boite((.036, .006, .10), (x, .0005, .070), 'laiton', .002); [p.boite((.004, .016, .018), (x + k * .014, .009, .034), 'laiton', .001) for k in (-1, 1)]; p.cyl(.003, .034, (x, .012, .034), 'acier', 8, 'X')
        q = o.mobile(f'crochet_{i + 1}', (x, .012, .034), 'X', -80); q.lisse([(x, .012, .034), (x, .013, .075), (x, .015, .108)], .0052, 'laiton', 9, 4); q.boule(.0095, (x, .015, .112), 'laiton', 12, 8)


@fiche('meuble_chaussures', 'Meuble à chaussures à abattants', (.60, .82, .20), 14, 58, 'caravane', 'peu commun', (), 'bois_clair', ['bois_clair', 'creme', 'vert', 'ocre'], surface=True, conteneur=40)
def _(p, o):
    for k in (-1, 1): p.boite((.018, .177, .80), (k * .291, -.0085, .40), 'bois_clair', .002, 1, 2)
    p.boite((.60, .195, .020), (0, 0, .810), 'bois_clair', .004, 2, 0); p.boite((.564, .008, .78), (0, -.092, .41), 'bois_clair', 0, 1, 2); p.boite((.564, .15, .016), (0, -.012, .062), 'bois_clair', .001, 1, 0); p.boite((.564, .014, .05), (0, .055, .028), 'noir', .002, 1, 0); p.boite((.564, .15, .014), (0, -.012, .432), 'bois_clair', .001, 1, 0)
    for j, z in enumerate((.075, .445)):
        q = o.mobile('volet_' + 'BH'[j], (0, .072, z + .012), 'X', -78); q.facade(.560, .345, .016, (0, .088, z + .175), 'bois_clair', .006, .002); q.poignee((0, .088, z + .30), .12, 'laiton')
        [p.cyl(.004, .030, (k * .270, .072, z + .012), 'laiton', 8, 'X') for k in (-1, 1)]; [q.boite((.018, .020, .018), (k * .262, .072, z + .014), 'laiton', .001) for k in (-1, 1)]


@fiche('marche_coffre', 'Marche à coffre', (.56, .24, .36), 7.5, 36, 'caravane', 'commun', (), 'bois_clair', ['bois_clair', 'noyer', 'vert', 'creme'], surface=True, seat=True, conteneur=30, verbe=('Lever la marche', 'Rabattre la marche'))
def _(p, o):
    cuve(p, .54, .33, .205, (0, 0, 0), 'bois_clair', .016, .002); [p.boite((.05, .012, .03), (k * .20, -.170, .195), 'laiton', .001) for k in (-1, 1)]
    q = o.mobile('dessus', (0, -.170, .214), 'X', 82); q.dalle(.56, .36, .022, (0, .004, .207), 'bois_clair', .02, .004); q.boite((.48, .24, .003), (0, .01, .230), 'caoutchouc', .001); [q.boite((.47, .006, .003), (0, -.09 + .033 * i, .2325), 'caoutchouc', .001, 1, 0) for i in range(7)]
    p.lisse([(-.04, .166, .135), (-.035, .182, .125), (0, .186, .120), (.035, .182, .125), (.04, .166, .135)], .0045, 'cuir', 8, 4)
    q = o.lointain(); q.boite((.54, .33, .205), (0, 0, .1025), 'bois_clair', 0); q.boite((.56, .36, .022), (0, .004, .218), 'bois_clair', 0); q.boite((.48, .24, .005), (0, .01, .231), 'caoutchouc', 0)


@fiche('liseuse', 'Liseuse orientable', (.10, .20, .20), .5, 26, 'caravane', 'commun', (), 'laiton', ['laiton', 'noir', 'creme', 'vert', 'rouge'], wall=True, light=dict(color='#ffd6a0', power=.6))
def _(p, o):
    p.cyl(.042, .016, (0, -.085, .055), 'laiton', 32, 'Y', b=.004); p.cyl(.007, .012, (0, -.072, .038), 'noir', 10, 'Y'); p.lisse([(0, -.078, .062), (0, -.045, .065), (0, -.020, .095), (0, -.015, .135), (0, .012, .158), (0, .040, .150)], .0055, 'laiton', 10, 5); p.boule(.012, (0, .042, .150), 'laiton', 14, 10)
    M_ = T(0, .046, .146) @ R('X', 38)
    with p.en(M_): p.tour([(0, .012), (.014, .010), (.020, 0), (.024, -.030), (.040, -.075), (.0425, -.078), (.039, -.075), (.022, -.030), (.012, -.008), (0, -.008)], 'laiton', 30); p.boule(.017, (0, 0, -.036), 'lampe', 14, 10, (1, 1, 1.25)); p.cyl(.010, .022, (0, 0, -.014), 'noir', 12)
    l = o.allume()
    with l.en(M_): l.boule(.0182, (0, 0, -.036), 'lampe', 14, 10, (1, 1, 1.25))


@fiche('plafonnier', 'Plafonnier de caravane', (.28, .08, .28), .9, 24, 'caravane', 'commun', (), 'creme', ['creme', 'laiton', 'chrome'], hang=True, light=dict(color='#ffe2b8', power=1.1))
def _(p, o):
    p.tour([(0, .056), (.120, .056), (.136, .060), (.140, .068), (.134, .080), (0, .080)], 'creme', 44); p.tour([(0, 0), (.040, .003), (.080, .013), (.108, .031), (.121, .052), (.122, .058), (0, .058)], 'email', 44); p.tube(cercle(.1225, (0, 0, .055), 40), .0032, 'laiton', 6, ferme=True)
    p.tour([(0, -.012), (.006, -.010), (.008, -.003), (.004, .003), (0, .003)], 'laiton', 14); l = o.allume(); l.tour([(.009, -.0006), (.0405, .0022), (.081, .012), (.109, .0302), (.1215, .0505)], 'lampe', 44)


@fiche('reveil_voyage', 'Réveil de voyage à étui', (.085, .085, .045), .16, 24, 'voyageur', 'commun', (), 'cuir', ['cuir', 'rouge', 'vert', 'noir'], verbe=('Ouvrir l’étui', 'Fermer l’étui'), sans_volume=True)
def _(p, o):
    cuve_ = lambda q, y0, d: [q.boite((.085, d, .004), (0, y0, z), 'cuir', .0012, 2) for z in (.002, .083)] + [q.boite((.004, d, .078), (k * .0405, y0, .0425), 'cuir', .0012, 2) for k in (-1, 1)]
    cuve_(p, -.009, .026); p.boite((.081, .003, .081), (0, -.0205, .0425), 'cuir', .001); p.cyl(.034, .017, (0, -.010, .0425), 'laiton', 36, 'Y', b=.003); p.disque(.0305, (0, -.0010, .0425), 'horloge', 'imprime', 32); p.boite((.077, .004, .077), (0, -.008, .0425), 'velours_vert', .001)
    for a, l_ in ((35, .015), (-60, .022)):
        with p.en(T(0, -.0002, .0425), R('Y', a)): p.boite((.0018, .0008, l_), (0, 0, l_ / 2), 'noir', 0)
    q = o.mobile('volet', (0, .0045, .002), 'X', -112); cuve_(q, .0115, .012); q.boite((.081, .003, .081), (0, .0175, .0425), 'cuir', .001); q.boite((.020, .003, .012), (0, .0195, .075), 'laiton', .001)
    q = o.lointain(); q.boite((.085, .043, .085), (0, 0, .0425), 'cuir', 0); q.boite((.020, .003, .012), (0, .022, .075), 'laiton', 0)


@fiche('boite_couture', 'Boîte à couture', (.30, .20, .20), 1.4, 28, 'maison', 'commun', ('bocage', 'delta', 'steppe'), 'noyer', ['noyer', 'bois_clair', 'vert', 'rouge'], conteneur=6)
def _(p, o):
    cuve(p, .29, .19, .115, (0, 0, .010), 'noyer', .009, .002); [p.boule(.011, (a * .125, b * .078, .008), 'laiton', 12, 8, (1, 1, .75)) for a in (-1, 1) for b in (-1, 1)]
    q = o.mobile('couvercle', (0, -.096, .127), 'X', 100); cloche(q, .30, .20, .035, (0, 0, .126), 'noyer', .009, .002); q.lisse([(-.045, 0, .160), (-.040, 0, .185), (0, 0, .192), (.040, 0, .185), (.045, 0, .160)], .005, 'laiton', 9, 5); q.boite((.026, .004, .026), (0, .101, .137), 'laiton', .001); p.boite((.022, .004, .018), (0, .096, .112), 'laiton', .001)
    [p.cyl(.006, .040, (k * .09, -.099, .126), 'laiton', 10, 'X') for k in (-1, 1)]; c = o.contenu('fils')
    for i in range(8): x, y = -.105 + .070 * (i % 4), -.040 + .080 * (i // 4); [c.cyl(.017, .004, (x, y, z), 'bois_clair', 14) for z in (.021, .056)]; c.cyl(.0135, .034, (x, y, .0385), ('rouge', 'bleu', 'ocre', 'vert', 'creme', 'noir', 'orange', 'rose')[i], 14)
    q = o.lointain(); q.boite((.29, .19, .125), (0, 0, .0625), 'noyer', 0); q.boite((.30, .20, .035), (0, 0, .1435), 'noyer', 0); q.boite((.09, .012, .012), (0, 0, .186), 'laiton', 0); [q.boite((.010, .012, .028), (k * .042, 0, .172), 'laiton', 0) for k in (-1, 1)]; q.boite((.026, .008, .036), (0, .099, .128), 'laiton', 0)


@fiche('pharmacie_bord', 'Armoire à pharmacie', (.30, .38, .13), 2.6, 34, 'caravane', 'commun', (), 'blanc', ['blanc', 'creme', 'vert'], wall=True, conteneur=9, verbe=('Ouvrir la pharmacie', 'Fermer la pharmacie'))
def _(p, o):
    e = .008
    for k in (-1, 1): p.boite((e, .105, .37), (k * .146, -.010, .19), 'blanc', .002); p.boite((.284, .105, e), (0, -.010, .19 + k * .181), 'blanc', .002)
    p.boite((.284, .004, .354), (0, -.0605, .19), 'blanc', 0); p.boite((.284, .094, .005), (0, -.012, .19), 'blanc', .001)
    q = o.mobile('porte', (-.148, .043, .19), 'Z', 108); q.facade(.300, .380, .014, (0, .0497, .19), 'blanc', .012, .003)
    for d in ((.095, .003, .030), (.030, .003, .095)): q.boite(d, (0, .0573, .215), 'vinyl_vert', .0008)
    q.bouton((.125, .0567, .19), .010, 'chrome', 'Y', .016); [p.cyl(.004, .03, (-.150, .045, z), 'chrome', 8) for z in (.07, .31)]
    q = o.lointain(); q.boite((.30, .105, .37), (0, -.010, .19), 'blanc', 0); q.boite((.30, .014, .38), (0, .050, .19), 'blanc', 0); q.boite((.095, .006, .030), (0, .058, .215), 'vinyl_vert', 0); q.boite((.030, .006, .095), (0, .058, .215), 'vinyl_vert', 0)


@fiche('miroir_accordeon', 'Miroir à bras extensible', (.24, .30, .16), .8, 26, 'caravane', 'peu commun', (), 'laiton', ['laiton', 'chrome'], wall=True)
def _(p, o):
    p.boite((.030, .010, .15), (-.075, -.070, .13), 'laiton', .003, 2); p.vis([(-.075, -.0645, z) for z in (.075, .185)], 'acier', .004); [p.boite((.012, .020, .012), (-.075, -.057, z), 'laiton', .002) for z in (.10, .16)]
    P = [Vector((-.075, -.052, 0)), Vector((-.045, -.015, 0)), Vector((-.030, .015, 0)), Vector((0, .045, 0))]
    for a, b in zip(P, P[1:]):
        for z0, z1, dy in ((.095, .165, 0), (.165, .095, .0045)): p.tube([(a.x, a.y + dy, z0), (b.x, b.y + dy, z1)], .0036, 'laiton', 8)
        [p.cyl(.0045, .016, (b.x, b.y, z), 'acier', 10, 'Y') for z in (.095, .165)]
    p.tube([(0, .045, .078), (0, .045, .182)], .0048, 'laiton', 10); p.lisse([(0, .045, .13), (.01, .052, .13), (.012, .060, .15)], .005, 'laiton', 9, 3)
    with p.en(T(.012, .068, .15), R('X', -8)): p.cyl(.108, .010, (0, 0, 0), 'laiton', 44, 'Y', b=.003); p.cyl(.098, .002, (0, .0056, 0), 'miroir', 44, 'Y')


@fiche('pouf_coffre', 'Pouf à coffre capitonné', (.42, .42, .42), 6, 44, 'années 60', 'peu commun', (), 'velours', ['velours', 'velours_vert', 'skai', 'tweed', 'fleuri'], seat=True, conteneur=35, verbe=('Lever l’assise', 'Rabattre l’assise'))
def _(p, o):
    p.tour([(0, .030), (.194, .030), (.200, .040), (.200, .318), (.186, .318), (.186, .046), (0, .046)], 'velours', 44); [p.tour([(.200, z), (.2045, z + .008), (.200, z + .016)], 'laiton', 44) for z in (.045, .285)]
    for i in range(4): a = pi / 4 + pi / 2 * i; p.tourne((.135 * cos(a), .135 * sin(a), 0), 1, [(0, 0), (.013, 0), (.021, .032), (0, .032)], 'noyer', 14)
    q = o.mobile('assise', (0, -.196, .322), 'X', 88); q.nappe(lambda u, v: ((.205 * sin(pi / 2 * v) ** .55) * cos(2 * pi * u), (.205 * sin(pi / 2 * v) ** .55) * sin(2 * pi * u), .345 + .066 * cos(pi / 2 * v) ** .7 - .007 * (1 + cos(12 * pi * u)) * sin(pi * v) ** 2), 48, 10, 'velours'); q.tour([(0, .320), (.198, .320), (.205, .326), (.205, .346)], 'velours', 48); q.boule(.014, (0, 0, .4095), 'velours', 14, 8, (1, 1, .6)); q.tube(cercle(.2055, (0, 0, .336), 40), .004, 'laiton', 6, ferme=True)


@fiche('paravent_pliant', 'Paravent à trois feuilles', (1.26, 1.60, .10), 8, 62, 'maison', 'peu commun', ('mediterranee', 'delta', 'bocage'), 'noyer', ['noyer', 'bois_clair', 'noir'], verbe=('Plier le paravent', 'Déplier le paravent'), sans_volume=True)
def _(p, o):
    def feuille(q, x0):
        for x in (x0 + .012, x0 + .398): q.boite((.024, .022, 1.60), (x, 0, .80), 'noyer', .003, 1, 2)
        for z in (.10, .60, 1.575): q.boite((.370, .020, .030), (x0 + .205, 0, z), 'noyer', .003, 1, 0)
        for z0, z1 in ((.115, .585), (.615, 1.56)): q.nappe(lambda u, v: (x0 + .390 - .370 * u, .002 + .003 * sin(9 * pi * u), z0 + (z1 - z0) * v), 27, 2, 'fleuri', None, .002)
    feuille(p, -.205); a = o.mobile('feuille_G', (.2075, .011, .80), 'Z', 66); feuille(a, .2100); b = o.mobile('feuille_D', (-.2075, .011, .80), 'Z', -66); feuille(b, -.6200)
    for k in (-1, 1):
        for z in (.25, .80, 1.38): p.cyl(.0055, .06, (k * .2075, .012, z), 'laiton', 10)
    q = o.lointain(); [q.boite((.375, .010, 1.50), (x, 0, .82), 'fleuri', 0) for x in (-.415, 0, .415)]; [q.boite((.045, .022, 1.60), (x, 0, .80), 'noyer', 0) for x in (-.605, -.2075, .2075, .605)]; q.boite((1.24, .018, .03), (0, 0, .60), 'noyer', 0)


@fiche('rideau_perles', 'Rideau de perles de bois', (.76, 1.90, .04), 2.4, 38, 'années 60', 'peu commun', ('mediterranee', 'delta', 'plages'), 'noyer', ['noyer', 'bois_clair'], wall=True)
def _(p, o):
    p.boite((.76, .026, .045), (0, 0, 1.877), 'noyer', .004, 2, 0)
    for i in range(17):
        x = -.36 + .045 * i; r = p.rnd; dx = r.uniform(-.004, .004); f = lambda t: x + dx * t * t; p.tube([(f(t), .002 * sin(i), 1.858 - 1.84 * t) for t in (0, 1)], .0022, 'corde', 4)
        for j in range(17):
            t = (j + .5 + .3 * (i % 2)) / 17.6; z = 1.858 - 1.84 * t; m = ('noyer', 'bois_clair', 'vinyl_ocre', 'noyer', 'vinyl_vert', 'bois_clair')[(j + abs(i - 8) // 2) % 6]
            if j % 2: p.cyl(.0092, .085, (f(t), .002 * sin(i), z), m, 5)
            else: p.boule(.0165, (f(t), .002 * sin(i), z), m, 6, 4)
    q = o.lointain(); q.boite((.76, .026, .045), (0, 0, 1.877), 'noyer', 0)
    for i in range(17): q.boite((.017, .010, 1.83), (-.36 + .045 * i, 0, .94), ('noyer', 'bois_clair', 'noyer', 'vinyl_ocre')[i % 4], 0)


@fiche('porte_revues', 'Porte-revues en fil', (.36, .34, .22), 1.1, 20, 'années 60', 'commun', (), 'noir', ['noir', 'laiton', 'blanc'])
def _(p, o):
    for k in (-1, 1):
        q = [(k * .16 * 1, y, z) for y, z in ((-.105, .012), (-.02, .16), (-.085, .33))]
        p.lisse([(k * .15, .10, .008), (k * .15, .02, .10), (k * .15, -.085, .33)], .005, 'noir', 9, 4); p.lisse([(k * .15, -.10, .008), (k * .15, -.02, .10), (k * .15, .085, .33)], .005, 'noir', 9, 4); p.boule(.009, (k * .15, .10, .009), 'laiton', 10, 7); p.boule(.009, (k * .15, -.10, .009), 'laiton', 10, 7)
    for s in (-1, 1): p.tube([(-.15, s * .085, .33), (.15, s * .085, .33)], .005, 'noir', 9)
    p.nappe(lambda u, v: ((.5 - u) * .296, -.084 + .168 * v, .328 - .235 * max(0, 1 - (2 * v - 1) ** 2) ** .6), 8, 18, 'cuir', None, .003); [p.tube([(-.15, k * .022, .0975), (.15, k * .022, .0975)], .004, 'noir', 8) for k in (-1, 1)]


@fiche('seche_linge_mural', 'Étendoir mural rabattable', (.62, .34, .08), 2, 26, 'caravane', 'commun', (), 'bois_clair', ['bois_clair', 'creme'], wall=True, verbe=('Déployer l’étendoir', 'Replier l’étendoir'), sans_volume=True)
def _(p, o):
    p.boite((.62, .018, .06), (0, -.026, .30), 'bois_clair', .004, 2, 0); [p.boite((.024, .018, .30), (k * .285, -.026, .16), 'bois_clair', .003, 1, 2) for k in (-1, 1)]; p.boite((.55, .014, .024), (0, -.026, .02), 'bois_clair', .003, 1, 0)
    for k in (-1, 1): p.cyl(.006, .05, (k * .262, -.009, .285), 'laiton', 10, 'X')
    q = o.mobile('cadre', (0, -.009, .285), 'X', 90)
    for k in (-1, 1): q.boite((.018, .016, .265), (k * .245, .0, .155), 'bois_clair', .003, 1, 2); q.cyl(.0055, .03, (k * .250, -.009, .285), 'acier', 8, 'X'); q.boite((.018, .024, .02), (k * .245, -.004, .282), 'bois_clair', .003)
    for i in range(6): q.cyl(.0052, .482, (0, .0, .040 + .043 * i), 'bois_clair', 10, 'X')


@fiche('bidon_robinet', 'Bidon d’eau à robinet', (.30, .38, .26), 1.6, 22, 'camping', 'commun', (), 'vinyl_bleu', ['vinyl_bleu', 'vinyl_blanc', 'vinyl_vert', 'vinyl_orange'], sans_volume=True)
def _(p, o):
    L = [(z, w, d) for z, w, d in ((0, .150, .125), (.012, .27, .215), (.035, .284, .230), (.09, .288, .234), (.10, .280, .226), (.115, .280, .226), (.125, .288, .234), (.20, .288, .234), (.21, .280, .226), (.225, .280, .226), (.235, .288, .234), (.285, .284, .230), (.315, .25, .195), (.325, .16, .12))]
    p.loft([anneau(w, d, min(w, d) * .22, z, (0, -.015), 5) for z, w, d in L], 'vinyl_bleu', True, True); p.cyl(.032, .034, (.075, -.015, .335), 'vinyl_blanc', 24, b=.004); p.cyl(.026, .026, (.075, -.015, .318), 'vinyl_bleu', 20)
    p.lisse([(-.105, -.015, .305), (-.10, -.015, .355), (-.05, -.015, .368), (.005, -.015, .355), (.018, -.015, .312)], .012, 'vinyl_bleu', 12, 5); p.cyl(.017, .030, (0, .112, .055), 'vinyl_blanc', 18, 'Y', b=.002); p.cyl(.010, .030, (0, .136, .055), 'vinyl_blanc', 14, 'Y'); p.cyl(.009, .034, (0, .142, .042), 'vinyl_blanc', 14)
    q = o.mobile('robinet', (0, .142, .066), 'Z', 90); q.cyl(.006, .016, (0, .142, .066), 'vinyl_rouge', 12); q.boite((.040, .010, .008), (0, .142, .076), 'vinyl_rouge', .003, 2)


@fiche('cle_ancienne', 'Clé ancienne sur son étiquette', (.10, .010, .15), .06, 6, 'brocante', 'peu commun', (), 'laiton', ['laiton', 'acier', 'cuivre', 'rouille'])
def _(p, o):
    p.tube([(0, -.030, .0045), (0, .040, .0045)], .0030, 'laiton', 10); [p.cyl(.0046, .0030, (0, y, .0045), 'laiton', 12, 'Y', b=.001) for y in (-.020, -.014, .012)]
    for x, y in ((-.0085, -.0335), (.0085, -.0335), (0, -.043)): p.tube(cercle(.0072, (x, y, .0045), 16), .0021, 'laiton', 6, ferme=True)
    for y, l_ in ((.0275, .013), (.0355, .015)): p.boite((l_, .0052, .0032), (l_ / 2, y, .0045), 'laiton', .0006)
    p.boite((.0030, .0050, .0032), (.0115, .0315, .0045), 'laiton', .0005); p.lisse([(0, -.046, .0060), (-.012, -.060, .0020), (-.008, -.078, .0024), (.004, -.066, .0060), (.003, -.050, .0070)], .0009, 'corde', 5, 5)
    with p.en(T(-.012, -.094, .0008), R('Z', 14)): p.plaque([(-.017, -.024), (.017, -.024), (.017, .014), (.009, .024), (-.009, .024), (-.017, .014)], .0014, 'carton', 0); p.tube(cercle(.0034, (0, .0165, .0014), 14), .0008, 'laiton', 5, ferme=True); [p.boite((.022 - .005 * i, .0008, .0006), (-.001 * i, .004 - .008 * i, .0014), 'noir', 0) for i in range(3)]


construit('vie', 'Vie à bord')
