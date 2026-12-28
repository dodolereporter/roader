"""Famille fête : musique, jeux et bal de village."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *

FETE = ('bocage', 'plaine', 'mediterranee', 'delta')
VIN = ['vinyl_rouge', 'vinyl_bleu', 'vinyl_vert', 'vinyl_ocre', 'noir']


def pied(p, c, h, r=.28, m='chrome', n=3, z=.30):
    """Pied à trois branches : fût, collier et patins."""
    x, y = c; p.cyl(.0095, h - .04, (x, y, .04 + (h - .04) / 2), m, 10); p.cyl(.015, .045, (x, y, z), m, 12, b=.003); p.cyl(.013, .03, (x, y, .075), m, 12, b=.002)
    for i in range(n): a = 2 * pi * i / n + pi / 6; d = (cos(a), sin(a)); p.tube([(x + d[0] * .012, y + d[1] * .012, z), (x + d[0] * r, y + d[1] * r, .012)], .006, m, 7); p.tube([(x + d[0] * .010, y + d[1] * .010, .078), (x + d[0] * r * .62, y + d[1] * r * .62, z * .40)], .004, m, 6); p.boule(.013, (x + d[0] * r, y + d[1] * r, .013), 'caoutchouc', 8, 6)


def fut(p, r, h, m, n=8, peau='peau_tambour', r_=36):
    """Tambour debout : fût, cercles, tirants et peau, centré, base à z = 0."""
    p.tour([(r - .008, .004), (r, .004), (r, h - .004), (r - .008, h - .004)], m, r_)
    for z in (0, h): p.tour([(r - .003, z - .008), (r + .008, z - .008), (r + .008, z + .008), (r - .003, z + .008), (r - .003, z - .008)], 'chrome', r_)
    p.tour([(0, h), (r - .002, h), (r - .002, h + .002), (0, h + .0025)], peau, r_); p.tour([(0, .0), (r - .002, .0)][::-1], peau, r_)
    for i in range(n): a = 2 * pi * (i + .5) / n; p.tube([((r + .011) * cos(a), (r + .011) * sin(a), -.008), ((r + .011) * cos(a), (r + .011) * sin(a), h + .010)], .0032, 'chrome', 6); p.boule(.011, ((r + .003) * cos(a), (r + .003) * sin(a), h / 2), 'chrome', 8, 6, (1, 1, 1.8))


@fiche('batterie', 'Batterie de bal', (1.62, 1.26, 1.20), 38, 240, 'loisirs', 'rare', FETE, 'vinyl_rouge', VIN)
def _(p, o):
    with p.en(T(0, .10, .285), R('X', -90), T(0, 0, -.19)): fut(p, .272, .38, 'vinyl_rouge', 8, 'peau_tambour')
    for k in (-1, 1): p.tube([(k * .262, .20, .24), (k * .385, .31, .012)], .008, 'chrome', 8); p.boule(.014, (k * .385, .31, .014), 'caoutchouc', 8, 6)
    for k in (-1, 1):
        p.tube([(k * .03, .08, .55), (k * .045, .08, .68), (k * .16, .07, .70)], .009, 'chrome', 8)
        with p.en(T(k * .195, .07, .62), R('X', 14), R('Y', k * -5)): fut(p, .150, .19, 'vinyl_rouge', 6, 'peau_tambour', 28)
    with p.en(T(-.47, -.18, .27)): fut(p, .195, .34, 'vinyl_rouge', 8, 'peau_tambour', 32)
    for a in (30, 150, 270): t = math.radians(a); p.tube([(-.47 + .204 * cos(t), -.18 + .204 * sin(t), .43), (-.47 + .204 * cos(t), -.18 + .204 * sin(t), .06), (-.47 + .225 * cos(t), -.18 + .225 * sin(t), .008)], .006, 'chrome', 7)
    pied(p, (.40, -.30), .50, .20, z=.22)
    for a in (90, 210, 330): t = math.radians(a); p.tube([(.40, -.30, .50), (.40 + .150 * cos(t), -.30 + .150 * sin(t), .535), (.40 + .186 * cos(t), -.30 + .186 * sin(t), .560)], .006, 'chrome', 6)
    with p.en(T(.40, -.30, .556)): fut(p, .172, .135, 'chrome', 8, 'peau_tambour', 32)
    for x, y, h, r in ((.68, .02, .80, .172), (-.62, .22, 1.14, .225), (.62, .34, 1.20, .205)):
        pied(p, (x, y), h, .23, z=.26); double = x == .68
        with p.en(T(x, y, h), R('X', 0 if double else 12), R('Y', 0 if double else (-9 if x > 0 else 9))):
            for s, z in ((1, .006), (-1, -.006)) if double else ((1, 0),): p.tour([(.004, z + s * .020), (.026, z + s * .017), (.034, z + s * .006), (r * .9, z + s * .0005), (r, z), (r * .9, z - s * .0012), (.034, z + s * .004), (.004, z + s * .017)][::s], 'laiton', 36)
            p.cyl(.005, .06, (0, 0, .02), 'chrome', 8); p.cyl(.011, .012, (0, 0, .030), 'mousse', 10); p.cyl(.008, .012, (0, 0, .045), 'chrome', 8)
    pied(p, (.02, -.58), .46, .22, z=.20); p.tour([(0, .46), (.150, .46), (.162, .47), (.165, .49), (.160, .515), (.140, .530), (0, .535)], 'skai', 30)
    for a in (0, 1): p.tube([(.34 + .05 * a, -.42, .700 + .003 * a), (.41 + .07 * a, -.10, .706)], [.007, .0055], 'bois_clair', 7); p.boule(.008, (.41 + .07 * a, -.10, .706), 'bois_clair', 7, 5)
    q = o.lointain()
    def bac(M_, r, h, a=8):
        with q.en(*M_): q.tour([(r, 0), (r, h)], 'vinyl_rouge', a); q.tour([(r, h), (0, h + .002)], 'peau_tambour', a)
    bac((T(0, .10, .285), R('X', -90), T(0, 0, -.19)), .272, .38, 8); bac((T(-.47, -.18, .27),), .195, .34, 5); [bac((T(k * .195, .07, .62), R('X', 14), R('Y', k * -5)), .150, .19, 5) for k in (-1, 1)]; bac((T(.40, -.30, .556),), .172, .135, 5)
    for x, y, h, r in ((.68, .02, .80, .172), (-.62, .22, 1.14, .225), (.62, .34, 1.20, .205)):
        q.tube([(x, y, .16), (x, y, h)], .010, 'acier', 3); [q.tube([(x, y, .24), (x + .2 * cos(t), y + .2 * sin(t), .01)], .008, 'acier', 3) for t in (1.57, 3.67, 5.76)]
        with q.en(T(x, y, h), R('X', 12)): q.cyl(r, .010, (0, 0, 0), 'laiton', 5)
    q.cyl(.16, .06, (.02, -.58, .50), 'skai', 5); q.tube([(.02, -.58, .47), (.02, -.58, .01)], .012, 'acier', 3)


@fiche('contrebasse', 'Contrebasse sur son support', (.66, 1.82, .56), 13, 280, 'loisirs', 'épique', FETE, 'noyer', ['noyer', 'bois_clair', 'rouge'])
def _(p, o):
    prof = [(0, 0), (.13, .006), (.245, .05), (.315, .15), (.325, .26), (.285, .37), (.215, .455), (.195, .52), (.215, .60), (.250, .68), (.240, .77), (.18, .86), (.09, .93), (.03, .955)]
    d = [(x, z) for x, z, _ in courbe([(a, b, 0) for a, b in prof], 3)]; tour = d + [(-x, z) for x, z in d[::-1][:-1]]
    with p.en(T(0, 0, .16), R('X', 4)):
        q = lambda k, y: [(x * k, y, .46 + (z - .46) * k) for x, z in tour]
        p.loft([q(1, -.085), q(1, .085)], 'noyer', False, False)
        for s in (-1, 1):
            p.loft([q(1.018, s * .083), q(1.022, s * .090), q(1.004, s * .097), q(.965, s * .106), q(.91, s * .115), q(.84, s * .120)][::s], 'noyer', False, True)
        for k in (-1, 1): p.lisse([(k * .085, .121, .53), (k * .105, .121, .515), (k * .100, .121, .47), (k * .120, .121, .41), (k * .115, .121, .375), (k * .095, .121, .37)], .0055, 'noir', 6, 4)
        p.loft([[(a * w, .115 + b * .030, z) for a, b in ((-1, 0), (1, 0), (.8, 1), (-.8, 1))] for z, w in ((.70, .040), (1.0, .034), (1.42, .023))], 'noir', True, True); p.loft([[(w * cos(t), .100 + w * .7 * sin(t), z) for t in (2 * pi * i / 12 for i in range(12))] for z, w in ((.88, .040), (.96, .032), (1.30, .025), (1.43, .024))], 'noyer', True, True)
        p.brut([(x, y, z) for y in (.118, .137) for x, z in ((-.075, .425), (-.045, .425), (-.025, .465), (.025, .465), (.045, .425), (.075, .425), (.060, .550), (-.060, .562))], [list(range(8))[::-1], list(range(8, 16))] + [[i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8] for i in range(8)], 'bois_clair')
        p.brut([(x, y, z) for y in (.128, .150) for x, z in ((-.024, .06), (.024, .06), (.045, .31), (-.045, .31))], [[3, 2, 1, 0], [4, 5, 6, 7]] + [[i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4] for i in range(4)], 'noir')
        # chevillier, mécaniques et volute
        p.loft([[(a * w, .100 + y + b * .026, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, y in ((1.42, .026, 0), (1.52, .028, -.012), (1.60, .022, -.020))], 'noyer', True, True)
        S = [(0, .080 - .034 * (1 - i / 22) * cos(i / 22 * 9.4) + .0, 1.632 + .034 * (1 - i / 22) * sin(i / 22 * 9.4 - .5)) for i in range(22)]; p.tube([(0, .078, 1.590)] + S, [.020] + [.019 - .010 * i / 22 for i in range(22)], 'noyer', 8); p.cyl(.010, .070, (0, .080, 1.632), 'noyer', 12, 'X', b=.003)
        for i, (k, z) in enumerate(((-1, 1.465), (1, 1.485), (-1, 1.525), (1, 1.545))): p.cyl(.0045, .075, (k * .050, .096, z), 'laiton', 8, 'X'); p.boite((.004, .024, .034), (k * .088, .096, z), 'laiton', .003); p.cyl(.014, .005, (k * .032, .096, z), 'laiton', 12, 'X')
        for i in range(4): x = -.028 + .0187 * i; p.tube([(x * .95, .149, .30), (x * 1.45, .139 + .004, .560), (x * .62, .148, 1.41), (x * .4, .110, 1.50)], .0014, 'acier', 4)
        p.tube([(0, 0, .01), (0, 0, -.13)], .007, 'acier', 8)
    # support : deux bras garnis et dossier
    for k in (-1, 1): p.tube([(k * .10, -.24, .012), (k * .16, .0, .012), (k * .22, .25, .012)], .013, 'noir', 8); p.tube([(k * .16, .02, .012), (k * .17, .02, .125), (k * .17, .12, .135), (k * .17, .15, .165)], .012, 'noir', 8); p.tube([(k * .17, -.06, .1345), (k * .17, .12, .1365)], .020, 'mousse', 9); p.tube([(k * .17, .02, .125), (k * .17, -.10, .133)], .012, 'noir', 8)
    p.tube([(-.13, -.12, .012), (.13, -.12, .012)], .012, 'noir', 8); p.tube([(0, -.12, .012), (0, -.175, .45), (0, -.185, .70)], .013, 'noir', 8); p.tube([(-.13, -.176, .70), (0, -.183, .70), (.13, -.176, .70)], .018, 'mousse', 9)


@fiche('trompette', 'Trompette', (.16, .14, .54), 1.1, 85, 'loisirs', 'peu commun', FETE, 'laiton', ['laiton', 'chrome', 'cuivre'])
def _(p, o):
    z = .072; y0 = -.265
    p.loft([[(r * cos(t), y, z + r * sin(t)) for t in (2 * pi * i / 28 for i in range(28))][::-1] for y, r in ((.02, .0060), (.10, .0072), (.16, .0105), (.205, .017), (.235, .028), (.255, .044), (.266, .060), (.268, .062))], 'laiton'); p.loft([[(r * cos(t), y, z + r * sin(t)) for t in (2 * pi * i / 28 for i in range(28))] for y, r in ((.02, .0045), (.10, .0058), (.16, .009), (.205, .0155), (.235, .0265), (.255, .0425), (.266, .0585), (.268, .0605))], 'laiton'); p.tube([(.0612 * cos(t), .268, z + .0612 * sin(t)) for t in (2 * pi * i / 28 for i in range(28))], .0014, 'laiton', 6, ferme=True)
    p.lisse([(0, .03, z), (0, -.10, z), (0, -.150, z), (0, -.178, z - .016), (0, -.178, z - .042), (0, -.150, z - .055), (0, -.05, z - .055), (0, -.02, z - .055)], .0062, 'laiton', 10, 5)
    p.tube([(-.020, y0 + .03, z + .004), (-.020, .10, z + .004)], .0058, 'laiton', 10); p.lisse([(-.020, .10, z + .004), (-.020, .140, z + .002), (-.020, .158, z - .016), (-.020, .158, z - .036), (-.020, .140, z - .052), (-.020, .06, z - .055), (-.016, .035, z - .052)], .0062, 'laiton', 10, 5)
    with p.en(T(-.020, y0, z + .004), R('X', -90)): p.tour([(.0045, .012), (.011, .003), (.0135, 0), (.0140, .003), (.0125, .012), (.008, .024), (.0055, .045), (.0052, .085), (0, .085)], 'laiton', 20)
    for i in range(3):
        y = .030 - .027 * i
        with p.en(T(-.008, y, 0)): p.tour([(0, .004), (.0085, .004), (.0105, .007), (.0105, .012), (.0098, .013), (.0098, .096), (.0108, .097), (.0108, .106), (.006, .109), (0, .109)], 'laiton', 18); p.cyl(.0025, .016, (0, 0, .116), 'chrome', 8); p.cyl(.0074, .004, (0, 0, .1245), 'os', 14, b=.001)
    p.tube(cercle(.0125, (-.020, .098, z + .022), 14, 'yz'), .002, 'laiton', 6, ferme=True); p.tube([(-.020, -.11, z + .004), (0, -.11, z)], .003, 'laiton', 6); p.tube([(-.020, .085, z + .004), (0, .085, z)], .003, 'laiton', 6); p.lisse([(0, -.055, z - .060), (0, -.045, z - .068), (0, -.030, z - .066)], .002, 'laiton', 5, 3)
    p.boite((.09, .030, .008), (-.004, .0, .004), 'noyer', .002, 1, 0); p.boite((.070, .026, .009), (0, .195, .004), 'noyer', .002, 1, 0); p.lisse([(-.03, .195, .008), (-.024, .195, .046), (0, .195, .0575), (.024, .195, .046), (.03, .195, .008)], .003, 'laiton', 6, 4)


@fiche('micro_pied', 'Micro sur pied', (.52, 1.52, .52), 3.4, 46, 'loisirs', 'peu commun', FETE, 'chrome', ['chrome', 'laiton', 'noir'])
def _(p, o):
    p.tour([(0, 0), (.150, 0), (.153, .004), (.150, .014), (.060, .024), (.022, .034), (.018, .06), (0, .06)], 'fonte', 36); p.cyl(.0115, .80, (0, 0, .45), 'chrome', 14); p.cyl(.018, .06, (0, 0, .85), 'noir', 14, b=.004); p.cyl(.008, .52, (0, 0, 1.12), 'chrome', 12)
    p.boite((.016, .040, .030), (0, .006, 1.385), 'noir', .005)
    with p.en(T(0, .036, 1.40), R('X', -24)):
        L = [(.034 * cos(t), .024 * sin(t)) for t in (2 * pi * i / 28 for i in range(28))]; an = lambda z, k: [(x * k, y * k, z) for x, y in L]
        p.loft([an(-.030, .55), an(-.024, .80), an(-.005, .98), an(.012, 1.04), an(.060, 1.08), an(.088, .96), an(.102, .72), an(.108, .35)], 'chrome', True, True)
        for i in range(-3, 4): p.lisse([(i * .0082, (.0245 * 1.06) * max(.1, 1 - (i * .0082 / .0362) ** 2) ** .5 + .0006, z) for z in (.018, .040, .066)] + [(i * .0076, .0232 * max(.1, 1 - (i * .0082 / .0362) ** 2) ** .5 + .0006, .090)], .0022, 'noir', 5, 3)
        for z, k in ((.030, 1.055), (.054, 1.075), (.077, 1.02)): p.tube([(x * k * 1.012, y * k * 1.012, z) for x, y in L], .0013, 'chrome', 5, ferme=True)
    g = p.rnd; p.lisse([(0, .020, 1.372), (.028, .0, 1.32), (.020, .010, 1.15), (-.018, .008, .98), (.024, .006, .84), (.020, .012, .40), (.030, .03, .08), (.10, .10, .022), (.19, .06, .006), (.22, -.06, .006), (.12, -.20, .006), (-.06, -.21, .006), (-.20, -.10, .006)], .0036, 'caoutchouc', 6, 5)


@fiche('ampli', 'Ampli à lampes', (.56, .50, .27), 17, 130, 'loisirs', 'peu commun', FETE, 'skai', ['skai', 'cuir', 'creme', 'vinyl_vert'], surface=True, light=dict(color='#ff9a50', power=.5))
def _(p, o):
    for k in (-1, 1): p.boite((.018, .25, .455), (k * .266, 0, .2425), 'skai', .006)
    p.boite((.516, .25, .018), (0, 0, .024), 'skai', .004); p.boite((.516, .25, .018), (0, 0, .461), 'skai', .004); p.boite((.516, .010, .42), (0, -.112, .2425), 'skai', .002)
    p.nappe(lambda u, v: (-.256 + .512 * u, .096 + .004 * sin(pi * u) * sin(pi * v), .034 + .320 * v), 10, 6, 'jute'); p.boite((.512, .008, .322), (0, .086, .194), 'noir', .001)
    for a, b, d in (((-.256, .036), (.256, .036), 0), ((-.256, .352), (.256, .352), 0), ((-.254, .036), (-.254, .352), 0), ((.254, .036), (.254, .352), 0)): p.tube([(a[0], .102, a[1]), (b[0], .102, b[1])], .004, 'laiton', 6)
    p.boite((.512, .12, .088), (0, .036, .405), 'noir', .003); p.boite((.500, .003, .078), (0, .0975, .405), 'laiton', .001)
    for i in range(6): p.bouton((-.185 + .058 * i, .099, .410), .0135, 'os'); [p.boite((.0012, .001, .005), (-.185 + .058 * i + .020 * cos(t), .0995, .410 + .020 * sin(t)), 'noir', 0) for t in np.linspace(-.7, 3.84, 6)]
    for i in range(2): p.cyl(.0085, .006, (-.232, .100, .392 + .028 * i), 'acier', 12, 'Y'); p.cyl(.0045, .008, (-.232, .1005, .392 + .028 * i), 'noir', 10, 'Y')
    p.cyl(.008, .008, (.180, .101, .410), 'chrome', 12, 'Y'); p.cyl(.006, .012, (.180, .104, .410), 'feu_rouge', 10, 'Y', b=.002); p.boite((.010, .010, .020), (.222, .103, .410), 'chrome', .002)
    p.lisse([(-.09, 0, .470), (-.085, 0, .488), (0, 0, .494), (.085, 0, .488), (.09, 0, .470)], .0085, 'cuir', 8, 5); [p.boite((.030, .026, .006), (k * .093, 0, .472), 'laiton', .002) for k in (-1, 1)]
    for sx in (-1, 1):
        for sy in (-1, 1): p.boule(.014, (sx * .225, sy * .095, .010), 'caoutchouc', 10, 6, (1, 1, .8)); p.boite((.020, .020, .024), (sx * .2665, sy * .1165, .461), 'laiton', .003); p.boite((.020, .020, .024), (sx * .2665, sy * .1165, .024), 'laiton', .003)
    l = o.allume(); l.cyl(.0068, .013, (.180, .1045, .410), 'lampe', 10, 'Y', b=.002)


@fiche('orgue_barbarie', 'Orgue de Barbarie', (.74, 1.30, .92), 46, 390, 'loisirs', 'épique', FETE, 'rouge', ['rouge', 'vert', 'bleu', 'creme'])
def _(p, o):
    p.boite((.62, .40, .035), (0, 0, .415), 'noyer', .006, 1, 0); p.boite((.60, .38, .50), (0, 0, .680), 'rouge', .008); p.boite((.66, .44, .030), (0, 0, .945), 'noyer', .008, 1, 0); p.boite((.64, .42, .020), (0, 0, .925), 'laiton', .004)
    # façade : niche et tuyaux
    p.boite((.50, .006, .37), (0, .191, .690), 'noir', .001); [p.boite((.035, .020, .40), (k * .262, .196, .690), 'laiton', .005) for k in (-1, 1)]; [p.boite((.56, .020, .030), (0, .196, z), 'laiton', .005) for z in (.492, .888)]
    for i in range(11):
        x = -.215 + .043 * i; h = .335 - .024 * (5 - abs(i - 5)) if i % 1 == 0 else .3; m = 'laiton' if i % 2 else 'cuivre'
        with p.en(T(x, .206, .507)): p.tour([(0, 0), (.006, 0), (.0165, .030), (.0165, h), (.0135, h), (.0135, h - .02), (0, h - .02)], m, 16); p.boite((.018, .004, .012), (0, .0155, .045), 'noir', .001)
    for k in (-1, 1): p.tube([(k * .3025, -.13, .54), (k * .3025, .13, .54), (k * .3025, .13, .82), (k * .3025, -.13, .82)], .005, 'laiton', 6, ferme=True); p.boule(.05, (k * .300, 0, .68), 'laiton', 14, 8, (.18, 1, 1))
    # carton perforé qui sort de la boîte
    p.boite((.24, .20, .070), (-.12, -.02, .995), 'noyer', .006, 1, 0); p.boite((.21, .205, .004), (-.12, -.02, 1.0), 'noir', 0); p.nappe(lambda u, v: (-.215 + .19 * u, .07 + .26 * v, 1.005 - .012 * v - .19 * max(0, v - .45) ** 2), 1, 10, 'carton', ep=.003); g = p.rnd
    for _ in range(26): v = g.uniform(.04, .92); x = -.205 + .015 * g.randint(0, 11); y = .07 + .26 * v; p.boite((.006, g.uniform(.008, .024), .0006), (x, y, 1.0056 - .012 * v - .19 * max(0, v - .45) ** 2), 'noir', 0)
    q = o.mobile('manivelle', (.30, 0, .66), 'X', 360); q.cyl(.012, .06, (.325, 0, .66), 'acier', 12, 'X')
    with q.en(T(.345, 0, .66), R('Y', 90)): q.tour([(.115, -.008), (.130, -.010), (.134, 0), (.130, .010), (.115, .008), (.115, -.008)], 'noir', 32); [q.tube([(.012 * cos(a), .012 * sin(a), 0), (.120 * cos(a), .120 * sin(a), 0)], .007, 'noir', 6) for a in (2 * pi * i / 5 for i in range(5))]; q.cyl(.022, .024, (0, 0, 0), 'laiton', 14, b=.003); q.cyl(.0055, .03, (0, .118, .012), 'acier', 8); q.cyl(.012, .062, (0, .118, .046), 'bois_clair', 12, b=.004)
    # chariot
    for k in (-1, 1): p.tube([(k * .24, .15, .40), (k * .24, .13, .24)], .013, 'noir', 8); p.tube([(k * .24, -.15, .40), (k * .24, -.17, .05), (k * .24, -.19, .012)], .013, 'noir', 8); p.lisse([(k * .26, -.18, .42), (k * .26, -.34, .56), (k * .26, -.44, .86), (k * .24, -.46, .93)], .013, 'noir', 8, 5); p.tube([(k * .24, .13, .24), (k * .24, -.17, .20)], .010, 'noir', 7)
    p.cyl(.017, .52, (0, -.46, .93), 'noyer', 12, 'X', b=.004); p.cyl(.010, .68, (0, .13, .24), 'acier', 10, 'X')
    for k in (-1, 1):
        with p.en(T(k * .325, .13, .24), R('Y', 90)): p.tour([(.218, -.013), (.238, -.012), (.240, 0), (.238, .012), (.218, .013), (.218, -.013)], 'caoutchouc', 36); p.tour([(.204, -.011), (.219, -.011), (.219, .011), (.204, .011), (.204, -.011)], 'bois_clair', 36); p.cyl(.028, .055, (0, 0, 0), 'laiton', 16, b=.004); [p.tube([(.024 * cos(a), .024 * sin(a), 0), (.208 * cos(a), .208 * sin(a), 0)], [.010, .0075], 'bois_clair', 7) for a in (2 * pi * i / 10 for i in range(10))]
    q = o.lointain()
    q.boite((.60, .38, .52), (0, 0, .670), 'rouge', 0); q.boite((.66, .44, .035), (0, 0, .940), 'noyer', 0); q.boite((.62, .40, .035), (0, 0, .415), 'noyer', 0); q.boite((.52, .012, .40), (0, .194, .690), 'laiton', 0); q.boite((.46, .008, .34), (0, .202, .690), 'noir', 0); [q.boite((.030, .008, .30), (-.15 + .15 * i, .209, .68), 'cuivre', 0) for i in range(3)]; q.boite((.21, .24, .06), (-.12, .03, .985), 'carton', 0)
    for k in (-1, 1):
        q.boite((.026, .026, .42), (k * .24, -.17, .21), 'noir', 0)
        with q.en(T(k * .325, .13, .24), R('Y', 90)): q.tour([(.240, 0), (.196, 0)], 'bois_clair', 8); q.tour([(.196, .001), (.240, .001)], 'bois_clair', 8)
        for a in (0, 60, 120):
            with q.en(T(k * .325, .13, .24), R('X', a)): q.boite((.012, .40, .022), (0, 0, 0), 'bois_clair', 0)
        q.tube([(k * .25, -.18, .42), (k * .25, -.44, .90)], .014, 'noir', 3)
    q.boite((.52, .03, .03), (0, -.46, .92), 'noyer', 0)


@fiche('lampions', 'Guirlande de lampions', (2.40, .62, .26), 1.6, 28, 'voyageur', 'commun', FETE, 'papier', ['papier', 'rose', 'vinyl_ocre', 'vinyl_bleu'], wall=True, light=dict(color='#ffc27a', power=1.0))
def _(p, o):
    y = .13; c = lambda x: .60 - .10 * (1 - (x / 1.2) ** 2); p.tube([(x, y - .10 * (abs(x) > 1.19), c(x)) for x in np.linspace(-1.2, 1.2, 25)], .004, 'noir', 6)
    for k in (-1, 1): p.cyl(.012, .125, (k * 1.195, .0625, c(1.195)), 'acier', 10, 'Y', b=.003)
    l = o.allume()
    for i, (m, r, a) in enumerate((('papier', .105, .85), ('vinyl_rouge', .085, 1.15), ('vinyl_ocre', .110, .85), ('papier', .085, 1.2), ('vinyl_bleu', .105, .85))):
        x = -.92 + .46 * i; z = c(x) - .035 - r * a; n = 11; P = [(.026, z + r * a * .99)]
        for j in range(n): t = pi * (.10 + .80 * j / (n - 1)); P += [(r * sin(t) * .965, z + r * a * cos(t) + r * a * .035), (r * sin(t), z + r * a * cos(t))]
        P += [(.026, z - r * a * .99)]
        with p.en(T(x, y, 0)): p.tour(P[::-1], m, 22); p.tour([(0, z + r * a * .97), (.028, z + r * a * .97), (.030, z + r * a * 1.0), (.028, z + r * a * 1.05), (0, z + r * a * 1.05)], 'noir', 18); p.tube([(0, 0, z + r * a), (0, 0, c(x))], .003, 'noir', 5); p.tour([(0, z - r * a * 1.03), (.027, z - r * a * 1.02), (.027, z - r * a * .97), (0, z - r * a * .97)], 'noir', 18); p.tube([(0, 0, z - r * a), (0, 0, z - r * a - .035)], .0022, 'rouge', 5); p.tour([(0, z - r * a - .085), (.009, z - r * a - .085), (.006, z - r * a - .040), (0, z - r * a - .032)], 'orange_tissu', 10)
        with l.en(T(x, y, 0)): l.tour([(r * sin(pi * t) * 1.004 + .0006, z + r * a * cos(pi * t) * 1.0) for t in (.80, .70, .60, .50, .40, .30, .20)], 'abat_jour', 22)


@fiche('jeu_quilles', 'Jeu de quilles en bois', (.70, .32, .62), 5.5, 32, 'loisirs', 'commun', FETE + ('foret',), 'bois_clair', ['bois_clair', 'noyer', 'vieux_bois'], lot=True)
def _(p, o):
    for i, (x, y) in enumerate(((0, .18), (-.10, .06), (.10, .06), (-.20, -.06), (0, -.06), (.20, -.06), (-.10, -.18), (.10, -.18), (0, -.27))):
        with p.en(T(x, y, 0)): p.tour([(0, 0), (.026, 0), (.029, .004), (.039, .075), (.037, .115), (.022, .185), (.017, .205), (.019, .222), (.027, .240), (.028, .258), (.021, .276), (0, .283)], 'bois_clair', 20); p.tube(cercle(.0178, (0, 0, .206), 20), .0032, ('rouge', 'bleu', 'ocre')[i % 3], 6, ferme=True); p.tube(cercle(.0385, (0, 0, .090), 24), .0022, ('rouge', 'bleu', 'ocre')[i % 3], 6, ferme=True)
    p.boule(.062, (.27, .20, .062), 'noyer', 24, 16); p.boule(.055, (-.25, .235, .055), 'noyer', 22, 14)


@fiche('baby_foot', 'Baby-foot de café', (1.36, .92, 1.40), 72, 260, 'loisirs', 'rare', FETE, 'noyer', ['noyer', 'bois_clair', 'vert'])
def _(p, o):
    L, l, zt = .60, .34, .90
    for k in (-1, 1): p.boite((.72, .028, .20), (0, k * (L + .014), .80), 'noyer', .006, 1, 0); p.boite((.028, 1.256, .20), (k * (l + .014), 0, .80), 'noyer', .006, 1, 1); p.boite((.055, 1.30, .022), (k * (l + .014), 0, zt + .008), 'bois_clair', .006, 1, 1); p.boite((.66, .055, .022), (0, k * (L + .014), zt + .008), 'bois_clair', .006, 1, 0)
    p.boite((.70, 1.22, .018), (0, 0, .712), 'noyer', .003, 1, 1); p.boite((.68, 1.20, .012), (0, 0, .772), 'vert', .001)
    for y in (0,): p.boite((.67, .008, .001), (0, y, .7785), 'blanc', 0)
    p.tube(cercle(.085, (0, 0, .7785), 28), .0030, 'blanc', 4, ferme=True); [p.tube([(-.16, k * .598, .7785), (-.16, k * .46, .7785), (.16, k * .46, .7785), (.16, k * .598, .7785)], .003, 'blanc', 4) for k in (-1, 1)]; [p.boite((.20, .004, .080), (0, k * .5985, .820), 'noir', .001) for k in (-1, 1)]
    for sx in (-1, 1):
        for sy in (-1, 1): p.loft([[(sx * (l - .02) + a * w, sy * (L - .045) + b * w, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w in ((0, .030), (.03, .033), (.70, .046))], 'noyer', True, True); p.boule(.022, (sx * (l - .02), sy * (L - .045), .012), 'caoutchouc', 10, 6, (1.3, 1.3, .55))
    for i, (n, cote) in enumerate(((1, 1), (2, 1), (3, -1), (5, 1), (5, -1), (3, 1), (2, -1), (1, -1))):
        y = -.525 + .15 * i; dec = p.rnd.uniform(-.04, .04); a = p.rnd.uniform(-20, 20); m = 'rouge' if cote > 0 else 'bleu'
        p.tube([(-.50 + dec, y, .855), (.50 + dec, y, .855)], .0075, 'chrome', 8); xh = cote * .545 + dec; p.cyl(.0165, .105, (xh, y, .855), 'bois_clair', 12, 'X', b=.005); p.cyl(.0125, .02, (-cote * .50 + dec, y, .855), 'caoutchouc', 10, 'X', b=.003); [p.cyl(.017, .010, (k * .371, y, .855), 'chrome', 12, 'X', b=.002) for k in (-1, 1)]
        for j in range(n):
            x = (j - (n - 1) / 2) * (.60 / max(n, 2.4)) + dec * .6
            with p.en(T(x, y, .855), R('X', a)): p.loft([[(w * u, d * v, z) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, d in ((-.072, .010, .012), (-.055, .010, .0065), (-.018, .013, .008), (-.016, .015, .010), (.020, .016, .010), (.028, .008, .007))], m, True, True); p.boule(.0105, (0, 0, .038), 'peau', 8, 6)
    p.boule(.017, (.07, .04, .7955), 'liege', 12, 8)
    for k in (-1, 1): [p.boule(.0095, (-.16 + .036 * i, k * (L + .014), zt + .030), 'vinyl_rouge' if k < 0 else 'vinyl_bleu', 8, 6) for i in range(10)]; p.tube([(-.19, k * (L + .014), zt + .030), (.19, k * (L + .014), zt + .030)], .0026, 'chrome', 5); [p.tube([(x, k * (L + .014), zt + .018), (x, k * (L + .014), zt + .032)], .004, 'chrome', 6) for x in (-.19, .19)]
    q = o.lointain()
    for k in (-1, 1): q.boite((.72, .04, .21), (0, k * (L + .014), .805), 'noyer', 0); q.boite((.04, 1.20, .21), (k * (l + .014), 0, .805), 'noyer', 0); q.boite((.06, 1.30, .02), (k * (l + .014), 0, .918), 'bois_clair', 0); q.boite((.66, .06, .02), (0, k * (L + .014), .918), 'bois_clair', 0); [q.boite((.075, .075, .72), (k * (l - .02), s * (L - .045), .36), 'noyer', 0) for s in (-1, 1)]
    q.boite((.68, 1.20, .012), (0, 0, .80), 'vert', 0)
    for i, (n, cote) in enumerate(((1, 1), (2, 1), (3, -1), (5, 1), (5, -1), (3, 1), (2, -1), (1, -1))): y = -.525 + .15 * i; q.boite((1.02, .014, .014), (cote * .04, y, .87), 'acier', 0) if i % 2 else None; q.boite((.42, .02, .07), (0, y, .845), 'rouge' if cote > 0 else 'bleu', 0) if n > 2 else None


@fiche('pinata', 'Piñata en papier', (.54, .72, .24), 1.2, 18, 'animaux', 'peu commun', FETE + ('canyon', 'steppe'), 'rose', ['rose', 'vinyl_ocre', 'vinyl_vert'], hang=True)
def _(p, o):
    K = ('rose', 'vinyl_ocre', 'vinyl_vert', 'vinyl_bleu', 'orange_tissu'); g = p.rnd
    def manchon(P, R1, R2, n, d, m0=0):
        A, B = Vector(P[0]), Vector(P[1])
        for i in range(n):
            t0, t1 = i / n, (i + 1.55) / n; q = A.lerp(B, t0); r0 = R1 + (R2 - R1) * t0; h = (B - A).length / n
            with p.en(T(*q), (B - A).to_track_quat('Z', 'Y').to_matrix().to_4x4()):
                w = 16; e = lambda r, z, f=0: [(r * cos(t) * (1 + f * (j % 2)), r * sin(t) * d * (1 + f * (j % 2)), z - f * .10 * (j % 2)) for j, t in enumerate(2 * pi * j / w for j in range(w))]; p.loft([e(r0 * 1.10, -h * .35, .06), e(r0 * .99, h * .55), e(r0 * .90, h * 1.1)], K[(i + m0) % 5], True, True)
    manchon(((-.17, 0, .27), (.15, 0, .27)), .092, .088, 8, .88)
    for x in (-.135, .115):
        for y in (-.045, .045): manchon(((x, y, .0), (x, y, .21)), .032, .036, 5, 1, int(x > 0))
    manchon(((.13, 0, .30), (.205, 0, .46)), .062, .050, 4, .85, 2); manchon(((.180, 0, .475), (.305, 0, .425)), .055, .040, 4, .85, 1)
    for k in (-1, 1): p.loft([[(.188 + a, k * .030 + b * 1.0, z) for a, b in ((-w, -.012), (w, -.012), (w, .012), (-w, .012))] for z, w in ((.50, .018), (.56, .020), (.62, .004))], 'rose', True, True); p.boule(.010, (.245, k * .044, .478), 'noir', 9, 6)
    manchon(((-.18, 0, .28), (-.245, 0, .16)), .018, .030, 4, 1, 3)
    for i in range(26): a = g.uniform(-1, 1); p.tube([(-.244, 0, .165), (-.262 + .03 * a, g.uniform(-.03, .03), .10), (-.266 + .04 * a, g.uniform(-.04, .04), .045)], [.004, .004, .002], K[i % 5], 4)
    p.tube([(0, 0, .34), (0, 0, .66)], .0035, 'corde', 5); p.tube(cercle(.018, (0, 0, .678), 12, 'xz'), .0032, 'corde', 5, ferme=True)


@fiche('boite_musique', 'Boîte à musique', (.19, .21, .15), .7, 55, 'voyageur', 'rare', FETE + ('montagne',), 'noyer', ['noyer', 'bois_clair', 'rouge'], conteneur=2)
def _(p, o):
    for k in (-1, 1): p.boite((.170, .008, .092), (0, k * .061, .052), 'noyer', .002, 1, 0); p.boite((.008, .114, .092), (k * .081, 0, .052), 'noyer', .002, 1, 1)
    p.boite((.176, .136, .008), (0, 0, .006), 'noyer', .003, 1, 0); p.boite((.154, .114, .004), (0, 0, .013), 'velours', .001) if 'velours' in M else p.boite((.154, .114, .004), (0, 0, .013), 'velours_vert', .001)
    p.boite((.150, .050, .005), (0, .028, .046), 'velours_vert', .001)
    p.cyl(.0105, .070, (-.018, -.030, .030), 'laiton', 18, 'X', b=.001); g = p.rnd
    for _ in range(46): t = g.uniform(.2, 2.6); x = -.050 + .064 * g.random(); p.boite((.0012, .0012, .0012), (x, -.030 + .0107 * cos(t), .030 + .0107 * sin(t)), 'acier', 0)
    for i in range(16): p.boite((.0030, .020 + .0006 * i, .0012), (-.050 + .0042 * i, -.0105 + .0003 * i, .036), 'acier', 0)
    p.boite((.074, .010, .008), (-.018, .004, .034), 'laiton', .001); p.boite((.090, .046, .004), (-.012, -.026, .016), 'laiton', .001); p.cyl(.013, .016, (.040, -.030, .030), 'laiton', 16, 'X', b=.002); [p.boite((.004, .016, .028), (x, -.030, .028), 'laiton', .001) for x in (-.056, .022)]
    q = o.mobile('danseuse', (.0, .028, .049), 'Z', 180)
    with q.en(T(0, .028, 0)): q.tour([(0, .0480), (.012, .0480), (.012, .051), (.002, .052), (.0016, .067), (0, .067)], 'laiton', 14)
    with q.en(T(0, .028, .066)): q.tour([(0, 0), (.0125, .0005), (.0130, .0015), (.0035, .0065), (.0030, .0095), (.0042, .0150), (.0018, .0170), (.0014, .0185), (0, .0186)], 'vinyl_rose', 18); q.boule(.0036, (0, 0, .0215), 'peau', 12, 8); q.boule(.0021, (0, -.0012, .0252), 'noyer', 8, 6); [q.lisse([(k * .0034, 0, .0155), (k * .0085, .002, .0200), (k * .0030, .001, .0285)], .0009, 'peau', 5, 4) for k in (-1, 1)]
    p.cyl(.004, .024, (.096, -.02, .036), 'laiton', 10, 'X'); p.boite((.004, .024, .012), (.108, -.02, .036), 'laiton', .003)
    c = o.mobile('couvercle', (0, -.065, .099), 'X', 100); c.boite((.176, .136, .010), (0, 0, .1040), 'noyer', .003, 1, 0); c.boite((.110, .078, .0025), (0, 0, .1095), 'laiton', .001); c.boite((.100, .068, .003), (0, 0, .1100), 'noyer', .001, 1, 0); c.boite((.150, .110, .002), (0, 0, .0983), 'miroir', 0); c.boite((.020, .004, .014), (0, .0695, .100), 'laiton', .001)


@fiche('poste_radio', 'Poste à lampes en bois', (.46, .32, .24), 7, 75, 'voyageur', 'peu commun', FETE + ('foret', 'montagne'), 'noyer', ['noyer', 'bois_clair'], surface=True, light=dict(color='#ffcf86', power=.6))
def _(p, o):
    n = 30; e = lambda y, k: [((.222 * k) * abs(cos(t)) ** .35 * (1 if cos(t) > 0 else -1), y, .163 + (.147 * k) * abs(sin(t)) ** .42 * (1 if sin(t) > 0 else -1)) for t in (2 * pi * i / n for i in range(n))]
    p.loft([e(-.108, .97), e(-.104, 1), e(.088, 1), e(.100, .985), e(.106, .955), e(.100, .925), e(.092, .915)], 'noyer', True, True)
    p.nappe(lambda u, v: (-.185 + .205 * u, .0945 + .003 * sin(pi * u) * sin(pi * v), .115 + .150 * v), 8, 6, 'jute'); [p.tube([(-.185 + .0342 * i, .101, .112), (-.185 + .0342 * i, .101, .268)], .0035, 'laiton', 6) for i in range(7)]; [p.tube([(-.188, .101, z), (.024, .101, z)], .0035, 'laiton', 6) for z in (.112, .268)]
    p.boite((.150, .010, .150), (.112, .094, .190), 'noir', .004); p.boite((.136, .003, .136), (.112, .0995, .190), 'cadran', .001); p.tube([(.040, .101, .118), (.184, .101, .118), (.184, .101, .262), (.040, .101, .262)], .0035, 'laiton', 6, ferme=True)
    for i in range(4): z = .148 + .026 * i; p.boite((.112, .001, .0010), (.112, .1014, z), 'creme', 0); [p.boite((.0011, .001, .006 if j % 3 else .010), (.060 + .0104 * j, .1014, z + .004), 'creme', 0) for j in range(11)]
    p.boite((.0018, .001, .108), (.128, .1020, .190), 'vinyl_rouge', 0)
    for x in (-.155, -.045, .070, .165): p.cyl(.0165, .020, (x, .104, .066), 'os', 18, 'Y', b=.004); p.cyl(.010, .004, (x, .1150, .066), 'laiton', 16, 'Y')
    p.boite((.34, .003, .012), (0, -.110, .10), 'noir', 0); [p.boite((.30, .003, .006), (0, -.1095, .15 + .02 * i), 'noir', 0) for i in range(6)]; [p.cyl(.013, .018, (sx * .16, sy * .07, .009), 'caoutchouc', 12, b=.003) for sx in (-1, 1) for sy in (-1, 1)]
    l = o.allume(); l.boite((.128, .0012, .126), (.112, .1010, .190), 'abat_jour', 0)
    q = o.lointain()
    q.boite((.42, .20, .30), (0, -.004, .163), 'noyer', 0); q.boite((.46, .19, .23), (0, -.004, .163), 'noyer', 0); q.boite((.205, .010, .150), (-.082, .098, .190), 'jute', 0); q.boite((.150, .010, .150), (.112, .098, .190), 'cadran', 0); [q.boite((.028, .02, .028), (x, .102, .066), 'os', 0) for x in (-.155, -.045, .070, .165)]


@fiche('tambourin', 'Tambourin à cymbalettes', (.27, .27, .055), .4, 14, 'loisirs', 'commun', FETE, 'bois_clair', ['bois_clair', 'noyer', 'rouge'], wall=True)
def _(p, o):
    with p.en(T(0, .0, .135), R('X', -90)):
        n = 40; p.tour([(.122, .002), (.130, .002), (.130, .013), (.122, .013), (.122, .002)], 'bois_clair', n); p.tour([(.122, .033), (.130, .033), (.130, .050), (.122, .050), (.122, .033)], 'bois_clair', n); p.tour([(0, .0515), (.1295, .0515), (.1322, .0495), (.1322, .040), (.1300, .040), (.1300, .0480), (0, .0480)], 'peau_tambour', n)
        for i in range(6):
            a = 2 * pi * i / 6
            with p.en(R('Z', 60 * i)): p.nappe(lambda u, v: (.130 * cos((u - .5) * .52), .130 * sin((u - .5) * .52), .012 + .022 * v), 5, 1, 'bois_clair', ep=.008)
            with p.en(R('Z', 60 * i + 30), T(.126, 0, .023)): p.cyl(.0013, .022, (0, 0, 0), 'acier', 6); [p.tour([(0, z + s * .0022), (.007, z + s * .002), (.018, z), (.018, z - s * .0006), (.007, z + s * .0012), (0, z + s * .0014)][::-s], 'laiton', 16) for z, s in ((-.003, -1), (.003, 1))]
        for i in range(24): a = 2 * pi * i / 24; p.boule(.0024, (.1312 * cos(a), .1312 * sin(a), .0435), 'laiton', 6, 4)


@fiche('gramophone', 'Gramophone à pavillon', (.62, .74, .60), 9, 190, 'voyageur', 'épique', FETE, 'laiton', ['laiton', 'cuivre', 'noir', 'vinyl_vert'])
def _(p, o):
    p.boite((.38, .36, .022), (0, 0, .015), 'noyer', .006, 1, 0); p.boite((.34, .32, .120), (0, 0, .085), 'noyer', .005, 1, 0); p.boite((.38, .36, .020), (0, 0, .154), 'noyer', .006, 1, 0); [p.boite((.24, .004, .070), (0, .161, .086), 'laiton', .001), p.boite((.228, .005, .058), (0, .162, .086), 'noyer', .001, 1, 0)]
    q = o.mobile('plateau', (-.0, .035, .17), 'Z', 180)
    with q.en(T(0, .035, 0)): q.tour([(0, .168), (.128, .168), (.130, .171), (.130, .180), (0, .180)], 'acier', 40); q.tour([(0, .180), (.124, .180), (.125, .1815), (.124, .183), (.045, .1832), (0, .1832)], 'noir', 40); q.tour([(0, .1833), (.040, .1833), (.040, .1838), (0, .1839)], 'vinyl_rouge', 28); q.cyl(.003, .012, (0, 0, .189), 'chrome', 8); [q.tube(cercle(r, (0, 0, .1832), 40), .0004, 'cadran', 3, ferme=True) for r in (.060, .085, .108)]
    # bras acoustique, tête de lecture et pavillon
    p.cyl(.024, .05, (.0, -.165, .185), 'laiton', 16, b=.004); p.lisse([(0, -.165, .200), (.0, -.165, .262), (.02, -.135, .285), (.09, -.055, .262), (.098, .0, .230)], .011, 'laiton', 10, 5)
    with p.en(T(.098, .012, .216), R('Y', 72)): p.cyl(.024, .012, (0, 0, 0), 'laiton', 20, b=.003); p.cyl(.017, .003, (0, 0, .007), 'os', 16)
    p.tube([(.098, .014, .198), (.093, .020, .1835)], .0012, 'acier', 5)
    A = [Vector(q_) for q_ in courbe([(0, -.165, .205), (0, -.215, .30), (0, -.215, .42), (0, -.150, .505), (0, -.02, .545), (0, .16, .555)], 5)]; m = len(A); n = 32; an = []
    for i, c in enumerate(A):
        t = (A[min(i + 1, m - 1)] - A[max(i - 1, 0)]).normalized(); u = Vector((1, 0, 0)); v = t.cross(u).normalized(); k = i / (m - 1); r = .013 + .030 * k + .165 * max(0, (k - .42) / .58) ** 2.1; an.append((c, u, v, r, k))
    e = lambda c, u, v, r, k, d: [tuple(c + (u * cos(a) + v * sin(a)) * (r - d) * (1 + .055 * max(0, (k - .5) * 2) * abs(cos(a * 4.0)))) for a in (2 * pi * j / n for j in range(n))]
    p.loft([e(*q_, 0) for q_ in an], 'laiton', True, False); p.loft([e(*q_, .0025) for q_ in an][::-1], 'laiton', False, True); p.tube(e(*an[-1], .001), .0035, 'laiton', 6, ferme=True)
    s = o.mobile('manivelle', (.17, 0, .09), 'X', 360); s.cyl(.007, .07, (.200, 0, .09), 'acier', 10, 'X'); s.lisse([(.232, 0, .09), (.238, .02, .088), (.238, .085, .072)], .006, 'acier', 8, 4); s.cyl(.010, .045, (.262, .085, .072), 'noyer', 12, 'X', b=.003)


construit('fete', 'Fête et musique')
