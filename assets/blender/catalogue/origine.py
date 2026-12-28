"""Famille origine : sièges, volants et pommeaux d'usine, repris tels quels des modèles de véhicules (lecture seule). Une pièce déposée est celle qu'on voyait à bord.
Ne sortent que d'un véhicule : jamais tirées au butin ni vendues."""
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import *
from mathutils.bvhtree import BVHTree

MODELES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../apps/client/public/models')
FICHIER = {'fourgon': 'vehicules.glb', **{k: f'garage/{k}.glb' for k in ('bus', 'camion', 'mini', 'sport', 'pickup')}}
NOM = {'fourgon': 'du fourgon', 'bus': 'du bus', 'camion': 'du camion', 'mini': 'de la citadine', 'sport': 'du coupé', 'pickup': 'du pick-up'}
ETOFFES = ['velours', 'cuir', 'skai', 'ras', 'tissu', 'tweed', 'carreaux', 'fleuri', 'toile', 'jute']
_lus = {}


def _lire(f):
    if f not in _lus:
        d = open(os.path.join(MODELES, f), 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; _lus[f] = (json.loads(d[20:20 + n]), d[28 + n:])
    return _lus[f]


def noeud(vehicule, nom, couche=False, renomme=None, garde=None):
    """Triangles d'un nœud : [(matière, sommets soudés, faces)], avant vers +Y ; `couche` : volant à plat, face du conducteur vers le haut. `garde` : filtre sur un morceau d'un seul tenant."""
    j, b = _lire(FICHIER[vehicule]); o = next(x for x in j['nodes'] if x.get('name') == nom and 'mesh' in x); L = []
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t, k = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']], {'SCALAR': 1, 'VEC3': 3}[a['type']]; e = np.dtype(t).itemsize * k; s = v.get('byteStride', e); q = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.array([np.frombuffer(b, t, k, q + s * i) for i in range(a['count'])]) if s != e else np.frombuffer(b, t, a['count'] * k, q).reshape(-1, k)
    for p in j['meshes'][o['mesh']]['primitives']:
        P = acc(p['attributes']['POSITION']).astype(float); P = P if couche else np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); I = acc(p['indices']).ravel()
        U, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True); inv = inv.ravel(); F = [f for f in inv[I].reshape(-1, 3).tolist() if len(set(f)) == 3]; m = j['materials'][p['material']]['name']
        if garde:
            r = list(range(len(U)))
            def tete(i):
                while r[i] != i: r[i] = r[r[i]]; i = r[i]
                return i
            for f in F: r[tete(f[0])] = tete(f[1]); r[tete(f[1])] = tete(f[2])
            G = {}
            for i in range(len(U)): G.setdefault(tete(i), []).append(i)
            ok = {t for t, l in G.items() if garde(m, U[l].min(0), U[l].max(0))}; F = [f for f in F if tete(f[0]) in ok]
        if F: K = sorted({i for f in F for i in f}); x = {i: n for n, i in enumerate(K)}; L.append(((renomme or {}).get(m, m), U[K], [[x[i] for i in f] for f in F]))
    return L


def reprendre(p, L):
    A = np.vstack([v for _, v, _ in L]); a, b = A.min(0), A.max(0); c = Vector(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]))
    for m, V, F in L: p.brut([Vector(v) - c for v in V], F, m)
    return c


def cotes(L):
    A = np.vstack([v for _, v, _ in L]); d = A.max(0) - A.min(0); r = lambda v: max(.005, round(v / .005) * .005); return (r(d[0]), r(d[2]), r(d[1]))


def creux(L, c):
    """Creux de l'assise, relevé sur le modèle : hauteur au milieu, et recul du dossier 18 cm plus haut."""
    V, F = [], []
    for _, v, f in L: n = len(V); V += [Vector(q) - c for q in v]; F += [[i + n for i in t] for t in f]
    B = BVHTree.FromPolygons(V, F); z = []
    for x in (-.06, 0, .06):
        for y in (-.02, .02, .06, .10, .14): h = B.ray_cast(Vector((x, y, .62)), Vector((0, 0, -1)))[0]; z += [h.z] if h else []
    h = min(z); d = [q[0].y for q in (B.ray_cast(Vector((x, .12, h + .18)), Vector((0, -1, 0))) for x in (-.05, 0, .05)) if q[0]]; r = -max(d) if d else .24; print(f'CREUX {h:.3f} {r:.3f}'); return (0, -r, h)


