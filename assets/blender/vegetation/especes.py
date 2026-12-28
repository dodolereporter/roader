"""Cinquième atlas, « divers » : rameaux des essences du sud, des rives et des landes. Composé par rameaux.py (nom d'atlas : divers).

Six bandes d'écorce de 48 px à gauche (u < 0,1425), puis les rameaux. 1 unité = 1000 px d'atlas.
"""
import math
import random
from mathutils import Matrix, Vector as V

BANDES = [('bouleau', 'dessin_bouleau', 0, .5), ('palmier', 'dessin_palmier', 0, .6), ('saule', None, .1, .35), ('mort', 'dessin_mort', 0, .5), ('cactus', 'dessin_cactus', 0, 1), ('rude', None, .3, .5)]


def suivre(pts, t):
    """Point et direction à la fraction t d'une ligne brisée."""
    n = len(pts) - 1
    i = min(n - 1, int(t * n))
    return pts[i].lerp(pts[i + 1], t * n - i), (pts[i + 1] - pts[i]).normalized()


def fil(r, p, d, l, tors=.1, poids=0.0, n=8):
    pts = [p.copy()]
    for _ in range(n):
        d = (d + V((r.uniform(-1, 1) * tors, r.uniform(-1, 1) * tors * .5 - poids / n, r.uniform(-1, 1) * tors * .6 - pts[-1].z * .4))).normalized()
        pts.append(pts[-1] + d * (l / n))
    return pts


def plume(R, M, r, p, d, l, w, paires, forme='etroite', photo='spatule', plat=.35, ouvre=66, ray=.0022):
    """Feuille composée : rachis et folioles par paires, serrées."""
    pts = fil(r, p, d, l, .05, .10, 5)
    M.tige(pts, ray, ray * .5, 3)
    for k in range(paires):
        t = .10 + .90 * (k + .5) / paires
        q, dd = suivre(pts, t)
        s = w * math.sin(math.pi * min(1, .22 + .70 * t)) ** .6
        for c in (-1, 1):
            e = (Matrix.Rotation(c * math.radians(ouvre + r.uniform(-9, 9)), 3, 'Z') @ dd + V((0, 0, r.uniform(-.3, .3)))).normalized()
            M.feuille(R.repere(q, e, V((r.gauss(0, plat), r.gauss(0, plat), 1))), forme, photo, s * r.uniform(.9, 1.1), r)


def acacia(R, g):
    """Rameau zigzagant d'acacia : bouquets de feuilles composées, deux épines à chaque noeud."""
    r, M = random.Random(g), R.Maille()

    def axe(p, d, l, ray, prof):
        pts = fil(r, p, d, l, .20, 0, 9)
        M.tige(pts, ray, ray * .4, 5)
        k = int(l / .062)
        for j in range(k):
            t = (.22 if prof == 0 else .1) + (.78 if prof == 0 else .9) * (j + r.random() * .5) / k
            q, dd = suivre(pts, min(1, t))
            for _ in range(r.choice((1, 2, 2, 3))):
                a = r.choice((-1, 1)) * math.radians(r.uniform(18, 95))
                e = (Matrix.Rotation(a, 3, 'Z') @ dd + V((0, 0, r.uniform(-.5, .5)))).normalized()
                plume(R, M, r, q, e, r.uniform(.105, .165), r.uniform(.036, .046), 8)
            for c in (-1, 1):
                e = Matrix.Rotation(c * 1.2, 3, 'Z') @ dd
                M.tige([q, q + e * .035], .0016, .0004, 3)
        if prof < 2:
            for j in range(6 if prof == 0 else 3):
                t = .22 + .68 * (j + r.random() * .5) / (6 if prof == 0 else 3)
                q, dd = suivre(pts, t)
                axe(q, (Matrix.Rotation((1 if j % 2 else -1) * math.radians(r.uniform(35, 62)), 3, 'Z') @ dd).normalized(), l * r.uniform(.42, .60) * (1 - .3 * t), ray * .5, prof + 1)
    axe(V((0, 0, 0)), V((0, 1, 0)), .92, .008, 0)
    return M


