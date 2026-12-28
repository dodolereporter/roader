"""Construit tous les GLB de végétation, les imposteurs et le manifeste.

    VEG_SOURCES=... VEG_TRAVAIL=... blender -b --factory-startup -P assembler.py

Cinq fichiers, donc cinq atlas de 2048 px : coniferes.glb, feuillus.glb, sol.glb, divers.glb, lointains.glb.
Un nœud par modèle et par niveau : <essence>_<variante>_<proche|moyen|loin>. Même graine, même résultat.
"""
import json
import math
import os
import random
import subprocess
import sys
import numpy as np
import bpy

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.dont_write_bytecode = True
import arbres as A
import essences as E
from gabarits import TR, Atlas, Glb, Tampon, norme, ombrer

SORTIE = os.environ.get('VEG_SORTIE') or os.path.normpath(os.path.join(ICI, '..', '..', '..', 'apps', 'client', 'public', 'models', 'vegetation'))
T_IMP = 2048
V, HAUT = A.V, A.HAUT
ECO = json.load(open(os.path.join(TR, 'ecorces.json')))
ATL = {n: Atlas(n) for n in ('coniferes', 'feuillus', 'sol', 'divers')}

# essence, variante, fichier, fabrique, graine, réglages
ARBRES = [
    ('epicea', 'a', 'coniferes', A.epicea, 3, dict(H=19, base=1.6, R=3.3)),
    ('epicea', 'b', 'coniferes', A.epicea, 14, dict(H=15, base=.9, R=3.0)),
    ('epicea', 'c', 'coniferes', A.epicea, 29, dict(H=22, base=4.2, R=3.2, dense=.92)),
    ('epicea', 'jeune', 'coniferes', A.epicea, 41, dict(H=4.2, base=.25, R=1.25, jeune=True)),
    ('pin', 'a', 'coniferes', A.pin, 2, dict(H=15, R=3.2, fut=6.6)),
    ('pin', 'b', 'coniferes', A.pin, 17, dict(H=12, R=3.5, fut=3.6, nb=28)),
    ('pin', 'c', 'coniferes', A.pin, 33, dict(H=17.5, R=3.0, fut=8.6, nb=24)),
    ('pin', 'jeune', 'coniferes', A.pin, 8, dict(H=4.4, R=1.35, fut=.5, nb=20, taille=.8)),
    ('cypres', 'a', 'coniferes', A.cypres, 1, dict(H=11, R=.95)),
    ('cypres', 'b', 'coniferes', A.cypres, 6, dict(H=8.2, R=.85)),
    ('cypres', 'c', 'coniferes', A.cypres, 12, dict(H=13.5, R=1.15)),
    ('hetre', 'a', 'feuillus', A.hetre, 4, dict(H=17, R=4.6, fut=3.4)),
    ('hetre', 'b', 'feuillus', A.hetre, 15, dict(H=14, R=4.4, fut=2.2)),
    ('hetre', 'c', 'feuillus', A.hetre, 27, dict(H=20, R=4.4, fut=6.0)),
    ('hetre', 'jeune', 'feuillus', A.hetre, 9, dict(H=5.4, R=1.6, fut=1.0, n=120)),
    ('chene', 'a', 'feuillus', A.chene, 5, dict(H=13, R=5.6, fut=2.4)),
    ('chene', 'b', 'feuillus', A.chene, 21, dict(H=11, R=4.6, fut=2.0, n=520)),
    ('chene', 'c', 'feuillus', A.chene, 36, dict(H=15, R=5.2, fut=3.6)),
    ('chene', 'jeune', 'feuillus', A.chene, 10, dict(H=4.4, R=1.7, fut=.8, n=110)),
    ('platane', 'a', 'feuillus', A.platane, 7, dict(H=16, R=5.2, fut=3.4)),
    ('platane', 'b', 'feuillus', A.platane, 19, dict(H=13.5, R=4.8, fut=3.0, n=500)),
    ('platane', 'c', 'feuillus', A.platane, 31, dict(H=18, R=5.4, fut=4.2, n=600)),
    ('acacia', 'a', 'divers', E.acacia, 3, dict(H=6.4, R=4.0)),
    ('acacia', 'b', 'divers', E.acacia, 16, dict(H=7.4, R=3.6, fut=2.3, base=.72)),
    ('acacia', 'c', 'divers', E.acacia, 28, dict(H=4.8, R=3.3, fut=.8, base=.55, n=380)),
    ('palmier', 'a', 'divers', E.palmier, 2, dict(H=10)),
    ('palmier', 'b', 'divers', E.palmier, 9, dict(H=7, n=36, L=3.1, incl=.22, jupe=14)),
    ('palmier', 'c', 'divers', E.palmier, 20, dict(H=12.5, n=38, incl=.06, jupe=5, r0=.19)),
    ('mort', 'a', 'divers', E.mort, 4, dict(H=8)),
    ('mort', 'b', 'divers', E.mort, 13, dict(H=6, R=2.1, fut=2.0, rompu=.74, ram=.45)),
    ('mort', 'c', 'divers', E.mort, 22, dict(H=9.5, R=2.0, fut=3.6, n=100, ram=.8)),
    ('pinparasol', 'a', 'coniferes', E.parasol, 5, dict(H=13)),
    ('pinparasol', 'b', 'coniferes', E.parasol, 18, dict(H=10.5, R=4.4, fut=5.0, n=380, base=.66)),
    ('pinparasol', 'c', 'coniferes', E.parasol, 30, dict(H=15.5, R=5.2, fut=9.4, base=.75)),
    ('olivier', 'a', 'divers', E.olivier, 6, dict(H=5)),
    ('olivier', 'b', 'divers', E.olivier, 19, dict(H=4.2, R=2.6, fut=.6)),
    ('olivier', 'c', 'divers', E.olivier, 33, dict(H=6, R=2.7, fut=1.3, n=360)),
    ('bouleau', 'a', 'divers', E.bouleau, 7, dict(H=13)),
    ('bouleau', 'b', 'divers', E.bouleau, 20, dict(H=10, R=2.4, fut=1.8, n=360)),
    ('bouleau', 'c', 'divers', E.bouleau, 35, dict(H=15.5, R=2.8, fut=4.6, n=460)),
    ('meleze', 'a', 'divers', A.epicea, 8, dict(H=18, base=2.4, R=3.5, dense=.62, carte='meleze', strip='ecorce_rude', cle='epicea', port=.16)),
    ('meleze', 'b', 'divers', A.epicea, 24, dict(H=14, base=1.5, R=3.3, dense=.62, carte='meleze', strip='ecorce_rude', cle='epicea', port=.16)),
    ('meleze', 'c', 'divers', A.epicea, 37, dict(H=21, base=5.0, R=3.3, dense=.62, carte='meleze', strip='ecorce_rude', cle='epicea', port=.16)),
    ('saule', 'a', 'divers', E.saule, 10, dict(H=10)),
    ('saule', 'b', 'divers', E.saule, 25, dict(H=8, R=4.2, fut=1.7, n=260)),
    ('peuplier', 'a', 'divers', E.peuplier, 11, dict(H=21)),
    ('peuplier', 'b', 'divers', E.peuplier, 26, dict(H=17, R=1.5, n=440)),
    ('peuplier', 'c', 'divers', E.peuplier, 38, dict(H=17, R=3.9, fut=3.8, n=560, large=True)),
    ('fruitier', 'a', 'divers', E.fruitier, 12, dict(H=4.5)),
    ('fruitier', 'b', 'divers', E.fruitier, 27, dict(H=3.8, R=2.1, fut=.9)),
]


