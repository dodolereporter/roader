"""Atlas des plantes basses : herbes, fleurs de talus, buissons, fougère, lierre, plantes de falaise. Appelé par rameaux.py."""
import math
import random
import bpy
from mathutils import Matrix, Vector as V


def herbes(R, nom, case, ech, graine, noms, n, larg, haut, teinte, sec=0.0, extra=()):
    """Aligne des touffes numérisées (vues de face) pour remplir une case."""
    r = random.Random(graine)
    objs = []
    for dossier, liste in noms:
        base = R.apporter(dossier, liste, teinte=teinte, creux=.30, mele=((.30, .23, .09), sec) if sec else None)
        objs += base
    out = []
    for k in range(n):
        o = r.choice(objs).copy()
        out.append((o, r.uniform(-1, 1) * larg, r.uniform(-.06, .06), r.uniform(0, 360), haut * r.uniform(.65, 1.1) * (1 - .35 * abs(out[-1][1] / larg) if out else 1), r.uniform(-9, 9)))
    R.poser(nom, [o for o, *_ in out] + list(extra), case, ech, (.5, .04), R.rx(-90))
    for (o, x, y, a, h, pen) in out:
        k = h / max(.05, max(c[2] for c in o.bound_box))
        x *= 1 - .12
        o.matrix_world = o.matrix_world @ Matrix.Translation(V((x, y, -.01))) @ Matrix.Rotation(math.radians(pen - x * 40), 4, 'Y').inverted() @ R.rz(a) @ Matrix.Scale(k, 4)


def fleurs(R, graine, sorte, n, larg):
    """Tiges fleuries dressées dans le plan XY (pied en bas)."""
    r = random.Random(graine)
    M = R.Maille()
    for _ in range(n):
        x = max(-larg, min(larg, r.gauss(0, larg * .5)))
        h = r.uniform(.32, .60) if sorte == 'violette' else r.uniform(.22, .50)
        d = V((x * .5 + r.uniform(-.15, .15), 1, r.uniform(-.1, .1))).normalized()
        pts = [V((x, 0, r.uniform(-.05, .05)))]
        for _ in range(7):
            d = (d + V((r.uniform(-.09, .09), .02, r.uniform(-.06, .06)))).normalized()
            pts.append(pts[-1] + d * h / 7)
        M.tige(pts, .0019, .0011, 4)
        for k in range(1, 5):
            c = r.choice((-1, 1))
            dl = (V((c * r.uniform(.5, 1.1), r.uniform(.3, .9), r.uniform(-.4, .4)))).normalized()
            M.feuille(R.repere(pts[k], dl, V((0, .3, 1))), 'etroite', 'spatule', r.uniform(.05, .09), r)
        if sorte == 'violette':  # épi : fleurons serrés, plus petits vers la pointe
            for k in range(34):
                t = k / 34
                q = pts[4].lerp(pts[7], t)
                a = r.uniform(0, 6.28)
                o = V((math.cos(a), r.uniform(0, .6), abs(math.sin(a)) + .2)).normalized()
                s = .0125 * (1 - .55 * t) * r.uniform(.8, 1.25)
                M.fleurir(R.repere(q + o * s * 1.1, V((0, 1, 0)).cross(o).normalized(), o), 5, s, r.choice((2, 2, 3)), 5, .3)
        else:
            m, c, np, s = (4, 5, 15, .023) if r.random() < .6 else (5, 5, 5, .014)
            o = V((r.uniform(-.7, .7), r.uniform(.1, 1.0), 1)).normalized()
            M.fleurir(R.repere(pts[-1], V((0, 1, 0)), o), np, s * r.uniform(.8, 1.15), m, c, .05 if np > 5 else .35)
    return M


def lierre(R, graine, l, h, forme, taille, n, photo):
    """Nappe tombante : brins qui descendent, feuilles plaquées et tuilées. Accrochée en haut."""
    r = random.Random(graine)
    M = R.Maille()
    for b in range(n):
        x = (b + .5) / n * 2 - 1
        long = h * (.98 - .5 * abs(x) ** 1.6) * r.uniform(.55, 1.0)
        q, d = V((x * l * .42, h * .985 - r.uniform(0, .05), 0)), V((0, -1, 0))
        pts = [q.copy()]
        for _ in range(int(long / .035)):
            d = (d + V((r.uniform(-.35, .35), -.2, 0))).normalized()
            q = q + d * .035
            q.z = r.uniform(0, .02)
            pts.append(q.copy())
        M.tige(pts, .0022, .0012, 4)
        for i, p in enumerate(pts):
            t = i / len(pts)
            for _ in range(3 if t < .6 else 2):
                dl = V((r.uniform(-1.1, 1.1), -1, r.uniform(.05, .5))).normalized()
                s = taille * r.uniform(.55, 1.1) * (1 - .45 * t)
                M.feuille(R.repere(p + V((r.uniform(-.03, .03), 0, r.uniform(0, .04))), dl, V((r.gauss(0, .35), .35 + r.gauss(0, .3), 1))), forme, photo, s, r)
    return M


