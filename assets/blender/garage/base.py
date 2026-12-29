"""Outils communs du garage : carrosseries continues, découpe en panneaux, ancrages, niveaux de détail, export.

Une carrosserie est un champ de distance (fonction de points numpy -> distance signée) : les congés sont continus et la
normale vient du champ, pas des triangles. La surface est maillée une fois, puis découpée le long de contours exacts ;
chaque panneau reçoit un bord roulé. Repère Blender : X à droite, Y devant, Z en haut, mètres.
"""
import json
import math
import os
import struct
import sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import commun
import greffe
import lanieres
from commun import (V, PI, MATERIAUX, materiau, lerp, borne, pas, chemin, rect, cercle, arc, aire, repere, dans_axe,
                    face_conducteur, face_avant_, face_droite, motif, triangles)

GARAGE = os.path.join(commun.SORTIE, 'garage')
# teintes de repli ; le client a sa propre table pour les mêmes noms
MATERIAUX.update({'rouille': ('#7a3f22', 0.0, 0.95, 1, 0), 'fonte': ('#5b524b', 0.6, 0.6, 1, 0), 'recul': ('#e9e6dc', 0.0, 0.12, 1, 0),
                  'bleu': ('#1f6592', 0.0, 0.6, 1, 0), 'eau_dormante': ('#1d2624', 0.0, 0.04, 1, 0), 'terre': ('#4a3524', 0.0, 1.0, 1, 0)})
MIROIR = Matrix.Diagonal((-1, 1, 1, 1))
COTES = (('G', -1), ('D', 1))


def cote(s):
    return MIROIR.copy() if s < 0 else Matrix.Identity(4)


