"""Les huit moteurs de packages/content/src/mecanique.ts, un GLB chacun : moteur_<clé>.glb.

Usage : blender -b --python-exit-code 1 -P moteurs.py [-- clé ...]
Origine : axe du vilebrequin, au milieu du bloc. +Y : côté courroies (avant du véhicule), -Y : volant moteur et boîte.
Le ventilateur est une pièce à part (axe Y) pour tourner.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieces import *
import base

AV = R(-PI / 2, 'X')          # z local vers +Y
AR = R(PI / 2, 'X')

# Organes qui se démontent à la main : un nœud chacun, dans le repère du moteur.
ORGANES = {}


def organe(p, genre):
    """Pièce démontable du moteur en cours : « alternateur », « courroie » ou « bougies »."""
    if genre not in ORGANES:
        q = Piece(genre + '_' + ORGANES['cle'], extras={'organe': genre})
        q.sol = None
        ORGANES[genre] = q
    return ORGANES[genre]


def cote_x(s):
    """z local vers +X (s = 1) ou -X."""
    return R(PI / 2 * s, 'Y')


# ------------------------------------------------------------------ organes communs
def boulon(p, q, d, r=0.0055, h=0.005, mat='acier'):
    M = dans_axe(q, V(q) + V(d))
    p.tour([(r * 1.45, 0), (r * 1.38, 0.0014)], mat, 9, M)
    p.tour([(r, 0.001), (r, h * 0.85), (r * 0.82, h)], mat, 6, M)


def poulie(p, c, r, l=0.022, gorges=1, mat='acier', moyeu_=None):
    M = T(*c) @ AV
    pr = [(0, -l / 2), (r, -l / 2)]
    for k in range(gorges):
        a = -l / 2 + l * (k + 0.12) / gorges
        b = -l / 2 + l * (k + 0.88) / gorges
        pr += [(r, a), (r * 0.90 - 0.002, (a + b) / 2 - 0.002), (r * 0.90 - 0.002, (a + b) / 2 + 0.002), (r, b)]
    pr += [(r, l / 2), (r * 0.80, l / 2), (r * 0.74, l * 0.12), (r * 0.40, l * 0.12), (r * 0.34, l * 0.52), (0, l * 0.56)]
    p.tour(pr, mat, 40, M)
    boulon(p, V(c) + V((0, l * 0.55, 0)), (0, 1, 0), min(0.011, r * 0.25), 0.010)


def enveloppe(cercles, n=48):
    """Contour convexe tendu autour de cercles (x, z, r)."""
    P = [(x + r * math.cos(2 * PI * k / n), z + r * math.sin(2 * PI * k / n)) for x, z, r in cercles for k in range(n)]
    P = sorted(set(P))

    def demi(q):
        h = []
        for a in q:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (a[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (a[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(a)
        return h
    b, t = demi(P), demi(P[::-1])
    return b[:-1] + t[:-1]


def courroie(p, cercles, y, l=0.011):
    p = organe(p, 'courroie')
    pts = reech(enveloppe(cercles), 90)
    Q = np.array([(x, y, z) for x, z in pts])
    t = np.roll(Q, -1, 0) - np.roll(Q, 1, 0)
    N = np.cross(t, [0, 1, 0])
    c = Q.mean(0)
    if (N * (Q - c)).sum() < 0:
        N = -N
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    ruban(p, Q, N, l / 2, 0.0042, 'caoutchouc', 6, ferme=True)


def ventilateur(nom, c, r, pales=5, mat='noir'):
    p = Piece(nom, c, {'axe': 'Y'})
    p.sol = None
    M = T(*c) @ AV
    p.tour([(r * 0.26, -0.010), (r * 0.27, 0.0), (r * 0.24, 0.010), (r * 0.12, 0.016), (0, 0.017)], mat, 28, M)
    for k in range(pales):
        Q = M @ R(2 * PI * k / pales + 0.1 * (k % 2), 'Z')
        an = []
        for q in np.linspace(0.20, 1.0, 7):
            w = r * (0.13 + 0.10 * math.sin(q * 2.2))
            a = lerp(0.75, 0.42, q)
            seg = []
            for u in (-1, -0.5, 0, 0.5, 1):
                b = 0.010 * (1 - u * u)
                seg.append((u * w * math.cos(a), u * w * math.sin(a) + b))
            e = 0.0016
            an.append([V((r * q, y, z + e)) for y, z in seg] + [V((r * q, y, z - e)) for y, z in seg[::-1]])
        p.loft(an, mat, M=Q)
        for q in (0.24, 0.31):
            boulon(p, Q @ V((r * q, 0, 0.011)), (0, 1, 0), 0.004, 0.003)
    return p.finir()


def alternateur(p, c, r=0.062, l=0.105, s=1, dynamo=False):
    """Alternateur à ailettes, ou dynamo longue ; c : centre de la poulie."""
    p = organe(p, 'alternateur')
    x, y, z = c
    M = T(x, y - 0.018, z) @ AR
    if dynamo:
        r, l = 0.048, 0.19
        p.tour([(0, 0), (r * 0.96, 0), (r, 0.004), (r, 0.022), (r * 0.985, 0.023), (r * 0.985, l - 0.03), (r, l - 0.029), (r, l), (r * 0.9, l + 0.005), (0, l + 0.006)], 'noir', 36, M)
        for k in range(8):
            a = 2 * PI * k / 8
            p.boite((r * 0.62 * math.cos(a), r * 0.62 * math.sin(a), l + 0.006), (0.016, 0.007, 0.004), 'acier', 0, M=M @ R(0, 'Z'))
        p.anneau([(r * 0.985, 0.075), (r + 0.005, 0.075), (r + 0.005, 0.089), (r * 0.985, 0.089)], 'acier', 36, M)
    else:
        p.tour([(0, 0), (r * 0.80, 0), (r, 0.012), (r, l * 0.40), (r * 1.02, l * 0.41), (r * 1.02, l * 0.58), (r, l * 0.59), (r, l * 0.86), (r * 0.82, l), (0, l + 0.004)], 'alu', 36, M)
        for k in range(18):
            a = 2 * PI * k / 18
            for z0, z1 in ((0.010, l * 0.38), (l * 0.61, l * 0.92)):
                p.boite(((r + 0.001) * math.cos(a), (r + 0.001) * math.sin(a), (z0 + z1) / 2), (0.008, 0.0045, z1 - z0), 'alu', 0, M=M @ R(0, 'Z'))
        for k in range(12):
            a = 2 * PI * (k + 0.5) / 12
            p.boite((r * 0.58, 0, l + 0.003), (r * 0.34, 0.006, 0.006), 'noir', 0, M=M @ R(a, 'Z'))
        p.anneau([(r * 0.30, -0.007), (r * 0.98, -0.007), (r * 0.98, -0.0045), (r * 0.30, -0.0045)], 'acier', 30, M)
        p.cyl(M @ V((r * 0.55, 0, l)), M @ V((r * 0.55, 0, l + 0.022)), 0.005, 'laiton', 10)
    poulie(p, c, 0.036, 0.018)
    return M


def filtre_huile(p, c, d, r=0.038, l=0.095, mat='orange'):
    M = dans_axe(c, V(c) + V(d))
    p.tour([(r * 0.75, 0), (r * 1.02, 0.002), (r * 1.02, 0.009), (r * 0.98, 0.012), (r * 0.98, l * 0.80), (r * 0.90, l * 0.93), (r * 0.55, l), (0, l)], mat, 32, M)
    for k in range(14):
        p.boite(((r * 0.93) * math.cos(2 * PI * k / 14), (r * 0.93) * math.sin(2 * PI * k / 14), l * 0.885), (0.007, 0.010, 0.014), mat, 0.002, 1, M)


def demarreur(p, c, r=0.038, l=0.15):
    M = T(*c) @ AV
    p.tour([(0, -0.02), (r * 0.8, -0.02), (r * 0.85, 0.02), (r, 0.03), (r, l), (r * 0.9, l + 0.006), (0, l + 0.008)], 'noir', 28, M)
    q = V(c) + V((0, 0.02, r + 0.020))
    p.cyl(q, q + V((0, 0.075, 0)), 0.022, 'noir', 20, 0.002)
    for s in (-1, 1):
        p.cyl(q + V((s * 0.008, 0.075, 0)), q + V((s * 0.008, 0.092, 0)), 0.004, 'laiton', 8)


def durite(p, pts, r=0.017, collier=True, mat='caoutchouc', conge=0.05):
    ch = chemin(pts, conge, 7)
    p.tube(ch, r, mat, 14)
    if collier:
        for a, b in ((ch[0], ch[1]), (ch[-1], ch[-2])):
            d = (V(b) - V(a)).normalized()
            q = V(a) + d * 0.012
            M = dans_axe(q, q + d)
            p.anneau([(r * 0.98, -0.0045), (r + 0.0018, -0.0045), (r + 0.0018, 0.0045), (r * 0.98, 0.0045)], 'acier', 24, M)
            p.boite((r + 0.005, 0, 0), (0.008, 0.013, 0.009), 'acier', 0.001, 1, M)


def bougie_fil(p, q, d, tete, mat='noir'):
    """Bougie dans la culasse, antiparasite et fil jusqu'à l'allumeur."""
    p = organe(p, 'bougies')
    q, d = V(q), V(d).normalized()
    M = dans_axe(q, q + d)
    p.tour([(0.0095, 0), (0.0095, 0.007), (0.006, 0.008), (0.0055, 0.018)], 'email', 12, M)
    p.tour([(0.0075, 0.014), (0.0085, 0.020), (0.0082, 0.044), (0.0055, 0.052), (0.0035, 0.056)], mat, 14, M)
    a = q + d * 0.054
    p.tube(chemin([a, a + d * 0.035, *tete], 0.045, 7), 0.0036, mat, 7)


def allumeur(p, c, haut=0.12, n=4):
    """Allumeur vertical : corps, capsule, tête ; rend les départs de fil."""
    M = T(*c)
    p.tour([(0.017, 0), (0.017, haut * 0.30), (0.030, haut * 0.42), (0.031, haut * 0.60)], 'alu', 24, M)
    p.tour([(0.033, haut * 0.58), (0.034, haut * 0.66), (0.031, haut * 0.86), (0.025, haut * 0.95), (0, haut * 0.96)], 'noir', 28, M)
    p.tour([(0.021, 0), (0.021, 0.012), (0.008, 0.018), (0, 0.019)], 'acier', 20, T(c[0] + 0.045, c[1], c[2] + haut * 0.52) @ R(PI / 2, 'Y') @ T(0, 0, -0.008))
    out = []
    for k in range(n + 1):
        a = 2 * PI * k / n + 0.5
        b = V((0.021 * math.cos(a), 0.021 * math.sin(a), haut * 0.90)) if k < n else V((0, 0, haut * 0.94))
        q = V(c) + b
        p.tour([(0.0065, 0), (0.006, 0.014), (0.0045, 0.018), (0, 0.018)], 'noir', 12, T(*q))
        out.append(q + V((0, 0, 0.016)))
    return out


def tubulure(p, bouches, tronc, r, mat, sortie=None, rs=None, k=0.022, cible=2600, h=0.0062, brides=True, d=(-1, 0, 0), depart=0.045):
    """Collecteur coulé : chaque bouche sort selon d, plonge vers le tronc commun, raccords fondus."""
    d = np.array(d, float)
    B = [np.array(b, float) for b in bouches]
    tr = [np.array(t, float) for t in tronc]
    so = [np.array(s, float) for s in (sortie or [])]
    pts = np.array(B + tr + so)
    rs = rs or r * 1.2

    def champ(P):
        v = None
        for b in B:
            m = b + d * depart
            t = tr[0] + (tr[-1] - tr[0]) * np.clip(np.dot(b - tr[0], tr[-1] - tr[0]) / max(1e-9, np.dot(tr[-1] - tr[0], tr[-1] - tr[0])), 0, 1)
            a = union(capsule(P, b, m, r), capsule(P, m, t, r), 0.02)
            v = a if v is None else union(v, a, k)
        for a, b in zip(tr, tr[1:]):
            v = union(v, capsule(P, a, b, rs), k)
        for a, b in zip(so, so[1:]):
            v = union(v, capsule(P, a, b, rs), k)
        # coupe nette côté culasse
        return np.maximum(v, ((P - B[0]) @ -d))
    solide(p, champ, pts.min(0) - rs - 0.055, pts.max(0) + rs + 0.055, h, mat, cible)
    if brides:
        for b in B:
            M = dans_axe(b, b + d)
            p.plaque(rect(-r * 1.9, -r * 1.15, r * 1.9, r * 1.15, r * 0.9, 5), ep=0.008, mat=mat, b=0.0015, M=M @ T(0, 0, 0.008) @ R(PI / 2 if abs(d[2]) < 0.5 else 0, 'Z'))
            for s in (-1, 1):
                boulon(p, V(b) + V(d) * 0.008 + V((0, s * r * 1.5, 0)), d, 0.0048, 0.005, 'laiton')
    if so:
        a, b = V(so[-2]), V(so[-1])
        e = (b - a).normalized()
        M = dans_axe(b + e * (rs * 0.55), b + e)
        p.tour([(rs * 1.5, 0), (rs * 1.55, 0.002), (rs * 1.55, 0.010), (rs * 0.85, 0.010), (rs * 0.80, 0.0), (0, -0.01)], mat, 24, M)


def carburateur(p, c, e=1.0):
    """Carburateur inversé : cuve, corps, leviers, gicleurs."""
    x, y, z = c

    def champ(P):
        q = (P - np.array(c)) / e
        d = capsule(q, (0, 0, 0.0), (0, 0, 0.085), 0.026)
        d = union(d, boite_r(q, (0.036, 0.0, 0.050), (0.052, 0.060, 0.050), 0.009), 0.010)
        d = union(d, boite_r(q, (0, 0, 0.004), (0.085, 0.062, 0.010), 0.004), 0.004)
        d = union(d, boite_r(q, (0, 0, 0.080), (0.068, 0.068, 0.012), 0.006), 0.004)
        d = union(d, capsule(q, (-0.030, -0.030, 0.018), (-0.030, 0.034, 0.018), 0.0085), 0.006)
        return d * e
    solide(p, champ, V(c) - V((0.06, 0.05, 0.03)) * e, V(c) + V((0.08, 0.05, 0.12)) * e, 0.0048 * e, 'alu', 1500)
    A = lambda a, b, d: (x + a * e, y + b * e, z + d * e)
    p.cyl(A(-0.045, -0.02, 0.022), A(0.045, -0.02, 0.022), 0.003 * e, 'acier', 8)
    p.plaque([(-0.006, -0.004), (0.006, -0.004), (0.010, 0.030), (-0.004, 0.034)], ep=0.0025, mat='laiton', b=0, M=T(*A(-0.047, -0.02, 0.02)) @ R(PI / 2, 'Z') @ R(PI / 2, 'X') @ Matrix.Scale(e, 4))
    for a, b, d in ((0.064, 0.012, 0.045), (0.064, -0.014, 0.045), (0.02, 0.034, 0.06)):
        n = (1, 0, 0) if a > 0.06 else (0, 1, 0)
        p.vis(A(a - 0.004, b, d), n, 0.0055 * e, 'laiton', 0.005)
    for a, b in ((0.018, 0.022), (0.054, 0.022), (0.018, -0.022), (0.054, -0.022)):
        p.vis(A(a, b, 0.074), (0, 0, 1), 0.0035, 'acier', 0.003, 8)


def filtre_rond(p, c, r=0.115, h=0.062, mat='noir', bec=(1, 0.35), bouton_=True):
    M = T(*c)
    p.tour([(0.030, -0.012), (0.032, 0.0), (r * 0.94, 0.003), (r, 0.010), (r * 1.004, 0.013), (r * 1.004, 0.016), (r * 0.988, 0.018), (r * 0.988, h - 0.012), (r * 1.004, h - 0.010), (r * 1.004, h - 0.006),
            (r * 0.97, h), (r * 0.80, h + 0.003), (r * 0.76, h - 0.001), (r * 0.44, h + 0.001), (r * 0.40, h + 0.005), (0, h + 0.006)], mat, 56, M)
    d = V((bec[0], bec[1], 0)).normalized()
    a = V(c) + d * (r * 0.92) + V((0, 0, h * 0.45))
    an = []
    for t, w, k in ((0, 0.034, 0.020), (0.05, 0.030, 0.019), (0.12, 0.024, 0.021), (0.125, 0.021, 0.018), (0.09, 0.019, 0.016)):
        Q = repere(a + d * t, V((0, 0, 1)).cross(d), (0, 0, 1))
        an.append([Q @ V((u, v, 0)) for u, v in cercle(0, 0, w, 24, ry=k)])
    p.loft(an, mat)
    if bouton_:
        p.tour([(0.010, h + 0.004), (0.010, h + 0.010), (0.015, h + 0.012), (0.015, h + 0.020), (0.006, h + 0.024), (0, h + 0.024)], 'acier', 8, M)
    for k in range(3):
        q = 2 * PI * k / 3 + 0.9
        p.boite((r * 1.006 * math.cos(q), r * 1.006 * math.sin(q), h * 0.80), (0.008, 0.014, 0.024), 'acier', 0.0015, 1, M)
    p.aplat(rect(-0.030, -0.013, 0.030, 0.013), 'orange', M @ T(r * 0.58, 0, 0) @ R(PI / 2, 'Z'), h + 0.0016)
    p.texte('ROADER', M @ T(r * 0.58, 0, h + 0.0018) @ R(PI / 2, 'Z'), 0.0125, 'creme', 0.0002, 1)


def pompe_injection(p, c, n, l, r=0.034, enligne=False):
    """Pompe d'injection, rotative ou en ligne ; rend les départs de tuyaux."""
    x, y, z = c
    out = []
    if enligne:
        def champ(P):
            q = P - np.array(c)
            d = boite_r(q, (0, 0, 0), (0.078, l, 0.125), 0.012)
            d = union(d, boite_r(q, (0.006, 0, 0.068), (0.052, l * 0.94, 0.045), 0.008), 0.008)
            return union(d, capsule(q, (0, -l / 2 - 0.060, -0.01), (0, -l / 2, -0.01), 0.052), 0.014)
        solide(p, champ, (x - 0.07, y - l / 2 - 0.13, z - 0.08), (x + 0.07, y + l / 2 + 0.03, z + 0.11), 0.0068, 'alu', 2200)
        for i in range(n):
            q = V((x + 0.006, y + l * 0.88 * ((i + 0.5) / n - 0.5), z + 0.088))
            p.tour([(0.012, 0), (0.012, 0.012), (0.009, 0.013), (0.009, 0.026), (0.006, 0.032), (0, 0.032)], 'acier', 6, T(*q))
            out.append(q + V((0, 0, 0.030)))
        for i in range(n):
            boulon(p, (x + 0.039, y + l * 0.88 * ((i + 0.5) / n - 0.5), z + 0.03), (1, 0, 0), 0.0045)
        p.plaque(rect(-l * 0.32, -0.022, l * 0.32, 0.022, 0.006), ep=0.004, mat='alu', b=0.001, M=face_droite((x + 0.0425, y, z - 0.022)))
    else:
        def champ(P):
            q = P - np.array(c)
            d = capsule(q, (0, -0.07, 0), (0, 0.03, 0), r * 1.05)
            d = union(d, boite_r(q, (0, -0.02, r * 0.9), (r * 1.7, 0.095, r * 1.1), 0.008), 0.010)
            d = union(d, capsule(q, (0, 0.03, 0), (0, 0.055, 0), r * 0.75), 0.008)
            return union(d, boite_r(q, (0, 0.062, 0), (r * 3.0, 0.010, r * 2.4), 0.004), 0.004)
        solide(p, champ, (x - 0.07, y - 0.13, z - 0.06), (x + 0.07, y + 0.09, z + 0.09), 0.0062, 'alu', 1700)
        for i in range(n):
            a = PI * (0.15 + 0.7 * i / (n - 1))
            q = V((x + r * 0.62 * math.cos(a) * 1.1, y - 0.100, z + r * 0.62 * math.sin(a) - 0.004))
            p.tour([(0.0085, 0), (0.0085, 0.010), (0.006, 0.012), (0.006, 0.022), (0, 0.022)], 'acier', 6, T(*q) @ AR)
            out.append(q + V((0, -0.02, 0)))
        p.tube([(x, y, z + r * 1.7), (x, y, z + r * 1.95)], 0.006, 'acier', 8)
        p.boite((x + 0.014, y, z + r * 1.98), (0.045, 0.012, 0.004), 'acier', 0.001)
    return out


