"""Mesure les places de rangement dans les GLB livrés : python3 rangement.py [clé ...] ; `mesure()` sert à fiches.py.
Des rayons verticaux tous les centimètres cherchent un plancher sous un plafond (ou sous le bord d'un bac ouvert) ; les plus grands
rectangles libres sont partagés en places. Repère du jeu : x, haut, avant (z du jeu = -z glTF). Garnitures exclues."""
import json
import os
import struct
import sys

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__)); GLB = os.path.abspath(os.path.join(ICI, '../../../apps/client/public/models/catalogue'))
PAS, HMIN, COTE = .01, .08, .30  # pas des rayons, hauteur utile minimale, largeur visée d'une place
# bacs sans couvercle : le rebord ferme le volume
BACS = {'cageot', 'caisse_bois', 'panier_fruits', 'panier_osier', 'casier_bouteilles', 'seau', 'bac_vidange', 'caisse_pieces', 'disques'}
# volumes fermés qui ne servent pas à ranger, ou accès réservé à une autre règle
SANS = {'machine_cafe', 'poele_bois', 'toilettes_seches', 'evier_collectif', 'etal_marche', 'reservoir_eau', 'borne_arcade', 'thermos', 'fut_metal', 'tourne_disque', 'lit_mural', 'tableau_cles', 'etui_violon', 'valises', 'bac_sable', 'poubelle_metal', 'seau', 'bac_vidange', 'caisse_enregistreuse', 'sac_toit', 'micro_ondes', 'cloche_chapelle', 'cabine_telephone', 'disques'}
SOL = {'vitrine_patisserie': .70, 'guichet_poste': .09}  # plancher le plus bas admis, quand un volume clos se trouve dessous
_L = {}


