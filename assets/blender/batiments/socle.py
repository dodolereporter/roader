"""Socle des bâtiments : matières en couches, usure, occlusion par sommet, trois niveaux de détail et GLB compact.

Même format que l'habillage (../habillage/socle.py), dont la cuisson et l'export sont repris : un objet = un maillage, UNE matière commune, tout est porté par les sommets.
Repère Blender : X à droite, Y devant (face utile), Z en haut ; pivot au sol, au centre. Une pièce de façade (fenêtre, porte...) a son pivot en bas au milieu
du percement, y = 0 sur le nu extérieur du mur, y < 0 dans l'embrasure. Dans le jeu : x, y = Z, z = Y.
Nœuds : <cle>_l0, _l1, _l2. Attributs : POSITION (16 bits), NORMAL (8 bits), TEXCOORD_0 (en carreaux), COLOR_0 (teinte, racine du linéaire),
  _MATIERE (couche, rugosité, métal, lueur), _USURE (occlusion, genre d'usure, part teintée, souplesse).
Genres d'usure : 0 rien, 1 métal (rouille), 2 bois (grisaille), 3 maçonnerie (salissures, mousse), 4 toile et gomme.
"""
import json
import os
import struct
import sys
import traceback

ICI = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(ICI), 'catalogue')); sys.path.insert(0, ICI)
import base
base.construit = lambda *a: None
from formes import *
from mathutils.bvhtree import BVHTree
ICI = os.path.dirname(os.path.abspath(__file__))  # le catalogue a son propre ICI

DOSSIER_H = os.path.join(ICI, 'export')  # sources : compacter.mjs en tire les .bin servis au jeu
TRAVAIL = os.environ.get('ROADER_TRAVAIL', os.path.expanduser('~/.cache/roader-travail/batiments'))
FICHES_TS = os.path.join(RACINE, 'packages', 'world', 'src', 'batiments', 'fiches.json')
GARAGE = os.path.join(SORTIE, 'garage')
COUCHES = ['enduit', 'moellons', 'pierre', 'tuiles', 'ardoise', 'tole', 'bardage', 'planches', 'beton', 'brique', 'terre', 'carrelage', 'gravier', 'patine', 'rouille', 'chene', 'grain', 'ecriteaux', 'etal']
_AFF = os.path.join(ICI, 'ecriteaux.json'); AFF = json.load(open(_AFF)) if os.path.exists(_AFF) else {}

