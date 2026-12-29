"""Sportive ancienne (châssis « sport ») : coupé à long capot et arrière fuyant.

Usage : blender -b --python-exit-code 1 -P sport.py
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coque import *

Y_AV, Y_AR, VOIE, R_ROUE = 1.22, -1.16, 0.665, 0.32
R_ARCHE, Z_ARCHE = 0.362, 0.325
SOL = 0.215
PLAN = courbe([(-2.02, 0.56), (-1.6, 0.70), (-1.15, 0.765), (-0.6, 0.742), (-0.1, 0.725), (0.5, 0.735), (1.15, 0.752), (1.6, 0.69), (1.98, 0.52)])
COUPE = courbe([(0.16, -0.07), (0.26, -0.030), (0.40, -0.004), (0.52, 0.0), (0.62, -0.012), (0.72, -0.045), (0.84, -0.11), (0.95, -0.17)])
DESSUS = courbe([(-2.02, 0.74), (-1.7, 0.805), (-1.2, 0.850), (-0.5, 0.835), (0.3, 0.835), (0.8, 0.822), (1.3, 0.775), (1.7, 0.690), (1.98, 0.56)])
NEZ = courbe([(0.18, -0.13), (0.30, -0.04), (0.42, 0.0), (0.54, -0.005), (0.64, -0.05), (0.76, -0.14)])
QUEUE = courbe([(0.20, 0.13), (0.38, 0.05), (0.58, 0.0), (0.72, -0.005), (0.80, 0.02)])
VERRE_L = courbe([(0.78, 0.655), (0.90, 0.628), (1.05, 0.572), (1.22, 0.488)])
VERRE_P = courbe([(-1.75, -0.20), (-1.3, -0.095), (-0.8, -0.028), (-0.3, 0.0), (0.1, -0.004), (0.5, -0.04)])
PAV = courbe([(-1.86, 0.80), (-1.6, 0.905), (-1.2, 1.055), (-0.8, 1.165), (-0.4, 1.222), (-0.15, 1.232), (0.05, 1.215), (0.25, 1.17)])
PHARE = (0.545, 1.742, 0.612)
MOTEUR = (0.0, 0.955, 0.385)
SIEGE_X = 0.345
OEIL = (-SIEGE_X, -0.50, 1.035)
CV = (-SIEGE_X, 0.045, 0.795)
INCL = 0.36


def baie_av(x, y, z):
    return 0.560 * (y - 0.500) + 0.828 * (z - 0.83) + 0.17 * x * x


def champ(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    Q = np.stack([x, y, z], 1)
    bas = inter((x - PLAN(y) - COUPE(z), z - DESSUS(y) + 0.060 * (x / 0.65) ** 2, 0.175 - z,
                 y - 1.925 + 0.19 * (x / 0.6) ** 2 - NEZ(z), -1.965 + 0.13 * (x / 0.6) ** 2 - y + QUEUE(z)), 0.080)
    haut = inter((x - VERRE_L(z) - VERRE_P(y), baie_av(x, y, z), z - PAV(y) + 0.085 * (x / 0.5) ** 2, 0.66 - z, -1.93 - y), 0.065)
    d = union(bas, haut, 0.055)
    # ailes galbées : fuseau avant jusqu'au phare, hanche arrière
    d = union(d, capsule(Q, (0.590, 0.55, 0.640), (PHARE[0], 1.630, PHARE[2]), 0.130, 0.118), 0.10)
    d = union(d, ellipsoide(Q, (0.585, Y_AR + 0.02, 0.545), (0.182, 0.62, 0.315)), 0.11)
    d = union(d, ellipsoide(Q, (0.580, Y_AV - 0.02, 0.50), (0.180, 0.50, 0.285)), 0.09)
    # bossage central du capot
    d = union(d, ellipsoide(Q, (0, 0.98, 0.775), (0.235, 0.62, 0.102)), 0.050)
    ext = marche(x, 0.42, 0.57)
    for yc in (Y_AV, Y_AR):
        d = d - 0.011 * bosse(np.hypot(y - yc, z - Z_ARCHE) - (R_ARCHE + 0.004), 0, 0.036) * ext
    # nervure de flanc et léger becquet
    d = d + 0.0055 * bosse(z - 0.415, 0, 0.020) * ext * marche(np.abs(y - 0.03), 0.80, 0.60)
    return d - 0.016 * bosse(y + 1.93, 0, 0.055) * bosse(z, 0.775, 0.05)


C_PORTE = chemin([(0.405, 0.245), (0.420, 0.745), (0.262, 0.855), (-0.040, 1.105), (-0.545, 1.124), (-0.640, 0.83), (-0.560, 0.245)], [0.05, 0.08, 0.10, 0.06, 0.06, 0.16, 0.05], 6, True)
C_VITRE = chemin([(0.180, 0.865), (-0.072, 1.072), (-0.500, 1.088), (-0.590, 0.865)], [0.03, 0.05, 0.05, 0.04], 6, True)
C_CUST = chemin([(-0.700, 0.872), (-0.640, 1.075), (-0.830, 1.062), (-1.185, 0.888)], [0.04, 0.045, 0.10, 0.03], 7, True)
C_PB = chemin([(-0.530, 0.866), (0.530, 0.866), (0.408, 1.094), (-0.408, 1.094)], [0.07, 0.07, 0.06, 0.06], 7, True)
C_HAYON = chemin([(-0.455, -1.880), (0.455, -1.880), (0.475, -1.30), (0.405, -0.660), (-0.405, -0.660), (-0.475, -1.30)], [0.07, 0.07, 0.4, 0.06, 0.06, 0.4], 8, True)
C_LUN = chemin([(-0.405, -1.565), (0.405, -1.565), (0.415, -1.25), (0.355, -0.760), (-0.355, -0.760), (-0.415, -1.25)], [0.06, 0.06, 0.4, 0.06, 0.06, 0.4], 8, True)
C_CAPOT = chemin([(-0.460, 0.530), (0.460, 0.530), (0.450, 1.10), (0.385, 1.640), (0.0, 1.725), (-0.385, 1.640), (-0.450, 1.10)], [0.035, 0.035, 0.6, 0.06, 0.8, 0.06, 0.6], 9, True)
C_CAL = rect(-0.290, 0.395, 0.290, 0.525, 0.064, 9)
GOUT = 1.137


def carrosserie():
    C = Coque(champ, (-0.86, -2.12, 0.10), (0.86, 2.06, 1.30), 0.0125)
    S = C.S
    chrono('maillage')
    C.ouvrir(lambda P: P[:, 2] - 0.195)
    for yc in (Y_AV, Y_AR):
        C.ouvrir(zone_cote(cercle(yc, Z_ARCHE, R_ARCHE, 72), 0.44), sym=True)
    J = 0.0082
    capot = C.ouvrir(zone_dessus(C_CAPOT, 0.5), J)
    hayon = C.ouvrir(zone_dessus(C_HAYON, 0.70), J)
    portes = C.cotes(zone_cote(C_PORTE, 0.30), J)
    cust = C.ouvrir(zone_cote(C_CUST, 0.25), sym=True)
    pb = C.ouvrir(lambda P: np.maximum(zone_face(C_PB, 1, -0.1)(P), 0.02 - P[:, 1]))
    lun, hayon = S.couper(hayon, zone_dessus(C_LUN, 0.7))
    avant = C.ouvrir(lambda P: 0.432 - P[:, 1], 0.004)
    auvent, avant = S.couper(avant, lambda P: np.maximum(np.maximum(P[:, 1] - 0.545, np.abs(P[:, 0]) - 0.485), 0.6 - P[:, 2]), 0.004)
    _, avant = S.couper(avant, lambda P: np.maximum(np.hypot(np.abs(P[:, 0]) - PHARE[0], P[:, 2] - PHARE[2]) - 0.0925, 1.45 - P[:, 1]))
    face, avant = S.couper(avant, lambda P: np.maximum(np.abs(P[:, 0]) - 0.388, 1.45 - P[:, 1]), 0.005)
    _, face = S.couper(face, zone_face(C_CAL, 1, 1.4))
    _, avant = S.couper(avant, lambda P: zone_cote(rect(0.555, 0.440, 0.700, 0.575, 0.03, 6), 0.4)(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1)))
    chrono('découpe')

    p = Piece('caisse')
    b = p.surface(S, C.M, 'peinture', 0.020, cible=10500, dos='habitacle', ep=0.018)
    p.surface(S, auvent, 'peinture', 0.014, cible=900, dos='noir', ep=0.012)
    joints_vitre(p, b, lambda q: q[:, 2].min() > 0.83 and np.ptp(q[:, 1]) < 0.7, 0.0105)
    joint_porte(p, S, C_PORTE)
    for s in (-1, 1):
        for k in range(11):
            A = sur(S, (s * (0.12 + k * 0.021), 0.515, 1.2), (0, 0, -1), (0, 1, 0))
            p.boite((0, 0, 0.0004), (0.0095, 0.026, 0.0022), 'noir', 0, 1, A)
        # gouttière chromée au-dessus des portes
        q, n = ligne(S, [(0, 0.00, GOUT - 0.052), (0, -0.09, GOUT - 0.006), (0, -0.55, GOUT + 0.003), (0, -0.80, GOUT - 0.035)], (-s, 0, 0), 26)
        ruban(p, q + n * 0.002, n, 0.0050, 0.0060, 'chrome', 8)
    for t, s in COTES:
        p.M = cote(s)
        p.boite((0.655, -0.08, 0.225), (0.10, 0.99, 0.048), 'peinture', 0.012, 3)
        p.boite((0.640, -0.08, 0.252), (0.062, 0.88, 0.005), 'alu', 0.002)
        p.boite((0.640, -0.592, 0.70), (0.035, 0.014, 0.05), 'acier', 0.003)
        # ouïe de custode
        for k in range(3):
            q, n = ligne(S, [(0, -0.700 - k * 0.034, 0.735), (0, -0.716 - k * 0.034, 0.800)], (-1, 0, 0), 6)
            ruban(p, q + n * 0.001, n, 0.010, 0.006, 'chrome' if k == 0 else 'noir', 8)
    p.M = Matrix.Identity(4)
    A = sur(S, (2, -1.00, 0.800), (-1, 0, 0.0))
    p.tour([(0.046, 0.0), (0.046, 0.004), (0.041, 0.011), (0.032, 0.015), (0, 0.016)], 'chrome', 40, A)
    p.boite((0, 0, 0.017), (0.052, 0.012, 0.010), 'chrome', 0.004, 1, A)
    p.finir()

    p = Piece('pare_brise', extras={'uv': '0 à 1'})
    verre(p, S, pb, -0.004, 600)
    p.finir()
    p = Piece('vitres')
    verre(p, S, cust, -0.004, 300)
    p.finir()

    p = Piece('capot', (0, 0.538, 0.832), {'axe': 'X', 'ouverture': 0.95, 'cache_moteur': True})
    p.surface(S, capot, 'peinture', 0.014, cible=4600, dos='noir', ep=0.012)
    dessous_capot(p, S, [[(s * 0.405, 0.60, 0), (s * 0.35, 1.58, 0)] for s in (-1, 1)] + [[(-0.39, 0.61, 0), (0.39, 0.61, 0)], [(-0.34, 1.58, 0), (0.34, 1.58, 0)]])
    # prise d'air du bossage : cadre et grille
    for k in range(5):
        q, n = ligne(S, [(-0.13, 1.478 + k * 0.012, 0), (0.13, 1.478 + k * 0.012, 0)], (0, 0, -1), 12)
        ruban(p, q + n * 0.0005, n, 0.0035, 0.0025, 'noir' if k % 2 else 'chrome', 6)
    for s in (-1, 1):                       # sangles de cuir
        q, n = ligne(S, [(s * 0.29, 1.44, 0), (s * 0.285, 1.60, 0)], (0, 0, -1), 10)
        ruban(p, q + n * 0.002, n, 0.014, 0.0022, 'velours', 6)
        A = sur(S, (s * 0.288, 1.50, 2), (0, 0, -1), (0, 1, 0))
        p.anneau([(0.012, 0.001), (0.0165, 0.001), (0.0165, 0.006), (0.012, 0.006)], 'chrome', 20, A)
    embleme(p, sur(S, (0, 1.672, 2), (0, 0, -1), (0, 1, 0)) @ T(0, 0, 0.002), 0.024)
    p.finir()

    for t, s in COTES:
        m, _ = S.couper(avant, lambda P, s=s: -s * P[:, 0])
        p = Piece('aile' + t)
        p.surface(S, m, 'peinture', 0.018, cible=6200, dos='noir', ep=0.016)
        p.M = cote(s)
        phare(p, T(*PHARE) @ repere((0, 0, 0), (-1, 0, 0), (0, 0, 1)) @ R(-0.05, 'X'), 0.090, 0.12)
        feu_rond(p, sur(S, (0.520, 3, 0.440), (0, -1, 0)) @ T(0, 0, 0.001), 0.026, 'feu_orange')
        # ouïe d'aile : lames inclinées derrière la roue
        for k in range(4):
            q, n = ligne(S, [(0, 0.580 + k * 0.032, 0.455), (0, 0.570 + k * 0.032, 0.562)], (-1, 0, 0), 6)
            ruban(p, q - n * 0.007, n, 0.010, 0.004, 'chrome', 8)
        q, n = ligne(S, [(0, 0.55, 0.51), (0, 0.71, 0.51)], (-1, 0, 0), 6)
        p.plaque(rect(0.545, 0.43, 0.71, 0.585, 0.03, 5), ep=0.002, mat='noir', M=repere((float(q[3][0]) - 0.030, 0, 0), (0, 1, 0), (0, 0, 1)))
        p.finir()

    p = Piece('face_avant')
    b = p.surface(S, face, 'peinture', 0.018, cible=2600, dos='noir', ep=0.016)
    for q, n in b:
        if np.abs(q[:, 0]).max() < 0.32 and np.ptp(q[:, 0]) > 0.4:
            bourrelet(p, (q, n), 0.0095, 'chrome', 0.003, 10, 0.95)
    calandre_barres(p, S, [0.412 + k * 0.0195 for k in range(6)], lambda z: 0.282 - 0.034 * abs((z - 0.460) / 0.065) ** 2.5, 0.014, 'chrome', 0.0032, 0.007, (0.27, 0.40, 0.52))
    embleme(p, sur(S, (0, 4, 0.460), (0, -1, 0)), 0.032)
    p.finir()

    for s, m in portes:
        v, m = C.dans(m, zone_cote(C_VITRE, 0.30), s)
        porte(S, s, m, v, (0.690, 0.400, SOL), (-0.475, 0.765), (-0.480, 0.722), ((0.410, 0.38), (0.415, 0.64)), ceinture=0.84, deflecteur=((0.060, 0.872), (0.040, 0.968)), cible=5200, jr=0.0088)
        garniture(S, s, (0.690, 0.400, SOL), chemin([(0.370, 0.27), (0.375, 0.76), (0.27, 0.838), (-0.590, 0.838), (-0.525, 0.27)], [0.04, 0.07, 0.05, 0.03, 0.04], 5, True), (-0.50, 0.33, 0.34, 0.56), accoud=(-0.20, 0.645), manette=(0.10, 0.665), ouvre=(0.0, 0.745), mat='noir', tissu='velours')

    p = Piece('hayon', (0, -0.668, 1.160), {'axe': 'X', 'ouverture': -1.0})
    b = p.surface(S, hayon, 'peinture', 0.018, cible=3800, dos='noir', ep=0.018)
    joints_vitre(p, b, lambda q: q[:, 1].min() > -1.62, 0.0105)
    verre(p, S, lun, -0.004, 500)
    for x in (-0.24, 0.24):
        A = sur(S, (x, -0.690, 2), (0, 0, -1), (0, 1, 0))
        p.plaque(rect(-0.028, -0.030, 0.028, 0.012, 0.007), ep=0.004, mat='chrome', b=0.001, M=A @ T(0, 0, 0.004))
    A = sur(S, (0, -1.80, 2), (0, 0, -1), (0, 1, 0))
    p.tour([(0.016, 0), (0.016, 0.006), (0.011, 0.010), (0, 0.011)], 'chrome', 24, A)
    # quatre dégivreurs : fils fins dans la vitre
    for y in np.linspace(-1.46, -0.86, 8):
        q, n = ligne(S, [(-0.33, float(y), 0), (0.33, float(y), 0)], (0, 0, -1), 12)
        ruban(p, q - n * 0.006, n, 0.0007, 0.0003, 'ocre', 4)
    p.finir()
    return S


def dessous(S):
    p = Piece('plancher')
    p.sol = None

    def sol(x, y):
        tun = 0.215 * float(marche(abs(x), 0.165, 0.105)) * float(marche(y, -0.85, -0.70))
        ass = 0.245 * float(marche(-y, 0.66, 0.78))
        monte = 0.32 * max(0, (y - 0.24) / 0.24) ** 1.2 if y > 0.24 else 0
        return (x, y, SOL + max(tun, ass, monte))
    p.plaque([(-0.655, -0.80), (0.655, -0.80), (0.655, 0.47), (-0.655, 0.47)], ep=0.003, mat='noir', f=sol, u=pas(-0.655, 0.655, 0.036), v=pas(-0.80, 0.47, 0.035))
    p.plaque([(-0.480, -1.85), (0.480, -1.85), (0.480, -0.80), (-0.480, -0.80)], ep=0.003, mat='velours', f=sol, dos='noir', u=pas(-0.48, 0.48, 0.12), v=pas(-1.85, -0.80, 0.12))
    for k in range(4):                       # lattes de bois de l'espace à bagages
        p.boite((-0.30 + k * 0.20, -1.28, SOL + 0.253), (0.030, 0.80, 0.012), 'bois', 0.004)
        p.boite((-0.30 + k * 0.20, -1.28, SOL + 0.261), (0.006, 0.80, 0.005), 'chrome', 0)
    for s in (-1, 1):
        p.plaque(rect(s * 0.40 - 0.165, -0.12, s * 0.40 + 0.165, 0.24, 0.03), ep=0.006, mat='velours', b=0.001, M=T(0, 0, SOL + 0.009))
        p.plaque(rect(s * 0.40 - 0.09, 0.0, s * 0.40 + 0.09, 0.16, 0.02), ep=0.004, mat='caoutchouc', b=0.001, M=T(0, 0, SOL + 0.013))
    # console centrale
    solide(p, lambda P: inter((np.abs(P[:, 0]) - 0.098, P[:, 2] - 0.475 - 0.16 * marche(P[:, 1], 0.02, 0.26), 0.36 - P[:, 2], P[:, 1] - 0.32, -0.70 - P[:, 1]), 0.024), (-0.13, -0.74, 0.33), (0.13, 0.36, 0.68), 0.013, 'noir', 1500)
    for t, s in COTES:
        p.M = cote(s)
        puits(p, Y_AR, Z_ARCHE, R_ARCHE + 0.012, 0.480, 0.72, 'velours')
    p.M = Matrix.Identity(4)
    p.finir()

    p = Piece('chassis')
    for t, s in COTES:
        p.M = cote(s)
        for yc in (Y_AV, Y_AR):
            puits(p, yc, Z_ARCHE, R_ARCHE + 0.012, 0.485, 0.725, 'noir', True)
        p.boite((0.50, -0.05, 0.198), (0.075, 1.55, 0.060), 'noir', 0.010)
        p.boite((0.375, 1.18, 0.300), (0.055, 1.05, 0.080), 'noir', 0.010)
    p.M = Matrix.Identity(4)
    train(p, Y_AV, R_ROUE, VOIE, 0.38, 0.30, rt=0.128)
    train(p, Y_AR, R_ROUE, VOIE, 0.40, 0.34, pont=True, rt=0.128, L=0.42)
    p.cyl((0, Y_AR + 0.10, 0.320), (0, 0.15, 0.345), 0.030, 'noir', 18)
    for y in (0.60, 1.40):
        p.boite((0, y, 0.235), (0.80, 0.06, 0.045), 'noir', 0.010)
    # double échappement
    for s in (-1, 1):
        gaine(p, [(-0.14, 0.62, 0.24), (s * 0.05 - 0.10, 0.35, 0.185), (s * 0.05 - 0.10, -0.60, 0.185), (s * 0.05 + 0.18, -0.95, 0.20), (s * 0.05 + 0.22, -1.40, 0.215)], 0.021, 'acier', 14, 0.09)
        gaine(p, [(s * 0.05 + 0.26, -1.76, 0.225), (s * 0.05 + 0.26, -1.98, 0.228)], 0.020, 'acier', 14, 0.05)
        p.anneau([(0.021, 0), (0.026, 0), (0.029, 0.085), (0.024, 0.085)], 'chrome', 24, dans_axe((s * 0.05 + 0.26, -1.95, 0.228), (s * 0.05 + 0.26, -2.05, 0.226)))
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.25, 0.46, 0.115), 0.050), (-0.14, -0.25, -0.07), (0.14, 0.25, 0.07), 0.013, 'acier', 900, T(0.25, -1.60, 0.215))
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.46, 0.36, 0.15), 0.035), (-0.25, -0.2, -0.09), (0.25, 0.2, 0.09), 0.015, 'noir', 700, T(-0.20, -1.62, 0.33))
    p.finir()

    p = Piece('baie_moteur', extras={'axe_capot': 'X'})
    baie_moteur(p, 0.500, 1.620, 0.470, 0.32, lambda y: 0.790 - 0.13 * max(0, (y - 0.9) / 0.7) ** 1.5, 0.52, (0.33, 0.805), MOTEUR, 0.345, serre=lambda x, y, z: sous_tole(champ, x, y, z))
    gouttiere_capot(p, S, [(0.474, 0.55, 0), (0.464, 1.10, 0), (0.402, 1.62, 0)])
    p.boite((0, 1.655, 0.635), (0.78, 0.035, 0.030), 'peinture', 0.008)
    p.boite((0, 1.635, 0.330), (0.76, 0.045, 0.045), 'peinture', 0.010)
    for s in (-1, 1):
        p.boite((s * 0.335, 1.645, 0.48), (0.045, 0.025, 0.30), 'peinture', 0.007)
        # barre anti-rapprochement
    p.tube([(-0.455, 0.80, 0.755), (-0.30, 0.56, 0.780), (0.30, 0.56, 0.780), (0.455, 0.80, 0.755)], 0.013, 'chrome', 12)
    p.boite((0.355, 0.625, 0.462), (0.20, 0.155, 0.006), 'noir', 0.002)
    p.finir()
    loquet_bequille((0, 1.650, 0.655), 0.355, 0.80, S, (0, 0.538, 0.832), 0.95)


def accastillage(S):
    for nom, avant, z in (('pareChocs', True, 0.345), ('pareChocs_arriere', False, 0.415)):
        p = Piece(nom)
        m = pare_chocs(p, S, z, 0.72, 0.040, 1.20 if avant else -1.25, avant, haut=0.80, butoirs=(0.24,), h_butoir=0.055, lisse=14, pattes=[(0.33, 1.70, 1.86) if avant else (0.33, -1.78, -1.94)])
        if avant:
            plaque_immat(p, repere((0, m.y + 0.022, z - 0.030), (-1, 0, 0), (0, 0.05, 1)), 'RIVES 30', 0.40, 0.080)
        p.finir()
    p = Piece('plaque')
    plaque_immat(p, sur(S, (0, -4, 0.565), (0, 1, 0)) @ T(0, 0, 0.008), 'RIVES 30', 0.40, 0.09)
    p.finir()
    p = Piece('feux_arriere')
    for t, s in COTES:
        p.M = cote(s)
        for x, r, m in ((0.340, 0.030, 'recul'), (0.435, 0.041, 'feu_orange'), (0.540, 0.041, 'feu_rouge')):
            A = sur(S, (x, -4, 0.615), (0, 1, 0))
            n = (A.to_3x3() @ V((0, 0, 1)) + V((0, -1.2, 0))).normalized()
            B = Matrix((V((0, 0, 1)).cross(n).normalized(), n.cross(V((0, 0, 1)).cross(n)).normalized(), n)).transposed().to_4x4()
            B.translation = A.translation
            p.tour([(r * 1.12, -0.035), (r * 1.12, 0.004)], 'peinture', 28, B)
            feu_rond(p, B @ T(0, 0, 0.003), r, m, 28)
    p.finir()
    for t, s in COTES:
        base = S.rayon((s * 2, 0.300, 0.815), (-s, 0, 0))[0][0]
        retro_rond('retro_' + t, base, (s * 0.6, 0, 0.8), (s * 0.795, 0.255, 0.925), 0.056, OEIL, ry=0.046)
    p = Piece('essuie_glaces')
    for x in (-0.32, 0.08):
        A = sur(S, (x, 0.500, 2), (0, 0, -1), (0, 1, 0))
        n = V((0, 0.560, 0.828))
        B = Matrix((V((1, 0, 0)), n.cross(V((1, 0, 0))), n)).transposed().to_4x4()
        B.translation = A.translation
        essuie(p, S, B, 0.30, 0.27, (0.30, 0.10))
    p.finir()
    p = Piece('galerie')            # porte-bagages posé sur le pavillon
    for y in (-0.12, -0.62):
        z = float(PAV(y)) + 0.060
        p.tube(chemin([(-0.445, y, z - 0.105), (-0.420, y, z), (0.420, y, z), (0.445, y, z - 0.105)], 0.04, 6), 0.0105, 'chrome', 12)
        for s in (-1, 1):
            p.boite((s * 0.448, y, z - 0.105), (0.020, 0.045, 0.030), 'acier', 0.004)
    for x in np.linspace(-0.36, 0.36, 7):
        p.tube([(x, y, float(PAV(-0.12)) + 0.080 + (float(PAV(-0.62)) - float(PAV(-0.12))) * (-0.12 - y) / 0.5) for y in np.linspace(0.0, -0.76, 5)], 0.012, 'bois_clair', 6, ey=0.55, haut=(0, 0, 1))
    p.finir()


def habitacle(S):
    p = Piece('tableau_de_bord', extras={'place_sherlock': [0.28, 0.27, 0.860], 'place_canard': [0.28, 0.27, 0.860]})
    p.sol = None

    def bord(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        return inter((x - 0.635 + 0.4 * np.clip(z - 0.80, 0, 1), baie_av(x, y, z) + 0.040, z - 0.840, 0.620 - z, y - 0.46, 0.150 + 0.20 * np.clip(0.80 - z, 0, 1) + 0.02 * (x / 0.6) ** 2 - y), 0.030)
    solide(p, bord, (-0.67, 0.11, 0.58), (0.67, 0.50, 0.87), 0.0145, 'noir', 3400)
    # façade de bois verni devant le passager, jonc chromé
    fy = lambda z: 0.150 + 0.20 * max(0, 0.80 - z)
    p.plaque(rect(-0.075, 0.700, 0.600, 0.800, 0.018, 5), ep=0.006, mat='bois', b=0.0015, f=lambda x, z: (x, fy(z) + 0.02 * (x / 0.6) ** 2 - 0.004, z), sens=1, u=pas(-0.075, 0.60, 0.08), v=pas(0.70, 0.80, 0.03))
    p.tube([(x, fy(z) + 0.02 * (x / 0.6) ** 2 - 0.005, z) for x, z in rect(-0.078, 0.697, 0.603, 0.803, 0.02, 5)], 0.0030, 'chrome', 6, ferme=True)
    I = 0.26
    verser, cadrans, A = instruments(-SIEGE_X, 0.108, 0.800, I, (0.215, 0.092), [('cadran_vitesse', -0.082, 0.0, 0.066), ('cadran_tours', 0.082, 0.0, 0.066)], fond='bois', limite=lambda x, y, z: baie_av(x, y, z) + 0.045)
    verser(p)
    autoradio(p, face_conducteur((0.045, fy(0.75) - 0.009, 0.750)))
    for k in range(4):
        bouton(p, face_conducteur((0.040 + k * 0.034 - 0.045, fy(0.68) - 0.004, 0.672)), 0.0105, ('noir', 'creme')[k % 2])
    p.cyl((0.475, fy(0.775) + 0.005, 0.775), (0.475, fy(0.775) - 0.014, 0.775), 0.009, 'chrome', 20, 0.002)
    p.texte('ROADER', T(0.475, fy(0.735) + 0.004, 0.735) @ face_conducteur((0, 0, 0)), 0.026, 'chrome', 0.0012, 3)
    for x in (-0.60, 0.20, 0.60):
        aerateur(p, face_conducteur((x, fy(0.80) + 0.018 * (abs(x) > 0.5) - 0.004, 0.812 - 0.03 * (abs(x) > 0.5))) if abs(x) > 0.5 else face_conducteur((x + 0.02, fy(0.75) - 0.012, 0.750)), 0.024)
    colonne(p, CV, INCL, 0.36)
    p.finir()
    cadrans(200)
    cadran('cadran_jauges', (0.310, fy(0.75) - 0.006, 0.752), 0.036, 0, 0.0, jauges=True)
    volant(CV, 0.178, INCL, 3, 'bois', 'alu', 0.0125)
    retro_interieur((0.0, 0.130, 1.055), (0.0, 0.175, 1.105), OEIL, 0.185, 0.048)
    siege('siege_av', (-SIEGE_X, -0.40, SOL), 0.46, 0.46, 0.56, 0.085, incl=0.40, tete=True)
    levier('levier', (0.0, -0.02, 0.500), 0.17, 0.02)
    p = Piece('commandes')
    p.sol = None
    pedales(p, (-0.43, -0.345, -0.255), 0.30, SOL + 0.03)
    x, y, z = 0.03, -0.36, 0.475
    p.tube([(x, y + 0.06, z), (x, y - 0.03, z + 0.035), (x, y - 0.11, z + 0.050)], [0.009, 0.0085, 0.0085], 'chrome', 10)
    p.tube([(x, y - 0.10, z + 0.048), (x, y - 0.20, z + 0.066)], [0.0135, 0.0145], 'noir', 12)
    pare_soleils(p, 0.235, 0.03, 1.135, 0.34, 0.36, champ, 4)
    plafonnier(p, 0, -0.30, 1.190)
    for t, s in COTES:
        p.M = cote(s)
        ruban(p, [(0.575, -0.655, 0.42), (0.590, -0.650, 0.62), (0.570, -0.645, 0.84), (0.505, -0.640, 1.03)], [(-1, 0, 0.1)] * 4, 0.022, 0.0009, 'noir', 6)
        p.tour([(0.014, 0), (0.014, 0.006), (0, 0.008)], 'chrome', 16, repere((0.508, -0.640, 1.032), (0, -1, 0), (0, 0, 1)))
    p.finir()


def ancres():
    A = Ancres.poser
    roues_ancres(Y_AV, Y_AR, VOIE, VOIE, R_ROUE, 0.35, 5)
    A('moteur', MOTEUR, (0, 1, 0), baie=3, volume=[0.74, 1.05, 0.47])
    A('support_moteur_G', (-0.345, MOTEUR[1], 0.325))
    A('support_moteur_D', (0.345, MOTEUR[1], 0.325))
    A('boite', (0, 0.61, 0.385), (0, -1, 0))
    A('radiateur', (0, 1.590, 0.490), (0, 1, 0), baie=2)
    A('batterie', (0.355, 0.625, 0.466))
    A('echappement', (-0.14, 0.62, 0.24), (0, -1, 0))
    A('siege_conducteur', (-SIEGE_X, -0.40, SOL), assise=SOL + 0.165)
    A('siege_passager', (SIEGE_X, -0.40, SOL), assise=SOL + 0.165)
    A('oeil', OEIL, (0, 1, 0))
    A('volant', CV, (0, 1, 0), inclinaison=INCL)
    A('porte_G', (-0.690, 0.400, SOL), (0, 0, 1))
    A('porte_D', (0.690, 0.400, SOL), (0, 0, 1))
    A('capot', (0, 0.538, 0.832), (1, 0, 0), ouverture=0.95)
    A('loquet_capot', (0, 1.650, 0.655))
    A('hayon', (0, -0.668, 1.160), (1, 0, 0))
    A('attelage_arriere', (0, -1.95, 0.36), (0, -1, 0))
    A('attelage_avant', (0, 1.90, 0.30), (0, 1, 0))
    A('galerie', (0, -0.37, 1.305), charge=35)
    for t, s in COTES:
        A('phare_' + t, (s * PHARE[0], PHARE[1], PHARE[2]), (0, 1, 0))
        A('feu_' + t, (s * 0.54, -1.93, 0.615), (0, -1, 0))


if __name__ == '__main__':
    vider()
    chrono('')
    S = carrosserie()
    chrono('carrosserie')
    dessous(S)
    accastillage(S)
    chrono('dessous, accastillage')
    habitacle(S)
    chrono('habitacle')
    ancres()
    exporter('sport', 'Sportive ancienne', {'genre': 'carrosserie', 'chassis': 'sport', 'moteur_origine': 'six30', 'longueur': 4.0, 'largeur': 1.54, 'hauteur': 1.24, 'empattement': Y_AV - Y_AR},
             absents_loin=('retro_central', 'retro_central_glace', 'aiguille', 'commandes', 'levier', 'baie_moteur', 'loquet', 'bequille', 'cadran_tours', 'cadran_jauges', 'cadran_vitesse', 'retro_G_glace', 'retro_D_glace'),
             libres=('capot', 'porteG', 'porteD', 'garniture_porte_G', 'garniture_porte_D', 'hayon', 'galerie', 'volant', 'aiguille', 'siege_av', 'levier'))
    capots_adaptation('sport', 'Capots d’adaptation de la sportive', champ, C_CAPOT, 0.5, ((-0.55, 0.45, 0.50), (0.55, 1.80, 0.95)), (0, 0.538, 0.832), 0.95,
                      ((0, 1.00, 0.80), (0.29, 0.40, 0.240), 0.055), chemin([(-0.30, 0.61), (0.30, 0.61), (0.30, 1.46), (-0.30, 1.46)], 0.06, 8, True))
