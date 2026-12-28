"""Garage et industrie : pneus, fûts, palettes, bennes, ferraille, engins de levage."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *


@decor('pneus_pile', 'Pile de pneus', solide=True, reduit=(.28, .06))
def _(p):
    g = p.rnd; z = 0
    for k in range(5): p.pneu(T(g.uniform(-.03, .03), g.uniform(-.03, .03), z) @ R('Z', g.uniform(0, 40)), .32, .19); z += .188


@decor('pneus_tas', 'Pneus en vrac', solide=True, reduit=(.26, .06))
def _(p):
    p.pneu(T(-.42, .05, 0)); p.pneu(T(-.36, .02, .19) @ R('Z', 20)); p.pneu(T(.33, .10, 0), .34, .2, jante='rouille'); p.pneu(T(-.02, .62, 0) @ R('Z', 11)); p.pneu(T(.20, -.02, .335) @ R('Y', 0) @ R('X', 78) @ T(0, 0, -.1), .33) if False else p.pneu(T(.42, -.36, .30) @ R('X', 64) @ T(0, 0, -.09), .33); p.pneu(T(-.02, .22, .30) @ R('X', -17) @ R('Y', 8), .31)


@decor('pneus_mur', 'Pneus appuyés au mur', solide=True, reduit=(.28, .06))
def _(p):
    for k, x in enumerate((-.62, -.05, .56)): p.pneu(T(x, .16 + .02 * k, .325) @ R('X', 76) @ T(0, 0, -.09), .33, jante='rouille' if k == 1 else None)
    p.pneu(T(-.33, .42, .31) @ R('Z', 8) @ R('X', 70) @ T(0, 0, -.09), .31)


def _palette(p, M_, m='planche'):
    g = p.rnd
    with p.en(M_):
        for y in (-.355, 0, .355):
            p.boite((1.2, .10, .022), (0, y, .011), m, .003); p.boite((1.2, .10 + .0, .022), (0, y, .111), m, .003)
            for x in (-.53, 0, .53): p.boite((.13, .10, .078), (x, y, .061), m, .004)
        for k in range(7): x = -.55 + k * 1.1 / 6; p.planche_((x, -.40, .133), (x, .40, .133), .115 if k % 2 == 0 else .095, .021, m)


@decor('palette', 'Palette')
def _(p): _palette(p, Matrix())


@decor('palettes_pile', 'Pile de palettes', solide=True, reduit=(.26, .06))
def _(p):
    g = p.rnd
    for k in range(6): _palette(p, T(g.uniform(-.04, .04), g.uniform(-.04, .04), k * .145) @ R('Z', g.uniform(-4, 4)))


@decor('palette_mur', 'Palettes dressées', solide=True)
def _(p): _palette(p, T(0, .30, .02) @ R('X', 76) @ T(0, .40, 0)); _palette(p, T(.10, .46, .02) @ R('X', 72) @ T(0, .40, 0))


def _fut(p, M_, m, ouvert=False):
    with p.en(M_): p.tour([(0, .012), (.27, .012), (.275, 0), (.292, .004), (.288, .02), (.288, .27), (.297, .285), (.288, .30), (.288, .57), (.297, .585), (.288, .60), (.288, .855), (.294, .87), (.29, .885), (.275, .882), (.272, .86 if not ouvert else .30), (0, .86 if not ouvert else .30)], [m] * 15 + [m if not ouvert else 'charbon'], 36); (p.cyl(.03, .016, (.17, .05, .866), 'fer', 14, b=.003), p.cyl(.016, .014, (-.18, -.04, .866), 'fer', 12, b=.003)) if not ouvert else None


@decor('futs_palette', 'Fûts sur palette', solide=True, teinte=('peint_b',))
def _(p):
    _palette(p, Matrix()); _fut(p, T(-.30, .02, .145), 'peint_b'); _fut(p, T(.30, -.03, .145) @ R('Z', 40), 'peint_r'); p.lisse([(-.30, .31, .60), (0, .27, .60), (.30, .26, .60), (.59, 0, .60), (.30, -.32, .60), (-.30, -.27, .60), (-.59, 0, .60), (-.30, .31, .60)], .012, 'toile_r', 4, 4)


@decor('fut_couche', 'Fût couché', solide=True, teinte=('peint_v',))
def _(p): _fut(p, T(-.44, 0, .296) @ R('Y', 90), 'peint_v'); [p.boite((.12, .10, .09), (.1 * 0 + x, s * .24, .045), 'planche', .006) for x in (-.2, .2) for s in (-1, 1)]


@decor('brasero_fut', 'Fût brasero', solide=True)
def _(p): _fut(p, Matrix(), 'rouille', True); g = p.rnd; [p.cyl(.022, .004, (.289 * cos(a), .289 * sin(a), z), 'charbon', 8, 'X' if abs(cos(a)) > .7 else 'Y') for a in (0, pi / 2, pi, -pi / 2) for z in (.14, .42)]; [p.lisse([(g.uniform(-.1, .1), g.uniform(-.1, .1), .30), (g.uniform(-.24, .24), g.uniform(-.24, .24), g.uniform(.75, 1.02))], [.03, .026], 'charbon', 7, 1) for _ in range(5)]


@decor('ferraille_tas', 'Tas de ferraille', solide=True, reduit=(.32, .08))
def _(p):
    g = p.rnd; p.tas(1.25, .42, 'rouille', n=30, rang=8, bosse=.9, ech=(1.2, .8))
    for i in range(16): a, z = g.uniform(0, pi), g.uniform(.10, .5); c = Vector((g.uniform(-.9, .9), g.uniform(-.5, .5), z)); d = Vector((cos(a), sin(a), g.uniform(-.25, .45))) * g.uniform(.35, .85); p.lisse([c - d, c + Vector((0, 0, g.uniform(-.08, .08))), c + d], g.uniform(.012, .035), ('rouille', 'fer', 'fonte_r')[i % 3], 8, 2)
    for i in range(9):
        w = p.en(T(g.uniform(-.8, .8), g.uniform(-.5, .5), g.uniform(.18, .52)), R('Z', g.uniform(0, 180)), R('X', g.uniform(-55, 55)), R('Y', g.uniform(-30, 30))); w.__enter__(); s = g.uniform(.3, .6); k = g.uniform(4, 8); p.nappe(lambda u, v: (s * (u - .5) * 1.6, s * (v - .5), .02 * sin(u * k * 3) + .05 * sin(v * 3 + i)), 18, 5, ('rouille', 'peint_v', 'zinc', 'peint_c', 'rouille')[i % 5], None, .004); w.__exit__(None, None, None)
    p.pneu(T(.85, .55, .12) @ R('X', 38), .31, jante='rouille'); p.tube(cercle(.19, (-.7, .42, .42), 26, 'xz'), .013, 'noir', 8, ferme=True); [p.tube([(-.7, .42, .42), (-.7 + .19 * cos(a), .42, .42 + .19 * sin(a))], .010, 'fer', 6) for a in (pi / 2, pi * 1.15, -pi * .15)]
    [p.tube(cercle(.05 + .006 * k, (.25 + .02 * sin(k), -.25, .50 + k * .028), 14), .007, 'rouille', 5) for k in range(7)]


@decor('benne', 'Benne à gravats', solide=True, teinte=('peint_o',), reduit=(.30, .08))
def _(p):
    L, W, H_ = 3.4, 1.75, 1.35; m = 'peint_o'; pr = [(-L / 2 + .55, .14), (L / 2 - .55, .14), (L / 2, H_), (-L / 2, H_)]
    for s in (-1, 1):
        with p.en(T(0, s * W / 2, 0), XZ): p.plaque([(-x, z) for x, z in pr], .012, m, .002)
        for x in (-.95, -.32, .32, .95): p.boite((.07, .06, H_ - .20), (x, s * (W / 2 + .03), .14 + (H_ - .2) / 2), m, .008)
        p.lisse([(-L / 2 - .02, s * (W / 2 + .012), H_), (L / 2 + .02, s * (W / 2 + .012), H_)], .042, m, 10, 1)
        for x in (-1.0, 1.0): p.cyl(.055, .16, (x, s * (W / 2 + .10), .82), 'fer', 16, 'Y', b=.008); p.cyl(.085, .02, (x, s * (W / 2 + .18), .82), 'fer', 16, 'Y', b=.004)
        p.boite((.75, .004, .13), (0, s * (W / 2 + .064), 1.12), m, 0); p.image(.70, .12, (0, W / 2 + .067, 1.12), 'danger', 'affiche_e') if s > 0 else None
    p.boite((L - 1.1, W, .02), (0, 0, .14), m, .003)
    for s in (-1, 1): p.brut([(s * (L / 2 - .55), -W / 2, .14), (s * (L / 2 - .55), W / 2, .14), (s * L / 2, W / 2, H_), (s * L / 2, -W / 2, H_)][::s], [[0, 1, 2, 3]], m); p.brut([(s * (L / 2 - .57), -W / 2, .16), (s * (L / 2 - .57), W / 2, .16), (s * (L / 2 - .02), W / 2, H_), (s * (L / 2 - .02), -W / 2, H_)][::-s], [[0, 1, 2, 3]], m); p.lisse([(s * (L / 2 + .012), -W / 2, H_), (s * (L / 2 + .012), W / 2, H_)], .042, m, 10, 1)
    [p.boite((L - 1.3, .12, .14), (0, y, .07), m, .01) for y in (-.5, .5)]
    p.nappe(lambda u, v: ((u - .5) * (L - .45), (v - .5) * (W - .05), .98 + .30 * sin(pi * u) * sin(pi * v) + .10 * noise.noise(Vector((u * 7, v * 5, 2))) + .06 * noise.noise(Vector((u * 17, v * 11, 5)))), 30, 14, 'pierre_g'); g = p.rnd
    for i in range(14): p.caillou(g.uniform(.05, .13), (g.uniform(-1.2, 1.2), g.uniform(-.6, .6), 1.18 + g.uniform(-.05, .08)), ('brique', 'beton', 'pierre_g')[i % 3], (1.3, .9, .7), 8)
    for i in range(6): c = Vector((g.uniform(-.9, .9), g.uniform(-.4, .4), 1.25)); a = g.uniform(0, pi); d = Vector((cos(a), sin(a) * .5, g.uniform(-.05, .35))) * g.uniform(.5, .9); p.planche_(c - d, c + d, .12, .03, ('planche', 'bois_b')[i % 2])


@decor('pompe_essence', 'Ancienne pompe à essence', solide=True, teinte=('peint_r',))
def _(p):
    m = 'peint_r'; p.dalle(1.15, .85, .16, (0, 0, 0), 'beton', .10, .02); p.dalle(.62, .46, .10, (0, 0, .16), 'noir', .05, .01); p.dalle(.58, .42, .78, (0, 0, .26), m, .07, .012); p.dalle(.62, .46, .05, (0, 0, 1.03), 'chrome', .07, .012); p.loft([anneau(.56, .40, .07, 1.08), anneau(.56, .40, .07, 1.42), anneau(.50, .36, .10, 1.60), anneau(.34, .28, .10, 1.70)], 'peint_c', False, True)
    for s in (-1, 1):
        with p.en(Matrix() if s > 0 else R('Z', 180)): p.boite((.40, .016, .26), (0, .202, 1.27), 'noir', .008); p.image(.24, .24, (0, .2105, 1.27), 'prix', 'affiche_e'); p.boite((.44, .008, .52), (0, .212, .64), m, .012); p.lisse([(-.18, .218, .90), (.18, .218, .90)], .008, 'chrome', 8, 1); p.lisse([(-.18, .218, .38), (.18, .218, .38)], .008, 'chrome', 8, 1)
    p.boule(.16, (0, 0, 1.86), 'lueur', 24, 16, (1, .55, 1)); p.tube(cercle(.162, (0, 0, 1.86), 30, 'xz'), .014, 'chrome', 8, ferme=True); p.cyl(.06, .06, (0, 0, 1.70), 'chrome', 18)
    p.boite((.07, .14, .22), (.33, 0, 1.12), 'noir', .01); p.lisse([(.30, .10, .95), (.42, .16, .50), (.50, .12, .20), (.46, -.02, .30), (.42, -.05, .80), (.40, 0, 1.05)], .017, 'gomme', 9, 8); p.lisse([(.37, 0, 1.02), (.40, .01, 1.18), (.40, .06, 1.28), (.40, .16, 1.30)], [.022, .022, .022, .02, .018, .014, .013, .012, .011, .011], 'zinc', 9, 3)


@decor('portique', 'Portique et palan', solide=True, teinte=('peint_j',))
def _(p):
    m = 'peint_j'; W = 2.6; H_ = 2.75
    for s in (-1, 1):
        for y in (-.75, .75): p.lisse([(s * W / 2, y, .12), (s * W / 2, y * .12, H_ - .1)], .045, m, 12, 1); p.cyl(.06, .05, (s * W / 2, y, .062), 'gomme', 18, 'X', b=.01); p.cyl(.03, .10, (s * W / 2, y, .13), 'fer', 10)
        p.lisse([(s * W / 2, -.56, .75), (s * W / 2, .56, .75)], .032, m, 10, 1); p.lisse([(s * W / 2, 0, 2.05), (s * (W / 2 - .55), 0, H_ - .06)], .03, m, 10, 1)
    p.boite((W + .5, .11, .016), (0, 0, H_ + .09), m, .002); p.boite((W + .5, .11, .016), (0, 0, H_ - .09), m, .002); p.boite((W + .5, .014, .17), (0, 0, H_), m, .001)
    p.dalle(.20, .16, .10, (.25, 0, H_ - .22), 'fer', .02, .01); [p.cyl(.05, .02, (.25 + s * .06, t * .07, H_ - .06), 'fer', 14, 'Y') for s in (-1, 1) for t in (-1, 1)]; p.dalle(.24, .20, .26, (.25, 0, H_ - .50), 'peint_r', .05, .02)
    p.chaine((.22, 0, H_ - .5), (.22, 0, 1.35), 'fer', .075, .010); p.chaine((.34, .06, H_ - .45), (.34, .06, .75), 'fer', .05, .005); p.chaine((.39, .06, H_ - .45), (.39, .06, .75), 'fer', .05, .005); p.lisse([(.34, .06, .75), (.365, .06, .70), (.39, .06, .75)], .005, 'fer', 5, 3); p.cyl(.05, .10, (.22, 0, 1.32), 'peint_r', 14, b=.012); p.lisse([(.22, 0, 1.27), (.22, 0, 1.18), (.275, 0, 1.10), (.22, 0, 1.04), (.165, 0, 1.09)], [.014, .015, .016, .018, .019, .021, .022, .022, .021, .020, .017, .014, .010], 'fer', 10, 3)


@decor('compresseur', 'Compresseur d’atelier', solide=True, teinte=('peint_b',))
def _(p):
    m = 'peint_b'
    with p.en(T(0, 0, .42), R('Y', 90)): p.tour([(0, -.55), (.10, -.545), (.17, -.51), (.205, -.44), (.21, -.40), (.21, .40), (.205, .44), (.17, .51), (.10, .545), (0, .55)], m, 34)
    for y in (-.24, .24): p.cyl(.13, .055, (.34, y, .13), 'gomme', 26, 'Y', b=.014); p.cyl(.07, .06, (.34, y, .13), 'fer', 18, 'Y')
    p.cyl(.014, .5, (.34, 0, .13), 'fer', 8, 'Y'); [p.boite((.05, .03, .22), (x, y, .20), m, .004) for x in (.34, -.36) for y in (-.16, .16)]; [p.cyl(.03, .10, (-.36, y, .05), 'gomme', 12) for y in (-.16, .16)]
    p.boite((.72, .30, .02), (0, 0, .64), m, .004); p.dalle(.20, .20, .18, (-.18, 0, .65), 'fonte_n', .04, .015); [p.boite((.22, .22, .008), (-.18, 0, .72 + k * .018), 'fonte_n', .002) for k in range(7)]; p.dalle(.15, .13, .07, (-.18, 0, .85), 'aluh', .02, .01)
    with p.en(T(.20, 0, .76), R('X', 90)): p.tour([(0, -.17), (.08, -.17), (.095, -.14), (.095, .12), (.08, .16), (0, .165)], 'peint_g', 26); [p.boite((.01, .012, .22), (.097 * cos(a), .097 * sin(a), -.01), 'peint_g', .001, 1, 2) for a in np.linspace(0, 2 * pi, 18, False)]
    p.cyl(.135, .025, (-.18, -.17, .76), 'fonte_n', 28, 'Y', b=.004); p.cyl(.05, .03, (.20, -.19, .76), 'fer', 18, 'Y'); [p.tube([(-.18, -.17, .76 + s * .135), (.20, -.19, .76 + s * .05)], .008, 'gomme', 6) for s in (-1, 1)]
    p.cyl(.04, .02, (-.46, .12, .70), 'chrome', 20, 'Y'); p.image(.07, .07, (-.46, .1305, .70), 'jauge', 'affiche_e'); p.lisse([(-.46, .12, .66), (-.46, .10, .60), (-.40, .05, .58)], .010, 'laiton', 8, 4); p.lisse([(.42, -.17, .58), (.62, -.17, .72), (.68, -.10, .78), (.68, .10, .78), (.62, .17, .72), (.42, .17, .58)], .014, m, 8, 5)
    P = [(-.62 + .20 * cos(a) * (1 + .02 * k), .10 + .18 * sin(a), .012 + .017 * k / 14) for k in range(56) for a in (2 * pi * k / 14,)]; p.tube(P + [(-.40, -.05, .06), (-.42, .02, .35), (-.44, .06, .56)], .008, 'peint_o', 6)


@decor('voiture_bachee', 'Voiture sous bâche', solide=True, teinte=('toile_g',), reduit=(.34, .10))
def _(p):
    L, W = 4.1, 1.66; prof = [(0, .30), (.02, .62), (.10, .74), (.27, .82), (.36, .98), (.44, 1.30), (.55, 1.38), (.72, 1.36), (.82, 1.12), (.90, .92), (.985, .84), (1, .35)]
    h = lambda t: np.interp(t, [a for a, _ in prof], [b for _, b in prof])
    hs = lambda t: sum(h(min(1, max(0, t + d))) for d in (-.03, -.015, 0, .015, .03)) / 5
    def f(u, v):
        t = v; s = 2 * u - 1; b = W / 2 * (.90 + .10 * sin(pi * min(1, max(0, t)))); H_ = hs(t); q = abs(s); toit = max(0, H_ - .82)
        if q < .55: x = q / .55 * (b - .06 - .22 * min(1, toit / .4)); z = H_ - .03 * (q / .55) ** 4 - .02 * abs(sin(t * 20)) * q
        elif q < .72: k = (q - .55) / .17; x = (b - .06 - .22 * min(1, toit / .4)) * (1 - k) + b * k; z = (H_ - .03) * (1 - k) + (.72 if toit > .05 else H_ - .10) * k
        else: k = (q - .72) / .28; x = b + .05 * k + .035 * sin(t * 46 + s) * k; z = (.72 if toit > .05 else H_ - .10) * (1 - k) + (.10 + .05 * sin(t * 23) + .04 * sin(t * 61)) * k
        # plis : tendus en biais depuis les bosses, serrés sous la corde, en tuyaux d'orgue vers le bas
        n = .012 * noise.noise(Vector((s * 5, t * 14, 1))); bas = max(0, (q - .55) / .45); cr = lambda e: (1 - abs(((e % 1) * 2) - 1)) ** 2.2
        pli = .055 * bas * cr(t * 9 + .35 * sin(t * 7) + s * .3) + .028 * (1 - bas) * cr(t * 5.5 + q * 1.7 * (1 if s > 0 else -1) + .4 * noise.noise(Vector((s * 2, t * 5, 3)))) + .016 * cr(t * 13 - q * 4)
        serre = sum(np.exp(-((t - c) * L / .16) ** 2) for c in (.402, .744)); x += pli * bas - .035 * serre * bas; z += n + pli * (1 - bas) - .022 * serre * (1 - bas)
        return (x * (1 if s > 0 else -1), (t - .5) * L + .02 * bas * sin(t * 31), z)
    p.nappe(lambda u, v: f(u, v), 84, 120, 'toile_g')
    for e in (0, 1): p.nappe(lambda u, v: (lambda a: (a[0] * 1.0, a[1] + (.03 + .03 * sin(u * 40)) * (1 - v) * (1 if e else -1), (.16 + .04 * sin(u * 17)) * (1 - v) + a[2] * v if abs(2 * u - 1) < .72 else a[2]))(f(u if e == 0 else 1 - u, e)), 44, 6, 'toile_g')
    for y in (-1.28, 1.22):
        for s in (-1, 1): p.pneu(T(s * (W / 2 - .02), y, .30) @ R('Y', 90 * s) @ T(0, 0, -.16), .30, .17, jante='rouille')
    p.lisse([(-.94, -.4, .14), (-.86, -.4, .70), (-.55, -.38, 1.36), (.55, -.38, 1.36), (.86, -.4, .70), (.94, -.4, .14)], .010, 'corde_c', 6, 5); p.lisse([(-.93, 1.0, .12), (-.86, 1.0, .72), (0, 1.0, .87), (.86, 1.0, .72), (.93, 1.0, .12)], .010, 'corde_c', 6, 5)


@decor('moteur_sol', 'Bloc moteur sur cales', solide=True)
def _(p):
    [p.boite((.70, .10, .10), (0, y, .05), 'planche', .008) for y in (-.18, .18)]
    with p.en(T(0, 0, .10)):
        p.dalle(.56, .26, .12, (0, 0, .0), 'fonte_n', .05, .02); p.dalle(.60, .30, .30, (0, 0, .11), 'fonte_r', .03, .012); p.dalle(.58, .24, .11, (0, 0, .41), 'aluh', .02, .01); p.dalle(.54, .17, .06, (0, 0, .52), 'peint_v', .05, .02)
        for k in range(4): x = -.21 + k * .14; p.cyl(.014, .07, (x, .05, .60), 'plast_n', 10); p.lisse([(x, .05, .63), (x, .14, .68), (.05 + k * .02, .22, .60), (.20, .22, .50)], .006, 'gomme', 6, 5); p.lisse([(x, -.12, .46), (x, -.22, .44), (x * .7, -.26, .32)], .021, 'rouille', 10, 4); p.cyl(.040, .008, (x, .152, .28), 'fer', 14, 'Y')
        p.lisse([(-.20, -.26, .32), (.20, -.26, .32), (.26, -.27, .10)], .03, 'rouille', 10, 4); p.cyl(.09, .035, (-.325, 0, .16), 'fonte_n', 26, 'X', b=.005); p.cyl(.055, .035, (-.325, .02, .38), 'fonte_n', 20, 'X', b=.005); p.cyl(.05, .035, (-.325, .15, .30), 'fer', 20, 'X', b=.005); p.cyl(.065, .13, (-.25, .18, .30), 'aluh', 22, 'X', b=.01); p.cyl(.15, .03, (.32, 0, .22), 'fer', 34, 'X', b=.004); p.tube([(-.325, .09, .16), (-.325, .20, .32), (-.325, .13, .345), (-.325, .02, .435), (-.325, -.05, .36), (-.325, -.09, .16), (-.325, 0, .07)], .008, 'gomme', 6, ferme=True)


@decor('poste_souder', 'Poste à souder', solide=True)
def _(p):
    for x, m, h in ((-.13, 'peint_b', 1.38), (.13, 'peint_x', 1.18)): p.tourne((x, 0, .10), 1, [(0, 0), (.10, 0), (.112, .02), (.112, h - .22), (.09, h - .13), (.045, h - .07), (.035, h - .06), (.035, h - .02), (.05, h - .01), (.05, h + .05), (0, h + .06)], m, 26); p.cyl(.03, .07, (x, .03, h + .17), 'laiton', 12, 'Y'); [p.cyl(.030, .018, (x + s * .045, .08, h + .20), 'laiton', 18, 'Y') for s in (-1, 1)]
    p.boite((.52, .24, .02), (0, .02, .09), 'fonte_n', .003); [p.lisse([(x, -.13, .08), (x, -.15, .80), (x, -.20, 1.12), (x, -.30, 1.16)], .012, 'fonte_n', 8, 3) for x in (-.24, .24)]; [p.cyl(.115, .045, (s * .29, -.10, .115), 'gomme', 24, 'X', b=.01) for s in (-1, 1)]; p.chaine((-.24, -.12, .85), (.24, -.12, .85), 'fer', .03, .004, -.0); p.lisse([(-.24, .0, .85), (-.13, .13, .84), (.13, .13, .84), (.24, 0, .85)], .006, 'fer', 6, 4)
    [p.lisse([(x, .06, 1.35 + (.18 if x < 0 else 0)), (x * 1.6, .24, 1.0), (x * 2.2, .22, .45), (.05 + x, .34, .10 + .02 * k), (-.2 + x, .42, .02 + .018 * k), (.15, .52, .02 + .018 * k), (.36, .36, .02 + .018 * k), (.30, .14, .60)], .0085, m, 6, 8) for k, (x, m) in enumerate(((-.13, 'plast_b'), (.13, 'plast_o')))]


@decor('rack_tubes', 'Râtelier de tubes', solide=True)
def _(p):
    for x in (-1.1, 0, 1.1):
        p.boite((.06, .06, 1.75), (x, .05, .875), 'fonte_n', .004); p.boite((.06, .60, .05), (x, .32, .03), 'fonte_n', .004)
        for z in (.42, .85, 1.28): p.lisse([(x, .06, z), (x, .44, z + .02), (x, .47, z + .09)], .018, 'fonte_n', 8, 2)
    g = p.rnd
    for z in (.42, .85, 1.28):
        for k in range(6): r = g.choice((.018, .026, .034, .024)); L = g.uniform(2.5, 3.1); p.cyl(r, L, (g.uniform(-.2, .2), .10 + k * .058, z + .024 + r), ('rouille', 'fer', 'zinc', 'rouille')[k % 4], 10, 'X')
    for k in range(3): p.boite((2.9, .30, .012), (g.uniform(-.1, .1), .30, .062 + k * .013), ('rouille', 'zinc')[k % 2], .001)


@decor('portiere', 'Portière appuyée', solide=True, teinte=('peint_b',))
def _(p):
    with p.en(T(0, .30, .01), R('X', 14)):
        ext = [(-.50, 0), (.42, 0), (.50, .10), (.52, .58), (.44, .66), (.22, 1.08), (.12, 1.14), (-.44, 1.14), (-.52, 1.06), (-.54, .30)]; vit = [(-.45, .68), (.36, .68), (.17, 1.03), (.10, 1.06), (-.42, 1.06), (-.46, 1.02)]
        n = 60
        def per(poly):
            P = [Vector((a, b)) for a, b in poly]; L = [0]
            for i in range(len(P)): L.append(L[-1] + (P[(i + 1) % len(P)] - P[i]).length)
            out = []
            for j in range(n):
                t = L[-1] * j / n; i = max(k for k in range(len(P)) if L[k] <= t); out.append(P[i].lerp(P[(i + 1) % len(P)], (t - L[i]) / (L[i + 1] - L[i])))
            return out
        with p.en(XZ): p.plaque([(a, b) for a, b in ext if b < .67] , .05, 'peint_b', .012, 2)
        p.lisse([(-.52, .02, .60), (-.50, .02, 1.05), (-.43, .02, 1.12), (.12, .02, 1.12), (.22, .02, 1.06), (.46, .02, .64)], .024, 'peint_b', 8, 5); p.poignee((-.38, .055, .56), .12, 'chrome'); p.boite((.95, .012, .03), (0, .056, .36), 'chrome', .004); p.boite((.74, .004, .36), (-.06, .022, .86), 'vitre', 0); p.dalle(.16, .10, .10, (.42, .10, .70), 'plast_n', .03, .012)


@decor('chariot_sol', 'Planche de visite')
def _(p): p.dalle(.48, 1.05, .022, (0, 0, .055), 'planche', .05, .006, 5, 1); p.coussin((.34, .16, .045), (0, .42, .10), 'peint_r', .02, .008); [p.cyl(.024, .02, (x, y, .025), 'gomme', 14, 'X', b=.003) for x in (-.18, .18) for y in (-.42, .42)]


@decor('cones', 'Cônes de chantier', solide=True, teinte=('plast_o',))
def _(p):
    for x, y, a, k in ((0, 0, 0, 0), (.62, .22, 20, 0), (-.50, .35, 0, 1)):
        with p.en(T(x, y, .16 if k else 0), R('Z', a), R('Y', 97 if k else 0)): p.dalle(.36, .36, .028, (0, 0, 0), 'gomme', .04, .008); p.tour([(.125, .028), (.112, .15), (.088, .30), (.062, .45), (.045, .55), (.030, .70), (.024, .705), (0, .69)], ['plast_o', 'plast_c', 'plast_o', 'plast_c', 'plast_o', 'plast_o', 'plast_n'], 26)


@decor('barriere_chantier', 'Barrière de chantier', solide=True)
def _(p):
    for x in (-.85, .85): p.lisse([(x, -.28, 0), (x, 0, .95), (x, .28, 0)], .02, 'zinc', 8, 1)
    p.lisse([(-1, 0, .98), (1, 0, .98)], .018, 'zinc', 8, 1); p.nappe(lambda u, v: (1.0 - 2.0 * u, .028, .72 + .20 * v), 1, 1, 'affiche_e', 'danger', .012); p.boite((2, .02, .16), (0, .0, .48), 'plast_c', .003); p.boule(.05, (.85, 0, 1.03), 'plast_j', 14, 10)


import atelier  # noqa: E402  (catalogue)
emprunte({'tonneau': dict(solide=True, teinte=('peinture', 'vert')), 'caisse_bois': dict(solide=True), 'casier_bouteilles': {}, 'jerrican': dict(teinte=('olive',)), 'bidon_huile': {}, 'boite_outils': {}, 'servante': dict(solide=True, teinte=('rouge',)), 'chevre': dict(solide=True), 'cric': dict(solide=True), 'cales': {}, 'bobine_cable': {}, 'diable': dict(solide=True), 'extincteur': {}})
exporte_lot('garage', 'Garage et industrie')