def turbo(p, c, r=0.056, axe=1):
    """Turbocompresseur : escargot chaud en fonte, escargot froid en alu, palier, soupape de décharge."""
    c = np.array(c, float)

    def volute(P, y0, rr, gros):
        q = P - c - np.array([0, y0, 0])
        a = np.arctan2(q[:, 2], q[:, 0])
        t = (a + PI) / (2 * PI)
        rt = gros * (0.42 + 0.58 * t)
        R_ = rr + rt * 0.35
        d = np.hypot(np.hypot(q[:, 0], q[:, 2]) - R_, q[:, 1]) - rt
        coeur = inter((np.hypot(q[:, 0], q[:, 2]) - rr, np.abs(q[:, 1]) - gros * 0.75), 0.006)
        bec = capsule(q, (-R_[0] * 0 - rr - gros * 0.35, 0, 0.0), (-rr - gros * 0.35, 0, rr * 1.5), gros * 0.92)
        return union(union(d, coeur, 0.008), bec, 0.012)
    b, h = c - r * 2.1, c + r * 2.1
    ch = lambda P: union(volute(P, -0.045 * axe, r * 0.66, r * 0.42), capsule(P - c, (0, -0.045 * axe, 0), (0, -0.092 * axe, 0), r * 0.50), 0.010)
    fr = lambda P: union(volute(P, 0.045 * axe, r * 0.74, r * 0.38), capsule(P - c, (0, 0.045 * axe, 0), (0, 0.095 * axe, 0), r * 0.52), 0.010)
    solide(p, ch, b, h, 0.0062, 'rouille', 2000)
    solide(p, fr, b, h, 0.0062, 'alu', 2000)
    M = T(*c) @ AV
    p.tour([(r * 0.62, -0.024), (r * 0.62, -0.018), (r * 0.42, -0.012), (r * 0.42, 0.012), (r * 0.70, 0.020), (r * 0.70, 0.026)], 'fonte', 28, M)
    for k in range(6):
        a = 2 * PI * k / 6
        boulon(p, M @ V((r * 0.60, 0, 0.0)) if False else T(*c) @ V((r * 0.64 * math.cos(a), -0.0195, r * 0.64 * math.sin(a))), (0, 1, 0), 0.0036, 0.004)
    q = V(c) + V((r * 1.35, 0.055 * axe, -r * 0.55))
    p.tour([(0.024, 0), (0.026, 0.004), (0.026, 0.014), (0.020, 0.024), (0, 0.026)], 'laiton', 24, T(*q) @ AV)
    p.tube([q, q + V((0, -0.05 * axe, 0.004)), V(c) + V((r * 0.9, -0.045 * axe, -r * 0.4))], 0.003, 'acier', 6)
    gaine(p, [V(c) + V((0, 0, r * 0.4)), V(c) + V((0, 0, r * 1.25)), V(c) + V((r * 1.4, 0.02, r * 1.3))], 0.0042, 'acier', 8)


