"""Petit bus arrondi à museau court (châssis « utilitaire »), carrosserie supplémentaire.

Usage : blender -b --python-exit-code 1 -P bus.py
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coque import *

Y_AV, Y_AR, VOIE, R_ROUE = 1.36, -1.30, 0.715, 0.33
R_ARCHE, Z_ARCHE = 0.405, 0.345
SOL = 0.46
LARG = courbe([(0.25, 0.795), (0.45, 0.845), (0.75, 0.865), (1.05, 0.858), (1.30, 0.825), (1.60, 0.765), (1.85, 0.68), (2.02, 0.56)])
PLAN = courbe([(-2.20, -0.115), (-1.8, -0.035), (-1.2, 0.0), (0.4, 0.0), (1.0, -0.018), (1.5, -0.055), (2.05, -0.17)])
PAV = courbe([(-2.10, 1.86), (-1.6, 1.955), (-0.8, 1.995), (0.1, 1.995), (0.6, 1.965), (1.0, 1.87)])
CAPH = courbe([(0.9, 1.130), (1.25, 1.120), (1.60, 1.075), (1.90, 0.975), (2.12, 0.80)])
CAPL = courbe([(0.9, 0.62), (1.4, 0.50), (1.85, 0.43), (2.12, 0.36)])
PHARE = (0.600, 1.985, 0.800)
MOTEUR = (0.0, 1.34, 0.450)
SIEGE_X = 0.42
OEIL = (-SIEGE_X, 0.19, 1.485)
CV = (-SIEGE_X, 0.600, 1.075)
INCL = 0.66
CEINT = 1.045


def baie_av(x, y, z):
    return 0.890 * (y - 0.985) + 0.456 * (z - 1.13) + 0.17 * x * x


def champ(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    Q = np.stack([x, y, z], 1)
    corps = inter((x - LARG(z) - PLAN(y), z - PAV(y) + 0.10 * (x / 0.75) ** 2, 0.30 - z, baie_av(x, y, z) - 0.40 * marche(z, 1.12, 0.85),
                   -2.215 + 0.12 * (x / 0.8) ** 2 + 0.10 * np.clip(z - 0.9, 0, 2) ** 1.7 - y + 0.05 * np.clip(0.5 - z, 0, 1)), 0.165)
    nez = y - 2.105 + 0.16 * (x / 0.5) ** 2 + 0.16 * np.clip(z - 0.65, 0, 1) ** 1.5
    capot = inter((x - CAPL(y), z - CAPH(y) + 0.085 * (x / 0.5) ** 2, 0.30 - z, nez, 0.5 - y), 0.130)
    d = union(corps, capot, 0.090)
    d = union(d, capsule(Q, (0.655, 0.95, 0.80), (PHARE[0], 1.865, PHARE[2] - 0.010), 0.135, 0.128), 0.13)
    d = union(d, ellipsoide(Q, (0.660, Y_AV, 0.52), (0.198, 0.60, 0.38)), 0.10)
    # jupe pleine entre calandre et ailes
    d = union(d, inter((x - 0.63, y - 1.915 + 0.10 * (x / 0.6) ** 2, z - 0.775, 0.33 - z, 1.0 - y), 0.09), 0.085)
    d = union(d, ellipsoide(Q, (0.700, Y_AR, 0.50), (0.178, 0.60, 0.34)), 0.09)
    ext = marche(x, 0.48, 0.64)
    for yc in (Y_AV, Y_AR):
        d = d - 0.012 * bosse(np.hypot(y - yc, z - Z_ARCHE) - (R_ARCHE + 0.004), 0, 0.040) * ext
    # moulure de ceinture qui plonge sur le museau
    zm = 1.035 - 0.19 * np.clip((y - 1.0) / 1.1, 0, 1) ** 1.6
    return d - 0.0075 * bosse(z - zm, 0, 0.017) * marche(x, 0.30, 0.45)


def ligne_ceinture(y):
    return 1.035 - 0.19 * max(0, min(1, (y - 1.0) / 1.1)) ** 1.6


C_PORTE = chemin([(0.930, 0.44), (0.935, 1.03), (0.775, 1.16), (0.545, 1.690), (0.080, 1.725), (0.045, 1.10), (0.045, 0.44)], [0.05, 0.10, 0.12, 0.09, 0.05, 0.2, 0.05], 7, True)
C_VITRE = chemin([(0.690, 1.115), (0.482, 1.630), (0.120, 1.660), (0.100, 1.115)], [0.05, 0.07, 0.06, 0.05], 7, True)
C_LAT = chemin([(-0.030, 0.44), (-0.030, 1.10), (-0.010, 1.725), (-0.815, 1.725), (-0.835, 1.10), (-0.835, 0.60), (-0.835, 0.44)], [0.05, 0.2, 0.05, 0.05, 0.2, 0.05, 0.05], 6, True)
V1 = rect(-0.775, 1.115, -0.080, 1.655, 0.085, 7)
V2 = chemin([(-0.895, 1.115), (-0.895, 1.655), (-1.700, 1.640), (-1.790, 1.115)], [0.085, 0.085, 0.16, 0.085], 8, True)
C_PB = chemin([(-0.640, 1.175), (0.640, 1.175), (0.555, 1.665), (-0.555, 1.665)], [0.11, 0.11, 0.10, 0.10], 8, True)
C_HAYON = chemin([(-0.560, 0.50), (0.560, 0.50), (0.590, 1.0), (0.505, 1.715), (-0.505, 1.715), (-0.590, 1.0)], [0.08, 0.08, 0.3, 0.11, 0.11, 0.3], 8, True)
C_LUN = chemin([(-0.470, 1.145), (0.470, 1.145), (0.415, 1.630), (-0.415, 1.630)], [0.10] * 4, 8, True)
C_CAPOT = chemin([(-0.455, 1.075), (0.455, 1.075), (0.440, 1.45), (0.365, 1.820), (0.0, 1.900), (-0.365, 1.820), (-0.440, 1.45)], [0.04, 0.04, 0.5, 0.09, 0.7, 0.09, 0.5], 9, True)
C_CAL = rect(-0.265, 0.545, 0.265, 0.755, 0.100, 10)
GOUT = 1.775


def carrosserie():
    C = Coque(champ, (-1.0, -2.36, 0.20), (1.0, 2.24, 2.08), 0.0165)
    S = C.S
    chrono('maillage')
    C.ouvrir(lambda P: P[:, 2] - 0.330)
    for yc in (Y_AV, Y_AR):
        C.ouvrir(zone_cote(cercle(yc, Z_ARCHE, R_ARCHE, 80), 0.48), sym=True)
    J = 0.0090
    toit = C.ouvrir(lambda P: GOUT - P[:, 2], 0.004)
    capot = C.ouvrir(zone_dessus(C_CAPOT, 0.75), J)
    hayon = C.ouvrir(zone_face(C_HAYON, -1, 1.5), J)
    portes = C.cotes(zone_cote(C_PORTE, 0.45), J)
    lat = C.cotes(zone_cote(C_LAT, 0.45), J)
    v2 = C.ouvrir(zone_cote(V2, 0.45), sym=True)
    pb = C.ouvrir(zone_face(C_PB, 1, 0.3))
    lun, hayon = S.couper(hayon, zone_face(C_LUN, -1, 1.5))
    avant = C.ouvrir(lambda P: 0.965 - P[:, 1], 0.004)
    auvent, avant = S.couper(avant, lambda P: np.maximum(np.maximum(P[:, 1] - 1.088, np.abs(P[:, 0]) - 0.485), 0.9 - P[:, 2]), 0.004)
    _, avant = S.couper(avant, lambda P: np.maximum(np.hypot(np.abs(P[:, 0]) - PHARE[0], P[:, 2] - PHARE[2]) - 0.0985, 1.6 - P[:, 1]))
    face, avant = S.couper(avant, lambda P: np.maximum(np.abs(P[:, 0]) - 0.405, 1.60 - P[:, 1]), 0.005)
    _, face = S.couper(face, zone_face(C_CAL, 1, 1.5))
    chrono('découpe')
    haut = lambda M: S.couper(M, lambda P: np.array([ligne_ceinture(y) for y in P[:, 1]]) - P[:, 2])

    p = Piece('caisse')
    b = p.surface(S, C.M, 'peinture', 0.022, cible=10500, dos='habitacle', ep=0.022)
    p.surface(S, auvent, 'peinture', 0.014, cible=700, dos='noir', ep=0.012)
    joints_vitre(p, b, lambda q: q[:, 2].min() > 1.09 and q[:, 2].max() < 1.72, 0.0125)
    joint_porte(p, S, C_PORTE)
    joint_porte(p, S, C_LAT)
    joint_hayon(p, S, C_HAYON)
    for s in (-1, 1):
        for k in range(10):
            A = sur(S, (s * (0.12 + k * 0.024), 1.030, 1.6), (0, 0, -1), (0, 1, 0))
            p.boite((0, 0, 0.0004), (0.0105, 0.030, 0.0024), 'noir', 0, 1, A)
    for t, s in COTES:
        p.M = cote(s)
        p.boite((0.790, 0.05, 0.352), (0.10, 1.78, 0.050), 'peinture', 0.012, 2)
        p.boite((0.745, 0.05, 0.446), (0.15, 1.72, 0.010), 'alu', 0.003)
        for k in range(26):
            p.boite((0.745, -0.76 + k * 0.066, 0.452), (0.12, 0.007, 0.003), 'alu', 0)
        # moulure chromée prolongée
        baguette(p, S, [(0, -0.850, 1.035), (0, -1.95, 1.035)], n=30)
        # ouïes d'aération de custode
        for k in range(6):
            q, n = ligne(S, [(0, -1.875 - k * 0.024, 1.25), (0, -1.865 - k * 0.024, 1.46)], (-1, 0, 0), 7)
            ruban(p, q - n * 0.0015, n, 0.0050, 0.0035, 'noir', 6)
    p.M = Matrix.Identity(4)
    q, n = ligne(S, [(0, 0, 1.18), (0, 0, 1.66)], (0, -1, 0), 14, 4.0)
    ruban(p, q + n * 0.002, n, 0.011, 0.007, 'caoutchouc', 8)
    ruban(p, q + n * 0.007, n, 0.004, 0.004, 'chrome', 6)
    A = sur(S, (2, -1.72, 0.89), (-1, 0, 0))
    p.tour([(0.048, 0.0), (0.048, 0.004), (0.043, 0.011), (0.034, 0.015), (0, 0.016)], 'chrome', 40, A)
    p.boite((0, 0, 0.017), (0.052, 0.012, 0.010), 'chrome', 0.004, 1, A)
    p.finir()

    p = Piece('toit')
    b = p.surface(S, toit, 'peinture_toit', 0.010, cible=3600, dos='habitacle_clair', ep=0.014)
    q, n = b[0]
    bourrelet(p, (q + np.array([0, 0, -0.004]), n), 0.0105, 'chrome', 0.004, 8, 0.8)
    # lanterneau à soufflet
    A = sur(S, (0, -0.55, 3), (0, 0, -1), (0, 1, 0))
    p.boite((0, 0, 0.012), (0.66, 0.86, 0.030), 'peinture_toit', 0.012, 2, A)
    p.boite((0, 0, 0.034), (0.56, 0.76, 0.024), 'creme', 0.010, 2, A)
    p.finir()

    p = Piece('pare_brise', extras={'uv': '0 à 1'})
    verre(p, S, pb, -0.004, 700)
    p.finir()
    p = Piece('vitres')
    verre(p, S, v2, -0.004, 600)
    p.finir()

    p = Piece('capot', (0, 1.082, 1.128), {'axe': 'X', 'ouverture': 1.0, 'cache_moteur': True})
    p.surface(S, capot, 'peinture', 0.014, cible=4000, dos='noir', ep=0.012)
    baguette(p, S, [(0, 1.13, 0), (0, 1.83, 0)], (0, 0, -1), 0.0085, 0.006, n=24)
    dessous_capot(p, S, [[(s * 0.40, 1.14, 0), (s * 0.33, 1.77, 0)] for s in (-1, 1)] + [[(-0.39, 1.15, 0), (0.39, 1.15, 0)], [(-0.32, 1.77, 0), (0.32, 1.77, 0)]])
    embleme(p, sur(S, (0, 1.862, 3), (0, 0, -1), (0, 1, 0)) @ T(0, 0, 0.002), 0.026)
    p.finir()

    for t, s in COTES:
        m, _ = S.couper(avant, lambda P, s=s: -s * P[:, 0])
        p = Piece('aile' + t)
        p.surface(S, m, 'peinture', 0.018, cible=6000, dos='noir', ep=0.016)
        p.M = cote(s)
        phare(p, T(*PHARE) @ repere((0, 0, 0), (-1, 0, 0), (0, 0, 1)) @ R(-0.03, 'X'), 0.095, 0.11)
        feu_rond(p, sur(S, (0.600, 4, 0.625), (0, -1, 0)) @ T(0, 0, 0.001), 0.032, 'feu_orange')
        p.finir()

    p = Piece('face_avant')
    b = p.surface(S, face, 'peinture', 0.018, cible=2800, dos='noir', ep=0.016)
    for q, n in b:
        if np.abs(q[:, 0]).max() < 0.30 and np.ptp(q[:, 0]) > 0.4:
            bourrelet(p, (q, n), 0.0115, 'chrome', 0.003, 10, 0.95)
    calandre_barres(p, S, [0.572 + k * 0.026 for k in range(7)], lambda z: 0.255 - 0.075 * abs((z - 0.650) / 0.10) ** 2.6, 0.012, 'chrome', 0.0046, 0.009, (0.235, 0.56, 0.745))
    embleme(p, sur(S, (0, 4, 0.650), (0, -1, 0)), 0.044)
    p.finir()

    for s, m in portes:
        v, m = C.dans(m, zone_cote(C_VITRE, 0.45), s)
        porte(S, s, m, v, (0.830, 0.922, SOL), (0.150, 0.975), (0.140, 0.930), ((0.920, 0.60), (0.925, 0.96)), trim=[(0.915, 1.035), (0.062, 1.035)], ceinture=1.09, deflecteur=((0.410, 1.122), (0.365, 1.625)), jr=0.0105)
        garniture(S, s, (0.830, 0.922, SOL), chemin([(0.885, 0.47), (0.890, 1.02), (0.755, 1.080), (0.095, 1.080), (0.095, 0.47)], [0.04, 0.08, 0.05, 0.03, 0.04], 5, True), (0.13, 0.85, 0.56, 0.80), accoud=(0.36, 0.875), manette=(0.68, 0.885), ouvre=(0.56, 0.985), dec=-0.034, pas_cote=0.05)
    for s, m in lat:
        v, m = C.dans(m, zone_cote(V1, 0.45), s)
        porte(S, s, m, v, (0.850, -0.835, SOL), (-0.130, 0.975), (-0.120, 0.930), ((-0.830, 0.60), (-0.830, 0.96)), trim=[(-0.045, 1.035), (-0.820, 1.035)], ceinture=1.09, jr=0.0105, ouv=-1.35, nom='porte_laterale_')
        garniture(S, s, (0.850, -0.835, SOL), chemin([(-0.075, 0.47), (-0.075, 1.080), (-0.790, 1.080), (-0.790, 0.47)], 0.04, 5, True), (-0.75, -0.12, 0.56, 0.80), dec=-0.034, pas_cote=0.05, nom='garniture_laterale_', ouv=-1.35)

    p = Piece('hayon', (0, float(S.rayon((0, -4, 1.712), (0, 1, 0))[0][0][1]), 1.722), {'axe': 'X', 'ouverture': -1.35})
    b = p.surface(S, hayon, 'peinture', 0.022, cible=4200, dos='habitacle', ep=0.020)
    joints_vitre(p, b, lambda q: q[:, 2].min() > 1.10, 0.0125)
    verre(p, S, lun, -0.004, 400)
    A = sur(S, (0, -4, 0.965), (0, 1, 0))
    p.plaque(rect(-0.16, -0.018, 0.16, 0.018, 0.016, 6), ep=0.012, mat='chrome', b=0.004, M=A @ T(0, 0, 0.013))
    p.cyl(A @ V((0, 0, 0.010)), A @ V((0, 0, 0.021)), 0.012, 'chrome', 20, 0.002)
    for x in (-0.28, 0.28):
        A = sur(S, (x, -4, 1.690), (0, 1, 0))
        for k in (-1, 0, 1):
            p.cyl(A @ V((k * 0.026 - 0.012, 0.010, 0.008)), A @ V((k * 0.026 + 0.012, 0.010, 0.008)), 0.0088, 'chrome', 14, 0.0015)
    p.texte('ROADER', sur(S, (0.36, -4, 0.90), (0, 1, 0)) @ T(0, 0, 0.0025), 0.052, 'chrome', 0.0018, 3)
    p.finir()
    return S


def dessous(S):
    p = Piece('plancher')
    p.sol = None

    def sol(x, y):
        monte = 0.42 * max(0, (y - 0.74) / 0.30) ** 1.1 if y > 0.74 else 0
        return (x, y, SOL + monte)
    p.plaque([(-0.795, -0.84), (0.795, -0.84), (0.795, 1.06), (-0.795, 1.06)], ep=0.004, mat='noir', f=sol, u=pas(-0.795, 0.795, 0.08), v=pas(-0.84, 1.06, 0.05))
    p.plaque([(-0.555, -2.08), (0.555, -2.08), (0.555, -0.84), (-0.555, -0.84)], ep=0.004, mat='noir', f=sol)
    # lattes de bois à l'arrière
    for k in range(11):
        x = -0.75 + (k + 0.5) * 1.5 / 11
        a = -2.05 if abs(x) < 0.50 else -0.83
        p.boite((x, (a - 0.08) / 2, SOL + 0.010), (1.5 / 11 - 0.004, -0.08 - a, 0.014), 'bois', 0.002)
    for s in (-1, 1):
        p.plaque(rect(s * 0.46 - 0.18, 0.38, s * 0.46 + 0.18, 0.74, 0.03), ep=0.006, mat='caoutchouc', b=0.001, M=T(0, 0, SOL + 0.009))
        for k in range(8):
            p.boite((s * 0.46 + (k - 3.5) * 0.040, 0.56, SOL + 0.0105), (0.016, 0.33, 0.005), 'caoutchouc', 0)
    for t, s in COTES:
        p.M = cote(s)
        puits(p, Y_AR, Z_ARCHE, R_ARCHE + 0.012, 0.545, 0.80, 'habitacle')
        puits(p, Y_AV, Z_ARCHE, R_ARCHE + 0.012, 0.520, 0.80, 'habitacle')
        # montants et doublure basse de l'arrière
        p.boite((0.800, -0.86, 0.80), (0.05, 0.035, 0.62), 'habitacle', 0.008)
    p.M = Matrix.Identity(4)
    p.finir()

    p = Piece('chassis')
    for t, s in COTES:
        p.M = cote(s)
        for yc in (Y_AV, Y_AR):
            puits(p, yc, Z_ARCHE, R_ARCHE + 0.012, 0.525, 0.82, 'noir', True)
        p.boite((0.400, -0.02, 0.385), (0.065, 3.95, 0.095), 'noir', 0.010)
    p.M = Matrix.Identity(4)
    for y in (1.82, 0.85, 0.0, -0.85, -1.95):
        p.boite((0, y, 0.375), (0.78, 0.06, 0.07), 'noir', 0.008)
    train(p, Y_AV, R_ROUE, VOIE, 0.42, 0.38, rt=0.130)
    train(p, Y_AR, R_ROUE, VOIE, 0.42, 0.37, pont=True, rt=0.130)
    p.cyl((0, Y_AR + 0.10, 0.33), (0, 0.60, 0.42), 0.030, 'noir', 18)
    echappement_ligne(p, 0.24, 0.80, -2.24, 0.265, 0.021)
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.36, 0.66, 0.15), 0.035), (-0.2, -0.35, -0.09), (0.2, 0.35, 0.09), 0.016, 'noir', 700, T(-0.18, -0.42, 0.325))
    p.finir()

    p = Piece('baie_moteur', extras={'axe_capot': 'X'})
    baie_moteur(p, 0.985, 1.880, 0.475, 0.42, lambda y: 1.055 - 0.13 * max(0, (y - 1.3) / 0.6) ** 1.6, 0.52, (0.42, 1.085), MOTEUR, 0.375, serre=lambda x, y, z: sous_tole(champ, x, y, z))
    gouttiere_capot(p, S, [(0.470, 1.09, 0), (0.455, 1.45, 0), (0.382, 1.80, 0)])
    p.boite((0, 1.845, 0.905), (0.76, 0.035, 0.032), 'peinture', 0.008)
    p.boite((0, 1.90, 0.455), (0.78, 0.045, 0.05), 'peinture', 0.010)
    for s in (-1, 1):
        p.boite((s * 0.345, 1.88, 0.68), (0.05, 0.025, 0.44), 'peinture', 0.007)
    p.boite((0.355, 1.115, 0.602), (0.20, 0.155, 0.006), 'noir', 0.002)
    p.finir()
    loquet_bequille((0, 1.842, 0.925), 0.345, 0.70, S, (0, 1.082, 1.128), 1.0)


def accastillage(S):
    for nom, avant, z in (('pareChocs', True, 0.445), ('pareChocs_arriere', False, 0.445)):
        p = Piece(nom)
        m = pare_chocs(p, S, z, 0.80, 0.050, 1.25 if avant else -1.35, avant, haut=1.05, butoirs=(0.30,), pattes=[(0.40, 1.90, 2.08) if avant else (0.40, -1.95, -2.20)])
        if avant:
            plaque_immat(p, repere((0, m.y + 0.022, z - 0.005), (-1, 0, 0), (0, 0.02, 1)), 'RIVES 46', 0.42, 0.090)
        p.finir()
    p = Piece('plaque', extras={'suit': 'hayon'})
    plaque_immat(p, sur(S, (0, -4, 0.760), (0, 1, 0)) @ T(0, 0, 0.008), 'RIVES 46', 0.42, 0.10)
    p.finir()
    p = Piece('feux_arriere')
    for t, s in COTES:
        p.M = cote(s)
        for z, r, m in ((0.905, 0.038, 'feu_orange'), (0.805, 0.044, 'feu_rouge'), (0.705, 0.034, 'recul')):
            A = sur(S, (0.672, -4, z), (0, 1, 0))
            n = (A.to_3x3() @ V((0, 0, 1)) + V((0, -0.8, 0))).normalized()
            B = Matrix((V((0, 0, 1)).cross(n).normalized(), n.cross(V((0, 0, 1)).cross(n)).normalized(), n)).transposed().to_4x4()
            B.translation = A.translation
            p.tour([(r * 1.14, -0.04), (r * 1.14, 0.004)], 'peinture', 28, B)
            feu_rond(p, B @ T(0, 0, 0.003), r, m, 28)
    p.finir()
    for t, s in COTES:
        base = S.rayon((s * 2, 0.800, 1.110), (-s, 0, 0))[0][0]
        retro_rond('retro_' + t, base, (s * 0.8, 0, 0.6), (s * 0.985, 0.790, 1.275), 0.072, OEIL)
    p = Piece('essuie_glaces')
    for x in (-0.36, 0.18):
        A = sur(S, (x, 1.020, 3), (0, 0, -1), (0, 1, 0))
        n = V((0, 0.890, 0.456))
        B = Matrix((V((1, 0, 0)), n.cross(V((1, 0, 0))), n)).transposed().to_4x4()
        B.translation = A.translation
        essuie(p, S, B, 0.36, 0.32, (0.30, 0.10))
    p.finir()
    p = Piece('galerie')
    ys = (0.35, -0.35, -1.05, -1.65)
    for y in ys:
        z = float(PAV(y)) + 0.070
        X = float(S.rayon((2, y, GOUT), (-1, 0, 0))[0][0][0]) + 0.012
        p.tube(chemin([(-X, y, GOUT + 0.004), (-X + 0.045, y, z), (X - 0.045, y, z), (X, y, GOUT + 0.004)], 0.05, 6), 0.0125, 'chrome', 12)
        for s in (-1, 1):
            p.boite((s * X, y, GOUT + 0.004), (0.020, 0.050, 0.030), 'acier', 0.004)
            p.tube([(s * 0.62, y, z), (s * 0.635, y, z + 0.11)], 0.0085, 'chrome', 8)
    for x in np.linspace(-0.56, 0.56, 9):
        p.tube([(x, y, float(PAV(y)) + 0.092) for y in np.linspace(0.45, -1.75, 9)], 0.015, 'bois_clair', 6, ey=0.55, haut=(0, 0, 1))
    p.tube([(x, y, float(PAV(y)) + 0.180) for x, y in reech(rect(-0.635, -1.78, 0.635, 0.48, 0.10, 6), 60)], 0.0105, 'chrome', 10, ferme=True)
    p.finir()


def habitacle(S):
    p = Piece('tableau_de_bord', extras={'place_sherlock': [0.34, 0.86, 1.150], 'place_canard': [0.34, 0.86, 1.150]})
    p.sol = None

    def bord(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        return inter((x - LARG(z) + 0.060, baie_av(x, y, z) + 0.050, z - 1.120, 0.885 - z, y - 0.98, 0.705 + 0.035 * bosse(z, 1.00, 0.08) + 0.03 * (x / 0.8) ** 2 - y), 0.035)
    solide(p, bord, (-0.86, 0.66, 0.84), (0.86, 1.02, 1.17), 0.0175, 'peinture', 3400)
    solide(p, lambda P: inter((np.abs(P[:, 0]) - 0.780, baie_av(np.abs(P[:, 0]), P[:, 1], P[:, 2]) + 0.045, P[:, 2] - 1.137, 1.108 - P[:, 2], P[:, 1] - 0.98, 0.680 + 0.03 * (P[:, 0] / 0.8) ** 2 - P[:, 1]), 0.013), (-0.84, 0.64, 1.08), (0.84, 1.02, 1.17), 0.0120, 'noir', 1500)
    fy = lambda z: 0.705 + 0.035 * float(bosse(z, 1.00, 0.08))
    gouttiere_auvent(p, champ, 0.50, 0.91, 1.084, 1.100)
    I = 0.34
    A = PENCHE((-SIEGE_X, fy(1.02) - 0.046, 1.018), I)
    # un grand cadran unique, compte-tours et jauges de part et d'autre
    for dx, r in ((0, 0.094), (-0.145, 0.056), (0.145, 0.056)):
        # bague ouverte : un tour plein refermait le chrome devant le cadran
        p.anneau([(r * 0.98, -0.08), (r * 1.08, -0.08), (r * 1.10, 0.0), (r * 1.03, 0.006), (r * 0.98, 0.004)], 'chrome', 44, A @ T(dx, 0, 0))
        p.tour([(r, 0.001), (0, 0.001)], 'noir', 40, A @ T(dx, 0, 0))
    autoradio(p, face_conducteur((0.02, fy(1.02) - 0.002, 1.020)))
    for k, m in enumerate(('noir', 'creme', 'noir', 'creme')):
        bouton(p, face_conducteur((-0.055 + k * 0.050, fy(0.93), 0.935)), 0.0125, m)
    p.plaque(rect(-0.18, -0.070, 0.18, 0.070, 0.020, 6), ep=0.010, mat='peinture', f=lambda x, z: (0.45 + x, fy(1.00 + z) + 0.004, 1.00 + z), sens=1, b=0.0025, u=pas(-0.18, 0.18, 0.06), v=pas(-0.07, 0.07, 0.02))
    p.cyl((0.45, fy(1.05), 1.048), (0.45, fy(1.05) - 0.012, 1.048), 0.010, 'chrome', 20, 0.002)
    p.texte('ROADER', T(0.45, fy(0.985) + 0.0035, 0.985) @ face_conducteur((0, 0, 0)), 0.032, 'chrome', 0.0012, 3)
    for s in (-1, 1):
        aerateur(p, face_conducteur((s * 0.715, fy(1.05) + 0.020, 1.045)), 0.029)
    colonne(p, CV, INCL, 0.42)
    # capot moteur intérieur entre les pieds
    solide(p, lambda P: inter((np.abs(P[:, 0]) - 0.235, P[:, 2] - 0.86, 0.44 - P[:, 2], P[:, 1] - 1.02, 0.80 - P[:, 1] - 0.22 * (P[:, 2] - 0.86)), 0.05), (-0.27, 0.74, 0.42), (0.27, 1.05, 0.90), 0.017, 'noir', 900)
    p.finir()
    for n, dx, r in (('cadran_vitesse', 0, 0.092), ('cadran_tours', -0.145, 0.054)):
        cadran(n, tuple(A @ V((dx, 0, 0.0025))), r, 120 if dx == 0 else 60, I, **({} if dx == 0 else {'rouge': 50, 'unite': 'tr/min', 'gros': 10, 'fin': 2}))
    cadran('cadran_jauges', tuple(A @ V((0.145, 0, 0.0025))), 0.054, 0, I, jauges=True)
    aiguille(0.050)
    volant(CV, 0.205, INCL, 2, 'creme', 'plastique', 0.0125)
    retro_interieur((0.0, 0.650, 1.640), (0.0, 0.710, 1.705), OEIL, 0.20, 0.055)
    siege('siege_av', (-SIEGE_X, 0.20, SOL), 0.50, 0.46, 0.52, 0.27)
    # banquette arrière démontable
    p = Piece('banquette_ar', (0, -0.62, SOL), {'amovible': True})
    p.sol = None
    for s in (-1, 1):
        p.tube(chemin([(s * 0.44, -0.44, SOL + 0.02), (s * 0.44, -0.46, SOL + 0.24), (s * 0.44, -0.80, SOL + 0.22), (s * 0.44, -0.84, SOL + 0.02)], 0.05, 5), 0.0125, 'noir', 10)
    A2 = T(0, -0.62, SOL + 0.315) @ R(0.10, 'X')
    coussin(p, (0, 0, 0), (1.12, 0.45, 0.13), 'velours', A2, cible=3400, h=0.014)
    p.boite((0, 0, -0.062), (1.08, 0.42, 0.02), 'noir', 0.006, 1, A2)
    D = T(0, -0.825, SOL + 0.34) @ R(PI / 2 + 0.22, 'X') @ T(0, 0.24, 0) @ R(PI, 'Y')
    coussin(p, (0, 0, 0), (1.12, 0.48, 0.11), 'velours', D, cible=3400, h=0.014)
    p.boite((0, 0, -0.060), (1.09, 0.45, 0.014), 'noir', 0.005, 1, D)
    p.finir()
    levier('levier', (0.0, 0.46, SOL + 0.01), 0.50, 0.12)
    p = Piece('commandes')
    p.sol = None
    pedales(p, (-0.52, -0.42, -0.32), 0.74, SOL + 0.05)
    p.tube([(-0.20, 0.34, SOL + 0.01), (-0.20, 0.36, SOL + 0.20), (-0.20, 0.31, SOL + 0.36)], [0.010, 0.009, 0.009], 'acier', 10)
    p.tube([(-0.20, 0.315, SOL + 0.34), (-0.20, 0.29, SOL + 0.44)], 0.0145, 'noir', 12)
    pare_soleils(p, 0.34, 0.625, 1.745, 0.46, 0.40, champ, 30)
    plafonnier(p, 0, 0.10, 1.965)
    # tringles et rideaux ouverts des baies arrière
    for t, s in COTES:
        p.M = cote(s)
        X = lambda y, z: float(S.rayon((2, y, z), (-1, 0, 0))[0][0][0]) - 0.055
        p.tube([(X(y, 1.68), y, 1.68) for y in np.linspace(-0.86, -1.80, 6)], 0.005, 'laiton', 8)
        for y0 in (-0.93, -1.73):
            # nappe plissée qui suit la paroi : un maillage direct, le tissu est trop fin pour une surface échantillonnée
            u, w = np.linspace(-0.062, 0.062, 33), np.linspace(1.10, 1.672, 9)
            xs = np.array([X(y0, float(q)) for q in w]) - 0.012
            nu, nw = len(u), len(w)
            uu, ww = np.meshgrid(u, w)
            pli = 0.0095 * np.sin(uu * 2 * PI / 0.031 + 0.5 * np.sin(ww * 5 + y0 * 9)) * (0.75 + 0.25 * (1.672 - ww) / 0.572)
            Pf = np.stack([xs[:, None] + pli, y0 + uu * (1 + 0.10 * (1.672 - ww) / 0.572), ww], -1)
            du, dw = np.gradient(Pf, axis=1), np.gradient(Pf, axis=0)
            Nf = np.cross(du, dw)
            Nf /= np.linalg.norm(Nf, axis=2, keepdims=True)
            Nf *= np.sign(Nf[:, :, :1].sum() or 1)
            k = (np.arange(nw - 1)[:, None] * nu + np.arange(nu - 1)[None]).reshape(-1)
            tf = np.concatenate([np.stack([k, k + 1, k + nu + 1], 1), np.stack([k, k + nu + 1, k + nu], 1)])
            q = Pf.reshape(-1, 3)[tf[0]]
            if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), Nf.reshape(-1, 3)[tf[0, 0]]) < 0:
                tf = tf[:, ::-1]
            for e in (1, -1):                  # deux faces, à trois millimètres l'une de l'autre
                p.maille((Pf + Nf * 0.0015 * e).reshape(-1, 3), tf[:, ::e], (Nf * e).reshape(-1, 3), 'ocre')
    p.finir()


def ancres():
    A = Ancres.poser
    roues_ancres(Y_AV, Y_AR, VOIE, VOIE, R_ROUE, 0.40, 5)
    A('moteur', MOTEUR, (0, 1, 0), baie=2, volume=[0.78, 0.80, 0.63])
    A('support_moteur_G', (-0.375, MOTEUR[1], 0.39))
    A('support_moteur_D', (0.375, MOTEUR[1], 0.39))
    A('boite', (0, 1.10, 0.45), (0, -1, 0))
    A('radiateur', (0, 1.865, 0.670), (0, 1, 0), baie=2)
    A('batterie', (0.355, 1.115, 0.606))
    A('echappement', (0.12, 0.80, 0.295), (0, -1, 0))
    A('siege_conducteur', (-SIEGE_X, 0.20, SOL), assise=SOL + 0.35)
    A('siege_passager', (SIEGE_X, 0.20, SOL), assise=SOL + 0.35)
    A('siege_arriere_G', (-0.28, -0.62, SOL), assise=SOL + 0.38)
    A('siege_arriere_D', (0.28, -0.62, SOL), assise=SOL + 0.38)
    A('oeil', OEIL, (0, 1, 0))
    A('volant', CV, (0, 1, 0), inclinaison=INCL)
    for t, s in COTES:
        A('porte_' + t, (s * 0.830, 0.922, SOL), (0, 0, 1))
        A('porte_laterale_' + t, (s * 0.850, -0.835, SOL), (0, 0, 1))
        A('phare_' + t, (s * PHARE[0], PHARE[1], PHARE[2]), (0, 1, 0))
        A('feu_' + t, (s * 0.672, -2.16, 0.805), (0, -1, 0))
    A('capot', (0, 1.082, 1.128), (1, 0, 0), ouverture=1.0)
    A('loquet_capot', (0, 1.842, 0.925))
    A('hayon', (0, -2.05, 1.722), (1, 0, 0))
    A('amenagement', (0, -1.05, SOL + 0.017), longueur=2.0, largeur=1.50, hauteur=1.42)
    A('attelage_arriere', (0, -2.16, 0.40), (0, -1, 0))
    A('attelage_avant', (0, 2.08, 0.40), (0, 1, 0))
    A('galerie', (0, -0.65, 2.095), charge=90)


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
    exporter('bus', 'Petit bus arrondi', pres=0.82, infos={'genre': 'carrosserie', 'chassis': 'utilitaire', 'moteur_origine': 'quatre16', 'longueur': 4.40, 'largeur': 1.76, 'hauteur': 2.0, 'empattement': Y_AV - Y_AR},
             absents_loin=('retro_central', 'retro_central_glace', 'aiguille', 'commandes', 'levier', 'baie_moteur', 'loquet', 'bequille', 'cadran_tours', 'cadran_jauges', 'cadran_vitesse', 'retro_G_glace', 'retro_D_glace'),
             libres=('capot', 'porteG', 'porteD', 'garniture_porte_G', 'garniture_porte_D', 'porte_laterale_G', 'porte_laterale_D', 'garniture_laterale_G', 'garniture_laterale_D', 'hayon', 'plaque', 'galerie', 'volant', 'aiguille', 'siege_av', 'levier', 'banquette_ar'))
    capots_adaptation('bus', 'Capots d’adaptation du petit bus', champ, C_CAPOT, 0.75, ((-0.55, 0.99, 0.70), (0.55, 2.0, 1.25)), (0, 1.082, 1.128), 1.0,
                      ((0, 1.42, 1.04), (0.28, 0.33, 0.215), 0.055), chemin([(-0.29, 1.15), (0.29, 1.15), (0.27, 1.70), (-0.27, 1.70)], 0.06, 8, True))
