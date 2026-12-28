"""Tampons de sommets, cartes de feuillage découpées, tubes d'écorce et écriture GLB. Repère : Y en haut, mètres, pied à l'origine.

COLOR_0 n'est pas une couleur : r = souplesse au vent, v = phase, b = occlusion ambiante du houppier.
"""
import json
import math
import os
import struct
import numpy as np

TR = os.environ.get('VEG_TRAVAIL', '')


def norme(v):
    v = np.asarray(v, float)
    return v / max(1e-9, float(np.linalg.norm(v)))


class Atlas:
    def __init__(self, nom):
        d = json.load(open(os.path.join(TR, nom + '_cases.json')))
        self.t, self.c = d['taille'], d['cases']

    def case(self, nom):
        return self.c[nom]


class Tampon:
    def __init__(self):
        self.p, self.n, self.t, self.c, self.i = [], [], [], [], []

    def __len__(self):
        return len(self.i) // 3

    def pt(self, p, n, uv, c):
        self.p.append(tuple(p))
        self.n.append(tuple(n))
        self.t.append(tuple(uv))
        self.c.append(tuple(c))
        return len(self.p) - 1

    def tri(self, *i):
        self.i += i

    def tube(self, pts, rayons, cotes, bande, metres=1.0, souple=(0, 0), phase=0.0, v0=0.0, tours=2, ferme=False, aplat=None):
        """Tube continu ; u va et vient dans la bande d'écorce pour cacher la couture."""
        pts = [np.asarray(q, float) for q in pts]
        nb = len(pts)
        d0 = norme(pts[1] - pts[0])
        u = norme(np.cross(d0, (0.31, 0.12, 0.94) if abs(d0[1]) > .8 else (0, 1, 0)))
        v, deb = v0, len(self.p)
        for k in range(nb):
            d = norme(pts[min(k + 1, nb - 1)] - pts[max(k - 1, 0)])
            u = norme(u - d * float(u @ d))
            w = np.cross(d, u)
            if k:
                v += float(np.linalg.norm(pts[k] - pts[k - 1])) / metres
            f = souple[0] + (souple[1] - souple[0]) * k / max(1, nb - 1)
            for j in range(cotes + 1):
                a = 2 * math.pi * j / cotes
                nr = u * math.cos(a) + w * math.sin(a)
                r = rayons[k] * (aplat(a, k) if aplat else 1)
                x = (j / cotes * tours) % 2
                x = x if x <= 1 else 2 - x
                self.pt(pts[k] + nr * r, nr, (bande[0] + (bande[1] - bande[0]) * x, -v), (f, phase, 1.0))
        for k in range(nb - 1):
            for j in range(cotes):
                a = deb + k * (cotes + 1) + j
                b = a + cotes + 1
                self.tri(a, a + 1, b + 1, a, b + 1, b)

    def carte(self, atl, nom, pied, axe, face, ech=1.0, rangs=2, cols=1, courbe=0.0, pli=0.0, normale=None, souple=(.4, 1), phase=0.0, miroir=False, large=1.0, y0=0.0, tr=None):
        """Carte trapézoïdale qui suit le contour du rameau. axe : vers la pointe ; face : normale de la carte."""
        c = atl.case(nom)
        X, Y, L, H = c['px']
        lm, hm = c['m'][0] * ech * large, c['m'][1] * ech
        y = norme(axe)
        x = norme(np.cross(y, face))
        z = np.cross(x, y)
        haut, bas = c['bornes']
        g = c['gabarit']
        G = len(g)
        ax, ay = c['ancre']
        lignes = []
        for r in range(rangs + 1):
            t = y0 + (1 - y0) * r / rangs
            # étendue maximale des rangées voisines, pour ne rien couper entre deux sommets
            i0, i1 = max(0, int((t - .55 / rangs * (1 - y0)) * G)), min(G - 1, int((t + .55 / rangs * (1 - y0)) * G))
            lo, hi = min(q[0] for q in g[i0:i1 + 1]), max(q[1] for q in g[i0:i1 + 1])
            fy = bas - (bas - haut) * t
            lig = []
            for k in range(cols + 1):
                fx = lo + (hi - lo) * k / cols
                px, py = (fx - ax) * lm * (-1 if miroir else 1), ((1 - fy) - ay) * hm
                s = py / hm
                dz = -courbe * s * s * hm - pli * abs(px)
                q = np.asarray(pied, float) + x * px + y * py + z * dz
                nn = norme(normale(q, z)) if normale else z
                f = souple[0] + (souple[1] - souple[0]) * max(0, min(1, s if s >= 0 else -s))
                lig.append(self.pt(q, nn, ((X + fx * L) / atl.t, (Y + fy * H) / atl.t), (f, phase, 1.0)))
            lignes.append(lig)
        for r in range(rangs):
            for k in range(cols):
                a, b, e, d = lignes[r][k], lignes[r][k + 1], lignes[r + 1][k + 1], lignes[r + 1][k]
                self.tri(a, b, e, a, e, d)


