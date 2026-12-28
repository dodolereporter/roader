"""Roues du garage : une par famille de PNEUS (packages/content/src/mecanique.ts), montables sur tous les véhicules.

Chaque roue est une pièce unique (pneu + jante), axe X, face extérieure vers +X, pivot au centre. L'état neuf ou rouillé vient
de la matière ; une roue fatiguée se monte simplement sans son enjoliveur.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base
from pieces import *

VERS_X = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1)))


class Pneu:
    def __init__(s, p, R_, l, rj, haut, epaule=0.72, bombe=0.006, flanc=1.0):
        """R_ : rayon hors tout ; l : largeur ; rj : rayon de jante ; haut : profondeur de sculpture."""
        s.p, s.R, s.w, s.rj, s.h, s.ep, s.b = p, R_, l / 2, rj, haut, epaule, bombe
        rc, w = R_ - haut, l / 2
        s.rc = rc
        H = rc - rj
        demi = [(rj - 0.002, 0.70), (rj + 0.006, 0.80), (rj + 0.012, 0.86), (rj + H * 0.22, 0.95), (rj + H * 0.40, 1.0 * flanc), (rj + H * 0.58, 1.005 * flanc), (rj + H * 0.76, 0.975), (rj + H * 0.88, 0.915), (rc - bombe - 0.003, 0.83), (rc - bombe * 0.8, epaule), (rc - bombe * 0.25, epaule * 0.5), (rc, 0)]
        s.flancf = courbe([(r, x * w) for r, x in demi[:9]])
        prof = [(r, -x * w) for r, x in demi] + [(r, x * w) for r, x in demi[-2::-1]]
        p.anneau(prof, 'caoutchouc', 56, VERS_X)
        for sg in (1,):       # filets de moulage, côté visible
            for q, e in ((0.80, 0.0016),):
                r = rj + H * q
                x = float(s.flancf(r))
                p.anneau([(r - 0.0022, sg * (x - 0.001)), (r - 0.0008, sg * (x + e)), (r + 0.0008, sg * (x + e)), (r + 0.0022, sg * (x - 0.001))][::sg], 'caoutchouc', 56, VERS_X)

    def top(s, x):
        return s.R - s.b * (abs(x) / (s.w * s.ep)) ** 2.2

    def bloc(s, poly, creux=None, pente=0.0012, haut=None):
        """Pavé de gomme : contour (arc en mètres, travers), flancs en dépouille, posé sur la bande de roulement."""
        poly = poly if aire(poly) > 0 else poly[::-1]
        cx, cy = sum(a for a, _ in poly) / len(poly), sum(b for _, b in poly) / len(poly)
        bm = bmesh.new()

        def pt(a, b, r):
            t = a / s.R
            return bm.verts.new((r * math.cos(t), r * math.sin(t), b))
        H = [pt(a, b, (s.top(b)) - (haut or 0)) for a, b in poly]
        B = []
        for a, b in poly:
            d = math.hypot(a - cx, b - cy) or 1
            k = 1 + pente / d * 2
            B.append(pt(cx + (a - cx) * k, cy + (b - cy) * k, s.top(b) - s.h - 0.004))
        bm.faces.new(H)
        n = len(poly)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((H[i], B[i], B[j], H[j]))
        s.p.ajouter(bm, 'caoutchouc', fermer=False, M=VERS_X)

    def epaulement(s, a0, a1, x0, sg, bas=0.05, sort=0.004):
        """Crampon d'épaule qui descend sur le flanc."""
        r0 = s.rc - bas
        prof = [(s.top(x0) - s.h - 0.004, x0), (s.top(x0), x0), (s.top(s.w * s.ep) - 0.001, s.w * s.ep), (s.top(s.w * s.ep) - 0.010, s.w * 0.93 + sort), (r0 + bas * 0.45, float(s.flancf(r0 + bas * 0.45)) + sort), (r0, float(s.flancf(r0)) - 0.001)]
        an = []
        for a in (a0, a1):
            t = a / s.R
            an.append([V((r * math.cos(t), r * math.sin(t), sg * x)) for r, x in prof])
        s.p.loft(an, 'caoutchouc', M=VERS_X)

    def texte(s, txt, r, ang, h):
        """Marquage en relief sur le flanc extérieur, lettre à lettre."""
        x = float(s.flancf(r)) - 0.0006
        dr = 0.004
        pente = math.atan2(float(s.flancf(r + dr)) - float(s.flancf(r - dr)), 2 * dr)
        t = ang
        for ch in txt:
            if ch != ' ':
                M = R(t, 'Z') @ T(r, 0, x) @ R(-pente, 'Y') @ R(-PI / 2, 'Z')
                s.p.texte(ch, VERS_X @ M, h, 'caoutchouc', 0.0011, 1)
            t -= h * (0.80 if ch != ' ' else 0.6) / r


