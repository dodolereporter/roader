"""Boîte à outils du lot mobilier, personnages et décor.

Repère Blender : X à droite, Y devant, Z en haut, en mètres. Chaque `Piece` devient un nœud GLB unique.
Les UV sont en mètres (1 unité = 1 m), avec V dans le sens des côtes du velours et U dans le fil du bois.
"""
import math
import os
import random
from contextlib import contextmanager

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

RACINE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SORTIE = os.path.join(RACINE, 'apps', 'client', 'public', 'models')
pi, sin, cos = math.pi, math.sin, math.cos


def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def R(axe, deg): return Matrix.Rotation(math.radians(deg), 4, axe)
def S(x=1, y=1, z=1): return Matrix.Diagonal((x, y, z, 1))


# ------------------------------------------------------------------ matériaux
# nom : (couleur sRGB, métal, rugosité, options)
MATS = {
    'peinture': ('#1f5a4c', 0, .38), 'peinture_toit': ('#e8dcc0', 0, .42), 'apprêt': ('#8d8f8a', 0, .8), 'noir': ('#17181a', 0, .55),
    'plastique': ('#2a2c2e', 0, .6), 'habitacle': ('#23302c', 0, .75), 'habitacle_clair': ('#cdbf9f', 0, .8),
    'chrome': ('#d8dadb', 1, .16), 'acier': ('#83878a', 1, .45), 'alu': ('#c3c6c8', 1, .32), 'jante': ('#d79a2b', .1, .45),
    'caoutchouc': ('#1b1c1d', 0, .88), 'verre': ('#dcecec', 0, .05, {'alpha': .16}), 'optique': ('#f6f0dc', 0, .12, {'emit': .25}),
    'feu_rouge': ('#b3211b', 0, .25), 'feu_orange': ('#e8821e', 0, .25),
    'bois': ('#8a5a34', 0, .55, {'tex': 'bois'}), 'bois_clair': ('#d2a36b', 0, .5, {'tex': 'bois'}),
    'velours': ('#c8601d', 0, .92, {'tex': 'velours'}), 'tissu': ('#e6d9c0', 0, .95, {'tex': 'toile'}),
    'creme': ('#e9ddc2', 0, .5), 'vert': ('#1f5a4c', 0, .45), 'orange': ('#d9552b', 0, .5), 'ocre': ('#e0a030', 0, .5),
    'laiton': ('#c79a45', 1, .28), 'peau': ('#d9a07a', 0, .6), 'cheveux': ('#3a2a1e', 0, .85), 'haut': ('#c4562f', 0, .9, {'tex': 'toile'}),
    'bas': ('#33415c', 0, .9, {'tex': 'toile'}), 'chaussure_G': ('#f2f2ee', 0, .5), 'chaussure_D': ('#f2f2ee', 0, .5), 'chapeau': ('#1f4e5f', 0, .85),
    'feuille': ('#4d8a4b', 0, .6, {'deux': True}), 'fleur': ('#d9688f', 0, .7, {'deux': True}), 'papier': ('#efe4c8', 0, .9), 'email': ('#efe9da', 0, .18),
    'cadran': ('#1a1c1e', 0, .35), 'lampe': ('#ffc777', 0, .4, {'emit': 2.2}),
    # noms propres au décor : le client garde le matériau du GLB
    'rouille': ('#ffffff', .15, .9, {'tex': 'rouille'}), 'fonte': ('#5b514a', .55, .62, {'tex': 'grain'}), 'pierre': ('#b9ad97', 0, .92, {'tex': 'grain'}),
    'corde': ('#b8935c', 0, .95, {'tex': 'corde'}), 'terre': ('#4a3527', 0, 1), 'maille': ('#e6d9c0', 0, .95, {'tex': 'maille'}),
    'vitre_maison': ('#39505a', 0, .12), 'beton': ('#a7a39a', 0, .95, {'tex': 'grain'}), 'carton': ('#a98255', 0, .95), 'terre_cuite': ('#b9653f', 0, .85),
}


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c] + [1.0]