def meleze(R, g):
    """Rameau de mélèze : rosettes d'aiguilles douces espacées sur des brindilles pendantes."""
    r, M = random.Random(g), R.Maille()

    def rosette(q, s):
        for _ in range(17):
            e = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .7))).normalized()
            u = e.cross(V((0, 0, 1))).normalized() * .0034
            i = len(M.p)
            for w in (q - u, q + u, q + e * s + u * .4, q + e * s - u * .4):
                M.p.append(w)
                M.uv.append((0, 0))
            M.f.append((i, i + 1, i + 2, i + 3))
            M.m.append(0 if r.random() < .6 else 2)

    def axe(p, d, l, ray, prof):
        pts = fil(r, p, d, l, .10, .22 * prof, 9)
        M.tige(pts, ray, ray * .4, 4)
        k = int(l / .034)
        for j in range(k):
            q, _ = suivre(pts, min(1, .06 + .94 * (j + r.random() * .4) / k))
            rosette(q, r.uniform(.034, .052))
        if prof < 2:
            for j in range(15 if prof == 0 else 4):
                t = .10 + .82 * (j + r.random() * .4) / (15 if prof == 0 else 4)
                q, dd = suivre(pts, t)
                axe(q, (Matrix.Rotation((1 if j % 2 else -1) * math.radians(r.uniform(42, 68)), 3, 'Z') @ dd + V((0, 0, r.uniform(-.3, .3)))).normalized(),
                    (.52 if prof == 0 else .16) * math.sin(math.pi * min(1, .3 + .62 * t)) ** .8 * r.uniform(.7, 1.1), ray * .5, prof + 1)
    axe(V((0, 0, 0)), V((0, 1, 0)), 1.05, .009, 0)
    return M


def palme(R, g, seche=False):
    """Palme de dattier : rachis nu à la base, folioles raides en V ; sèche : clairsemée et retombante."""
    r, M = random.Random(g), R.Maille()
    pts = [V((.012 * math.sin(t * 3), t, 0)) for t in [k / 14 for k in range(15)]]
    M.tige(pts, .0125, .002, 5)
    n = 66 if not seche else 44
    for k in range(n):
        t = .13 + .865 * k / n
        q, dd = suivre(pts, min(.999, t))
        l = .205 * min(1, .30 + (t - .13) * 4.2) * (1 - .62 * max(0, t - .45) / .55)
        for c in (-1, 1):
            if seche and r.random() < .25:
                continue
            a = c * math.radians((58 - 34 * t) * r.uniform(.88, 1.10) + (r.uniform(-8, 26) if seche else 0))
            e = (Matrix.Rotation(a, 3, 'Z') @ dd + V((0, 0, r.uniform(.05, .45)))).normalized()
            M.feuille(R.repere(q, e, V((-c * .55 + r.gauss(0, .2), r.gauss(0, .15), 1))), 'lame', 'spatule', l * r.uniform(.9, 1.08) * (.58 if seche else 1), r, .5)
    return M


def saule(R, g):
    """Gerbe de fouets pendants de saule, la base en haut du dessin : la carte est posée tête en bas, base en (0, 0)."""
    r, M = random.Random(g), R.Maille()
    M.tige([V((0, 0, 0)), V((.01, .12, 0)), V((0, .26, 0))], .007, .004, 5)
    for k in range(11):
        p = V((0, r.uniform(.02, .24), 0))
        a = (k - 5) / 5 * .30 + r.uniform(-.06, .06)
        pts = fil(r, p, V((math.sin(a) * 1.2, math.cos(a), r.uniform(-.3, .3))).normalized(), r.uniform(.80, 1.30), .07, -.5, 12)
        pts = [V((max(-.25, min(.25, q.x)), q.y, q.z)) for q in pts]
        M.tige(pts, .0036, .0012, 3)
        l = sum((pts[i + 1] - pts[i]).length for i in range(12))
        for j in range(int(l / .016)):
            q, dd = suivre(pts, min(.999, .06 + .94 * j / int(l / .016)))
            e = (Matrix.Rotation((1 if j % 2 else -1) * math.radians(r.uniform(14, 46)), 3, 'Z') @ dd + V((0, 0, r.uniform(-.3, .3)))).normalized()
            M.feuille(R.repere(q, e, V((r.gauss(0, .5), r.gauss(0, .4), 1))), 'lance', 'spatule', r.uniform(.075, .110), r)
    return M