def jante(p, rj, l, disque, mat='jante', trous=(), deport=0.0, cible=1500, pas_=0.0046, rayons=None):
    """Jante : cercle roulé et disque embouti. disque : [(rayon, z)] face extérieure ; trous : (n, rayon, demi-axes, phase)."""
    w = l / 2
    e = 0.003
    cercle_ = [(rj + 0.014, -w), (rj + 0.0155, -w + 0.004), (rj + 0.004, -w + 0.010), (rj - 0.002, -w + 0.026), (rj - 0.018, -w * 0.35), (rj - 0.018, w * 0.30), (rj - 0.003, w - 0.026), (rj + 0.0145, w - 0.004), (rj + 0.013, w),
               (rj + 0.0095, w + 0.0005), (rj - 0.001, w - 0.009), (rj - 0.007, w - 0.026), (rj - 0.022, w * 0.30), (rj - 0.022, -w * 0.35), (rj + 0.010, -w - 0.0005)]
    p.anneau(cercle_, mat, 44, VERS_X)
    zf = courbe(disque)
    rm = disque[-1][0]
    pente = lambda r: (zf(r + 1e-3) - zf(r - 1e-3)) / 2e-3

    if rayons:
        alliage(p, rm, disque, zf, pente, mat, trous, rayons, cible, pas_)
        return
    # tôle emboutie : une nappe z = f(r), percée le long de contours exacts, bords tombés
    S = Surface(lambda P: (P[:, 2] - zf(np.hypot(P[:, 0], P[:, 1]))) * 0.8, (-rm - 0.02, -rm - 0.02, min(z for _, z in disque) - 0.02), (rm + 0.02, rm + 0.02, max(z for _, z in disque) + 0.02), 0.0070 if rm < 0.2 else 0.0095)
    M, _ = S.couper((S.V, S.F), lambda P: np.hypot(P[:, 0], P[:, 1]) - rm)
    for n, rt, (ar, at), ph in trous:
        for k in range(n):
            a = 2 * PI * k / n + ph
            ca, sa = math.cos(a), math.sin(a)
            _, M = S.couper(M, lambda P: (np.hypot((P[:, 0] * ca + P[:, 1] * sa - rt) / ar, (P[:, 1] * ca - P[:, 0] * sa) / at) - 1) * min(ar, at) + np.where(P[:, 0] * ca + P[:, 1] * sa > 0, 0, 1))
    p.surface(S, M, mat, 0.009, 0.0022, cible=cible, M4=VERS_X, dos=mat, ep=0.004)