def lire(fam):
    if fam not in _L:
        b = open(os.path.join(GLB, fam + '.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; _L[fam] = (json.loads(b[20:20 + n]), b[28 + n:])
    return _L[fam]


def triangles(fam, noeud):
    j, bi = lire(fam); N = next(n for n in j['nodes'] if n.get('name') == noeud); out = []
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; c = {'SCALAR': 1, 'VEC3': 3}[a['type']]
        return np.frombuffer(bi, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    for p in j['meshes'][N['mesh']]['primitives']: V = acc(p['attributes']['POSITION']).astype(float) + np.array(N.get('translation', (0, 0, 0))); out.append(V[acc(p['indices']).reshape(-1, 3).astype(int)])
    return np.concatenate(out)



# une porte ou une paroi vitrée laisse voir ce qui est rangé
VITRES = {'vitrine_patisserie', 'guichet_poste', 'boite_livres'}


def runs(T, rebord):
    """Colonnes libres : liste de (ix, iz, plancher, plafond, partie)."""
    A = np.concatenate([t for t, _ in T]); P = np.concatenate([np.full(len(t), k) for k, (t, _) in enumerate(T)]); lo, hi = A.min((0, 1)), A.max((0, 1)); nx, nz = [max(1, int((hi[i] - lo[i]) / PAS)) for i in (0, 2)]; H = {}
    N = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0])
    for t, n, k in zip(A, N, P):
        if abs(n[1]) < 1e-9: continue
        a, b = t[:, [0, 2]].min(0), t[:, [0, 2]].max(0); i0, i1 = [max(0, int(np.ceil((v - lo[0]) / PAS - .5))) for v in (a[0], b[0] + PAS)]; k0, k1 = [max(0, int(np.ceil((v - lo[2]) / PAS - .5))) for v in (a[1], b[1] + PAS)]
        for i in range(i0, min(nx, i1)):
            x = lo[0] + (i + .5) * PAS
            for q in range(k0, min(nz, k1)):
                z = lo[2] + (q + .5) * PAS; y = t[0, 1] - (n[0] * (x - t[0, 0]) + n[2] * (z - t[0, 2])) / n[1]; ok = True; s = 0
                for e in range(3):
                    u, v = t[e], t[(e + 1) % 3]; c = (v[0] - u[0]) * (z - u[2]) - (v[2] - u[2]) * (x - u[0])
                    if c * s < -1e-12: ok = False; break
                    s = s or c
                if ok: H.setdefault((i, q), []).append((y, n[1] > 0, k))
    out = []
    for (i, q), L in H.items():
        L.sort(key=lambda h: h[0])
        for m, (y, haut, k) in enumerate(L):
            if not haut: continue
            s = next((h for h in L[m + 1:] if h[0] > y + .004), None); pl = s[0] if s and not s[1] else None if s else (hi[1] - .004 if rebord else None)
            if pl and pl - y >= HMIN: out.append((i, q, y, pl, k))
    return out, lo


def rectangle(M):
    """Plus grand rectangle plein d'un masque : (aire, i0, i1, k0, k1)."""
    best = (0, 0, 0, 0, 0); h = np.zeros(M.shape[1], int)
    for i in range(M.shape[0]):
        h = np.where(M[i], h + 1, 0); S = []
        for k in range(len(h) + 1):
            v = h[k] if k < len(h) else 0; d = k
            while S and S[-1][1] >= v:
                d, w = S.pop()
                if w * (k - d) > best[0]: best = (w * (k - d), i - w + 1, i + 1, d, k)
            S.append((d, v))
    return best


def mesure(f):
    """Places d'un objet : {'kg', 'places': [(x, y, z, partie)], 'dim'} ou None."""
    k = f['cle']
    if k in SANS or not (f.get('conteneur') or f.get('mobiles') or f.get('contenus') or k in BACS): return None
    T = [(triangles(os.path.basename(f['fichier'])[:-4] if f.get('fichier') else f['famille'], n), n) for n in [k] + [m['noeud'] for m in f['mobiles']]]; R_, lo = runs(T, k in BACS)
    if not R_: return None
    nx, nz = max(r[0] for r in R_) + 1, max(r[1] for r in R_) + 1; Z = []; etages = {}
    for r in R_: etages.setdefault((round(r[2] / .012), r[4]), []).append(r)
    cles = sorted(etages); vus = set()
    for c in cles:
        if c in vus: continue
        g = list(etages[c]); d = (c[0] + 1, c[1])
        if d in etages: g += etages[d]; vus.add(d)
        M = np.zeros((nx, nz), bool); Y = np.zeros((nx, nz)); C = np.zeros((nx, nz))
        for i, q, y, p, _ in g: M[i, q] = True; Y[i, q] = y; C[i, q] = p
        # les lattes et les grilles laissent des jours de deux centimètres au plus : ils comptent comme plancher
        for ax in (0, 1):
            for e in (1, 2, 3):
                a_, b_ = np.roll(M, 1, ax), np.roll(M, -e, ax); t = ~M & a_ & b_; Y[t] = np.roll(Y, 1, ax)[t]; C[t] = np.minimum(np.roll(C, 1, ax), np.roll(C, -e, ax))[t]; M |= t
        for _ in range(8):
            a, i0, i1, k0, k1 = rectangle(M)
            if (i1 - i0) * PAS < .10 or (k1 - k0) * PAS < .10: break
            y = Y[i0:i1, k0:k1].max(); h = np.percentile(C[i0:i1, k0:k1], 3) - y; M[i0:i1, k0:k1] = False
            if h >= HMIN: Z.append((lo[0] + i0 * PAS + .01, lo[0] + i1 * PAS - .01, lo[2] + k0 * PAS + .01, lo[2] + k1 * PAS - .01, y, h - .01, T[c[1]][1]))
    if not Z: return None
    Z = [z for z in Z if z[4] >= SOL.get(k, 0)]; t = {m['noeud'] for m in f['mobiles'] if 'course' in m}
    if any(z[6] in t for z in Z): Z = [z for z in Z if z[6] in t]  # un meuble à tiroirs range dans ses tiroirs
    V = [(b - a) * (d - c) * h for a, b, c, d, _, h, _ in Z]; Z = [z for z, v in zip(Z, V) if v >= .35 * max(V)]
    if not Z: return None
    # une place ne suit qu'une partie coulissante : un battant ou un couvercle ne porte rien
    Z = [z for z in Z if z[6] == k or z[6] in t]
    if not Z: return None
    # une place garde la même taille partout dans le meuble : on part de la largeur visée, bornée par les volumes trouvés
    aire = [(b - a) * (d - c) for a, b, c, d, *_ in Z]; Z = [z for z, s in zip(Z, aire) if s >= .22 * max(aire)]
    lx, lz, ly = min(min(COTE, b - a) for a, b, *_ in Z), min(min(COTE + .06, d - c) for _, _, c, d, *_ in Z), min(min(.60, z[5]) for z in Z); P = []
    for a, b, c, d, y, h, n in Z:
        m, q = max(1, int((b - a + .012) / (lx + .005))), max(1, int((d - c + .012) / (lz + .005)))
        for j in range(q):
            for i in range(m): P.append(((a + (b - a) * (i + .5) / m), y, -(c + (d - c) * (j + .5) / q), n if n != k else None))
    P.sort(key=lambda p: (round(p[1], 2), p[3] or '', -round(p[2], 2), p[0])); P = P[:24]; vol = len(P) * lx * ly * lz * 1000
    return dict(kg=int(max(2, min(120, round(vol * .35)))), places=[[round(float(v), 3) for v in p[:3]] for p in P], parties=[p[3] for p in P], dim=[round(float(v), 3) for v in (lx, ly, lz)])


if __name__ == '__main__':
    import glob
    for ch in sorted(glob.glob(os.path.expanduser('~/.cache/roader-travail/catalogue/fiches/*.json'))):
        for f in json.load(open(ch))['objets']:
            if len(sys.argv) > 1 and f['cle'] not in sys.argv[1:]: continue
            m = mesure(f)
            if m: print(f['cle'], m['kg'], 'kg', len(m['places']), 'places', m['dim'], 'planchers', sorted({p[1] for p in m['places']}), sorted({p.split('__')[1] for p in m['parties'] if p}))
            elif f.get('conteneur') or f.get('contenus'): print('  sans place :', f['cle'])