# ------------------------------------------------------------------ moteurs en ligne
class Ligne:
    def __init__(s, p, n, pas_, hb, wb, ws, hh, wh, hc, rv, bloc='fonte', culasse='alu', carter='noir', hp=0.085):
        s.p, s.n, s.pas, s.hb, s.wb, s.ws, s.hh, s.wh, s.hc, s.rv, s.hp = p, n, pas_, hb, wb, ws, hh, wh, hc, rv, hp
        s.L = n * pas_ + 0.040
        s.y = [((n - 1) / 2 - i) * pas_ for i in range(n)]
        s.bas = -0.055
        s.top = hb + hh
        L = s.L

        def champ(P):
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            W = lerp(ws, wb, marche(z, 0.045, 0.110))
            d = inter((np.abs(x) - W, np.abs(y) - L / 2, z - hb, s.bas - z), 0.009)
            for yi in s.y:         # chemises qui bombent le bloc
                q = np.hypot(x, y - yi)
                d = union(d, np.maximum(q - wb - 0.010, np.maximum(z - hb + 0.022, 0.10 - z)), 0.014)
                d = union(d, np.maximum(np.hypot(y - yi - pas_ / 2, 0) - 0.005, np.maximum(np.abs(x) - ws - 0.004, np.maximum(z - 0.105, s.bas + 0.012 - z))), 0.008)
            # plans de joint, rampe d'huile, pattes
            d = union(d, inter((np.abs(x) - ws - 0.012, np.abs(y) - L / 2, np.abs(z - s.bas - 0.006) - 0.006), 0.003), 0.004)
            d = union(d, inter((np.abs(x) - wb - 0.012, np.abs(y) - L / 2, np.abs(z - hb + 0.007) - 0.007), 0.003), 0.004)
            d = union(d, capsule(P, (wb + 0.006, -L / 2 + 0.03, 0.135), (wb + 0.006, L / 2 - 0.03, 0.135), 0.013), 0.012)
            d = union(d, inter((np.abs(np.abs(x) - ws - 0.012) - 0.020, np.abs(y) - 0.042, np.abs(z - 0.02) - 0.036), 0.006), 0.012)
            # cloche côté boîte
            r = np.hypot(x, z - 0.01)
            d = union(d, inter((r - rv, np.abs(y + L / 2 + 0.010) - 0.012), 0.004), 0.018)
            return d
        solide(p, champ, (-rv - 0.02, -L / 2 - 0.035, min(s.bas, -rv) - 0.015), (rv + 0.02, L / 2 + 0.02, hb + 0.015), 0.0072 if n < 6 else 0.0088, bloc, 6000 if n < 6 else 7500)
        for k in range(10):       # boulons de cloche
            a = 2 * PI * k / 10 + 0.3
            boulon(p, (rv * 0.92 * math.cos(a), -L / 2 + 0.002, 0.01 + rv * 0.92 * math.sin(a)), (0, 1, 0), 0.0055, 0.005)
        for yi in s.y:            # pastilles de dessablage
            for q in (-1, 1):
                M = T(q * (wb + 0.0085), yi, 0.195 if hb > 0.25 else 0.170) @ cote_x(q)
                p.tour([(0.0185, 0.0), (0.0185, 0.0025), (0.0160, 0.003), (0.0150, 0.0005), (0, 0.0002)], 'acier', 20, M)
        # carter d'huile embouti
        zb = s.bas

        def carter_(P):
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            f = zb - hp * lerp(0.55, 1.0, marche(-y, -L * 0.10, L * 0.10))
            d = inter((np.abs(x) - ws + 0.012 - 0.10 * (z - zb), np.abs(y) - L / 2 + 0.014, z - zb, f - z), 0.018)
            d = np.maximum(d, z - zb)
            return union(d, inter((np.abs(x) - ws - 0.011, np.abs(y) - L / 2 - 0.001, np.abs(z - zb + 0.003) - 0.003), 0.0025), 0.006)
        solide(p, carter_, (-ws - 0.03, -L / 2 - 0.02, zb - hp - 0.02), (ws + 0.03, L / 2 + 0.02, zb + 0.012), 0.0075 if n < 6 else 0.009, carter, 1500)
        for q in (-1, 1):
            for yi in np.linspace(-L / 2 + 0.02, L / 2 - 0.02, n * 2 + 1):
                boulon(p, (q * (ws + 0.004), yi, zb - 0.006), (0, 0, -1), 0.0040, 0.004)
        boulon(p, (0.03, -L * 0.42, zb - hp * 0.6), (0.5, -1, 0), 0.009, 0.008, 'laiton')

    def culasse(s, mat='alu', bouches=True):
        p, L, z0 = s.p, s.L, s.hb

        def champ(P):
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            d = inter((np.abs(x) - s.wh, np.abs(y) - L / 2 + 0.004, z - s.top, z0 + 0.0035 - z), 0.006)
            for yi in s.y:
                for sg in (-1, 1):
                    d = union(d, capsule(P, (sg * s.wh * 0.8, yi, z0 + s.hh * 0.52), (sg * (s.wh + 0.012), yi, z0 + s.hh * 0.52), 0.027), 0.010)
                    d = union(d, capsule(P, (sg * (s.wh - 0.004), yi + s.pas / 2, z0 + 0.012), (sg * (s.wh - 0.004), yi + s.pas / 2, s.top - 0.008), 0.010), 0.008)
            return d
        solide(p, champ, (-s.wh - 0.05, -L / 2 - 0.01, z0 - 0.01), (s.wh + 0.05, L / 2 + 0.01, s.top + 0.01), 0.0072 if s.n < 6 else 0.0085, mat, 3600)
        # joint de culasse : lame claire qui dépasse
        p.boite((0, 0, z0 + 0.0018), (2 * s.wb + 0.030, L - 0.002, 0.0028), 'laiton', 0)
        s.port = lambda i, sg: (sg * (s.wh + 0.0115), s.y[i], z0 + s.hh * 0.52)

    def couvercle(s, style, mat, texte=None):
        p, L, z0 = s.p, s.L, s.top
        w = s.wh
        if style == 'tole':
            def champ(P):
                x, y, z = P[:, 0], P[:, 1], P[:, 2]
                d = inter((np.abs(x) - w + 0.016 + 0.22 * (z - z0), np.abs(y) - L / 2 + 0.018, z - z0 - s.hc, z0 - z), 0.020, 2.2)
                d = np.maximum(d, z0 - z)
                d = d - 0.003 * bosse(np.abs(x) - w * 0.42, 0, 0.008) * marche(L / 2 - np.abs(y), 0.035, 0.05) * marche(z, z0 + s.hc * 0.6, z0 + s.hc * 0.9)
                return union(d, inter((np.abs(x) - w + 0.004, np.abs(y) - L / 2 + 0.006, np.abs(z - z0 - 0.003) - 0.003), 0.0025), 0.005)
            solide(p, champ, (-w - 0.01, -L / 2 - 0.01, z0 - 0.008), (w + 0.01, L / 2 + 0.01, z0 + s.hc + 0.012), 0.0062, mat, 2200)
            for yi in np.linspace(-L * 0.28, L * 0.28, 2):
                p.tour([(0.015, -0.002), (0.015, 0.003), (0.008, 0.004)], 'acier', 18, T(0, yi, z0 + s.hc))
                boulon(p, (0, yi, z0 + s.hc + 0.003), (0, 0, 1), 0.0075, 0.009, 'chrome')
        elif style == 'ailettes':
            def champ(P):
                x, y, z = P[:, 0], P[:, 1], P[:, 2]
                d = inter((np.abs(x) - w + 0.004 + 0.10 * (z - z0), np.abs(y) - L / 2 + 0.008, z - z0 - s.hc + 0.35 * np.clip(np.abs(x) - w * 0.55, 0, 1), z0 - z), 0.010)
                nerv = np.clip(np.cos(x * 2 * PI / 0.0145), 0, 1) ** 1.5 * marche(w * 0.80 - np.abs(x), 0, 0.004) * marche(L / 2 - 0.055 - np.abs(y), 0, 0.01) * marche(z, z0 + s.hc * 0.5, z0 + s.hc * 0.8)
                return d * 0.8 - 0.0042 * nerv
            solide(p, champ, (-w - 0.01, -L / 2 - 0.01, z0 - 0.008), (w + 0.01, L / 2 + 0.01, z0 + s.hc + 0.015), 0.0042, mat, 6500)
            for sg in (-1, 1):
                for yi in np.linspace(-L / 2 + 0.035, L / 2 - 0.035, s.n):
                    boulon(p, (sg * (w - 0.012), yi, z0 + s.hc * 0.62), (0, 0, 1), 0.0048, 0.006)
        elif style == 'double':
            def champ(P):
                x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
                c = w - 0.040
                r = np.hypot(x - c, (z - z0 - s.hc + 0.046))
                d = inter((r - 0.044, np.abs(y) - L / 2 + 0.006, z0 - z), 0.008)
                d = union(d, inter((np.abs(x - c) - 0.042, np.abs(y) - L / 2 + 0.006, z - z0 - s.hc * 0.55, z0 - z), 0.004), 0.006)
                n_ = np.clip(np.cos((x - c) * 2 * PI / 0.011), 0, 1) * marche(0.018 - np.abs(x - c), 0, 0.003) * marche(L / 2 - 0.05 - np.abs(y), 0, 0.01)
                return d * 0.8 - 0.0022 * n_
            solide(p, champ, (-w - 0.012, -L / 2 - 0.01, z0 - 0.006), (w + 0.012, L / 2 + 0.01, z0 + s.hc + 0.012), 0.0045, mat, 8000)
            for sg in (-1, 1):
                for yi in np.linspace(-L / 2 + 0.025, L / 2 - 0.025, s.n + 1):
                    for e in (-0.036, 0.036):
                        boulon(p, (sg * (w - 0.040) + e, yi, z0 + s.hc * 0.50), (0, 0, 1), 0.0040, 0.006, 'chrome')
        elif style == 'individuels':
            for yi in s.y:
                q = np.array([0, yi, z0])
                solide(p, lambda P: inter((np.abs(P[:, 0]) - w + 0.010 + 0.12 * (P[:, 2] - z0), np.abs(P[:, 1] - yi) - s.pas * 0.46 + 0.08 * (P[:, 2] - z0), P[:, 2] - z0 - s.hc, z0 - P[:, 2]), 0.016),
                       (-w - 0.01, yi - s.pas / 2 - 0.01, z0 - 0.01), (w + 0.01, yi + s.pas / 2 + 0.01, z0 + s.hc + 0.012), 0.0078, mat, 620)
                for sg in (-1, 1):
                    p.boite((sg * (w - 0.012), yi, z0 + 0.012), (0.030, 0.034, 0.024), mat, 0.004)
                    boulon(p, (sg * (w - 0.008), yi, z0 + 0.024), (0, 0, 1), 0.0070, 0.009)
        zc = z0 + s.hc
        if texte:
            p.texte(texte, T(0, 0, zc + (0.0035 if style == 'ailettes' else 0.0008)) @ R(-PI / 2, 'Z'), min(0.042, w * 0.6), 'creme' if mat != 'alu' else 'noir', 0.0010, 2)
        # bouchon de remplissage
        x = 0 if style != 'double' else -(w - 0.040)
        q = (x, L / 2 - (0.055 if style != 'individuels' else s.pas / 2), zc - 0.001)
        p.tour([(0.020, 0), (0.019, 0.010)], mat, 24, T(*q))
        p.tour([(0.024, 0.009), (0.0245, 0.016), (0.022, 0.021), (0.010, 0.022), (0.010, 0.027), (0, 0.028)], 'noir', 24, T(*q))
        p.boite((0, 0, 0.026), (0.034, 0.007, 0.009), 'noir', 0.002, 1, T(*q))

    def face(s, r_vil=0.062, r_eau=0.052, alt=(0.135, 0.10), rv=0.0, nom=None, dynamo=False, eau=None, gorges=1, mat='alu', pales=5, y_vent=0.052):
        """Distribution, poulies, courroie, pompe à eau, alternateur, ventilateur."""
        p, y = s.p, s.L / 2
        ze = eau or s.hb - 0.055

        def champ(P):
            x, yy, z = P[:, 0], P[:, 1] - y, P[:, 2]
            W = lerp(s.ws - 0.004, s.wb + 0.004, marche(z, 0.03, s.hb * 0.7))
            d = inter((np.abs(x) - W, yy - 0.026, -yy - 0.002, z - s.hb + 0.004, s.bas + 0.002 - z), 0.010)
            d = union(d, inter((np.hypot(x, z) - 0.052, yy - 0.040, -yy), 0.008), 0.012)
            d = union(d, inter((np.hypot(x, z - ze) - 0.046, yy - 0.052, -yy), 0.008), 0.014)
            return union(d, capsule(P - np.array([0, y, 0]), (0, 0.030, ze), (s.wb + 0.045, 0.030, ze - 0.030), 0.020), 0.014)
        solide(p, champ, (-s.ws - 0.02, y - 0.012, s.bas - 0.01), (s.wb + 0.085, y + 0.07, s.hb + 0.01), 0.0064, mat, 2600)
        for x, z in ((-s.ws + 0.016, -0.035), (s.ws - 0.016, -0.035), (-s.wb + 0.010, 0.13), (s.wb - 0.010, 0.13), (-s.wb + 0.014, s.hb - 0.022), (s.wb - 0.014, s.hb - 0.022), (-0.045, ze + 0.028), (0.045, ze + 0.028)):
            boulon(p, (x, y + 0.025, z), (0, 1, 0), 0.0048, 0.006)
        yp = y + 0.066
        l = 0.018 * gorges + 0.004
        poulie(p, (0, yp, 0), r_vil, l, gorges, 'noir')
        poulie(p, (0, yp, ze), r_eau, l, gorges, 'acier')
        xa, za = alt[0], alt[1]
        alternateur(p, (xa, yp, za), dynamo=dynamo)
        courroie(p, [(0, 0, r_vil), (0, ze, r_eau), (xa, za, 0.036)], yp)
        # patte de tension
        p.tube([(xa - 0.02, y + 0.034, za + 0.066), (xa - 0.05, y + 0.034, za + 0.085), (s.wb * 0.7, y + 0.030, za + 0.075)], 0.006, 'acier', 6, ey=0.5)
        p.boite((s.wb + 0.012 + (xa - s.wb) / 2, y - 0.01, za - 0.055), (abs(xa - s.wb) + 0.03, 0.022, 0.018), 'fonte', 0.004)
        if rv:
            p.cyl((0, yp, ze), (0, yp + y_vent * 0.6, ze), 0.022, 'acier', 20, 0.002)
            ventilateur(nom, (0, yp + y_vent * 0.75, ze), rv, pales)
        s.ze = ze
        return yp

    def jauge(s, y=0.0, sg=1):
        p = s.p
        x = sg * (s.ws + 0.004)
        a = V((x, y, 0.075))
        p.tube(chemin([a, a + V((sg * 0.03, 0, 0.06)), a + V((sg * 0.028, 0.0, s.top - 0.04))], 0.04, 5), 0.0042, 'acier', 8)
        q = a + V((sg * 0.028, 0, s.top - 0.036))
        p.tube([q + V((0.011 * math.cos(t), 0, 0.012 + 0.011 * math.sin(t))) for t in np.linspace(0, 2 * PI, 15)[:-1]], 0.0026, 'orange', 6, ferme=True)

    def thermostat(s, sg=1):
        """Boîtier d'eau à l'avant de la culasse ; rend le départ de durite."""
        c = V((0.0, s.L / 2 - 0.006, s.hb + s.hh * 0.5))
        p = s.p
        solide(p, lambda P: union(capsule(P, tuple(c), tuple(c + V((0, 0.032, 0.008))), 0.027), capsule(P, tuple(c + V((0, 0.03, 0.010))), tuple(c + V((sg * 0.055, 0.055, 0.022))), 0.0165), 0.012), c - V((0.09, 0.03, 0.05)), c + V((0.09, 0.09, 0.07)), 0.0062, 'alu', 700)
        for q in (-1, 1):
            boulon(p, c + V((q * 0.030, 0.012, 0)), (0, 1, 0), 0.0048)
        return c + V((sg * 0.055, 0.055, 0.022))