def alliage(p, rm, disque, zf, pente, mat, trous, rayons, cible, pas_):
    """Jante coulée à branches : volume épais."""
    def champ(P):
        r = np.hypot(P[:, 0], P[:, 1])
        a = np.arctan2(P[:, 1], P[:, 0])
        ep = 0.011
        q = np.minimum(r, rm)
        d = inter((np.abs(P[:, 2] - zf(q) + ep) / np.sqrt(1 + pente(q) ** 2) - ep, r - rm), 0.0022)
        for n, rt, (ar, at), ph in trous:
            t = (a - ph + PI / n) % (2 * PI / n) - PI / n
            q = np.sqrt(((r - rt) / ar) ** 2 + (r * np.sin(t) / at) ** 2)
            d = -union(-d, (q - 1) * min(ar, at), 0.005)
        n, larg0, larg1, r0, r1 = rayons
        t = (a + PI / n) % (2 * PI / n) - PI / n
        br = np.abs(r * np.sin(t)) - np.interp(r, [r0, r1], [larg0, larg1])
        return -union(-d, np.maximum(np.maximum(-br, r - r1), r0 - r), 0.010)
    zs = [z for _, z in disque]
    solide(p, champ, (-rm - 0.01, -rm - 0.01, min(zs) - 0.03), (rm + 0.01, rm + 0.01, max(zs) + 0.012), pas_, mat, cible, VERS_X, 0.0015)


def ecrous(p, n, rc, z, r=0.0095, h=0.013, mat='acier', ph=0.0):
    for k in range(n):
        a = 2 * PI * k / n + ph
        q = V((rc * math.cos(a), rc * math.sin(a), z))
        M = VERS_X @ T(*q)
        p.tour([(r * 1.25, 0), (r * 1.2, h * 0.25), (r, h * 0.3)], mat, 18, M)
        p.tour([(r, h * 0.25), (r, h * 0.85), (r * 0.8, h), (0, h)], mat, 6, M)
        p.tour([(r * 0.5, h), (r * 0.5, h * 1.55), (r * 0.4, h * 1.65), (0, h * 1.65)], mat, 10, M)


def valve(p, rj, z, a=0.6):
    f = lambda r, dz: VERS_X @ V((r * math.cos(a), r * math.sin(a), z + dz))
    p.cyl(f(rj - 0.020, -0.012), f(rj - 0.030, 0.016), 0.0045, 'caoutchouc', 10)
    p.cyl(f(rj - 0.030, 0.016), f(rj - 0.034, 0.030), 0.0036, 'noir', 10, 0.001)


def moyeu(p, r, z, h, mat='noir', n=28):
    p.tour([(r * 1.12, z - 0.004), (r * 1.10, z + 0.002), (r, z + 0.004), (r * 0.97, z + h * 0.8), (r * 0.85, z + h), (0, z + h * 1.04)], mat, n, VERS_X)


def piece_(nom, cle, rayon, larg, trous):
    p = Piece(nom, extras={'axe': 'X', 'exterieur': '+X', 'rayon': rayon, 'largeur': larg, 'pneu': cle, 'entraxe': trous}, angle=34)
    p.sol = None
    return p


def route(p, R_, l, rj, n, zig=0.0035, haut=0.0072, lames=True):
    """Sculpture de route : nervure centrale en ligne brisée, deux rangs, épaules entaillées."""
    q = Pneu(p, R_, l, rj, haut)
    C = 2 * PI * R_
    a = C / n
    W = q.w * q.ep
    g = 0.0030
    for k in range(n):
        u = k * a
        z = lambda i: zig * (1 if i % 2 else -1)
        # nervure centrale
        q.bloc([(u, -W * 0.14 + z(0)), (u + a / 2, -W * 0.14 + z(1)), (u + a * 0.96, -W * 0.14 + z(0) * 0.9), (u + a * 0.96, W * 0.14 + z(0) * 0.9), (u + a / 2, W * 0.14 + z(1)), (u, W * 0.14 + z(0))])
        for s in (-1, 1):
            e = a * (0.5 if s > 0 else 0)
            x0, x1 = W * 0.14 + g * 1.4 + zig, W * 0.58
            q.bloc([(u + e, s * x0), (u + e + a * 0.90, s * x0), (u + e + a * 0.90 + 0.004, s * x1), (u + e + 0.004, s * x1)])
            x2, x3 = x1 + g * 1.2, W * 1.0
            for j in range(2):
                f = u + j * a / 2 + 0.006
                q.bloc([(f, s * x2), (f + a * 0.42, s * x2), (f + a * 0.42 + 0.002, s * x3), (f + 0.002, s * x3)])
    # entailles d'épaule
    for k in range(n):
        for s in (-1, 1):
            t = (k + 0.5) * a
            q.epaulement(t - a * 0.30, t + a * 0.30, W * 0.985, s, 0.016, 0.0006)
    return q