def composer(R):
    m, im, P = R.mat, R.image, R.PHOTOS
    bois = m('bois', R.BOIS)
    ph = lambda n, p, t, c=None: m(n, im(P[p][0]), None, teinte=t, mele=c, var=.30)
    h1 = [('grass_medium_01', ['grass_medium_01_mid_a_LOD0', 'grass_medium_01_mid_b_LOD0', 'grass_medium_01_large_b_LOD0', 'grass_medium_01_small_a_LOD0'])]
    h2 = [('grass_medium_02', ['grass_medium_02_b', 'grass_medium_02_c', 'grass_medium_02_d', 'grass_medium_02_e'])]
    haut = [('grass_medium_01', ['grass_medium_01_tall_a_LOD0', 'grass_medium_01_tall_b_LOD0', 'grass_medium_01_tall_c_LOD0'])]
    herbes(R, 'herbe_verte_a', (4, 4, 504, 492), 900, 3, h1, 22, .15, .50, (.494, .90, 1.75))
    herbes(R, 'herbe_verte_b', (516, 4, 504, 492), 900, 8, h2, 17, .13, .46, (.512, .95, 1.0))
    herbes(R, 'herbe_seche_a', (1028, 4, 504, 492), 900, 5, h2, 16, .13, .46, (.480, .75, .95), .75)
    herbes(R, 'herbe_seche_b', (1540, 4, 504, 492), 900, 9, h1 + haut, 18, .14, .46, (.488, .75, 1.5), .4)
    herbes(R, 'herbe_haute_a', (4, 504, 504, 492), 440, 21, haut + h2, 24, .24, .95, (.494, .82, 1.2), .15)
    herbes(R, 'herbe_haute_b', (516, 504, 504, 492), 440, 22, haut + haut + h2, 26, .22, .98, (.485, .75, 1.35), .35)
    feu = ph('tigef', 'spatule', (.51, 1.0, .8), ((.11, .15, .04), .5))
    tig = m('tigev', (.10, .13, .04))
    coul = [m('viol', (.26, .10, .42)), m('mauve', (.42, .17, .46)), m('blanc', (.72, .71, .62)), m('jaune', (.72, .46, .03))]
    herbes(R, 'fleurs_violettes', (1028, 504, 504, 492), 760, 31, h1, 15, .19, .27, (.494, .90, 1.7), 0, [])
    R.poser('fleurs_violettes', [fleurs(R, 4, 'violette', 16, .20).objet('fv', [feu, tig, *coul])], (1028, 504, 504, 492), 760, (.5, .04))
    herbes(R, 'fleurs_claires', (1540, 504, 504, 492), 760, 33, h1, 15, .19, .28, (.494, .90, 1.7), 0, [])
    R.poser('fleurs_claires', [fleurs(R, 9, 'claire', 26, .22).objet('fc', [feu, tig, *coul])], (1540, 504, 504, 492), 760, (.5, .04))
    y, l, h = 1004, 504, 516
    b = [('buisson_a', 'large', 'large', (.505, .72, .42), ((.095, .145, .04), .55), .085, .034, .5),
         ('buisson_b', 'etroite', 'spatule', (.51, .75, .80), ((.15, .18, .08), .35), .085, .026, .6),
         ('buisson_c', 'hetre', 'coeur', (.512, .65, .55), ((.115, .145, .045), .6), .072, .034, .55),
         ('buisson_d', 'ronde', 'ovale', (.485, .75, .75), ((.07, .10, .03), .4), .040, .019, .8)]
    for i, (n, forme, p, t, c, ta, ec, pl) in enumerate(b):
        R.poser(n, [R.rameau(70 + i, forme, p, (.72 if i < 3 else .80), .70, ta, ec, plat=pl, bouquets=1).objet(n, [ph(n, p, t, c), bois])], (4 + 512 * i, y, l, h), 580, (.5, .005))
    # frondes de fougère : photo entière, une par demi-case
    fm = m('fougere', im('fern_02/textures/fern_02_diff_2k.jpg'), im('fern_02/textures/fern_02_alpha_2k.png', False), teinte=(.492, .82, .95))
    for i, (u0, u1, v0, v1) in enumerate(((.08, .27, .035, .975), (.315, .455, .235, .985))):
        me = bpy.data.meshes.new('fronde')
        L, H = .246, .516
        me.from_pydata([(-L / 2, 0, 0), (L / 2, 0, 0), (L / 2, H, 0), (-L / 2, H, 0)], [], [(0, 1, 2, 3)])
        u = me.uv_layers.new(name='UVMap')
        for k, q in enumerate(((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
            u.data[k].uv = q
        me.materials.append(fm)
        R.poser('fronde_' + 'ab'[i], [bpy.data.objects.new('fronde', me)], (4 + 256 * i, 1526, 248, 518), 1000, (.5, 0))
    li = ph('lierre', 'ovale', (.497, .85, .62), ((.055, .085, .025), .35))
    R.poser('lierre', [lierre(R, 3, .86, .88, 'lierre', .085, 15, 'ovale').objet('lierre', [li, bois])], (516, 1526, 504, 518), 580, (.5, 0))
    fa = ph('falaise', 'spatule', (.495, .85, .95), ((.17, .19, .05), .4))
    R.poser('falaise', [lierre(R, 8, .60, .62, 'etroite', .062, 15, 'spatule').objet('falaise', [fa, bois])], (1028, 1526, 504, 518), 820, (.5, 0))
    o = R.apporter('nettle_plant', ['nettle_plant_tall_a_LOD0', 'nettle_plant_tall_b_LOD0', 'nettle_plant_medium_a_LOD0'], teinte=(.485, .85, 1.0))
    o = [o[i % len(o)].copy() for i in range(8)]
    R.poser('ortie', o, (1540, 1526, 504, 518), 720, (.5, 0), R.rx(-90))
    r = random.Random(2)
    for i, q in enumerate(o):
        q.matrix_world = q.matrix_world @ Matrix.Translation(V(((i - 3.5) * .062, r.uniform(-.1, .1), 0))) @ Matrix.Rotation((i - 3.5) * .07, 4, 'Y') @ R.rz(r.uniform(0, 360)) @ Matrix.Scale(r.uniform(2.1, 3.0) * (1 - .06 * abs(i - 3.5)), 4)