# nom : (teinte, métal, rugosité, couche, carreau en mètres, genre d'usure[, lueur])
H = {
    'acier_n': ('#3b3f41', .5, .6, 'patine', .8, 1), 'acier_g': ('#8b8f8e', .6, .55, 'patine', .8, 1), 'galva': ('#a3a8a8', .7, .5, 'patine', .9, 1), 'rouille': ('#7d4a30', .2, .95, 'rouille', .8, 0), 'fonte': ('#45413d', .5, .75, 'rouille', .5, 1),
    'peint_j': ('#d09a22', 0, .5, 'patine', .8, 1), 'peint_r': ('#9c3226', 0, .5, 'patine', .8, 1), 'peint_b': ('#2f5a74', 0, .5, 'patine', .8, 1), 'peint_v': ('#2f5d4f', 0, .55, 'patine', .8, 1), 'peint_c': ('#ddd2ba', 0, .55, 'patine', .8, 1), 'peint_g': ('#828985', 0, .55, 'patine', .8, 1), 'peint_x': ('#c9c4b8', 0, .5, 'patine', .8, 1), 'peint_n': ('#24272a', 0, .5, 'patine', .8, 1),
    'caisse_t': ('#c9c4b8', 0, .42, 'patine', .9, 1), 'tole_t': ('#a9aca8', .35, .6, 'patine', 1.1, 1), 'tole_g': ('#9da3a3', .6, .5, 'patine', 1.1, 1), 'chrome_v': ('#a7a9a8', .8, .35, 'patine', .5, 1), 'alu_v': ('#9a9c9b', .7, .5, 'patine', .5, 1),
    'beton': ('#a29d92', 0, .95, 'beton', 2.4, 3), 'beton_c': ('#b9b3a5', 0, .95, 'beton', 2.4, 3), 'pierre_t': ('#c0b194', 0, .95, 'enduit', 1.8, 3), 'moellon': ('#a89a82', 0, 1, 'moellons', 2.2, 3), 'brique': ('#a65f42', 0, .95, 'brique', 1.6, 3), 'enduit_t': ('#d9cdb4', 0, .95, 'enduit', 2.4, 3), 'platre': ('#ddd6c6', 0, .95, 'enduit', 2.6, 0),
    'bois_g': ('#8a7a66', 0, .95, 'planches', 1.2, 2), 'bois_n': ('#5d4a39', 0, .95, 'planches', 1.2, 2), 'chene_h': ('#9c7448', 0, .8, 'chene', .9, 2), 'bois_t': ('#d8cfba', 0, .65, 'chene', .8, 2), 'bois_b': ('#e6dfcf', 0, .6, 'chene', .8, 2), 'bois_f': ('#4a3526', 0, .8, 'chene', .8, 2), 'cp': ('#b08a5b', 0, .85, 'chene', 1.2, 2),
    'gomme': ('#222223', 0, .92, 'grain', .25, 4), 'noir': ('#1c1d1f', 0, .7, 'grain', .3, 4), 'siege': ('#4a3a30', 0, .85, 'grain', .2, 4), 'siege_r': ('#7a3326', 0, .8, 'grain', .2, 4), 'garni': ('#6b6558', 0, .85, 'grain', .3, 4), 'lino': ('#7d7566', 0, .7, 'grain', .6, 0),
    'vitre': ('#1a2224', .1, .07, None, 1, 0), 'vitre_s': ('#3a413f', 0, .35, 'grain', .8, 0), 'opt': ('#c9c6b8', .2, .2, None, 1, 0), 'feu_r': ('#7a1d15', 0, .25, None, 1, 0), 'feu_o': ('#b8641b', 0, .25, None, 1, 0), 'lueur': ('#ffd9a0', 0, .4, None, 1, 0, 1), 'papier': ('#e5ddc8', 0, .9, 'grain', .5, 0), 'corde': ('#a08a62', 0, .97, 'grain', .1, 4), 'terre_t': ('#6d5a44', 0, 1, 'terre', 1.6, 0),
    'feuille_s': ('#3a5426', 0, .95, 'terre', 1.3, 0), 'feuille_m': ('#4c6630', 0, .8, None, 1, 0), 'feuille_c': ('#6f8a42', 0, .8, None, 1, 0), 'fruit': ('#b8382a', 0, .45, None, 1, 0), 'chou': ('#7f9a6c', 0, .8, 'grain', .3, 0), 'paille': ('#b59a5c', 0, .97, 'grain', .2, 4),
    'cuivre': ('#6f9a88', .25, .6, 'patine', .9, 1), 'chaux': ('#e8e2d3', 0, .92, 'enduit', 2.4, 3), 'ardoise_e': ('#5b5f63', 0, .8, 'ardoise', 2.0, 3),
    'tuile': ('#a9583a', 0, .9, 'tuiles', 2.0, 3), 'terre_cuite': ('#a5583c', 0, .9, 'enduit', .8, 3), 'zinc': ('#8f9696', .75, .45, 'patine', .9, 1),
    'ecriteau': ('#ffffff', 0, .7, 'ecriteaux', 0, 1),
}
for _n, _d in H.items(): outils2.MATS[_n] = (_d[0], _d[1], _d[2], {})
base.BOIS |= {'bois_g', 'bois_n', 'chene_h', 'bois_t', 'bois_b', 'bois_f'}
base.IMP.update(AFF)
_ANG = {}
LOT, ECHECS = [], []


