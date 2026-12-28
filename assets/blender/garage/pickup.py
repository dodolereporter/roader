"""Pick-up ancien à ailes rondes (châssis « utilitaire »), carrosserie supplémentaire.

Usage : blender -b --python-exit-code 1 -P pickup.py
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coque import *

Y_AV, Y_AR, VOIE, R_ROUE = 1.46, -1.32, 0.720, 0.36
R_ARCHE, Z_ARCHE = 0.430, 0.375
SOL = 0.52
LARG = courbe([(0.40, 0.735), (0.70, 0.765), (1.00, 0.770), (1.08, 0.760), (1.35, 0.700), (1.62, 0.610)])
PAV = courbe([(-0.50, 1.625), (-0.1, 1.675), (0.3, 1.670), (0.6, 1.62)])
CAPL = courbe([(0.7, 0.60), (1.2, 0.500), (1.7, 0.425), (2.08, 0.365)])
CAPH = courbe([(0.7, 1.130), (1.2, 1.130), (1.65, 1.105), (1.95, 1.030), (2.08, 0.95)])
PHARE = (0.625, 2.020, 0.805)
MOTEUR = (0.0, 1.38, 0.465)
SIEGE_X = 0.36
OEIL = (-SIEGE_X, 0.02, 1.420)
CV = (-SIEGE_X, 0.455, 1.090)
INCL = 0.52


def baie_av(x, y, z):
    return 0.815 * (y - 0.790) + 0.580 * (z - 1.13) + 0.17 * x * x


def champ(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    Q = np.stack([x, y, z], 1)
    bas = inter((x - LARG(z), z - 1.13, 0.36 - z, y - 0.90 + 0.10 * (x / 0.7) ** 2, -0.545 + 0.05 * (x / 0.7) ** 2 - y), 0.090)
    haut = inter((x - LARG(z), z - PAV(y) + 0.085 * (x / 0.6) ** 2, 0.95 - z, baie_av(x, y, z), -0.545 + 0.06 * (x / 0.7) ** 2 + 0.16 * np.clip(z - 1.1, 0, 1) ** 1.5 - y), 0.110)
    d = union(bas, haut, 0.035)
    nez = y - 2.125 + 0.14 * (x / 0.4) ** 2 + 0.10 * np.clip(z - 0.80, 0, 1) ** 1.6 + 0.05 * np.clip(0.75 - z, 0, 1)
    capot = inter((x - CAPL(y), z - CAPH(y) + 0.10 * (x / 0.5) ** 2, 0.36 - z, nez, 0.4 - y), 0.130)
    d = union(d, capot, 0.050)
    # ailes avant rondes et longues
    r = np.hypot((y - Y_AV) / 1.13, np.maximum(z - 0.36, 0))
    aile = inter((r - 0.565 + 0.05 * np.clip((x - 0.6) / 0.25, 0, 1) ** 2, 0.30 - x, x - 0.860, 0.34 - z), 0.110)
    d = union(d, aile, 0.070)
    d = union(d, capsule(Q, (PHARE[0], 1.55, 0.795), (PHARE[0], 1.955, PHARE[2]), 0.110, 0.118), 0.070)
    ext = marche(x, 0.45, 0.62)
    d = d - 0.013 * bosse(np.hypot(y - Y_AV, z - Z_ARCHE) - (R_ARCHE + 0.005), 0, 0.040) * ext
    return d - 0.006 * bosse(z - 1.035, 0, 0.018) * ext * marche(0.88 - y, 0, 0.12) * marche(y, -0.52, -0.44)


C_PORTE = chemin([(0.735, 0.53), (0.735, 1.02), (0.590, 1.155), (0.345, 1.540), (-0.255, 1.555), (-0.290, 1.10), (-0.290, 0.53)], [0.05, 0.10, 0.12, 0.08, 0.06, 0.2, 0.05], 7, True)
C_VITRE = chemin([(0.505, 1.135), (0.290, 1.474), (-0.205, 1.490), (-0.235, 1.135)], [0.04, 0.06, 0.06, 0.05], 7, True)
C_PB = chemin([(-0.565, 1.185), (0.565, 1.185), (0.470, 1.490), (-0.470, 1.490)], [0.08, 0.08, 0.075, 0.075], 8, True)
C_LUN = rect(-0.46, 1.185, 0.46, 1.485, 0.085, 8)
C_CAPOT = chemin([(-0.455, 0.910), (0.455, 0.910), (0.435, 1.40), (0.355, 1.860), (0.0, 1.935), (-0.355, 1.860), (-0.435, 1.40)], [0.035, 0.035, 0.5, 0.08, 0.7, 0.08, 0.5], 9, True)
C_CAL = rect(-0.275, 0.545, 0.275, 0.855, 0.085, 10)
GOUT = 1.572


def carrosserie():
    C = Coque(champ, (-0.94, -0.66, 0.26), (0.94, 2.26, 1.78), 0.0145)
    S = C.S
    chrono('maillage')
    C.ouvrir(lambda P: np.minimum(P[:, 2] - 0.42, np.maximum(P[:, 2] - 0.445, P[:, 1] - 0.88)))
    C.ouvrir(zone_cote(cercle(Y_AV, Z_ARCHE, R_ARCHE, 80), 0.44), sym=True)
    J = 0.0090
    toit = C.ouvrir(lambda P: GOUT - P[:, 2], 0.004)
    capot = C.ouvrir(zone_dessus(C_CAPOT, 0.85), J)
    portes = C.cotes(zone_cote(C_PORTE, 0.40), J)
    pb = C.ouvrir(zone_face(C_PB, 1, 0.2))
    lun = C.ouvrir(zone_face(C_LUN, -1, 0.0))
    avant = C.ouvrir(lambda P: 0.815 - P[:, 1], 0.004)
    auvent, avant = S.couper(avant, lambda P: np.maximum(np.maximum(P[:, 1] - 0.924, np.abs(P[:, 0]) - 0.485), 0.95 - P[:, 2]), 0.004)
    _, avant = S.couper(avant, lambda P: np.maximum(np.hypot(np.abs(P[:, 0]) - PHARE[0], P[:, 2] - PHARE[2]) - 0.1015, 1.7 - P[:, 1]))
    face, avant = S.couper(avant, lambda P: np.maximum(np.abs(P[:, 0]) - (0.405 + 0.06 * np.clip(1.9 - P[:, 1], 0, 1)), 0.50 - P[:, 2]), 0.005)
    _, face = S.couper(face, zone_face(C_CAL, 1, 1.7))
    chrono('découpe')

    p = Piece('caisse')
    b = p.surface(S, C.M, 'peinture', 0.022, cible=7600, dos='habitacle', ep=0.020)
    p.surface(S, auvent, 'peinture', 0.014, cible=700, dos='noir', ep=0.012)
    joints_vitre(p, b, lambda q: q[:, 2].min() > 1.14 and np.abs(q[:, 0]).max() < 0.63, 0.0120)
    joint_porte(p, S, C_PORTE)
    for s in (-1, 1):
        for k in range(10):
            A = sur(S, (s * (0.12 + k * 0.024), 0.868, 1.6), (0, 0, -1), (0, 1, 0))
            p.boite((0, 0, 0.0004), (0.0105, 0.030, 0.0024), 'noir', 0, 1, A)
    for t, s in COTES:
        p.M = cote(s)
        p.boite((0.790, 0.22, 0.435), (0.19, 1.22, 0.030), 'noir', 0.008, 2)     # marchepied
        for k in range(20):
            p.boite((0.795, -0.33 + k * 0.058, 0.4515), (0.155, 0.012, 0.004), 'alu', 0)
        p.boite((0.690, 0.22, 0.512), (0.07, 0.98, 0.010), 'alu', 0.003)
    p.M = Matrix.Identity(4)
    A = sur(S, (2, -0.415, 0.93), (-1, 0, 0))
    p.tour([(0.046, 0.0), (0.046, 0.004), (0.041, 0.011), (0.032, 0.015), (0, 0.016)], 'chrome', 40, A)
    p.finir()

    p = Piece('toit')
    b = p.surface(S, toit, 'peinture_toit', 0.010, cible=2600, dos='habitacle_clair', ep=0.013)
    q, n = b[0]
    bourrelet(p, (q + np.array([0, 0, -0.004]), n), 0.0100, 'chrome', 0.004, 8, 0.8)
    p.finir()
    p = Piece('pare_brise', extras={'uv': '0 à 1'})
    verre(p, S, pb, -0.004, 600)
    p.finir()
    p = Piece('vitres')
    verre(p, S, lun, -0.004, 300)
    p.finir()

    p = Piece('capot', (0, 0.917, 1.130), {'axe': 'X', 'ouverture': 1.0, 'cache_moteur': True})
    p.surface(S, capot, 'peinture', 0.014, cible=4200, dos='noir', ep=0.012)
    baguette(p, S, [(0, 0.97, 0), (0, 1.88, 0)], (0, 0, -1), 0.0085, 0.0065, n=28)
    dessous_capot(p, S, [[(s * 0.40, 0.98, 0), (s * 0.32, 1.80, 0)] for s in (-1, 1)] + [[(-0.39, 0.99, 0), (0.39, 0.99, 0)], [(-0.31, 1.80, 0), (0.31, 1.80, 0)], [(-0.36, 1.40, 0), (0.36, 1.40, 0)]])
    embleme(p, sur(S, (0, 1.905, 3), (0, 0, -1), (0, 1, 0)) @ T(0, 0, 0.002), 0.026)
    p.finir()

    for t, s in COTES:
        m, _ = S.couper(avant, lambda P, s=s: -s * P[:, 0])
        p = Piece('aile' + t)
        p.surface(S, m, 'peinture', 0.018, cible=6600, dos='noir', ep=0.016)
        p.M = cote(s)
        phare(p, T(*PHARE) @ repere((0, 0, 0), (-1, 0, 0), (0, 0, 1)) @ R(-0.03, 'X'), 0.098, 0.11)
        feu_rond(p, sur(S, (0.625, 4, 0.640), (0, -1, 0)) @ T(0, 0, 0.001), 0.030, 'feu_orange')
        # joues de capot : trois grilles
        for k in range(8):
            y = 1.10 + k * 0.052
            q, n = ligne(S, [(0, y, 0.945), (0, y - 0.012, 1.030)], (-1, 0, 0), 6, 1.2)
            ruban(p, q + n * 0.001, n, 0.011, 0.007, 'peinture', 8)
        p.finir()

    p = Piece('face_avant')
    b = p.surface(S, face, 'peinture', 0.018, cible=2800, dos='noir', ep=0.016)
    for q, n in b:
        if np.abs(q[:, 0]).max() < 0.31 and np.ptp(q[:, 0]) > 0.4:
            bourrelet(p, (q, n), 0.0125, 'chrome', 0.003, 10, 0.95)
    calandre_barres(p, S, [0.590, 0.645, 0.700, 0.755, 0.810], lambda z: 0.268 - 0.050 * abs((z - 0.700) / 0.15) ** 4, 0.008, 'chrome', 0.0105, 0.012, (0.25, 0.555, 0.845))
    embleme(p, sur(S, (0, 4, 0.900), (0, -1, 0)) @ T(0, 0, 0.002), 0.030)
    p.finir()

    for s, m in portes:
        v, m = C.dans(m, zone_cote(C_VITRE, 0.40), s)
        porte(S, s, m, v, (0.735, 0.727, SOL), (-0.185, 0.985), (-0.195, 0.940), ((0.730, 0.66), (0.730, 0.97)), trim=[(0.712, 1.035), (-0.272, 1.035)], ceinture=1.10, deflecteur=((0.285, 1.142), (0.250, 1.474)), jr=0.0100)
        garniture(S, s, (0.735, 0.727, SOL), chemin([(0.690, 0.555), (0.690, 1.03), (0.565, 1.098), (-0.240, 1.098), (-0.240, 0.555)], [0.04, 0.08, 0.05, 0.03, 0.04], 5, True), (-0.20, 0.65, 0.62, 0.84), accoud=(0.05, 0.905), manette=(0.40, 0.915), ouvre=(0.28, 1.010), dec=-0.034, pas_cote=0.048)
    return S


B0, B1, BX, BZ, BH = -2.42, -0.60, 0.640, 0.700, 1.060


def aile_ar(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    r = np.hypot((y - Y_AR) / 1.12, np.maximum(z - 0.36, 0))
    d = inter((r - 0.545 + 0.06 * np.clip((x - 0.66) / 0.2, 0, 1) ** 2, 0.58 - x, x - 0.862, 0.34 - z), 0.095)
    return d - 0.013 * bosse(np.hypot(y - Y_AR, z - Z_ARCHE) - (R_ARCHE + 0.005), 0, 0.040) * marche(x, 0.60, 0.72)


def benne():
    p = Piece('benne', (0, (B0 + B1) / 2, BZ), {'amovible': True, 'interieur': [2 * BX - 0.03, B1 - B0 - 0.05, BH - BZ]})
    ym, ly = (B0 + B1) / 2, B1 - B0
    for k in range(9):                      # lattes de bois et joncs d'acier
        w = (2 * BX - 0.04) / 9
        p.boite((-BX + 0.02 + (k + 0.5) * w, ym, BZ), (w - 0.016, ly - 0.03, 0.028), 'bois', 0.003)
        if k:
            p.boite((-BX + 0.02 + k * w, ym, BZ + 0.008), (0.022, ly - 0.03, 0.018), 'acier', 0.003)
            for y in np.arange(B0 + 0.15, B1 - 0.05, 0.40):
                p.tour([(0.006, 0), (0.005, 0.002), (0, 0.003)], 'acier', 10, T(-BX + 0.02 + k * w, float(y), BZ + 0.017))
    for y in np.linspace(B0 + 0.12, B1 - 0.12, 5):
        p.boite((0, float(y), BZ - 0.045), (2 * BX - 0.03, 0.055, 0.055), 'noir', 0.005)
    nerv = lambda y, z: 0.010 * float(marche(abs(z - (BZ + BH) / 2), 0.110, 0.085) * marche(abs(y - ym), ly / 2 - 0.08, ly / 2 - 0.12))
    for t, s in COTES:
        p.M = cote(s)
        p.plaque(rect(B0, BZ - 0.055, B1, BH, 0.004), ep=0.004, mat='peinture', b=0.001, f=lambda y, z: (BX + nerv(y, z), y, z), sens=1, u=[B0 + 0.08, B0 + 0.12, B1 - 0.12, B1 - 0.08], v=[(BZ + BH) / 2 + q for q in (-0.110, -0.085, 0.085, 0.110)])
        p.tube([(BX + 0.012, B0 + 0.004, BH), (BX + 0.012, B1 - 0.004, BH)], 0.022, 'peinture', 18)
        for y in (B0 + 0.03, ym, B1 - 0.03):     # ranchers
            p.boite((BX + 0.012, y, (BZ + BH) / 2 - 0.02), (0.030, 0.050, BH - BZ + 0.03), 'peinture', 0.006, 2)
            p.boite((BX + 0.012, y, BH + 0.019), (0.030, 0.045, 0.008), 'noir', 0.002)
        # chaîne de ridelle, anneaux d'arrimage
        for y in (B0 + 0.45, B1 - 0.35):
            p.tube([V((BX - 0.012 - 0.016 * abs(math.sin(a)), y + 0.022 * math.cos(a), BZ + 0.20 + 0.022 * math.sin(a))) for a in np.linspace(0, 2 * PI, 15)[:-1]], 0.0045, 'acier', 8, ferme=True)
    p.M = Matrix.Identity(4)
    p.plaque(rect(-BX, BZ - 0.055, BX, BH, 0.004), ep=0.004, mat='peinture', b=0.001, f=lambda x, z: (x, B1 - 0.010 * float(marche(abs(z - (BZ + BH) / 2), 0.110, 0.085) * marche(abs(x), BX - 0.08, BX - 0.12)), z), sens=-1, u=[-BX + 0.08, -BX + 0.12, BX - 0.12, BX - 0.08], v=[(BZ + BH) / 2 + q for q in (-0.110, -0.085, 0.085, 0.110)])
    p.tube([(-BX, B1, BH), (BX, B1, BH)], 0.020, 'peinture', 18)
    p.finir()

    # ailes arrière rapportées, gonflées
    S2 = Surface(aile_ar, (-0.94, -2.05, 0.26), (0.94, -0.60, 0.98), 0.0145)
    M = (S2.V, S2.F)
    ab = lambda g: (lambda P: g(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1)))
    _, M = S2.couper(M, lambda P: P[:, 2] - 0.42)
    _, M = S2.couper(M, ab(zone_cote(cercle(Y_AR, Z_ARCHE, R_ARCHE, 80), 0.44)))
    _, M = S2.couper(M, lambda P: np.abs(P[:, 0]) - 0.652)
    for t, s in COTES:
        m, _ = S2.couper(M, lambda P, s=s: -s * P[:, 0])
        q = Piece('aile_arriere_' + t, extras={'suit': 'benne'})
        b = q.surface(S2, m, 'peinture', 0.016, cible=3600, dos='noir', ep=0.014)
        q.finir()

    # hayon rabattable
    q = Piece('hayon', (0, B0 - 0.012, BZ - 0.035), {'axe': 'X', 'ouverture': 1.55, 'suit': 'benne'})
    yb = B0 - 0.012
    zc = (BZ - 0.03 + BH) / 2
    q.plaque(rect(-BX + 0.012, BZ - 0.03, BX - 0.012, BH - 0.005, 0.012, 4), ep=0.026, mat='peinture', b=0.004, seg=2, M=repere((0, yb - 0.012, 0), (1, 0, 0), (0, 0, 1)))
    q.tube([(-BX + 0.02, yb, BH), (BX - 0.02, yb, BH)], 0.020, 'peinture', 18)
    q.plaque(rect(-BX + 0.09, BZ + 0.05, BX - 0.09, BH - 0.07, 0.03, 6), ep=0.008, mat='peinture', b=0.004, seg=2, M=repere((0, yb - 0.018, 0), (1, 0, 0), (0, 0, 1)))
    q.texte('ROADER', repere((0, yb - 0.0185, zc), (1, 0, 0), (0, 0, 1)), 0.155, 'creme', 0.0015, 3)
    for s in (-1, 1):
        q.tube([(s * (BX - 0.045), yb - 0.02, BH - 0.045), (s * (BX - 0.045), yb - 0.040, BH - 0.040), (s * (BX - 0.045), yb - 0.040, BH - 0.12)], 0.006, 'acier', 8)
        q.cyl((s * (BX - 0.10) - 0.05, yb, BZ - 0.035), (s * (BX - 0.10) + 0.05, yb, BZ - 0.035), 0.013, 'acier', 14, 0.002)
    q.finir()
    return S2


def dessous(S):
    p = Piece('plancher')
    p.sol = None

    def sol(x, y):
        tun = 0.10 * float(marche(abs(x), 0.20, 0.13))
        monte = 0.36 * max(0, (y - 0.60) / 0.27) ** 1.1 if y > 0.60 else 0
        return (x, y, SOL + max(tun, monte))
    p.plaque([(-0.705, -0.50), (0.705, -0.50), (0.705, 0.875), (-0.705, 0.875)], ep=0.004, mat='noir', f=lambda x, y: (lambda q: (q[0], sous_tole(champ, abs(q[0]), q[1], q[2], 1, 0.020) if q[1] > 0.66 else q[1], q[2]))(sol(x, y)), u=pas(-0.705, 0.705, 0.045), v=pas(-0.50, 0.875, 0.05))
    for s in (-1, 1):
        p.plaque(rect(s * 0.42 - 0.17, 0.24, s * 0.42 + 0.17, 0.60, 0.03), ep=0.006, mat='caoutchouc', b=0.001, M=T(0, 0, SOL + 0.009))
        for k in range(8):
            p.boite((s * 0.42 + (k - 3.5) * 0.038, 0.42, SOL + 0.0105), (0.015, 0.33, 0.005), 'caoutchouc', 0)
    p.plaque(chemin([(-0.70, 0.54), (0.70, 0.54), (0.69, 1.15), (-0.69, 1.15)], 0.05, 5, True), ep=0.010, mat='habitacle', b=0.003, f=lambda x, z: (x, -0.478 + 0.05 * (x / 0.7) ** 2, z), sens=1, u=pas(-0.70, 0.70, 0.10))
    p.finir()

    p = Piece('chassis')
    for t, s in COTES:
        p.M = cote(s)
        puits(p, Y_AV, Z_ARCHE, R_ARCHE + 0.012, 0.505, 0.835, 'noir', True, toit=0.86)
        puits(p, Y_AR, Z_ARCHE, R_ARCHE + 0.012, 0.655, 0.835, 'noir', True)
        for dz in (-0.065, 0.065):
            p.boite((0.385, -0.15, 0.545 + dz), (0.065, 4.25, 0.008), 'noir', 0.002)
        p.boite((0.414, -0.15, 0.545), (0.008, 4.25, 0.138), 'noir', 0.002)
        for y in np.arange(-2.2, 1.9, 0.38):
            boulon(p, (0.419, float(y), 0.57), (1, 0, 0), 0.007, 0.006)
        p.boite((0.61, -0.18, 0.43), (0.40, 0.05, 0.03), 'noir', 0.004)
        p.boite((0.61, 0.62, 0.43), (0.40, 0.05, 0.03), 'noir', 0.004)
    p.M = Matrix.Identity(4)
    for y in (1.92, 0.85, 0.0, -0.85, -1.80, -2.25):
        p.boite((0, y, 0.545), (0.76, 0.06, 0.10), 'noir', 0.006)
    train(p, Y_AV, R_ROUE, VOIE, 0.40, 0.48, rt=0.135)
    train(p, Y_AR, R_ROUE, VOIE, 0.40, 0.48, pont=True, rt=0.135, lames=6, L=0.55)
    p.cyl((0, Y_AR + 0.10, 0.37), (0, 0.65, 0.47), 0.032, 'noir', 18)
    echappement_ligne(p, -0.26, 0.80, -2.42, 0.375, 0.022, silencieux=-0.45)
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.44, 0.40, 0.16), 0.035), (-0.24, -0.22, -0.1), (0.24, 0.22, 0.1), 0.016, 'noir', 700, T(0.08, -2.02, 0.52))
    # roue de secours : berceau
    p.anneau([(0.10, -0.006), (0.13, -0.006), (0.13, 0.006), (0.10, 0.006)], 'acier', 28, T(0.0, -0.36, 0.44))
    p.finir()

    p = Piece('baie_moteur', extras={'axe_capot': 'X'})
    baie_moteur(p, 0.825, 1.900, 0.462, 0.44, lambda y: 1.040 - 0.05 * max(0, (y - 1.2) / 0.7) ** 1.6, 0.54, (0.47, 1.090), MOTEUR, 0.375, serre=lambda x, y, z: sous_tole(champ, x, y, z))
    gouttiere_capot(p, S, [(0.470, 0.93, 0), (0.450, 1.40, 0), (0.373, 1.84, 0)])
    p.boite((0, 1.885, 0.985), (0.72, 0.035, 0.032), 'peinture', 0.008)
    p.boite((0, 1.930, 0.505), (0.78, 0.045, 0.05), 'peinture', 0.010)
    for s in (-1, 1):
        p.boite((s * 0.335, 1.905, 0.745), (0.05, 0.025, 0.47), 'peinture', 0.007)
    p.boite((0.340, 0.955, 0.652), (0.20, 0.155, 0.006), 'noir', 0.002)
    p.finir()
    loquet_bequille((0, 1.880, 1.005), 0.330, 0.78, S, (0, 0.917, 1.130), 1.0)


def accastillage(S, S2):
    p = Piece('pareChocs')
    m = pare_chocs(p, S, 0.500, 0.80, 0.062, 1.20, True, haut=1.05, butoirs=(0.28,), pattes=[(0.385, 1.95, 2.13)])
    plaque_immat(p, repere((0, m.y + 0.022, 0.495), (-1, 0, 0), (0, 0.02, 1)), 'RIVES 12', 0.42, 0.090)
    p.finir()
    p = Piece('pareChocs_arriere')
    L = []
    for i, x in enumerate(np.linspace(-0.84, 0.84, 33)):
        e = min(1.0, 0.5 + 0.5 * min(i, 32 - i) / 4)
        y = -2.520 + 0.07 * abs(x / 0.84) ** 4
        L.append([V((x, y - w * 1.3, 0.520 + u * 1.15 * e)) for u, w in PROFIL_LAME])
    p.loft(L, 'chrome')
    for s in (-1, 1):
        p.boite((s * 0.385, -2.38, 0.52), (0.05, 0.26, 0.07), 'noir', 0.006)
    plaque_immat(p, repere((0, -2.546, 0.520), (1, 0, 0), (0, 0, 1)), 'RIVES 12', 0.42, 0.090)
    p.finir()
    p = Piece('feux_arriere')
    for t, s in COTES:
        p.M = cote(s)
        for z, r, m in ((0.800, 0.042, 'feu_rouge'), (0.700, 0.034, 'feu_orange'), (0.618, 0.028, 'recul')):
            x = 0.735
            p.cyl((x, B0 + 0.035, z), (x, B0 - 0.030, z), r * 1.14, 'peinture', 28, 0.006)
            feu_rond(p, repere((x, B0 - 0.028, z), (1, 0, 0), (0, 0, 1)), r, m, 28)
        p.boite((0.700, B0 + 0.03, 0.71), (0.09, 0.04, 0.26), 'peinture', 0.008)
    p.finir()
    for t, s in COTES:
        base = S.rayon((s * 2, 0.600, 1.125), (-s, 0, 0))[0][0]
        retro_rond('retro_' + t, base, (s * 0.8, 0, 0.6), (s * 0.905, 0.580, 1.265), 0.068, OEIL)
    p = Piece('essuie_glaces')
    for x in (-0.33, 0.14):
        A = sur(S, (x, 0.835, 3), (0, 0, -1), (0, 1, 0))
        n = V((0, 0.815, 0.580))
        B = Matrix((V((1, 0, 0)), n.cross(V((1, 0, 0))), n)).transposed().to_4x4()
        B.translation = A.translation
        essuie(p, S, B, 0.32, 0.28, (0.30, 0.10))
    p.finir()
    p = Piece('galerie', extras={'suit': 'benne'})        # arceau et porte-échelle au-dessus de la benne
    for y in (B1 - 0.03, B0 + 0.10):
        p.tube(chemin([(-BX - 0.012, y, BH + 0.02), (-BX - 0.012, y, 1.70), (BX + 0.012, y, 1.70), (BX + 0.012, y, BH + 0.02)], 0.09, 7), 0.018, 'noir', 14)
        for s in (-1, 1):
            p.boite((s * (BX + 0.012), y, BH + 0.03), (0.06, 0.08, 0.012), 'noir', 0.003)
    for s in (-1, 1):
        p.tube([(s * (BX - 0.03), B1 + 0.10, 1.705), (s * (BX - 0.03), B0 - 0.02, 1.705)], 0.016, 'noir', 14)
    p.finir()


def habitacle(S):
    p = Piece('tableau_de_bord', extras={'place_sherlock': [0.28, 0.68, 1.155], 'place_canard': [0.28, 0.68, 1.155]})
    p.sol = None

    def bord(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        return inter((x - LARG(z) + 0.045, baie_av(x, y, z) + 0.045, z - 1.130, 0.910 - z, y - 0.81, 0.550 + 0.030 * bosse(z, 1.02, 0.08) + 0.03 * (x / 0.7) ** 2 - y), 0.034)
    solide(p, bord, (-0.78, 0.51, 0.87), (0.78, 0.85, 1.17), 0.0160, 'peinture', 3400)
    solide(p, lambda P: inter((np.abs(P[:, 0]) - 0.690, baie_av(np.abs(P[:, 0]), P[:, 1], P[:, 2]) + 0.040, P[:, 2] - 1.146, 1.118 - P[:, 2], P[:, 1] - 0.80, 0.528 + 0.03 * (P[:, 0] / 0.7) ** 2 - P[:, 1]), 0.012), (-0.74, 0.49, 1.09), (0.74, 0.84, 1.18), 0.0115, 'noir', 1500)
    fy = lambda z: 0.550 + 0.030 * float(bosse(z, 1.02, 0.08))
    gouttiere_auvent(p, champ, 0.50, 0.735, 0.920, 1.108)
    I = 0.30
    verser, cadrans, A = instruments(-SIEGE_X, 0.505, 1.045, I, (0.215, 0.088), [('cadran_vitesse', 0.0, 0.0, 0.068), ('cadran_tours', -0.128, 0.0, 0.048), ('cadran_jauges', 0.128, 0.0, 0.048)], limite=lambda x, y, z: baie_av(x, y, z) + 0.045, prof=0.24, fond='creme')
    verser(p)
    autoradio(p, face_conducteur((0.02, fy(1.05) - 0.002, 1.050)))
    for k, m in enumerate(('noir', 'creme', 'noir', 'creme')):
        bouton(p, face_conducteur((-0.055 + k * 0.050, fy(0.96), 0.965)), 0.0120, m)
    p.plaque(rect(-0.16, -0.066, 0.16, 0.066, 0.018, 6), ep=0.010, mat='peinture', f=lambda x, z: (0.40 + x, fy(1.02 + z) + 0.004, 1.02 + z), sens=1, b=0.0025, u=pas(-0.16, 0.16, 0.06), v=pas(-0.066, 0.066, 0.02))
    p.cyl((0.40, fy(1.065), 1.064), (0.40, fy(1.065) - 0.012, 1.064), 0.010, 'chrome', 20, 0.002)
    p.texte('ROADER', T(0.40, fy(1.005) + 0.0035, 1.005) @ face_conducteur((0, 0, 0)), 0.030, 'chrome', 0.0012, 3)
    for s in (-1, 1):
        aerateur(p, face_conducteur((s * 0.630, fy(1.06) + 0.018, 1.060)), 0.027)
    colonne(p, CV, INCL, 0.40)
    p.finir()
    cadrans(130)
    volant(CV, 0.200, INCL, 3, 'noir', 'plastique', 0.0125)
    retro_interieur((0.0, 0.475, 1.440), (0.0, 0.525, 1.515), OEIL, 0.195, 0.052)
    # banquette d'une seule pièce : la pièce siege_av occupe toute la largeur
    p = Piece('banquette_av', (0, -0.05, SOL))
    p.sol = None
    for s in (-1, 1):
        p.boite((s * 0.42, -0.05, SOL + 0.085), (0.05, 0.40, 0.15), 'noir', 0.006)
    A2 = T(0, -0.045, SOL + 0.235) @ R(0.10, 'X')
    coussin(p, (0, 0, 0), (1.24, 0.47, 0.14), 'velours', A2, cible=3800, h=0.0145)
    p.boite((0, 0, -0.066), (1.20, 0.44, 0.02), 'noir', 0.006, 1, A2)
    D = T(0, -0.270, SOL + 0.26) @ R(PI / 2 + 0.24, 'X') @ T(0, 0.25, 0) @ R(PI, 'Y')
    coussin(p, (0, 0, 0), (1.24, 0.50, 0.11), 'velours', D, cible=3800, h=0.0145)
    p.boite((0, 0, -0.060), (1.20, 0.46, 0.014), 'noir', 0.005, 1, D)
    p.finir()
    levier('levier', (0.0, 0.28, SOL + 0.105), 0.42, 0.10)
    p = Piece('commandes')
    p.sol = None
    pedales(p, (-0.46, -0.37, -0.28), 0.62, SOL + 0.05)
    p.tube([(-0.60, 0.56, 0.93), (-0.60, 0.50, 0.92)], 0.007, 'chrome', 10)
    p.tube([(-0.625, 0.50, 0.92), (-0.575, 0.50, 0.92)], 0.010, 'noir', 10)
    pare_soleils(p, 0.27, 0.435, 1.545, 0.38, 0.40, champ)
    plafonnier(p, 0, 0.02, 1.640)
    p.finir()


def ancres():
    A = Ancres.poser
    roues_ancres(Y_AV, Y_AR, VOIE, VOIE, R_ROUE, 0.40, 5)
    A('moteur', MOTEUR, (0, 1, 0), baie=2, volume=[0.76, 1.02, 0.64])
    A('support_moteur_G', (-0.375, MOTEUR[1], 0.42))
    A('support_moteur_D', (0.375, MOTEUR[1], 0.42))
    A('boite', (0, 1.12, 0.48), (0, -1, 0))
    A('radiateur', (0, 1.890, 0.725), (0, 1, 0), baie=2)
    A('batterie', (0.340, 0.955, 0.656))
    A('echappement', (-0.13, 0.80, 0.405), (0, -1, 0))
    A('siege_conducteur', (-SIEGE_X, -0.05, SOL), assise=SOL + 0.31)
    A('siege_passager', (SIEGE_X, -0.05, SOL), assise=SOL + 0.31)
    A('oeil', OEIL, (0, 1, 0))
    A('volant', CV, (0, 1, 0), inclinaison=INCL)
    for t, s in COTES:
        A('porte_' + t, (s * 0.735, 0.727, SOL), (0, 0, 1))
        A('phare_' + t, (s * PHARE[0], PHARE[1], PHARE[2]), (0, 1, 0))
        A('feu_' + t, (s * 0.735, B0 - 0.04, 0.80), (0, -1, 0))
    A('capot', (0, 0.917, 1.130), (1, 0, 0), ouverture=1.0)
    A('loquet_capot', (0, 1.880, 1.005))
    A('hayon', (0, B0 - 0.012, BZ - 0.035), (1, 0, 0))
    A('benne', (0, (B0 + B1) / 2, BZ + 0.014), longueur=B1 - B0, largeur=2 * BX, charge=600)
    A('attelage_arriere', (0, -2.40, 0.50), (0, -1, 0))
    A('attelage_avant', (0, 2.12, 0.46), (0, 1, 0))
    A('galerie', (0, (B0 + B1) / 2, 1.72), charge=80)


if __name__ == '__main__':
    vider()
    chrono('')
    S = carrosserie()
    chrono('carrosserie')
    dessous(S)
    S2 = benne()
    accastillage(S, S2)
    chrono('dessous, benne, accastillage')
    habitacle(S)
    chrono('habitacle')
    ancres()
    exporter('pickup', 'Pick-up ancien', {'genre': 'carrosserie', 'chassis': 'utilitaire', 'moteur_origine': 'diesel21', 'longueur': 4.75, 'largeur': 1.74, 'hauteur': 1.70, 'empattement': Y_AV - Y_AR},
             absents_loin=('retro_central', 'retro_central_glace', 'aiguille', 'commandes', 'levier', 'baie_moteur', 'loquet', 'bequille', 'cadran_tours', 'cadran_jauges', 'cadran_vitesse', 'retro_G_glace', 'retro_D_glace'),
             libres=('capot', 'porteG', 'porteD', 'garniture_porte_G', 'garniture_porte_D', 'hayon', 'galerie', 'benne', 'aile_arriere_G', 'aile_arriere_D', 'volant', 'aiguille', 'banquette_av', 'levier'))
    capots_adaptation('pickup', 'Capots d’adaptation du pick-up', champ, C_CAPOT, 0.85, ((-0.55, 0.82, 0.80), (0.55, 2.03, 1.25)), (0, 0.917, 1.130), 1.0,
                      ((0, 1.42, 1.055), (0.28, 0.40, 0.215), 0.055), chemin([(-0.29, 0.99), (0.29, 0.99), (0.27, 1.76), (-0.27, 1.76)], 0.06, 8, True))
