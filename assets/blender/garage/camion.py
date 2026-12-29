"""Camion ancien à capot (châssis « camion ») : cabine, baie moteur, cellule tôlée démontable.

Usage : blender -b --python-exit-code 1 -P camion.py
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coque import *

Y_AV, Y_AR, VOIE, VOIE_AR, R_ROUE = 1.85, -1.62, 0.80, 0.86, 0.48
R_ARCHE, Z_ARCHE = 0.585, 0.50
SOL = 0.98                                     # plancher de cabine
CEINT = 1.655
PAV = courbe([(0.0, 2.40), (0.5, 2.455), (0.9, 2.44), (1.25, 2.36)])
LARG = courbe([(0.70, 0.885), (1.10, 0.930), (1.45, 0.945), (1.66, 0.930), (1.72, 0.915), (2.10, 0.865), (2.42, 0.80)])
CAPL = courbe([(1.15, 0.560), (1.70, 0.500), (2.20, 0.430), (2.62, 0.375)])
CAPH = courbe([(1.15, 1.715), (1.80, 1.700), (2.30, 1.655), (2.62, 1.560)])
PHARE = (0.690, 2.505, 1.085)
MOTEUR = (0.0, 1.76, 0.80)
SIEGE_X = 0.43
OEIL = (-SIEGE_X, 0.335, 2.00)
CV = (-SIEGE_X, 0.730, 1.590)
INCL = 0.62


def baie_av(x, y, z):
    return 0.945 * (y - 1.170) + 0.327 * (z - 1.70) + 0.12 * x * x


def champ(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    Q = np.stack([x, y, z], 1)
    bas = inter((x - LARG(z), z - 1.80, 0.72 - z, y - 1.225 + 0.10 * (x / 0.9) ** 2, 0.03 - y + 0.03 * (x / 0.9) ** 2), 0.085)
    haut = inter((x - LARG(z), z - PAV(y) + 0.075 * (x / 0.8) ** 2, 1.60 - z, baie_av(x, y, z), 0.035 - y + 0.03 * (x / 0.9) ** 2), 0.095)
    d = union(bas, haut, 0.030)
    # capot : caisson bombé, un peu plus étroit vers la calandre
    nez = y - 2.615 + 0.10 * (x / 0.4) ** 2 + 0.10 * np.clip(z - 1.25, 0, 1) ** 1.6 * 2 + 0.02 * np.clip(1.0 - z, 0, 1)
    capot = inter((x - CAPL(y) + 0.02 * np.clip(z - 1.2, 0, 1), z - CAPH(y) + 0.10 * (x / 0.5) ** 2, 0.72 - z, nez, 1.0 - y), 0.115)
    d = union(d, capot, 0.055)
    # ailes : secteur rond autour de la roue, prolongé vers le marchepied
    r = np.hypot(y - Y_AV, np.maximum(z - 0.52, 0) * 1.06)
    aile = inter((r - 0.735 + 0.05 * np.clip((x - 0.7) / 0.25, 0, 1) ** 2, 0.36 - x, x - 0.965, 0.50 - z), 0.105)
    d = union(d, aile, 0.075)
    d = union(d, capsule(Q, (PHARE[0], 1.95, 1.075), (PHARE[0], 2.440, PHARE[2]), 0.110, 0.128), 0.060)
    ext = marche(x, 0.55, 0.75)
    d = d - 0.014 * bosse(np.hypot(y - Y_AV, z - Z_ARCHE) - (R_ARCHE + 0.006), 0, 0.045) * ext
    d = d - 0.006 * bosse(z - 1.42, 0, 0.022) * ext * marche(1.1 - y, 0, 0.15) * marche(y, 0.06, 0.16)
    # visière au-dessus du pare-brise
    return d - 0.020 * bosse(baie_av(x, y, z), 0, 0.06) * bosse(z, 2.375, 0.045)


C_PORTE = chemin([(1.035, 0.80), (1.035, 1.66), (0.920, 1.86), (0.800, 2.300), (0.165, 2.315), (0.135, 1.66), (0.135, 0.80)], [0.05, 0.12, 0.2, 0.06, 0.06, 0.2, 0.05], 6, True)
C_VITRE = chemin([(0.895, 1.715), (0.748, 2.245), (0.225, 2.258), (0.200, 1.715)], [0.04, 0.05, 0.05, 0.045], 6, True)
C_PB = chemin([(-0.775, 1.775), (0.775, 1.775), (0.690, 2.285), (-0.690, 2.285)], [0.07, 0.07, 0.065, 0.065], 7, True)
C_LUN = rect(-0.50, 1.80, 0.50, 2.20, 0.06, 7)
C_CAPOT = chemin([(-0.470, 1.262), (0.470, 1.262), (0.455, 1.70), (0.375, 2.300), (0.330, 2.440), (0.0, 2.485), (-0.330, 2.440), (-0.375, 2.300), (-0.455, 1.70)], [0.03, 0.03, 0.4, 0.3, 0.06, 0.6, 0.06, 0.3, 0.4], 8, True)
C_CAL = rect(-0.265, 0.915, 0.265, 1.455, 0.070, 9)


def carrosserie():
    C = Coque(champ, (-1.05, -0.05, 0.44), (1.05, 2.75, 2.56), 0.0165)
    S = C.S
    chrono('maillage')
    C.ouvrir(lambda P: np.minimum(P[:, 2] - 0.60, np.maximum(P[:, 2] - 0.80, P[:, 1] - 1.16)))
    for s in (1, -1):
        C.ouvrir(lambda P, s=s: zone_cote(cercle(Y_AV, Z_ARCHE, R_ARCHE, 84), 0.50)(P * np.array([s, 1, 1])))
    J = 0.0095
    toit = C.ouvrir(lambda P: 2.335 - P[:, 2], 0.004)
    capot = C.ouvrir(zone_dessus(C_CAPOT, 1.40), J)
    portes = C.cotes(zone_cote(C_PORTE, 0.5), J)
    pb = C.ouvrir(zone_face(C_PB, 1, 0.5))
    lun = C.ouvrir(zone_face(C_LUN, -1, -0.5))
    avant = C.ouvrir(lambda P: 1.205 - P[:, 1], 0.004)
    # le haut d'auvent reste à la caisse
    auvent, avant = S.couper(avant, lambda P: np.maximum(np.maximum(P[:, 1] - 1.250, np.abs(P[:, 0]) - 0.60), 1.35 - P[:, 2]), 0.004)
    _, avant = S.couper(avant, lambda P: np.maximum(np.hypot(np.abs(P[:, 0]) - PHARE[0], P[:, 2] - PHARE[2]) - 0.112, 2.3 - P[:, 1]))
    # ailes séparées du bloc de calandre
    face, avant = S.couper(avant, lambda P: np.maximum(np.abs(P[:, 0]) - (0.395 + 0.10 * np.clip(2.3 - P[:, 1], 0, 1)), 0.86 - P[:, 2]), 0.005)
    _, face = S.couper(face, zone_face(C_CAL, 1, 2.2))
    chrono('découpe')

    p = Piece('caisse')
    b = p.surface(S, C.M, 'peinture', 0.022, cible=8000, dos='habitacle', ep=0.022)
    joint_porte(p, S, C_PORTE)
    p.surface(S, auvent, 'peinture', 0.016, cible=800, dos='noir', ep=0.014)
    joints_vitre(p, b, lambda q: q[:, 2].min() > 1.70 and np.abs(q[:, 0]).max() < 0.80, 0.0135)
    for s in (-1, 1):
        for k in range(14):
            A = sur(S, (s * (0.10 + k * 0.026), 1.228, 2.1), (0, 0, -1), (0, 1, 0))
            p.boite((0, 0, 0.0004), (0.011, 0.034, 0.0026), 'noir', 0, 1, A)
    # montant central du pare-brise
    q, n = ligne(S, [(0, 0, 1.775), (0, 0, 2.285)], (0, -1, 0), 14, 4.0)
    ruban(p, q + n * 0.002, n, 0.011, 0.007, 'caoutchouc', 8)
    ruban(p, q + n * 0.007, n, 0.004, 0.004, 'chrome', 6)
    for t, s in COTES:
        p.M = cote(s)
        # marchepied en deux marches, sur équerres
        for z, x0, x1 in ((0.52, 0.76, 0.97), (0.79, 0.78, 0.93)):
            p.boite(((x0 + x1) / 2, 0.60, z), (x1 - x0, 0.72 if z < 0.6 else 0.86, 0.026), 'noir', 0.006, 2)
            for k in range(14):
                p.boite(((x0 + x1) / 2, 0.30 + k * 0.046, z + 0.015), (x1 - x0 - 0.03, 0.010, 0.005), 'alu', 0)
        for y in (0.32, 0.88):
            p.boite((0.80, y, 0.66), (0.022, 0.045, 0.28), 'noir', 0.004)
        p.boite((0.855, 0.60, 0.815), (0.09, 0.86, 0.030), 'peinture', 0.008)
        # main courante
        p.tube(chemin([(0.905, 0.095, 1.35), (0.965, 0.095, 1.36), (0.945, 0.095, 1.95), (0.875, 0.095, 1.96)], 0.03, 5), 0.0105, 'chrome', 12)
    p.M = Matrix.Identity(4)
    p.finir()

    p = Piece('toit')
    b = p.surface(S, toit, 'peinture_toit', 0.010, cible=2600, dos='habitacle_clair', ep=0.014)
    q, n = b[0]
    bourrelet(p, (q + np.array([0, 0, -0.005]), n), 0.0115, 'peinture_toit', 0.004, 8, 0.8)
    for x in (-0.62, -0.18, 0.18, 0.62, 0):
        A = sur(S, (x, 0.850, 3), (0, 0, -1), (0, 1, 0))
        solide(p, lambda P: inter((np.hypot(P[:, 0] / 0.036, P[:, 1] / 0.062) * 0.036 - 0.036, P[:, 2] - 0.040 + 0.25 * np.abs(P[:, 1]), -P[:, 2] - 0.006), 0.010), (-0.05, -0.08, -0.03), (0.05, 0.08, 0.06), 0.0085, 'feu_orange', 500, A)
    # avertisseurs
    for x in (0.36,):
        A = sur(S, (x, 0.80, 3), (0, 0, -1), (0, 1, 0))
        z = 0.052
        p.tour([(0.0, 0.0), (0.028, 0.002), (0.030, 0.05), (0.013, 0.07), (0.015, 0.30), (0.030, 0.38), (0.062, 0.425), (0.064, 0.430), (0.058, 0.428), (0.026, 0.37), (0.010, 0.30), (0, 0.29)], 'chrome', 28, A @ T(0, -0.20, z) @ R(-PI / 2, 'X'))
        for y in (-0.12, 0.08):
            p.cyl(A @ V((0, y, -0.005)), A @ V((0, y, z)), 0.008, 'chrome', 10)
    p.finir()

    p = Piece('pare_brise', extras={'uv': '0 à 1'})
    verre(p, S, pb, -0.004, 600)
    p.finir()
    p = Piece('vitres')
    verre(p, S, lun, -0.004, 300)
    p.finir()

    p = Piece('capot', (0, 1.262, 1.700), {'axe': 'X', 'ouverture': 0.95, 'cache_moteur': True})
    p.surface(S, capot, 'peinture', 0.014, cible=3800, dos='noir', ep=0.014)
    baguette(p, S, [(0, 1.32, 0), (0, 2.40, 0)], (0, 0, -1), 0.009, 0.007, n=30)
    dessous_capot(p, S, [[(s * 0.41, 1.33, 0), (s * 0.33, 2.33, 0)] for s in (-1, 1)] + [[(-0.40, 1.34, 0), (0.40, 1.34, 0)], [(-0.31, 2.35, 0), (0.31, 2.35, 0)], [(-0.36, 1.85, 0), (0.36, 1.85, 0)]])
    embleme(p, sur(S, (0, 2.440, 3), (0, 0, -1), (0, 1, 0)) @ T(0, 0, 0.003), 0.030)
    p.finir()

    for t, s in COTES:
        m, _ = S.couper(avant, lambda P, s=s: -s * P[:, 0])
        p = Piece('aile' + t)
        p.surface(S, m, 'peinture', 0.018, cible=6000, dos='noir', ep=0.016)
        p.M = cote(s)
        phare(p, T(*PHARE) @ repere((0, 0, 0), (-1, 0, 0), (0, 0, 1)) @ R(-0.02, 'X'), 0.108, 0.10)
        # clignotant sur l'aile, ouïes de joue de capot
        A = sur(S, (0.835, 2.05, 3), (0, 0, -1), (0, 1, 0))
        p.tour([(0.030, -0.01), (0.032, 0.008), (0.026, 0.016)], 'chrome', 24, A)
        solide(p, lambda P: ellipsoide(P, (0, 0, 0.018), (0.027, 0.040, 0.030)), (-0.04, -0.05, 0.0), (0.04, 0.05, 0.06), 0.0075, 'feu_orange', 500, A)
        for k in range(9):
            y = 1.42 + k * 0.062
            q, n = ligne(S, [(0, y, 1.35), (0, y - 0.02, 1.56)], (-1, 0, 0), 6, 1.2)
            ruban(p, q + n * 0.001, n, 0.014, 0.010, 'peinture', 8)
            ruban(p, q + n * 0.0015 + np.array([0, -0.017, 0]), n, 0.0035, 0.002, 'noir', 4)
        p.finir()

    p = Piece('face_avant')
    b = p.surface(S, face, 'peinture', 0.018, cible=3400, dos='noir', ep=0.016)
    for q, n in b:
        if np.abs(q[:, 0]).max() < 0.30 and np.ptp(q[:, 2]) > 0.4:
            bourrelet(p, (q, n), 0.0135, 'chrome', 0.003, 10, 0.95)
    calandre_barres(p, S, [0.945 + k * 0.040 for k in range(13)], lambda z: 0.262 - 0.045 * abs((z - 1.185) / 0.27) ** 5, 0.012, 'chrome', 0.0065, 0.0105, (0.25, 0.92, 1.45))
    q, n = ligne(S, [(0, 0, 0.93), (0, 0, 1.445)], (0, -1, 0), 12, 4.0)
    ruban(p, q - n * 0.002, n, 0.009, 0.008, 'chrome', 8)
    embleme(p, sur(S, (0, 4, 1.505), (0, -1, 0)) @ T(0, 0, 0.002), 0.036)
    p.finir()

    for s, m in portes:
        v, m = C.dans(m, zone_cote(C_VITRE, 0.5), s)
        porte(S, s, m, v, (0.905, 1.027, SOL), (0.245, 1.575), (0.225, 1.525), ((1.030, 1.02), (1.030, 1.50)), trim=[(1.00, 1.42), (0.17, 1.42)], ceinture=1.70, deflecteur=((0.640, 1.722), (0.590, 2.248)), jr=0.0105)
        garniture(S, s, (0.905, 1.027, SOL), chemin([(0.985, 0.99), (0.985, 1.60), (0.93, 1.685), (0.185, 1.685), (0.185, 0.99)], [0.04, 0.08, 0.05, 0.03, 0.04], 5, True), (0.23, 0.94, 1.08, 1.36), accoud=(0.42, 1.44), manette=(0.72, 1.44), ouvre=(0.62, 1.56), dec=-0.034, pas_cote=0.055)
    return S


def dessous(S):
    p = Piece('plancher')
    p.sol = None

    def sol(x, y):
        tun = 0.20 * float(marche(abs(x), 0.34, 0.24)) * float(marche(y, 0.45, 0.95))
        monte = 0.30 * max(0, (y - 0.98) / 0.20) ** 1.2 if y > 0.98 else 0
        nerv = 0.006 * max(0, math.cos(y * 2 * PI / 0.11)) ** 4 * (1 if 0.2 < abs(x) < 0.7 and y < 0.9 else 0)
        z = SOL + max(tun, monte) + nerv
        return (x, sous_tole(champ, x, y, z, 1) if y > 0.98 else y, z)
    p.plaque([(-0.875, 0.075), (0.875, 0.075), (0.875, 1.18), (-0.875, 1.18)], ep=0.004, mat='noir', f=sol, u=pas(-0.875, 0.875, 0.080), v=pas(0.075, 1.18, 0.0276))
    for s in (-1, 1):
        p.plaque(rect(s * 0.46 - 0.20, 0.52, s * 0.46 + 0.20, 0.94, 0.03), ep=0.006, mat='caoutchouc', b=0.001, M=T(0, 0, SOL + 0.012))
        for k in range(9):
            p.boite((s * 0.46 + (k - 4) * 0.042, 0.73, SOL + 0.0135), (0.016, 0.38, 0.005), 'caoutchouc', 0)
    # paroi arrière tendue
    p.plaque(chemin([(-0.86, 1.0), (0.86, 1.0), (0.84, 1.74), (-0.84, 1.74)], 0.05, 5, True), ep=0.010, mat='habitacle', b=0.003, f=lambda x, z: (x, 0.088 + 0.03 * (x / 0.9) ** 2, z), sens=1, u=pas(-0.85, 0.85, 0.12))
    p.finir()

    p = Piece('chassis')
    for t, s in COTES:
        p.M = cote(s)
        # longerons en U, d'un bout à l'autre
        for dz in (-0.095, 0.095):
            p.boite((0.385, -0.30, 0.76 + dz), (0.075, 5.60, 0.010), 'noir', 0.002)
        p.boite((0.418, -0.30, 0.76), (0.010, 5.60, 0.20), 'noir', 0.002)
        for y in np.arange(-2.95, 2.4, 0.32):
            boulon(p, (0.424, float(y), 0.80), (1, 0, 0), 0.008, 0.007)
        puits(p, Y_AV, Z_ARCHE, R_ARCHE + 0.012, 0.500, 0.94, 'noir', True, toit=1.03)
        # réservoir et coffre latéraux
    p.M = Matrix.Identity(4)
    for y in (2.40, 1.35, 0.30, -0.70, -1.62 + 0.55, -1.62 - 0.55, -3.0):
        p.boite((0, y, 0.74), (0.76, 0.07, 0.13), 'noir', 0.006, 2)
    # essieu avant rigide en I
    p.tube([(-0.70, Y_AV, 0.48), (-0.58, Y_AV, 0.42), (-0.35, Y_AV, 0.39), (0.35, Y_AV, 0.39), (0.58, Y_AV, 0.42), (0.70, Y_AV, 0.48)], 0.042, 'noir', 12, ey=0.75)
    p.tube([(-0.62, Y_AV - 0.17, 0.44), (0.62, Y_AV - 0.17, 0.44)], 0.017, 'acier', 10)
    for t, s in COTES:
        p.M = cote(s)
        for k in range(6):
            l = 0.62 * (1 - k * 0.13)
            p.tube([(0.385, Y_AV + l * u, 0.455 - k * 0.0125 + 0.17 * u * u) for u in np.linspace(-1, 1, 9)], 0.0125, 'acier', 6, ey=0.45, haut=(0, 0, 1))
        for dy in (-0.05, 0.05):
            p.tube([(0.34, Y_AV + dy, 0.36), (0.34, Y_AV + dy, 0.50), (0.43, Y_AV + dy, 0.50), (0.43, Y_AV + dy, 0.36)], 0.009, 'acier', 8)
        p.cyl((0.50, Y_AV + 0.10, 0.42), (0.46, Y_AV + 0.18, 0.86), 0.032, 'noir', 16, 0.003)
        tambour(p, (VOIE - 0.030, Y_AV, R_ROUE), 1, 0.185, 0.075)
    p.M = Matrix.Identity(4)
    train(p, Y_AR, R_ROUE, VOIE_AR - 0.02, 0.385, 0.68, pont=True, rt=0.185, lames=8, L=0.66)
    p.cyl((0, Y_AR + 0.16, 0.50), (0, 0.55, 0.72), 0.042, 'noir', 18)
    p.ellipsoide((0, -0.40, 0.62), (0.07, 0.07, 0.07), 'fonte', 16, 10)
    # réservoir cerclé à droite, caisse à outils à gauche, réservoirs d'air
    p.cyl((0.69, -0.12, 0.62), (0.69, -0.80, 0.62), 0.205, 'alu', 48, 0.020)
    for y in (-0.28, -0.64):
        p.anneau([(0.204, -0.022), (0.211, -0.022), (0.211, 0.022), (0.204, 0.022)], 'acier', 48, T(0.69, y, 0.62) @ R(PI / 2, 'X'))
        p.boite((0.55, y, 0.70), (0.26, 0.05, 0.05), 'noir', 0.005)
    p.tour([(0.045, 0), (0.045, 0.012), (0.052, 0.014), (0.052, 0.034), (0.040, 0.040), (0, 0.041)], 'chrome', 32, T(0.76, -0.22, 0.810) @ R(0.35, 'Y'))
    p.boite((-0.69, -0.46, 0.60), (0.36, 0.68, 0.36), 'noir', 0.012, 2)
    p.plaque(rect(-0.31, -0.145, 0.31, 0.145, 0.02), ep=0.006, mat='alu', b=0.002, M=repere((-0.877, -0.46, 0.60), (0, -1, 0), (0, 0, 1)))
    for y in (-0.60, -0.32):
        p.boite((-0.885, y, 0.70), (0.012, 0.045, 0.035), 'acier', 0.003)
    for y in (0.05, 0.32):
        p.cyl((-0.33, y - 0.11, 0.56), (-0.33, y + 0.11, 0.56), 0.09, 'noir', 28, 0.018)
    # échappement : sortie verticale derrière la cabine
    gaine(p, [(-0.20, 1.45, 0.72), (-0.24, 1.10, 0.62), (-0.24, 0.40, 0.62), (-0.52, 0.02, 0.66), (-0.90, -0.03, 0.66), (-0.90, -0.03, 1.05)], 0.034, 'acier', 16, 0.09)
    p.cyl((-0.90, -0.03, 1.02), (-0.90, -0.03, 1.80), 0.072, 'acier', 32, 0.012)
    p.anneau([(0.079, -0.30), (0.082, -0.30), (0.082, 0.30), (0.079, 0.30)], 'chrome', 32, T(-0.90, -0.03, 1.41))
    for k in range(9):
        for a in np.linspace(0, 2 * PI, 13)[:-1]:
            p.boite((-0.90 + 0.0825 * math.cos(a), -0.03 + 0.0825 * math.sin(a), 1.17 + k * 0.06), (0.006, 0.006, 0.040), 'noir', 0, M=None)
    p.tube(chemin([(-0.90, -0.03, 1.78), (-0.90, -0.03, 2.48), (-0.94, -0.12, 2.58)], 0.06, 6), 0.036, 'chrome', 20)
    p.finir()

    p = Piece('baie_moteur', extras={'axe_capot': 'X'})
    baie_moteur(p, 1.215, 2.37, 0.455, 0.70, lambda y: 1.61 - 0.05 * (y - 1.2), 0.60, (0.80, 1.665), MOTEUR, 0.375, serre=lambda x, y, z: sous_tole(champ, x, y, z))
    gouttiere_capot(p, S, [(0.468, 1.28, 0), (0.452, 1.70, 0), (0.375, 2.30, 0), (0.335, 2.40, 0)], 0.018, 0.030)
    p.boite((0, 2.450, 1.525), (0.52, 0.035, 0.030), 'peinture', 0.008, 2)
    p.boite((0, 2.45, 0.80), (0.66, 0.05, 0.06), 'peinture', 0.010, 2)
    for s in (-1, 1):
        p.boite((s * 0.325, 2.45, 1.17), (0.05, 0.03, 0.74), 'peinture', 0.007, 2)
    p.boite((0.30, 1.32, 1.052), (0.22, 0.17, 0.008), 'noir', 0.002)
    p.finir()
    loquet_bequille((0, 2.450, 1.548), 0.31, 0.95, S, (0, 1.262, 1.700), 0.95)


def accastillage(S):
    p = Piece('pareChocs')
    L = []
    for i, x in enumerate(np.linspace(-1.0, 1.0, 41)):
        e = min(1.0, 0.5 + 0.5 * min(i, 40 - i) / 4)
        y = 2.76 - 0.09 * abs(x) ** 3
        L.append([V((x, y + w * 1.6, 0.665 + u * 1.9 * e)) for u, w in PROFIL_LAME])
    p.loft(L, 'chrome')
    for s in (-1, 1):
        p.boite((s * 0.385, 2.60, 0.68), (0.06, 0.30, 0.10), 'noir', 0.006)
        p.tube(chemin([(s * 0.52, 2.79, 0.60), (s * 0.52, 2.84, 0.66), (s * 0.52, 2.79, 0.75)], 0.03, 4), 0.016, 'chrome', 12)
        solide(p, lambda P: inter((np.hypot(P[:, 0], P[:, 1]) - 0.062, np.abs(P[:, 2]) - 0.03), 0.014), (-0.08, -0.08, -0.05), (0.08, 0.08, 0.05), 0.010, 'ocre', 500, repere((s * 0.74, 2.755, 0.66), (-1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.005))
        lentille(p, repere((s * 0.74, 2.788, 0.66), (-1, 0, 0), (0, 0, 1)), 0.052, 0.010)
    plaque_immat(p, repere((0, 2.796, 0.665), (-1, 0, 0), (0, 0, 1)), 'RIVES 60', 0.44, 0.10)
    p.finir()

    # rétroviseurs hauts sur bras tubulaire
    for t, s in COTES:
        b = V((s * 0.915, 0.985, 1.62))
        c = V((s * 1.165, 0.985, 1.92))
        p = Piece('retro_' + t, b)
        h = V(S.rayon((s * 2, 0.812, 2.16), (-s, 0, 0))[0][0])         # la potence tient aussi en haut, au cadre de la porte
        p.tube(chemin([b, (s * 1.12, 1.0, 1.62), (s * 1.165, 1.0, 1.70), (s * 1.165, 1.0, 2.14), (h.x + s * 0.03, 0.83, 2.16), h], 0.05, 6), 0.0095, 'noir', 10)
        for q in (h, b):
            p.cyl(q - V((s * 0.004, 0, 0)), q + V((s * 0.006, 0, 0)), 0.021, 'noir', 16)
        n = ((V(OEIL) - c).normalized() + V((0, -1, 0))).normalized()
        M = repere(c + V((0, -0.022, 0)), V((0, 0, 1)).cross(n), (0, 0, 1))
        solide(p, lambda P: boite_r(P, (0, 0, -0.018), (0.175, 0.33, 0.036), 0.017), (-0.1, -0.18, -0.045), (0.1, 0.18, 0.01), 0.0095, 'noir', 700, M)
        for z in (-0.09, 0.09):
            p.boite(M @ V((0, z, -0.040)), (0.05, 0.03, 0.03), 'acier', 0.004)
        p.finir()
        g = Piece(f'retro_{t}_glace', extras={'normale': list(n), 'centre': list(c), 'taille': [0.158, 0.312]})
        g.aplat(rect(-0.079, -0.156, 0.079, 0.156, 0.014, 5), 'chrome', M, 0.0015, uv=lambda q: (q.x / 0.158 + 0.5, q.y / 0.312 + 0.5))
        g.finir()

    p = Piece('essuie_glaces')
    for x in (-0.36, 0.30):
        A = sur(S, (x, 1.190, 3), (0, 0, -1), (0, 1, 0))
        n = V((0, 0.945, 0.327))
        B = Matrix((V((1, 0, 0)), n.cross(V((1, 0, 0))), n)).transposed().to_4x4()
        B.translation = A.translation
        essuie(p, S, B, 0.42, 0.40, (0.30, 0.10))
    p.finir()

    p = Piece('feux_arriere')
    p.boite((0, -3.06, 0.70), (1.90, 0.05, 0.13), 'noir', 0.006)
    for t, s in COTES:
        p.M = cote(s)
        for x, m, r in ((0.90, 'feu_rouge', 0.046), (0.795, 'feu_orange', 0.040), (0.70, 'recul', 0.036)):
            feu_rond(p, repere((x, -3.086, 0.70), (1, 0, 0), (0, 0, 1)), r, m, 28)
        # garde-boue arrière et bavette
        a = np.linspace(0.12, PI - 0.12, 19)
        R_ = 0.565
        L = [[(0.71, Y_AR + R_ * math.cos(t_), 0.50 + R_ * math.sin(t_) * 0.93), (1.02, Y_AR + R_ * math.cos(t_), 0.50 + R_ * math.sin(t_) * 0.93), (1.035, Y_AR + (R_ - 0.02) * math.cos(t_), 0.50 + (R_ - 0.02) * math.sin(t_) * 0.93), (0.71, Y_AR + (R_ - 0.008) * math.cos(t_), 0.50 + (R_ - 0.008) * math.sin(t_) * 0.93)] for t_ in a]
        p.loft([[V(q) for q in l] for l in L], 'noir')
        p.boite((0.865, Y_AR - 0.565, 0.42), (0.30, 0.008, 0.34), 'caoutchouc', 0.001)
        p.boite((0.55, Y_AR + 0.45, 0.80), (0.36, 0.04, 0.04), 'noir', 0.004)
        p.boite((0.55, Y_AR - 0.45, 0.80), (0.36, 0.04, 0.04), 'noir', 0.004)
    p.M = Matrix.Identity(4)
    plaque_immat(p, repere((0, -3.088, 0.70), (1, 0, 0), (0, 0, 1)), 'RIVES 60', 0.44, 0.10)
    p.finir()


Y0, Y1, XC, ZB, ZH = -3.10, -0.17, 1.045, 0.985, 2.86


def cellule():
    """Cellule tôlée nervurée, démontable : le châssis nu accepte aussi un plateau ou une sellette."""
    p = Piece('cellule', (0, (Y0 + Y1) / 2, ZB), {'amovible': True, 'interieur': [2 * XC - 0.10, Y1 - Y0 - 0.10, ZH - ZB - 0.10]})
    ym, ly = (Y0 + Y1) / 2, Y1 - Y0
    # faux-châssis et plancher de bois
    for x in (-0.385, 0.385):
        p.boite((x, ym, ZB - 0.075), (0.07, ly, 0.075), 'bois', 0.004)
    for y in np.linspace(Y0 + 0.12, Y1 - 0.12, 7):
        p.boite((0, float(y), ZB - 0.025), (2 * XC - 0.06, 0.06, 0.05), 'noir', 0.004)
    for k in range(14):
        w = (2 * XC - 0.08) / 14
        p.boite((-XC + 0.04 + (k + 0.5) * w, ym, ZB + 0.012), (w - 0.004, ly - 0.04, 0.024), 'bois_clair', 0.002)
    nerv = lambda y: 0.0085 * float(marche(abs(((y - Y0) / 0.115) % 1 - 0.5), 0.34, 0.26))
    fen = rect(-1.42, 1.72, -0.72, 2.26, 0.018, 3)

    def tole(u0, u1, z0, z1, pli, pas_, pt):
        """Tôle nervurée : profil plié extrudé de z0 à z1 ; pt(u, w, z) la place."""
        us = [u0] + [x for k in range(int(-4 / pas_), int(4 / pas_)) for x in ((k + 0.16) * pas_, (k + 0.24) * pas_, (k + 0.76) * pas_, (k + 0.84) * pas_) if u0 + 0.002 < x < u1 - 0.002] + [u1]
        p.loft([[V(pt(u, pli(u), z)) for u in us] + [V(pt(u, -0.004, z)) for u in (u1, u0)] for z in (z0, z1)], 'peinture_toit')
    nerv = lambda y: 0.0085 * float(marche(abs((y / 0.115) % 1 - 0.5), 0.34, 0.26))
    for t, s in COTES:
        p.M = cote(s)
        cote_ = lambda y, w, z: (XC - 0.012 + w, y, z)
        for a, b, c, d in ((Y0 + 0.02, Y1 - 0.02, ZB + 0.03, 1.72), (Y0 + 0.02, -1.42, 1.72, 2.26), (-0.72, Y1 - 0.02, 1.72, 2.26), (Y0 + 0.02, Y1 - 0.02, 2.26, ZH - 0.05)):
            tole(a, b, c, d, nerv, 0.115, cote_)
        p.plaque(rect(Y0 + 0.02, ZB + 0.03, Y1 - 0.02, ZH - 0.05), [fen], 0.006, 'bois_clair', M=repere((XC - 0.022, 0, 0), (0, 1, 0), (0, 0, 1)))
        # baie latérale : cadre aluminium, glace
        c = [(XC + 0.002, y, z) for y, z in fen]
        p.tube(c, 0.016, 'alu', 8, ferme=True, ey=0.8)
        p.tube([(XC - 0.002, y, z) for y, z in rect(-1.40, 1.74, -0.74, 2.24, 0.016, 3)], 0.008, 'caoutchouc', 6, ferme=True)
        p.plaque(rect(-1.415, 1.725, -0.725, 2.255, 0.016, 3), ep=0.004, mat='verre', M=repere((XC - 0.002, 0, 0), (0, 1, 0), (0, 0, 1)))
        p.boite((XC + 0.002, -1.07, 1.99), (0.012, 0.018, 0.53), 'alu', 0.002)
        # feux de gabarit et rail de protection
        for y in (Y0 + 0.10, Y1 - 0.10):
            p.boite((XC + 0.008, y, ZH - 0.13), (0.022, 0.075, 0.032), 'feu_orange', 0.007, 2)
        p.boite((XC + 0.006, ym, ZB + 0.09), (0.018, ly - 0.06, 0.045), 'alu', 0.004)
        rivets(p, [(XC + 0.016, float(y), ZB + 0.09) for y in np.arange(Y0 + 0.1, Y1 - 0.05, 0.22)], (1, 0, 0), 0.007)
    p.M = Matrix.Identity(4)
    # avant et toit
    tole(-XC + 0.02, XC - 0.02, ZB + 0.03, ZH - 0.05, lambda x: 0.0085 * float(marche(abs((x / 0.13) % 1 - 0.5), 0.34, 0.26)), 0.13, lambda x, w, z: (x, Y1 - 0.012 + w, z))
    p.plaque(rect(-XC + 0.02, ZB + 0.03, XC - 0.02, ZH - 0.05), ep=0.006, mat='bois_clair', M=repere((0, Y1 - 0.024, 0), (1, 0, 0), (0, 0, 1)))
    zt = lambda x: ZH - 0.012 - 0.035 * (x / XC) ** 2 + 0.0
    p.plaque(rect(-XC + 0.02, Y0 + 0.02, XC - 0.02, Y1 - 0.02), ep=0.004, mat='peinture_toit', dos='bois_clair', f=lambda x, y: (x, y, zt(x)), sens=1, u=pas(-XC, XC, 0.21))
    for y in np.linspace(Y0 + 0.4, Y1 - 0.4, 5):
        p.tube([(x, float(y), zt(x) + 0.004) for x in np.linspace(-XC + 0.05, XC - 0.05, 11)], 0.013, 'peinture_toit', 6, ey=0.5, haut=(0, 0, 1))
    # cornières d'aluminium : arêtes arrondies
    e = 0.034
    for sx in (-1, 1):
        for y in (Y0 + e, Y1 - e):
            p.cyl((sx * (XC - e + 0.004), y, ZB - 0.01), (sx * (XC - e + 0.004), y, ZH - e - 0.02), e, 'alu', 24)
        p.cyl((sx * (XC - e + 0.004), Y0 + e, ZH - e - 0.024), (sx * (XC - e + 0.004), Y1 - e, ZH - e - 0.024), e, 'alu', 24)
        p.cyl((sx * (XC - 0.022), Y0 + 0.02, ZB + 0.012), (sx * (XC - 0.022), Y1 - 0.02, ZB + 0.012), 0.030, 'alu', 16)
    for y in (Y0 + e, Y1 - e):
        p.tube([(x, y, zt(x) - 0.018) for x in np.linspace(-XC + e, XC - e, 13)], e * 0.95, 'alu', 16)
        for sx in (-1, 1):
            p.ellipsoide((sx * (XC - e + 0.004), y, ZH - e - 0.022), (e * 1.06,) * 3, 'alu', 20, 12)
    p.boite((0, Y0 + 0.03, ZB + 0.005), (2 * XC - 0.05, 0.06, 0.055), 'alu', 0.006)
    # linteau arrière
    p.plaque([(-XC + 0.03, ZH - 0.10), (XC - 0.03, ZH - 0.10)] + [(x, zt(x) - 0.012) for x in np.linspace(XC - 0.03, -XC + 0.03, 13)], ep=0.03, mat='alu', b=0.002, M=repere((0, Y0 + 0.012, 0), (1, 0, 0), (0, 0, 1)))
    # lanterneau
    p.boite((0, -1.9, ZH + 0.03), (0.52, 0.52, 0.07), 'creme', 0.024, 3)
    p.boite((0, -1.9, ZH + 0.002), (0.60, 0.60, 0.016), 'alu', 0.004)
    p.finir()
    # portes arrière battantes, à barres de verrouillage
    for t, s in COTES:
        q = Piece('cellule_porte_' + t, (s * (XC - 0.075), Y0 - 0.012, ZB + 0.04), {'axe': 'Z', 'ouverture': 2.2 * s, 'suit': 'cellule'})
        q.M = cote(s)
        x0, x1 = 0.006, XC - 0.072
        q.boite(((x0 + x1) / 2, Y0 + 0.010, (ZB + 0.045 + ZH - 0.085) / 2), (x1 - x0, 0.034, ZH - ZB - 0.13), 'peinture_toit', 0.007, 2)
        for z0, z1 in ((ZB + 0.13, 1.60), (1.68, ZH - 0.17)):
            q.plaque(rect(x0 + 0.075, z0, x1 - 0.075, z1, 0.03, 5), ep=0.008, mat='peinture_toit', b=0.004, seg=2, M=repere((0, Y0 - 0.007, 0), (1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.008))
        q.tube([(a, Y0 - 0.012, b) for a, b in rect(x0 + 0.008, ZB + 0.055, x1 - 0.008, ZH - 0.095, 0.01, 3)], 0.008, 'caoutchouc', 6, ferme=True)
        xb = x0 + 0.045 if s > 0 else x0 + 0.10
        q.cyl((xb, Y0 - 0.032, ZB + 0.03), (xb, Y0 - 0.032, ZH - 0.07), 0.013, 'acier', 14)
        for z in (ZB + 0.12, 1.50, 2.1, ZH - 0.16):
            q.boite((xb, Y0 - 0.020, z), (0.060, 0.022, 0.035), 'acier', 0.004)
        q.tube(chemin([(xb, Y0 - 0.036, 1.40), (xb + 0.05, Y0 - 0.050, 1.40), (xb + 0.26, Y0 - 0.034, 1.40)], 0.02, 4), 0.010, 'acier', 10)
        for z in (ZB + 0.25, 1.85, ZH - 0.28):
            q.boite((x1 - 0.06, Y0 - 0.012, z), (0.13, 0.010, 0.045), 'acier', 0.003)
            q.cyl((x1 + 0.010, Y0 - 0.010, z - 0.030), (x1 + 0.010, Y0 - 0.010, z + 0.030), 0.012, 'acier', 14, 0.002)
        if s > 0:
            q.texte('ROADER', repere((0.50, Y0 - 0.0165, 2.20), (1, 0, 0), (0, 0, 1)), 0.14, 'orange', 0.0010, 3)
        q.finir()


def habitacle(S):
    p = Piece('tableau_de_bord', extras={'place_sherlock': [0.30, 1.02, 1.735], 'place_canard': [0.30, 1.02, 1.735]})
    p.sol = None

    def bord(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        return inter((x - LARG(z) + 0.045, baie_av(x, y, z) + 0.050, z - 1.705, 1.40 - z, y - 1.17, 0.935 + 0.035 * bosse(z, 1.55, 0.09) + 0.02 * (x / 0.8) ** 2 - y), 0.035)
    solide(p, bord, (-0.95, 0.89, 1.35), (0.95, 1.22, 1.76), 0.0185, 'habitacle', 3400)
    solide(p, lambda P: inter((np.abs(P[:, 0]) - 0.845, baie_av(np.abs(P[:, 0]), P[:, 1], P[:, 2]) + 0.045, P[:, 2] - 1.722, 1.690 - P[:, 2], P[:, 1] - 1.17, 0.905 + 0.02 * (P[:, 0] / 0.8) ** 2 - P[:, 1]), 0.014), (-0.90, 0.87, 1.66), (0.90, 1.22, 1.75), 0.0125, 'noir', 1500)
    # gouttière noire entre la planche de bord et l'auvent : ferme la vue sur la baie moteur
    gouttiere_auvent(p, champ, 0.62, 1.05, 1.246, 1.700)
    I = 0.32
    verser, cadrans, A = instruments(-SIEGE_X, 0.880, 1.640, I, (0.245, 0.105), [('cadran_vitesse', -0.075, 0.004, 0.078), ('cadran_tours', 0.095, 0.004, 0.078)], limite=lambda x, y, z: baie_av(x, y, z) + 0.05, prof=0.24)
    verser(p)
    fy = lambda z: 0.935 + 0.035 * float(bosse(z, 1.55, 0.09))
    autoradio(p, face_conducteur((0.02, fy(1.60) - 0.001, 1.60)))
    for k, m in enumerate(('noir', 'noir', 'creme', 'plastique')):
        bouton(p, face_conducteur((-0.06 + k * 0.05, fy(1.50), 1.505)), 0.0125, m)
    p.plaque(rect(-0.19, -0.075, 0.19, 0.075, 0.016, 5), ep=0.010, mat='habitacle', f=lambda x, z: (0.52 + x, fy(1.56 + z) + 0.003, 1.56 + z), sens=1, b=0.0025, u=pas(-0.19, 0.19, 0.06), v=pas(-0.075, 0.075, 0.02))
    p.cyl((0.52, fy(1.615), 1.612), (0.52, fy(1.615) - 0.012, 1.612), 0.010, 'chrome', 20, 0.002)
    p.texte('ROADER', T(0.52, fy(1.55) + 0.0025, 1.55) @ face_conducteur((0, 0, 0)), 0.034, 'chrome', 0.0012, 3)
    for x in (-0.80, 0.80, 0.24):
        aerateur(p, face_conducteur((x, fy(1.63) + 0.012 * (abs(x) > 0.5), 1.63)), 0.031)
    # poignée passager
    p.tube(chemin([(0.36, 0.955, 1.665), (0.36, 0.90, 1.665), (0.68, 0.905, 1.665), (0.68, 0.962, 1.665)], 0.02, 5), 0.010, 'noir', 10)
    colonne(p, CV, INCL, 0.42)
    p.finir()
    cadrans(120)
    cadran('cadran_jauges', (0.155, fy(1.62) - 0.004, 1.612), 0.046, 0, 0.0, jauges=True)
    volant(CV, 0.225, INCL, 3, 'noir', 'plastique', 0.0135)
    retro_interieur((0.0, 0.90, 2.235), (0.0, 0.98, 2.33), OEIL, 0.20, 0.055)
    siege('siege_av', (-SIEGE_X, 0.42, SOL), 0.50, 0.46, 0.56, 0.32)
    levier('levier', (0.02, 0.62, SOL + 0.16), 0.46, 0.10)
    p = Piece('commandes')
    p.sol = None
    pedales(p, (-0.555, -0.45, -0.34), 0.98, SOL + 0.06)
    x, y, z = 0.12, 0.42, SOL + 0.02
    p.boite((x, y, z), (0.055, 0.14, 0.012), 'noir', 0.004)
    p.tube([(x, y + 0.02, z), (x, y + 0.04, z + 0.25), (x, y + 0.01, z + 0.44)], [0.011, 0.010, 0.010], 'acier', 10)
    p.tube([(x, y + 0.012, z + 0.42), (x, y - 0.004, z + 0.54)], 0.0155, 'noir', 12)
    pare_soleils(p, 0.40, 0.93, 2.345, 0.56, 0.30, champ)
    plafonnier(p, 0, 0.45, 2.425)
    p.tube(chemin([(0.62, 0.90, 2.33), (0.62, 0.89, 2.28), (0.30, 0.89, 2.28), (0.30, 0.90, 2.33)], 0.02, 4), 0.008, 'noir', 8)
    p.finir()


def ancres():
    A = Ancres.poser
    roues_ancres(Y_AV, Y_AR, VOIE, VOIE_AR, R_ROUE, 0.52, 6)
    A('moteur', MOTEUR, (0, 1, 0), baie=3, volume=[0.80, 1.15, 0.92])
    A('support_moteur_G', (-0.375, MOTEUR[1], 0.74))
    A('support_moteur_D', (0.375, MOTEUR[1], 0.74))
    A('boite', (0, 1.295, 0.80), (0, -1, 0))
    A('radiateur', (0, 2.445, 1.10), (0, 1, 0), baie=3)
    A('batterie', (0.30, 1.32, 1.057))
    A('echappement', (-0.20, 1.45, 0.72), (0, -1, 0))
    A('siege_conducteur', (-SIEGE_X, 0.42, SOL), assise=SOL + 0.40)
    A('siege_passager', (SIEGE_X, 0.42, SOL), assise=SOL + 0.40)
    A('oeil', OEIL, (0, 1, 0))
    A('volant', CV, (0, 1, 0), inclinaison=INCL)
    A('porte_G', (-0.905, 1.027, SOL), (0, 0, 1))
    A('porte_D', (0.905, 1.027, SOL), (0, 0, 1))
    A('capot', (0, 1.262, 1.700), (1, 0, 0), ouverture=0.95)
    A('loquet_capot', (0, 2.450, 1.548))
    A('cellule', (0, (Y0 + Y1) / 2, ZB), longueur=Y1 - Y0, largeur=2 * XC)
    A('attelage_arriere', (0, -3.10, 0.62), (0, -1, 0))
    A('sellette', (0, Y_AR + 0.10, 0.865), (0, 0, 1))
    A('attelage_avant', (0, 2.80, 0.60), (0, 1, 0))
    A('galerie', (0, (Y0 + Y1) / 2, ZH + 0.01), charge=250)
    for t, s in COTES:
        A('phare_' + t, (s * PHARE[0], PHARE[1], PHARE[2]), (0, 1, 0))
        A('feu_' + t, (s * 0.90, -3.09, 0.70), (0, -1, 0))


if __name__ == '__main__':
    vider()
    chrono('')
    S = carrosserie()
    chrono('carrosserie')
    dessous(S)
    chrono('dessous')
    accastillage(S)
    cellule()
    chrono('cellule')
    habitacle(S)
    chrono('habitacle')
    ancres()
    exporter('camion', 'Camion ancien à capot', {'genre': 'carrosserie', 'chassis': 'camion', 'moteur_origine': 'camion60', 'longueur': 5.95, 'largeur': 2.10, 'hauteur': 2.93, 'empattement': Y_AV - Y_AR},
             absents_loin=('retro_central', 'retro_central_glace', 'aiguille', 'commandes', 'levier', 'baie_moteur', 'loquet', 'bequille', 'cadran_tours', 'cadran_jauges', 'cadran_vitesse', 'retro_G_glace', 'retro_D_glace'),
             libres=('capot', 'porteG', 'porteD', 'garniture_porte_G', 'garniture_porte_D', 'cellule', 'cellule_porte_G', 'cellule_porte_D', 'volant', 'aiguille', 'siege_av', 'levier'))
