"""Pièces de carrosserie à choisir : pare-chocs, galeries, phares.

Repère : avant vers +y (z du jeu), haut vers +z. Origine au point de fixation : pare-chocs, milieu contre la caisse ;
galerie, centre du toit au niveau de la tôle ; phare, centre de l'optique au ras de la tôle.
Largeur de référence 1,60 m, longueur de galerie 1,80 m. Pour adapter : décaler ce qui dépasse |x| = 0,45 (|y| = 0,50) de la
moitié de l'écart, interpoler entre les deux. Les bouts gardent leur forme, l'entre-deux est droit.
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieces import *

L, LG = 0.80, 1.80
C, Si = math.cos, math.sin
VERS_X = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1)))


def profil_rond(h, e, n=20, p=3.0):
    """Section ovale (avancée, hauteur), demi-hauteur h, demi-épaisseur e, coins plus ou moins carrés."""
    o = []
    for k in range(n):
        a = 2 * PI * k / n
        c, s = C(a), Si(a)
        o.append((math.copysign(abs(c) ** (2 / p), c) * e, math.copysign(abs(s) ** (2 / p), s) * h))
    return o


def trace(av, r=0.13, retour=0.10, x=L, n=7):
    """Ligne d'un pare-chocs vu de dessus : droite, puis un arrondi et un retour vers l'arrière. Rend (point, normale sortante)."""
    demi = [((v, av, 0), (0, 1, 0)) for v in (0.0, 0.16, 0.32, 0.45, x - r)]
    for k in range(1, n + 1):
        a = PI / 2 * k / n
        demi.append(((x - r + r * Si(a), av - r + r * C(a), 0), (Si(a), C(a), 0)))
    demi.append(((x, av - r - retour, 0), (1, 0, 0)))
    g = [((-p[0], p[1], p[2]), (-m[0], m[1], m[2])) for p, m in reversed(demi[1:])]
    return g + demi


def lame(p, ligne_, sec, mat, z=0.0, fuite=0.0):
    """Section menée le long de la ligne ; `fuite` amincit les bouts."""
    A = []
    for q, m in ligne_:
        k = 1 - fuite * borne((abs(q[0]) - 0.60) / 0.20, 0, 1)
        A.append([V((q[0] + m[0] * a, q[1] + m[1] * a, z + b * k)) for a, b in sec])
    p.loft(A, mat)


def pattes(p, av, xs=(0.36,), h=0.028, mat='acier', z=0.0):
    for x in xs:
        for s in (-1, 1):
            p.boite((s * x, av / 2 - 0.03, z), (0.045, av + 0.06, h * 2), mat, 0.004)
            p.vis((s * x, av - 0.012, z + h), (0, 0, 1), 0.008, 'acier', 0.006)


def parechocs():
    p = Piece('parechoc_chrome')
    t = trace(0.115, 0.15, 0.12)
    lame(p, t, profil_rond(0.052, 0.016, 24, 2.6), 'chrome', fuite=0.25)
    lame(p, [((q[0] + m[0] * 0.013, q[1] + m[1] * 0.013, 0), m) for q, m in t[1:-1]], profil_rond(0.011, 0.007, 10, 2.4), 'caoutchouc')
    for s in (-1, 1):
        p.loft([[V((s * 0.30 + u * w, 0.128 + d, z)) for u, d in ((-1, 0), (-0.8, 0.018), (-0.3, 0.027), (0.3, 0.027), (0.8, 0.018), (1, 0))]
                for z, w in ((-0.066, 0.012), (-0.055, 0.019), (0.0, 0.022), (0.062, 0.019), (0.082, 0.011))], 'chrome')
    pattes(p, 0.10)
    p.finir()

    p = Piece('parechoc_tole')
    t = trace(0.105, 0.10, 0.14)
    lame(p, t, [(0.012, -0.075), (0.016, -0.068), (0.016, -0.034), (0.006, -0.026), (0.006, 0.026), (0.016, 0.034), (0.016, 0.068), (0.012, 0.075), (-0.020, 0.075), (-0.020, 0.068), (-0.002, 0.064), (-0.002, -0.064), (-0.020, -0.068), (-0.020, -0.075)], 'peinture')
    for x in (0.15, 0.36, 0.60):
        for s in (-1, 1):
            p.vis((s * x, 0.112, 0), (0, 1, 0), 0.011, 'chrome', 0.007, 14)
    pattes(p, 0.09)
    p.finir()

    p = Piece('parechoc_tube')
    t = [(q[0], q[1], 0) for q, _ in trace(0.150, 0.16, 0.16)]
    for z, r in ((-0.045, 0.030), (0.115, 0.022)):
        k = 1 if z < 0 else 0.86
        p.tube([(x * k, y if z < 0 else y - 0.012, z) for x, y, _ in t], r, 'noir', 16)
    for x in (0.20, 0.52):
        for s in (-1, 1):
            p.cyl((s * x, 0.150, -0.045), (s * x, 0.138, 0.115), 0.016, 'noir', 12)
    for s in (-1, 1):       # antibrouillards
        p.tour([(0, 0.0), (0.030, 0.004), (0.046, 0.024), (0.050, 0.050), (0.050, 0.060), (0.045, 0.062)], 'noir', 28, repere((s * 0.36, 0.118, 0.035), (-1, 0, 0), (0, 0, 1)))
        p.tour([(0.046, 0.058), (0.030, 0.066), (0, 0.069)], 'optique', 28, repere((s * 0.36, 0.118, 0.035), (-1, 0, 0), (0, 0, 1)))
        p.boite((s * 0.36, 0.134, -0.012), (0.024, 0.030, 0.030), 'noir', 0.003)
    p.plaque([(-0.30, -0.115), (0.30, -0.115), (0.345, -0.060), (-0.345, -0.060)], [], 0.004, 'acier', M=repere((0, 0.155, 0), (1, 0, 0), (0, 0, 1)))
    pattes(p, 0.13, z=-0.045)
    p.finir()

    p = Piece('parechoc_treuil')
    t = trace(0.215, 0.10, 0.20)
    lame(p, t, [(0.010, -0.080), (0.014, -0.074), (0.014, 0.074), (0.010, 0.080), (-0.050, 0.080), (-0.050, 0.074), (0.004, 0.072), (0.004, -0.072), (-0.050, -0.074), (-0.050, -0.080)], 'noir')
    b = [(-0.33, -0.02), (-0.33, 0.30), (-0.27, 0.40), (0.27, 0.40), (0.33, 0.30), (0.33, -0.02)]
    p.tube(arrondi([(x, 0.243, z) for x, z in b], 0.055), 0.024, 'noir', 16)
    p.tube(arrondi([(-0.33, 0.243, 0.215), (0.33, 0.243, 0.215)], 0.01), 0.017, 'noir', 12)
    for s in (-1, 1):       # tubes qui protègent les phares
        p.tube(arrondi([(s * 0.33, 0.243, 0.275), (s * 0.60, 0.235, 0.255), (s * 0.70, 0.175, 0.220), (s * 0.70, 0.150, 0.070)], 0.055), 0.017, 'noir', 12)
        p.cyl((s * 0.15, 0.243, 0.215), (s * 0.15, 0.243, 0.40), 0.013, 'noir', 10)
        # manilles
        p.boite((s * 0.46, 0.245, -0.010), (0.022, 0.050, 0.060), 'noir', 0.005)
        p.tube([(s * 0.46 + 0.026 * C(a), 0.262 + 0.030 * Si(a) + 0.006, -0.010) for a in [PI * k / 10 for k in range(11)]], 0.0075, 'acier', 10)
        p.cyl((s * 0.46 - 0.036, 0.266, -0.010), (s * 0.46 + 0.036, 0.266, -0.010), 0.006, 'acier', 10)
    # treuil posé derrière la lame : tambour, câble, carters, guide à rouleaux
    ax = VERS_X
    p.anneau([(0.0305, -0.115), (0.0305, 0.115), (0.022, 0.115), (0.022, -0.115)], 'acier', 24, T(0, 0.140, 0.115) @ ax)
    for k in range(20):
        x = -0.105 + 0.0105 * k + 0.0025
        p.tube([(x + 0.0105 * a / (2 * PI) - 0.005, 0.140 + 0.036 * C(a), 0.115 + 0.036 * Si(a)) for a in [2 * PI * i / 14 for i in range(15)]], 0.0055, 'acier', 6, bouts=False)
    for s, l in ((-1, 0.115), (1, 0.085)):
        p.tour([(0, 0), (0.054, 0), (0.060, 0.006), (0.060, l - 0.012), (0.050, l), (0, l)], 'noir', 28, T(s * 0.118, 0.140, 0.115) @ (ax if s > 0 else ax @ R(PI, 'X')))
        p.boite((s * 0.16, 0.140, 0.040), (0.055, 0.100, 0.034), 'noir', 0.004)
        p.cyl((s * 0.052, 0.244, -0.040), (s * 0.052, 0.244, 0.060), 0.010, 'acier', 14)
    for z in (-0.034, 0.054):
        p.cyl((-0.085, 0.240, z), (0.085, 0.240, z), 0.010, 'acier', 14)
    p.boite((0, 0.232, 0.010), (0.200, 0.006, 0.118), 'acier', 0.003)
    p.tube([(0.0, 0.176, 0.112), (0.006, 0.215, 0.050), (0.008, 0.256, 0.012), (0.012, 0.268, -0.005)], 0.0055, 'acier', 8)
    p.tube([(0.012 + 0.018 * Si(a), 0.268, -0.030 + 0.025 * C(a)) for a in [0.15 + 5.2 * k / 14 for k in range(15)]], 0.007, 'plastique', 10)
    pattes(p, 0.20, (0.40,), 0.040, 'noir')
    p.finir()

    p = Piece('parechoc_bois')
    d = [(0.022, -0.060), (0.028, -0.050), (0.028, 0.050), (0.022, 0.060), (-0.022, 0.060), (-0.028, 0.050), (-0.028, -0.050), (-0.022, -0.060)]
    y = 0.115
    X = [-0.79, -0.785, -0.62, -0.45, -0.22, 0, 0.22, 0.45, 0.62, 0.785, 0.79]
    p.loft([[V((x, y + a * (0.86 if abs(x) > 0.788 else 1) + 0.0016 * Si(9 * x + b * 40), b * (0.94 if abs(x) > 0.788 else 1))) for a, b in d] for x in X], 'bois')
    for x in (0.36, 0.70):
        for s in (-1, 1):
            sec = [(y - 0.034, -0.066), (y + 0.034, -0.066), (y + 0.034, 0.066), (y - 0.034, 0.066)]
            p.tube(arrondi([(s * x, a, b) for a, b in sec] , 0.010, True), 0.0045, 'acier', 8, True, ey=1.0)
            p.boite((s * x, y + 0.032, 0), (0.046, 0.006, 0.126), 'acier', 0.002)
            for z in (-0.030, 0.030):
                p.vis((s * x, y + 0.035, z), (0, 1, 0), 0.010, 'acier', 0.007)
    pattes(p, 0.09)
    p.finir()

    p = Piece('parechoc_sport')
    t = trace(0.090, 0.20, 0.10, n=9)
    lame(p, t, [(0.006, 0.070), (0.020, 0.056), (0.024, 0.020), (0.022, -0.030), (0.030, -0.080), (0.040, -0.098), (0.040, -0.104), (-0.010, -0.104), (-0.016, -0.080), (-0.016, 0.060), (-0.008, 0.070)], 'peinture')
    lame(p, t, [(0.052, -0.106), (0.054, -0.110), (0.052, -0.114), (-0.030, -0.114), (-0.030, -0.106)], 'noir')
    p.plaque(rect_rond(0.44, 0.052, 0.020), [], 0.004, 'noir', M=repere((0, 0.1175, -0.032), (1, 0, 0), (0, 0, 1)))
    for k in range(9):
        p.boite((-0.20 + 0.05 * k, 0.119, -0.032), (0.004, 0.007, 0.046), 'acier', 0.001)
    for s in (-1, 1):
        M = repere((s * 0.40, 0.1105, -0.030), (-1, 0, 0), (0, 0, 1))
        p.anneau([(0.030, 0), (0.038, 0), (0.038, 0.010), (0.034, 0.013), (0.030, 0.010)], 'noir', 28, M)
        p.tour([(0.031, 0.006), (0.018, 0.011), (0, 0.012)], 'optique', 28, M)
    pattes(p, 0.075)
    p.finir()


def rect_rond(l, h, r, n=5):
    o = []
    for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            o.append((cx + r * C(a), cy + r * Si(a)))
    return o


def arrondi(P, r, ferme=False, n=5):
    """Ligne brisée dont les coins sont arrondis."""
    P = [V(q) for q in P]
    o = [] if ferme else [P[0]]
    N = len(P)
    for i in range(0 if ferme else 1, N if ferme else N - 1):
        a, b, c = P[i - 1], P[i], P[(i + 1) % N]
        u, w = a - b, c - b
        d = min(r, u.length * 0.45, w.length * 0.45)
        u, w = b + u.normalized() * d, b + w.normalized() * d
        for k in range(n + 1):
            t = k / n
            o.append(u * (1 - t) ** 2 + b * 2 * t * (1 - t) + w * t ** 2)
    if ferme:
        o.append(o[0].copy())
    else:
        o.append(P[-1])
    return o


def pied(p, x, y, h, mat='noir'):
    """Pied de galerie pincé sur la gouttière."""
    s = 1 if x > 0 else -1
    p.boite((x, y, h / 2), (0.022, 0.060, h), mat, 0.004)
    p.boite((x + s * 0.004, y, 0.010), (0.046, 0.078, 0.020), 'caoutchouc', 0.004)
    p.boite((x + s * 0.020, y, 0.020), (0.008, 0.050, 0.052), 'acier', 0.002)
    p.vis((x + s * 0.024, y, 0.028), (s, 0, 0), 0.009, 'acier', 0.007)


def galeries():
    X, Y = 0.66, LG / 2
    p = Piece('galerie_barres')
    for y in (-0.60, 0.60):
        sec = profil_rond(0.013, 0.030, 16, 2.6)
        p.loft([[V((x, y + a, 0.105 + b)) for a, b in sec] for x in (-0.72, -0.45, 0, 0.45, 0.72)], 'alu')
        for s in (-1, 1):
            p.loft([[V((s * (0.72 + d), y + a * k, 0.105 + b * k)) for a, b in sec] for d, k in ((0, 1.08), (0.012, 1.08), (0.018, 0.85))], 'noir')
            pied(p, s * X, y, 0.094)
        p.boite((0, y, 0.1185), (1.30, 0.012, 0.003), 'caoutchouc', 0.001)
    p.finir()

    def cadre(p, z, r, mat, x=0.70, y=Y):
        p.tube(arrondi([(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], 0.09, True), r, mat, 12, True)

    def pieds(p, h, mat='noir'):
        for y in (-0.72, 0, 0.72):
            for s in (-1, 1):
                pied(p, s * X, y, h, mat)

    p = Piece('galerie_panier')
    cadre(p, 0.100, 0.014, 'noir')
    cadre(p, 0.205, 0.012, 'noir')
    for y in (-0.72, -0.36, 0, 0.36, 0.72):
        for s in (-1, 1):
            p.cyl((s * 0.70, y, 0.100), (s * 0.70, y, 0.205), 0.008, 'noir', 8)
    for x in (-0.45, -0.15, 0.15, 0.45):
        for s in (-1, 1):
            p.cyl((x, s * Y, 0.100), (x, s * Y, 0.205), 0.008, 'noir', 8)
    for k in range(12):
        p.boite((0, -0.80 + 1.60 * k / 11, 0.100), (1.39, 0.022, 0.008), 'noir', 0.002)
    for x in (-0.35, 0, 0.35):
        p.boite((x, 0, 0.091), (0.022, 1.78, 0.010), 'noir', 0.002)
    pieds(p, 0.092)
    p.finir()

    p = Piece('galerie_bois')
    for y in (-0.72, 0, 0.72):
        p.boite((0, y, 0.095), (1.42, 0.045, 0.022), 'noir', 0.003)
    for k in range(11):
        x = -0.65 + 1.30 * k / 10
        p.boite((x, 0.004 * Si(k * 2.1), 0.116), (0.104, 1.80, 0.020), 'bois_clair' if k % 3 else 'bois', 0.004)
        for y in (-0.72, 0, 0.72):
            for d in (-0.028, 0.028):
                p.vis((x + d, y, 0.126), (0, 0, 1), 0.0055, 'acier', 0.0025, 8)
    for s in (-1, 1):
        p.boite((s * 0.715, 0, 0.150), (0.020, 1.80, 0.055), 'bois', 0.004)
        for y in (-0.60, 0.60):
            p.tube([(s * 0.726, y + 0.028 * C(a), 0.165 + 0.028 * Si(a)) for a in [PI * k / 8 for k in range(9)]], 0.005, 'acier', 8)
    pieds(p, 0.086)
    p.finir()

    p = Piece('galerie_expedition')
    cadre(p, 0.110, 0.016, 'noir')
    for s in (-1, 1):
        p.tube(arrondi([(s * 0.70, Y - 0.02, 0.110), (s * 0.70, Y - 0.10, 0.235), (s * 0.70, -Y + 0.03, 0.235), (s * 0.70, -Y + 0.03, 0.110)], 0.07), 0.013, 'noir', 12)
        for y in (-0.54, -0.18, 0.18, 0.54):
            p.cyl((s * 0.70, y, 0.110), (s * 0.70, y, 0.235), 0.009, 'noir', 8)
    for k in range(9):
        p.boite((0, -0.80 + 1.60 * k / 8, 0.110), (1.38, 0.060, 0.010), 'alu', 0.003)
    p.tube(arrondi([(-0.62, Y + 0.02, 0.120), (-0.62, Y + 0.02, 0.170), (0.62, Y + 0.02, 0.170), (0.62, Y + 0.02, 0.120)], 0.03), 0.011, 'noir', 10)
    for x in (-0.42, -0.14, 0.14, 0.42):      # quatre longue-portée
        M = repere((x, Y - 0.005, 0.185), (-1, 0, 0), (0, 0, 1))
        p.tour([(0, 0), (0.038, 0.006), (0.060, 0.030), (0.066, 0.058), (0.066, 0.066), (0.060, 0.068)], 'noir', 28, M)
        p.tour([(0.061, 0.064), (0.040, 0.073), (0, 0.077)], 'optique', 28, M)
    # caisse, jerrican, plaques de désensablage
    p.boite((-0.36, -0.46, 0.235), (0.52, 0.62, 0.230), 'vert', 0.012)
    p.boite((-0.36, -0.46, 0.352), (0.54, 0.64, 0.022), 'vert', 0.006)
    for y in (-0.64, -0.28):
        p.boite((-0.36, y, 0.238), (0.548, 0.030, 0.256), 'noir', 0.003)
        p.boite((-0.094, y, 0.330), (0.012, 0.040, 0.050), 'acier', 0.002)
    for k in range(2):
        y = -0.66 + 0.19 * k
        p.boite((0.25, y, 0.290), (0.33, 0.150, 0.340), 'plastique', 0.030, 3)
        p.boite((0.25, y, 0.290), (0.20, 0.158, 0.200), 'plastique', 0.012)
        p.cyl((0.35, y, 0.455), (0.365, y, 0.500), 0.022, 'noir', 14)
        p.tube(arrondi([(0.14, y, 0.455), (0.14, y, 0.492), (0.29, y, 0.492), (0.29, y, 0.455)], 0.02), 0.010, 'plastique', 8)
    for k in range(2):
        p.plaque(rect_rond(1.10, 0.27, 0.03), [cercle(-0.45 + 0.15 * i, s * 0.07, 0.022, n=10) for i in range(7) for s in (-1, 1)], 0.006, 'orange', M=repere((0.50 + 0.022 * k, 0.32, 0.240), (0, 1, 0), (0, 0, 1)) )
    # échelle repliée sur le côté droit
    for z in (0.150, 0.225):
        p.cyl((0.735, -0.78, z), (0.735, 0.55, z), 0.012, 'alu', 12)
    for k in range(6):
        p.cyl((0.735, -0.70 + 0.235 * k, 0.150), (0.735, -0.70 + 0.235 * k, 0.225), 0.009, 'alu', 10)
    pieds(p, 0.100)
    p.finir()


def phares():
    """Rayon de référence 0,100 m : la pièce couvre l'optique d'origine, on la met à l'échelle de son rayon."""
    M = repere((0, 0, 0), (-1, 0, 0), (0, 0, 1))

    def cuve(p, r, mat='chrome', M=M, d=0.0):
        p.anneau([(r * 0.80, d - 0.030), (r * 1.10, d - 0.030), (r * 1.16, d + 0.004), (r * 1.13, d + 0.022), (r * 1.02, d + 0.032), (r * 0.93, d + 0.026), (r * 0.90, d + 0.010)], mat, 48, M)

    def verre(p, r, M=M, d=0.0, mat='optique'):
        p.tour([(r * 0.93, d + 0.012), (r * 0.80, d + 0.026), (r * 0.5, d + 0.037), (r * 0.2, d + 0.041), (0, d + 0.042)], mat, 40, M)
        for k in range(-4, 5):       # stries du verre
            x = r * 0.17 * k
            y = math.sqrt(max(0, (r * 0.78) ** 2 - x * x))
            z = lambda v: d + 0.0425 - 0.018 * ((x * x + v * v) / (r * 0.80) ** 2)
            p.tube([M @ V((x, y * t, z(y * t))) for t in (-1, -0.5, 0, 0.5, 1)], 0.0016, mat, 5)

    p = Piece('phare_rond')
    cuve(p, 0.100)
    verre(p, 0.100)
    p.boite((0, 0.012, 0.116), (0.030, 0.030, 0.012), 'chrome', 0.004)
    p.finir()

    p = Piece('phare_carre')
    q = lambda k, d: [M @ V((a * k, b * k, d)) for a, b in rect_rond(0.232, 0.206, 0.034, 6)]
    p.loft([q(0.98, -0.030), q(1.0, 0.004), q(0.99, 0.018), q(0.94, 0.026), q(0.87, 0.020), q(0.85, 0.006)], 'chrome', (False, False), fermer=False)
    p.loft([q(0.87, 0.008), q(0.84, 0.018), q(0.60, 0.024), q(0.25, 0.026)], 'optique', (False, True), fermer=False)
    for k in range(-4, 5):
        p.boite((0.021 * k, 0.0245, 0), (0.0035, 0.004, 0.150), 'optique', 0.001)
    p.finir()

    p = Piece('phare_double')
    p.loft([[M @ V((a * k, b * k, d)) for a, b in rect_rond(0.300, 0.222, 0.108, 9)] for k, d in ((1.0, -0.030), (1.0, 0.006), (0.97, 0.014))], 'noir', (False, True), fermer=False)
    for x, z, r in ((-0.060, 0.012, 0.066), (0.082, -0.016, 0.046)):
        N = T(x, 0, z) @ M
        cuve(p, r, 'chrome', N, 0.012)
        verre(p, r, N, 0.012)
    p.finir()

    p = Piece('phare_jaune')
    cuve(p, 0.100)
    verre(p, 0.100, mat='feu_orange')
    p.loft([[V((x, y, z)) for x, y, z in [(0.114 * C(a) * k, d, 0.114 * Si(a) * k) for a in [PI * (0.12 + 0.76 * i / 16) for i in range(17)]]] for k, d in ((1.0, 0.010), (1.02, 0.060), (0.99, 0.060), (0.97, 0.010))], 'chrome', (True, True), ferme=False)
    p.finir()

    p = Piece('phare_grille')
    cuve(p, 0.100, 'noir')
    verre(p, 0.100)
    p.tube([(0.110 * C(a), 0.052, 0.110 * Si(a)) for a in [2 * PI * k / 36 for k in range(37)]], 0.0055, 'noir', 8, True)
    for k in range(-2, 3):
        x = 0.036 * k
        z = math.sqrt(0.110 ** 2 - x * x)
        for A in (lambda t: (x, 0.052 + 0.016 * (1 - t * t), z * t), lambda t: (z * t, 0.054 + 0.016 * (1 - t * t), x)):
            p.tube([A(t) for t in (-1, -0.6, -0.2, 0.2, 0.6, 1)], 0.0036, 'noir', 6)
    for k in range(4):
        a = PI / 4 + PI / 2 * k
        p.cyl((0.110 * C(a), -0.010, 0.110 * Si(a)), (0.110 * C(a), 0.054, 0.110 * Si(a)), 0.006, 'noir', 8)
    p.finir()


if __name__ == '__main__':
    vider()
    parechocs()
    galeries()
    phares()
    exporter('carrosserie', 'Pare-chocs, galeries et phares', {'genre': 'carrosserie', 'reference': {'largeur': 2 * L, 'seuil_x': 0.45, 'longueur': LG, 'seuil_z': 0.50, 'rayon_phare': 0.100},
             'montage': 'Pare-chocs : milieu contre la caisse, demi-tour autour de y à l’arrière (sauf treuil). Galerie : centre du toit. Phare : sur l’optique d’origine, à l’échelle de son rayon.'}, sol=None)
