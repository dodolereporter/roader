"""Rend les trois atlas de rameaux (conifères, feuillus, plantes basses) en couleur et opacité.

    VEG_SOURCES=... VEG_TRAVAIL=... blender -b --factory-startup -P rameaux.py -- [coniferes|feuillus|sol|divers] [taille] [passes]

Chaque case de l'atlas est un vrai petit rameau en volume : maillages numérisés de Poly Haven, ou tiges modélisées ici
portant des feuilles découpées dans des photos. L'occlusion et l'inclinaison des feuilles sont cuites dans la couleur.
1 unité Blender = 1000 pixels d'atlas (en taille 2048). Sortie : <travail>/<atlas>_brut.png et <atlas>.json.
"""
import json
import math
import os
import random
import sys
import bpy
from mathutils import Matrix, Vector

SRC = os.environ['VEG_SOURCES']
TRAVAIL = os.environ['VEG_TRAVAIL']
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
V = Vector
T = 2048


def image(chemin, couleur=True):
    im = bpy.data.images.load(os.path.join(SRC, chemin), check_existing=True)
    im.colorspace_settings.name = 'sRGB' if couleur else 'Non-Color'
    return im


def noeuds(m, diff, alpha=None, teinte=(0.5, 1, 1), mele=None, occ=0.09, creux=0.32, var=0):
    """Remplace un matériau par sa version cuite : couleur x (occlusion, inclinaison), découpée par l'opacité."""
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    sortie, emi = N('ShaderNodeOutputMaterial'), N('ShaderNodeEmission')
    if isinstance(diff, tuple):
        c = N('ShaderNodeRGB')
        c.outputs[0].default_value = (*diff, 1)
        coul = c.outputs[0]
    else:
        t = N('ShaderNodeTexImage')
        t.image = diff
        coul = t.outputs['Color']
    h = N('ShaderNodeHueSaturation')
    h.inputs['Hue'].default_value, h.inputs['Saturation'].default_value, h.inputs['Value'].default_value = teinte
    L(coul, h.inputs['Color'])
    coul = h.outputs['Color']
    if mele:  # tire la couleur vers une dominante, en gardant le dessin de la photo
        x = N('ShaderNodeMix')
        x.data_type = 'RGBA'
        x.blend_type = 'COLOR'
        x.inputs['Factor'].default_value = mele[1]
        L(coul, x.inputs['A'])
        x.inputs['B'].default_value = (*mele[0], 1)
        coul = x.outputs['Result']
    # variation d'une feuille à l'autre : tirage par morceau de maillage
    ao = N('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = occ
    ao.samples = 8
    g = N('ShaderNodeNewGeometry')
    s = N('ShaderNodeSeparateXYZ')
    L(g.outputs['Normal'], s.inputs[0])
    ab = N('ShaderNodeMath')
    ab.operation = 'ABSOLUTE'
    L(s.outputs['Z'], ab.inputs[0])
    m1 = N('ShaderNodeMapRange')
    m1.inputs['To Min'].default_value = 0.52
    m1.inputs['To Max'].default_value = 1.0
    L(ab.outputs[0], m1.inputs['Value'])
    m2 = N('ShaderNodeMapRange')
    m2.inputs['To Min'].default_value = creux
    L(ao.outputs['AO'], m2.inputs['Value'])
    p = N('ShaderNodeMath')
    p.operation = 'MULTIPLY'
    L(m1.outputs[0], p.inputs[0])
    L(m2.outputs[0], p.inputs[1])
    if var:
        i = N('ShaderNodeMapRange')
        i.inputs['To Min'].default_value, i.inputs['To Max'].default_value = 1 - var, 1 + var
        L(g.outputs['Random Per Island'], i.inputs['Value'])
        w = N('ShaderNodeMath')
        w.operation = 'MULTIPLY'
        L(p.outputs[0], w.inputs[0])
        L(i.outputs[0], w.inputs[1])
        p = w
    v = N('ShaderNodeVectorMath')
    v.operation = 'SCALE'
    L(coul, v.inputs[0])
    L(p.outputs[0], v.inputs['Scale'])
    L(v.outputs[0], emi.inputs['Color'])
    fin = emi.outputs[0]
    if alpha:
        a = N('ShaderNodeTexImage')
        a.image = alpha
        tr, mx = N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader')
        L(a.outputs['Color'], mx.inputs[0])
        L(tr.outputs[0], mx.inputs[1])
        L(fin, mx.inputs[2])
        fin = mx.outputs[0]
    L(fin, sortie.inputs['Surface'])
    return m


def reteinter(mat, dossier, **o):
    """Matériau d'une scène Poly Haven : retrouve couleur et opacité d'après les noms de fichiers."""
    ims = [n.image.name for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
    d = [i for i in ims if '_diff' in i and 'dry' not in i] or [i for i in ims if '_diff' in i]
    a = [i for i in ims if '_alpha' in i or '_opacity' in i]
    f = lambda n: os.path.join(dossier, 'textures', os.path.basename(bpy.path.abspath(bpy.data.images[n].filepath)))
    if not d:
        return noeuds(mat, (0.1, 0.08, 0.05), None, **o)
    noeuds(mat, image(f(d[0])), image(f(a[0]), False) if a else None, **o)


def apporter(dossier, noms, prefixe='', **o):
    avant = set(bpy.data.materials)
    with bpy.data.libraries.load(os.path.join(SRC, dossier, dossier + '.blend')) as (src, dst):
        dst.objects = [n for n in noms if n in src.objects]
    for m in set(bpy.data.materials) - avant:
        if m.node_tree and any(n.type == 'TEX_IMAGE' for n in m.node_tree.nodes):
            reteinter(m, dossier, **o)
    return [x for x in dst.objects if x]


# ---- feuilles découpées dans des photos : base et pointe de la nervure (u, v depuis le haut), demi-largeur utile
PHOTOS = {
    'ovale': ('tree_small_02/textures/tree_small_02_leaves_diff_2k.png',
              [((.196, .347), (.064, .384), .040), ((.172, .203), (.036, .265), .042), ((.398, .466), (.247, .446), .041), ((.408, .575), (.267, .596), .043), ((.421, .934), (.288, .934), .043)]),
    'large': ('shrub_01/textures/shrub_01_diff_2k.jpg',
              [((.589, .335), (.574, .030), .105), ((.357, .750), (.336, .425), .115), ((.820, .690), (.857, .405), .09)]),
    'jaune': ('shrub_01/textures/shrub_01_diff_2k.jpg', [((.155, .875), (.134, .60), .09), ((.139, .28), (.103, .09), .055)]),
    'spatule': ('shrub_04/textures/shrub_04_diff_2k.jpg', [((.300, .905), (.280, .650), .037), ((.440, .870), (.425, .690), .045), ((.145, .310), (.205, .115), .035)]),
    'coeur': ('shrub_03/textures/shrub_03_diff_2k.jpg', [((.620, .885), (.590, .625), .10), ((.185, .610), (.165, .325), .11), ((.420, .330), (.380, .130), .085)]),
}


def contour(forme, r):
    """Contour de la feuille, base en (0,0), pointe en (0,1), pour x>=0 puis symétrisé avec un peu de désordre."""
    pts = []
    if forme == 'hetre':
        for k in range(8):
            t = k / 7
            pts.append((0.31 * math.sin(math.pi * t ** 0.88) ** 0.85 if 0 < t < 1 else 0, t))
    elif forme == 'chene':
        for k in range(25):
            t = k / 24
            env = 0.33 * math.sin(math.pi * min(1, t ** 1.45)) ** 0.6 if 0 < t < 1 else 0
            pts.append((max(0, env * (0.80 + 0.36 * math.cos(2 * math.pi * (t * 4.4 - 0.15)))) + (0.02 if 0 < t < 1 else 0), t - 0.03 * math.cos(2 * math.pi * (t * 4.4 + 0.15)) * (0 < t < 1)))
    elif forme in ('platane', 'lierre'):
        # rayon polaire autour d'un centre : cinq lobes pointus (trois à peine marqués pour le lierre)
        lob = [(0, .66, .50), (52, .61, .48), (106, .42, .55)] if forme == 'platane' else [(0, .70, .62), (62, .50, .55), (118, .38, .6)]
        for k in range(33):
            a = 178 * (1 - k / 32)
            ray = 0.24
            for (c, R, l) in lob:
                d = abs(math.radians(a - c)) / l
                dent = 0.05 * abs(math.sin(math.radians(a - c) * 11)) if forme == 'platane' else 0
                ray = max(ray, R * max(0, 1 - 0.55 * d ** 1.15 + dent))
            pts.append((ray * math.sin(math.radians(a)), 0.34 + ray * math.cos(math.radians(a))))
        pts[0] = (0, 0.18 if forme == 'platane' else .2)
        pts[-1] = (0, pts[-1][1])
    else:  # simple : large (0.36) ou étroite (0.19)
        w = {'large': 0.36, 'etroite': 0.17, 'ronde': 0.42}[forme]
        for k in range(8):
            t = k / 7
            pts.append((w * math.sin(math.pi * t ** 0.8) ** 0.8 if 0 < t < 1 else 0, t))
    return pts


def fleurir(self, M, n, r, mp, mc, creux=0.15):
    """Corolle de n pétales et son coeur, face à +Z."""
    b = len(self.p)
    for k in range(n):
        a = 2 * math.pi * k / n
        w = math.pi / n * 1.02
        i = len(self.p)
        for (d, e, z) in ((.12, 0, 0), (.72, -w * .8, creux), (1.0, 0, creux * 1.2), (.72, w * .8, creux)):
            self.p.append(M @ (V((math.cos(a + e) * d, math.sin(a + e) * d, z)) * r))
            self.uv.append((0, 0))
        self.f.append((i, i + 1, i + 2, i + 3))
        self.m.append(mp)
    i = len(self.p)
    for k in range(6):
        a = 2 * math.pi * k / 6
        self.p.append(M @ (V((math.cos(a) * .26, math.sin(a) * .26, .12)) * r))
        self.uv.append((0, 0))
    self.f.append(tuple(range(i, i + 6)))
    self.m.append(mc)


class Maille:
    fleurir = fleurir

    def __init__(self):
        self.p, self.f, self.uv, self.m = [], [], [], []

    def feuille(self, M, forme, photo, taille, r, pli=0.25):
        c = contour(forme, r)
        (b, t, w) = r.choice(PHOTOS[photo][1])
        ax = V((t[0] - b[0], b[1] - t[1]))
        co = V((-ax.y, ax.x)).normalized()
        larg = max(x for x, _ in c) or 1
        n0 = len(self.p)
        courbe = r.uniform(-0.25, 0.1)
        for (x, y) in c:
            for s in (-1, 0, 1):
                j = 1 + (r.random() - .5) * 0.06
                q = V((x * s * j, y, abs(x * s) * pli + courbe * y * y)) * taille
                self.p.append(M @ q)
                yy = 0.04 + 0.92 * min(1, max(0, y))
                self.uv.append((b[0] + ax.x * yy + co.x * x * s / larg * w * .92, 1 - b[1] + ax.y * yy + co.y * x * s / larg * w * .92))
        for k in range(len(c) - 1):
            for s in (0, 1):
                a = n0 + k * 3 + s
                self.f.append((a, a + 1, a + 4, a + 3))
                self.m.append(0)
        # pétiole
        self.tige([M @ (V((0, (0.19 if forme in ('platane', 'lierre') else 0.02), 0)) * taille), M @ (V((0, -0.22, 0.0)) * taille)], taille * 0.011, taille * 0.013, n=3)

    def tige(self, pts, r0, r1, n=5, mat=1):
        base = len(self.p)
        for i, q in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = d.orthogonal().normalized()
            w = d.cross(u)
            ra = r0 + (r1 - r0) * i / (len(pts) - 1)
            for k in range(n):
                a = 2 * math.pi * k / n
                self.p.append(q + (u * math.cos(a) + w * math.sin(a)) * ra)
                self.uv.append((k / n, i * 0.1))
        for i in range(len(pts) - 1):
            for k in range(n):
                a, b = base + i * n + k, base + i * n + (k + 1) % n
                self.f.append((a, b, b + n, a + n))
                self.m.append(mat)

    def objet(self, nom, mats):
        me = bpy.data.meshes.new(nom)
        me.from_pydata([tuple(q) for q in self.p], [], self.f)
        u = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            poly.material_index = self.m[poly.index]
            poly.use_smooth = True
            for li in poly.loop_indices:
                u.data[li].uv = self.uv[me.loops[li].vertex_index]
        for m in mats:
            me.materials.append(m)
        return bpy.data.objects.new(nom, me)


def repere(pos, d, haut):
    """Repère dont +Y suit d et +Z tend vers haut."""
    y = d.normalized()
    x = y.cross(haut).normalized()
    z = x.cross(y)
    M = Matrix((x, y, z)).transposed().to_4x4()
    M.translation = pos
    return M


def rameau(graine, forme, photo, L, larg, taille, ecart, epais=0.10, plat=0.55, ordre2=True, penche=0.0, tige=0.006, bouquets=0):
    """Branche feuillée dans le plan XY, base en (0,0), pointe vers +Y. ecart : distance entre feuilles."""
    r = random.Random(graine)
    M = Maille()

    def axe(p, d, l, ray, prof):
        n = max(3, int(l / 0.05))
        pts = [p.copy()]
        for i in range(n):
            d = (d + V((r.uniform(-1, 1) * .13, r.uniform(-1, 1) * .13 - penche * .06, r.uniform(-1, 1) * .10 - pts[-1].z * .5))).normalized()
            pts.append(pts[-1] + d * (l / n))
        M.tige(pts, ray, ray * .35, 5)
        # feuilles alternes le long de l'axe, plus serrées vers le bout
        t, cote = (0.30 if prof == 0 else 0.10) * l, r.choice((-1, 1))
        while t < l:
            i = min(n - 1, int(t / l * n))
            q = pts[i].lerp(pts[i + 1], t / l * n - i)
            dd = (pts[i + 1] - pts[i]).normalized()
            for _ in range(1 + bouquets * (r.random() < .6)):
                a = cote * math.radians(r.uniform(28, 78))
                dl = (Matrix.Rotation(a, 3, 'Z') @ dd + V((0, -penche * .5, r.uniform(-.35, .35)))).normalized()
                up = V((r.gauss(0, plat), r.gauss(0, plat), 1)).normalized()
                s = taille * r.uniform(.68, 1.12) * (1 - .25 * t / l)
                M.feuille(repere(q + dl * s * .2, dl, up), forme, photo, s, r)
                cote = -cote
            t += ecart * r.uniform(.6, 1.4)
        M.feuille(repere(pts[-1], d, V((r.gauss(0, .3), 0, 1))), forme, photo, taille * .85, r)
        if prof < (2 if ordre2 else 1):
            k = int(l / (0.11 if prof == 0 else 0.13))
            for j in range(k):
                t = (0.16 + 0.78 * (j + r.random() * .6) / max(1, k))
                i = min(n - 1, int(t * n))
                s = 1 if j % 2 else -1
                dd = Matrix.Rotation(s * math.radians(r.uniform(32, 62)), 3, 'Z') @ (pts[i + 1] - pts[i]).normalized()
                dd.z += r.uniform(-.5, .5) * epais * 6
                env = math.sin(math.pi * min(1, .18 + t * .80)) ** .7
                ll = (larg * .62 if prof == 0 else l * .42) * env * r.uniform(.7, 1.15)
                if ll > .07:
                    axe(pts[i], dd.normalized(), ll, ray * .5, prof + 1)

    axe(V((0, 0, 0)), V((0, 1, 0)), L, tige, 0)
    return M


def cypres(graine, L):
    """Plume de cyprès : écailles serrées sur des brins très ramifiés, dressés."""
    r = random.Random(graine)
    M = Maille()

    def brin(p, d, l, prof):
        n = 5
        pts = [p.copy()]
        for _ in range(n):
            d = (d + V((r.uniform(-.12, .12), .07, r.uniform(-.1, .1) - pts[-1].z * .6))).normalized()
            pts.append(pts[-1] + d * l / n)
        ray = {0: .006, 1: .0036, 2: .0026, 3: .0021}[prof]
        M.tige(pts, ray, ray * .55, 4, 1 if prof == 0 else r.choice((0, 0, 2)))
        if prof < 3:
            k = {0: 38, 1: 15, 2: 8}[prof]
            for j in range(k):
                t = .06 + .92 * j / k
                q = pts[min(n - 1, int(t * n))].lerp(pts[min(n, int(t * n) + 1)], t * n % 1)
                a = (1 if j % 2 else -1) * math.radians(r.uniform(16, 44))
                dd = Matrix.Rotation(a, 3, 'Z') @ d
                dd.z += r.uniform(-.4, .4)
                ll = {0: L * .42, 1: l * .42, 2: l * .42}[prof] * (1 - .62 * t) * r.uniform(.6, 1.2)
                brin(q, dd.normalized(), ll, prof + 1)

    brin(V((0, 0, 0)), V((0, 1, 0)), L * .9, 0)
    return M


def epicea(graine, brindilles, L=1.2, larg=1.0):
    """Branche d'épicéa : axe, rameaux latéraux en arête, chacun garni de brindilles numérisées (instances)."""
    r = random.Random(graine)
    M, poses = Maille(), []

    def brin(q, d, s):
        up = V((r.gauss(0, .35), r.gauss(0, .35), 1))
        poses.append((repere(q, d, up) @ Matrix.Scale(s / 2.1, 4), r.randrange(len(brindilles))))

    def axe(p, d, l, ray, prof):
        n = max(3, int(l / .06))
        pts = [p.copy()]
        for _ in range(n):
            d = (d + V((r.uniform(-.07, .07), r.uniform(-.05, .05) + .05 * prof, r.uniform(-.06, .06) - pts[-1].z * .5))).normalized()
            pts.append(pts[-1] + d * l / n)
        M.tige(pts, ray, ray * .3, 5)
        en = lambda t: pts[min(n - 1, int(t * n))].lerp(pts[min(n, int(t * n) + 1)], t * n % 1)
        # brindilles volontairement fortes (aiguilles deux fois trop grandes) : plus fines, elles se fondent en taches dès 5 m
        brin(pts[-1] - d * .16, d, .40)
        k = 8
        for j in range(k * 2):
            t = .07 + .86 * (j / 2 + r.random() * .3) / k
            a = (1 if j % 2 else -1) * math.radians(r.uniform(44, 60))
            dd = Matrix.Rotation(a, 3, 'Z') @ d
            dd.z += r.uniform(-.12, .10)
            ll = larg * .50 * min(1, .55 + t * 2.4) * (1 - t) ** .6 * r.uniform(.82, 1.12)
            q, dd = en(t), dd.normalized()
            brin(q, dd, max(.20, min(.44, ll)))
            if ll > .36:  # second maillon : la brindille se prolonge vers l'extérieur
                M.tige([q, q + dd * ll * .6], ray * .4, ray * .25, 4)
                brin(q + dd * ll * .48, (dd + V((0, .25, 0))).normalized(), ll * .72)

    axe(V((0, 0, 0)), V((0, 1, 0)), L * .93, .010, 0)
    return M, poses


CASES = {}
SCENE = bpy.context.scene


def poser(nom, objs, case, ech, ancre=(0.5, 0.0), rot=None, dec=(0, 0)):
    """Place des objets dans une case (x, y haut, l, h en pixels) ; ech en pixels par mètre ; ancre du pied dans la case."""
    x, y, l, h = case
    k = ech / 1000
    M = Matrix.Translation(V(((x + l * ancre[0]) / 1000 - T / 2000, T / 2000 - (y + h * (1 - ancre[1])) / 1000, 0))) @ Matrix.Scale(k, 4)
    for o in objs:
        SCENE.collection.objects.link(o)
        o.matrix_world = M @ Matrix.Translation(V((*dec, 0))) @ (rot or Matrix()) 
    CASES[nom] = {'px': [x, y, l, h], 'ech': ech, 'ancre': list(ancre), 'm': [l / ech, h / ech]}


def mat(nom, *a, **o):
    return noeuds(bpy.data.materials.new(nom), *a, **o)


def ecorce(nom, x, l, u0, u1, teinte=(0.5, 1, 1), mele=None, chemin=None, nom_case=None, tours=4):
    """Bande d'écorce sur toute la hauteur : sert aux troncs du niveau moyen, répétable en v."""
    me = bpy.data.meshes.new('ecorce')
    a, b = x / 1000 - T / 2000, (x + l) / 1000 - T / 2000
    h = T / 2000
    me.from_pydata([(a, -h, 0), (b, -h, 0), (b, h, 0), (a, h, 0)], [], [(0, 1, 2, 3)])
    u = me.uv_layers.new(name='UVMap')
    for i, c in enumerate([(u0, 0), (u1, 0), (u1, tours), (u0, tours)]):
        u.data[i].uv = c
    me.materials.append(mat('ec_' + nom, image(chemin or f'ecorces/{nom}_diff.jpg'), None, teinte=teinte, mele=mele, creux=1))
    SCENE.collection.objects.link(bpy.data.objects.new('ecorce_' + nom, me))
    CASES['ecorce_' + (nom_case or nom)] = {'px': [x, 0, l, T]}


BOIS = (0.11, 0.085, 0.06)


def rx(a):
    return Matrix.Rotation(math.radians(a), 4, 'X')


def rz(a):
    return Matrix.Rotation(math.radians(a), 4, 'Z')


def atlas_coniferes():
    ecorce('bark_brown_02', 0, 96, .25, .5, (0.49, .55, .75))
    ecorce('pine_bark', 96, 96, .1, .35, (.5, .9, 1.0))
    ecorce('chinese_cedar_bark', 192, 96, .1, .35, (.5, .7, 1.1))
    f = apporter('fir_sapling_medium', ['fir_sapling_medium_twigs_a_LOD0', 'fir_sapling_medium_twigs_c_LOD0', 'fir_sapling_medium_twigs_tips_d_LOD0'], teinte=(.508, .80, 1.30), creux=.25)
    cols = []
    for o in f:
        c = bpy.data.collections.new(o.name)
        c.objects.link(o)
        o.location = (0, 0, 0)
        cols.append(c)
    for nom, x, g in (('epicea_a', 296, 5), ('epicea_b', 1172, 12)):
        M, poses = epicea(g, cols)
        poser(nom, [M.objet(nom, [mat('eb', BOIS)] * 2)], (x, 0, 872, 1010), 800, (.5, .005))
        B = SCENE.collection.objects[nom].matrix_world.copy()
        for (P, k) in poses:
            e = bpy.data.objects.new('i', None)
            e.instance_type, e.instance_collection = 'COLLECTION', cols[k]
            SCENE.collection.objects.link(e)
            e.matrix_world = B @ P
    p = apporter('pine_sapling_small', ['pine_sapling_small_a', 'pine_sapling_small_b', 'pine_sapling_small_c'], teinte=(.525, .95, 1.5), creux=.28)
    for nom, x, l, (i, j), z in (('pin_a', 296, 600, (0, 1), .32), ('pin_b', 900, 560, (1, 2), .22)):
        d = [p[i].copy(), p[j].copy(), p[j].copy()]
        poser(nom, d, (x, 1014, l, 1030), 800, (.5, 0), rx(-90), dec=(0, -z))
        for o, (a, k, dx) in zip(d[1:], ((130, 1.05, .05), (250, .95, -.06))):
            o.matrix_world = o.matrix_world @ Matrix.Translation(V((dx, 0, .04))) @ rz(a) @ Matrix.Scale(k, 4)
    v1, v2 = mat('cy1', (.040, .066, .024)), mat('cy2', (.072, .100, .032))
    poser('cypres', [cypres(4, 1.0).objet('cypres', [v1, mat('cyb', BOIS), v2])], (1464, 1014, 580, 1030), 1000, (.5, 0))


def atlas_feuillus():
    ecorce('sakura_bark', 0, 96, .3, .5, (.5, .35, .55))
    ecorce('jolcham_oak_bark_01', 96, 96, .3, .55, (.5, .5, 1.0))
    ecorce('japanese_sycamore', 192, 96, .1, .35, (.5, .9, .8))
    b = mat('bois', BOIS)
    ov = lambda n, t, m=None: mat(n, image(PHOTOS['ovale'][0]), None, teinte=t, mele=m, var=.32)
    la = lambda n, t, m=None: mat(n, image(PHOTOS['large'][0]), None, teinte=t, mele=m, var=.32)
    h = ov('hetre', (.470, .80, .95), ((.13, .165, .045), .5))
    poser('hetre_a', [rameau(11, 'hetre', 'ovale', .92, .98, .088, .030, bouquets=1).objet('hetre_a', [h, b])], (296, 0, 872, 680), 610, (.5, .01))
    poser('hetre_b', [rameau(27, 'hetre', 'ovale', .95, .98, .086, .030, penche=.3, bouquets=1).objet('hetre_b', [h, b])], (1172, 0, 872, 680), 610, (.5, .01))
    c = la('chene', (.492, .78, .52), ((.105, .145, .038), .5))
    poser('chene_a', [rameau(31, 'chene', 'large', .98, .95, .125, .048, plat=.7, bouquets=2).objet('chene_a', [c, b])], (296, 684, 872, 680), 610, (.5, .01))
    poser('chene_b', [rameau(45, 'chene', 'large', .98, .95, .12, .050, plat=.7, bouquets=2).objet('chene_b', [c, b])], (1172, 684, 872, 680), 610, (.5, .01))
    p = la('platane', (.485, .85, .70), ((.135, .175, .045), .5))
    poser('platane_a', [rameau(52, 'platane', 'large', 1.02, .9, .20, .080, plat=.55).objet('platane_a', [p, b])], (296, 1368, 872, 676), 560, (.5, .01))
    poser('platane_b', [rameau(68, 'platane', 'large', .98, .85, .19, .080, plat=.6, penche=.5).objet('platane_b', [p, b])], (1172, 1368, 872, 676), 560, (.5, .01))


def main(nom, taille, passes):
    for o in list(SCENE.objects):
        bpy.data.objects.remove(o)
    if nom == 'sol':
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import plantes_basses
        plantes_basses.composer(sys.modules['__main__'])
    elif nom == 'divers':
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import especes
        especes.composer(sys.modules['__main__'])
    else:
        globals()['atlas_' + nom]()
    cam = bpy.data.cameras.new('c')
    cam.type, cam.ortho_scale, cam.clip_end = 'ORTHO', T / 1000, 100
    oc = bpy.data.objects.new('c', cam)
    oc.location = (0, 0, 20)
    SCENE.collection.objects.link(oc)
    SCENE.camera = oc
    SCENE.world = SCENE.world or bpy.data.worlds.new('w')
    r = SCENE.render
    r.engine = 'CYCLES'
    r.resolution_x = r.resolution_y = taille
    r.film_transparent = True
    r.threads_mode, r.threads = 'FIXED', 8
    r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
    c = SCENE.cycles
    c.device, c.samples, c.use_denoising, c.transparent_max_bounces = 'CPU', passes, False, 48
    c.max_bounces, c.pixel_filter_type, c.use_adaptive_sampling = 0, 'BOX', False
    SCENE.view_settings.view_transform = 'Standard'
    r.filepath = os.path.join(TRAVAIL, nom + '_brut.png')
    bpy.ops.render.render(write_still=True)
    json.dump({'taille': T, 'cases': CASES}, open(os.path.join(TRAVAIL, nom + '.json'), 'w'), indent=1)


if __name__ == '__main__':
    main(ARGS[0], int(ARGS[1]) if len(ARGS) > 1 else T, int(ARGS[2]) if len(ARGS) > 2 else 24)