def neige(p, R_, l, rj, n):
    """Pneu d'hiver : pavés lamellisés en flèche et petits clous."""
    q = Pneu(p, R_, l, rj, 0.0105)
    a = 2 * PI * R_ / n
    W = q.w * q.ep
    for k in range(n):
        u = k * a
        for s in (-1, 1):
            d = a * 0.5 if s > 0 else 0
            for x0, x1, inc in ((W * 0.05, W * 0.44, 0.30), (W * 0.52, W * 1.0, 0.16)):
                m = 3
                for j in range(m):          # lamelles
                    f0, f1 = u + d + a * 0.80 * j / m, u + d + a * 0.80 * (j + 0.86) / m
                    dy = (x1 - x0) * inc
                    q.bloc([(f0, s * x0), (f1, s * x0), (f1 + dy, s * x1), (f0 + dy, s * x1)], pente=0.0005)
            q.epaulement(u + d + a * 0.1, u + d + a * 0.72, W * 0.97, s, 0.026, 0.0016)
            if k % 2 == 0:
                x = W * 0.74
                t = (u + d + a * 0.42) / R_
                b = V((math.cos(t), math.sin(t), 0))
                r = q.top(x)
                p.cyl(VERS_X @ (b * (r - 0.002) + V((0, 0, s * x))), VERS_X @ (b * (r + 0.0016) + V((0, 0, s * x))), 0.0028, 'acier', 8)
    return q


def crampons(p, R_, l, rj, n):
    q = Pneu(p, R_, l, rj, 0.017, 0.76, 0.006)
    a = 2 * PI * R_ / n
    W = q.w * q.ep
    for k in range(n):
        u = k * a
        for s in (-1, 1):
            d = a * 0.5 if s > 0 else 0
            x0, x1 = W * 0.06, W * 0.52
            b = [(u + d, s * x0), (u + d + a * 0.52, s * x0), (u + d + a * 0.80, s * x1 * 0.80), (u + d + a * 0.74, s * x1), (u + d + a * 0.30, s * x1), (u + d + a * 0.02, s * x0 * 3.2)]
            q.bloc(b, pente=0.0022)
            q.epaulement(u + d + a * 0.46, u + d + a * 0.95, W * 0.62, s, 0.062 if k % 2 else 0.046, 0.0055)
            q.bloc([(u + d + a * 0.02, s * W * 0.64), (u + d + a * 0.24, s * W * 0.64), (u + d + a * 0.28, s * W * 0.95), (u + d + a * 0.06, s * W * 0.95)], pente=0.002, haut=0.002)
    return q


def sport(p, R_, l, rj, n):
    """Gomme tendre : presque lisse, longues entailles obliques."""
    q = Pneu(p, R_, l, rj, 0.0050, 0.84, 0.004)
    a = 2 * PI * R_ / n
    W = q.w * q.ep
    for k in range(n):
        u = k * a
        q.bloc([(u, -W * 0.10), (u + a * 0.992, -W * 0.10), (u + a * 0.992, W * 0.10), (u, W * 0.10)], pente=0.0003)
        for s in (-1, 1):
            d = a * 0.33 if s > 0 else 0
            q.bloc([(u + d, s * W * 0.155), (u + d + a * 0.95, s * W * 0.155), (u + d + a * 0.95 + 0.018, s * W * 0.50), (u + d + 0.018, s * W * 0.50)], pente=0.0004)
            q.bloc([(u + d + 0.019, s * W * 0.555), (u + d + a * 0.94 + 0.019, s * W * 0.555), (u + d + a * 0.94 + 0.027, s * W * 1.0), (u + d + 0.027, s * W * 1.0)], pente=0.0004)
    return q