class Decor(Objet):
    """Élément de bâtiment. `mural` : pièce de façade, adossée à y = 0 ; `reduit` : parts gardées aux niveaux 1 et 2."""

    def __init__(self, cle, label, teinte=(), **f): super().__init__(cle); self.info, self.t = dict(label=label, **f), set(teinte)

    def profil(self, a, b, l, h, m='acier_g', sec='I', ep=.012):
        """Poutrelle de a à b ; largeur l, hauteur h, section I, L, U, T ou O (tube carré)."""
        a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat('X', 'Z').to_matrix().to_4x4(); L = d.length
        with self.en(T(*((a + b) / 2)), q):
            if sec == 'O': self.boite((L, l, h), (0, 0, 0), m, .004, 1, 0)
            elif sec == 'I': self.boite((L, l, ep), (0, 0, h / 2 - ep / 2), m, 0, 1, 0); self.boite((L, l, ep), (0, 0, -h / 2 + ep / 2), m, 0, 1, 0); self.boite((L, ep, h - 2 * ep), (0, 0, 0), m, 0, 1, 0)
            elif sec == 'U': self.boite((L, l, ep), (0, 0, h / 2 - ep / 2), m, 0, 1, 0); self.boite((L, l, ep), (0, 0, -h / 2 + ep / 2), m, 0, 1, 0); self.boite((L, ep, h - 2 * ep), (0, -l / 2 + ep / 2, 0), m, 0, 1, 0)
            else: self.boite((L, l, ep), (0, 0, -h / 2 + ep / 2), m, 0, 1, 0); self.boite((L, ep, h - ep), (0, -l / 2 + ep / 2 if sec == 'L' else 0, ep / 2), m, 0, 1, 0)

    def planche_(self, a, b, l, e, m='bois_g', jeu=.004):
        a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat('X', 'Z').to_matrix().to_4x4(); r = self.rnd
        with self.en(T(*((a + b) / 2)), q, R('X', r.uniform(-1.2, 1.2))): self.boite((d.length + r.uniform(-jeu, jeu), l * r.uniform(.965, 1), e), (0, 0, 0), m, min(.005, e * .2), 1, 0)

    def ondule(self, w, h, M_, m='tole_t', pas=.10, amp=.017, nv=1, trap=False, froisse=0.):
        """Tôle ondulée w (x) × h (z), deux faces, vraie ondulation ; axe Y = normale."""
        n = max(2, round(w / pas)); k = 4 if not trap else 4; nu = n * k; g = self.rnd; o = g.random() * 90
        prof = [0, 1, 0, -1] if not trap else [-1, 1, 1, -1]; sx = [0, .25, .5, .75] if not trap else [0, .18, .5, .68]
        X = [(-w / 2 + (i // k + sx[i % k]) * w / n) for i in range(nu)] + [w / 2]; Y = [amp * prof[i % k] for i in range(nu)] + [amp * prof[0]]
        with self.en(M_):
            P = [];
            for j in range(nv + 1):
                z = h * j / nv
                for i in range(nu + 1): P.append((X[i], Y[i] + (froisse * noise.noise(Vector((X[i] * 1.3 + o, z * 1.3, o))) if froisse else 0), z + (froisse * .4 * noise.noise(Vector((X[i] * 2 + o, 7, z))) if froisse else 0)))
            q = lambda i, j: j * (nu + 1) + i; F = [[q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)] for j in range(nv) for i in range(nu)]; nb = len(P); e = .003
            U = [[(P[a][0], P[a][2]) for a in f] for f in F]
            self.brut(P + [(x, y - e, z) for x, y, z in P], F + [[a + nb for a in f[::-1]] for f in F], m, U + [u[::-1] for u in U])

    def caillou(self, r, c, m='beton', ech=(1, 1, 1), seg=10):
        o = self.rnd.random() * 90; self.boule(r, c, m, seg, max(5, seg * 2 // 3), ech, lambda v: v * (.80 + .42 * noise.noise(v * 1.3 + Vector((o, o, o)))))

    def tas(self, r, h, m, c=(0, 0, 0), n=26, rang=9, bosse=.35, ech=(1, 1), p=1.6):
        o = self.rnd.random() * 50
        def f(u, v):
            a = 2 * pi * u; q = 1 - v; b = noise.noise(Vector((cos(a) * 1.4 * q + o, sin(a) * 1.4 * q, o))) + .5 * noise.noise(Vector((cos(a) * 3.6 * q, sin(a) * 3.6 * q + o, o)))
            R_ = r * q * (1 + .22 * noise.noise(Vector((cos(a) * 1.1 + o, sin(a) * 1.1, 3))))
            return (c[0] + R_ * cos(a) * ech[0], c[1] + R_ * sin(a) * ech[1], c[2] + max(-.06, h * ((1 - q ** p) * (1 + bosse * b)) - .06))
        self.nappe(f, n, rang, m)

    def pneu(self, M_, r=.33, l=.19, m='gomme', jante=None, seg=20):
        """Pneu couché (axe Z), posé à z = 0."""
        ri = r * .60
        with self.en(M_):
            self.tour([(ri, .03), (r * .72, .004), (r * .92, .0), (r, .035), (r, l - .035), (r * .92, l), (r * .72, l - .004), (ri, l - .03), (r * .82, l * .55), (r * .82, l * .45), (ri, .03)], m, seg)
            if seg >= 18:
                for i in range(seg): 
                    with self.en(R('Z', 360 * (i + .5) / seg), T(r - .002, 0, l * .5), R('X', 20 if i % 2 else -20)): self.boite((.014, r * .16, l * .74), (0, 0, 0), m, 0)
            if jante: self.tour([(ri + .008, .035), (ri - .02, .05), (ri - .035, l * .45), (ri * .55, l * .52), (ri * .40, l * .66), (ri * .22, l * .66), (0, l * .5)], jante, max(12, seg * 3 // 4))

    def jante(self, M_, r=.20, l=.16, m='acier_g', seg=16):
        with self.en(M_): self.tour([(r * .93, .0), (r, .006), (r * .92, .03), (r * .86, l * .5), (r * .92, l - .03), (r, l - .006), (r * .93, l), (r * .84, l * .62), (r * .55, l * .72), (r * .42, l * .60), (r * .16, l * .60), (0, l * .5)], m, seg)

    def ecrit(self, rect, w, h, M_, m='ecriteau'):
        """Panneau imprimé vertical, lisible depuis +Y : la toile est décollée de 22 mm de son support (moins d'un centimètre scintillerait de loin), fondu dans le même objet."""
        with self.en(M_): self.nappe(lambda u, v: (w * (.5 - u), .016, h * v), 1, 1, m, rect)


def decor(cle, label, **k):
    def deco(fn):
        if os.environ.get('ROADER_SEUL') and cle not in os.environ['ROADER_SEUL'].split(','): return fn
        o = Decor(cle, label, **k)
        try: fn(o); LOT.append(o)
        except Exception: ECHECS.append(cle); traceback.print_exc()
        return fn
    return deco


# ------------------------------------------------------------------ emprunts aux véhicules du projet
_VUS = {}
PLAN_MAT = {'peinture': 'caisse_t', 'peinture_toit': 'caisse_t', 'caoutchouc': 'gomme', 'verre': 'vitre_s', 'chrome': 'chrome_v', 'acier': 'acier_n', 'alu': 'alu_v', 'fonte': 'fonte', 'jante': 'acier_g', 'optique': 'opt', 'feu_rouge': 'feu_r', 'feu_orange': 'feu_o', 'velours': 'siege_r', 'tissu': 'siege', 'habitacle': 'garni', 'habitacle_clair': 'garni', 'bois': 'bois_g', 'bois_clair': 'bois_g', 'laiton': 'rouille', 'rouille': 'rouille', 'recul': 'opt', 'email': 'peint_c', 'creme': 'peint_c', 'orange': 'rouille', 'vert': 'peint_v', 'bleu': 'peint_b', 'ocre': 'peint_j'}


def lire_garage(fichier):
    """Pièces d'un GLB du garage : {nom: (sommets, faces, noms de matière par face, pivot)}, en mètres, repère Blender."""
    if fichier in _VUS: return _VUS[fichier]
    ch = os.path.normpath(os.path.join(GARAGE, fichier))
    if not os.path.exists(ch): return None
    av = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=ch); R_ = {}
    for ob in [o for o in bpy.data.objects if o not in av]:
        if ob.type == 'MESH': R_[ob.name.split('.')[0]] = ob
    _VUS[fichier] = R_; return R_


def emprunte(o, fichier, noms, M_=None, part=1., f=None, plan=None, sauf=()):
    """Verse des pièces du garage dans `o`. `part` : proportion de triangles gardée ; `f` : déformation d'un point ; `sauf` : matières retirées."""
    G = lire_garage(fichier)
    if not G: raise SystemExit(f'véhicule absent : {fichier}')
    pm = PLAN_MAT | (plan or {})
    for n in noms:
        ob = G.get(n)
        if ob is None: print('   absent', fichier, n); continue
        me = ob.data.copy(); q = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(q); q.matrix_world = ob.matrix_world.copy()
        bm = bmesh.new(); bm.from_mesh(me)
        jet = [x for x in bm.faces if me.materials[x.material_index].name.split('.')[0] in sauf]
        if jet: bmesh.ops.delete(bm, geom=jet, context='FACES')
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0006); bm.to_mesh(me); bm.free()
        if part < 1: d = q.modifiers.new('d', 'DECIMATE'); d.ratio = part; d.use_collapse_triangulate = True
        e = q.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); W = ob.matrix_world
        V_ = [W @ v.co for v in e.vertices]; V_ = [f(v) for v in V_] if f else V_; F = [list(p.vertices) for p in e.polygons]; ms = [pm.get(me.materials[p.material_index].name.split('.')[0], 'noir') for p in e.polygons]
        with o.en(M_ or Matrix()):
            if F: o.brut(V_, F, ms)
        bpy.data.objects.remove(q)


def pivot_garage(fichier, n): return lire_garage(fichier)[n].matrix_world.translation.copy()


# ------------------------------------------------------------------ cuisson et export
def _directions(n):
    out = []
    for i in range(n): u = (i + .5) / n; r = math.sqrt(u); a = i * 2.399963; out.append((r * cos(a), r * sin(a), math.sqrt(1 - u)))
    return out


def _cuit(ob, o, ndir, arbre, portee):
    """Sommets uniques et leurs attributs, occlusion comprise."""
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); nl = len(me.loops)
    P = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); vi = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
    N = np.zeros(nl * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3); U = np.zeros(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 2)
    T_ = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T_); mi = np.zeros(nl, np.int32)
    for p in me.polygons: mi[p.loop_start:p.loop_start + p.loop_total] = p.material_index
    noms = [m.name.split('.')[0] for m in me.materials]; A = np.zeros((nl, 12), np.uint8)
    for k, n in enumerate(noms):
        d = H[n]; s = mi == k; c = np.sqrt(np.array(lin(d[0])[:3])) * 255; A[s, 0:3] = np.round(c); A[s, 3] = 255; cote = d[4] or 1
        A[s, 4:8] = (COUCHES.index(d[3]) if d[3] else 255, round(d[2] * 255), round(d[1] * 255), (d[6] if len(d) > 6 else 0)); A[s, 9] = d[5]; A[s, 10] = 255 if n in o.t else 0
        if d[3] == 'ecriteaux': U[s, 1] = 1 - U[s, 1]
        else: U[s] /= cote
    X = P[vi]; clef = np.concatenate([np.round(X * 5000).astype(np.int32), np.round(N * 60).astype(np.int32), np.round(U * 2048).astype(np.int32), A[:, :12].astype(np.int32)], 1)
    _, prem, inv = np.unique(clef, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    X, N, U, A = X[prem], N[prem], U[prem], A[prem]; D = _directions(ndir); ao = np.ones(len(X)); vu = {}
    sol = not o.info.get('mural') and not o.info.get('suspendu'); mur = o.info.get('mural')
    for i in range(len(X)):
        k = (round(X[i][0] * 500), round(X[i][1] * 500), round(X[i][2] * 500), round(N[i][0] * 4), round(N[i][1] * 4), round(N[i][2] * 4))
        if k in vu: ao[i] = vu[k]; continue
        n = Vector(N[i]); n = n.normalized() if n.length > 0 else Vector((0, 0, 1)); q = n.to_track_quat('Z', 'Y'); p = Vector(X[i]) + n * .0025; s = 0
        for d in D:
            w = q @ Vector(d); t = arbre.ray_cast(p, w, portee)[3]; t = portee if t is None else t
            if sol and w.z < -1e-3: t = min(t, max(0, p.z) / -w.z)
            if mur and w.y < -1e-3: t = min(t, max(0, p.y) / -w.y)
            s += min(1, t / portee) ** .6
        ao[i] = vu[k] = s / ndir
    A[:, 8] = np.clip(np.round((ao * .94 + .06) ** 1.15 * 255), 0, 255)
    if o.info.get('souple'): z = X[:, 2]; A[:, 11] = np.clip(o.info['souple'](X) * 255, 0, 255)
    e.to_mesh_clear(); return X, N, U, A, inv[T_].astype(np.uint32)


def _reduit(ob, nom, ratio, mini):
    """Niveau allégé : les plus petits morceaux partent d'abord (vis, barreaux), le reste est simplifié pour tenir la part demandée."""
    me = ob.data.copy(); me.name = nom; o2 = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o2); o2.matrix_world = ob.matrix_world
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); total = sum(len(f.verts) - 2 for f in bm.faces); but = max(12, total * ratio); vu = set(); L = []
    for v in bm.verts:
        if v.index in vu: continue
        pile, il = [v], []; vu.add(v.index)
        while pile:
            w = pile.pop(); il.append(w)
            for e in w.link_edges:
                z = e.other_vert(w)
                if z.index not in vu: vu.add(z.index); pile.append(z)
        c = sorted(max(w.co[i] for w in il) - min(w.co[i] for w in il) for i in range(3)); n = sum(len(f.verts) - 2 for f in {f for w in il for f in w.link_faces}); L.append((c[2] * (c[1] + .02), math.hypot(*c), n, il))
    L.sort(key=lambda q: q[0]); reste, mort = total, []
    aire = sum(q[0] for q in L); perdu = 0
    for a, d, n, il in L:
        if d < mini or (reste > but * 1.5 and perdu + a < aire * (.04 if ratio > .3 else .12)): mort += il; reste -= n; perdu += a
    if len(mort) < len(bm.verts): bmesh.ops.delete(bm, geom=mort, context='VERTS')
    else: reste = total
    bm.to_mesh(me); bm.free()
    if reste > but: m = o2.modifiers.new('d', 'DECIMATE'); m.ratio = but / reste; m.use_collapse_triangulate = True
    return o2