def roseaux(R, g):
    """Touffe de roseaux : cannes, longues feuilles arquées, plumets."""
    r, M = random.Random(g), R.Maille()
    for k in range(13):
        x, h = (k - 6) / 6 * .25 + r.uniform(-.03, .03), r.uniform(1.35, 2.05)
        pts = fil(r, V((x, 0, r.uniform(-.1, .1))), V((x * .28, 1, 0)).normalized(), h, .035, 0, 9)
        M.tige(pts, .010, .005, 4, 2)
        for j in range(8):
            t = .10 + .72 * j / 8
            q, dd = suivre(pts, t)
            c, l = (1 if (j + k) % 2 else -1), r.uniform(.42, .72)
            ax = fil(r, q, (dd + V((c * r.uniform(.35, .7), 0, r.uniform(-.3, .3)))).normalized(), l, .04, r.uniform(.5, 1.5), 7)
            b = len(M.p)
            for i, s in enumerate(ax):
                w = .017 * math.sin(math.pi * min(1, .25 + .75 * i / 7)) ** .7 if i < 7 else 0
                d = (ax[min(i + 1, 7)] - ax[max(i - 1, 0)]).normalized()
                u = d.cross(V((0, 0, 1))).normalized() * w
                M.p += [s - u, s + u]
                M.uv += [(.29, .16), (.30, .20)]
            for i in range(7):
                M.f.append((b + 2 * i, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2))
                M.m.append(3 if r.random() < .12 else 0)
        if r.random() < .75:                                                         # plumet
            q, dd = pts[-1], (pts[-1] - pts[-2]).normalized()
            for _ in range(80):
                t = r.random()
                e = (dd + V((r.uniform(-.75, .75) + .3 * (1 if k > 6 else -1), r.uniform(-.2, .3), r.uniform(-.4, .4)))).normalized()
                p = q - dd * .06 + dd * .30 * t
                M.tige([p, p + e * .085 * (1.25 - t)], .0034, .0014, 3, 4)
    return M


def brindilles(R, g):
    """Ramure nue d'arbre mort."""
    r, M = random.Random(g), R.Maille()

    def axe(p, d, l, ray, prof):
        pts = fil(r, p, d, l, .22, 0, 8)
        M.tige(pts, ray, ray * .45, 5 if prof < 2 else 3)
        if prof < 4:
            for j in range((6, 5, 4, 2)[prof]):
                t = .22 + .70 * (j + r.random() * .6) / (6, 5, 4, 2)[prof]
                q, dd = suivre(pts, t)
                axe(q, (Matrix.Rotation((1 if j % 2 else -1) * math.radians(r.uniform(28, 66)), 3, 'Z') @ dd + V((0, .12, r.uniform(-.3, .3)))).normalized(), l * r.uniform(.40, .62) * (1.1 - .4 * t), max(.0024, ray * .55), prof + 1)
    axe(V((0, 0, 0)), V((0, 1, 0)), .82, .011, 0)
    return M