def ancrages(p, s, xs, haut, long_, larg, devant=0.0, ech=None, adm=None, dh=None, db=None, baie=1):
    """Points de fixation, dans le repère du moteur."""
    A = Ancres.poser
    y1 = -s.L / 2 - 0.022 if hasattr(s, 'L') else s
    A('fixation_G', (-xs, 0, 0.0), (0, 0, -1))
    A('fixation_D', (xs, 0, 0.0), (0, 0, -1))
    A('boite', (0, y1, 0), (0, -1, 0))
    if ech:
        A('echappement', ech, (0, 0, -1))
    if adm:
        A('admission', adm, (0, 0, 1))
    if dh:
        A('durite_haute', dh, (0, 1, 0))
    if db:
        A('durite_basse', db, (0, 1, 0))
    # silentblocs
    for t in (-1, 1):
        x0 = (s.ws if hasattr(s, 'ws') else 0.10) + 0.020
        p.boite((t * (x0 + (xs - x0) / 2), 0, 0.022), (abs(xs - x0) + 0.05, 0.062, 0.012), 'acier', 0.003)
        p.boite((t * x0, 0, 0.040), (0.010, 0.055, 0.045), 'acier', 0.003)
        p.tour([(0.031, -0.028), (0.031, -0.024), (0.026, -0.020), (0.028, 0.008), (0.031, 0.012), (0.031, 0.016)], 'caoutchouc', 24, T(t * xs, 0, 0))
        boulon(p, (t * xs, 0, 0.028), (0, 0, 1), 0.0085, 0.010)


# ------------------------------------------------------------------ les huit
def quatre11(p):
    s = Ligne(p, 4, 0.092, 0.215, 0.066, 0.092, 0.062, 0.070, 0.052, 0.135)
    s.culasse('fonte')
    s.couvercle('tole', 'bleu')
    yp = s.face(0.058, 0.050, (0.138, 0.105), 0.135, 'ventilateur_quatre11', dynamo=True, mat='fonte', pales=4)
    dh = s.thermostat()
    # échappement et admission du même côté, comme sur les petits moteurs culbutés
    tubulure(p, [s.port(i, -1) for i in (0, 1, 2, 3)], [(-0.128, 0.10, 0.205), (-0.128, -0.10, 0.205)], 0.0165, 'rouille', [(-0.128, 0.0, 0.20), (-0.130, -0.01, 0.120)], 0.021)
    z = s.hb + 0.010
    tubulure(p, [(-0.080, y, z + 0.012) for y in (0.046, -0.046)], [(-0.138, 0.040, z + 0.030), (-0.138, -0.040, z + 0.030)], 0.017, 'alu', None, 0.019, brides=False, cible=1200)
    carburateur(p, (-0.138, 0, z + 0.052), 0.92)
    filtre_rond(p, (-0.095, 0.0, z + 0.140), 0.105, 0.050, 'noir', (0.1, 1))
    # allumage à droite
    t = allumeur(p, (0.100, 0.055, 0.120), 0.125)
    for i in range(4):
        q = (s.wh + 0.012, s.y[i] + 0.022, s.hb + s.hh * 0.42)
        bougie_fil(p, q, (1, 0, 0.35), [V(t[i]) + V((0.0, 0, 0.035)), t[i]])
    # bobine
    p.cyl((0.112, -0.04, 0.10), (0.112, -0.15, 0.10), 0.027, 'noir', 24, 0.003)
    p.cyl((0.112, -0.035, 0.10), (0.112, -0.012, 0.10), 0.010, 'noir', 14, 0.002)
    p.anneau([(0.0265, -0.008), (0.030, -0.008), (0.030, 0.008), (0.0265, 0.008)], 'acier', 24, T(0.112, -0.10, 0.10) @ AV)
    gaine(p, [(0.112, -0.012, 0.10), (0.125, 0.02, 0.14), t[4] + V((0, 0, 0.03)), t[4]], 0.0036, 'noir', 7)
    filtre_huile(p, (0.098, 0.115, 0.045), (1, 0, -0.25), 0.034, 0.085)
    demarreur(p, (-0.105, -s.L / 2 + 0.015, 0.035), 0.034, 0.14)
    s.jauge(-0.13, 1)
    ancrages(p, s, 0.200, 0.40, 0.55, 0.40, ech=(-0.131, -0.012, 0.095), adm=(-0.095, 0, z + 0.2), dh=dh, db=(0.111, s.L / 2 + 0.030, s.ze - 0.030))