class _Glb:
    def __init__(self): self.b, self.v, self.a, self.m, self.n = bytearray(), [], [], [], []

    def vue(self, d, pas=None, cible=34962):
        while len(self.b) % 4: self.b += b'\0'
        self.v.append({'buffer': 0, 'byteOffset': len(self.b), 'byteLength': len(d), 'target': cible, **({'byteStride': pas} if pas else {})}); self.b += d; return len(self.v) - 1

    def acc(self, d, ct, typ, n, pas=None, norm=False, cible=34962, **k): self.a.append({'bufferView': self.vue(d, pas, cible), 'componentType': ct, 'count': n, 'type': typ, **({'normalized': True} if norm else {}), **k}); return len(self.a) - 1

    def maille(self, nom, X, N, U, A, I):
        # glTF : x, z, -y ; positions en 16 bits, échelle portée par le nœud
        n = len(X); G = np.stack([X[:, 0], X[:, 2], -X[:, 1]], 1); M = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1); k = float(np.abs(G).max()) or 1; q = np.zeros((n, 4), np.int16); q[:, :3] = np.round(G / k * 32767); w = np.zeros((n, 4), np.int8); w[:, :3] = np.round(M * 127)
        pr = {'attributes': {'POSITION': self.acc(q.tobytes(), 5122, 'VEC3', n, 8, True, min=[int(v) for v in q[:, :3].min(0)], max=[int(v) for v in q[:, :3].max(0)]), 'NORMAL': self.acc(w.tobytes(), 5120, 'VEC3', n, 4, True), 'TEXCOORD_0': self.acc(U.astype(np.float32).tobytes(), 5126, 'VEC2', n),
              'COLOR_0': self.acc(A[:, 0:4].tobytes(), 5121, 'VEC4', n, 4, True), '_MATIERE': self.acc(A[:, 4:8].tobytes(), 5121, 'VEC4', n, 4), '_USURE': self.acc(A[:, 8:12].tobytes(), 5121, 'VEC4', n, 4)},
              'indices': self.acc((I.astype(np.uint16) if n < 65536 else I).tobytes(), 5123 if n < 65536 else 5125, 'SCALAR', len(I), cible=34963), 'material': 0}
        self.m.append({'name': nom, 'primitives': [pr]}); self.n.append({'name': nom, 'mesh': len(self.m) - 1, 'scale': [k] * 3})

    def ecrit(self, ch):
        while len(self.b) % 4: self.b += b'\0'
        j = {'asset': {'version': '2.0', 'generator': 'ROADER batiments'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(self.n)))}], 'nodes': self.n, 'meshes': self.m, 'materials': [{'name': 'batiment', 'pbrMetallicRoughness': {'metallicFactor': 0}}], 'accessors': self.a, 'bufferViews': self.v, 'buffers': [{'byteLength': len(self.b)}]}
        s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
        with open(ch, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(self.b)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(self.b), b'BIN\0') + self.b)


