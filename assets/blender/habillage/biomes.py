"""Objets propres à un milieu : déserts, neige, côtes et zones humides."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *


def _cactus(p, base, h, r, m='cactus_h', cotes=13, bras=()):
    def tige(P, ray):
        Q = courbe([Vector(q) for q in P], 9); n = len(Q)
        def f(u, v):
            i = min(n - 2, int(v * (n - 1))); t = v * (n - 1) - i; c = Q[i].lerp(Q[i + 1], t); d = (Q[i + 1] - Q[i]).normalized(); a = Vector((1, 0, 0)) if abs(d.x) < .8 else Vector((0, 1, 0)); e = d.cross(a).normalized(); g = d.cross(e); fin = min(1, (1 - v) * (n - 1) / 1.6); R_ = ray * (max(0, 1 - (1 - fin) ** 2) ** .5) * (.92 + .08 * min(1, v * 6)) * (1 + .13 * cos(2 * pi * u * cotes)); w = 2 * pi * u; return tuple(c + e * R_ * cos(w) + g * R_ * sin(w))
        p.nappe(f, cotes * 6, 26, m)
        for k in range(cotes):
            for j in range(int(h * 5)):
                v = (j + .5) / int(h * 5) * .94; b = Vector(f(k / cotes, v)); c = Vector(f((k + cotes / 2) / cotes % 1, v)); d = (b - c).normalized()
                for a in (-.5, 0, .5): s = Vector((-d.y, d.x, 0)); p.tube([b - d * .004, b + (d + s * a + Vector((0, 0, a * .6))) * .035], [.0014, .0004], 'os', 3, bouts=False)
    x, y, z = base; tige([(x, y, z - .15), (x + .02, y, z + h * .5), (x, y + .02, z + h)], r)
    for a, z0, l, q in bras: c, s = cos(a), sin(a); tige([(x + c * r * .4, y + s * r * .4, z + z0), (x + c * (r + .22), y + s * (r + .22), z + z0 + .04), (x + c * (r + .34), y + s * (r + .34), z + z0 + .30), (x + c * (r + .34), y + s * (r + .34), z + z0 + l)], r * q)


@decor('cactus_grand', 'Cactus candélabre', solide=True, reduit=(.22, .05))
def _(p): _cactus(p, (0, 0, 0), 3.4, .19, bras=((.3, 1.25, 1.25, .72), (3.3, 1.65, 1.0, .68)))


@decor('cactus_boules', 'Cactus en boule', solide=True, reduit=(.22, .05))
def _(p):
    g = p.rnd
    for x, y, r in ((0, 0, .27), (.40, .14, .19), (-.30, .28, .16), (.12, -.34, .14)):
        n = 18; f = lambda u, v: (x + r * sin(pi * (.04 + .82 * v)) * (1 + .10 * cos(2 * pi * u * n)) * cos(2 * pi * u), y + r * sin(pi * (.04 + .82 * v)) * (1 + .10 * cos(2 * pi * u * n)) * sin(2 * pi * u), r * .82 + r * cos(pi * (.04 + .82 * v)) * .95); p.nappe(lambda u, v: f(u, 1 - v), n * 4, 14, 'cactus_h')
        for k in range(n):
            for j in range(6): b = Vector(f(k / n, .08 + j * .12)); d = (b - Vector((x, y, r * .8))).normalized(); [p.tube([b, b + (d + Vector((g.uniform(-.6, .6), g.uniform(-.6, .6), g.uniform(-.3, .6)))) * .035], [.0014, .0004], 'os', 3, bouts=False) for _ in range(2)]
        p.boule(.03, (x, y, r * 1.76), 'rose_f', 9, 6, (1, 1, .7))


@decor('crane', 'Crâne blanchi')
def _(p):
    with p.en(T(0, 0, .10), R('X', -14)):
        p.nappe(lambda u, v: ((.105 - .055 * v ** 1.2 + .035 * math.exp(-((v - .16) / .12) ** 2)) * cos(2 * pi * u), -.20 + .52 * v, (.085 - .035 * v) * sin(2 * pi * u) + .02 * sin(pi * v)), 26, 18, 'os'); p.boule(.088, (0, -.19, .008), 'os', 18, 12, (1.15, .8, .9)); p.boule(.045, (0, .325, -.01), 'os', 14, 9, (1.1, .5, .7))
        for s in (-1, 1): p.boule(.036, (s * .092, -.06, .035), 'charbon', 14, 10, (.55, 1, .9)); p.boule(.014, (s * .022, .34, .008), 'charbon', 9, 6, (.8, .8, 1.2)); p.lisse([(s * .09, -.20, .05), (s * .22, -.23, .09), (s * .36, -.20, .16), (s * .43, -.16, .30)], [.034, .033, .031, .029, .027, .024, .021, .018, .014, .010, .006, .003, .001], 'os', 11, 4)
    [p.lisse([(.35 + k * .05, .30, .015), (.45 + k * .05, .42 + .02 * k, .05), (.52 + k * .05, .60, .012)], .010, 'os', 6, 3) for k in range(3)]


@decor('virevoltant', 'Virevoltant')
def _(p):
    g = p.rnd
    for i in range(70):
        d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized(); e = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))); e = (e - d * e.dot(d)).normalized(); r = .30; P = [Vector((0, 0, .31)) + (d * cos(t) + e * sin(t)) * r * k for t, k in ((0, .25), (.35, .62), (.8, .92), (1.3, 1.0), (1.8, .93))]; p.tube(P, [.0055, .0045, .0035, .0028, .0015], 'paille_h', 3, bouts=False)
        for k in (2, 3, 4): q = P[k]; w = Vector((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1))).normalized(); p.tube([q, q + w * g.uniform(.05, .11)], [.002, .0008], 'paille_h', 3, bouts=False)


@decor('eolienne', 'Éolienne de pompage', solide=True, reduit=(.34, .08))
def _(p):
    H_ = 7.2
    for a in range(4): q = pi / 4 + a * pi / 2; p.lisse([(1.25 * cos(q), 1.25 * sin(q), 0), (.16 * cos(q), .16 * sin(q), H_)], .034, 'zinc', 6, 1)
    for k in range(5):
        z = .7 + k * 1.3; r = 1.25 - 1.09 * z / H_; z2 = z + 1.3; r2 = 1.25 - 1.09 * z2 / H_; C = [(cos(pi / 4 + a * pi / 2), sin(pi / 4 + a * pi / 2)) for a in range(5)]
        for a in range(4): p.tube([(r * C[a][0], r * C[a][1], z), (r * C[a + 1][0], r * C[a + 1][1], z)], .016, 'zinc', 5); p.tube([(r * C[a][0], r * C[a][1], z), (r2 * C[a + 1][0], r2 * C[a + 1][1], z2)], .008, 'rouille', 4) if z2 < H_ else None
    p.tube([(0, 0, .3), (0, 0, H_)], .022, 'fer', 8); p.dalle(.30, .55, .28, (0, .05, H_), 'fonte_n', .06, .02)
    with p.en(T(0, .42, H_ + .14), R('X', -90)):
        p.cyl(.10, .14, (0, 0, 0), 'fonte_n', 16); [p.tube(cercle(r, (0, 0, .02), 44), .010, 'zinc', 5, ferme=True) for r in (.52, 1.08)]
        for i in range(18):
            if i in (4, 11): continue
            w = p.en(R('Z', i * 20)); w.__enter__(); p.nappe(lambda u, v: (.42 + .76 * v, (u - .5) * (.13 + .20 * v), .035 * sin(pi * u) + .10 * (u - .5) * (1 - .3 * v)), 5, 3, ('zinc', 'rouille')[i % 7 == 3], None, .003); w.__exit__(None, None, None)
        [p.tube([(0, 0, 0), (1.08 * cos(a), 1.08 * sin(a), .02)], .009, 'zinc', 5) for a in np.linspace(0, 2 * pi, 6, False)]
    p.tube([(0, -.2, H_ + .16), (0, -1.55, H_ + .20)], .020, 'zinc', 6)
    with p.en(T(0, -1.55, H_ + .22), YZ): p.plaque([(-.55, -.34), (.30, -.16), (.30, .16), (-.55, .34), (-.42, 0)], .006, 'peint_r', .001)
    p.dalle(1.3, 1.3, .10, (0, 0, 0), 'beton', .04, .015); p.lisse([(0, 0, .5), (0, .7, .55), (0, 1.4, .62), (0, 1.5, .50)], .03, 'zinc', 9, 4)


@decor('reservoir', 'Bassin de tôle', solide=True)
def _(p): p.nappe(lambda u, v: ((1.45 + .018 * sin(v * 2 * pi * 5)) * cos(2 * pi * u), (1.45 + .018 * sin(v * 2 * pi * 5)) * sin(2 * pi * u), .72 * v), 64, 30, 'zinc'); p.nappe(lambda u, v: ((1.42) * cos(-2 * pi * u), (1.42) * sin(-2 * pi * u), .72 * v), 64, 1, 'zinc'); p.tube(cercle(1.44, (0, 0, .72), 64), .022, 'zinc', 7, ferme=True); p.nappe(lambda u, v: (1.42 * v * cos(2 * pi * u), 1.42 * v * sin(2 * pi * u), .54), 40, 2, 'eau_h')


@decor('panneau_bois', 'Pancarte de planches', solide=True)
def _(p):
    p.poteau((0, 0, -.2), 2.1, .055, 'pieu', 11, penche=(.08, .02))
    for z, a, l, s in ((1.72, 5, .95, 1), (1.44, -7, .85, -1), (1.18, 3, .70, 1)):
        with p.en(T(.05, .065, z), R('Y', a), XZ): p.plaque([(-l / 2, -.09), (l / 2 - .10, -.09), (l / 2 + .04, 0), (l / 2 - .10, .09), (-l / 2, .09)] if s > 0 else [(l / 2, -.09), (l / 2, .09), (-l / 2 + .10, .09), (-l / 2 - .04, 0), (-l / 2 + .10, -.09)], .024, 'planche', .003)
        p.vis([(.05 + x, .093, z) for x in (-.04, .04)], 'rouille', .008)


@decor('tas_neige', 'Congère au pied du mur')
def _(p): p.nappe(lambda u, v: ((u - .5) * 3.0 * (1 - .18 * (1 - v)), .95 * (1 - v) ** 1.0 * (1 - .75 * abs(2 * u - 1) ** 2.4) + .001, max(-.01, .52 * v ** 1.5 * (1 - abs(2 * u - 1) ** 3) * (1 + .35 * noise.noise(Vector((u * 5, v * 2, 3)))) - .008)), 44, 14, 'neige_h')


@decor('pelle_neige', 'Pelle à neige et luge', solide=True)
def _(p):
    with p.en(T(-.35, .36, 0), R('X', 13)): p.lisse([(0, 0, .40), (0, 0, 1.32)], .016, 'chene_h', 8, 1); p.lisse([(-.06, 0, 1.34), (.06, 0, 1.34)], .014, 'chene_h', 8, 1); p.nappe(lambda u, v: ((u - .5) * .46, .05 * (1 - (2 * u - 1) ** 2) - .02 + .06 * v * v, .44 - .44 * v), 12, 7, 'aluh', None, .003)
    with p.en(T(.35, .30, .02), R('X', 76)):
        for s in (-1, 1): p.lisse([(s * .19, 0, 0), (s * .19, .85, 0), (s * .19, 1.03, .07), (s * .19, 1.08, .20)], .013, 'chene_h', 8, 5); [p.boite((.03, .03, .13), (s * .19, y, .07), 'chene_h', .004) for y in (.10, .42, .74)]
        [p.planche_((x, 0, .145), (x, .92, .145), .058, .012, 'bois_r') for x in (-.17, -.085, 0, .085, .17)]


@decor('piquet_neige', 'Jalon de neige')
def _(p): p.tube([(0, 0, -.2), (.02, 0, 2.3)], [.022, .018], 'plast_o', 8); [p.tube([(.012 + .001 * z, 0, z), (.013, 0, z + .22)], .0225, 'plast_c', 8) for z in (.95, 1.55, 2.05)]


@decor('bois_flotte', 'Bois flotté', solide=True)
def _(p):
    g = p.rnd; p.lisse([(-1.25, .10, .13), (-.6, 0, .15), (.2, .06, .17), (.95, -.05, .20), (1.35, .02, .34)], [.13, .135, .14, .14, .135, .13, .125, .12, .115, .11, .10, .09, .085, .08, .07, .06, .05, .04, .03, .02, .015], 'os', 12, 5)
    for x, y, d in ((-.9, .05, (-.3, .5, .35)), (.1, .04, (.25, -.5, .30)), (.6, .02, (.3, .35, .5)), (-.35, .02, (-.1, -.45, .22))): p.lisse([(x, y, .16), (x + d[0] * .5, y + d[1] * .5, .16 + d[2] * .6), (x + d[0], y + d[1], .16 + d[2])], [.055, .05, .045, .036, .028, .018, .008], 'os', 8, 3)


@decor('cabine_plage', 'Cabine de plage', solide=True, teinte=('bois_b',))
def _(p):
    W, D_, H_ = 1.5, 1.5, 2.05; [p.boite((.12, 1.6, .14), (x, 0, .07), 'planche_n', .01) for x in (-.55, .55)]; p.boite((W, D_, .05), (0, 0, .165), 'planche', .004)
    n = 10
    for i in range(n):
        x = -W / 2 + (i + .5) * W / n; m = 'bois_b' if i % 2 else 'bois_c'
        for s in (-1, 1): p.boite((W / n - .004, .025, H_ + (W / 2 - abs(x)) * .62), (x, s * D_ / 2, .19 + (H_ + (W / 2 - abs(x)) * .62) / 2), m, .003) if not (s > 0 and abs(x) < .38) else None; p.boite((.025, D_ / n - .004, H_), (s * W / 2, x, .19 + H_ / 2), m, .003)
    p.boite((.74, .02, 1.78), (0, D_ / 2 - .015, 1.09), 'bois_c', .004); [p.boite((.70, .02, .09), (0, D_ / 2 + .004, z), 'bois_b', .003) for z in (.45, 1.10, 1.78)]; p.poignee((.28, D_ / 2 + .01, 1.15), .10, 'laiton', axe='Z')
    p.boite((.80, .025, .36 + .28), (0, D_ / 2, 1.98 + .40), 'bois_c', .003)
    for s in (-1, 1):
        with p.en(T(s * .42, 0, H_ + .19 + .26), R('Y', s * 31.8)): p.boite((1.05, D_ + .3, .03), (0, 0, 0), 'planche_n', .004)
    p.boite((.8, .34, .04), (0, D_ / 2 + .22, .10), 'planche', .004)


@decor('roseaux', 'Touffe de roseaux')
def _(p):
    g = p.rnd
    for i in range(70):
        a, q = g.uniform(0, 2 * pi), .45 * math.sqrt(g.random()); b = Vector((q * cos(a), q * sin(a), -.05)); h = g.uniform(1.1, 1.95); d = Vector((cos(a) * .12 + g.uniform(-.1, .1), sin(a) * .12 + g.uniform(-.1, .1), 1)) * h
        if i % 5 == 0: p.tube([b, b + d], [.006, .004], 'verdure_c', 4, bouts=False); c = b + d; p.tube([c - Vector((0, 0, .02)), c, c + Vector((0, 0, .16)), c + Vector((0, 0, .18))], [.004, .016, .016, .003], 'ecorce', 7)
        else: p.feuille(b, d.normalized(), h, .028, ('verdure', 'verdure_c', 'paille_h')[i % 3], 'ovale', .35, nu=1, nv=5)


import exterieur  # noqa: E402  (catalogue)
emprunte({'surf': dict(solide=True), 'skis': dict(solide=True)})
exporte_lot('biomes', 'Milieux')