def garrigue(R, g):
    """Coussin de garrigue : tiges fines, petites feuilles grises, épis mauves et jaunes."""
    r, M = random.Random(g), R.Maille()
    for k in range(74):
        a = (k / 73 - .5) * 2.35 + r.uniform(-.08, .08)
        h = .56 * (1 - .26 * abs(a) ** 1.6) * r.uniform(.66, 1.08)
        pts = fil(r, V((a * .06, 0, r.uniform(-.05, .05))), V((math.sin(a), math.cos(a), r.uniform(-.4, .4))).normalized(), h, .10, -.25, 7)
        M.tige(pts, .0028, .0014, 3)
        for j in range(24):
            q, dd = suivre(pts, min(.999, .16 + .84 * (j / 24) ** .7))
            e = (Matrix.Rotation(r.choice((-1, 1)) * math.radians(r.uniform(22, 60)), 3, 'Z') @ dd + V((0, 0, r.uniform(-.5, .5)))).normalized()
            M.feuille(R.repere(q, e, V((r.gauss(0, .5), r.gauss(0, .5), 1))), 'etroite', 'spatule', r.uniform(.030, .052), r)
        if r.random() < .55:
            q, dd = pts[-1], (pts[-1] - pts[-2]).normalized()
            m = 2 if r.random() < .72 else 3
            for j in range(9):
                p = q + dd * .008 * j
                e = V((r.gauss(0, 1), r.gauss(0, .6), r.gauss(0, 1))).normalized()
                M.tige([p, p + e * .012], .0048, .003, 4, m)
    return M


def fruits(R, M, r, n, h, l):
    """Pommes mûres accrochées dans le rameau."""
    for _ in range(n):
        c, s = V((r.uniform(-l, l), r.uniform(.30, h), r.uniform(.02, .10))), r.uniform(.027, .035)
        b, U, W = len(M.p), 10, 6
        for j in range(W + 1):
            for i in range(U):
                t, a = math.pi * j / W, 2 * math.pi * i / U
                q = s * (1 - .16 * math.cos(t) ** 6)
                M.p.append(c + V((math.sin(t) * math.cos(a), math.cos(t) * .92, math.sin(t) * math.sin(a))) * q)
                M.uv.append((0, 0))
        for j in range(W):
            for i in range(U):
                M.f.append((b + j * U + i, b + j * U + (i + 1) % U, b + (j + 1) * U + (i + 1) % U, b + (j + 1) * U + i))
                M.m.append(2)
        M.tige([c + V((0, s * .8, 0)), c + V((.006, s * 1.9, 0))], .0016, .0016, 3)