# ------------------------------------------------------------------ courbes
def courbe(table):
    """Courbe lisse (cubique monotone) passant par [(x, y), ...] ; constante au-delà des bouts."""
    X = np.array([t[0] for t in table], float)
    Y = np.array([t[1] for t in table], float)
    h, d = np.diff(X), np.diff(Y) / np.diff(X)
    m = np.zeros(len(X))
    for i in range(1, len(X) - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    m[0], m[-1] = d[0], d[-1]

    def f(x):
        x = np.clip(np.asarray(x, float), X[0], X[-1])
        i = np.clip(np.searchsorted(X, x, 'right') - 1, 0, len(h) - 1)
        t = (x - X[i]) / h[i]
        t2, t3 = t * t, t * t * t
        r = (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h[i] * m[i + 1]
        return float(r) if r.ndim == 0 else r
    return f


def marche(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bosse(x, c, l):
    """Cloche lisse centrée en c, de demi-largeur l."""
    t = np.clip(1 - ((x - c) / l) ** 2, 0, None)
    return t * t


# ------------------------------------------------------------------ champs de distance
def inter(contraintes, r, p=2.3):
    """Intersection arrondie de demi-espaces courbes ; p > 2 : congé plus doux qu'un arc de cercle."""
    A = np.stack(np.broadcast_arrays(*contraintes)) + r
    dehors = np.clip(A, 0, None)
    return np.minimum(A.max(0), 0) + (dehors ** p).sum(0) ** (1 / p) - r


def union(a, b, k):
    """Union à raccord doux de rayon k."""
    h = np.clip(k - np.abs(a - b), 0, None) / k
    return np.minimum(a, b) - h * h * h * k / 6


def moins(a, b, k):
    return -union(-a, b, k)


def ellipsoide(P, c, s):
    q = (P - np.array(c)) / np.array(s)
    k0 = np.linalg.norm(q, axis=1)
    k1 = np.linalg.norm(q / np.array(s), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def capsule(P, a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float)
    rb = ra if rb is None else rb
    ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)


def tore_x(P, c, R, r):
    """Tore d'axe X, pour les lèvres de passage de roue."""
    q = P - np.array(c)
    return np.hypot(np.hypot(q[:, 1], q[:, 2]) - R, q[:, 0]) - r


def poly_sd(poly):
    """Distance signée à un polygone fermé 2D (négative dedans)."""
    A = np.array(poly, float)
    B = np.roll(A, -1, 0)

    def f(u, v):
        out = np.empty(len(u))
        for i0 in range(0, len(u), 60000):
            p = np.stack([u[i0:i0 + 60000], v[i0:i0 + 60000]], 1)[:, None, :]
            e = (B - A)[None]
            w = p - A[None]
            t = np.clip((w * e).sum(2) / np.maximum((e * e).sum(2), 1e-12), 0, 1)
            d = np.sqrt((((w - e * t[..., None])) ** 2).sum(2).min(1))
            y = p[..., 1]
            c = ((A[None, :, 1] > y) != (B[None, :, 1] > y)) & (p[..., 0] < (B - A)[None, :, 0] * (y - A[None, :, 1]) / np.where((B - A)[None, :, 1] == 0, 1e-12, (B - A)[None, :, 1]) + A[None, :, 0])
            out[i0:i0 + 60000] = np.where(c.sum(1) % 2 == 1, -d, d)
        return out
    return f


# régions de découpe : fonction de points -> distance signée, négative dedans
def zone_cote(poly, xmin=0.2):
    """Contour (y, z) vu du flanc droit."""
    g = poly_sd(poly)
    return lambda P: np.maximum(g(P[:, 1], P[:, 2]), xmin - P[:, 0])


def zone_dessus(poly, zmin=0.0):
    g = poly_sd(poly)
    return lambda P: np.maximum(g(P[:, 0], P[:, 1]), zmin - P[:, 2])


def zone_face(poly, sens=1, ymin=0.0):
    """Contour (x, z) vu de l'avant (sens = 1) ou de l'arrière (-1)."""
    g = poly_sd(poly)
    return lambda P: np.maximum(g(P[:, 0], P[:, 2]), ymin - sens * P[:, 1])


class Surface:
    """Surface d'un champ : maillage, projection, normales."""

    def __init__(self, champ, bas, haut, h):
        self.f = champ
        self.V, self.F = self._mailler(np.array(bas, float), np.array(haut, float), h)
        self.h = h

    def grad(self, P, e=8e-4):
        g = np.empty_like(P)
        for a in range(3):
            d = np.zeros(3)
            d[a] = e
            g[:, a] = self.f(P + d) - self.f(P - d)
        return g / (2 * e)

    def normales(self, P, lisse=0.004):
        g = self.grad(P, lisse)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

    def projeter(self, P, n=4):
        P = P.copy()
        for _ in range(n):
            g = self.grad(P)
            P -= (self.f(P) / np.maximum((g * g).sum(1), 0.05))[:, None] * g
        return P

    def rayon(self, o, d, L=4.0):
        """Premier point touché depuis o dans la direction d : (point, normale), listes acceptées."""
        o = np.atleast_2d(np.array(o, float))
        d = np.broadcast_to(np.array(d, float), o.shape)
        d = d / np.linalg.norm(d, axis=1, keepdims=True)
        t = np.zeros(len(o))
        for _ in range(160):
            v = self.f(o + d * t[:, None])
            t = np.minimum(t + np.clip(v * 0.7, -0.05, 0.2), L)
        P = o + d * t[:, None]
        return P, self.normales(P)

    def _mailler(self, bas, haut, h):
        n = np.ceil((haut - bas) / h).astype(int) + 1
        ax = [bas[i] + h * np.arange(n[i]) for i in range(3)]
        D = np.empty(n, np.float32)
        Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
        plan = np.stack([np.zeros(Y.size), Y.ravel(), Z.ravel()], 1)
        for i0 in range(0, n[0], 8):
            xs = ax[0][i0:i0 + 8]
            P = np.repeat(plan[None], len(xs), 0)
            P[:, :, 0] = xs[:, None]
            D[i0:i0 + 8] = self.f(P.reshape(-1, 3)).reshape(len(xs), n[1], n[2])
        S = D < 0
        somme = np.zeros((*(n - 1), 3))
        compte = np.zeros(n - 1)
        # croisements sur chaque arête, versés aux quatre cellules voisines
        croix = []
        for a in range(3):
            s0 = [slice(None)] * 3
            s1 = [slice(None)] * 3
            s0[a], s1[a] = slice(0, -1), slice(1, None)
            c = np.argwhere(S[tuple(s0)] != S[tuple(s1)])
            d0 = D[tuple(s0)][tuple(c.T)]
            d1 = D[tuple(s1)][tuple(c.T)]
            t = d0 / (d0 - d1)
            pos = c.astype(float)
            pos[:, a] += t
            b, e = [i for i in range(3) if i != a]
            for db in (0, 1):
                for de in (0, 1):
                    q = c.copy()
                    q[:, b] -= db
                    q[:, e] -= de
                    ok = (q[:, b] >= 0) & (q[:, e] >= 0) & (q[:, b] < n[b] - 1) & (q[:, e] < n[e] - 1)
                    np.add.at(somme, tuple(q[ok].T), pos[ok])
                    np.add.at(compte, tuple(q[ok].T), 1)
            croix.append((a, c, d0 < 0))
        cel = compte > 0
        num = np.full(n - 1, -1)
        num[cel] = np.arange(cel.sum())
        P = somme[cel] / compte[cel][:, None] * h + bas
        quads = []
        for a, c, dedans in croix:
            b, e = [(1, 2), (2, 0), (0, 1)][a]
            q = []
            ok = np.ones(len(c), bool)
            for db, de in ((1, 1), (0, 1), (0, 0), (1, 0)):
                k = c.copy()
                k[:, b] -= db
                k[:, e] -= de
                ok &= (k[:, b] >= 0) & (k[:, e] >= 0) & (k[:, b] < n[b] - 1) & (k[:, e] < n[e] - 1)
                q.append(k)
            idx = np.stack([num[tuple(np.clip(k, 0, n - 2).T)] for k in q], 1)
            idx[~dedans] = idx[~dedans][:, ::-1]
            quads.append(idx[ok])
        Q = np.concatenate(quads)
        P = self.projeter(P, 3)
        # diagonale la plus courte
        d1 = np.linalg.norm(P[Q[:, 0]] - P[Q[:, 2]], axis=1) <= np.linalg.norm(P[Q[:, 1]] - P[Q[:, 3]], axis=1)
        T = np.concatenate([Q[d1][:, [0, 1, 2]], Q[d1][:, [0, 2, 3]], Q[~d1][:, [0, 1, 3]], Q[~d1][:, [1, 2, 3]]])
        return P, T

    # --- découpe
    def couper(self, M, g, jeu=0.0):
        """Sépare un maillage (V, F) selon g : rend (dedans, dehors), écartés chacun de `jeu`/2 du contour."""
        if jeu:
            return self._demi(M, lambda P: g(P) + jeu / 2), self._demi(M, lambda P: -(g(P) - jeu / 2))
        return self._demi(M, g), self._demi(M, lambda P: -g(P))

    def _demi(self, M, g):
        P, F = M[0].copy(), M[1]
        if not len(F):
            return P, F
        v = g(P)
        # accroche les sommets très proches du contour, pour éviter les éclats
        h = self.h
        pres = np.abs(v) < 0.22 * h
        if pres.any():
            Q = P[pres]
            for _ in range(3):
                e = 5e-4
                gr = np.stack([(g(Q + np.eye(3)[a] * e) - g(Q - np.eye(3)[a] * e)) / (2 * e) for a in range(3)], 1)
                n = self.normales(Q, 1e-3)
                gr -= n * (gr * n).sum(1)[:, None]
                q2 = (gr * gr).sum(1)
                pa = np.where(q2 > 0.05, -g(Q) / np.maximum(q2, 0.05), 0)
                Q = Q + gr * np.clip(pa, -0.3 * h, 0.3 * h)[:, None]
            bon = (np.abs(g(Q)) < 2e-4) & (np.linalg.norm(Q - P[pres], axis=1) < 0.5 * h)
            idx = np.where(pres)[0][bon]
            P[idx] = Q[bon]
            v[idx] = 0
        ins = v <= 0
        k = ins[F].sum(1)
        # un triangle dont les trois sommets sont sur le contour n'appartient qu'au côté de son centre
        plein = F[k == 3]
        plat = (np.abs(v[plein]) < 1e-3).all(1)
        if plat.any():
            plein = plein[~plat | (g(P[plein].mean(1)) <= 0)]
        garde = [plein]
        nouveaux, memo_a, memo_b = [], None, None
        A1 = F[(k == 1)]
        A2 = F[(k == 2)]

        def tourner(T, cible):
            for r in range(3):
                m = ins[T[:, 0]] == cible
                if m.all():
                    break
                T[~m] = np.roll(T[~m], -1, axis=1)
            return T
        A1, A2 = tourner(A1.copy(), True), tourner(A2.copy(), False)
        ar = np.concatenate([A1[:, [0, 1]], A1[:, [0, 2]], A2[:, [1, 0]], A2[:, [2, 0]]])  # dedans -> dehors
        if len(ar):
            cle, inv = np.unique(ar, axis=0, return_inverse=True)
            inv = inv.ravel()
            a, b = P[cle[:, 0]], P[cle[:, 1]]
            lo, hi = np.zeros(len(cle)), np.ones(len(cle))
            for _ in range(14):
                m = (lo + hi) / 2
                s = g(a + (b - a) * m[:, None]) <= 0
                lo, hi = np.where(s, m, lo), np.where(s, hi, m)
            N = self.projeter(a + (b - a) * lo[:, None], 2)
            i = inv + len(P)
            P = np.concatenate([P, N])
            n1, n2 = len(A1), len(A2)
            p01, p02 = i[:n1], i[n1:2 * n1]
            q1, q2 = i[2 * n1:2 * n1 + n2], i[2 * n1 + n2:]
            garde += [np.stack([A1[:, 0], p01, p02], 1), np.stack([A2[:, 1], A2[:, 2], q2], 1), np.stack([A2[:, 1], q2, q1], 1)]
        T = np.concatenate(garde)
        T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        return compacter(P, T)


def compacter(P, T):
    u, inv = np.unique(T, return_inverse=True)
    P, T = P[u], inv.reshape(-1, 3)
    ar = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1)
    return P, T[ar > 1e-10]


def simplifier_bords(P, T, tol=0.0005, long_=0.06, passes=5):
    """Retire un sommet de bord sur deux quand la corde s'écarte de moins de `tol` : le bord roulé coûte alors bien moins."""
    for _ in range(passes):
        carte = np.arange(len(P))
        n = 0
        for l in bords(T):
            L = len(l)
            i = 1
            while i < L - 1:
                a, b, c = P[l[i - 1]], P[l[i]], P[l[i + 1]]
                ac = c - a
                d = np.linalg.norm(ac)
                if 1e-9 < d < long_ and np.linalg.norm(np.cross(ac, b - a)) / d < tol:
                    carte[l[i]] = l[i - 1] if np.linalg.norm(b - a) < np.linalg.norm(b - c) else l[i + 1]
                    n += 1
                    i += 2
                else:
                    i += 1
        if not n:
            break
        T = carte[T]
        T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        P, T = compacter(P, T)
    return P, T


def alleger(M, cible):
    """Réduit un maillage à environ `cible` triangles, en gardant les contours."""
    P, T = M
    if len(T) <= cible:
        return M
    P, T = simplifier_bords(P, T)
    me = bpy.data.meshes.new('t')
    me.from_pydata(P.tolist(), [], T.tolist())
    o = bpy.data.objects.new('t', me)
    bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio = cible / len(T)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    e.calc_loop_triangles()
    P2 = np.empty(len(e.vertices) * 3)
    e.vertices.foreach_get('co', P2)
    T2 = np.empty(len(e.loop_triangles) * 3, int)
    e.loop_triangles.foreach_get('vertices', T2)
    o.to_mesh_clear()
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    return compacter(P2.reshape(-1, 3), T2.reshape(-1, 3))


def tangentes(q, d=0.004):
    """Tangente d'une boucle fermée, prise à distance d'arc constante : insensible aux arêtes minuscules."""
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(q, -1, 0) - q, axis=1))])
    L, x = s[-1], s[:-1]
    c = np.vstack([q, q[:1]])
    f = lambda u: np.stack([np.interp(np.mod(u, L), s, c[:, a]) for a in range(3)], 1)
    t = f(x + d) - f(x - d)
    return t / np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)