def _bruit(n, octaves, graine, sx=1, sy=1):
    """Bruit de valeur raccordable, entre 0 et 1."""
    r = np.random.default_rng(graine)
    out, amp, tot = np.zeros((n, n)), 1.0, 0
    for o in octaves:
        fx, fy = max(1, int(o * sx)), max(1, int(o * sy))
        g = r.random((fy, fx))
        x, y = np.arange(n) * fx / n, np.arange(n) * fy / n
        x0, y0 = x.astype(int), y.astype(int)
        u, v = x - x0, y - y0
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        a = g[y0 % fy][:, x0 % fx]; b = g[y0 % fy][:, (x0 + 1) % fx]
        c = g[(y0 + 1) % fy][:, x0 % fx]; d = g[(y0 + 1) % fy][:, (x0 + 1) % fx]
        out += amp * ((a * (1 - u) + b * u).T * (1 - v) + (c * (1 - u) + d * u).T * v).T
        tot += amp; amp *= .55
    return out / tot


def _motif(tex):
    """Rend (couleur 0..1 à multiplier, hauteur, côté du carreau en mètres, force du relief)."""
    n = 256
    y, x = np.mgrid[0:n, 0:n] / n
    if tex == 'velours':
        k = np.abs(np.sin(pi * x * 8)) ** .7
        b = _bruit(n, [16, 64], 3, 1, .5)
        return np.clip(.62 + .3 * k + .12 * (b - .5) * 2, 0, 1), k + .12 * b, .1, 5
    if tex == 'bois':
        v = _bruit(n, [3, 6], 5, 1.4, .34)
        f = _bruit(n, [48, 96], 6, 1, .05)
        veine = .5 + .5 * np.sin(2 * pi * (x * 11 + v * 2.6))
        return np.clip(.88 + .045 * veine + .12 * (f - .5) * 2, 0, 1).T, f.T, .4, .5
    if tex == 'toile':
        h = np.maximum(np.abs(np.sin(pi * x * 24)) * (np.sin(pi * y * 24) > 0), np.abs(np.sin(pi * y * 24)) * (np.sin(pi * x * 24) > 0))
        return .84 + .14 * h, h, .06, 2
    if tex == 'maille':
        u = (x * 8) % 1 - .5; w = (y * 8 + np.abs(u) * 1.1) % 1 - .5
        h = np.clip(1 - (np.abs(w) * 1.7) ** 2, 0, 1) * np.clip(1 - (np.abs(np.abs(u) - .25) * 3.2) ** 2, 0, 1)
        return .6 + .4 * h, h, .16, 9
    if tex == 'corde':
        h = np.abs(np.sin(pi * (x * 4 + y * 4)))
        return .6 + .4 * h, h, .06, 6
    if tex == 'grain':
        h = _bruit(n, [8, 32, 96], 9)
        return np.clip(.62 + .55 * h, 0, 1), h, .6, 3
    if tex == 'rouille':
        a, b = _bruit(n, [4, 9, 22, 60], 11), _bruit(n, [30, 90], 12)
        k = np.clip((a - .38) * 4, 0, 1)[..., None]
        c = np.array([.66, .36, .17]) * (1 - k) + np.array([.34, .17, .1]) * k
        return np.clip(c * (.75 + .5 * b[..., None]), 0, 1), a * .6 + b * .5, .8, 4
    raise KeyError(tex)


_img = {}


def _images(tex):
    if tex in _img: return _img[tex]
    c, h, cote, force = _motif(tex)
    n = h.shape[0]
    if c.ndim == 2: c = np.repeat(c[..., None], 3, 2)
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * force * .5
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * force * .5
    v = np.stack([-dx, -dy, np.ones_like(h)], -1)
    v = v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5
    out = []
    for nom, a, espace in ((tex, c, 'sRGB'), (tex + '_relief', v, 'Non-Color')):
        im = bpy.data.images.new(nom, n, n)
        im.colorspace_settings.name = espace
        im.pixels.foreach_set(np.concatenate([a, np.ones((n, n, 1))], -1).astype(np.float32).ravel())
        im.pack(); out.append(im)
    _img[tex] = (*out, cote)
    return _img[tex]