def quatre16(p):
    s = Ligne(p, 4, 0.098, 0.245, 0.070, 0.098, 0.085, 0.080, 0.060, 0.145)
    s.culasse('alu')
    s.couvercle('ailettes', 'alu', 'ROADER 1600')
    yp = s.face(0.062, 0.054, (0.155, 0.130), 0.165, 'ventilateur_quatre16', pales=6)
    # carter de courroie crantée
    y = s.L / 2
    solide(p, lambda P: inter((np.abs(P[:, 0]) - lerp(0.055, 0.072, marche(P[:, 2], 0.27, 0.36)), np.abs(P[:, 1] - y - 0.018) - 0.017, P[:, 2] - s.top - 0.036, s.hb - 0.02 - P[:, 2]), 0.014), (-0.09, y - 0.01, s.hb - 0.04), (0.09, y + 0.05, s.top + 0.05), 0.0068, 'noir', 700)
    for k in range(5):
        p.boite((0, y + 0.0355, s.hb + 0.02 + k * 0.018), (0.085, 0.003, 0.006), 'noir', 0.0012)
    dh = (0.105, y + 0.045, s.hb + 0.065)
    gaine(p, [(0.06, y - 0.03, s.hb + 0.05), (0.085, y + 0.01, s.hb + 0.055), dh], 0.0165, 'alu', 14, 0.03)
    tubulure(p, [s.port(i, -1) for i in range(4)], [(-0.140, 0.075, 0.215), (-0.140, -0.075, 0.215)], 0.0185, 'rouille', [(-0.140, 0, 0.21), (-0.142, -0.02, 0.105)], 0.024, cible=3000)
    # admission alu, quatre conduits, carburateur double corps
    z = s.hb + 0.115
    tubulure(p, [s.port(i, 1) for i in range(4)], [(0.150, 0.060, z), (0.150, -0.060, z)], 0.0175, 'alu', None, 0.023, d=(1, 0, 0), cible=3000, k=0.026)
    carburateur(p, (0.150, 0.0, z + 0.022), 1.15)
    # boîte à air rectangulaire
    c = (0.105, 0.0, z + 0.152)
    solide(p, lambda P: inter((np.abs(P[:, 0] - c[0]) - 0.118, np.abs(P[:, 1] - c[1]) - 0.175, np.abs(P[:, 2] - c[2]) - 0.031), 0.022) - 0.0022 * bosse(P[:, 2] - c[2] - 0.004, 0, 0.005) - 0.003 * np.clip(np.cos((P[:, 0] - c[0]) * 2 * PI / 0.036), 0, 1) * marche(P[:, 2], c[2] + 0.015, c[2] + 0.03) * marche(0.15 - np.abs(P[:, 1]), 0, 0.01), (c[0] - 0.14, -0.20, c[2] - 0.05), (c[0] + 0.14, 0.20, c[2] + 0.05), 0.0062, 'noir', 4200)
    for sy in (-1, 1):
        boulon(p, (c[0], sy * 0.10, c[2] + 0.034), (0, 0, 1), 0.0085, 0.012, 'chrome')
    p.boite((c[0] + 0.05, 0, c[2] + 0.0335), (0.075, 0.11, 0.0012), 'orange', 0)
    p.texte('ROADER', T(c[0] + 0.05, 0, c[2] + 0.0344) @ R(-PI / 2, 'Z'), 0.022, 'creme', 0.0003, 2)
    durite(p, [(c[0] + 0.03, 0.17, c[2]), (c[0] + 0.03, 0.25, c[2] - 0.01), (c[0] + 0.05, 0.33, c[2] - 0.05)], 0.026, True, 'noir')
    # allumage : allumeur en bout d'arbre à cames
    t = allumeur(p, (-0.090, -0.150, s.hb + 0.020), 0.13)
    for i in range(4):
        q = (-s.wh - 0.002, s.y[i] + 0.026, s.top - 0.012)
        bougie_fil(p, q, (-0.6, 0, 1), [V((-0.125, s.y[i] * 0.6 - 0.05, s.top + 0.085)), V(t[i]) + V((0, 0, 0.03)), t[i]])
    filtre_huile(p, (0.106, -0.07, 0.030), (1, 0, -0.15), 0.038, 0.095)
    demarreur(p, (-0.112, -s.L / 2 + 0.015, 0.040))
    # pompe à essence et tuyau
    p.tour([(0.026, 0), (0.030, 0.012), (0.034, 0.016), (0.034, 0.024), (0.026, 0.030), (0.020, 0.044), (0, 0.047)], 'alu', 24, T(0.112, 0.085, 0.115) @ cote_x(1))
    gaine(p, [(0.150, 0.085, 0.125), (0.185, 0.085, 0.18), (0.20, 0.03, z + 0.06), (0.205, 0.0, z + 0.085)], 0.0045, 'caoutchouc', 8)
    s.jauge(-0.16, 1)
    ancrages(p, s, 0.235, 0.5, 0.6, 0.5, ech=(-0.1425, -0.025, 0.075), adm=(0.155, 0.33, c[2] - 0.05), dh=dh, db=(0.115, y + 0.030, s.ze - 0.030), baie=2)


def diesel(p, turbo_=False):
    n = 'turbo25' if turbo_ else 'diesel21'
    s = Ligne(p, 4, 0.108 if not turbo_ else 0.112, 0.285, 0.078, 0.110, 0.095, 0.086, 0.062 if not turbo_ else 0.078, 0.165, bloc='fonte', hp=0.10)
    s.culasse('fonte' if not turbo_ else 'alu')
    s.couvercle('tole' if not turbo_ else 'ailettes', 'noir' if not turbo_ else 'alu', None if not turbo_ else 'TURBO 2.5')
    s.face(0.072, 0.058, (0.172, 0.215), 0.185, 'ventilateur_' + n, gorges=2, pales=7 if turbo_ else 6)
    dh = s.thermostat(-1)
    y = s.L / 2
    # pompe rotative entraînée par la distribution
    xp = s.wb + 0.062
    d = pompe_injection(p, (xp, 0.075, 0.150), 4, 0.1, 0.037)
    for i in range(4):
        q = V((0.030, s.y[i] + 0.010, s.top + 0.004)) if not turbo_ else V((s.wh - 0.004, s.y[i] + 0.012, s.top - 0.020))
        if not turbo_:
            q = V((s.wh + 0.004, s.y[i] + 0.012, s.top - 0.018))
        M = dans_axe(q, q + V((0.55, 0, 1)))
        p.tour([(0.013, -0.01), (0.013, 0.012), (0.010, 0.014), (0.010, 0.040), (0.0065, 0.046), (0.0065, 0.058), (0, 0.058)], 'laiton', 6, M)
        e = M @ V((0, 0, 0.058))
        ch = [e, e + V((0.03, 0, 0.032)), V((xp + 0.040 + i * 0.007, s.y[i] * 0.4 - 0.05, s.hb - 0.01 - i * 0.012)), V(d[i]) + V((0, -0.035 - i * 0.004, 0.012)), d[i]]
        p.tube(chemin(ch, 0.035, 6), 0.0032, 'acier', 7)
        if i < 3:      # retours de gazole
            f = V((s.wh + 0.030, s.y[i + 1] + 0.012, s.top + 0.012))
            g = V((s.wh + 0.030, s.y[i] + 0.012, s.top + 0.012))
            p.tube([g, (g + f) / 2 + V((0.012, 0, 0.012)), f], 0.0030, 'caoutchouc', 6)
    # filtre à gazole
    c = V((xp + 0.012, -0.135, 0.235))
    p.tour([(0.012, -0.115), (0.040, -0.105), (0.041, -0.02), (0.044, -0.016), (0.044, 0.0), (0.036, 0.010), (0.012, 0.014), (0, 0.016)], 'noir' if not turbo_ else 'orange', 30, T(*c))
    p.boite(c + V((-0.03, 0, 0.012)), (0.05, 0.03, 0.03), 'alu', 0.005)
    gaine(p, [c + V((0.02, 0, 0.018)), c + V((0.03, 0.05, 0.05)), V((xp + 0.02, 0.02, 0.24)), V((xp + 0.01, 0.06, 0.205))], 0.0055, 'caoutchouc', 8)
    if turbo_:
        tr = (-0.185, 0.02, 0.285)
        tubulure(p, [s.port(i, -1) for i in range(4)], [(-0.150, 0.10, 0.300), (-0.150, -0.10, 0.300)], 0.0195, 'rouille', [(-0.150, -0.025, 0.30), (-0.190, -0.025, 0.300)], 0.026, cible=3000)
        turbo(p, (-0.215, 0.020, 0.262), 0.062)
        gaine(p, [(-0.215, -0.072, 0.262), (-0.215, -0.125, 0.255), (-0.205, -0.15, 0.10)], 0.027, 'rouille', 16, 0.06)
        # plénum d'admission et tuyau d'air
        solide(p, lambda P: union(inter((np.abs(P[:, 0] - 0.158) - 0.036, np.abs(P[:, 1]) - 0.215, np.abs(P[:, 2] - s.hb - 0.105) - 0.034), 0.022), np.minimum.reduce([capsule(P, s.port(i, 1), (0.150, s.y[i], s.hb + 0.095), 0.021) for i in range(4)]), 0.016), (0.07, -0.25, s.hb - 0.02), (0.22, 0.25, s.hb + 0.17), 0.0070, 'alu', 3600)
        gaine(p, [(-0.215, 0.115, 0.262), (-0.215, 0.215, 0.300), (-0.17, 0.262, 0.40), (0.05, 0.270, 0.475), (0.155, 0.262, 0.42), (0.158, 0.21, s.hb + 0.105)], 0.026, 'noir', 18, 0.09)
        for a, b in (((-0.215, 0.118, 0.262), (0, 1, 0)), ((0.158, 0.222, s.hb + 0.105), (0, -1, 0))):
            M = dans_axe(a, V(a) + V(b))
            p.anneau([(0.0255, 0), (0.029, 0), (0.029, 0.012), (0.0255, 0.012)], 'orange', 26, M)
        ech = (-0.205, -0.15, 0.09)
        adm = (-0.215, 0.06, 0.262)
    else:
        tubulure(p, [s.port(i, -1) for i in range(4)], [(-0.148, 0.11, 0.255), (-0.148, -0.11, 0.255)], 0.0195, 'rouille', [(-0.148, -0.03, 0.25), (-0.150, -0.05, 0.115)], 0.025, cible=3000)
        # tubulure d'admission au-dessus de l'échappement et grand filtre à bain d'huile
        ech = (-0.151, -0.052, 0.085)
        c = V((-0.150, 0.035, s.hb + 0.075))
        gaine(p, [c + V((0.02, 0, 0.03)), c + V((0.03, 0, 0.085)), (-0.05, 0.035, s.top + 0.080), (-0.02, 0.0, s.top + 0.078)], 0.024, 'noir', 16, 0.05)
        solide(p, lambda P: union(capsule(P, (-0.128, 0.155, s.hb + 0.085), (-0.128, -0.155, s.hb + 0.085), 0.024), np.minimum.reduce([capsule(P, (-0.095, yy, s.hb + 0.066), (-0.128, yy, s.hb + 0.085), 0.019) for yy in s.y]), 0.014), (-0.17, -0.20, s.hb + 0.02), (-0.06, 0.20, s.hb + 0.13), 0.0066, 'alu', 2000)
        p.tour([(0.0, -0.085), (0.075, -0.085), (0.080, -0.080), (0.080, 0.020), (0.084, 0.022), (0.084, 0.034), (0.080, 0.036), (0.078, 0.060), (0.055, 0.078), (0, 0.082)], 'noir', 40, T(0.02, -0.02, s.top + s.hc + 0.095) @ AV)
        for yy in (-0.06, 0.02):
            p.anneau([(0.079, yy - 0.006), (0.0825, yy - 0.006), (0.0825, yy + 0.006), (0.079, yy + 0.006)], 'acier', 40, T(0.02, -0.02, s.top + s.hc + 0.095) @ AV)
        for yy in (-0.07, 0.015):
            p.boite((0.02, -0.02 + yy, s.top + s.hc + 0.008), (0.05, 0.018, 0.03), 'acier', 0.003)
        adm = (0.02, 0.07, s.top + s.hc + 0.10)
    filtre_huile(p, (-0.118, 0.13, 0.060), (-1, 0, -0.35), 0.044, 0.115, 'bleu' if not turbo_ else 'orange')
    demarreur(p, (-0.125, -s.L / 2 + 0.015, 0.02), 0.045, 0.18)
    # pompe à vide
    p.tour([(0.045, 0), (0.048, 0.004), (0.048, 0.03), (0.040, 0.040), (0, 0.043)], 'alu', 28, T(0.045, y + 0.026, s.hb - 0.140) @ AV)
    s.jauge(-0.19, 1)
    ancrages(p, s, 0.265, 0.6, 0.65, 0.55, ech=ech, adm=adm, dh=dh, db=(0.123, y + 0.030, s.ze - 0.030), baie=2)