def mil(alt, hum, pente, **k):
    return dict(altitude=alt, humidite=hum, pente=pente, **k)


# milieu pour le semis : altitude en mètres, humidité et pente de 0 à 1 (pente = 1 - normale.y)
MILIEU = {
    'epicea': mil([500, 1800], [.35, 1], [0, .45]), 'pin': mil([200, 1700], [0, .55], [0, .55]), 'hetre': mil([300, 1300], [.4, .95], [0, .4]),
    'chene': mil([0, 900], [.2, .8], [0, .35]), 'platane': mil([0, 600], [.2, .8], [0, .05], lieux=['quai', 'place', 'alignement']),
    **{e: mil([0, 1500], [0, 1], [0, .45]) for e in ('acacia', 'palmier', 'mort', 'pinparasol', 'olivier', 'bouleau', 'meleze', 'saule', 'peuplier', 'fruitier', 'cactus', 'genevrier', 'garrigue', 'roseau', 'vigne')},
    'cypres': mil([0, 600], [0, .5], [0, .2], lieux=['village', 'jardin']), 'buisson_noisetier': mil([0, 1300], [.35, 1], [0, .45]),
    'buisson_saule': mil([0, 1600], [.5, 1], [0, .35]), 'buisson_cornouiller': mil([0, 1100], [.2, .7], [0, .45]), 'buisson_buis': mil([0, 1200], [0, .5], [0, .7]),
    'fougere': mil([200, 1500], [.55, 1], [0, .45], sous_bois=True), 'ortie': mil([0, 1500], [.5, 1], [0, .25]), 'herbe_verte': mil([0, 1900], [.4, 1], [0, .4]),
    'herbe_seche': mil([0, 1700], [0, .5], [0, .55]), 'herbe_haute': mil([0, 1500], [.2, .8], [0, .35]), 'fleurs_violettes': mil([0, 1700], [.2, .7], [0, .45], lieux=['talus']),
    'fleurs_claires': mil([0, 1900], [.3, .9], [0, .35], lieux=['talus', 'pré']), 'lierre': mil([0, 900], [.3, 1], [.6, 1], lieux=['falaise', 'mur']), 'falaise': mil([0, 1600], [0, .7], [.6, 1], lieux=['falaise']),
}
DIST = {'arbre': dict(proche=[0, 38], moyen=[38, 130], loin=[130, 3000]), 'jeune': dict(proche=[0, 22], moyen=[22, 70], loin=[70, 900]),
        'buisson': dict(proche=[0, 18], moyen=[18, 60], loin=[60, 450]), 'bas': dict(proche=[0, 14], moyen=[14, 45])}


