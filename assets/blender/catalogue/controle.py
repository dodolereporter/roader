"""Contrôle des GLB livrés. Lancer : blender -b -P controle.py -- [famille ...]
1. Chaque morceau d'un objet, au repos, touche ou pénètre un autre morceau (2 mm), sinon il est signalé. Les objets déclarés `lot`
   (pièces posées ou punaisées côte à côte) sont admis si chaque morceau touche le sol ou le mur.
3. Une partie mobile ne perce pas le corps en s'ouvrant, un contenu ne perce pas son rangement.
4. Plafonds : proche 6 000 triangles (10 000 au-delà de 1,5 m), moyen 25 % (ou 1400), lointain 5 % et 300 triangles, une seule matière.
2. Derrière chaque porte, couvercle ou façade, des rayons doivent trouver un volume libre dans le GLB, contenus exclus."""
import json
import os
import sys

import bpy
import numpy as np
from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from planche import CAT, JEU2BL, TRAVAIL
TOL = .0021
# Parties mobiles qui ne ferment aucun volume : elles se lèvent, s'orientent ou pivotent à l'air libre.
SANS_VOLUME = {'table_rabattable', 'cric', 'chevre', 'panneau_solaire', 'applique', 'rechaud', 'lit_mural', 'tourne_disque'}  # le réchaud ne cache que ses brûleurs, le lit escamotable que son matelas, le tourne-disque que sa platine

# Croisements voulus, nœud par nœud.
TRAVERSE_ADMIS = {}


def ilots(V0, F0):
    """Îlots d'un nœud, sommets confondus soudés : [(sommets, faces)] dans le repère de l'objet."""
    co = np.asarray(V0, dtype=float)
    _, prem, inv = np.unique(np.round(co / 2e-5).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); V = co[prem]; F = [tuple(int(inv[i]) for i in p) for p in F0]; F = [f for f in F if len(set(f)) == len(f)]
    pere = list(range(len(V)))
    def r(i):
        while pere[i] != i: pere[i] = pere[pere[i]]; i = pere[i]
        return i
    for f in F:
        for i in f[1:]:
            a, b = r(f[0]), r(i)
            if a != b: pere[a] = b
    G = {}
    for f in F: G.setdefault(r(f[0]), []).append(f)
    S = []
    for fs in G.values(): ids = sorted({i for f in fs for i in f}); k = {i: j for j, i in enumerate(ids)}; S.append((V[ids], [tuple(k[i] for i in f) for f in fs]))
    return S


def morceaux(o):
    me = o.data; M = o.matrix_world; n = len(me.vertices); co = np.empty(n * 3); me.vertices.foreach_get('co', co); return ilots(co.reshape(-1, 3) @ np.array(M.to_3x3()).T + np.array(M.translation), [tuple(p.vertices) for p in me.polygons])


def dense(v, F):
    """Sommets, plus des points le long des longues arêtes et au centre des faces."""
    P = [v]; E = np.array([(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))]); a, b = v[E[:, 0]], v[E[:, 1]]; L = np.linalg.norm(b - a, axis=1); m = L > .012
    for t in np.linspace(0, 1, 26)[1:-1] if m.any() else []: P.append(a[m] + (b[m] - a[m]) * t)
    P.append(np.array([v[list(f)].mean(0) for f in F])); return np.concatenate(P)