def ombrer(t, centres, portee=2.2, force=0.055, sol=True, mini=0.28, haut=(0, 1, 0)):
    """Occlusion : compte les cartes voisines situées du côté dégagé (dehors et dessus)."""
    if not t.p or not len(centres):
        return
    P, N, C = np.array(t.p), np.array(t.n), np.asarray(centres, float)
    dirs = N * .6 + np.array(haut) * .55
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    occ = np.empty(len(P))
    for a in range(0, len(P), 2000):
        D = C[None] - P[a:a + 2000, None]
        l = np.linalg.norm(D, axis=2)
        cs = (D * dirs[a:a + 2000, None]).sum(2) / np.maximum(l, .15)
        occ[a:a + 2000] = (np.clip(cs, 0, 1) * np.exp(-(l / portee) ** 2)).sum(1)
    ao = np.maximum(mini, np.exp(-force * occ))
    t.c = [(c[0], c[1], float(o)) for c, o in zip(t.c, ao)]


class Glb:
    """Écrivain GLB minimal : images WebP embarquées, un nœud par niveau de détail, une primitive par matériau."""

    def __init__(self):
        self.bin = bytearray()
        self.j = {'asset': {'version': '2.0', 'generator': 'ROADER vegetation'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [],
                  'accessors': [], 'bufferViews': [], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
                  'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp']}
        self.mats = {}

    def vue(self, data, cible=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if cible:
            v['target'] = cible
        self.bin += data
        self.j['bufferViews'].append(v)
        return len(self.j['bufferViews']) - 1

    def texture(self, chemin):
        b = self.vue(open(chemin, 'rb').read())
        self.j['images'].append({'bufferView': b, 'mimeType': 'image/webp', 'name': os.path.basename(chemin)})
        self.j['textures'].append({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': len(self.j['images']) - 1}}})
        return len(self.j['textures']) - 1

    def materiau(self, nom, coul, nor=None, coupe=None, rug=.9):
        m = {'name': nom, 'pbrMetallicRoughness': {**({'baseColorTexture': {'index': self.texture(coul)}} if coul else {}), 'metallicFactor': 0, 'roughnessFactor': rug}}
        if nor:
            m['normalTexture'] = {'index': self.texture(nor)}
        if coupe:
            m.update(alphaMode='MASK', alphaCutoff=coupe, doubleSided=True)
        self.j['materials'].append(m)
        self.mats[nom] = len(self.j['materials']) - 1

    def acces(self, arr, typ, comp, norm=False, cible=34962, bornes=False):
        a = {'bufferView': self.vue(arr.tobytes(), cible), 'componentType': comp, 'count': len(arr), 'type': typ}
        if norm:
            a['normalized'] = True
        if bornes:
            a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
        self.j['accessors'].append(a)
        return len(self.j['accessors']) - 1

    def noeud(self, nom, prims, extras=None):
        ps = []
        for mat, t in prims:
            if not len(t):
                continue
            P, N, U = np.array(t.p, np.float32), np.array(t.n, np.float32), np.array(t.t, np.float32)
            N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            C = np.concatenate([np.array(t.c, np.float32), np.ones((len(P), 1), np.float32)], 1)
            C = (C.clip(0, 1) * 255 + .5).astype(np.uint8)
            I = np.array(t.i, np.uint32 if len(P) > 65535 else np.uint16)
            ps.append({'attributes': {'POSITION': self.acces(P, 'VEC3', 5126, bornes=True), 'NORMAL': self.acces(N, 'VEC3', 5126), 'TEXCOORD_0': self.acces(U, 'VEC2', 5126), 'COLOR_0': self.acces(C, 'VEC4', 5121, True)},
                       'indices': self.acces(I, 'SCALAR', 5125 if I.dtype == np.uint32 else 5123, cible=34963), 'material': self.mats[mat]})
        self.j['meshes'].append({'name': nom, 'primitives': ps})
        n = {'name': nom, 'mesh': len(self.j['meshes']) - 1}
        if extras:
            n['extras'] = extras
        self.j['nodes'].append(n)
        self.j['scenes'][0]['nodes'].append(len(self.j['nodes']) - 1)

    def ecrire(self, chemin):
        self.j['buffers'] = [{'byteLength': len(self.bin)}]
        while len(self.bin) % 4:
            self.bin.append(0)
        js = json.dumps(self.j, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        with open(chemin, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.bin)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin))