# ------------------------------------------------------------------ plantes basses
def buisson(g, niveau, case, H, R, n, ech, dresse=.5):
    r = random.Random(g)
    t, cs = Tampon(), []
    tirages = [[r.random() for _ in range(12)] for _ in range(n)]
    for i, q in enumerate(tirages):
        if niveau == 1 and i % 3:
            continue
        el = math.asin(1 - (i + .5) / n * .98)  # du sommet vers le bas
        a = i * 2.39996 + q[0] * .7
        o = V(math.cos(a) * math.cos(el), math.sin(el), math.sin(a) * math.cos(el))
        s = ech * (.75 + .5 * q[1]) * (1.45 if niveau else 1)
        d = norme(o + HAUT * dresse + V(q[3] - .5, q[4] - .5, q[5] - .5) * .9)
        pied = o * V(R, H - ech * .35, R) * (.80 + .3 * q[2]) - d * s * .62
        pied[1] = max(-.05, pied[1])
        fc = norme(o * .7 + V(q[6] - .5, q[7] - .5, q[8] - .5) * 1.5 + HAUT * .3)
        nor = lambda p, z, o=o: norme(p * V(1, .6, 1) + V(0, .15, 0)) * .8 + o * .3 + HAUT * .3 + z * .2
        t.carte(ATL['sol'], case, pied, d, fc, s, 2 - niveau, 1, .15, 0, nor, (.15, .8), q[9], q[10] < .5)
        cs.append(pied + d * s * .4)
    ombrer(t, cs, .55, .25 if niveau else .11, mini=.3)
    return t


def touffe(g, niveau, cases, ech, nb, rayon, penche=.2, normale=.0):
    """Herbes : cartes croisées décalées, normale presque verticale pour s'éclairer comme le sol."""
    r = random.Random(g)
    t = Tampon()
    nb = 2 if niveau else nb
    for i in range(nb):
        a = math.pi * i / nb + r.uniform(-.25, .25)
        o = V(math.cos(a), 0, math.sin(a))
        q = V(0, -.03, 0) if niveau else V(r.uniform(-1, 1) * rayon, -.03, r.uniform(-1, 1) * rayon)
        d = norme(HAUT + o * r.uniform(-penche, penche) + V(q[0], 0, q[2]) * .5)
        t.carte(ATL['sol'], cases[i % len(cases)], q, d, o, ech * r.uniform(.85, 1.15) * (1.15 if niveau else 1), 2 - niveau, 1, .12, 0,
                lambda p, z: HAUT + norme(p + V(0, .2, 0)) * .35 + z * normale, (0, 1), r.random(), r.random() < .5, 1.2 if niveau else 1.0)
    t.c = [(c[0], c[1], .55 + .45 * min(1, max(0, p[1]) / (.28 * ech))) for c, p in zip(t.c, t.p)]
    return t


