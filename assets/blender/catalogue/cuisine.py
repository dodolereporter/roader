"""Famille cuisine : modules de 82 cm sous plan, placards hauts, vaisselle suspendue. Plan de travail fini à 86 cm."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

BOISERIES = ['bois_clair', 'noyer', 'vert', 'creme', 'ocre', 'bleu', 'rouge', 'bois_peint']
Z, D, Y0, YF = .82, .52, -.01, .25   # hauteur, profondeur des caissons, recul, plan des façades


def plan_inox(p, w, d=.54, z=Z, ep=.04, n=5):
    """Départ du plan inox : anneaux extérieurs, à poursuivre par une cuve ou un dessus plein."""
    return [anneau(w, d, .012, z, n=n), anneau(w, d, .012, z + ep - .006, n=n), anneau(w - .006, d - .006, .010, z + ep, n=n)]


def dosseret(p, w, z): p.nappe(lambda u, v: (w * (.5 - u), -.27 + .014 - .012 * min(1, v * 6) ** .5, z + .055 * v), 1, 6, 'inox', ep=.004)


@fiche('cuisine_evier', 'Évier de caravane', (.60, 1.08, .54), 17, 85, 'caravane', 'commun', ('bocage', 'montagne', 'plaine'), 'vert', BOISERIES, surface=True, plan=.86)
def _(p, o):
    caisson(p, .60, Z, D, etageres=(.40,), y0=Y0, dessus=False); a = plan_inox(p, .60); c = (-.02, .025); z = .86
    a += [anneau(.47, .39, .06, z, c), anneau(.455, .375, .055, z - .004, c), anneau(.44, .36, .055, z - .02, c), anneau(.42, .34, .06, z - .13, c), anneau(.38, .30, .07, z - .152, c), anneau(.10, .10, .05, z - .158, c), anneau(.06, .06, .03, z - .160, c)]; p.loft(a, 'inox', haut=True)
    p.tube(cercle(.034, (c[0], c[1], z - .1565), 20), .003, 'chrome', 6, ferme=True); [p.cyl(.004, .002, (c[0] + .015 * cos(k * 1.57), c[1] + .015 * sin(k * 1.57), z - .158), 'noir', 8) for k in range(4)]
    dosseret(p, .60, z)
    p.tourne((.22, -.205, z), .024, [(0, 0), (1, 0), (1, .005), (.75, .010), (.62, .014), (.62, .055), (.52, .062), (0, .064)], 'chrome')
    p.lisse([(.22, -.205, z + .05), (.22, -.205, z + .15), (.20, -.185, z + .205), (.145, -.13, z + .212), (.105, -.09, z + .185), (.10, -.085, z + .165)], .0095, 'chrome', 14, 6); p.cyl(.0115, .012, (.10, -.085, z + .160), 'chrome', 14, b=.002)
    p.cyl(.006, .05, (.247, -.205, z + .040), 'chrome', 10, 'X'); p.boule(.010, (.274, -.205, z + .040), 'noir', 10, 8)
    # savon et brosse, laissés là
    p.coussin((.062, .042, .022), (-.235, -.215, z + .012), 'savon', .010, .003, (3, 3))
    for k, x in ((True, -.30), (False, .30)): porte(o, 'porte_' + ('G' if k else 'D'), min(x, 0), max(x, 0), .10, Z - .012, YF, k)
    p.tube([(-.02, .02, .70), (-.02, .02, .60), (-.02, -.10, .56), (-.02, -.10, .62), (-.02, -.22, .62)], .018, 'creme', 10); p.boite((.16, .16, .22), (.17, .04, .22), 'olive', .02)


def bruleur(p, x, y, z, r):
    p.tourne((x, y, z), r, [(0, 0), (1.5, 0), (1.55, .002), (1.45, .005), (1.05, .006), (1.0, .014), (.92, .017), (0, .017)], ['inox'] * 4 + ['laiton'] * 3); p.tourne((x, y, z + .016), r, [(0, 0), (.95, 0), (.98, .004), (.85, .009), (0, .010)], 'noir')


@fiche('cuisine_plaque', 'Plaque à gaz et tiroirs', (.60, .905, .54), 23, 95, 'caravane', 'commun', ('bocage', 'plaine', 'delta'), 'vert', BOISERIES, surface=True, plan=.89)
def _(p, o):
    caisson(p, .60, Z, D, y0=Y0, dessus=False); a = plan_inox(p, .60); z = .86
    a += [anneau(.52, .43, .02, z, (0, .01)), anneau(.51, .42, .02, z - .008, (0, .01)), anneau(.49, .40, .02, z - .010, (0, .01))]; p.loft(a, 'inox', haut=True); dosseret(p, .60, z)
    for x, r in ((-.135, .042), (.135, .032)):
        bruleur(p, x, .035, z - .010, r)
        for k in (-1, 1): p.lisse([(x - .115, .035 + k * .115, z + .022), (x + .115, .035 + k * .115, z + .022)], .0045, 'noir', 6, 1); p.lisse([(x + k * .115, .035 - .115, z + .022), (x + k * .115, .035 + .115, z + .022)], .0045, 'noir', 6, 1)
        for a_ in range(4): w = pi / 2 * a_; p.boite((.075, .008, .010) if a_ % 2 == 0 else (.008, .075, .010), (x + .080 * cos(w), .035 + .080 * sin(w), z + .027), 'noir', .002)
        for kx in (-1, 1):
            for ky in (-1, 1): p.cyl(.004, .030, (x + kx * .115, .035 + ky * .115, z + .007), 'noir', 8)
    for i, x in enumerate((-.09, 0, .09)): p.tourne((x, .225, z), .015, [(0, 0), (1, 0), (1, .012), (.85, .016), (0, .016)], 'noir', 18); p.boite((.004, .022, .006), (x, .225, z + .018), 'chrome', .001)
    def couverts(q, x, y, z0):
        for i in range(7): q.lisse([(x - .2 + i * .035, y - .30, z0 + .006), (x - .2 + i * .035, y - .15, z0 + .012), (x - .2 + i * .035, y - .09, z0 + .008)], [.006] * 5 + [.003] * 5 + [.009], 'inox', 6, 5)
    tiroir(o, 'tiroir_1', .60, .15, .42, (0, .730), YF, dedans=couverts); tiroir(o, 'tiroir_2', .60, .27, .42, (0, .52), YF)
    p2 = tiroir(o, 'tiroir_3', .60, .28, .42, (0, .243), YF)
    l = o.allume(); [flamme(l, (x + r * 1.0 * cos(k * pi / 8), .035 + r * 1.0 * sin(k * pi / 8), z + .002), .0045, .020, 'gaz', 6) for x, r in ((-.135, .042),) for k in range(16)]


@fiche('cuisine_frigo', 'Petit frigo émaillé', (.45, .82, .52), 21, 110, 'caravane', 'peu commun', ('bocage', 'mediterranee', 'plages'), 'creme', ['creme', 'vert', 'orange', 'bleu', 'rouge', 'rose'], surface=True, light=dict(color='#eaf4ff', power=.25))
def _(p, o):
    w, h, d = .45, .82, .475; yb = -.27; ym = yb + d / 2
    for k in (-1, 1): p.boite((.020, d, h - .045), (k * (w / 2 - .010), ym, .04 + (h - .045) / 2), 'creme', .008, 3)
    p.boite((w - .01, .02, h - .045), (0, yb + .01, .04 + (h - .045) / 2), 'creme', .004); p.boite((w, d, .022), (0, ym, h - .011), 'creme', .009, 3); p.boite((w - .01, d, .02), (0, ym, .052), 'creme', .004)
    # cuve intérieure claire et clayettes
    y1 = yb + d
    for k in (-1, 1): p.boite((.028, .40, .70), (k * (w / 2 - .016), y1 - .205, .42), 'blanc', .004)
    for z in (.075, .765): p.boite((w - .03, .40, .03), (0, y1 - .205, z), 'blanc', .004)
    p.boite((w - .05, .02, .69), (0, y1 - .40, .42), 'blanc', 0)
    for z in (.30, .50):
        for i in range(11): p.tube([(-.18 + .036 * i, y1 - .38, z), (-.18 + .036 * i, y1 - .065, z)], .0022, 'chrome', 5)
        for y in (-.38, -.065): p.tube([(-.195, y1 + y, z), (.195, y1 + y, z)], .003, 'chrome', 6)
    p.boite((.36, .26, .13), (0, y1 - .22, .165), 'verre', .01); c = o.contenu('nourriture'); [c.boule(.036, (-.11 + .073 * i, y1 - .20 + .03 * (i % 2), .14), 'fruit', 14, 10) for i in range(4)]
    bocal(c, (-.12, y1 - .2, .503), .034, .11); bocal(c, (-.03, y1 - .22, .503), .034, .11, dedans='fruit'); c.tourne((.10, y1 - .2, .503), .034, [(0, 0), (1, .002), (1, .15), (.4, .20), (.4, .235), (0, .235)], 'verre_teinte'); p.boite((.05, .02, .012), (0, y1 - .38, .735), 'lampe', .004)
    c.boite((.16, .12, .055), (-.05, y1 - .2, .33), 'carton', .004)
    for x in (-.17, .17):
        for y in (-.18, .13): p.cyl(.016, .04, (x, y, .02), 'noir', 12)
    q = o.mobile('porte', (-w / 2, y1, h / 2), 'Z', 105); q.facade(w, .765, .042, (0, y1 + .026, .432), 'creme', .022, .008, 2); q.tube([(x, y1 + .002, .432 + z) for x, z in arrondi(w - .030, .735, .02, 5)], .0050, 'caoutchouc', 8, ferme=True)
    # contre-porte claire : panneau embouti, balconnets et barres de retenue
    q.facade(w - .050, .715, .012, (0, y1 + .001, .432), 'blanc', .018, .004, 0)
    for z, hb in ((.120, .070), (.360, .055), (.580, .050)):
        q.boite((.350, .052, .008), (0, y1 - .029, z), 'blanc', .003); q.boite((.350, .006, hb), (0, y1 - .053, z + hb / 2 - .004), 'blanc', .0025, 2); [q.boite((.007, .052, hb), (k * .1745, y1 - .029, z + hb / 2 - .004), 'blanc', .0025, 2) for k in (-1, 1)]
        q.tube([(-.1745, y1 - .006, z + hb + .022), (-.1745, y1 - .053, z + hb + .022), (.1745, y1 - .053, z + hb + .022), (.1745, y1 - .006, z + hb + .022)], .0028, 'chrome', 7); [q.tube([(k * .1745, y1 - .050, z + hb - .008), (k * .1745, y1 - .050, z + hb + .022)], .0026, 'chrome', 6) for k in (-1, 1)]
    q.image(.36, .624, (0, y1 + .0475, .425), 'frigo', 'imprime_email'); q.lisse([(.20, y1 + .045, .70), (.20, y1 + .068, .69), (.20, y1 + .070, .60), (.20, y1 + .068, .51), (.20, y1 + .045, .50)], .007, 'chrome', 10, 4); q.boite((.030, .012, .23), (.20, y1 + .048, .60), 'chrome', .004)
    q.boite((w, .006, .012), (0, y1 + .046, .795), 'chrome', .002)


@fiche('cuisine_portes', 'Meuble bas à deux portes', (.60, .82, .52), 14, 55, 'caravane', 'commun', ('bocage', 'plaine', 'foret'), 'vert', BOISERIES, surface=True)
def _(p, o):
    caisson(p, .60, Z, D, etageres=(.43,), y0=Y0); y = YF
    porte(o, 'porte_G', -.30, 0, .10, .815, y, True); porte(o, 'porte_D', 0, .30, .10, .815, y, False)
    c = o.contenu('vaisselle')
    for i in range(6): c.tourne((-.13, 0, .117 + .008 * i), .105, [(0, 0), (.55, 0), (.6, .003), (1, .014), (1, .017), (.6, .007), (0, .006)], 'ceramique', 28)
    casserole(c, T(.13, -.02, .117) @ R('Z', 115), .10, .10, 'orange'); [tasse(c, T(-.2 + .11 * i, .06, .439) @ R('Z', 60), 'email', motif=False, seg=18) for i in range(4)]


@fiche('cuisine_tiroirs', 'Meuble bas à tiroirs', (.40, .82, .52), 15, 60, 'caravane', 'commun', ('bocage', 'plaine', 'montagne'), 'vert', BOISERIES, surface=True)
def _(p, o):
    caisson(p, .40, Z, D, y0=Y0); y = YF
    for i, (z, h) in enumerate(((.735, .155), (.565, .18), (.345, .255), (.158, .115))): tiroir(o, f'tiroir_{i + 1}', .40, h, .42, (0, z), y)


@fiche('plan_travail', 'Plan de travail', (1.20, .04, .54), 12, 30, 'caravane', 'commun', (), 'bois_clair', ['bois_clair', 'noyer', 'vieux_bois'], surface=True)
def _(p, o):
    p.dalle(1.194, .534, .036, (0, 0, 0), 'bois_clair', .02, .004); p.tube([(x, y, .019) for x, y in arrondi(1.193, .533, .02, 5)], .0135, 'alu', 8, ferme=True)
    p.boite((1.0, .3, .004), (0, 0, .038), 'bois_clair', .0015); [p.boite((.05, .002, .001), (-.35 + .012 * i, .05 + .015 * i, .0402), 'bois', 0) for i in range(5)]


@fiche('placard_haut', 'Placard haut aux angles ronds', (.80, .42, .30), 10, 55, 'caravane', 'commun', ('bocage', 'montagne', 'falaises'), 'bois_clair', BOISERIES, wall=True, surface=True)
def _(p, o):
    caisson(p, .80, .42, .28, plinthe=0, etageres=(.21,), y0=-.01); y = .13
    porte(o, 'porte_G', -.40, 0, .004, .418, y, True, 'bois_clair', 'trou', r=.055, fil=0); porte(o, 'porte_D', 0, .40, .004, .418, y, False, 'bois_clair', 'trou', r=.055, fil=0)
    c = o.contenu('epicerie'); [bocal(c, (-.32 + .085 * i, 0, .019), .037, .13 + .02 * (i % 3), dedans=('terre_cuite', 'paille', 'savon', 'terre', 'fruit')[i % 5], niveau=.45 + .07 * i) for i in range(4)]
    p.boite((.05, .012, .42), (0, .120, .21), 'bois_clair', .001)
    for i in range(3): c.boite((.10, .09, .16), (.09 + .115 * i, 0, .099), ('ocre', 'bleu', 'rouge')[i], .004); c.image(.094, .05, (.09 + .115 * i, .0457, .10), f'boite_{i + 1}')
    [tasse(c, T(-.3 + .12 * i, 0, .218) @ R('Z', 50 - i * 20), seg=18, motif=i % 2 == 0) for i in range(5)]


@fiche('etagere_barre', 'Étagère à barre de retenue', (.60, .30, .20), 4, 25, 'caravane', 'commun', (), 'bois_clair', ['bois_clair', 'noyer', 'creme', 'vert'], wall=True, surface=True)
def _(p, o):
    for k in (-1, 1): p.flanc([(-.10, 0), (.02, 0), (.085, .035), (.10, .10), (.10, .16), (.06, .20), (.035, .27), (0, .30), (-.10, .30)], .018, k * .291 - .009, 'bois_clair')
    for z in (.03, .19): p.boite((.566, .18, .016), (0, -.008, z), 'bois_clair', .002, 1, 0); p.lisse([(-.282, .088 if z < .1 else .036, z + .05), (.282, .088 if z < .1 else .036, z + .05)], .004, 'laiton', 8, 1)
    p.boite((.566, .010, .05), (0, -.093, .275), 'bois_clair', .002)


@fiche('barre_tasses', 'Barre à crochets et tasses', (.62, .22, .125), 1.8, 22, 'caravane', 'commun', ('montagne', 'bocage', 'foret'), 'email', ['email', 'vert', 'orange', 'bleu', 'ocre'], wall=True)
def _(p, o):
    p.lisse([(-.30, 0, .19), (.30, 0, .19)], .0062, 'chrome', 10, 1)
    for k in (-1, 1): p.cyl(.017, .006, (k * .27, -.059, .19), 'chrome', 16, 'Y', b=.0015); p.lisse([(k * .27, -.058, .19), (k * .27, -.02, .19), (k * .27, 0, .19)], .005, 'chrome', 8, 2); p.boule(.009, (k * .302, 0, .19), 'chrome', 10, 8)
    def crochet(x, z=.19, l=.055): p.lisse([(x, .0095, z - .002), (x, .004, z + .0085), (x, -.0075, z + .005), (x, -.009, z - .02), (x, -.004, z - l + .012), (x, .006, z - l), (x, .016, z - l + .012)], .0022, 'noir', 6, 4)
    for i, x in enumerate((-.20, -.09)): crochet(x); tasse(p, T(x, .011, .146) @ R('X', -8) @ R('Z', -90) @ R('Y', 90) @ T(-.066, 0, -.0425), 'email' if i else 'vert')
    # fouet, louche et spatule
    crochet(.03); p.lisse([(.03, .006, .138), (.03, .006, .03)], .0035, 'inox', 6, 1); [p.lisse([(.03, .006, .07), (.03 + .020 * cos(a), .006 + .020 * sin(a), .035), (.03 + .015 * cos(a), .006 + .015 * sin(a), .010), (.03, .006, .002)], .0011, 'inox', 4, 5) for a in (pi * k / 4 for k in range(8))]; p.lisse([(.03, .006, .138), (.03, .006, .08)], .0065, 'bois', 8, 1)
    crochet(.12); p.boite((.012, .003, .12), (.12, .006, .078), 'inox', .001); p.boite((.060, .0025, .07), (.12, .006, .036), 'inox', .001); [p.boite((.004, .004, .045), (.102 + .009 * i, .006, .038), 'noir', .001) for i in range(5)]
    crochet(.205); p.boite((.010, .003, .10), (.205, .006, .088), 'inox', .001); p.boule(.032, (.205, .022, .032), 'inox', 18, 12, (1, .62, 1), lambda v: Vector((v.x, min(v.y, .25), v.z)))


@fiche('lampe_placard', 'Réglette sous placard', (.28, .045, .12), .5, 18, 'caravane', 'commun', (), 'creme', ['creme', 'bois_clair', 'vert'], wall=True, light=dict(color='#ffc27a', power=.6))
def _(p, o):
    p.loft([anneau(.23, .075, .012, .004), anneau(.262, .104, .016, .012), anneau(.28, .12, .018, .020), anneau(.28, .12, .018, .042), anneau(.274, .114, .016, .045)], 'creme', haut=True); p.dalle(.232, .077, .005, (0, 0, .001), 'lampe', .012, .001)
    p.boite((.022, .006, .010), (.10, .061, .031), 'noir', .002)


@fiche('cafetiere', 'Cafetière à bascule', (.17, .235, .10), .7, 24, 'route', 'commun', ('mediterranee', 'plages'), 'alu', ['alu', 'cuivre', 'rouge', 'noir'])
def _(p, o):
    n = 8
    with p.en(R('Z', 22.5)):
        p.tour([(0, 0), (.046, 0), (.049, .004), (.039, .088), (.040, .094)], 'alu', n); p.tour([(.040, .094), (.042, .097), (.042, .106), (.038, .110)], 'alu', n); p.tour([(.036, .110), (.049, .188), (.050, .191), (.047, .192), (.0, .192)], 'alu', n); p.tour([(.050, .191), (.049, .196), (.02, .208), (0, .210)], 'alu', n)
    p.tour([(0, .208), (.006, .209), (.006, .215), (.012, .222), (.010, .232), (0, .235)], 'noir', 14); p.brut([(-.042, .012, .188), (-.062, 0, .192), (-.042, -.012, .188), (-.040, 0, .165)], [[0, 1, 3], [1, 2, 3], [0, 2, 1]], 'alu')
    p.lisse([(.044, 0, .184), (.068, 0, .190), (.092, 0, .176), (.096, 0, .130), (.090, 0, .112)], [.006] * 4 + [.007] * 14 + [.0085] * 3, 'noir', 10, 5); p.cyl(.006, .004, (0, .037, .05), 'laiton', 12, 'Y')


@fiche('pile_assiettes', 'Pile d’assiettes en grès', (.25, .11, .25), 3.2, 20, 'caravane', 'commun', (), 'ceramique', ['ceramique', 'vert', 'ocre', 'bleu'])
def _(p, o):
    def a(r, z, m, k): p.tourne((k * .002, -k * .001, z), r, [(0, .002), (.5, .002), (.52, 0), (.58, 0), (.60, .004), (.95, .018), (1, .021), (.99, .023), (.95, .022), (.62, .008), (0, .006)], [m] * 5 + ['terre_cuite'] * 2 + [m] * 3, 40)
    for i in range(5): a(.125, i * .010, 'ceramique', (-1) ** i * i)
    for i in range(3): p.tourne((.004 * (i - 1), .003 * i, .048 + i * .012), .078, [(0, .003), (.42, .003), (.45, 0), (.55, 0), (.75, .012), (.95, .030), (1, .040), (.98, .0405), (.92, .031), (.70, .015), (0, .007)], [('ceramique', 'ocre', 'ceramique')[i]] * 5 + ['terre_cuite'] * 2 + [('ceramique', 'ocre', 'ceramique')[i]] * 3, 36)


@fiche('egouttoir', 'Égouttoir garni', (.40, .27, .28), 3, 20, 'caravane', 'commun', (), 'ceramique', ['ceramique', 'ocre', 'vert'])
def _(p, o):
    p.loft([anneau(.40, .28, .03, 0), anneau(.40, .28, .03, .012), anneau(.385, .265, .025, .013), anneau(.38, .26, .025, .005)], 'bois_clair', True, True)
    for z in (.03, .09): p.tube([(x, y, z) for x, y in arrondi(.36, .24, .03, 5)], .0028, 'chrome', 6, ferme=True)
    for i in range(12):
        x = -.165 + .030 * i; p.lisse([(x, -.12, .09), (x, -.118, .03), (x, -.10, .024), (x, .10, .024), (x, .118, .03), (x, .12, .09)], .0018, 'chrome', 5, 3)
    for i in range(5):
        with p.en(T(-.13 + .03 * i, -.02, .135), R('Y', 78)): p.tourne((0, 0, 0), .105, [(0, .002), (.55, .002), (.58, 0), (.95, .014), (1, .017), (.95, .018), (.6, .006), (0, .006)], 'ceramique', 32)
    with p.en(T(.09, -.05, .033)): tasse(p, T(0, 0, .085) @ R('X', 180) @ R('Z', 40), 'email')
    with p.en(T(.12, .07, .03)): p.tour([(0, .004), (.030, .004), (.031, .0), (.033, .003), (.037, .11), (.0355, .11), (.031, .008), (0, .008)], 'verre', 20); [p.lisse([(.012 * cos(a), .012 * sin(a), .01), (.022 * cos(a), .022 * sin(a), .13), (.028 * cos(a), .028 * sin(a), .17 + .02 * (k % 3))], [.0025] * 5 + [.003] * 3 + [.007, .008, .004], ('inox', 'bois', 'inox')[k % 3], 6, 5) for k, a in enumerate((.3, 1.4, 2.6, 3.9, 5.2))]


@fiche('bocaux', 'Bocaux et boîtes d’épicerie', (.42, .24, .13), 2.6, 22, 'caravane', 'commun', ('bocage', 'mediterranee', 'steppe'), None, None, lot=True)
def _(p, o):
    bocal(p, (-.155, 0, 0), .050, .20, dedans='savon', niveau=.55); bocal(p, (-.050, .008, 0), .045, .16, dedans='terre', niveau=.6)
    p.tourne((.052, -.004, 0), .050, [(0, 0), (.98, 0), (1, .003), (1, .118), (1.03, .121), (1.03, .150), (.98, .153), (.3, .156), (0, .156)], 'cuir', 32); u = IMP['boite_1']; p.nappe(lambda a, v: (.052 + .0506 * cos(pi / 2 + 2.6 * (a - .5)), -.004 + .0506 * sin(pi / 2 + 2.6 * (a - .5)), .022 + .075 * v), 16, 1, 'imprime_email', u)
    p.boite((.095, .10, .19), (.157, 0, .095), 'papier', .006); p.image(.088, .15, (.157, .0506, .09), 'boite_2'); p.boite((.10, .105, .012), (.157, 0, .191), 'papier', .003)
    p.tourne((-.155, 0, .198), .01, [(0, 0), (1, .002), (1.3, .02), (.8, .040), (0, .042)], 'laiton', 14); p.boite((.05, .002, .025), (-.05, .055, .07), 'papier', 0)


@fiche('panier_fruits', 'Corbeille de fruits', (.32, .15, .32), 2, 12, 'caravane', 'commun', ('mediterranee', 'plages', 'bocage', 'delta'), 'rotin', ['rotin', 'bois_clair', 'noyer'])
def _(p, o):
    p.tour([(0, .006), (.085, .006), (.10, 0), (.125, .025), (.15, .070), (.153, .082), (.146, .082), (.12, .03), (.09, .012), (0, .012)], 'rotin', 36); p.tube(cercle(.151, (0, 0, .080), 40), .0085, 'rotin', 8, ferme=True); p.tube(cercle(.10, (0, 0, .006), 30), .006, 'rotin', 6, ferme=True)
    r = p.rnd
    for i, (x, y, z, m, s) in enumerate(((-.06, .03, .058, 'fruit', .040), (.03, .065, .058, 'feuille_claire', .037), (.072, -.015, .060, 'fruit', .041), (-.01, -.065, .058, 'fruit', .038), (.0, .0, .098, 'rouge', .039), (-.075, -.045, .066, 'rouge', .036))):
        p.boule(s, (x, y, z), m, 20, 14, (1, 1, .92), lambda v: v * (1 - .16 * math.exp(-((1 - abs(v.z)) / .06) ** 1.0) * (abs(v.z) > .8))); p.lisse([(x, y, z + s * .72), (x + .004, y + .002, z + s * 1.12)], .0016, 'bois', 5, 2)
    p.lisse([(-.10, .06, .072), (-.05, .092, .103), (.03, .092, .112), (.09, .05, .094)], [.004, .010, .014, .0165, .018, .0185, .0185, .0185, .018, .0175, .0165, .014, .010, .005, .003, .003], 'fleur_jaune', 8, 5)


@fiche('planche_pain', 'Planche, miche et couteau', (.42, .125, .24), 1.6, 14, 'caravane', 'commun', ('bocage', 'plaine'), 'bois_clair', ['bois_clair', 'noyer', 'vieux_bois'])
def _(p, o):
    with p.en(T(0, 0, 0)): p.plaque([(q.x, q.y) for q in courbe([(*q, 0) for q in ((-.21, -.10), (-.19, -.12), (-.05, -.121), (.09, -.118), (.128, -.09), (.142, -.04), (.19, -.03), (.21, 0), (.19, .03), (.142, .04), (.128, .09), (.09, .118), (-.05, .121), (-.19, .12), (-.21, .10), (-.2115, 0))], 4, True)], .018, 'bois_clair', .004, 2)
    p.tube(cercle(.010, (.185, 0, .018), 14), .002, 'bois', 5, ferme=True)
    def miche(v): return Vector((v.x, v.y, max(v.z, -.55) * (1 + .05 * sin(v.x * 9))))
    p.boule(.085, (-.075, -.01, .062), 'pain', 32, 18, (1.25, .92, .78), miche)
    for i in range(4): p.lisse([(-.15 + .045 * i, -.05, .108 - .010 * abs(i - 1.4) ** 2), (-.135 + .045 * i, 0, .1255 - .010 * abs(i - 1.4) ** 2), (-.12 + .045 * i, .045, .108 - .010 * abs(i - 1.4) ** 2)], [.002, .006, .008, .009, .009, .008, .006, .004, .002], 'papier', 6, 4)
    with p.en(T(.065, .02, .0195), R('Z', 80)): p.plaque([(-.09, -.012), (.06, -.012), (.085, .006), (.07, .010), (-.09, .010)], .002, 'inox', .0005); p.boite((.095, .022, .014), (-.135, -.001, .004), 'noyer', .004); p.vis([(-.155, 0, .0115), (-.115, 0, .0115)], r=.003, axe='Z')
    [p.boule(.004 + .003 * p.rnd.random(), (p.rnd.uniform(-.0, .10), p.rnd.uniform(-.10, .10), .020), 'pain', 6, 4) for _ in range(16)]


@fiche('torchon', 'Torchon rayé', (.32, .52, .10), .2, 8, 'caravane', 'commun', (), 'tissu', ['tissu', 'eponge', 'carreaux', 'ocre'], wall=True)
def _(p, o):
    p.lisse([(-.155, -.045, .505), (-.155, .012, .505), (.155, .012, .505), (.155, -.045, .505)], .005, 'laiton', 8, 3); [p.cyl(.014, .006, (k * .155, -.047, .505), 'laiton', 14, 'Y', b=.001) for k in (-1, 1)]
    def f(u, v):
        x = .5 - u; t = v * 1.0; L = 1.02 * t; r = .010
        if L < .50: y, z = .012 + r + .004, .505 - (.50 - L)
        elif L < .50 + pi * r: a = (L - .50) / r; y, z = .012 + (r + .004) * cos(a), .505 + (r + .004) * sin(a) * .6
        else: y, z = .012 - r - .004, .505 - (L - .50 - pi * r) * .80
        bas = max(0, min(1, (.505 - z) / .4)); return (x * .28 * (1 - .10 * (1 - bas)) + .006 * bas * sin(v * 9), y + .012 * bas * sin(x * 21 + .6) + .008 * bas * sin(x * 9), z)
    p.nappe(f, 26, 40, lambda u, v: 'velours_vert' if .06 < v < .09 or .14 < v < .16 else 'orange_tissu' if .105 < v < .125 or .18 < v < .19 else 'tissu', None, .003)
    [(lambda h: p.lisse([(h.x, h.y - .0015, h.z + .003), (h.x + .001 * sin(i * 2), h.y - .001, h.z - .017)], .0016, 'tissu', 4, 2))(Vector(f((i + .5) / 23, .0))) for i in range(23)]


@fiche('rechaud', 'Réchaud de voyage à deux feux', (.52, .10, .30), 4.2, 38, 'camping', 'commun', ('montagne', 'steppe', 'canyon', 'toundra'), 'bleu', ['bleu', 'vert', 'olive', 'rouge', 'ocre'], surface=True, verbe=('Ouvrir le réchaud', 'Refermer le réchaud'))
def _(p, o):
    p.loft([anneau(.51, .29, .02, 0, (0, 0)), anneau(.52, .30, .022, .008), anneau(.52, .30, .022, .070), anneau(.51, .29, .02, .070), anneau(.505, .285, .02, .056)], 'bleu', True, True)
    for x in (-.13, .13):
        bruleur(p, x, 0, .056, .032)
        for a in range(3): w = 2 * pi * a / 3 + .5; p.lisse([(x + .03 * cos(w), .03 * sin(w), .079), (x + .10 * cos(w), .10 * sin(w), .079), (x + .104 * cos(w), .104 * sin(w), .060)], .003, 'acier', 6, 3)
        p.cyl(.015, .016, (x, .152, .036), 'noir', 16, 'Y', b=.002)
    q = o.mobile('couvercle', (0, -.148, .072), 'X', 100); q.loft([anneau(.52, .30, .022, .072), anneau(.52, .30, .022, .092), anneau(.50, .28, .02, .100)], 'bleu', False, True); q.loft([anneau(.505, .285, .02, .094), anneau(.512, .292, .02, .072)], 'bleu', True); q.poignee((0, .150, .084), .12, 'acier', .004, .018)
    l = o.allume(); [flamme(l, (x + .033 * cos(k * pi / 7), .033 * sin(k * pi / 7), .068), .004, .018, 'gaz', 6) for x in (-.13,) for k in range(14)]


@fiche('poubelle', 'Poubelle à pédale', (.26, .40, .30), 2.2, 16, 'caravane', 'commun', (), 'ocre', ['ocre', 'creme', 'vert', 'rouge', 'inox'])
def _(p, o):
    p.tour([(0, 0), (.118, 0), (.122, .004), (.122, .026), (.117, .030)], 'noir', 36); p.tour([(.118, .028), (.120, .03), (.128, .335), (.129, .345), (.122, .345), (.115, .04), (0, .035)], 'ocre', 36); p.tube(cercle(.129, (0, 0, .345), 36), .003, 'chrome', 6, ferme=True)
    q = o.mobile('couvercle', (0, -.128, .352), 'X', 75); q.tour([(.110, .348), (.130, .350), (.130, .362), (.115, .380), (.06, .396), (0, .40)], 'ocre', 36); q.boite((.05, .02, .02), (0, -.132, .352), 'noir', .004)
    p.boite((.05, .055, .008), (0, .145, .016), 'chrome', .003); p.boite((.02, .05, .008), (0, .11, .014), 'chrome', .002); p.boite((.05, .012, .30), (0, -.128, .19), 'noir', .003)


construit('cuisine', 'Cuisine')