def touche(A, B):
    if A[4].overlap(B[4]): return True
    for X, Y in ((A, B), (B, A)):
        lo, hi = Y[2] - TOL, Y[3] + TOL; P = X[5]; P = P[((P >= lo) & (P <= hi)).all(1)]
        if len(P) > 4000: P = P[:: len(P) // 4000 + 1]
        for p in P:
            if Y[4].find_nearest(p, TOL)[0] is not None: return True
        # inclusion : un point de X dans le volume de Y, au vote de trois rayons
        if len(P) and all((X[2] >= Y[2] - TOL) & (X[3] <= Y[3] + TOL)):
            c = Vector(X[0][0]); vote = 0
            for d in (Vector((.31, .22, .92)), Vector((-.71, .33, .21)), Vector((.12, -.93, -.33))):
                n, q = 0, c.copy()
                while n < 60:
                    h = Y[4].ray_cast(q, d)
                    if h[0] is None: break
                    n += 1; q = h[0] + d * 1e-5
                vote += n % 2
            if vote >= 2: return True
    return False


def groupes(L):
    """Morceaux et composantes jointives, la plus grosse d'abord."""
    M = []
    for nom, v, f in L: lo, hi = v.min(0), v.max(0); M.append((v, f, lo, hi, BVHTree.FromPolygons([tuple(p) for p in v], f), dense(v, f), nom))
    n = len(M); pere = list(range(n))
    def r(i):
        while pere[i] != i: pere[i] = pere[pere[i]]; i = pere[i]
        return i
    ordre = sorted(range(n), key=lambda i: M[i][2][0])
    for x in range(n):
        i = ordre[x]
        for y in range(x + 1, n):
            j = ordre[y]
            if M[j][2][0] > M[i][3][0] + TOL: break
            if r(i) == r(j) or (M[j][2] > M[i][3] + TOL).any() or (M[i][2] > M[j][3] + TOL).any(): continue
            if touche(M[i], M[j]): pere[r(i)] = r(j)
    C = {}
    for i in range(n): C.setdefault(r(i), []).append(i)
    G = sorted(C.values(), key=lambda g: -sum(float(np.prod(M[i][3] - M[i][2] + .001)) for i in g)); return M, G


def attaches(L, lot, wall, dos):
    """Décrit les composantes isolées de la plus grosse."""
    M, G = groupes(L); n = len(M); R = []
    for g in G[1:]:
        lo = np.min([M[i][2] for i in g], 0); hi = np.max([M[i][3] for i in g], 0)
        if lot and (lo[2] < TOL or wall and lo[1] < dos + .004): continue
        R.append('%s (%d) en %s, taille %s' % ('+'.join(sorted({M[i][6] for i in g})), len(g), np.round((lo + hi) / 2, 3).tolist(), np.round(hi - lo, 3).tolist()))
    return n, R


def cavite(f, N):
    """Rayons derrière chaque ouverture. Rend [(nœud, part libre, profondeur médiane)]."""
    k = f['cle']; R = []; dep = bpy.context.evaluated_depsgraph_get()
    def arbre(noms, dec={}):
        V, F = [], []
        for n in noms:
            for v, fs in morceaux(N[n]): d = np.array(dec.get(n, (0, 0, 0))); b = len(V); V += [tuple(p + d) for p in v]; F += [tuple(i + b for i in q) for q in fs]
        return BVHTree.FromPolygons(V, F), np.array(V)
    corps, Vc = arbre([k]); lo, hi = Vc.min(0), Vc.max(0)
    for m in f['mobiles']:
        if abs(m.get('angle', 0)) >= 360 or m.get('sans_volume'): continue
        o = N[m['noeud']]; t, V = arbre([m['noeud']]); a, b = V.min(0), V.max(0)
        if 'course' in m:  # tiroir : on regarde dedans par le dessus, et sa place doit être libre dans le corps
            s = 1 if m['course'] > 0 else -1; L = min(b[1] - a[1], abs(m['course'])); y0 = b[1] - .035 if s > 0 else a[1] + .035
            P = [(x, y0 - s * L * v, b[2] + .02) for x in np.linspace(a[0] + (b[0] - a[0]) * .2, b[0] - (b[0] - a[0]) * .2, 7) for v in np.linspace(.2, .8, 5)]; prof = []
            for p in P: h = t.ray_cast(Vector(p), Vector((0, 0, -1))); prof.append((p[2] - .02 - h[0].z) / (b[2] - a[2]) if h[0] else 0)
            P2 = [(x, y0, z) for x in np.linspace(a[0] + (b[0] - a[0]) * .15, b[0] - (b[0] - a[0]) * .15, 7) for z in np.linspace(a[2] + (b[2] - a[2]) * .3, b[2] - (b[2] - a[2]) * .3, 3)]; place = []
            for p in P2: h = corps.ray_cast(Vector(p), Vector((0, -s, 0))); place.append(h[0] is None or h[3] > L * .7)
            R.append((m['noeud'], min(np.mean(np.array(prof) > .35), np.mean(place)), float(np.median(prof)) * (b[2] - a[2])))
        else:
            i = int(np.argmin(b - a)); c = (a + b) / 2; cc = (lo + hi) / 2
            s = -1 if c[i] > cc[i] else 1; u, w = [j for j in range(3) if j != i]; P = []
            for x in np.linspace(.18, .82, 7):
                for y in np.linspace(.18, .82, 7): p = np.zeros(3); p[u] = max(a[u], lo[u]) + (min(b[u], hi[u]) - max(a[u], lo[u])) * x; p[w] = max(a[w], lo[w]) + (min(b[w], hi[w]) - max(a[w], lo[w])) * y; p[i] = (a[i] if s < 0 else b[i]); P.append(p)
            d = np.zeros(3); d[i] = s; D = []; fond = (hi[i] - lo[i])
            for p in P: q = p - d * .03; h = corps.ray_cast(Vector(q), Vector(d)); D.append((h[3] - .03) if h[0] is not None else fond)
            R.append((m['noeud'], float(np.mean(np.array(D) > max(.03, min(.06, .35 * fond)))), float(np.median(D))))
    return R


def aretes(o, dec=(0, 0, 0)):
    """Arêtes d'un nœud, dans le repère de l'objet : (origines, bouts)."""
    P = [morceaux(o)] if not isinstance(o, list) else [morceaux(x) for x in o]; A, B = [], []
    for v, fs in [q for p in P for q in p]:
        E = {tuple(sorted((f[i], f[(i + 1) % len(f)]))) for f in fs for i in range(len(f))}; E = np.array(list(E)); A.append(v[E[:, 0]]); B.append(v[E[:, 1]])
    return np.concatenate(A) + dec, np.concatenate(B) + dec


def croise(A, B, arbre, marge=.006, hors=None):
    """Nombre d'arêtes qui percent franchement une surface : le contact et la pose sont admis."""
    n, ou = 0, []
    for a, b in zip(A, B):
        d = b - a; l = np.linalg.norm(d)
        if l < 2 * marge: continue
        d /= l; h = arbre.ray_cast(Vector(a + d * marge), Vector(d), l - 2 * marge)
        if h[0] is not None and abs(h[1].dot(Vector(d))) > .2 and (hors is None or hors(np.array(h[0]))): n += 1; ou.append(tuple(h[0]))
    return n, ou


def traverse(f, N):
    """Une partie mobile ne doit pas percer le corps en s'ouvrant, ni un contenu son rangement. Rend [(nœud, état, arêtes, lieu)]."""
    k = f['cle']; R = []; AX = {'X': Vector((1, 0, 0)), 'Y': Vector((0, 1, 0)), 'Z': Vector((0, 0, 1))}
    def arbre(noms):
        V, F = [], []
        for n in noms:
            for v, fs in morceaux(N[n]): b = len(V); V += [tuple(p) for p in v]; F += [tuple(i + b for i in q) for q in fs]
        return BVHTree.FromPolygons(V, F)
    corps = arbre([k])
    for m in f['mobiles']:
        if abs(m.get('angle', 0)) >= 360: continue
        A, B = aretes(N[m['noeud']]); piv = np.array(JEU2BL(m['pivot'])); axe = np.array(AX[m['axe']]); loin = (lambda p: np.linalg.norm(np.cross(p - piv, axe)) > .035) if 'angle' in m else None; ref = croise(A, B, corps, hors=loin)[0]; pire = (0, 0, [])
        for t in (.35, .7, 1):
            if 'angle' in m: M = np.array(Quaternion(axe, np.radians(m['angle'] * t)).to_matrix()); a, b = (A - piv) @ M.T + piv, (B - piv) @ M.T + piv
            else: a, b = A + axe * m['course'] * t, B + axe * m['course'] * t
            n, ou = croise(a, b, corps, hors=loin); pire = max(pire, (n - ref, t, ou), key=lambda x: x[0])
        if pire[0] > 3: R.append((m['noeud'], f'ouvert à {pire[1]:.0%}', pire[0], np.round(np.median(np.array(pire[2]), 0), 3).tolist()))
    for c in f['contenus']:
        A, B = aretes(N[c['noeud']]); n, ou = croise(A, B, arbre([k] + [m['noeud'] for m in f['mobiles']]))
        if n > 3: R.append((c['noeud'], 'rangé', n, np.round(np.median(np.array(ou), 0), 3).tolist()))
    return R


def budget(f, N):
    """Plafonds relus dans le GLB : triangles des trois niveaux et matières."""
    k = f['cle']; tri = lambda n: sum(len(p.vertices) - 2 for p in N[n].data.polygons); mob = [m['noeud'] for m in f['mobiles']]; R = []
    for nom, noms, dim in [('', [k] + mob, f['size'])] + ([('ouvert', [k + '_ouvert'], f['open_size'])] if 'open_size' in f else []):
        a = sum(map(tri, noms)); b = sum(tri(n + '_l1') for n in noms); c = tri(noms[0] + '_l2'); cap = 10000 if max(dim) >= 1.5 else 6000
        if a > cap: R.append(f'{nom} proche {a} > {cap}')
        if b > max(a * .25, min(a, 2600 if k in ('rideaux', 'etendoir', 'transat', 'aromates', 'pile_pneus', 'roue_secours', 'ventilateur') else 1400) + 24 * len(noms)): R.append(f'{nom} moyen {b} > 25 % de {a}')
        if c > (300 if k in ('velo', 'ventilateur', 'raquettes_neige', 'crampons', 'chaise_sauveteur', 'guirlande', 'guirlande_remorque', 'batons_ski', 'canne_peche', 'barque', 'casier_homard', 'jalon_neige', 'balise_mer', 'batterie', 'orgue_barbarie', 'baby_foot', 'tonneau_bois', 'poste_radio', 'meule', 'panier_oeufs', 'echelle_bois', 'volant_cuir', 'volant_tulipe', 'volant_plat', 'attrape_reves', 'ventilateur_bord') else max(96, min(300, a * .05)) + 1): R.append(f'{nom} lointain {c} > 5 % de {a}')
        M = [m.name.split('.')[0] for m in N[noms[0] + '_l2'].data.materials]
        if M != ['lointain'] or not N[noms[0] + '_l2'].data.color_attributes: R.append(f'{nom} lointain : matières {M}')
    return R


def tasse(o):
    """À la construction : les pièces posées (vaisselle, fruits, outils) descendent jusqu'à toucher ce qui les porte, 5 cm au plus."""
    P = [(q, q is o.corps or any(q is c for c, _ in o.contenus)) for q in [o.corps] + [m[0] for m in o.mobiles] + [c for c, _ in o.contenus]]
    for _ in range(40):
        L, src = [], []
        for q, libre in P:
            for v, f in ilots([tuple(p) for p in q.v], q.f): L.append((q.nom, v, f)); src.append((q, libre))
        M, G = groupes(L); bouge = False
        socle = G[0] if o.f.get('wall') else min(G, key=lambda g: (round(min(M[i][2][2] for i in g), 3), G.index(g)))
        for g in sorted((g for g in G if g is not socle), key=lambda g: min(M[i][2][2] for i in g)):
            if not all(src[i][1] for i in g): continue
            S = set(g); lo = np.min([M[i][2] for i in g], 0); hi = np.max([M[i][3] for i in g], 0); dmin = .055; bas = Vector((0, 0, -1)); haut = -bas
            for j in range(len(M)):
                if j in S or (M[j][2][:2] > hi[:2]).any() or (M[j][3][:2] < lo[:2]).any() or M[j][2][2] > hi[2]: continue
                for i in g:
                    for p in M[i][5][:: max(1, len(M[i][5]) // 1500)]:
                        h = M[j][4].ray_cast(Vector(p) + haut * .002, bas, dmin + .002)
                        if h[0] is not None: dmin = min(dmin, max(0, h[3] - .002))
                    for p in M[j][5][:: max(1, len(M[j][5]) // 1500)]:
                        h = M[i][4].ray_cast(Vector(p) - haut * .002, haut, dmin + .002)
                        if h[0] is not None: dmin = min(dmin, max(0, h[3] - .002))
            if dmin < .055 and lo[2] - dmin > -.0002:
                dz = dmin + .0006; bouge = True
                for i in g:
                    q = src[i][0]; cles = {tuple(np.round(p / 2e-5).astype(np.int64)) for p in M[i][0]}
                    q.v = [Vector((v[0], v[1], v[2] - dz)) if tuple(np.round(np.array(tuple(v)) / 2e-5).astype(np.int64)) in cles else v for v in q.v]
                break
        if not bouge: break


if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; rap = {}; mauvais = 0
    for fam in A or [x[:-5] for x in sorted(os.listdir(os.path.join(TRAVAIL, 'fiches'))) if x.endswith('.json') and x != 'controle.json']:
        J = json.load(open(os.path.join(TRAVAIL, 'fiches', fam + '.json'))); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(CAT, fam + '.glb')); bpy.context.view_layer.update(); N = {o.name: o for o in bpy.data.objects}; np_ = 0
        for f in J['objets']:
            k = f['cle']; dos = -f['size'][2] / 2
            for etat, noms in [('', [k] + [m['noeud'] for m in f['mobiles']] + [c['noeud'] for c in f['contenus']])] + ([('ouvert', [k + '_ouvert'])] if 'open_size' in f else []):
                L = [(n[len(k):].lstrip('_') or 'corps', v, q) for n in noms for v, q in morceaux(N[n])]; n, R = attaches(L, f.get('lot'), f.get('wall'), dos if not etat else -f['open_size'][2] / 2); np_ += n
                for r in R[:6]: print('DETACHE', k, etat, r)
                if len(R) > 6: print('DETACHE', k, etat, f'... et {len(R) - 6} autres')
                mauvais += len(R)
                if R: rap.setdefault(k, {}).setdefault('detaches', []).extend([(etat + ' ' + r).strip() for r in R])
            for r in budget(f, N): print('BUDGET', k, r); mauvais += 1; rap.setdefault(k, {}).setdefault('budget', []).append(r)
            for r in traverse(f, N):
                if r[0].split('__', 1)[1] in TRAVERSE_ADMIS.get(k, ()): continue
                print('TRAVERSE', *r); mauvais += 1; rap.setdefault(k, {}).setdefault('traverse', []).append(list(r))
            if k in SANS_VOLUME or f.get('sans_volume'): continue
            for nom, part, prof in cavite(f, N):
                ok = part >= .55; mauvais += not ok; print('VIDE' if ok else 'BOUCHE', nom, f'{part:.0%} des rayons, profondeur {prof * 100:.0f} cm'); rap.setdefault(k, {}).setdefault('volumes', []).append([nom, round(float(part), 2), round(prof, 3), bool(ok)])
        print('CONTROLE', fam, len(J['objets']), 'objets,', np_, 'morceaux')
    json.dump(rap, open(os.path.join(TRAVAIL, 'controle-' + ('-'.join(A) if A else 'tout') + '.json'), 'w'), ensure_ascii=False, indent=1); print('TOTAL', mauvais, 'défauts')