def demi_tours(q, d=0.006):
    """Points d'une boucle fermée où la ligne revient sur ses pas."""
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(q, -1, 0) - q, axis=1))])
    L, x = s[-1], s[:-1]
    c = np.vstack([q, q[:1]])
    f = lambda u: np.stack([np.interp(np.mod(u, L), s, c[:, a]) for a in range(3)], 1)
    a, b = q - f(x - d), f(x + d) - q
    return (a * b).sum(1) < -0.5 * np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1)


def epurer(Q, ferme, tol=0.0006, long_=0.16):
    """Indices utiles d'une ligne : ôte les points alignés (Douglas-Peucker borné en longueur)."""
    n = len(Q)
    garde = [0]
    i = 0
    while i < n - 1:
        j = i + 1
        while j + 1 < n and np.linalg.norm(Q[j + 1] - Q[i]) < long_:
            c = Q[j + 1] - Q[i]
            L = np.linalg.norm(c)
            if L < 1e-9 or np.linalg.norm(np.cross(Q[i + 1:j + 1] - Q[i], c / L), axis=1).max() > tol:
                break
            j += 1
        garde.append(j)
        i = j
    if ferme and len(garde) > 3 and np.linalg.norm(Q[garde[-1]] - Q[0]) < 1e-4:
        garde.pop()
    return garde