def six30(p):
    s = Ligne(p, 6, 0.100, 0.255, 0.072, 0.100, 0.095, 0.105, 0.062, 0.155, bloc='fonte', hp=0.095)
    s.culasse('alu')
    s.couvercle('double', 'alu')
    p.boite((0, 0, s.top + 0.012), (0.044, s.L - 0.03, 0.012), 'noir', 0.003)
    p.texte('ROADER   3.0', T(0, 0, s.top + 0.0185) @ R(-PI / 2, 'Z'), 0.028, 'plastique', 0.0010, 2)
    for i in range(6):         # antiparasites au creux des deux arbres
        q = (0, s.y[i], s.top + 0.014)
        p.tour([(0.014, 0), (0.014, 0.006), (0.009, 0.010), (0.009, 0.030), (0.0055, 0.036)], 'noir', 14, T(*q))
        p.tube(chemin([(0, s.y[i], s.top + 0.045), (0, s.y[i], s.top + 0.072), (0.012 - 0.004 * i, s.y[i] - 0.04, s.top + 0.078 + 0.002 * (i % 3)), (0.012 - 0.004 * i, -s.L / 2 + 0.01, s.top + 0.070), (0.012 - 0.004 * i, -s.L / 2 - 0.02, s.top + 0.03)], 0.025, 5), 0.0036, 'plastique', 6)
    s.face(0.066, 0.056, (0.165, 0.130), 0.190, 'ventilateur_six30', gorges=2, pales=7)
    y = s.L / 2
    # carter de chaîne, monte jusqu'aux arbres à cames
    solide(p, lambda P: inter((np.abs(P[:, 0]) - lerp(0.060, 0.100, marche(P[:, 2], 0.26, 0.34)), np.abs(P[:, 1] - y - 0.010) - 0.018, P[:, 2] - s.top - 0.045, s.hb - 0.02 - P[:, 2]), 0.014), (-0.12, y - 0.02, s.hb - 0.04), (0.12, y + 0.04, s.top + 0.06), 0.0072, 'alu', 800)
    dh = s.thermostat()
    # deux collecteurs trois-en-un en tube d'acier
    for g in ((0, 1, 2), (3, 4, 5)):
        ym = s.y[g[1]] - 0.03
        for j, i in enumerate(g):
            b = V(s.port(i, -1))
            p.tube(chemin([b, b + V((-0.050, 0, 0.004)), b + V((-0.085, (ym - b.y) * 0.45, -0.075)), V((-0.170 + (j - 1) * 0.020, ym + (1 - j) * 0.018, 0.125)), V((-0.165 + (j - 1) * 0.010, ym - 0.01, 0.060))], 0.055, 8), 0.0185, 'rouille', 14)
            M = dans_axe(b, b + V((-1, 0, 0)))
            p.plaque(rect(-0.034, -0.022, 0.034, 0.022, 0.018, 5), ep=0.008, mat='acier', b=0.001, M=M @ T(0, 0, 0.008) @ R(PI / 2, 'Z'))
            for sg in (-1, 1):
                boulon(p, b + V((-0.008, sg * 0.026, 0)), (-1, 0, 0), 0.0048, 0.006, 'laiton')
        p.tour([(0.038, -0.03), (0.034, 0.02), (0.026, 0.05), (0.026, 0.09)], 'rouille', 20, dans_axe((-0.165, ym - 0.01, 0.072), (-0.160, ym - 0.02, 0.0)))
    # trois carburateurs double corps horizontaux, six cornets polis
    for k in range(3):
        yc = (s.y[2 * k] + s.y[2 * k + 1]) / 2
        z = s.hb + s.hh * 0.52
        solide(p, lambda P: union(np.minimum(capsule(P, (0.115, yc + 0.045, z), (0.225, yc + 0.045, z + 0.012), 0.0265), capsule(P, (0.115, yc - 0.045, z), (0.225, yc - 0.045, z + 0.012), 0.0265)), boite_r(P, (0.185, yc, z + 0.004), (0.062, 0.115, 0.074), 0.012), 0.010), (0.09, yc - 0.085, z - 0.05), (0.265, yc + 0.085, z + 0.07), 0.0062, 'alu', 2300)
        for e in (-0.045, 0.045):
            M = dans_axe((0.232, yc + e, z + 0.0125), (0.30, yc + e, z + 0.020))
            p.anneau([(0.0225, 0.0), (0.0255, 0.0), (0.0265, 0.018), (0.031, 0.034), (0.0385, 0.044), (0.041, 0.043), (0.0395, 0.047), (0.034, 0.045), (0.027, 0.034), (0.0225, 0.018)], 'chrome', 32, M)
            p.tour([(0.0228, 0.004), (0, 0.004)], 'noir', 24, M)
            p.tour([(0.012, 0), (0.012, 0.008), (0.007, 0.012), (0, 0.012)], 'laiton', 12, T(0.185, yc + e * 0.6, z + 0.040))
        p.cyl((0.185, yc - 0.075, z - 0.028), (0.185, yc + 0.075, z - 0.028), 0.0042, 'acier', 8)
    p.tube([(0.200, s.y[0] + 0.02, s.top + 0.030), (0.200, s.y[-1] - 0.02, s.top + 0.030)], 0.0065, 'laiton', 10)
    for k in range(3):
        yc = (s.y[2 * k] + s.y[2 * k + 1]) / 2
        p.tube([(0.200, yc, s.top + 0.030), (0.196, yc, s.top - 0.004)], 0.005, 'laiton', 8)
    filtre_huile(p, (0.108, 0.17, 0.040), (1, 0, -0.35), 0.040, 0.105)
    demarreur(p, (0.118, -s.L / 2 + 0.015, 0.040))
    t = allumeur(p, (0.0, -s.L / 2 - 0.055, s.top - 0.060), 0.11, 6)
    s.jauge(-0.12, 1)
    ancrages(p, s, 0.255, 0.5, 0.85, 0.6, ech=(-0.160, s.y[4] - 0.045, -0.015), adm=(0.28, 0, s.top), dh=dh, db=(0.117, y + 0.030, s.ze - 0.030), baie=3)