def fougere(g, niveau, n, L):
    r = random.Random(g)
    t = Tampon()
    n = max(4, n // 2) if niveau else n
    for i in range(n):
        a = i * 2.39996 + r.uniform(-.3, .3)
        o = V(math.cos(a), 0, math.sin(a))
        d = norme(HAUT * (1.7 if i % 3 == 2 else 1.0) + o * r.uniform(.6, .95))
        t.carte(ATL['sol'], 'fronde_b' if r.random() < .7 else 'fronde_a', o * .03, d, norme(HAUT * .9 - o * .8), L / .5 * r.uniform(.75, 1.1), 2 if niveau else 4, 1, .62, 0,
                lambda p, z: HAUT * .9 + norme(p + V(0, .1, 0)) * .5, (0, .8), r.random(), r.random() < .5, 1.25 if niveau else 1.0)
    t.c = [(c[0], c[1], .45 + .55 * min(1, math.hypot(p[0], p[2]) / (L * .5))) for c, p in zip(t.c, t.p)]
    return t


def nappe(g, niveau, case, ech, n, l):
    """Plante accrochée : origine au point d'attache en haut, dos contre la paroi, face vers +Z."""
    r = random.Random(g)
    t = Tampon()
    for i in range(max(1, n // 3) if niveau else n):
        s = ech * r.uniform(.75, 1.15) * (1.5 if niveau else 1)
        h = ATL['sol'].case(case)['m'][1] * s
        x, y = (r.uniform(-1, 1) * l if i else 0), -r.uniform(0, .5) * h * (i > 0)
        k0 = len(t.c)
        t.carte(ATL['sol'], case, V(x, y - h, .04 + .05 * i), norme(V(r.uniform(-.12, .12), 1, -.05)), V(r.uniform(-.25, .25), .12, 1), s, 2 - niveau, 2 - niveau, 0, .22,
                lambda p, zz: V(0, .35, 1) + zz * .5 + V(p[0] * .5, 0, 0), (.45, .08), r.random(), i % 2 == 1)
        t.c[k0:] = [(c[0], c[1], .72 + .28 * min(1, i / 2)) for c in t.c[k0:]]
    return t


BAS = [
    ('buisson_noisetier', 'a', 'buisson', lambda n: buisson(1, n, 'buisson_a', 2.3, 1.35, 84, 1.0)),
    ('buisson_saule', 'a', 'buisson', lambda n: buisson(2, n, 'buisson_b', 1.7, 1.1, 78, .85, .7)),
    ('buisson_cornouiller', 'a', 'buisson', lambda n: buisson(3, n, 'buisson_c', 1.5, 1.05, 72, .8)),
    ('buisson_buis', 'a', 'buisson', lambda n: buisson(4, n, 'buisson_d', 1.1, .85, 90, .62, .35)),
    ('fougere', 'a', 'bas', lambda n: fougere(1, n, 14, .85)),
    ('fougere', 'b', 'bas', lambda n: fougere(5, n, 9, .6)),
    ('herbe_verte', 'a', 'bas', lambda n: touffe(1, n, ['herbe_verte_a', 'herbe_verte_b'], .80, 5, .22)),
    ('herbe_verte', 'b', 'bas', lambda n: touffe(2, n, ['herbe_verte_b', 'herbe_verte_a', 'herbe_verte_a'], .62, 4, .24)),
    ('herbe_seche', 'a', 'bas', lambda n: touffe(3, n, ['herbe_seche_a', 'herbe_seche_b'], .9, 5, .22)),
    ('herbe_seche', 'b', 'bas', lambda n: touffe(4, n, ['herbe_seche_b', 'herbe_verte_b'], .75, 4, .22)),
    ('herbe_haute', 'a', 'bas', lambda n: touffe(5, n, ['herbe_haute_a', 'herbe_haute_b'], .95, 5, .28)),
    ('herbe_haute', 'b', 'bas', lambda n: touffe(6, n, ['herbe_haute_b', 'herbe_haute_a'], .75, 4, .26)),
    ('fleurs_violettes', 'a', 'bas', lambda n: touffe(7, n, ['fleurs_violettes'], 1.0, 4, .24)),
    ('fleurs_claires', 'a', 'bas', lambda n: touffe(8, n, ['fleurs_claires'], .95, 4, .26)),
    ('ortie', 'a', 'bas', lambda n: touffe(9, n, ['ortie'], 1.35, 5, .25, normale=.3)),
    ('lierre', 'a', 'bas', lambda n: nappe(1, n, 'lierre', 1.7, 6, .7)),
    ('lierre', 'b', 'bas', lambda n: nappe(7, n, 'lierre', 1.2, 4, .5)),
    ('falaise', 'a', 'bas', lambda n: nappe(3, n, 'falaise', 1.3, 5, .4)),
]


# buissons de l'atlas « divers » ; à part, car un buisson n'a qu'un tampon
LANDES = [
    ('cactus', 'a', lambda n, a: E.cactus(1, n, a)), ('cactus', 'b', lambda n, a: E.oponce(4, n, a)), ('cactus', 'c', lambda n, a: E.cactus(9, n, a, H=1.7, bras=0, r0=.24, cotes=12)),
    ('genevrier', 'a', lambda n, a: E.buisson(5, n, a, ['genevrier'], 2.2, .66, 88, .60, 1.2, saut=2)), ('genevrier', 'b', lambda n, a: E.buisson(15, n, a, ['genevrier'], 1.2, 1.15, 88, .55, .5, saut=2)),
    ('garrigue', 'a', lambda n, a: E.buisson(6, n, a, ['garrigue'], .85, .62, 56, .58, .8)), ('garrigue', 'b', lambda n, a: E.buisson(17, n, a, ['garrigue'], .62, .85, 62, .52, .7)),
    ('roseau', 'a', lambda n, a: E.roseliere(7, n, a)), ('roseau', 'b', lambda n, a: E.roseliere(18, n, a, H=1.8, n=12, R=.85)),
    ('vigne', 'a', lambda n, a: E.vigne(8, n, a)), ('vigne', 'b', lambda n, a: E.vigne(19, n, a, H=1.2, n=22)),
]


# ------------------------------------------------------------------ imposteurs : le niveau proche photographié de face et de profil
def mat_photo(nom, chemin, alpha, relief):
    m = bpy.data.materials.new(nom)
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    o, e, t, c, s, mu = (N('ShaderNode' + x) for x in ('OutputMaterial', 'Emission', 'TexImage', 'VertexColor', 'SeparateColor', 'VectorMath'))
    t.image = bpy.data.images.load(chemin, check_existing=True)
    t.image.alpha_mode = 'CHANNEL_PACKED'
    c.layer_name = 'vent'
    mu.operation = 'SCALE'
    L(c.outputs['Color'], s.inputs[0])
    L(t.outputs['Color'], mu.inputs[0])
    pw = N('ShaderNodeMath')  # occlusion appuyée sur les feuillus : de loin, le relief du houppier ne vient que de la photo
    pw.operation = 'POWER'
    pw.inputs[1].default_value = relief
    L(s.outputs[2], pw.inputs[0])
    L(pw.outputs[0], mu.inputs['Scale'])
    L(mu.outputs[0], e.inputs['Color'])
    fin = e.outputs[0]
    if alpha:
        tr, mx, g = N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader'), N('ShaderNodeMath')
        g.operation = 'GREATER_THAN'
        g.inputs[1].default_value = .36
        L(t.outputs['Alpha'], g.inputs[0])
        L(g.outputs[0], mx.inputs[0])
        L(tr.outputs[0], mx.inputs[1])
        L(fin, mx.inputs[2])
        fin = mx.outputs[0]
    L(fin, o.inputs['Surface'])
    return m


def photographier(modeles, taille):
    S = bpy.context.scene
    for o in list(S.objects):
        bpy.data.objects.remove(o)
    COL, BORD = 8, .012
    mats = {a: mat_photo(a, os.path.join(TR, a + '.webp'), a != 'ecorces', 1.6 if a in ('feuillus', 'sol', 'divers') else .75) for a in ('coniferes', 'feuillus', 'sol', 'divers', 'ecorces')}
    cases, L = {}, []
    for i, (nom, prims, petit) in enumerate(modeles):
        P = np.concatenate([np.array(t.p) for _, t in prims if len(t)])
        L.append((np.quantile(P[:, 1], .9995) * 1.01, np.quantile(np.abs(P[:, [0, 2]]), .999) * 1.02, .52 if petit else 1))

    def ranger(e):
        """Étagères : hauteur e pour un arbre, moitié pour un petit ; rend les cases, ou None si l'image déborde."""
        pos, x, y, rang = {}, 0, 0, None
        for i in sorted(range(len(L)), key=lambda i: (-L[i][2], i)):
            h, l, p = L[i]
            k = min(e * p / h, e * 1.25 * p / (2 * l))
            for vue in range(2):
                w = 2 * l * k + 2 * BORD
                if rang != p or x + w > COL:
                    y, x, rang = y + e * p + 2 * BORD, 0, p
                pos[i, vue] = (x + w / 2, y - BORD, k)
                x += w
        return pos if y <= COL else None
    e = 1.6
    while not (pos := ranger(e)):
        e *= .985
    print('imposteurs : hauteur', round(e / COL * taille), 'px')
    for i, (nom, prims, _) in enumerate(modeles):
        h, l, _ = L[i]
        for vue in range(2):
            cx, cy, k = pos[i, vue]
            cx, cy = cx - COL / 2, COL / 2 - cy
            for m, t in prims:
                if not len(t):
                    continue
                p = np.array(t.p)
                p[:, 1] = np.maximum(p[:, 1], 0)
                q = p if vue == 0 else np.stack([-p[:, 2], p[:, 1], p[:, 0]], 1)
                me = bpy.data.meshes.new(nom)
                me.from_pydata((q * k + [cx, cy, 0]).tolist(), [], np.array(t.i).reshape(-1, 3).tolist())
                u, vc = me.uv_layers.new(name='UVMap'), me.color_attributes.new('vent', 'FLOAT_COLOR', 'POINT')
                li = np.empty(len(me.loops), np.int32)
                me.loops.foreach_get('vertex_index', li)
                uv = np.array(t.t, np.float32)[li]
                uv[:, 1] = 1 - uv[:, 1]
                u.data.foreach_set('uv', uv.ravel())
                vc.data.foreach_set('color', np.concatenate([np.array(t.c, np.float32), np.ones((len(p), 1), np.float32)], 1).ravel())
                me.materials.append(mats[m])
                S.collection.objects.link(bpy.data.objects.new(nom, me))
            x0, y1 = (cx + COL / 2) / COL, (COL / 2 - cy) / COL
            cases[(nom, vue)] = (x0 - l * k / COL, x0 + l * k / COL, y1 - h * k / COL, y1, l, h)
    cam = bpy.data.cameras.new('c')
    cam.type, cam.ortho_scale, cam.clip_end = 'ORTHO', COL, 100
    oc = bpy.data.objects.new('c', cam)
    oc.location = (0, 0, 40)
    S.collection.objects.link(oc)
    S.camera = oc
    r = S.render
    r.engine, r.film_transparent, r.resolution_x, r.resolution_y = 'CYCLES', True, taille, taille
    r.threads_mode, r.threads = 'FIXED', 8
    cy = S.cycles
    cy.device, cy.samples, cy.use_denoising, cy.max_bounces, cy.transparent_max_bounces, cy.pixel_filter_type = 'CPU', 24, False, 0, 64, 'BOX'
    S.view_settings.view_transform = 'Standard'
    r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
    r.filepath = os.path.join(TR, 'lointains_brut.png')
    bpy.ops.render.render(write_still=True)
    return cases


def imposteur(cases, nom):
    """Deux cartes croisées, chacune avec sa photo ; normales bombées pour garder un côté éclairé et un côté sombre."""
    t = Tampon()
    for vue in range(2):
        u0, u1, v0, v1, l, h = cases[(nom, vue)]
        for r in range(3):
            for k in range(3):
                a, y = k - 1, r / 2
                p = V(a * l, y * h, 0) if vue == 0 else V(0, y * h, -a * l)
                n = V(a, .3 + .5 * y, 0) if vue == 0 else V(0, .3 + .5 * y, -a)
                t.pt(p, norme(n), (u0 + (u1 - u0) * k / 2, v1 + (v0 - v1) * y), (.35 * y, .5, round(.45 + .5 * y ** .8, 3)))
        for r in range(2):
            for k in range(2):
                i = vue * 9 + r * 3 + k
                t.tri(i, i + 1, i + 4, i, i + 4, i + 3)
    return t


def principal():
    os.makedirs(SORTIE, exist_ok=True)
    fichiers, man, photos = {}, [], []
    ch = lambda n: os.path.join(TR, n + '.webp')
    for a in ('coniferes', 'feuillus', 'sol', 'divers'):
        fichiers[a] = g = Glb()
        g.materiau('feuillage_' + a, ch(a), None, .36)
        if a != 'sol':
            g.materiau('ecorces', ch('ecorces') if a == 'coniferes' else None)  # une seule copie : la vue prend celle de coniferes.glb

    def noter(ess, var, fich, genre, niveaux):
        nom = f'{ess}_{var}'
        for niv, prims in niveaux.items():
            fichiers[fich].noeud(f'{nom}_{niv}', prims)
        P = np.concatenate([np.array(t.p) for _, t in niveaux['proche'] if len(t)])
        e = dict(nom=nom, essence=ess, variante=var, genre=genre, fichier=fich + '.glb', noeuds={n: f'{nom}_{n}' for n in niveaux}, hauteur=round(float(P[:, 1].max() - max(0, P[:, 1].min())), 2),
                 rayon=round(float(np.quantile(np.hypot(P[:, 0], P[:, 2]), .98)), 2), triangles={n: sum(len(t) for _, t in p) for n, p in niveaux.items()}, distances=dict(DIST[genre]), milieu=MILIEU[ess])
        if ess in ('lierre', 'falaise'):
            e.update(accroche='haut', hauteur=round(float(-P[:, 1].min()), 2))
        man.append(e)
        print(nom, e['triangles'], e['hauteur'], e['rayon'], flush=True)

    for ess, var, fich, fab, graine, kw in ARBRES:
        niv = {}
        for i, n in enumerate(('proche', 'moyen')):
            b, f = fab(graine, i, ATL[fich], ECO, **kw)
            niv[n] = [('feuillage_' + fich, f), ('ecorces', b)]
        noter(ess, var, fich, 'jeune' if var == 'jeune' else 'arbre', niv)
        photos.append((f'{ess}_{var}', [(fich, niv['proche'][0][1]), ('ecorces', niv['proche'][1][1])], var == 'jeune'))
    for ess, var, genre, fab in BAS:
        niv = {n: [('feuillage_sol', fab(i))] for i, n in enumerate(('proche', 'moyen'))}
        noter(ess, var, 'sol', genre, niv)
        if genre == 'buisson':
            photos.append((f'{ess}_{var}', [('sol', niv['proche'][0][1])], True))
    for ess, var, fab in LANDES:
        niv = {n: [('feuillage_divers', fab(i, ATL['divers'])[1])] for i, n in enumerate(('proche', 'moyen'))}
        noter(ess, var, 'divers', 'buisson', niv)
        photos.append((f'{ess}_{var}', [('divers', niv['proche'][0][1])], True))
    cases = photographier(photos, T_IMP)
    # Pillow est absent de Blender : la finition (couleur étalée sous le vide, WebP) passe par le Python du système
    subprocess.run(['/usr/bin/python3', '-I', os.path.join(ICI, 'atlas.py'), 'lointains'], check=True)
    fichiers['lointains'] = g = Glb()
    g.materiau('feuillage_lointains', ch('lointains'), None, .5)
    for e in man:
        if (e['nom'], 0) in cases:
            t = imposteur(cases, e['nom'])
            e['noeuds']['loin'], e['triangles']['loin'], e['fichier_loin'] = e['nom'] + '_loin', len(t), 'lointains.glb'
            g.noeud(e['noeuds']['loin'], [('feuillage_lointains', t)])
        else:
            e['distances'].pop('loin', None)
    for n, g in fichiers.items():
        g.ecrire(os.path.join(SORTIE, n + '.glb'))
        print(n + '.glb', os.path.getsize(os.path.join(SORTIE, n + '.glb')) // 1000, 'ko')
    json.dump({'version': 1, 'repere': 'mètres, Y en haut, origine au pied ; accroche = haut : origine au point d’attache, face vers +Z',
               'couleur_sommet': 'COLOR_0 : r = souplesse au vent, v = phase, b = occlusion. Ce n’est pas une teinte.',
               'opacite': 'alpha test à 0,36 pour coniferes, feuillus et sol (alpha = 0,72 × couverture), 0,5 pour lointains : la densité tient à tous les niveaux de mip', 'modeles': man},
              open(os.path.join(SORTIE, 'manifeste.json'), 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    principal()