def composer(R):
    base = R.contour
    # lame : foliole raide de palme, longue et effilée
    R.contour = lambda forme, r: [(0, 0), (.040, .10), (.052, .32), (.046, .60), (.026, .85), (0, 1)] if forme == 'lame' else [(0, 0), (.050, .15), (.082, .38), (.070, .62), (.034, .85), (0, 1)] if forme == 'lance' else base(forme, r)
    for k, (nom, dessin, u0, u1) in enumerate(BANDES):
        R.ecorce({'saule': 'bark_willow', 'rude': 'jolcham_oak_bark_01'}.get(nom, nom), 48 * k, 48, u0, u1, {'saule': (.5, .55, 1.6), 'rude': (.5, .5, .95)}.get(nom, (.5, 1, 1)), chemin=dessin and R.os.path.join(R.TRAVAIL, dessin + '.png'), nom_case=nom, tours={'cactus': 3, 'palmier': 9}.get(nom, 4))
    im, m = R.image, R.mat
    ph = lambda n, p, t, c=None, var=.30: m(n, im(R.PHOTOS[p][0]), None, teinte=t, mele=c, var=var)
    bois, gris = m('bois', R.BOIS), m('grisb', (.16, .135, .105))
    lev = lambda n, forme, photo, L, l, t, e, **k: R.rameau(n, forme, photo, L, l, t, e, **k)
    # rangée 1 : acacia, olivier, bouleau
    R.poser('acacia', [acacia(R, 3).objet('acacia', [ph('fac', 'spatule', (.495, .80, .80), ((.150, .185, .060), .55)), gris])], (296, 0, 560, 520), 500, (.5, .01))
    R.poser('olivier', [lev(17, 'etroite', 'spatule', .92, .92, .092, .024, plat=.8, bouquets=2).objet('olivier', [ph('fol', 'spatule', (.51, .55, .98), ((.195, .215, .135), .55), .42), gris])], (860, 0, 560, 520), 500, (.5, .01))
    R.poser('bouleau', [lev(23, 'hetre', 'ovale', .94, .98, .066, .027, plat=.7, penche=.45, tige=.0045, bouquets=1).objet('bouleau', [ph('fbo', 'ovale', (.465, .95, 1.25), ((.190, .225, .050), .5)), m('bbo', (.085, .055, .045))])], (1424, 0, 620, 520), 500, (.5, .01))
    # rangée 2 : peuplier, fruitier, mélèze
    R.poser('peuplier', [lev(37, 'large', 'coeur', .92, .70, .070, .028, plat=.8, bouquets=1).objet('peuplier', [ph('fpe', 'coeur', (.500, .85, .78), ((.135, .180, .050), .5)), bois])], (296, 524, 560, 520), 500, (.5, .01))
    f = lev(41, 'hetre', 'large', .92, .92, .088, .034, plat=.65, bouquets=2)
    fruits(R, f, random.Random(4), 13, .84, .34)
    R.poser('fruitier', [f.objet('fruitier', [ph('ffr', 'large', (.490, .82, .58), ((.115, .165, .045), .5)), bois, m('pomme', (.46, .075, .03))])], (860, 524, 560, 520), 500, (.5, .01))
    R.poser('meleze', [meleze(R, 6).objet('meleze', [m('me1', (.165, .235, .065)), m('mebr', (.17, .115, .07)), m('me2', (.225, .295, .085))])], (1424, 524, 620, 520), 460, (.5, .01))
    # rangée 3 : palmes, saule, puis les basses
    R.poser('palme', [palme(R, 2).objet('palme', [ph('fpa', 'spatule', (.500, .75, .85), ((.135, .180, .075), .6), .22), m('rac', (.23, .23, .10))])], (296, 1048, 300, 996), 975, (.5, .005))
    R.poser('palme_seche', [palme(R, 5, True).objet('palme_seche', [ph('fps', 'spatule', (.45, .55, .95), ((.29, .20, .105), .85), .30), m('ras', (.22, .15, .08))])], (600, 1048, 240, 996), 975, (.5, .005))
    R.poser('saule', [saule(R, 7).objet('saule', [ph('fsa', 'spatule', (.500, .75, 1.0), ((.185, .220, .085), .5), .34), m('bsa', (.20, .17, .07))])], (844, 1048, 380, 996), 640, (.5, .005))
    can = m('canne', (.26, .24, .10))
    R.poser('roseau', [roseaux(R, 8).objet('roseau', [m('fro', (.150, .195, .070)), can, can, m('frs', (.33, .25, .12)), m('plu', (.30, .215, .155))])], (1228, 1048, 270, 496), 214, (.5, .005))
    ge = [m('ge1', (.085, .120, .070)), bois, m('ge2', (.135, .175, .105))]         # trois rameaux en gerbe : un seul dessinait une palme sur chaque carte
    gerbe = [R.cypres(gr, l).objet('genevrier', ge) for gr, l in ((15, .82), (22, .66), (31, .60))]
    for o, a in zip(gerbe, (0, .42, -.46)):
        o.data.transform(R.Matrix.Rotation(a, 4, 'Z'))
    R.poser('genevrier', gerbe, (1502, 1048, 270, 496), 455, (.5, .005))
    R.poser('brindilles', [brindilles(R, 9).objet('brindilles', [gris, m('sec', (.27, .245, .21))])], (1776, 1048, 268, 496), 372, (.5, .005))
    R.poser('garrigue', [garrigue(R, 10).objet('garrigue', [ph('fga', 'spatule', (.50, .55, .85), ((.170, .190, .105), .6), .4), gris, m('mauv', (.29, .15, .36)), m('jaug', (.60, .43, .06))])], (1228, 1548, 400, 496), 420, (.5, .005))
    R.poser('vigne', [lev(53, 'platane', 'large', .86, .72, .135, .062, plat=.75, bouquets=1).objet('vigne', [ph('fvi', 'large', (.488, .88, .62), ((.130, .175, .045), .5)), bois])], (1632, 1548, 412, 496), 450, (.5, .01))