def mat(nom):
    if nom in bpy.data.materials: return bpy.data.materials[nom]
    coul, metal, rug, *o = MATS[nom]
    o = o[0] if o else {}
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    m.use_backface_culling = not o.get('deux', False)
    nt, c = m.node_tree, lin(coul)
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = c
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rug
    m.diffuse_color = c
    if 'alpha' in o:
        b.inputs['Alpha'].default_value = o['alpha']
        m.surface_render_method = 'BLENDED'
    if 'emit' in o:
        b.inputs['Emission Color'].default_value = c
        b.inputs['Emission Strength'].default_value = o['emit']
    if 'tex' in o:
        coulim, relief, cote = _images(o['tex'])
        uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / cote, 1 / cote, 1)
        nt.links.new(uv.outputs[0], mp.inputs['Vector'])
        a = nt.nodes.new('ShaderNodeTexImage'); a.image = coulim
        r = nt.nodes.new('ShaderNodeTexImage'); r.image = relief
        for t in (a, r): nt.links.new(mp.outputs[0], t.inputs[0])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
        mx.inputs[0].default_value = 1
        nt.links.new(a.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = c
        nt.links.new(mx.outputs[2], b.inputs['Base Color'])
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(r.outputs[0], nm.inputs['Color'])
        nt.links.new(nm.outputs[0], b.inputs['Normal'])
    return m


# ------------------------------------------------------------------ pièces
class Piece:
    """Accumule des primitives, puis devient un maillage unique aux normales pondérées."""

    def __init__(self, nom, teinte=None, **extras):
        self.nom, self.teinte, self.extras = nom, teinte, extras
        self.v, self.f, self.mi, self.uv, self.mats = [], [], [], [], []
        self.m = Matrix()

    @contextmanager
    def en(self, *ms):
        av = self.m
        for k in ms: self.m = self.m @ k
        yield self
        self.m = av

    def _mi(self, nom):
        if nom not in self.mats: self.mats.append(nom)
        return self.mats.index(nom)

    def brut(self, verts, faces, m, uvs=None):
        """Faces orientées vers l'extérieur (sens direct). `m` : un nom ou une liste par face."""
        base, inv = len(self.v), self.m.determinant() < 0
        self.v += [self.m @ Vector(p) for p in verts]
        for i, f in enumerate(faces):
            u = uvs[i] if uvs else self._uvboite([Vector(verts[k]) for k in f])
            if inv: f, u = f[::-1], u[::-1]
            self.f.append([base + k for k in f]); self.uv.append(u)
            self.mi.append(self._mi(m if isinstance(m, str) else m[i]))

    @staticmethod
    def _uvboite(ps, fil=2):
        n = Vector((0, 0, 0))
        for i in range(len(ps)): n += ps[i].cross(ps[(i + 1) % len(ps)])
        a = max(range(3), key=lambda k: abs(n[k]))
        r = [k for k in range(3) if k != a]
        v = fil if fil in r else r[1]
        u = r[0] if v == r[1] else r[1]
        return [(p[u], p[v]) for p in ps]

    def _bm(self, bm, m, fil=2):
        bm.verts.index_update()
        vs = [v.co.copy() for v in bm.verts]
        fs = [[v.index for v in f.verts] for f in bm.faces]
        self.brut(vs, fs, m, [self._uvboite([vs[k] for k in f], fil) for f in fs]); bm.free()

    def boite(self, dim, c=(0, 0, 0), m='bois_clair', b=.004, seg=1, fil=None):
        """Boîte chanfreinée centrée en c. `fil` : axe du fil du bois, par défaut le plus long."""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector((v.co[i] * dim[i] for i in range(3)))
        b = min(b, min(dim) * .45)
        if b > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg, profile=.5, affect='EDGES')
        fil = max(range(3), key=lambda k: dim[k]) if fil is None else fil
        with self.en(T(*c)): self._bm(bm, m, fil)

    def plaque(self, poly, ep, m='bois_clair', b=0, seg=1, fil=0, tranche=None):
        """Polygone (x, y) extrudé de z=0 à z=ep, contour concave accepté."""
        n = len(poly)
        if sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)) < 0: poly = poly[::-1]
        bm = bmesh.new()
        h = [bm.verts.new((x, y, ep)) for x, y in poly]; l = [bm.verts.new((x, y, 0)) for x, y in poly]
        F = [bm.faces.new(h), bm.faces.new(l[::-1])]
        for i in range(n): bm.faces.new((l[i], l[(i + 1) % n], h[(i + 1) % n], h[i]))
        if b > 0:
            e = [k for k in bm.edges if k.verts[0].co.z == k.verts[1].co.z]
            bmesh.ops.bevel(bm, geom=e, offset=b, segments=seg, profile=.5, affect='EDGES')
        bm.normal_update()  # les grands polygones restent entiers : l'export les triangule, les normales pondérées restent planes
        noms = [m if (tranche is None or abs(f.normal.z) > .9) else tranche for f in bm.faces]
        self._bm(bm, noms, fil)

    def tour(self, prof, m='acier', seg=16, a0=0, a1=360):
        """Révolution autour de Z d'un profil (r, z) décrit de bas en haut par l'extérieur. `m` : nom ou liste par segment."""
        plein = abs(a1 - a0) >= 360
        na = seg if plein else seg + 1
        vs, idx, fs, ms, us = [], [], [], [], []
        for r, z in prof:
            if r < 1e-6: idx.append([len(vs)] * na); vs.append((0, 0, z))
            else:
                idx.append(list(range(len(vs), len(vs) + na)))
                vs += [(r * cos(math.radians(a0 + (a1 - a0) * k / seg)), r * sin(math.radians(a0 + (a1 - a0) * k / seg)), z) for k in range(na)]
        rm = max(r for r, _ in prof); L = 0
        for i in range(len(prof) - 1):
            d = math.dist(prof[i], prof[i + 1])
            for k in range(seg):
                q = (k + 1) % na
                f = [idx[i][k], idx[i][q], idx[i + 1][q], idx[i + 1][k]]
                u0, u1 = k / seg * 2 * pi * rm, (k + 1) / seg * 2 * pi * rm
                u = [(u0, L), (u1, L), (u1, L + d), (u0, L + d)]
                g, w = [], []
                for a, b in zip(f, u):
                    if a not in g: g.append(a); w.append(b)
                if len(g) > 2: fs.append(g); us.append(w); ms.append(m if isinstance(m, str) else m[i])
            L += d
        self.brut(vs, fs, ms, us)

    def cyl(self, r, h, c=(0, 0, 0), m='acier', seg=12, axe='Z', b=0, r2=None):
        """Cylindre plein centré en c."""
        r2 = r if r2 is None else r2
        p = [(0, -h / 2), (r, -h / 2), (r2, h / 2), (0, h / 2)] if not b else [(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0, h / 2)]
        with self.en(T(*c), {'Z': Matrix(), 'X': R('Y', 90), 'Y': R('X', -90)}[axe]): self.tour(p, m, seg)

    def tube(self, pts, r, m='acier', seg=6, ferme=False, bouts=True):
        """Tube le long d'une ligne brisée ; r peut être une liste."""
        P = [Vector(p) for p in pts]; n = len(P)
        rs = r if isinstance(r, (list, tuple)) else [r] * n
        tg = []
        for i in range(n):
            a = P[(i - 1) % n] if ferme or i else P[0]
            b = P[(i + 1) % n] if ferme or i < n - 1 else P[-1]
            tg.append((b - a).normalized())
        N = tg[0].orthogonal().normalized(); vs, L, ls = [], 0, []
        for i in range(n):
            if i:
                N = (tg[i - 1].rotation_difference(tg[i]) @ N); N = (N - tg[i] * N.dot(tg[i])).normalized(); L += (P[i] - P[i - 1]).length
            ls.append(L); B = tg[i].cross(N)
            vs += [P[i] + (N * cos(2 * pi * k / seg) + B * sin(2 * pi * k / seg)) * rs[i] for k in range(seg)]
        ls.append(L + (P[0] - P[-1]).length)
        dec = 0
        if ferme:  # raccord sans vrille : on cherche le décalage d'indice le plus proche
            dec = min(range(seg), key=lambda d: (vs[(n - 1) * seg] - P[-1] - (vs[d] - P[0])).length)
        fs, us, rm = [], [], max(rs)
        for i in range(n if ferme else n - 1):
            j = (i + 1) % n; o = dec if j == 0 else 0
            for k in range(seg):
                q = (k + 1) % seg
                fs.append([i * seg + k, i * seg + q, j * seg + (q + o) % seg, j * seg + (k + o) % seg])
                a, b = k / seg * 2 * pi * rm, (k + 1) / seg * 2 * pi * rm
                us.append([(a, ls[i]), (b, ls[i]), (b, ls[i + 1]), (a, ls[i + 1])])
        if bouts and not ferme:
            fs += [list(range(seg))[::-1], [(n - 1) * seg + k for k in range(seg)]]
            us += [[(0, 0)] * seg] * 2
        self.brut(vs, fs, m, us)

    def boule(self, r, c=(0, 0, 0), m='peau', seg=12, rang=8, ech=(1, 1, 1), f=None):
        """Sphère étirée ; f(p) déforme le point unitaire avant mise à l'échelle."""
        vs, fs = [(0, 0, -1)], []
        for i in range(1, rang):
            t = -pi / 2 + pi * i / rang
            vs += [(cos(t) * cos(2 * pi * k / seg), cos(t) * sin(2 * pi * k / seg), sin(t)) for k in range(seg)]
        vs.append((0, 0, 1)); d = len(vs) - 1
        for k in range(seg):
            q = (k + 1) % seg
            fs.append([0, 1 + q, 1 + k]); fs.append([d, d - seg + k, d - seg + q])
            for i in range(rang - 2):
                a = 1 + i * seg; fs.append([a + k, a + q, a + seg + q, a + seg + k])
        if f: vs = [f(Vector(v)) for v in vs]
        e = [r * k for k in ech]
        with self.en(T(*c)): self.brut([(v[0] * e[0], v[1] * e[1], v[2] * e[2]) for v in vs], fs, m)

    def grille(self, f, nu, nv, m, ep=0, uv=None):
        """Nappe f(u, v), u et v de 0 à 1. Avec ep, dos et tranches (épaisseur vers l'arrière de la normale)."""
        P = [Vector(f(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
        ix = lambda i, j: j * (nu + 1) + i
        fs = [[ix(i, j), ix(i + 1, j), ix(i + 1, j + 1), ix(i, j + 1)] for j in range(nv) for i in range(nu)]
        ms = [m(i / nu + .5 / nu, j / nv + .5 / nv) if callable(m) else m for j in range(nv) for i in range(nu)]
        if ep:
            N = [Vector() for _ in P]
            for q in fs:
                n = (P[q[2]] - P[q[0]]).cross(P[q[3]] - P[q[1]])
                if n.length > 0: n.normalize()
                for k in q: N[k] += n
            o = len(P); P += [p - n.normalized() * ep if n.length > 0 else p for p, n in zip(P, N)]
            b = [ix(i, 0) for i in range(nu)] + [ix(nu, j) for j in range(nv)] + [ix(i, nv) for i in range(nu, 0, -1)] + [ix(0, j) for j in range(nv, 0, -1)]
            fs += [[k + o for k in q[::-1]] for q in fs]; ms += ms[:]
            for i in range(len(b)):
                a, c = b[i], b[(i + 1) % len(b)]; fs.append([a, a + o, c + o, c]); ms.append(ms[0])
        self.brut(P, fs, ms)

    def coussin(self, dim, c=(0, 0, 0), m='velours', r=.03, bombe=.015, n=(5, 4), passepoil=None, creux=0):
        """Bloc rembourré : arêtes rondes, dessus bombé (+Z)."""
        hx, hy, hz = (k / 2 for k in dim); r = min(r, hx, hy, hz)
        def axe(h, k): return [-h, -h + r * .3, -h + r] + [(-h + r) + (2 * h - 2 * r) * i / k for i in range(1, k)] + [h - r, h - r * .3, h]
        A = [axe(hx, n[0]), axe(hy, n[1]), axe(hz, 1)]
        def pt(p):
            q = Vector((max(-h + r, min(h - r, x)) for x, h in zip(p, (hx, hy, hz))))
            d = Vector(p) - q
            if d.length > 1e-9: q = q + d.normalized() * r
            if p[2] > 0: q.z += bombe * max(0, 1 - (q.x / hx) ** 4) * max(0, 1 - (q.y / hy) ** 4) * (1 - creux * (q.x / hx) ** 2)
            return q
        vs, fs = [], []
        for a in range(3):
            u, v = (a + 1) % 3, (a + 2) % 3
            for s in (-1, 1):
                o = len(vs); U, V = A[u], A[v]
                for y in V:
                    for x in U:
                        p = [0, 0, 0]; p[a] = s * (hx, hy, hz)[a]; p[u] = x; p[v] = y; vs.append(pt(p))
                for j in range(len(V) - 1):
                    for i in range(len(U) - 1):
                        f = [o + j * len(U) + i, o + j * len(U) + i + 1, o + (j + 1) * len(U) + i + 1, o + (j + 1) * len(U) + i]
                        fs.append(f if s > 0 else f[::-1])
        bm = bmesh.new(); bv = [bm.verts.new(v) for v in vs]
        for f in fs: bm.faces.new([bv[k] for k in f])
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
        with self.en(T(*c)):
            self._bm(bm, m, 1)
            if passepoil:
                k = r * .3
                P = []
                for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
                    for a in (0, 45, 90): P.append((sx * (hx - r) + (r - k * .4) * cos(math.radians(a0 + a)), sy * (hy - r) + (r - k * .4) * sin(math.radians(a0 + a)), hz - k))
                self.tube(P, .0045, passepoil, 4, ferme=True)

    def bande(self, f, bas, haut, x0, x1, n, m, rangs=1, rond=False):
        """Bande décorative entre deux courbes, projetée par f(x, y) sur une surface."""
        def g(u, v):
            x = x0 + (x1 - x0) * (.5 - .5 * cos(pi * u) if rond else u)
            return f(x, bas(x) * (1 - v) + haut(x) * v)
        self.grille(g, n, rangs, m)

    def sommets(self, f, w, h, soleil=.3, n=12, rangs=1, bandes=True, couleurs=('orange', 'vert', 'creme', 'ocre')):
        """Motif de ROADER : soleil sur sommets et trois liserés. Centré en x, de y=0 à h ; f(x, y, couche)."""
        o, v, c, j = couleurs
        cr = [(-.5, .30), (-.38, .44), (-.31, .38), (-.17, .62), (-.07, .47), (.02, .55), (.15, .78), (.27, .52), (.35, .58), (.5, .32)]
        def crete(x):
            x /= w
            for (a, p), (b, q) in zip(cr, cr[1:]):
                if x <= b: return h * (p + (q - p) * (x - a) / (b - a))
            return h * cr[-1][1]
        base = h * .27 if bandes else 0
        R0, cx, cy = soleil * w, -.02 * w, h * .62
        R0 = min(R0, h - cy)
        self.bande(lambda x, y: f(x, y, 1), lambda x: cy - math.sqrt(max(0, R0 ** 2 - (x - cx) ** 2)) * .4, lambda x: cy + math.sqrt(max(0, R0 ** 2 - (x - cx) ** 2)), cx - R0, cx + R0, max(12, n), o, rangs, True)
        for (a, p), (b, q) in zip(cr, cr[1:]):
            self.bande(lambda x, y: f(x, y, 2), lambda x: base, crete, a * w, b * w, 1 if rangs == 1 else 2, v, rangs)
        for i in (3, 6):  # neige sur les deux plus hauts sommets
            x, p = cr[i]
            self.bande(lambda x, y: f(x, y, 3), lambda q: crete(q) - max(0, h * .10 * (1 - abs(q / w - x) / .065)) * (1.0 if abs(q / w - x) < .001 else 1.35), crete, (x - .065) * w, (x + .065) * w, 4, c)
        if bandes:
            for y0, coul in ((.17, c), (.09, o), (0, j)):
                self.bande(lambda x, y: f(x, y, 2), lambda x: h * y0, lambda x: h * (y0 + .075), -w / 2, w / 2, n, coul)

    def texte(self, s, taille, m, ep=.002):
        """Texte en relief, centré, dans le plan XZ, lisible depuis +Y."""
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = taille; cu.align_x = cu.align_y = 'CENTER'; cu.extrude = ep / 2; cu.resolution_u = 2
        ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob)
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
        bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); bpy.data.meshes.remove(me)
        with self.en(R('Z', 180), R('X', 90)): self._bm(bm, m)

    def bornes(self):
        a = np.array([tuple(v) for v in self.v]); return a.min(0), a.max(0)

    def ajuste(self, dim, tol=.06, z0=0):
        """Cale exactement l'encombrement sur `dim` (x, y, z Blender) et le pivot dessous, au centre."""
        a, b = self.bornes(); d = b - a
        for i in range(3):
            k = dim[i] / d[i]
            if abs(k - 1) > tol: print(f'ECART {self.nom} axe {"xyz"[i]} : {d[i]:.4f} au lieu de {dim[i]:.4f}')
        c = (a + b) / 2
        self.v = [Vector(((v.x - c[0]) * dim[0] / d[0], (v.y - c[1]) * dim[1] / d[1], z0 + (v.z - a[2]) * dim[2] / d[2])) for v in self.v]
        return self

    def objet(self, pos=(0, 0, 0)):
        me = bpy.data.meshes.new(self.nom)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        for n in self.mats: me.materials.append(mat(n))
        me.polygons.foreach_set('material_index', self.mi)
        uv = me.uv_layers.new(name='UVMap')
        bois = {i for i, n in enumerate(self.mats) if n in ('bois', 'bois_clair')}  # le bois a son fil selon U
        uv.data.foreach_set('uv', [c for f, i in zip(self.uv, self.mi) for p in f for c in (p[::-1] if i in bois else p)])
        me.validate(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(50))
        ob = bpy.data.objects.new(self.nom, me); ob.location = pos
        bpy.context.scene.collection.objects.link(ob)
        w = ob.modifiers.new('normales', 'WEIGHTED_NORMAL'); w.keep_sharp = True
        if self.teinte: ob['teinte'] = self.teinte
        for k, v in self.extras.items(): ob[k] = v
        return ob


def vide():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(17)


def arrondi(w, d, r, n=3):
    """Rectangle (x, y) centré à coins ronds."""
    return [(sx * (w / 2 - r) + r * cos(math.radians(a0 + 90 * i / n)), sy * (d / 2 - r) + r * sin(math.radians(a0 + 90 * i / n)))
            for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for i in range(n + 1)]


def arc(c, r, a0, a1, n, plan='xz'):
    """Points d'un arc ; plan 'xy', 'xz' ou 'yz'."""
    P = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n); u, v = r * cos(a), r * sin(a)
        P.append({'xy': (c[0] + u, c[1] + v, c[2]), 'xz': (c[0] + u, c[1], c[2] + v), 'yz': (c[0], c[1] + u, c[2] + v)}[plan])
    return P


def exporte(fichier):
    chemin = os.path.join(SORTIE, fichier)
    os.makedirs(SORTIE, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=chemin, export_format='GLB', export_yup=True, export_apply=True, export_extras=True,
                              export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False)
    print('ECRIT', chemin, round(os.path.getsize(chemin) / 1024), 'Kio')