def bords(T):
    """Boucles de bord, chacune une liste d'indices dans le sens des faces."""
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    s = {(a, b) for a, b in E.tolist()}
    suite = {}
    for a, b in s:
        if (b, a) not in s:
            suite.setdefault(a, []).append(b)
    out = []
    while suite:
        l = [next(iter(suite))]
        rang = {l[0]: 0}
        while l:
            q = suite.get(l[-1])
            if not q:                 # contour ouvert : il revient sur ses pas, jamais tout droit à travers l'ouverture
                if len(l) > 2:
                    out.append(l + l[-2:0:-1])
                break
            b = q.pop()
            if not q:
                del suite[l[-1]]
            if b in rang:             # deux contours se touchent en ce point : celui-ci est bouclé
                k = rang[b]
                if len(l) - k > 2:
                    out.append(l[k:])
                for v in l[k + 1:]:
                    del rang[v]
                l = l[:k + 1]
                if not k and b not in suite:
                    break
            else:
                rang[b] = len(l)
                l.append(b)
    return out


# ------------------------------------------------------------------ pièces
def sans_crochet(P, T):
    """Contours découpés sans les minuscules retours en arrière laissés par la coupe : le joint et le bord roulé y faisaient une pointe."""
    P = P.copy()
    for l in bords(T):
        l = np.array(l)
        for _ in range(12):
            q = P[l]
            a, b = q - np.roll(q, 1, 0), np.roll(q, -1, 0) - q
            la, lb = np.linalg.norm(a, axis=1), np.linalg.norm(b, axis=1)
            m = ((a * b).sum(1) < 0.25 * la * lb) & (np.minimum(la, lb) < 0.012)
            m &= ~np.roll(m, 1)               # jamais deux voisins à la fois
            if not m.any():
                break
            P[l[m]] = ((np.roll(q, 1, 0) + np.roll(q, -1, 0)) / 2)[m]
    return P


def sans_repli(q, d):
    """Contour décalé d : là où il se retourne dans un coin serré du contour q, les points se rejoignent au lieu de former une pointe."""
    e = np.roll(q, -1, 0) - q
    replis = lambda: (e * (np.roll(d, -1, 0) - d)).sum(1) < 0.02 * (e * e).sum(1)
    d = d.copy()
    L = len(d)
    for tour in range(200):
        m = replis()
        if not m.any():
            break
        # chaque suite de segments retournés se referme sur son milieu ; elle s'élargit d'un point tant qu'elle ne s'ouvre pas
        for a in np.where(m & ~np.roll(m, 1))[0] if not m.all() else [0]:
            k = 1
            while k < L and m[(a + k) % L]:
                k += 1
            g = tour // 4
            i = (np.arange(a - g, a + k + 1 + g)) % L
            u = np.linspace(0, 1, len(i))[:, None]
            d[i] = d[i[0]] * (1 - u) + d[i[-1]] * u if np.dot(d[i[-1]] - d[i[0]], q[i[-1]] - q[i[0]]) > 0 else d[i].mean(0) + (q[i] - q[i].mean(0)) * 0.03
    return d


