"""Famille équipement : eau, gaz, électricité et petits appareils de cuisine pour habiller une caravane."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

PEINT = ['creme', 'rouge', 'bleu', 'vert', 'ocre', 'orange', 'olive', 'blanc', 'noir']


@fiche('bouteille_gaz', 'Bouteille de gaz', (.31, .58, .31), 15, 30, 'caravane', 'commun', (), 'bleu', PEINT, energie=0)
def _(p, o):
    p.tour([(.105, 0), (.130, 0), (.131, .030), (.128, .034), (.150, .070), (.155, .10), (.155, .36), (.148, .41), (.115, .452), (.06, .47), (.034, .474), (.034, .482), (0, .482)], 'bleu', 40); p.tour([(.128, .034), (.105, .03), (.105, 0)], 'bleu', 40); p.tube(cercle(.1555, (0, 0, .235), 40), .0025, 'bleu', 5, ferme=True)
    p.nappe(lambda u, v: (.098 * cos(math.radians(125 + 290 * u)), .098 * sin(math.radians(125 + 290 * u)), .445 + (.135 - (.035 if .42 < u < .58 else 0)) * v), 34, 3, 'bleu', ep=.003); p.tube([(.0995 * cos(math.radians(a)), .0995 * sin(math.radians(a)), .580) for a in range(125, 245, 10)], .005, 'bleu', 6); p.tube([(.0995 * cos(math.radians(a)), .0995 * sin(math.radians(a)), .580) for a in range(295, 416, 10)], .005, 'bleu', 6)
    p.cyl(.015, .05, (0, 0, .50), 'laiton', 16, b=.002); p.cyl(.010, .045, (0, .03, .508), 'laiton', 14, 'Y', b=.002); p.cyl(.004, .02, (0, 0, .533), 'acier', 8); p.tourne((0, 0, .538), 1, [(0, 0), (.022, 0), (.025, .005), (.022, .010), (0, .010)], 'noir', 12)
    p.nappe(lambda u, v: (.1562 * sin((.5 - u) * .9), .1562 * cos((.5 - u) * .9), .27 + .09 * v), 10, 1, 'papier', ep=.0012); p.nappe(lambda u, v: (.1568 * sin((.5 - u) * .9), .1568 * cos((.5 - u) * .9), .335 + .018 * v), 10, 1, 'orange', ep=.0012)


@fiche('reservoir_eau', 'Réservoir d’eau propre', (.52, .33, .34), 3.5, 28, 'caravane', 'commun', (), 'blanc', ['blanc', 'bleu', 'olive', 'plastique'], conteneur=45, surface=True)
def _(p, o):
    p.boite((.50, .32, .28), (0, 0, .14), 'blanc', .035, 4); [p.boite((.022, .326, .22), (-.18 + .09 * i, 0, .14), 'blanc', .009, 2) for i in range(5)]
    p.cyl(.050, .020, (-.13, 0, .285), 'blanc', 28, b=.003); p.cyl(.056, .024, (-.13, 0, .302), 'bleu', 28, b=.004); [p.boite((.005, .010, .022), (-.13 + .056 * cos(a), .056 * sin(a), .302), 'bleu', .001) for a in (2 * pi * i / 14 for i in range(14))]
    p.cyl(.012, .035, (.13, .02, .290), 'laiton', 14, b=.002); p.lisse([(.13, .02, .300), (.13, .02, .322), (.16, .02, .328), (.215, .02, .322), (.252, .02, .29), (.258, .02, .20), (.258, .03, .06)], .0075, 'caoutchouc', 8, 6)
    p.cyl(.016, .030, (.20, .170, .035), 'noir', 16, 'Y', b=.003); p.boite((.008, .012, .040), (.20, .186, .045), 'rouge', .002); p.boite((.018, .005, .19), (-.225, .160, .15), 'verre', .002)


@fiche('chauffe_eau', 'Chauffe-eau mural', (.32, .52, .22), 9, 68, 'caravane', 'peu commun', (), 'creme', PEINT, wall=True, chauffe=1)
def _(p, o):
    p.boite((.32, .185, .46), (0, -.0175, .29), 'creme', .022, 3); p.facade(.27, .30, .006, (0, .079, .335), 'creme', .03, .002); p.facade(.10, .055, .004, (0, .081, .205), 'verre_fume', .02, .001); p.boite((.29, .004, .008), (0, .0755, .165), 'chrome', .001)
    for x, m in ((-.085, 'chrome'), (.085, 'chrome')): p.cyl(.021, .022, (x, .084, .115), 'noir', 24, 'Y', b=.004); p.boite((.004, .006, .018), (x, .095, .121), m, .001)
    for i in range(6): p.boite((.17, .006, .006), (0, .078, .445 + .009 * i), 'noir', .001)
    p.cyl(.045, .03, (0, -.02, .5175), 'alu', 26, b=.003)
    for x in (-.09, 0, .09): p.cyl(.010, .05, (x, -.02, .045), 'cuivre', 12); p.cyl(.014, .018, (x, -.02, .052), 'laiton', 6)


@fiche('tableau_electrique', 'Tableau électrique de bord', (.34, .26, .07), 2.2, 44, 'caravane', 'peu commun', (), 'noyer', ['noyer', 'bois_clair', 'noir', 'creme'], wall=True, light=dict(color='#ffb060', power=.2))
def _(p, o):
    p.boite((.34, .040, .26), (0, -.015, .13), 'noyer', .006, 2); p.facade(.30, .22, .004, (0, .008, .13), 'alu', .010, .001)
    for x in (-.085, .015): p.cyl(.040, .010, (x, .011, .178), 'chrome', 32, 'Y', b=.002); p.disque(.036, (x, .0165, .178), 'barometre', seg=26)
    for i in range(5):
        x = -.112 + .040 * i; p.boite((.026, .006, .040), (x, .010, .075), 'noir', .002); p.cyl(.0045, .020, (x, .021, .078 if i % 2 else .072), 'chrome', 10, 'Y', b=.001); p.cyl(.006, .006, (x, .010, .112), 'feu_rouge' if i % 2 else 'feu_orange', 12, 'Y', b=.001); p.boite((.028, .0015, .008), (x, .0085, .045), 'papier', 0)
    p.cyl(.017, .012, (.105, .012, .180), 'noir', 20, 'Y', b=.002); p.cyl(.006, .012, (.105, .016, .180), 'laiton', 12, 'Y'); p.cyl(.017, .012, (.105, .012, .135), 'noir', 20, 'Y', b=.002); p.cyl(.006, .012, (.105, .016, .135), 'laiton', 12, 'Y')
    p.vis([(sx * .14, .009, .13 + sz * .10) for sx in (-1, 1) for sz in (-1, 1)], 'laiton', .005)


@fiche('batterie_service', 'Batterie de service en coffre', (.38, .27, .23), 22, 78, 'caravane', 'peu commun', (), 'olive', ['olive', 'noir', 'rouge', 'bleu'], energie=95)
def _(p, o):
    p.boite((.34, .20, .20), (0, 0, .10), 'olive', .010, 2); p.boite((.356, .216, .045), (0, 0, .215), 'olive', .008, 2)
    for k in (-1, 1): p.boite((.012, .09, .022), (k * .178, 0, .15), 'noir', .003); p.lisse([(k * .180, -.045, .150), (k * .192, -.04, .130), (k * .192, .04, .130), (k * .180, .045, .150)], .005, 'corde', 7, 4); p.boite((.035, .008, .06), (k * .10, .105, .185), 'acier', .002); p.cyl(.004, .040, (k * .10, .111, .178), 'acier', 8, 'X')
    for x, m in ((-.045, 'rouge'), (.045, 'noir')): p.cyl(.013, .018, (x, .108, .075), m, 16, 'Y', b=.002); p.cyl(.006, .016, (x, .120, .075), 'laiton', 6, 'Y')
    p.boite((.055, .006, .030), (0, .101, .130), 'noir', .002); p.boite((.045, .003, .018), (0, .1045, .130), 'feu_orange', .001); p.boite((.10, .10, .006), (0, 0, .239), 'olive', .003)


@fiche('marchepied', 'Marchepied de caravane', (.46, .24, .40), 4.2, 22, 'caravane', 'commun', (), 'alu', ['alu', 'noir', 'vert', 'bois_clair'], surface=True)
def _(p, o):
    for y, z in ((.10, .115), (-.10, .232)):
        p.boite((.44, .18, .016), (0, y, z), 'alu', .004, 2); [p.boite((.40, .006, .003), (0, y - .066 + .022 * i, z + .009), 'caoutchouc', .001) for i in range(7)]; p.boite((.44, .006, .028), (0, y + .088, z - .010), 'alu', .002)
    for k in (-1, 1):
        p.tube([(k * .205, .175, .006), (k * .205, .085, .110), (k * .205, -.02, .226)], .0115, 'alu', 10); p.tube([(k * .205, -.180, .006), (k * .205, -.165, .226)], .0115, 'alu', 10); p.tube([(k * .205, .115, .072), (k * .205, -.172, .110)], .008, 'alu', 8)
        for y in (.177, -.181): p.cyl(.016, .022, (k * .205, y, .011), 'caoutchouc', 14, b=.003)


@fiche('lanterneau', 'Lanterneau de toit', (.50, .12, .50), 3.2, 46, 'caravane', 'peu commun', (), 'blanc', ['blanc', 'creme', 'alu', 'noir'], pose='toit', sans_volume=True, verbe=('Ouvrir le lanterneau', 'Fermer le lanterneau'))
def _(p, o):
    def cadre_(a, b, z0, z1, m):
        for k in (-1, 1): p.boite((a, (a - b) / 2, z1 - z0), (0, k * (a + b) / 4, (z0 + z1) / 2), m, .004, 2); p.boite(((a - b) / 2, b + .004, z1 - z0), (k * (a + b) / 4, 0, (z0 + z1) / 2), m, .004, 2)
    cadre_(.49, .38, 0, .018, 'blanc'); cadre_(.42, .37, .012, .060, 'blanc'); p.boite((.38, .38, .003), (0, 0, .010), 'noir', 0)
    c = o.mobile('dome', (0, -.225, .062), 'X', 48); c.loft([anneau(.45, .45, .05, .058), anneau(.46, .46, .055, .062), anneau(.46, .46, .055, .070), anneau(.42, .42, .06, .098), anneau(.34, .34, .07, .114), anneau(.20, .20, .06, .1195)], 'verre_fume', False, True); c.tube(anneau(.45, .45, .05, .064), .006, 'caoutchouc', 6, ferme=True); [c.cyl(.006, .06, (x, -.225, .062), 'acier', 10, 'X') for x in (-.13, .13)]


@fiche('antenne_rateau', 'Antenne râteau', (.52, .95, .46), 2.1, 18, 'caravane', 'commun', (), 'alu', ['alu', 'acier', 'rouille'], pose='toit')
def _(p, o):
    p.boite((.12, .12, .008), (0, 0, .004), 'alu', .002); p.vis([(sx * .045, sy * .045, .009) for sx in (-1, 1) for sy in (-1, 1)], 'acier', .007, 'Z'); p.cyl(.022, .05, (0, 0, .03), 'alu', 16, b=.003); p.cyl(.0125, .92, (0, 0, .47), 'alu', 14)
    p.tube([(0, -.22, .90), (0, .22, .90)], .009, 'alu', 8); p.boite((.035, .035, .045), (0, 0, .90), 'noir', .005)
    for i in range(7): y = -.205 + .068 * i; l = .52 - .035 * i; p.tube([(-l / 2, y, .908), (l / 2, y, .908)], .0042, 'alu', 6); p.boite((.018, .014, .016), (0, y, .905), 'plastique', .002)
    p.lisse([(.0, .0, .875), (.016, .01, .80), (.0145, .008, .60), (.0145, .006, .30), (.020, .01, .08), (.05, .04, .013)], .0035, 'caoutchouc', 6, 6)


@fiche('store_banne', 'Store enroulé', (1.80, .13, .14), 9, 62, 'caravane', 'peu commun', (), 'orange_tissu', ['orange_tissu', 'rideau', 'velours_vert', 'toile'], wall=True, pose='carrosserie')
def _(p, o):
    p.cyl(.045, 1.735, (0, 0, .072), 'orange_tissu', 28, 'X'); p.nappe(lambda u, v: (-.86 + 1.72 * u, .045 * cos(math.radians(80 - 0 * v)) + .012 * v, .072 + .045 - .0 - .105 * v) if v > .99 else (-.86 + 1.72 * u, .046 + .010 * v, .085 - .062 * v), 40, 3, 'orange_tissu', ep=.0015)
    p.boite((1.74, .022, .022), (0, .058, .014), 'alu', .004); p.boite((1.76, .012, .11), (0, -.062, .072), 'alu', .002)
    for k in (-1, 1): p.boite((.022, .135, .125), (k * .875, 0, .067), 'alu', .012, 2); p.cyl(.02, .012, (k * .890, 0, .072), 'noir', 18, 'X', b=.002)
    p.tube([(.875, .055, .03), (.875, .066, .03)], .010, 'noir', 8); p.tube(cercle(.014, (.8885, .02, .018), 14, 'yz'), .003, 'acier', 6, ferme=True)


@fiche('attelage_boule', 'Tête d’attelage de rechange', (.13, .17, .42), 4.2, 40, 'caravane', 'peu commun', (), 'rouge', PEINT)
def _(p, o):
    p.flanc([(-.20, .035), (.10, .035), (.15, .050), (.15, .095), (.10, .105), (-.20, .105)], .066, -.033, 'rouge', .008); p.cyl(.048, .075, (0, .150, .055), 'rouge', 26, b=.012); p.cyl(.027, .012, (0, .150, .018), 'noir', 22)
    for y in (-.16, -.07): p.cyl(.009, .10, (0, y, .07), 'acier', 6, 'X'); 
    p.lisse([(0, .06, .100), (0, .05, .135), (0, .0, .155), (0, -.08, .158), (0, -.13, .150)], [.012] * 5 + [.010] * 10 + [.008] * 6, 'noir', 10, 5); p.boite((.030, .04, .03), (0, .065, .108), 'rouge', .005); p.boite((.10, .30, .012), (0, -.04, .030), 'rouge', .002); p.boite((.12, .16, .026), (0, -.02, .013), 'vieux_bois', .002, 1, 1)


@fiche('grille_pain', 'Grille-pain chromé', (.30, .20, .18), 1.6, 24, 'années 60', 'commun', (), 'chrome', ['chrome', 'rouge', 'creme', 'bleu'], son='grille_pain')
def _(p, o):
    p.boite((.27, .155, .025), (0, 0, .0125), 'noir', .006, 2); p.boite((.255, .15, .165), (0, 0, .102), 'chrome', .035, 4)
    for k in (-1, 1): p.boite((.165, .024, .004), (0, k * .032, .1845), 'noir', .001); p.boite((.013, .125, .13), (k * .127, 0, .095), 'noir', .010, 2)
    for i in range(3): p.boite((.17, .003, .006), (0, .0755, .06 + .016 * i), 'noir', .001)
    p.boite((.005, .010, .075), (.1335, 0, .115), 'acier', .001); p.boite((.020, .035, .012), (.1405, 0, .145), 'noir', .004); p.cyl(.010, .012, (.137, .035, .05), 'noir', 14, 'X', b=.002)
    p.lisse([(-.13, 0, .02), (-.145, .01, .008), (-.140, .06, .005), (-.10, .088, .005), (-.05, .086, .005)], .0032, 'caoutchouc', 6, 5)


@fiche('micro_ondes', 'Petit four à micro-ondes', (.46, .27, .36), 11, 52, 'années 70', 'peu commun', (), 'creme', PEINT, surface=True, conteneur=12, son='micro_ondes')
def _(p, o):
    w, h, d = .46, .26, .33; y0 = -.012
    p.boite((w, d, .012), (0, y0, .016), 'creme', .002); p.boite((w, d, .012), (0, y0, h + .004), 'creme', .003); p.boite((w, .010, h - .02), (0, y0 - d / 2 + .005, .140), 'creme', .001)
    p.boite((.012, d, h - .015), (-w / 2 + .006, y0, .140), 'creme', .002); p.boite((.118, d, h - .015), (w / 2 - .059, y0, .140), 'creme', .003); [p.cyl(.014, .012, (sx * .19, y0 + sy * .13, .006), 'caoutchouc', 14) for sx in (-1, 1) for sy in (-1, 1)]
    yf = y0 + d / 2; xi = (-w / 2 + .012 + w / 2 - .118) / 2; p.boite((.33, d - .03, .003), (xi, y0, .0235), 'email', 0); p.cyl(.118, .005, (xi, y0 + .01, .030), 'verre', 36, b=.001); p.cyl(.02, .008, (xi, y0 + .01, .0262), 'plastique', 16)
    p.facade(.106, .225, .005, (w / 2 - .059, yf + .003, .140), 'noir', .006, .001)
    for z in (.195, .125): p.cyl(.024, .020, (w / 2 - .059, yf + .010, z), 'chrome', 28, 'Y', b=.004); p.boite((.004, .004, .022), (w / 2 - .059, yf + .021, z + .008), 'noir', 0)
    p.boite((.075, .010, .026), (w / 2 - .059, yf + .007, .055), 'chrome', .003); p.boite((.05, .003, .014), (w / 2 - .059, yf + .004, .232), 'feu_orange', .001)
    q = o.mobile('porte', (-w / 2 + .003, yf + .001, .140), 'Z', 105); x0, x1 = -w / 2 + .002, w / 2 - .120; xc = (x0 + x1) / 2
    for z, hh in ((.034, .034), (.246, .034)): q.boite((x1 - x0, .016, hh), (xc, yf + .009, z + (.004 if z < .1 else -.004)), 'creme', .003)
    for x in (x0 + .019, x1 - .019): q.boite((.038, .016, .20), (x, yf + .009, .140), 'creme', .003)
    q.boite((x1 - x0 - .06, .005, .185), (xc, yf + .008, .140), 'verre_fume', .001); q.boite((x1 - x0 - .07, .002, .175), (xc, yf + .0045, .140), 'noir', 0); q.lisse([(x1 - .019, yf + .016, .07), (x1 - .019, yf + .034, .08), (x1 - .019, yf + .034, .20), (x1 - .019, yf + .016, .21)], .006, 'chrome', 8, 4)


@fiche('casseroles', 'Casseroles en cuivre', (.64, .34, .085), 3.4, 36, 'cuisine', 'peu commun', (), 'cuivre', ['cuivre', 'inox', 'email', 'fonte'], wall=True, lot=True)
def _(p, o):
    p.boite((.62, .014, .030), (0, -.0355, .322), 'noyer', .004, 2, 0)
    for i, (x, r) in enumerate(((-.235, .072), (-.060, .062), (.092, .054), (.225, .045))):
        z = .322 - .055 - r * .55 - .095; zc = z
        with p.en(T(x, -.040, zc), R('X', -90)): p.tour([(0, 0), (r * .96, 0), (r, .005), (r, r * .92), (r * 1.04, r * .94), (r * 1.03, r * .97), (r * .97, r * .94), (r * .965, .008), (0, .006)][::1], 'cuivre', 34)
        p.lisse([(x, -.040 + r * .82, zc + r * .99), (x, -.018 + r * .3, zc + r + .03), (x, -.022, zc + r + .075), (x, -.022, .322 - .012)], [.0065] * 6 + [.0055] * 9 + [.007], 'laiton', 8, 5); p.lisse([(x, -.034, .322), (x, -.016, .322), (x, -.012, .312), (x, -.012, .306), (x, -.022, .305)], .0032, 'laiton', 6, 4)


@fiche('moulin_cafe', 'Moulin à café', (.17, .25, .15), 1.3, 28, 'cuisine', 'peu commun', (), 'noyer', ['noyer', 'bois_clair', 'rouge', 'vert'], son='moulin')
def _(p, o):
    e = .010; p.boite((.145, .145, .012), (0, 0, .006), 'noyer', .003, 2)
    for k in (-1, 1): p.boite((e, .125, .095), (k * .0575, 0, .059), 'noyer', .001, 1, 2)
    p.boite((.106, e, .095), (0, -.0575, .059), 'noyer', .001); p.boite((.106, e, .040), (0, .0575, .087), 'noyer', .001); p.boite((.140, .140, .012), (0, 0, .112), 'noyer', .003, 2)
    q = o.mobile('tiroir', (0, .0625, .040), 'Y', course=.07); q.boite((.103, .010, .050), (0, .0578, .0395), 'noyer', .001); q.bouton((0, .0625, .040), .008, 'laiton', 'Y', .012); [q.boite((.004, .095, .034), (k * .048, .008, .035), 'bois_clair', 0) for k in (-1, 1)]; q.boite((.096, .004, .034), (0, -.040, .035), 'bois_clair', 0); q.boite((.096, .095, .004), (0, .008, .019), 'bois_clair', 0)
    p.tourne((0, 0, .117), 1, [(.050, 0), (.056, .002), (.056, .006)] + [(.058 * cos(a), .016 + .057 * sin(a)) for a in (pi / 2 * i / 9 for i in range(9))] + [(0, .073)], 'laiton', 36); p.cyl(.006, .035, (0, 0, .205), 'acier', 10); p.cyl(.010, .008, (0, 0, .222), 'laiton', 6)
    m = o.mobile('manivelle', (0, 0, .215), 'Z', 360); m.lisse([(0, 0, .214), (.03, 0, .218), (.06, 0, .214), (.078, 0, .212)], .0042, 'acier', 8, 4); m.tourne((.078, 0, .212), 1, [(0, 0), (.006, 0), (.010, .012), (.011, .024), (.006, .034), (0, .035)], 'noyer', 16)


@fiche('balance', 'Balance de cuisine', (.24, .27, .22), 1.8, 22, 'cuisine', 'commun', (), 'rouge', PEINT)
def _(p, o):
    p.loft([anneau(.20, .16, .03, 0), anneau(.21, .17, .035, .006), anneau(.206, .166, .035, .03), anneau(.196, .156, .035, .06), anneau(.176, .138, .034, .095), anneau(.150, .116, .032, .13), anneau(.118, .092, .030, .16), anneau(.09, .07, .026, .177), anneau(.05, .04, .016, .185)], 'rouge', True, True)
    with p.en(T(0, .072, .088), R('X', 17)): p.cyl(.056, .020, (0, 0, 0), 'chrome', 36, 'Y', b=.004); p.disque(.050, (0, .0105, 0), 'horloge', seg=32)
    p.cyl(.008, .045, (0, 0, .200), 'acier', 12); p.boite((.09, .02, .005), (0, 0, .220), 'acier', .001); p.boite((.02, .09, .005), (0, 0, .220), 'acier', .001); p.tourne((0, 0, .222), 1, [(0, 0), (.055, 0), (.090, .018), (.108, .044), (.111, .048), (.106, .046), (.088, .021), (.054, .003), (0, .003)], 'inox', 40)


@fiche('coffre_lit', 'Tiroir de rangement sous lit', (.80, .26, .60), 9, 32, 'caravane', 'commun', (), 'bois_clair', ['bois_clair', 'noyer', 'vert', 'creme', 'ocre'], surface=True, conteneur=70, verbe=('Tirer le tiroir', 'Pousser le tiroir'))
def _(p, o):
    caisson(p, .80, .26, .575, 0, 0, 'bois_clair', y0=-.0125); q = tiroir(o, 'tiroir', .79, .245, .53, (0, .130), .276, 'bois_clair', 'laiton', 'coquille', .42, lambda c, x, y, z: [c.boite((.30, .36, .05), (x - .18, y - .25, z + .025), 'laine', .015, 3), c.boite((.28, .34, .045), (x - .18, y - .25, z + .072), 'fleuri', .015, 3), c.boite((.26, .34, .08), (x + .17, y - .25, z + .04), 'creme_tissu', .02, 3)])
    for x in (-.30, .30): p.boite((.02, .50, .018), (x * 1.255, -.02, .0325), 'bois_clair', .001)


construit('equipement', 'Équipement de caravane')