def camion(p, R_, l, rj, n):
    q = Pneu(p, R_, l, rj, 0.015, 0.80, 0.007)
    a = 2 * PI * R_ / n
    W = q.w * q.ep
    for k in range(n):
        u = k * a
        for s in (-1, 1):
            d = a * 0.5 if s > 0 else 0
            q.bloc([(u + d, s * 0.004), (u + d + a * 0.86, s * 0.004), (u + d + a * 0.98, s * W * 0.20), (u + d + a * 0.86, s * W * 0.40), (u + d, s * W * 0.40), (u + d + a * 0.12, s * W * 0.20)], pente=0.0016)
            q.bloc([(u + d + a * 0.1, s * W * 0.47), (u + d + a * 0.90, s * W * 0.47), (u + d + a * 0.80, s * W * 0.985), (u + d + a * 0.20, s * W * 0.985)], pente=0.0016)
            q.epaulement(u + d + a * 0.22, u + d + a * 0.78, W * 0.97, s, 0.040, 0.003)
    return q


def construire():
    # --- citadine : tôle à petits trous, enjoliveur chromé
    p = piece_('roue_mini', 'mini', 0.28, 0.145, 4)
    q = route(p, 0.28, 0.145, 0.157, 36)
    for t in (0.6, 0.6 + PI):
        q.texte('RIVES 145', 0.222, t + 0.45, 0.020)
    jante(p, 0.157, 0.112, [(0, 0.030), (0.040, 0.030), (0.062, 0.031), (0.074, 0.022), (0.096, 0.012), (0.118, 0.026), (0.136, 0.014), (0.139, 0.006)], trous=[(8, 0.115, (0.0085, 0.0085), 0.0)])
    ecrous(p, 4, 0.050, 0.030, 0.0085)
    moyeu(p, 0.024, 0.030, 0.012, 'acier')
    valve(p, 0.157, 0.030, 0.39)
    p.finir()
    p = Piece('enjoliveur_mini', extras={'pour': 'roue_mini'})
    p.sol = None
    p.tour([(0.074, 0.028), (0.0785, 0.030), (0.0790, 0.034), (0.074, 0.044), (0.060, 0.053), (0.036, 0.058), (0.030, 0.061), (0.024, 0.0625), (0, 0.063)], 'chrome', 56, VERS_X)
    p.anneau([(0.044, 0.0560), (0.050, 0.0555), (0.052, 0.0545), (0.047, 0.0575)], 'chrome', 56, VERS_X)
    p.tour([(0.0205, 0.0625), (0.0195, 0.0638), (0, 0.0642)], 'noir', 32, VERS_X)
    p.texte('R', VERS_X @ T(0, 0, 0.0643) @ R(PI / 2, 'Z'), 0.022, 'creme', 0.0004, 2)
    p.finir()

    # --- route cinq trous
    disque5 = [(0, 0.032), (0.046, 0.032), (0.074, 0.034), (0.088, 0.024), (0.112, 0.010), (0.140, 0.026), (0.164, 0.014), (0.170, 0.002)]
    p = piece_('roue_route', 'route', 0.33, 0.175, 5)
    q = route(p, 0.33, 0.175, 0.19, 38, 0.0040, 0.0078)
    for t in (0.6, 0.6 + PI):
        q.texte('RIVES 175', 0.270, t + 0.45, 0.022)
    jante(p, 0.19, 0.140, disque5, trous=[(10, 0.138, (0.0115, 0.0165), 0.0)])
    ecrous(p, 5, 0.057, 0.033)
    moyeu(p, 0.031, 0.032, 0.016, 'noir')
    valve(p, 0.19, 0.036, 0.32)
    p.finir()
    p = Piece('enjoliveur_route', extras={'pour': 'roue_route'})
    p.sol = None
    pr = [(0.176, 0.050), (0.180, 0.052), (0.180, 0.056), (0.168, 0.060), (0.150, 0.055), (0.120, 0.058), (0.085, 0.070), (0.060, 0.075), (0.048, 0.080), (0.030, 0.084), (0, 0.085)]
    p.tour(pr, 'chrome', 72, VERS_X)
    for k in range(20):          # ouïes embouties
        a = 2 * PI * k / 20
        p.boite((0.134, 0, 0.0570), (0.026, 0.0075, 0.003), 'noir', 0.0014, 2, VERS_X @ R(a, 'Z'))
    p.finir()

    # --- crampons : jante ajourée, moyeu débrayable
    p = piece_('roue_crampons', 'crampons', 0.36, 0.215, 5)
    q = crampons(p, 0.36, 0.215, 0.19, 24)
    for t in (0.4, 0.4 + PI):
        q.texte('MONTAGNE', 0.262, t + 0.80, 0.028)
    jante(p, 0.19, 0.170, [(0, 0.044), (0.050, 0.044), (0.078, 0.046), (0.092, 0.036), (0.112, 0.024), (0.142, 0.038), (0.164, 0.022), (0.170, 0.008)], trous=[(8, 0.136, (0.0165, 0.0235), 0.0)])
    ecrous(p, 5, 0.060, 0.045)
    p.tour([(0.044, 0.040), (0.043, 0.062), (0.038, 0.068), (0.030, 0.070), (0.030, 0.088), (0.026, 0.092), (0, 0.093)], 'noir', 32, VERS_X)
    p.boite((0, 0, 0.0945), (0.044, 0.010, 0.007), 'orange', 0.002, 2, VERS_X)
    valve(p, 0.19, 0.045, 0.39)
    p.finir()

    # --- neige : tôle noire
    p = piece_('roue_neige', 'neige', 0.33, 0.175, 5)
    q = neige(p, 0.33, 0.175, 0.19, 28)
    for t in (0.6, 0.6 + PI):
        q.texte('RIVES NEIGE', 0.268, t + 0.60, 0.026)
    jante(p, 0.19, 0.140, disque5, 'noir', trous=[(10, 0.138, (0.0115, 0.0165), 0.0)])
    ecrous(p, 5, 0.057, 0.033)
    moyeu(p, 0.031, 0.032, 0.014, 'acier')
    valve(p, 0.19, 0.036, 0.32)
    p.finir()

    # --- sport : alliage cinq branches
    p = piece_('roue_sport', 'sport', 0.32, 0.205, 5)
    q = sport(p, 0.32, 0.205, 0.19, 40)
    for t in (0.6, 0.6 + PI):
        q.texte('VIRAGE 205', 0.262, t + 0.72, 0.022)
    jante(p, 0.19, 0.180, [(0, 0.030), (0.045, 0.031), (0.075, 0.036), (0.110, 0.044), (0.150, 0.056), (0.170, 0.062)], 'alu', trous=[(5, 0.050, (0.0095, 0.0095), PI / 5)], rayons=(5, 0.030, 0.021, 0.080, 0.158), cible=2600, pas_=0.0055)
    ecrous(p, 5, 0.050, 0.014, 0.0088, 0.012, ph=PI / 5)
    p.tour([(0.027, 0.028), (0.0265, 0.038), (0.023, 0.042), (0, 0.043)], 'noir', 32, VERS_X)
    p.texte('R', VERS_X @ T(0, 0, 0.0431) @ R(PI / 2, 'Z'), 0.024, 'alu', 0.0004, 2)
    valve(p, 0.19, 0.050, 0.62)
    p.finir()

    # --- poids lourd : disque profond, mains, cercle de verrouillage
    p = piece_('roue_camion', 'camion', 0.48, 0.250, 6)
    q = camion(p, 0.48, 0.250, 0.27, 32)
    for t in (0.6, 0.6 + PI):
        q.texte('RIVES PL', 0.372, t + 0.72, 0.034)
    jante(p, 0.27, 0.200, [(0, 0.052), (0.080, 0.052), (0.128, 0.053), (0.150, 0.044), (0.185, 0.012), (0.222, -0.012), (0.246, -0.018), (0.250, -0.020)], trous=[(6, 0.196, (0.0185, 0.034), PI / 6)], cible=1700)
    ecrous(p, 6, 0.110, 0.052, 0.0165, 0.022)
    p.tour([(0.080, 0.050), (0.078, 0.080), (0.070, 0.088), (0.058, 0.090), (0.056, 0.128), (0.050, 0.134), (0, 0.136)], 'fonte', 36, VERS_X)
    for k in range(8):
        a = 2 * PI * k / 8
        p.vis(VERS_X @ V((0.068 * math.cos(a), 0.068 * math.sin(a), 0.088)), (1, 0, 0), 0.007, 'acier', 0.006)
    p.anneau([(0.268, 0.090), (0.276, 0.089), (0.281, 0.098), (0.274, 0.106), (0.266, 0.102)], 'jante', 72, VERS_X)
    valve(p, 0.27, 0.0, 0.52)
    p.finir()

    # --- adaptateur de moyeu : visible entre moyeu et roue quand les entraxes diffèrent
    p = Piece('adaptateur_moyeu', extras={'epaisseur': 0.032, 'axe': 'X'})
    p.sol = None
    p.tour([(0.035, -0.016), (0.092, -0.016), (0.096, -0.012), (0.096, 0.012), (0.092, 0.016), (0.035, 0.016)], 'alu', 48, VERS_X)
    ecrous(p, 5, 0.057, 0.016, 0.0085, 0.010, ph=0.3)
    p.finir()