class Piece(commun.Piece):
    """Pièce de base, avec normales imposées et masques d'usure par sommet."""
    # hauteur (m) sous laquelle la boue s'accroche ; None : pièce montée ailleurs, salissure par orientation
    sol = 0.62

    def __init__(self, nom, pivot=(0, 0, 0), extras=None, angle=40):
        super().__init__(nom, pivot, extras, angle)
        self.fixes = []        # (premier sommet, normales)
        self.usures = []       # (premier sommet, usure 0..1)

    def boite(self, c, s, mat, b=0.004, seg=1, M=None):
        """Un seul segment de biseau sous 25 cm : les normales pondérées suffisent à arrondir l'arête."""
        super().boite(c, s, mat, b, seg if max(s) > 0.25 and seg > 1 and min(s) > 0.03 else 1, M) if b > 0.003 or seg == 1 else super().boite(c, s, mat, max(b, 0.0011) if max(s) < 0.02 else 0.0031, 1, M)

    # facettes comptées sur la flèche admise : un petit rayon n'a pas besoin d'autant de côtés qu'un phare
    FLECHE = 0.00042

    def _cotes(self, r, n):
        r = max(r, 1e-4)
        return n if r <= self.FLECHE else max(6, min(n, int(math.ceil(PI / math.acos(1 - self.FLECHE / r)))))

    def tour(self, profil, mat, n=24, M=None, uv=None):
        k = M.to_scale()[0] if M is not None else 1
        super().tour(profil, mat, self._cotes(max(r for r, _ in profil) * k, n), M, uv)

    def anneau(self, profil, mat, n=32, M=None):
        k = M.to_scale()[0] if M is not None else 1
        super().anneau(profil, mat, self._cotes(max(r for r, _ in profil) * k, n), M)

    def tube(self, pts, r, mat, seg=8, ferme=False, bouts=True, ey=1.0, M=None, haut=None):
        super().tube(pts, r, mat, self._cotes(max(r) if isinstance(r, (list, tuple)) else r, seg), ferme, bouts, ey, M, haut)

    def ellipsoide(self, c, s, mat, nu=14, nv=8, M=None):
        n = self._cotes(max(s), nu)
        super().ellipsoide(c, s, mat, n, max(4, min(nv, n // 2 + 1)), M)

    def surface(self, S, M, mat, bord=0.012, r=0.0025, ep=None, dos=None, cible=None, seg=2, M4=None, dec=0.0, retourne=False, jnt=None):
        """Pose un panneau (V, F) d'une Surface : bord roulé de rayon r et de profondeur `bord`, dos facultatif à -ep."""
        if cible:
            M = alleger(M, int(cible * FACTEUR[0]))
        P, T = M
        if not len(T):
            raise ValueError('panneau vide : ' + self.nom)
        P = sans_crochet(P, T)
        N = S.normales(P)
        boucles = bords(T)
        B = {i for l in boucles for i in l}
        interieurs = np.array([i not in B for i in range(len(P))])
        P = P.copy()
        P[interieurs] = S.projeter(P[interieurs], 2)
        if dec:
            P = P + N * dec
        # usure : arêtes exposées
        U = np.where(interieurs, 0.0, 1.0)
        pts, nor, tri, us = [P], [N], [T], [U]
        n0 = len(P)
        if bord:
            for l in boucles:
                q = P[l]
                n = N[l]
                c = np.cross(tangentes(q), n)
                c /= np.maximum(np.linalg.norm(c, axis=1, keepdims=True), 1e-9)
                prec = np.array(l)
                L = len(l)
                for k in range(1, seg + 2):
                    if k <= seg:
                        a = PI / 2 * k / seg
                        nq = q + c * r * math.sin(a) - n * r * (1 - math.cos(a))
                        nn = n * math.cos(a) + c * math.sin(a)
                    else:
                        nq = q + c * r - n * bord
                        nn = c
                    ici = np.arange(n0, n0 + L)
                    n0 += L
                    pts.append(nq)
                    nor.append(nn)
                    us.append(np.full(L, 1.0 if k <= seg else 0.6))
                    s1, s2 = np.roll(prec, -1), np.roll(ici, -1)
                    tri += [np.stack([prec, ici, s1], 1), np.stack([s1, ici, s2], 1)]
                    prec = ici
                if dos:       # retour de tôle sous la doublure : aucun jour entre bord et dos
                    k0 = self.levres = getattr(self, 'levres', [])
                    k0.append((q + c * r - n * bord, sans_repli(q, q - c * 0.022) - n * ((ep or bord) - 0.0008), -n))
        P2, N2, T2, U2 = np.concatenate(pts), np.concatenate(nor), np.concatenate(tri), np.concatenate(us)
        self.maille(P2, T2, N2, mat, U2, M4, retourne)
        if dos:
            for a, d_, nn in self.levres:
                L = len(a)
                i, j = np.arange(L), np.roll(np.arange(L), -1)
                pl, tl, nl = np.concatenate([a, d_]), np.concatenate([np.stack([i, i + L, j], 1), np.stack([j, i + L, j + L], 1)]), np.concatenate([nn, nn])
                g = pl[tl]                # un triangle retourné par un crochet du contour se verrait en noir
                inv = (np.cross(g[:, 1] - g[:, 0], g[:, 2] - g[:, 0]) * nl[tl].sum(1)).sum(1) < 0
                tl[inv] = tl[inv][:, ::-1]
                self.maille(pl, tl, nl, dos, None, M4)
            self.levres = []
            Mi = alleger((P, T), max(60, len(T) // 5))
            Ni = S.normales(Mi[0])
            g = Mi[0][Mi[1]]          # replis laissés par l'allègement
            Mi = (Mi[0], Mi[1][(np.cross(g[:, 1] - g[:, 0], g[:, 2] - g[:, 0]) * Ni[Mi[1]].sum(1)).sum(1) > 0])
            self.maille(Mi[0] - Ni * (ep or bord), Mi[1][:, ::-1], -Ni, dos, None, M4)
        return [(P[l], N[l]) for l in boucles]

    def maille(self, P, T, N, mat, U=None, M4=None, retourne=False):
        """Verse un maillage brut avec ses normales."""
        if retourne:
            T, N = T[:, ::-1], -N
        n0 = len(self.bm.verts)
        bm = bmesh.new()
        vs = [bm.verts.new(p) for p in P.tolist()]
        for t in T.tolist():
            try:
                bm.faces.new([vs[i] for i in t])
            except ValueError:
                pass
        self.ajouter(bm, mat, fermer=False, M=M4)
        if N is not None:
            m = np.array((self.M @ M4 if M4 is not None else self.M).to_3x3())
            m = np.linalg.inv(m).T
            n = N @ m.T
            self.fixes.append((n0, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)))
        if U is not None:
            self.usures.append((n0, U))

    def finir(self):
        bm = self.bm
        bm.normal_update()
        gros = [f for f in bm.faces if len(f.verts) > 4]
        if gros:
            bmesh.ops.triangulate(bm, faces=gros)
        me = bpy.data.meshes.new(self.nom + '_')
        bm.to_mesh(me)
        bm.free()
        for m in self.mats:
            me.materials.append(materiau(m))
        me.set_sharp_from_angle(angle=math.radians(self.angle))
        o = bpy.data.objects.new(self.nom + '_', me)
        bpy.context.scene.collection.objects.link(o)
        w = o.modifiers.new('n', 'WEIGHTED_NORMAL')
        w.keep_sharp, w.weight = True, 50
        me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
        me2.name = self.nom
        nv, nl = len(me2.vertices), len(me2.loops)
        CN = np.empty(nl * 3)
        me2.corner_normals.foreach_get('vector', CN)
        CN = CN.reshape(-1, 3)
        LV = np.empty(nl, int)
        me2.loops.foreach_get('vertex_index', LV)
        fix = np.zeros((nv, 3))
        for a, n in self.fixes:
            fix[a:a + len(n)] = n
        a = (fix[LV] ** 2).sum(1) > 0.5
        CN[a] = fix[LV][a]
        co = np.empty(nv * 3)
        me2.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        us = np.zeros(nv)
        for b, u in self.usures:
            us[b:b + len(u)] = u
        vn = np.empty(nv * 3)
        me2.vertices.foreach_get('normal', vn)
        nz = vn.reshape(-1, 3)[:, 2]
        if self.sol:
            sale = np.clip(1 - co[:, 2] / self.sol, 0, 1) * 0.8 + np.clip(-nz, 0, 1) * 0.2
        else:
            sale = 0.10 + 0.25 * np.clip(-nz, 0, 1) + 0.15 * np.clip(nz, 0, 1)
        uv2 = me2.uv_layers.new(name='masques', do_init=False)
        uv2.data.foreach_set('uv', np.stack([us[LV], np.clip(sale, 0, 1)[LV]], 1).ravel().astype(np.float32))
        me2.uv_layers.active_index = 0
        co -= np.array(self.pivot)
        me2.vertices.foreach_set('co', co.ravel())
        me2.normals_split_custom_set(CN.tolist())
        me2.update()
        o = bpy.data.objects.new(self.nom, me2)
        bpy.context.scene.collection.objects.link(o)
        o.location = self.pivot
        for k, x in self.extras.items():
            o[k] = x
        self.obj = o
        commun.Piece.toutes.append(self)
        return o


def bourrelet(p, boucle, r, mat, dec=0.0, seg=6, ey=1.0, pas_=0.008, rentre=0.0):
    """Joint ou jonc le long d'une boucle (points, normales) rendue par `surface`. rentre : vers l'intérieur du panneau."""
    q, n = boucle
    for _ in range(12):         # épines : aller-retour du bord laissé par la simplification
        k = ~demi_tours(q)
        if k.all() or k.sum() < 8:
            break
        q, n = q[k], n[k]
    c = np.cross(tangentes(q), n)
    c /= np.maximum(np.linalg.norm(c, axis=1, keepdims=True), 1e-9)
    q = q + n * dec - c * rentre
    # rééchantillonne et lisse
    d = np.linalg.norm(np.roll(q, -1, 0) - q, axis=1)
    s = np.concatenate([[0], np.cumsum(d)])
    m = max(12, int(s[-1] / pas_))
    u = np.linspace(0, s[-1], m, endpoint=False)
    Q = np.stack([np.interp(u, s, np.append(q[:, a], q[0, a])) for a in range(3)], 1)
    Nn = np.stack([np.interp(u, s, np.append(n[:, a], n[0, a])) for a in range(3)], 1)
    Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
    ruban(p, Q, Nn, r, r * ey, mat, seg, ferme=True)


def ruban(p, Q, N, rl, rh, mat, seg=8, ferme=False):
    """Profil ovale (demi-largeur rl le long de la surface, demi-hauteur rh selon la normale) suivi le long d'une ligne."""
    Q, N = np.asarray(Q, float), np.asarray(N, float)
    if max(rl, rh) < 0.0062:
        seg = min(seg, 6)
    g = epurer(Q, ferme)
    if len(g) >= (3 if ferme else 2):
        Q, N = Q[g], N[g]
    if ferme:
        t = np.roll(Q, -1, 0) - np.roll(Q, 1, 0)
    else:
        t = np.gradient(Q, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    c = np.cross(t, N)
    c /= np.maximum(np.linalg.norm(c, axis=1, keepdims=True), 1e-9)
    n = np.cross(c, t)
    a = np.arange(seg) * 2 * PI / seg + PI / seg
    L = len(Q)
    P = (Q[:, None] + c[:, None] * (np.cos(a) * rl)[None, :, None] + n[:, None] * (np.sin(a) * rh)[None, :, None]).reshape(-1, 3)
    Nn = (c[:, None] * (np.cos(a) / rl)[None, :, None] + n[:, None] * (np.sin(a) / rh)[None, :, None]).reshape(-1, 3)
    Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
    T = []
    for i in range(L if ferme else L - 1):
        j = (i + 1) % L
        for k in range(seg):
            m = (k + 1) % seg
            T += [(i * seg + k, i * seg + m, j * seg + m), (i * seg + k, j * seg + m, j * seg + k)]
    if not ferme:
        for k in range(1, seg - 1):
            T += [(0, k + 1, k), ((L - 1) * seg, (L - 1) * seg + k, (L - 1) * seg + k + 1)]
    T = np.array(T)
    # sens des faces selon les normales
    f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    if (f * Nn[T[:, 0]]).sum() < 0:
        T = T[:, ::-1]
    p.maille(P, T, Nn if ferme else None, mat)


def ligne(S, pts, d, n=40, o=2.0):
    """Projette une ligne brisée sur la surface, selon la direction d : (points, normales)."""
    pts = np.array(pts, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    u = np.linspace(0, s[-1], n)
    q = np.stack([np.interp(u, s, pts[:, a]) for a in range(3)], 1)
    d = np.array(d, float)
    return S.rayon(q - d * o, d, 2 * o)


def nappe(S, ys, zs, dec, n=48, d=(-1, 0, 0), o=2.0):
    """Relève la surface du flanc sur une grille : rend f(y, z) -> (x + dec, y, z), rapide à appeler."""
    Y, Z = np.linspace(*ys, n), np.linspace(*zs, n)
    G = np.stack(np.meshgrid(Y, Z, indexing='ij'), -1).reshape(-1, 2)
    X = S.rayon(np.column_stack([np.full(len(G), o), G]), d)[0][:, 0].reshape(n, n)

    def f(y, z):
        a = min(max((y - ys[0]) / (ys[1] - ys[0]) * (n - 1), 0), n - 1.001)
        b = min(max((z - zs[0]) / (zs[1] - zs[0]) * (n - 1), 0), n - 1.001)
        i, j = int(a), int(b)
        u, v = a - i, b - j
        return (float(X[i, j] * (1 - u) * (1 - v) + X[i + 1, j] * u * (1 - v) + X[i, j + 1] * (1 - u) * v + X[i + 1, j + 1] * u * v) + dec, y, z)
    return f


_t0 = [None]


def chrono(nom):
    import time
    t = time.time()
    if _t0[0]:
        print(f'  [{t - _t0[0]:6.1f} s] {nom}', flush=True)
    _t0[0] = t


FACTEUR = [0.65]         # allègement général des volumes tirés d'un champ


def solide(p, champ, bas, haut, h, mat, cible, M=None, lisse=0.002):
    """Volume fermé tiré d'un champ (coussin, carter, couvercle), allégé à environ `cible` triangles."""
    cible = int(cible * FACTEUR[0])
    S = Surface(champ, bas, haut, h)
    P, T = alleger((S.V, S.F), cible)
    P = S.projeter(P, 2)
    p.maille(P, T, S.normales(P, lisse), mat, None, M)
    return S


def boite_r(P, c, s, r, p=2.3):
    """Champ d'une boîte à coins très arrondis ; s : dimensions totales."""
    q = np.abs(P - np.array(c)) - np.array(s) / 2
    return inter((q[:, 0], q[:, 1], q[:, 2]), r, p)


# ------------------------------------------------------------------ ancrages
class Ancres:
    toutes = {}

    @classmethod
    def poser(cls, nom, p, axe=None, **extras):
        """Point d'ancrage : noeud vide sans rotation. axe : direction utile, donnée en extra."""
        o = bpy.data.objects.new('ancre_' + nom, None)
        o.empty_display_size = 0.05
        o.location = p
        if axe:
            o['axe'] = list(axe)
        for k, x in extras.items():
            o[k] = x
        bpy.context.scene.collection.objects.link(o)
        cls.toutes['ancre_' + nom] = o
        return o


def vider():
    commun.vider()
    Ancres.toutes.clear()


# ------------------------------------------------------------------ occlusion par sommet
def occlusion(objs, libres=(), portee=0.45, n=20, decor=None, sol=None):
    """Occlusion ambiante dans la couleur de sommet (gris). Les pièces `libres` (ouvrants) n'assombrissent pas les autres."""
    rng = np.random.default_rng(4)
    u, v = rng.random(n), rng.random(n)
    dirs = [(math.sqrt(a) * math.cos(2 * PI * b), math.sqrt(a) * math.sin(2 * PI * b), math.sqrt(1 - a)) for a, b in zip(u, v)]

    def arbre(liste):
        P, F, k = [], [], 0
        for o in liste:
            M = o.matrix_world if o.matrix_world.translation.length else Matrix.Translation(o.location)
            mats = [m.name.split('.')[0] for m in o.data.materials]
            P += [M @ x.co for x in o.data.vertices]
            F += [[i + k for i in f.vertices] for f in o.data.polygons if mats[f.material_index] != 'verre']
            k = len(P)
        if sol is not None:
            P += [V((-9, -9, sol)), V((9, -9, sol)), V((9, 9, sol)), V((-9, 9, sol))]
            F.append([k, k + 1, k + 2, k + 3])
        return BVHTree.FromPolygons(P, F)
    fixes = [o for o in objs if o.name not in libres]
    commun_ = arbre(fixes)
    for o in objs:
        A = arbre(fixes + [o]) if o.name in libres else commun_
        me = o.data
        val = np.ones(len(me.vertices))
        nor = np.zeros((len(me.vertices), 3))
        cn = np.empty(len(me.loops) * 3)
        me.corner_normals.foreach_get('vector', cn)
        lv = np.empty(len(me.loops), int)
        me.loops.foreach_get('vertex_index', lv)
        np.add.at(nor, lv, cn.reshape(-1, 3))
        for i, x in enumerate(me.vertices):
            nn = V(nor[i])
            if nn.length < 1e-6:
                continue
            nn.normalize()
            t = nn.orthogonal().normalized()
            b = nn.cross(t)
            p = o.location + x.co + nn * 0.002
            s = 0.0
            for dx, dy, dz in dirs:
                h = A.ray_cast(p, t * dx + b * dy + nn * dz, portee)
                if h[3] is not None:
                    s += 1 - h[3] / portee
            val[i] = 1 - s / n
        c = me.color_attributes.new('occlusion', 'BYTE_COLOR', 'POINT')
        g = np.clip(val, 0.05, 1) ** 1.1
        c.data.foreach_set('color', np.stack([g, g, g, np.ones_like(g)], 1).ravel().astype(np.float32))
        me.color_attributes.active_color = c


# ------------------------------------------------------------------ export
def _ecrire(chemin_, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=chemin_, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_extras=True,
                              export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
                              export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True)
    lanieres.purger(chemin_)


def reduit(o, ratio, mini):
    """Copie allégée d'une pièce."""
    q = o.copy()
    q.data = o.data.copy()
    bpy.context.scene.collection.objects.link(q)
    t = triangles(o)
    if t > mini:
        d = q.modifiers.new('d', 'DECIMATE')
        d.ratio = max(ratio, mini / t)
        me = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        q.modifiers.clear()
        vieux = q.data
        q.data = me
        bpy.data.meshes.remove(vieux)
        me.set_sharp_from_angle(angle=math.radians(50))
    return q


def lire_glb(f):
    b = open(f, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n])


def exporter(famille, titre, infos=None, niveaux=((0.30, 90), (0.07, 24)), absents_loin=(), libres=(), ao=True, sol=0.0, seuls=None, pres=1.0):
    """Écrit <famille>.glb, .n1.glb, .n2.glb, et sa fiche dans manifeste.json. absents_loin : pièces ôtées du niveau 2 ; pres : part des triangles gardée de près."""
    os.makedirs(GARAGE, exist_ok=True)
    objs = [p.obj for p in commun.Piece.toutes]
    if pres < 1:
        for o in objs:
            q = reduit(o, pres, 2500)
            o.data = q.data
            bpy.data.objects.remove(q)
        niveaux = tuple((r / pres, m) for r, m in niveaux)
    if ao:
        occlusion(objs, libres, sol=sol)
    fiche = {'titre': titre, 'fichiers': [], 'pieces': {}, 'ancrages': {}, **(infos or {})}
    jeu = lambda p: [round(p[0], 4), round(p[2], 4), round(p[1], 4)]
    for o in objs:
        co = np.array([v.co for v in o.data.vertices])
        a, b = co.min(0) + np.array(o.location), co.max(0) + np.array(o.location)
        f = {'triangles': [triangles(o)], 'pivot': jeu(o.location), 'min': jeu(a), 'max': jeu(b), 'materiaux': sorted({m.name.split('.')[0] for m in o.data.materials})}
        if o.keys():
            f['reglages'] = {k: (list(o[k]) if hasattr(o[k], '__len__') and not isinstance(o[k], str) else o[k]) for k in o.keys()}
        fiche['pieces'][o.name] = f
    for n, e in Ancres.toutes.items():
        x = {'position': jeu(e.location)}
        for k in e.keys():
            v = e[k]
            x[k] = jeu(v) if k == 'axe' else (list(v) if hasattr(v, '__len__') and not isinstance(v, str) else v)
        fiche['ancrages'][n] = x
    vides = list(Ancres.toutes.values())
    for i in range(len(niveaux) + 1):
        nom = f'{famille}.glb' if i == 0 else f'{famille}.n{i}.glb'
        liste = objs
        if i:
            ratio, mini = niveaux[i - 1]
            liste = []
            noms = {}
            for o in objs:
                if i == len(niveaux) and o.name in absents_loin:
                    continue
                n = o.name
                o.name = n + '#'
                q = reduit(o, ratio, mini)
                q.name = n
                noms[o] = n
                liste.append(q)
                fiche['pieces'][n]['triangles'].append(triangles(q))
        f = os.path.join(GARAGE, nom)
        _ecrire(f, liste + vides)
        if i == 1:
            greffe.rendre_net(os.path.join(GARAGE, f'{famille}.glb'), f, f)
            for n, k in greffe.compter(f).items():
                fiche['pieces'][n]['triangles'][1] = k
        if i:
            for q in liste:
                bpy.data.objects.remove(q)
            for o, n in noms.items():
                o.name = n
        tri = sum(x['triangles'][i] for x in fiche['pieces'].values() if len(x['triangles']) > i)
        fiche['fichiers'].append({'nom': nom, 'triangles': tri, 'octets': os.path.getsize(f), 'octets_video': greffe.poids_video(lire_glb(f))})
        print(f'{nom} : {len(liste)} pièces, {tri} triangles, {os.path.getsize(f) / 1e6:.2f} Mo')
    for n, x in sorted(fiche['pieces'].items(), key=lambda t: -t[1]['triangles'][0]):
        print(f'  {n:28s} {x["triangles"]}')
    ch = os.path.join(GARAGE, 'manifeste.json')
    m = json.load(open(ch, encoding='utf-8')) if os.path.exists(ch) else {}
    m.setdefault('repere', 'Jeu : x à droite, y en haut, z devant, mètres. Origine au sol, au centre. gltf : z = -z_jeu.')
    m.setdefault('familles', {})[famille] = fiche
    json.dump(m, open(ch, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, default=lambda v: round(float(v), 5))