def _borne(o, diag, maxi=9000):
    """Un tas répète des centaines de petites pièces : même tout près, il ne vaut pas plus qu'une épave."""
    ob = o.objet()
    if not o.nom.startswith(('tas_', 'pile_')): return ob
    ob.data.calc_loop_triangles(); n = len(ob.data.loop_triangles)
    if n <= maxi: return ob
    ob.data.set_sharp_from_angle(angle=math.radians(40)); r = _reduit(ob, o.nom + '_borne', maxi / n, diag * .004); bpy.data.objects.remove(ob); return r


def exporte_lot(famille, titre):
    """GLB de la famille, puis fusion de ses fiches dans le manifeste du client et dans celui des plans (packages/world/src/batiments/fiches.json)."""
    if ECHECS: print('ECHECS, objets laissés de côté :', ECHECS, flush=True)
    os.makedirs(DOSSIER_H, exist_ok=True); g = _Glb(); F = {}
    for o in LOT:
        lo, hi = o.bornes(); dim = [float(hi[i] - lo[i]) for i in range(3)]; diag = math.dist(lo, hi); ob = _borne(o, diag); r1, r2 = o.info.get('reduit', (.34, .08)); tri = []; ob.data.set_sharp_from_angle(angle=math.radians(40))
        bv = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get()); obs = [ob, _reduit(ob, o.nom + '_l1', r1, diag * .012), _reduit(ob, o.nom + '_l2', r2, diag * .05)]
        for k, x in enumerate(obs):
            w = x.modifiers.new('normales', 'WEIGHTED_NORMAL'); w.keep_sharp = True; d = _cuit(x, o, (28, 16, 12)[k], bv, max(.12, min(.9, diag * .45))); g.maille(f'{o.nom}_l{k}', *d); tri.append(len(d[4]) // 3)
        f = {k: v for k, v in o.info.items() if k not in ('souple', 'reduit')}; F[o.nom] = dict(famille=famille, boite=[[round(float(v), 3) for v in (lo[0], lo[2], lo[1])], [round(float(v), 3) for v in (hi[0], hi[2], hi[1])]], triangles=tri, **f)
        for x in obs: bpy.data.objects.remove(x)
        print(f'  {o.nom:20s} {dim[0]:.2f} x {dim[1]:.2f} x {dim[2]:.2f}  {tri}', flush=True)
    if os.environ.get('ROADER_SEUL'): g.ecrit(os.path.join(TRAVAIL, famille + '-essai.glb')); return
    ch = os.path.join(DOSSIER_H, famille + '.glb'); g.ecrit(ch); mf = os.path.join(DOSSIER_H, 'manifeste.json'); M = json.load(open(mf)) if os.path.exists(mf) else {'version': 1, 'couches': COUCHES, 'familles': {}, 'objets': {}}
    M['couches'] = COUCHES; M['familles'][famille] = {'titre': titre, 'fichier': famille + '.glb', 'octets': os.path.getsize(ch), 'objets': len(F)}; M['objets'] = {k: v for k, v in M['objets'].items() if v['famille'] != famille} | F; json.dump(M, open(mf, 'w'), ensure_ascii=False, separators=(',', ':'))
    # le moteur de placement n'a besoin que des encombrements
    os.makedirs(os.path.dirname(FICHES_TS), exist_ok=True); json.dump({k: {'b': [*v['boite'][0], *v['boite'][1]], 'f': v['famille'], **({'p': v['pivot']} if v.get('pivot') else {}), **({'o': v['ouvre']} if v.get('ouvre') else {})} for k, v in sorted(M['objets'].items())}, open(FICHES_TS, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('ECRIT', famille, len(F), 'objets', os.path.getsize(ch) // 1024, 'Kio')


vide()