def reduit_roue(o, ratio, mini):
    """Allège surtout la sculpture du pneu : jante et flanc gardent leur rond, un bord grossi s'y voit tout de suite."""
    if ratio < 0.2 or not o.name.startswith('roue_'):
        return base.reduit_plat(o, ratio, mini)
    q = o.copy()
    q.data = o.data.copy()
    bpy.context.scene.collection.objects.link(q)
    r = [math.hypot(v.co.y, v.co.z) for v in q.data.vertices]
    R_ = max(r)
    g = q.vertex_groups.new(name='sculpture')
    for i, d in enumerate(r):
        g.add([i], 0.08 + 0.92 * min(1.0, max(0.0, (d / R_ - 0.80) / 0.08)), 'REPLACE')
    d = q.modifiers.new('d', 'DECIMATE')
    d.ratio = max(ratio, mini / triangles(o))
    d.vertex_group = 'sculpture'
    d.invert_vertex_group = False
    d.vertex_group_factor = 0.001 if mini > 1000 else 0.004
    me = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    q.modifiers.clear()
    q.vertex_groups.clear()
    vieux = q.data
    q.data = me
    bpy.data.meshes.remove(vieux)
    me.set_sharp_from_angle(angle=math.radians(50))
    return q


if __name__ == '__main__':
    vider()
    construire()
    base.reduit_plat, base.reduit = base.reduit, reduit_roue
    exporter('roues', 'Roues', {'genre': 'roues', 'rouillee': 'même modèle, état bas et sans enjoliveur',
             'montage': 'Centre sur ancre_roue_*, demi-tour autour de y à gauche. Si rayon > rayon_max, lever la caisse de sorte que la roue passe sous la lèvre.'}, sol=None, pres=0.55)