def camion60(p):
    s = Ligne(p, 6, 0.140, 0.390, 0.102, 0.145, 0.105, 0.108, 0.085, 0.230, bloc='vert', hp=0.150, carter='vert')
    s.culasse('vert')
    s.couvercle('individuels', 'vert')
    s.face(0.100, 0.078, (0.225, 0.300), 0.265, 'ventilateur_camion60', gorges=2, mat='vert', pales=8, y_vent=0.070)
    dh = s.thermostat(-1)
    y = s.L / 2
    # portes de visite du bloc
    for i in range(3):
        yc = (s.y[2 * i] + s.y[2 * i + 1]) / 2
        p.plaque(rect(-0.105, -0.050, 0.105, 0.050, 0.015), ep=0.006, mat='vert', b=0.0015, M=repere((-0.1175, yc, 0.255), (0, -1, 0), (0, 0, 1)))
        for a in np.linspace(-0.09, 0.09, 4):
            for b in (-0.040, 0.040):
                boulon(p, (-0.1172, yc + a, 0.255 + b), (-1, 0, 0), 0.0050)
    # pompe d'injection en ligne, tuyaux jusqu'aux injecteurs
    xp = 0.195
    d = pompe_injection(p, (xp, -0.010, 0.185), 6, 0.33, enligne=True)
    p.boite((xp, 0.225, 0.150), (0.075, 0.08, 0.10), 'vert', 0.012)
    p.cyl((xp, 0.26, 0.175), (xp, y - 0.01, 0.175), 0.026, 'acier', 18, 0.003)
    for i in range(6):
        q = V((s.wh - 0.004, s.y[i] - 0.040, s.top - 0.01))
        M = dans_axe(q, q + V((0.45, 0, 1)))
        p.tour([(0.016, -0.02), (0.016, 0.018), (0.012, 0.020), (0.012, 0.052), (0.007, 0.060), (0.007, 0.070), (0, 0.070)], 'laiton', 6, M)
        e = M @ V((0, 0, 0.070))
        p.tube(chemin([e, e + V((0.035, 0, 0.040)), V((xp + 0.055, s.y[i] * 0.72, s.hb + 0.03)), V(d[i]) + V((0.012, 0, 0.055)), d[i]], 0.05, 7), 0.0042, 'acier', 8)
    # collecteurs massifs
    tubulure(p, [s.port(i, -1) for i in range(6)], [(-0.190, 0.34, 0.420), (-0.190, -0.34, 0.420)], 0.027, 'rouille', [(-0.190, -0.12, 0.415), (-0.195, -0.15, 0.22)], 0.036, cible=4200, h=0.0095, k=0.03, depart=0.06)
    solide(p, lambda P: union(inter((np.abs(P[:, 0] - 0.175) - 0.042, np.abs(P[:, 1]) - 0.40, np.abs(P[:, 2] - s.hb - 0.085) - 0.040), 0.026), np.minimum.reduce([capsule(P, s.port(i, 1), (0.165, s.y[i], s.hb + 0.075), 0.029) for i in range(6)]), 0.018), (0.08, -0.45, s.hb - 0.01), (0.25, 0.45, s.hb + 0.16), 0.0098, 'vert', 3200)
    # prise d'air et gros filtre cylindrique
    c = V((0.12, -0.13, s.top + s.hc + 0.140))
    M = T(*c) @ AV
    p.tour([(0, -0.20), (0.105, -0.20), (0.115, -0.192), (0.115, -0.17), (0.120, -0.168), (0.120, -0.150), (0.115, -0.148), (0.115, 0.17), (0.100, 0.186), (0, 0.19)], 'noir', 48, M)
    for yy in (-0.09, 0.10):
        p.anneau([(0.114, yy - 0.012), (0.119, yy - 0.012), (0.119, yy + 0.012), (0.114, yy + 0.012)], 'acier', 48, M)
        p.boite((c.x, c.y + yy, c.z - 0.122), (0.12, 0.028, 0.030), 'acier', 0.004)
        p.boite((c.x - 0.04, c.y + yy, c.z - 0.142), (0.02, 0.022, 0.05), 'acier', 0.003)
    gaine(p, [(0.12, 0.05, c.z), (0.12, 0.17, c.z), (0.165, 0.26, s.hb + 0.20), (0.175, 0.26, s.hb + 0.11)], 0.045, 'noir', 20, 0.10)
    p.tour([(0.046, 0), (0.050, 0.002), (0.050, 0.016), (0.046, 0.018)], 'acier', 28, T(0.175, 0.26, s.hb + 0.128))
    for q in (0.10, 0.22):       # deux filtres à huile
        filtre_huile(p, (-0.150, q, 0.070), (-1, 0, -0.8), 0.050, 0.150, 'creme')
    c = V((0.215, -0.31, 0.32))
    for k in (0, 1):
        p.tour([(0, -0.13), (0.036, -0.125), (0.042, -0.115), (0.042, -0.01), (0.046, -0.006), (0.046, 0.012), (0, 0.016)], 'noir', 28, T(c.x, c.y - 0.10 * k, c.z))
    p.boite(c + V((0, -0.05, 0.022)), (0.075, 0.20, 0.030), 'alu', 0.007)
    demarreur(p, (-0.170, -s.L / 2 + 0.015, 0.03), 0.062, 0.26)
    # compresseur d'air
    c = V((-0.190, 0.30, 0.10))
    p.boite(c, (0.10, 0.12, 0.10), 'fonte', 0.014)
    for k in range(5):
        p.boite(c + V((0, 0, 0.060 + k * 0.012)), (0.105, 0.105, 0.005), 'fonte', 0.0018)
    p.boite(c + V((0, 0, 0.128)), (0.09, 0.09, 0.020), 'alu', 0.005)
    gaine(p, [c + V((0, 0, 0.138)), c + V((-0.02, 0, 0.20)), c + V((-0.03, -0.25, 0.20)), c + V((-0.03, -0.35, 0.10))], 0.008, 'laiton', 8)
    # anneaux de levage
    for yy in (-y + 0.05, y - 0.05):
        p.plaque(chemin([(-0.03, 0), (0.03, 0), (0.022, 0.065), (-0.022, 0.065)], 0.02, 4, True), [cercle(0, 0.042, 0.012, 16)], 0.010, 'acier', b=0.002, M=repere((-0.06, yy, s.top - 0.005), (1, 0, 0), (0, 0, 1)))
    p.plaque(rect(-0.05, -0.025, 0.05, 0.025, 0.004), ep=0.002, mat='alu', M=repere((0.1055, 0.36, 0.30), (0, 1, 0), (0, 0, 1)) @ T(0, 0, 0.006))
    p.texte('RIVES 6000 D', repere((0.112, 0.36, 0.30), (0, 1, 0), (0, 0, 1)) @ T(0, 0, 0.0004), 0.0125, 'noir', 0.0003, 1)
    s.jauge(0.05, -1)
    ancrages(p, s, 0.330, 0.9, 1.1, 0.7, ech=(-0.196, -0.153, 0.18), adm=(0.12, -0.34, s.top + s.hc + 0.14), dh=dh, db=(0.147, y + 0.030, s.ze - 0.030), baie=3)