N1 = {'siege': 1650, 'banquette': 1800}


def assise(cle, titre, veh, nom, masse, val, poste='siege', teinte='velours', var=ETOFFES, renomme=None):
    L = noeud(veh, nom, renomme=renomme)
    @fiche(cle, titre, cotes(L), masse, val, 'origine', 'commun', (), teinte, var)
    def _(p, o):
        c = reprendre(p, L); o.monte(poste, creux(L, c)); LEGERS[o.cle] = N1[poste]
        if cle == 'origine_siege_caisse':  # caisse ajourée et lattes : la réduction automatique n'en vient pas à bout
            q = o.lointain(); q.boite((.44, .30, .27), (0, .08, .135), 'plastique_rouge', 0); q.boite((.40, .28, .05), (0, .08, .30), 'toile_olive', 0)
            with q.en(T(0, -.129, .25), R('X', 11)):
                for i in range(3): q.boite((.40, .02, .09), (0, .02, .19 + .115 * i), 'bois_clair', 0)
                for k in (-1, 1): q.boite((.035, .02, .46), (k * .14, 0, .24), 'bois', 0)


assise('origine_siege_caisse', 'Siège de fortune du fourgon', 'fourgon', 'siege_caisse', 6, 8, teinte='plastique_rouge', var=['plastique_rouge', 'plastique'], renomme={'plastique': 'plastique_rouge', 'tissu': 'toile_olive'})
for _v, _kg, _pr in (('fourgon', 17, 45), ('bus', 16, 45), ('camion', 24, 60), ('mini', 13, 35), ('sport', 14, 70)): assise(f'origine_siege_{_v}', f'Siège d’origine {NOM[_v]}', _v, 'siege_av', _kg, _pr)
assise('origine_banquette_pickup', 'Banquette avant d’origine du pick-up', 'pickup', 'banquette_av', 32, 70, 'banquette')
for _v, _kg, _pr in (('fourgon', 30, 60), ('bus', 28, 60), ('mini', 19, 40)): assise(f'origine_banquette_ar_{_v}', f'Banquette arrière d’origine {NOM[_v]}', _v, 'banquette_ar', _kg, _pr, 'banquette')


def volant(veh, teinte, var, val):
    L = noeud(veh, 'volant', couche=True); t = cotes(L); J = max(L, key=lambda q: len(q[1]))[1]; A = np.vstack([v for _, v, _ in L]); z = float((J[:, 2].max() + J[np.hypot(J[:, 0], J[:, 1]) > .9 * t[0] / 2][:, 2].min()) / 2 - A[:, 2].min())
    @fiche(f'origine_volant_{veh}', f'Volant d’origine {NOM[veh]}', t, 2.4, val, 'origine', 'commun', (), teinte, var)
    def _(p, o): reprendre(p, L); o.monte('volant', (0, 0, z), t[0] / 2); LEGERS[o.cle] = 1050


for _v, _t, _pr in (('fourgon', 'noir', 25), ('bus', 'creme', 28), ('camion', 'noir', 28), ('mini', 'noir', 20), ('sport', 'bois', 60), ('pickup', 'noir', 24)): volant(_v, _t, [_t] + [q for q in ('noir', 'creme', 'cuir', 'bois') if q != _t], _pr)


def pommeau(cle, titre, veh, garde):
    L = noeud(veh, 'levier', garde=garde)
    @fiche(cle, titre, cotes(L), .16, 6, 'origine', 'commun', (), 'noir', ['noir', 'creme', 'rouge', 'bois_clair'])
    def _(p, o): reprendre(p, L); o.monte('pommeau', (0, 0, 0)); LEGERS[o.cle] = 190


pommeau('origine_pommeau_fourgon', 'Pommeau d’origine du fourgon', 'fourgon', lambda m, a, b: m in ('noir', 'creme') and b[2] > .955)
pommeau('origine_pommeau_garage', 'Pommeau d’usine', 'bus', lambda m, a, b: m == 'noir' and b[2] > .53)

construit('origine', 'Pièces d’origine des véhicules')