def bicylindre(p):
    """Bicylindre à plat refroidi par air : cylindres à ailettes, soufflante devant."""
    def carter_(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        d = inter((np.abs(x) - 0.088, np.abs(y) - 0.115, np.abs(z + 0.01) - 0.095), 0.030)
        d = union(d, inter((np.hypot(x, z) - 0.125, np.abs(y + 0.120) - 0.012), 0.005), 0.020)
        for s in (-1, 1):
            d = union(d, inter((np.abs(np.abs(x) - 0.088) - 0.012, np.hypot(y - s * 0.012, z) - 0.062), 0.005), 0.012)
        d = d - 0.004 * np.clip(np.cos(y * 2 * PI / 0.022), 0, 1) * marche(-z, 0.045, 0.07) * marche(0.09 - np.abs(y), 0, 0.01)
        return d * 0.85
    solide(p, carter_, (-0.14, -0.145, -0.14), (0.14, 0.13, 0.14), 0.0058, 'alu', 5200)
    for k in range(10):
        a = 2 * PI * k / 10
        boulon(p, (0.114 * math.cos(a), -0.108, 0.114 * math.sin(a)), (0, 1, 0), 0.0050)
    for s in (-1, 1):
        yc = 0.012 * s
        M = T(0, yc, 0) @ cote_x(s)
        # fût et ailettes : anneaux minces, culasse à ailettes carrées
        p.tour([(0.050, 0.085), (0.050, 0.215)], 'fonte', 32, M)
        for k in range(12):
            z = 0.098 + k * 0.0098
            p.anneau([(0.049, z), (0.080, z + 0.0008), (0.0808, z + 0.0016), (0.080, z + 0.0024), (0.049, z + 0.0034)], 'fonte', 40, M)
        solide(p, lambda P: union(boite_r(P, (s * 0.243, yc, 0), (0.060, 0.095, 0.100), 0.012), np.minimum(capsule(P, (s * 0.243, yc - 0.03, 0.05), (s * 0.243, yc - 0.045, 0.078), 0.020), capsule(P, (s * 0.243, yc + 0.03, -0.05), (s * 0.243, yc + 0.045, -0.078), 0.020)), 0.010), (s * 0.243 - 0.05, yc - 0.09, -0.11), (s * 0.243 + 0.05, yc + 0.09, 0.11), 0.0062, 'alu', 1000)
        for k in range(7):
            x = 0.219 + k * 0.0088
            p.plaque(rect(-0.074, -0.070, 0.074, 0.070, 0.022, 4), ep=0.0026, mat='alu', b=0.0006, M=T(s * x, yc, 0) @ cote_x(s))
        # cache-culbuteurs
        solide(p, lambda P: inter((np.abs(P[:, 1] - yc) - 0.052 + 0.25 * np.clip(s * P[:, 0] - 0.278, 0, 1), np.abs(P[:, 2]) - 0.050 + 0.25 * np.clip(s * P[:, 0] - 0.278, 0, 1), s * P[:, 0] - 0.316, 0.276 - s * P[:, 0]), 0.018), (s * 0.297 - 0.04, yc - 0.07, -0.07), (s * 0.297 + 0.04, yc + 0.07, 0.07), 0.0062, 'noir', 700)
        boulon(p, (s * 0.315, yc, 0), (s, 0, 0), 0.0085, 0.010, 'chrome')
        # tubes enveloppes, bougie et fil
        for dy in (-0.022, 0.022):
            p.cyl((s * 0.085, yc + dy, -0.062), (s * 0.228, yc + dy, -0.052), 0.0085, 'acier', 12)
        bougie_fil(p, (s * 0.236, yc + 0.045, 0.020), (0, 1, 0.25), [V((s * 0.17, 0.135, 0.150)), V((s * 0.03, 0.055, 0.165)), V((s * 0.012, 0.030, 0.120))])
        # pipe d'admission et échappement
        p.tube(chemin([(s * 0.243, yc - 0.050, 0.088), (s * 0.243, yc - 0.062, 0.135), (s * 0.14, -0.040, 0.172), (s * 0.020, -0.035, 0.170)], 0.055, 8), 0.0165, 'alu', 14)
        p.tube(chemin([(s * 0.243, yc + 0.052, -0.085), (s * 0.243, yc + 0.062, -0.130), (s * 0.20, -0.02, -0.158), (s * 0.12, -0.14, -0.160)], 0.05, 8), 0.0180, 'rouille', 14)
        p.tour([(0.028, 0), (0.028, 0.008), (0.020, 0.010)], 'rouille', 20, dans_axe((s * 0.243, yc + 0.055, -0.098), (s * 0.243, yc + 0.060, -0.12)))
        # tôle de guidage d'air
        p.plaque([(-0.080, 0.082), (0.080, 0.082), (0.080, 0.100), (0.0, 0.115), (-0.080, 0.100)], ep=0.0018, mat='noir', M=T(s * 0.155, yc, 0) @ R(PI / 2, 'X') @ R(0, 'Y')) if False else None
        an = [[V((s * x, yc + 0.088 * math.sin(t), 0.088 * math.cos(t) + (0.004 if x < 0.2 else 0))) for t in np.linspace(-1.25, 1.25, 15)] for x in (0.092, 0.15, 0.212)]
        p.loft(an, 'noir', ferme=False, fermer=False)
        p.loft([a[::-1] for a in an], 'noir', ferme=False, fermer=False)
    # carburateur central et filtre
    p.boite((0, -0.037, 0.170), (0.075, 0.050, 0.036), 'alu', 0.008, 2)
    carburateur(p, (0, -0.037, 0.186), 0.80)
    filtre_rond(p, (0.0, -0.045, 0.262), 0.082, 0.045, 'noir', (0.9, -0.5))
    p.tour([(0.024, 0), (0.024, 0.05), (0.027, 0.052), (0.027, 0.075), (0.018, 0.083), (0, 0.084)], 'noir', 24, T(0, 0.030, 0.082))
    # soufflante : volute, grille, turbine
    y0 = 0.150
    M = T(0, y0, 0.0) @ AV
    p.anneau([(0.150, -0.030), (0.156, -0.030), (0.160, 0.020), (0.154, 0.030), (0.146, 0.030), (0.150, 0.018)], 'noir', 56, M)
    for r in (0.045, 0.072, 0.099, 0.126):
        p.anneau([(r - 0.0016, 0.030), (r + 0.0016, 0.030), (r + 0.0016, 0.034), (r - 0.0016, 0.034)], 'acier', 48, M)
    for k in range(6):
        p.boite((0.085, 0, 0.0335), (0.130, 0.0045, 0.003), 'acier', 0, M=M @ R(2 * PI * k / 6, 'Z'))
    for k in range(4):
        a = 2 * PI * k / 4 + PI / 4
        p.cyl((0.150 * math.cos(a), 0.10, 0.150 * math.sin(a)), (0.150 * math.cos(a), y0, 0.150 * math.sin(a)), 0.008, 'alu', 10)
        p.tube([(0.080 * math.cos(a), 0.095, 0.080 * math.sin(a)), (0.150 * math.cos(a), 0.105, 0.150 * math.sin(a))], 0.009, 'alu', 8)
    p.cyl((0, 0.10, 0), (0, y0, 0), 0.024, 'acier', 20)
    ventilateur('ventilateur_bicylindre', (0, y0 - 0.004, 0), 0.138, 9, 'alu')
    alternateur(p, (0.0, 0.128, 0.0), 0.05, 0.02) if False else None
    demarreur(p, (0.075, -0.115, 0.115), 0.030, 0.12)
    filtre_huile(p, (-0.060, 0.075, -0.085), (-0.5, 0.3, -1), 0.026, 0.055)

    class S_:
        pass
    s = S_()
    s.L, s.ws = 0.24, 0.080
    ancrages(p, s, 0.185, 0.3, 0.3, 0.64, ech=(0.12, -0.14, -0.160), adm=(0, -0.045, 0.31))


def electro60(p):
    """Moteur électrique : stator à ailettes, onduleur, câbles haute tension."""
    r, L = 0.135, 0.30

    def champ(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        q = np.hypot(x, z)
        a = np.arctan2(z, x)
        ail = np.clip(np.cos(a * 34), -0.2, 1) * marche(L / 2 - 0.045 - np.abs(y), 0, 0.012)
        d = inter((q - r + 0.010 - 0.0085 * ail, np.abs(y) - L / 2 + 0.030), 0.006) * 0.75
        for sg in (-1, 1):
            d = union(d, inter((q - r - 0.004, np.abs(y - sg * (L / 2 - 0.022)) - 0.018), 0.006), 0.004)
        d = union(d, inter((q - 0.150, np.abs(y + L / 2 + 0.008) - 0.010), 0.004), 0.010)
        return d
    solide(p, champ, (-0.165, -L / 2 - 0.03, -0.165), (0.165, L / 2 + 0.02, 0.165), 0.0048, 'alu', 9000)
    for y, n in ((L / 2 - 0.004, (0, 1, 0)),):
        p.tour([(r * 0.90, 0), (r * 0.90, 0.006), (r * 0.70, 0.016), (r * 0.36, 0.020), (r * 0.34, 0.034), (r * 0.26, 0.038), (0, 0.040)], 'alu', 44, T(0, y, 0) @ AV)
        for k in range(8):
            a = 2 * PI * k / 8
            boulon(p, (r * 0.93 * math.cos(a), y + 0.0, r * 0.93 * math.sin(a)), n, 0.0055, 0.007)
        for k in range(6):
            a = 2 * PI * k / 6
            boulon(p, (r * 0.50 * math.cos(a), y + 0.018, r * 0.50 * math.sin(a)), n, 0.0040, 0.005)
    for k in range(10):
        a = 2 * PI * k / 10
        boulon(p, (0.139 * math.cos(a), -L / 2 + 0.0015, 0.139 * math.sin(a)), (0, 1, 0), 0.0055)
    p.cyl((0, -L / 2 - 0.018, 0), (0, -L / 2 - 0.05, 0), 0.020, 'acier', 20, 0.002)
    for k in range(16):
        p.boite((0.0205 * math.cos(2 * PI * k / 16), -L / 2 - 0.035, 0.0205 * math.sin(2 * PI * k / 16)), (0.004, 0.030, 0.004), 'acier', 0)
    # onduleur
    c = (0, 0.005, 0.205)

    def ond(P):
        x, y, z = P[:, 0], P[:, 1] - c[1], P[:, 2] - c[2]
        d = inter((np.abs(x) - 0.128, np.abs(y) - 0.158, np.abs(z) - 0.050), 0.014)
        d = d * 0.8 - 0.0055 * np.clip(np.cos(x * 2 * PI / 0.018), 0, 1) ** 1.4 * marche(z, 0.03, 0.045) * marche(0.105 - np.abs(x), 0, 0.004) * marche(0.128 - np.abs(y), 0, 0.01)
        return union(d, inter((np.abs(x) - 0.134, np.abs(y) - 0.164, np.abs(z - 0.012) - 0.004), 0.002), 0.003)
    solide(p, ond, (-0.15, -0.18, 0.14), (0.15, 0.19, 0.27), 0.0050, 'alu', 7500)
    for sx in (-1, 1):
        for y in np.linspace(-0.145, 0.150, 5):
            boulon(p, (sx * 0.129, y + 0.002, c[2] + 0.016), (0, 0, 1), 0.0036, 0.004)
        p.boite((sx * 0.085, 0.10, 0.148), (0.030, 0.045, 0.040), 'alu', 0.005)
        p.boite((sx * 0.085, -0.09, 0.148), (0.030, 0.045, 0.040), 'alu', 0.005)
    p.plaque(rect(-0.050, -0.030, 0.050, 0.030, 0.005), ep=0.001, mat='creme', M=T(0, 0, 0) @ face_droite((0.1285, 0.02, 0.190)) @ T(0, 0, 0.002))
    p.texte('60 kW  400 V', face_droite((0.1310, 0.02, 0.200)), 0.0135, 'noir', 0.0002, 1)
    A = face_droite((0.1308, -0.008, 0.180))
    p.aplat([(0, 0.013), (-0.013, -0.009), (0.013, -0.009)], 'ocre', A, 0.0002)
    p.aplat([(0.0015, 0.009), (-0.004, 0.0005), (0, 0.0005), (-0.0015, -0.007), (0.004, 0.0022), (0.0004, 0.0022)], 'noir', A, 0.0005)
    # câbles haute tension orange, presse-étoupes
    for k in range(3):
        x = -0.045 + k * 0.045
        a = V((x, -0.158, 0.198))
        p.tour([(0.0165, 0), (0.0165, 0.012), (0.013, 0.014), (0.013, 0.026), (0.009, 0.030)], 'noir', 6, T(*a) @ AR)
        p.tube(chemin([a, a + V((0, -0.05, 0)), a + V((0.0, -0.075, -0.06)), V((x * 1.4, -0.176, 0.098))], 0.045, 7), 0.0088, 'orange', 12)
        p.tour([(0.0165, 0), (0.0165, 0.012), (0.012, 0.020)], 'noir', 6, dans_axe((x * 1.4, -0.150, 0.086), (x * 1.4, -0.176, 0.098)))
    for k in (-1, 1):
        a = V((k * 0.050, 0.170, 0.205))
        p.tour([(0.019, -0.008), (0.019, 0.010), (0.015, 0.013), (0.015, 0.030), (0.010, 0.034)], 'orange', 20, T(*a) @ AV)
        p.tube(chemin([a, a + V((0, 0.07, 0)), a + V((k * 0.05, 0.10, -0.05)), a + V((k * 0.13, 0.08, -0.12))], 0.05, 7), 0.0105, 'orange', 12)
    p.boite((0, 0.172, 0.190), (0.034, 0.024, 0.022), 'noir', 0.003)
    # raccords d'eau
    for k in (-1, 1):
        durite(p, [(-0.128, k * 0.075, 0.205), (-0.175, k * 0.075, 0.205), (-0.205, k * 0.075 + 0.06, 0.17), (-0.205, 0.22 + k * 0.03, 0.11)], 0.0115, True)

    class S_:
        pass
    s = S_()
    s.L, s.ws = L - 0.005, 0.110
    ancrages(p, s, 0.215, 0.3, 0.4, 0.4, dh=(-0.205, 0.25, 0.11), db=(-0.205, 0.19, 0.11))


TOUS = {'bicylindre': (bicylindre, 'Bicylindre 0,6 L', 1), 'quatre11': (quatre11, 'Quatre-cylindres 1,1 L', 1), 'quatre16': (quatre16, 'Quatre-cylindres 1,6 L', 2), 'diesel21': (diesel, 'Diesel 2,1 L', 2),
        'turbo25': (lambda p: diesel(p, True), 'Turbo diesel 2,5 L', 2), 'six30': (six30, 'Six-cylindres 3,0 L', 3), 'camion60': (camion60, 'Diesel de camion 6,0 L', 3), 'electro60': (electro60, 'Moteur électrique 60 kW', 1)}

if __name__ == '__main__':
    cles = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    base.FACTEUR[0] = 0.60
    for k in cles or TOUS:
        f, titre, baie = TOUS[k]
        vider()
        chrono('')
        p = Piece('moteur_' + k, extras={'moteur': k, 'baie': baie})
        p.sol = None
        ORGANES.clear()
        ORGANES['cle'] = k
        f(p)
        p.finir()
        for q in list(ORGANES.values())[1:]:
            q.finir()
        chrono(k)
        exporter('moteur_' + k, titre, {'genre': 'moteur', 'moteur': k, 'baie': baie}, sol=None, niveaux=((0.28, 90),))
