"""Citadine ancienne (châssis « mini ») : carrosserie, habitacle, baie moteur, dessous.

Usage : blender -b --python-exit-code 1 -P assets/blender/garage/mini.py [-- forme]
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieces import *
from coque import pare_soleils, joint_porte, joint_hayon

Y_AV, Y_AR, VOIE, R_ROUE = 1.04, -1.04, 0.628, 0.28
R_ARCHE, Z_ARCHE = 0.322, 0.285
# ------------------------------------------------------------------ forme
PLAN = courbe([(-1.70, 0.60), (-1.35, 0.672), (-0.9, 0.705), (-0.3, 0.72), (0.3, 0.722), (0.9, 0.708), (1.35, 0.665), (1.65, 0.59)])
COUPE = courbe([(0.18, -0.045), (0.30, -0.018), (0.44, -0.003), (0.56, 0.0), (0.70, -0.010), (0.80, -0.028), (0.92, -0.06), (1.05, -0.10)])
DESSUS = courbe([(-1.70, 0.80), (-1.45, 0.855), (-0.9, 0.872), (0.3, 0.870), (0.75, 0.862), (1.10, 0.828), (1.40, 0.765), (1.65, 0.66)])
NEZ = courbe([(0.20, -0.07), (0.34, -0.015), (0.48, 0.0), (0.62, -0.012), (0.74, -0.05), (0.86, -0.12)])
QUEUE = courbe([(0.20, 0.06), (0.36, 0.01), (0.55, 0.0), (0.72, 0.025), (0.90, 0.08)])
VERRE_L = courbe([(0.80, 0.668), (0.95, 0.648), (1.15, 0.608), (1.36, 0.545)])
VERRE_P = courbe([(-1.6, -0.10), (-1.2, -0.045), (-0.7, -0.010), (-0.1, 0.0), (0.4, -0.008), (0.8, -0.035)])
PAVILLON = courbe([(-1.3, 1.265), (-0.9, 1.345), (-0.4, 1.383), (0.0, 1.388), (0.3, 1.365), (0.5, 1.33)])


def baie_av(x, y, z):
    """Distance au plan cintré du pare-brise."""
    return 0.753 * (y - 0.735) + 0.657 * (z - 0.86) + 0.15 * x * x


def baie_ar(x, y, z):
    return -0.80 * (y + 1.475) + 0.60 * (z - 0.86) + 0.13 * x * x


def champ(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    Q = np.stack([x, y, z], 1)
    bas = inter((x - PLAN(y) - COUPE(z), z - DESSUS(y) + 0.055 * (x / 0.65) ** 2 - 0.012, 0.215 - z,
                 y - 1.60 + 0.105 * (x / 0.62) ** 2 - NEZ(z), -1.625 + 0.07 * (x / 0.62) ** 2 - y + QUEUE(z)), 0.085)
    haut = inter((x - VERRE_L(z) - VERRE_P(y), baie_av(x, y, z), baie_ar(x, y, z), z - PAVILLON(y) + 0.06 * (x / 0.55) ** 2, 0.70 - z), 0.075)
    d = union(bas, haut, 0.045)
    # ailes avant en fuseau, jusqu'aux phares
    d = union(d, capsule(Q, (0.572, 0.42, 0.700), (0.545, 1.425, 0.655), 0.105, 0.122), 0.09)
    d = union(d, ellipsoide(Q, (0.585, Y_AR - 0.02, 0.50), (0.150, 0.56, 0.32)), 0.10)
    d = union(d, ellipsoide(Q, (0.580, Y_AV, 0.45), (0.148, 0.46, 0.28)), 0.08)
    # lèvres de passage de roue et nervure de flanc, en relief sur la tôle
    ext = marche(x, 0.40, 0.55)
    for yc in (Y_AV, Y_AR):
        d = d - 0.013 * bosse(np.hypot(y - yc, z - Z_ARCHE) - (R_ARCHE + 0.004), 0, 0.042) * ext
    d = d - 0.0045 * bosse(z - 0.735 + 0.02 * (y / 1.4) ** 2, 0, 0.016) * ext * marche(np.abs(y + 0.05), 1.36, 1.10)
    return d


PLANCHER = 0.262
PHARE = (0.545, 1.512, 0.660)
SIEGE_X, SIEGE_Y = 0.315, -0.20
OEIL = (-SIEGE_X, -0.27, 1.13)
CV = (-SIEGE_X, 0.255, 0.835)          # moyeu du volant
INCL = 0.52
MOTEUR = (0.0, 1.06, 0.36)
REHAUSSE = (0.0, 1.20, 0.78)          # moteur trop long pour la baie : il passe au-dessus du nez

# ------------------------------------------------------------------ contours de découpe
C_PORTE = chemin([(0.672, 0.262), (0.672, 0.79), (0.612, 0.875), (0.292, 1.255), (-0.335, 1.262), (-0.385, 0.86), (-0.33, 0.262)], [0.05, 0.10, 0.10, 0.045, 0.05, 0.15, 0.05], 6, True)
C_VITRE = chemin([(0.545, 0.892), (0.272, 1.217), (-0.297, 1.223), (-0.338, 0.892)], [0.030, 0.04, 0.045, 0.045], 6, True)
C_CUSTODE = chemin([(-0.445, 0.892), (-0.405, 1.222), (-0.985, 1.212), (-1.215, 0.892)], [0.045, 0.045, 0.09, 0.05], 7, True)
C_PB = chemin([(-0.572, 0.912), (0.572, 0.912), (0.478, 1.232), (-0.478, 1.232)], [0.06, 0.06, 0.055, 0.055], 7, True)
C_HAYON = chemin([(-0.530, 0.575), (0.530, 0.575), (0.553, 0.84), (0.440, 1.243), (-0.440, 1.243), (-0.553, 0.84)], [0.07, 0.07, 0.2, 0.06, 0.06, 0.2], 7, True)
C_LUNETTE = chemin([(-0.478, 0.905), (0.478, 0.905), (0.398, 1.192), (-0.398, 1.192)], [0.055] * 4, 7, True)
C_CAPOT = chemin([(-0.432, 0.812), (0.432, 0.812), (0.425, 1.20), (0.405, 1.478), (0.0, 1.522), (-0.405, 1.478), (-0.425, 1.20)], [0.035, 0.035, 0.3, 0.05, 0.6, 0.05, 0.3], 8, True)
C_CALANDRE = rect(-0.335, 0.485, 0.335, 0.632, 0.068, 9)
ARCHE = lambda yc: cercle(yc, Z_ARCHE, R_ARCHE, 72)
GOUTTIERE = 1.274


def carrosserie():
    """Découpe la coque et rend toutes les pièces de tôle et de verre."""
    S = Surface(champ, (-0.80, -1.76, 0.12), (0.80, 1.74, 1.46), 0.0125)
    chrono('maillage')
    M = (S.V, S.F)
    ab = lambda g: (lambda P: g(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1)))
    # dessous ouvert, puis passages de roue
    _, M = S.couper(M, lambda P: P[:, 2] - 0.232)
    for yc in (Y_AV, Y_AR):
        _, M = S.couper(M, ab(zone_cote(ARCHE(yc), 0.42)))
    J = 0.0085                               # jeu entre tôles, bord roulé compris
    toit, M = S.couper(M, lambda P: GOUTTIERE - P[:, 2], 0.004)
    capot, M = S.couper(M, zone_dessus(C_CAPOT, 0.55), J)
    hayon, M = S.couper(M, zone_face(C_HAYON, -1, 0.85), J)
    portes, vitres_p = [], []
    for s in (1, -1):
        g = zone_cote(C_PORTE, 0.30)
        porte, M = S.couper(M, (lambda P, g=g, s=s: g(P * np.array([s, 1, 1]))), J)
        v, porte = S.couper(porte, (lambda P, g=zone_cote(C_VITRE, 0.30), s=s: g(P * np.array([s, 1, 1]))))
        portes.append((s, porte))
        vitres_p.append(v)
    custode, M = S.couper(M, ab(zone_cote(C_CUSTODE, 0.30)))
    pb, M = S.couper(M, zone_face(C_PB, 1, 0.15))
    lun, hayon = S.couper(hayon, zone_face(C_LUNETTE, -1, 0.85))
    avant, M = S.couper(M, lambda P: 0.703 - P[:, 1], 0.004)
    # auvent rendu à la caisse
    auvent, avant = S.couper(avant, lambda P: np.maximum(P[:, 1] - 0.832, np.abs(P[:, 0]) - 0.452), 0.004)
    _, avant = S.couper(avant, lambda P: np.maximum(np.hypot(np.abs(P[:, 0]) - PHARE[0], P[:, 2] - PHARE[2]) - 0.0905, 1.3 - P[:, 1]))
    face, avant = S.couper(avant, lambda P: np.maximum(np.abs(P[:, 0]) - 0.405, 1.2 - P[:, 1]), 0.005)
    trou, face = S.couper(face, zone_face(C_CALANDRE, 1, 1.0))
    for x in (-0.27, -0.09, 0.09, 0.27):
        _, face = S.couper(face, zone_face(rect(x - 0.07, 0.297, x + 0.07, 0.333, 0.016, 5), 1, 1.0))

    chrono('découpe')
    # --- caisse
    p = Piece('caisse')
    b = p.surface(S, M, 'peinture', 0.022, cible=9000, dos='habitacle', ep=0.020)
    joint_porte(p, S, C_PORTE)
    joint_hayon(p, S, C_HAYON)
    p.surface(S, auvent, 'peinture', 0.016, cible=900, dos='noir', ep=0.014)
    for q, n in b:
        c = q.mean(0)
        if abs(c[0]) > 0.4 and c[2] > 0.95 and c[1] < -0.5:
            bourrelet(p, (q, n), 0.0105, 'caoutchouc', 0.001, 8, 0.75, rentre=0.001)
            bourrelet(p, (q, n), 0.0035, 'chrome', 0.0085, 6, 0.7, rentre=-0.001)
        elif abs(c[0]) < 0.1 and c[2] > 0.95 and c[1] > 0.3:
            bourrelet(p, (q, n), 0.0125, 'caoutchouc', 0.001, 8, 0.75, rentre=0.001)
            bourrelet(p, (q, n), 0.004, 'chrome', 0.0100, 6, 0.7, rentre=-0.001)
    # grilles d'auvent
    for s in (-1, 1):
        for k in range(12):
            A = sur(S, (s * (0.115 + k * 0.021), 0.800, 1.2), (0, 0, -1), (0, 1, 0))
            p.boite((0, 0, 0.0004), (0.0095, 0.030, 0.0022), 'noir', 0, 1, A)
    # seuils de porte, marche alu
    for t, s in COTES:
        p.M = cote(s)
        p.boite((0.655, 0.165, 0.243), (0.10, 0.98, 0.044), 'peinture', 0.010, 3)
        p.boite((0.640, 0.165, 0.2675), (0.062, 0.86, 0.005), 'alu', 0.002, 2)
        for k in range(16):
            p.boite((0.640, -0.24 + k * 0.054, 0.2705), (0.044, 0.006, 0.0022), 'alu', 0, 1)
        # gâche et charnières
        A = sur(S, (2, -0.352, 0.80), (-1, 0, 0))
        p.boite((0.655, -0.366, 0.78), (0.035, 0.016, 0.05), 'acier', 0.003, 2)
        # baguette de flanc arrière
        q, n = ligne(S, [(0, -0.415, 0.585), (0, -0.700, 0.585)], (-1, 0, 0), 12)
        ruban(p, q + n * 0.002, n, 0.0075, 0.0050, 'chrome', 8)
    p.M = Matrix.Identity(4)
    # trappe à essence
    A = sur(S, (2, -1.18, 0.795), (-1, 0, 0))
    p.tour([(0.047, 0.0), (0.047, 0.004), (0.043, 0.012), (0.034, 0.016), (0, 0.017)], 'chrome', 40, A)
    p.anneau([(0.047, -0.002), (0.056, -0.002), (0.054, 0.003), (0.048, 0.004)], 'caoutchouc', 40, A)
    p.boite((0, 0, 0.018), (0.052, 0.012, 0.010), 'chrome', 0.004, 3, A)
    p.finir()

    # --- toit et gouttière
    p = Piece('toit')
    b = p.surface(S, toit, 'peinture_toit', 0.010, cible=3000, dos='habitacle_clair', ep=0.012)
    q, n = b[0]
    bourrelet(p, (q + np.array([0, 0, -0.004]), n), 0.0095, 'chrome', 0.004, 8, 0.8)
    # antenne
    A = sur(S, (0, 0.20, 2), (0, 0, -1), (0, 1, 0))
    p.tour([(0.016, 0), (0.016, 0.004), (0.010, 0.012), (0.006, 0.020), (0, 0.021)], 'caoutchouc', 20, A)
    p.tube([A @ V((0, 0, 0.018)), A @ V((0, -0.10, 0.22)), A @ V((0, -0.24, 0.42))], [0.0028, 0.0018, 0.0012], 'acier', 6)
    p.finir()

    # --- pare-brise, vitres fixes
    p = Piece('pare_brise', extras={'uv': '0 à 1'})
    verre(p, S, pb, -0.004, 500)
    p.finir()
    p = Piece('vitres')
    verre(p, S, custode, -0.004, 500)
    p.finir()

    # --- capot
    p = Piece('capot', (0, 0.818, 0.862), {'axe': 'X', 'ouverture': 1.05, 'cache_moteur': True})
    b = p.surface(S, capot, 'peinture', 0.014, cible=3600, dos='noir', ep=0.012)
    renforts_capot(p, S)
    q, n = ligne(S, [(0, 0.90, 0), (0, 1.47, 0)], (0, 0, -1), 24)
    ruban(p, q + n * 0.0015, n, np.linspace(0.0055, 0.0085, 24)[12], 0.0045, 'chrome', 8)
    embleme(p, sur(S, (0, 1.497, 2), (0, 0, -1), (0, 1, 0)) @ T(0, 0, 0.002), 0.024)
    p.finir()

    # --- ailes avant
    for t, s in COTES:
        cote_, _ = S.couper(avant, lambda P: -s * P[:, 0])
        p = Piece('aile' + t)
        p.surface(S, cote_, 'peinture', 0.018, cible=5600, dos='noir', ep=0.016)
        p.M = cote(s)
        M4 = T(*PHARE) @ face_avant_((0, 0, 0)) @ R(-0.03, 'X')
        phare_cuvelage(p, M4, 0.088)
        # clignotant sous le phare
        feu_rond(p, sur(S, (0.545, 3, 0.505), (0, -1, 0)) @ T(0, 0, 0.001), 0.029, 'feu_orange')
        q, n = ligne(S, [(0, 0.700, 0.585), (0, 0.735, 0.585)], (-1, 0, 0), 4)
        # répétiteur latéral
        A = sur(S, (2, 0.86, 0.672), (-1, 0, 0))
        p.plaque(rect(-0.022, -0.010, 0.022, 0.010, 0.0095, 6), ep=0.004, mat='chrome', b=0.001, M=A @ T(0, 0, 0.003))
        p.plaque(rect(-0.017, -0.0065, 0.017, 0.0065, 0.006, 6), ep=0.007, mat='feu_orange', b=0.002, seg=2, M=A @ T(0, 0, 0.009))
        p.finir()

    # --- face avant
    p = Piece('face_avant')
    b = p.surface(S, face, 'peinture', 0.018, cible=2800, dos='noir', ep=0.016)
    calandre(p, S, b)
    p.finir()

    # --- portes
    for (s, porte), v in zip(portes, vitres_p):
        porte_(S, s, porte, v)

    # --- hayon
    p = Piece('hayon', (0, -1.13, 1.243), {'axe': 'X', 'ouverture': -1.15})
    b = p.surface(S, hayon, 'peinture', 0.022, cible=3600, dos='habitacle', ep=0.020)
    for q, n in b:
        if q[:, 2].min() > 0.85:
            bourrelet(p, (q, n), 0.0115, 'caoutchouc', 0.001, 8, 0.75, rentre=0.001)
            bourrelet(p, (q, n), 0.0038, 'chrome', 0.0092, 6, 0.7, rentre=-0.001)
    verre(p, S, lun, -0.004, 400)
    for x in (-0.27, 0.27):
        A = sur(S, (x, -1.12, 2), (0, 0, -1), (0, 1, 0))
        for k in (-1, 0, 1):
            p.cyl(A @ V((k * 0.024 - 0.011, -0.012, 0.008)), A @ V((k * 0.024 + 0.011, -0.012, 0.008)), 0.0085, 'chrome', 14, 0.0015)
        p.plaque(rect(-0.033, -0.055, 0.033, -0.012, 0.008), ep=0.004, mat='chrome', b=0.001, M=A @ T(0, 0, 0.005))
    A = sur(S, (0, -3, 0.790), (0, 1, 0))
    p.plaque(rect(-0.155, -0.017, 0.155, 0.017, 0.015, 6), ep=0.012, mat='chrome', b=0.004, seg=3, M=A @ T(0, 0, 0.013))
    for x in (-0.09, 0.09):
        p.plaque(rect(x - 0.026, -0.010, x + 0.026, -0.002, 0.003), ep=0.004, mat='optique', M=A @ T(0, 0, 0.0135))
    p.cyl(A @ V((0, 0.0, 0.010)), A @ V((0, 0.0, 0.021)), 0.011, 'chrome', 20, 0.002)
    A = sur(S, (0.33, -3, 0.815), (0, 1, 0))
    p.texte('ROADER', A @ T(0, 0, 0.0025), 0.040, 'chrome', 0.0018, 3)
    p.finir()
    return S


def verre(p, S, M, dec, cible, uv01=False):
    """Vitrage : deux faces proches, le bord caché dans le joint."""
    p.surface(S, M, 'verre', 0, cible=cible, dec=dec)


def embleme(p, M, r):
    """Écusson ROADER : soleil et sommets, original."""
    p.tour([(r, 0), (r * 0.97, 0.003), (r * 0.86, 0.004), (r * 0.84, 0.0028), (0, 0.0028)], 'chrome', 36, M)
    k = r / 0.05
    p.aplat(cercle(0, 0, r * 0.83, 36), 'creme', M, 0.0030)
    p.aplat(cercle(0.002 * k, 0.010 * k, 0.017 * k, 24), 'orange', M, 0.0032)
    p.aplat([(-0.034 * k, -0.012 * k), (-0.016 * k, 0.008 * k), (-0.008 * k, 0), (0.004 * k, 0.014 * k), (0.017 * k, 0.001 * k), (0.022 * k, 0.005 * k), (0.035 * k, -0.012 * k), (0.026 * k, -0.028 * k), (-0.026 * k, -0.028 * k)], 'vert', M, 0.0034)


def phare_cuvelage(p, M, r):
    phare(p, M, r, 0.10)


def renforts_capot(p, S):
    """Traverses embouties sous le capot, gâche et butées."""
    def dessous(pts, l, h):
        q, n = ligne(S, pts, (0, 0, -1), 20)
        ruban(p, q - n * (0.012 + h), n, l, h, 'noir', 8)
    for s in (-1, 1):
        dessous([(s * 0.375, 0.87, 0), (s * 0.355, 1.40, 0)], 0.022, 0.008)
        dessous([(s * 0.355, 1.39, 0), (s * 0.03, 0.90, 0)], 0.018, 0.007)
        A = sur(S, (s * 0.33, 0.835, 2), (0, 0, -1), (0, 1, 0))
        p.boite((0, 0, -0.022), (0.05, 0.05, 0.004), 'acier', 0.001, 2, A)
    dessous([(-0.36, 1.415, 0), (0.36, 1.415, 0)], 0.024, 0.008)
    dessous([(-0.37, 0.875, 0), (0.37, 0.875, 0)], 0.022, 0.008)
    A = sur(S, (0, 1.425, 2), (0, 0, -1), (0, 1, 0))
    p.tube([A @ V(q) for q in chemin([(-0.022, 0, -0.024), (-0.022, 0, -0.062), (0.022, 0, -0.062), (0.022, 0, -0.024)], 0.012, 5)], 0.004, 'acier', 8)


def calandre(p, S, b):
    """Ouverture cerclée de chrome, barrettes galbées et fond sombre."""
    for q, n in b:
        c = q.mean(0)
        if 0.5 < c[2] < 0.62 and q[:, 0].max() < 0.36 and np.ptp(q[:, 0]) > 0.5:
            bourrelet(p, (q, n), 0.0095, 'chrome', 0.003, 10, 0.95)
    for k in range(6):
        z = 0.500 + k * 0.0235
        l = 0.325 - 0.034 * abs((z - 0.558) / 0.07) ** 2.5
        q, n = ligne(S, [(-l, 0, z), (l, 0, z)], (0, -1, 0), 26, 3.0)
        ruban(p, q - n * 0.010, n, 0.0042, 0.0085, 'chrome', 8)
    for x in (-0.20, 0.20):
        q, n = ligne(S, [(x, 0, 0.49), (x, 0, 0.628)], (0, -1, 0), 8, 3.0)
        ruban(p, q - n * 0.018, n, 0.004, 0.006, 'noir', 6)
    # grillage : fond maillé, laisse deviner le radiateur
    for k in range(27):
        x = -0.312 + k * 0.024
        q, n = ligne(S, [(x, 0, 0.488), (x, 0, 0.63)], (0, -1, 0), 4, 3.0)
        ruban(p, q - n * 0.026, n, 0.0014, 0.0014, 'noir', 4)
    embleme(p, sur(S, (0, 3, 0.560), (0, -1, 0)) @ T(0, 0, 0.0), 0.034)
    for x in (-0.27, -0.09, 0.09, 0.27):
        for z in (0.306, 0.315, 0.324):
            q, n = ligne(S, [(x - 0.066, 0, z), (x + 0.066, 0, z)], (0, -1, 0), 6, 3.0)
            ruban(p, q - n * 0.010, n, 0.0016, 0.004, 'noir', 4)


def porte_(S, s, porte, v):
    t = 'G' if s < 0 else 'D'
    pivot = (s * 0.690, 0.664, PLANCHER)
    p = Piece('porte' + t, pivot, {'axe': 'Z', 'ouverture': 1.15 * -s})
    b = p.surface(S, porte, 'peinture', 0.024, cible=4600, dos='habitacle', ep=0.022)
    for q, n in b:
        if q[:, 2].min() > 0.85:
            bourrelet(p, (q, n), 0.0090, 'caoutchouc', 0.001, 8, 0.75, rentre=0.001)
            bourrelet(p, (q, n), 0.0032, 'chrome', 0.0075, 6, 0.7, rentre=-0.001)
    verre(p, S, v, -0.006, 400)
    p.M = cote(s)
    # déflecteur : montant et loquet
    q, n = ligne(S, [(0, 0.335, 0.897), (0, 0.315, 1.166)], (-1, 0, 0), 10)
    ruban(p, q - n * 0.001, n, 0.0062, 0.0085, 'chrome', 8)
    ruban(p, q - n * 0.0005 + np.array([0, -0.0095, 0]), n, 0.004, 0.006, 'caoutchouc', 6)
    A = sur(S, (2, 0.365, 0.925), (-1, 0, 0))
    p.boite((0, 0.010, -0.016), (0.010, 0.040, 0.008), 'chrome', 0.003, 2, A)
    # poignée, serrure, baguette, charnières
    A = sur(S, (2, -0.245, 0.800), (-1, 0, 0))
    poignee(p, A @ R(PI, 'Z'), 0.125)
    A = sur(S, (2, -0.262, 0.762), (-1, 0, 0))
    p.tour([(0.0115, 0), (0.0115, 0.003), (0.009, 0.0045), (0, 0.0045)], 'chrome', 20, A)
    p.aplat(rect(-0.0009, -0.005, 0.0009, 0.005), 'noir', A, 0.0047)
    q, n = ligne(S, [(0, 0.648, 0.585), (0, -0.355, 0.585)], (-1, 0, 0), 40)
    ruban(p, q + n * 0.002, n, 0.0075, 0.0050, 'chrome', 8)
    for z in (0.42, 0.74):
        A = sur(S, (2, 0.668, z), (-1, 0, 0))
        for k in (-1, 0, 1):
            p.cyl(A @ V((0, k * 0.017 - 0.0078, 0.004)), A @ V((0, k * 0.017 + 0.0078, 0.004)), 0.0062, 'peinture', 12, 0.001)
    # chant intérieur : serrure
    p.boite((0.645, -0.352, 0.78), (0.030, 0.010, 0.075), 'acier', 0.002, 2)
    p.finir()

    g = Piece('garniture_porte_' + t, pivot, {'axe': 'Z', 'ouverture': 1.15 * -s})
    g.sol = None
    g.M = cote(s)
    c = chemin([(0.630, 0.30), (0.630, 0.80), (0.575, 0.862), (-0.345, 0.862), (-0.300, 0.30)], [0.04, 0.08, 0.05, 0.03, 0.04], 5, True)
    # profil intérieur de la tôle, relevé une fois sur une grille
    f = nappe(S, (-0.36, 0.65), (0.28, 0.88), -0.032)
    g.plaque(c, ep=0.010, mat='habitacle', f=f, sens=-1, b=0.003, u=pas(-0.34, 0.63, 0.12), v=pas(0.30, 0.86, 0.09))
    # panneau tendu à côtes verticales, jonc chromé
    n = 60
    L = [lerp(0.585, -0.285, i / (n * 2)) for i in range(n * 2 + 1)]
    Zs = [0.375, 0.383, 0.45, 0.52, 0.59, 0.612, 0.620]
    P, Tt = [], []
    for y in L:
        for j, z in enumerate(Zs):
            e = 0 if j in (0, len(Zs) - 1) else 1
            r = 0.004 + 0.0055 * abs(math.sin((y - 0.585) / 0.040 * PI)) ** 0.6
            P.append((f(y, z)[0] - (0.0105 + r * e), y, z))
    m = len(Zs)
    for i in range(len(L) - 1):
        for j in range(m - 1):
            a = i * m + j
            Tt += [(a, a + 1, a + m + 1), (a, a + m + 1, a + m)]
    bm = bmesh.new()
    vs = [bm.verts.new(q) for q in P]
    for q in Tt:
        fa = bm.faces.new([vs[i] for i in q])
    bm.normal_update()
    if sum(fa.normal.x for fa in bm.faces) > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    g.ajouter(bm, 'velours', fermer=False)
    for z in (0.372, 0.623):
        g.tube([(f(y, z)[0] - 0.013, y, z) for y in np.linspace(0.590, -0.290, 24)], 0.0045, 'chrome', 8)
    # accoudoir, poignée de tirage, lève-vitre, ouvre-porte, bac
    x0 = f(0.05, 0.68)[0] - 0.010
    solide(g, lambda Q: boite_r(Q, (0, 0, 0), (0.055, 0.30, 0.045), 0.020), (-0.04, -0.17, -0.04), (0.04, 0.17, 0.04), 0.010, 'noir', 700, T(x0 - 0.022, -0.02, 0.672))
    M = repere((f(0.33, 0.70)[0] - 0.011, 0.33, 0.700), (0, -1, 0), (0, 0, 1))
    manivelle(g, M @ R(-0.9, 'Z'))
    M = repere((f(0.20, 0.775)[0] - 0.011, 0.20, 0.775), (0, -1, 0), (0, 0, 1))
    g.tour([(0.024, 0), (0.024, 0.003), (0.016, 0.008), (0, 0.009)], 'chrome', 24, M)
    g.tube([M @ V((0, 0, 0.008)), M @ V((0.04, 0, 0.016)), M @ V((0.082, -0.004, 0.018))], [0.008, 0.006, 0.0045], 'chrome', 10, ey=0.6)
    for y in np.linspace(0.58, -0.28, 7):
        g.tour([(0.006, 0), (0.005, 0.0025), (0, 0.003)], 'chrome', 12, repere((f(y, 0.335)[0] - 0.0105, y, 0.335), (0, -1, 0), (0, 0, 1)))
    g.finir()


# ------------------------------------------------------------------ dessous, baie moteur
def dessous(S):
    p = Piece('plancher')
    p.sol = None
    z = PLANCHER
    # tôle emboutie, tunnel central ; percée au-dessus des passages arrière
    def sol(x, y):
        tun = 0.135 * float(marche(abs(x), 0.150, 0.095)) * float(marche(-y, 0.95, 0.5) * 0.65 + 0.35)
        ass = 0.150 * float(marche(-y, 0.60, 0.68))        # sous la banquette et le coffre
        nerv = 0.006 * max(0, math.cos(y * 2 * PI / 0.11)) ** 4 * (1 if 0.18 < abs(x) < 0.50 and -0.55 < y < 0.45 else 0)
        monte = 0.24 * max(0, (y - 0.52) / 0.24) ** 1.2 if y > 0.52 else 0
        return (x, y, z + max(tun, ass) + nerv + monte)
    p.plaque([(-0.655, -0.655), (0.655, -0.655), (0.655, 0.76), (-0.655, 0.76)], ep=0.003, mat='noir', f=sol, dos=None, u=pas(-0.655, 0.655, 0.066), v=pas(-0.655, 0.76, 0.0276))
    p.plaque([(-0.485, -1.55), (0.485, -1.55), (0.485, -0.655), (-0.485, -0.655)], ep=0.003, mat='habitacle', f=sol, dos='noir', u=pas(-0.485, 0.485, 0.07), v=pas(-1.55, -0.655, 0.09))
    # tapis de sol caoutchouc rainuré
    for s in (-1, 1):
        for k in range(9):
            p.boite((s * 0.325 + (k - 4) * 0.030, 0.28, z + 0.0085), (0.012, 0.36, 0.006), 'caoutchouc', 0, 1)
        p.plaque(rect(s * 0.325 - 0.145, 0.08, s * 0.325 + 0.145, 0.48, 0.03), ep=0.004, mat='caoutchouc', b=0.001, M=T(0, 0, z + 0.0085))
    # passages de roue arrière côté habitacle
    for t, s in COTES:
        p.M = cote(s)
        puits(p, Y_AR, 0.485, 0.690, 'habitacle')
    p.M = Matrix.Identity(4)
    p.finir()

    p = Piece('chassis')
    for t, s in COTES:
        p.M = cote(s)
        for yc in (Y_AV, Y_AR):
            puits(p, yc, 0.490, 0.694, 'noir', dehors=True)
        # longeron, points de levage
        p.boite((0.50, 0.05, 0.232), (0.06, 1.35, 0.055), 'noir', 0.010, 2)
        p.boite((0.40, 1.065, 0.300), (0.055, 0.78, 0.075), 'noir', 0.010, 2)
        for y in (-0.50, 0.55):
            p.boite((0.56, y, 0.215), (0.04, 0.09, 0.02), 'acier', 0.004, 2)
        # train avant : triangle, amortisseur, ressort, moyeu, tambour
        c = (VOIE, Y_AV, R_ROUE)
        p.tube([(0.36, Y_AV + 0.16, 0.245), (0.555, Y_AV, 0.205)], 0.014, 'noir', 10)
        p.tube([(0.36, Y_AV - 0.14, 0.245), (0.555, Y_AV, 0.205)], 0.014, 'noir', 10)
        for y in (Y_AV + 0.16, Y_AV - 0.14):
            p.cyl((0.36, y - 0.03, 0.245), (0.36, y + 0.03, 0.245), 0.022, 'caoutchouc', 14, 0.003)
        p.cyl((0.548, Y_AV, 0.185), (0.548, Y_AV, 0.36), 0.021, 'fonte', 14, 0.003)
        ressort(p, (0.500, Y_AV, 0.36), (0.455, Y_AV, 0.60), 0.052, 0.0065, 6)
        p.cyl((0.525, Y_AV, 0.24), (0.480, Y_AV, 0.47), 0.021, 'noir', 14, 0.002)
        p.cyl((0.480, Y_AV, 0.47), (0.450, Y_AV, 0.63), 0.008, 'chrome', 10)
        p.tour([(0.066, 0), (0.066, 0.012), (0.030, 0.026), (0, 0.028)], 'noir', 24, dans_axe((0.458, Y_AV, 0.588), (0.45, Y_AV, 0.62)))
        tambour(p, (0.612, Y_AV, R_ROUE), 1, 0.098)
        p.tube([(0.10, Y_AV + 0.30, 0.255), (0.52, Y_AV + 0.11, 0.255)], 0.008, 'acier', 8)
        p.ellipsoide((0.525, Y_AV + 0.11, 0.255), (0.018,) * 3, 'acier', 12, 8)
        # train arrière : bras tiré, lames
        p.boite((0.44, Y_AR + 0.20, 0.265), (0.045, 0.42, 0.040), 'noir', 0.008, 2)
        for k in range(4):
            L = 0.40 - k * 0.075
            p.tube([(0.42, Y_AR + L * u, 0.222 - k * 0.0085 + 0.05 * u * u) for u in np.linspace(-1, 1, 7)], 0.0085, 'acier', 6, ey=0.4, haut=(0, 0, 1))
        p.cyl((0.40, Y_AR - 0.07, 0.24), (0.41, Y_AR - 0.13, 0.52), 0.020, 'noir', 14, 0.002)
        tambour(p, (0.612, Y_AR, R_ROUE), 1, 0.098)
        gaine(p, [(0.56, Y_AV - 0.02, 0.33), (0.47, Y_AV - 0.18, 0.40), (0.43, Y_AV - 0.24, 0.42)], 0.0045, 'caoutchouc', 6)
    p.M = Matrix.Identity(4)
    p.cyl((-0.56, Y_AR, R_ROUE), (0.56, Y_AR, R_ROUE), 0.030, 'noir', 18)
    p.ellipsoide((0, Y_AR, R_ROUE), (0.105, 0.11, 0.105), 'fonte', 24, 14)
    p.anneau([(0.100, -0.008), (0.112, -0.008), (0.112, 0.008), (0.100, 0.008)], 'fonte', 28, T(0, Y_AR - 0.01, R_ROUE) @ R(PI / 2, 'X'))
    p.cyl((0, Y_AR + 0.10, 0.285), (0, 0.42, 0.325), 0.021, 'noir', 16)
    p.cyl((-0.12, Y_AV + 0.30, 0.255), (0.12, Y_AV + 0.30, 0.255), 0.020, 'fonte', 14, 0.004)
    p.boite((0, Y_AV + 0.16, 0.190), (0.80, 0.06, 0.045), 'noir', 0.010, 2)
    p.boite((0, Y_AV - 0.20, 0.190), (0.80, 0.055, 0.045), 'noir', 0.010, 2)
    # échappement
    gaine(p, [(0.12, 0.66, 0.255), (0.17, 0.45, 0.235), (0.17, -0.55, 0.230), (0.24, -0.75, 0.235)], 0.019, 'acier', 14, 0.08)
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.16, 0.40, 0.095), 0.045), (-0.1, -0.22, -0.06), (0.1, 0.22, 0.06), 0.012, 'acier', 700, T(0.26, -0.93, 0.225))
    gaine(p, [(0.27, -1.12, 0.225), (0.29, -1.30, 0.235), (0.36, -1.42, 0.245), (0.36, -1.665, 0.238)], 0.017, 'acier', 14, 0.07)
    p.anneau([(0.013, 0), (0.017, 0), (0.0185, 0.05), (0.0145, 0.05)], 'chrome', 20, dans_axe((0.36, -1.64, 0.239), (0.36, -1.70, 0.238)))
    # réservoir
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.44, 0.30, 0.13), 0.035), (-0.24, -0.17, -0.08), (0.24, 0.17, 0.08), 0.014, 'noir', 700, T(-0.17, -1.35, 0.33))
    p.finir()

    # --- baie moteur
    p = Piece('baie_moteur', extras={'axe_capot': 'X'})
    y0 = 0.762
    # tablier embouti
    c = [(-0.60, 0.30), (0.60, 0.30), (0.655, 0.60), (0.600, 0.80), (0.40, 0.838), (-0.40, 0.838), (-0.600, 0.80), (-0.655, 0.60)]
    p.plaque(chemin(c, 0.03, 4, True), ep=0.004, mat='peinture', dos='noir', b=0.001, f=lambda x, z: (x, y0 + 0.012 * float(bosse(x, 0, 0.30) * bosse(z, 0.50, 0.22)), z), u=pas(-0.6, 0.6, 0.05), v=pas(0.30, 0.82, 0.05), sens=-1)
    for x in (-0.44, -0.33, 0.33, 0.44):
        ruban(p, [(x, y0 + 0.002, z) for z in np.linspace(0.36, 0.72, 8)], [(0, 1, 0)] * 8, 0.012, 0.006, 'peinture', 8)
    for t, s in COTES:
        p.M = cote(s)
        # joue d'aile : tôle entre le passage de roue et la gouttière de capot
        p.plaque([(0.77, 0.34), (1.47, 0.34), (1.47, 0.70), (1.20, 0.765), (0.77, 0.805)], ep=0.003, mat='peinture', dos='noir', f=lambda y, z: (0.487 - 0.012 * float(bosse(y, 1.32, 0.12) * bosse(z, 0.56, 0.12)), y, z), sens=-1, u=pas(0.77, 1.47, 0.07), v=pas(0.34, 0.80, 0.06))
        q, n = ligne(S, [(0.448, 0.80, 0), (0.446, 1.2, 0), (0.425, 1.46, 0)], (0, 0, -1), 24)
        ruban(p, q - n * 0.021, n, 0.024, 0.004, 'peinture', 6)
        q2 = q - n * 0.0155 + np.array([0.012, 0, 0]) * -1
        ruban(p, q2, n, 0.0045, 0.0055, 'caoutchouc', 6)
        # charnières de capot
        p.tube(chemin([(0.33, 0.775, 0.79), (0.33, 0.79, 0.822), (0.33, 0.835, 0.836)], 0.02, 4), 0.006, 'acier', 8)
        p.boite((0.33, 0.772, 0.785), (0.045, 0.006, 0.05), 'acier', 0.002, 2)
        rivets(p, [(0.315, 0.775, 0.795), (0.345, 0.775, 0.795), (0.33, 0.775, 0.772)], (0, 1, 0), 0.0055)
        # support de moteur sur longeron
        p.boite((0.355, MOTEUR[1], 0.352), (0.07, 0.09, 0.030), 'noir', 0.006, 2)
    p.M = Matrix.Identity(4)
    # traverse supérieure, gâche
    p.boite((0, 1.492, 0.660), (0.86, 0.035, 0.030), 'peinture', 0.008, 2)
    p.boite((0, 1.485, 0.345), (0.86, 0.045, 0.045), 'peinture', 0.010, 2)
    for s in (-1, 1):
        p.boite((s * 0.36, 1.487, 0.50), (0.05, 0.025, 0.32), 'peinture', 0.007, 2)
    # maître-cylindre, bocal, lave-glace, bobine, relais, faisceau
    x, y, z_ = -0.30, y0, 0.66
    p.cyl((x, y, z_), (x, y + 0.12, z_), 0.019, 'fonte', 20, 0.003)
    p.boite((x, y + 0.006, z_), (0.075, 0.010, 0.055), 'acier', 0.003, 2)
    p.tour([(0.024, 0.016), (0.027, 0.024), (0.027, 0.062), (0.029, 0.063), (0.029, 0.076), (0.024, 0.081), (0, 0.082)], 'creme', 24, T(x, y + 0.06, z_))
    p.tour([(0.030, 0.063), (0.030, 0.076), (0.024, 0.082), (0, 0.083)], 'noir', 24, T(x, y + 0.06, z_))
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.15, 0.075, 0.13), 0.022), (-0.09, -0.05, -0.08), (0.09, 0.05, 0.08), 0.011, 'creme', 700, T(0.38, y0 + 0.62, 0.55))
    p.cyl((0.42, y0 + 0.62, 0.612), (0.42, y0 + 0.62, 0.632), 0.022, 'bleu', 20, 0.003)
    p.boite((-0.12, y0 + 0.018, 0.70), (0.13, 0.030, 0.062), 'noir', 0.006, 2)
    for k in range(6):
        p.boite((-0.165 + k * 0.018, y0 + 0.036, 0.70), (0.010, 0.008, 0.040), ('creme', 'orange', 'bleu')[k % 3], 0.001, 2)
    gaine(p, [(-0.185, y0 + 0.02, 0.70), (-0.40, y0 + 0.02, 0.735), (-0.47, y0 + 0.10, 0.74), (-0.468, 1.30, 0.700), (-0.44, 1.44, 0.62)], 0.0085, 'noir', 8, 0.05)
    gaine(p, [(-0.055, y0 + 0.02, 0.705), (0.20, y0 + 0.018, 0.745), (0.42, y0 + 0.02, 0.735), (0.47, y0 + 0.10, 0.735), (0.468, 1.30, 0.700), (0.44, 1.44, 0.62)], 0.0075, 'noir', 8, 0.05)
    gaine(p, [(x + 0.012, y0 + 0.11, z_ - 0.01), (x - 0.05, y0 + 0.13, 0.56), (-0.45, y0 + 0.13, 0.50), (-0.475, 0.92, 0.42)], 0.0032, 'acier', 6)
    # plaque constructeur
    A = repere((0.12, y0 + 0.0135, 0.70), (-1, 0, 0), (0, 0, 1))
    p.plaque(rect(-0.042, -0.025, 0.042, 0.025, 0.004), ep=0.0015, mat='alu', b=0.0004, M=A @ T(0, 0, 0.004))
    p.texte('ROADER  TYPE M', A @ T(0, 0.011, 0.0042), 0.010, 'noir', 0.0002, 1)
    for z1 in (-0.004, -0.014):
        p.aplat(rect(-0.034, z1 - 0.003, 0.034, z1 + 0.003), 'noir', A, 0.0043)
    # bac à batterie
    p.boite((0.355, 0.875, 0.448), (0.20, 0.155, 0.006), 'noir', 0.002, 2)
    for dy in (-0.075, 0.075):
        p.boite((0.355, 0.875 + dy, 0.460), (0.20, 0.005, 0.03), 'noir', 0.0015, 2)
    p.tube([(0.355, 0.875, 0.445), (0.44, 0.875, 0.40), (0.482, 0.875, 0.40)], 0.010, 'noir', 8)
    p.finir()

    p = Piece('loquet', (0, 1.485, 0.690), {'axe': 'X', 'ouverture': 0.45})
    p.boite((0, 1.485, 0.683), (0.085, 0.042, 0.006), 'acier', 0.002, 2)
    p.plaque(chemin([(-0.012, 0), (0.012, 0), (0.012, 0.030), (0.022, 0.042), (0.004, 0.046), (-0.004, 0.028), (-0.012, 0.024)], 0.004, 3, True), ep=0.006, mat='acier', b=0.001, M=repere((0.003, 1.478, 0.686), (0, 1, 0), (0, 0, 1)))
    p.tube(chemin([(0.006, 1.49, 0.700), (0.05, 1.505, 0.700), (0.085, 1.522, 0.704)], 0.02, 4), 0.0045, 'acier', 8)
    p.ellipsoide((0.088, 1.523, 0.704), (0.012, 0.008, 0.008), 'orange', 12, 8)
    p.finir()

    p = Piece('bequille', (0.385, 1.455, 0.688), {'longueur': 0.66, 'repos': [-1, 0, 0], 'appui_capot': [0.30, 1.30, 0.785]})
    p.tube(chemin([(0.385, 1.44, 0.688), (0.385, 1.462, 0.688), (0.36, 1.462, 0.688), (-0.265, 1.462, 0.688), (-0.275, 1.462, 0.700)], 0.012, 4), 0.0042, 'acier', 8)
    p.finir()


def puits(p, yc, x0, x1, mat, dehors=False):
    """Passage de roue en tôle : demi-cylindre et joue."""
    r = R_ARCHE + 0.012
    a = np.linspace(-0.10, PI + 0.10, 37)
    d = 0.0 if dehors else 0.012
    A = [[V((x, yc + (r + d) * math.cos(t), Z_ARCHE + (r + d) * math.sin(t))) for t in a] for x in (x1 + (0 if dehors else -0.01), (x0 + x1) / 2, x0 + 0.03, x0 + 0.008, x0)]
    A[3] = [q + (V((q.x, yc, Z_ARCHE)) - q).normalized() * 0.006 for q in A[3]]
    A[4] = [q + (V((q.x, yc, Z_ARCHE)) - q).normalized() * 0.030 for q in A[4]]
    bm = bmesh.new()
    G = [[bm.verts.new(q) for q in l] for l in A]
    for u, v in zip(G, G[1:]):
        for i in range(len(u) - 1):
            bm.faces.new((u[i], u[i + 1], v[i + 1], v[i]))
    c = bm.verts.new((x0, yc, Z_ARCHE))
    for i in range(len(a) - 1):
        bm.faces.new((G[-1][i], G[-1][i + 1], c))
    bm.normal_update()
    # dehors : on voit l'intérieur du cylindre (normales vers l'axe) ; dedans : l'inverse
    bm.faces.ensure_lookup_table()
    f = bm.faces[18]
    m = f.calc_center_median()
    vers = f.normal.dot(V((m.x, yc, Z_ARCHE)) - m) > 0
    if vers != dehors:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    p.ajouter(bm, mat, fermer=False)


# ------------------------------------------------------------------ extérieur rapporté
def accastillage(S):
    def tour_nez(z, amax, dec, n, avant=True):
        """Ligne à distance constante du nez ou de la poupe, vue de dessus."""
        a = np.linspace(-amax, amax, n)
        k = 1 if avant else -1
        yc = 0.95 * k
        d = np.stack([np.sin(a), np.cos(a) * k, np.zeros(n)], 1)
        P, N = S.rayon(np.array([0, yc, z]) + d * 1.6, -d, 1.6)
        N[:, 2] = 0
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        Q = P + N * dec
        # lisse la courbe : un pare-chocs est une barre, pas un moulage de la tôle
        for _ in range(8):
            Q[1:-1] = (Q[:-2] + Q[2:] + 2 * Q[1:-1]) / 4
        return Q, N
    for nom, avant, z in (('pareChocs', True, 0.402), ('pareChocs_arriere', False, 0.415)):
        p = Piece(nom)
        Q, N = tour_nez(z, 0.90, 0.052, 56, avant)
        # profil de lame : tôle galbée, creuse derrière
        prof = [(-0.046, -0.010), (-0.044, 0.000), (-0.034, 0.010), (-0.014, 0.0165), (0.0, 0.0175), (0.014, 0.0165), (0.034, 0.010), (0.044, 0.000), (0.046, -0.010), (0.040, -0.006), (0.030, 0.004), (0.0, 0.011), (-0.030, 0.004), (-0.040, -0.006)]
        L = []
        m = len(Q)
        for i in range(m):
            k = min(1.0, 0.42 + 0.58 * math.sin(min(1, min(i, m - 1 - i) / 5) * PI / 2))
            L.append([V(Q[i]) + V((0, 0, a * k)) + V(N[i]) * b for a, b in prof])
        p.loft(L, 'chrome')
        k = 1 if avant else -1
        for s in (-1, 1):
            i = int(np.argmin(np.abs(Q[:, 0] - s * 0.265)))
            q, n = V(Q[i]), V(N[i])
            A = Matrix((V((0, 0, 1)).cross(n), V((0, 0, 1)), n)).transposed().to_4x4()
            A.translation = q + n * 0.012
            solide(p, lambda P: inter((np.hypot(P[:, 0] / 0.021, P[:, 2] / 0.030) * 0.021 - 0.021, np.abs(P[:, 1]) - 0.072 + 0.0 * P[:, 0]), 0.018), (-0.03, -0.085, -0.04), (0.03, 0.085, 0.04), 0.006, 'chrome', 900, A)
            p.boite((s * 0.40, k * 1.50, z), (0.035, 0.16, 0.05), 'noir', 0.006, 2)
        if avant:
            y = float(Q[m // 2][1]) + 0.022
            plaque_immat(p, repere((0, y, z - 0.012), (-1, 0, 0), (0, 0.02, 1)), 'RIVES 24', 0.40, 0.085)
        p.finir()
    # plaque arrière sur le hayon : pièce à part, elle suit le hayon
    p = Piece('plaque', extras={'suit': 'hayon'})
    A = sur(S, (0, -3, 0.690), (0, 1, 0))
    plaque_immat(p, A @ T(0, 0, 0.006), 'RIVES 24', 0.40, 0.09)
    p.finir()

    p = Piece('feux_arriere')
    for t, s in COTES:
        p.M = cote(s)
        o = lambda z: sur(S, (0.598, -3, z), (0.0, 1, 0))
        A = sur(S, (0.592, -3, 0.655), (0, 1, 0))
        n = (A.to_3x3() @ V((0, 0, 1)) + V((0, -0.35, 0))).normalized()
        B = Matrix((V((0, 0, 1)).cross(n).normalized(), n.cross(V((0, 0, 1)).cross(n)).normalized(), n)).transposed().to_4x4()
        B.translation = A.translation
        # platine ovale chromée, trois feux
        ov = rect(-0.043, -0.116, 0.043, 0.116, 0.0428, 10)
        p.loft([[V((a * k, b * (1 - (1 - k) * 0.4), w)) for a, b in ov] for k, w in ((1.03, -0.045), (1.03, 0.008), (0.99, 0.014), (0.93, 0.016), (0.86, 0.013))], 'chrome', M=B)
        for dz, r, m in ((0.070, 0.031, 'feu_orange'), (0.0, 0.033, 'feu_rouge'), (-0.071, 0.030, 'recul')):
            feu_rond(p, B @ T(0, dz, 0.011), r, m, 28)
    p.finir()

    retro_rond('retro_G', S.rayon((-2, 0.545, 0.862), (1, 0, 0))[0][0], (-0.6, 0, 0.8), (-0.782, 0.50, 0.985), 0.058, OEIL, ry=0.052)
    retro_rond('retro_D', S.rayon((2, 0.545, 0.862), (-1, 0, 0))[0][0], (0.6, 0, 0.8), (0.782, 0.50, 0.985), 0.058, OEIL, ry=0.052)

    p = Piece('essuie_glaces')
    for x in (-0.30, 0.10):
        A = sur(S, (x, 0.770, 2), (0, 0, -1), (0, 1, 0))
        n = V((0, 0.753, 0.657))
        B = Matrix((V((1, 0, 0)), n.cross(V((1, 0, 0))), n)).transposed().to_4x4()
        B.translation = A.translation
        essuie(p, S, B, 0.32, 0.27, (0.30, 0.10))
    p.finir()

    p = Piece('galerie')
    # deux barres sur la gouttière, claies en long
    for y in (0.10, -0.40, -0.88):
        z = float(PAVILLON(y)) + 0.075
        X = float(S.rayon((2, y, GOUTTIERE), (-1, 0, 0))[0][0][0]) + 0.012
        p.tube(chemin([(-X, y, GOUTTIERE + 0.006), (-X + 0.012, y, z), (X - 0.012, y, z), (X, y, GOUTTIERE + 0.006)], 0.045, 6), 0.0115, 'chrome', 12)
        for s in (-1, 1):
            p.boite((s * X, y, GOUTTIERE + 0.004), (0.020, 0.050, 0.030), 'acier', 0.004, 2)
            p.cyl((s * (X + 0.004), y, GOUTTIERE + 0.004), (s * (X + 0.026), y, GOUTTIERE + 0.004), 0.009, 'noir', 12, 0.002)
    for x in np.linspace(-0.44, 0.44, 7):
        z0 = lambda y: float(PAVILLON(y)) + 0.095
        p.tube([(x, y, z0(y)) for y in np.linspace(0.18, -0.96, 9)], 0.0135, 'bois_clair', 6, ey=0.55, haut=(0, 0, 1))
    zz = 0.19
    cad = [(x, y, float(PAVILLON(y)) + 0.150) for x, y in reech(rect(-0.50, -0.98, 0.50, 0.20, 0.07, 6), 60)]
    p.tube(cad, 0.009, 'chrome', 10, ferme=True)
    for x in (-0.50, 0.50):
        for y in (0.10, -0.40, -0.88):
            p.tube([(x * 0.985, y, float(PAVILLON(y)) + 0.075), (x, y, float(PAVILLON(y)) + 0.150)], 0.007, 'chrome', 8)
    p.finir()


# ------------------------------------------------------------------ habitacle
def habitacle(S):
    p = Piece('tableau_de_bord', extras={'place_sherlock': [0.24, 0.50, 0.905], 'place_canard': [0.24, 0.50, 0.905]})
    p.sol = None
    # planche en tôle peinte galbée, casquette rembourrée, tablette dessous
    def bord(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        w = 0.622 - 0.35 * np.clip(z - 0.86, 0, 1)
        creux = 0.030 * bosse(z, 0.775, 0.075)
        return inter((np.abs(x) - w, baie_av(np.abs(x), y, z) + 0.040, z - 0.878 + 0.02 * (y - 0.42) - 0.012 * marche(y, 0.45, 0.62), 0.688 - z, y - 0.70, 0.395 + creux + 0.10 * (x / 0.62) ** 4 * 0.3 - y), 0.030)
    solide(p, bord, (-0.66, 0.36, 0.66), (0.66, 0.73, 0.92), 0.0145, 'habitacle', 3200)
    def casquette(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        return inter((np.abs(x) - 0.612, baie_av(np.abs(x), y, z) + 0.034, z - 0.893 - 0.010 * marche(y, 0.40, 0.60), 0.868 - z, y - 0.69, 0.372 + 0.02 * (x / 0.6) ** 2 - y), 0.012)
    solide(p, casquette, (-0.65, 0.34, 0.85), (0.65, 0.72, 0.92), 0.0105, 'noir', 1500)
    p.tube([(x, 0.3715 + 0.02 * (x / 0.6) ** 2 - 0.0005, 0.866) for x in np.linspace(-0.60, 0.60, 20)], 0.0042, 'chrome', 8)
    # combiné d'instruments : coque ovale tournée vers le conducteur
    def combine(P):
        x, y, z = P[:, 0] + SIEGE_X, P[:, 1], P[:, 2]
        cy = y - 0.30 * (z - 0.83)
        return inter((np.hypot(x / 0.200, (z - 0.826) / 0.090) * 0.090 - 0.090, baie_av(np.abs(P[:, 0]), y, z) + 0.05, 0.352 - cy, cy - 0.62), 0.014)
    solide(p, combine, (-SIEGE_X - 0.24, 0.29, 0.70), (-SIEGE_X + 0.24, 0.70, 0.95), 0.0095, 'noir', 2000)
    I = 0.29
    A = PENCHE((-SIEGE_X, 0.350, 0.826), I)
    p.plaque(cercle(0, 0, 0.187, 64, ry=0.080), ep=0.004, mat='alu', b=0.001, M=A @ T(0, 0, 0.0035))
    p.anneau([(0.98, 0.0), (1.02, 0.0), (1.02, 0.007), (1.0, 0.009), (0.98, 0.006)], 'chrome', 64, A @ Matrix.Diagonal((0.188, 0.081, 1, 1)))
    # témoins
    for x, m in ((-0.052, 'feu_rouge'), (0.052, 'feu_orange')):
        p.tour([(0.0055, 0), (0.0055, 0.003), (0.004, 0.005), (0, 0.0055)], m, 14, A @ T(x * 1.55, -0.055, 0.0035))
    # commandes au centre : tirettes, chauffage, autoradio, cendrier
    fy = lambda z: 0.395 + 0.030 * float(bosse(z, 0.775, 0.075))
    M = face_conducteur((0.075, fy(0.80) - 0.001, 0.800))
    p.plaque(rect(-0.102, -0.034, 0.102, 0.034, 0.008, 4), ep=0.010, mat='alu', b=0.0015, M=M @ T(0, 0, 0.004))
    p.plaque(rect(-0.062, -0.014, 0.062, 0.018, 0.003), ep=0.003, mat='noir', b=0.001, M=M @ T(0, 0, 0.0065))
    for k in range(12):
        p.aplat(rect(-0.054 + k * 0.0098 - 0.0004, 0.002, -0.054 + k * 0.0098 + 0.0004, 0.010 if k % 3 == 0 else 0.007), 'creme', M, 0.0068)
    p.aplat(rect(0.012, -0.010, 0.0135, 0.015), 'orange', M, 0.0071)
    for x in (-0.082, 0.082):
        bouton(p, M @ T(x, 0, 0.004), 0.0125)
    for k in range(5):
        p.boite((-0.044 + k * 0.022, -0.024, 0.007), (0.017, 0.009, 0.009), 'creme', 0.002, 2, M)
    for k, (x, m) in enumerate(((0.225, 'noir'), (0.265, 'noir'), (0.305, 'creme'))):
        bouton(p, face_conducteur((x, fy(0.800), 0.800)), 0.0115, m)
    # boîte à gants : porte galbée, serrure, écusson
    M = face_conducteur((0.462, 0.0, 0.778))
    p.plaque(rect(-0.118, -0.052, 0.118, 0.052, 0.014, 5), ep=0.010, mat='habitacle', f=lambda x, z: (0.462 + x, fy(0.778 + z) - 0.003, 0.778 + z), sens=1, b=0.0025, seg=2, u=pas(-0.118, 0.118, 0.05), v=pas(-0.052, 0.052, 0.013))
    p.cyl((0.462, fy(0.815) + 0.0, 0.812), (0.462, fy(0.815) - 0.012, 0.812), 0.009, 'chrome', 20, 0.002)
    p.texte('ROADER', T(0.462, fy(0.765) - 0.0045, 0.765) @ face_conducteur((0, 0, 0)), 0.026, 'chrome', 0.0012, 3)
    # bouches d'aération latérales
    for s in (-1, 1):
        x = s * 0.575
        M = face_conducteur((x, 0.392, 0.835))
        p.anneau([(0.020, 0.0), (0.0265, 0.0), (0.0265, 0.006), (0.022, 0.008)], 'chrome', 28, M)
        for k in range(5):
            h = -0.014 + k * 0.007
            l = math.sqrt(0.020 ** 2 - h * h)
            p.boite((0, h, 0.002), (2 * l, 0.0012, 0.010), 'noir', 0, M=M @ R(0.0, 'X'))
        p.tour([(0.021, -0.012), (0, -0.012)], 'noir', 20, M)
    # tablette vide-poches et bord roulé
    p.plaque([(-0.60, 0.40), (0.60, 0.40), (0.60, 0.72), (-0.60, 0.72)], ep=0.005, mat='habitacle', b=0.001, M=T(0, 0, 0.612))
    p.tube([(x, 0.40, 0.619) for x in np.linspace(-0.60, 0.60, 12)], 0.011, 'noir', 10)
    for s in (-1, 1):
        p.boite((s * 0.602, 0.55, 0.65), (0.008, 0.30, 0.09), 'habitacle', 0.003, 2)
    colonne(p, CV, INCL, 0.40)
    p.finir()

    d = V((0, math.cos(I) * 0, 0))
    F = lambda x, w=0.0045: tuple(A @ V((x, 0.004, w)))
    cadran('cadran_vitesse', F(0.0), 0.064, 140, I)
    cadran('cadran_tours', F(-0.118), 0.046, 60, I, rouge=50, unite='tr/min', gros=10, fin=2)
    cadran('cadran_jauges', F(0.118), 0.046, 0, I, jauges=True)
    aiguille(0.050)
    volant(CV, 0.180, INCL, 3, 'noir', 'plastique', 0.0115)
    pare = (0.0, 0.405, 1.255)
    retro_interieur((0.0, 0.330, 1.190), pare, OEIL, 0.195, 0.052)

    siege('siege_av', (-SIEGE_X, SIEGE_Y, PLANCHER), 0.46, 0.45, 0.47, 0.165)

    p = Piece('banquette_ar', (0, -0.90, 0.41))
    p.sol = None
    A = T(0, -0.86, 0.470) @ R(0.10, 'X')
    coussin(p, (0, 0, 0), (0.93, 0.42, 0.12), 'velours', A, cible=3600, h=0.0125)
    D = T(0, -1.055, 0.50) @ R(PI / 2 + 0.26, 'X') @ T(0, 0.21, 0) @ R(PI, 'Y')
    coussin(p, (0, 0, 0), (0.93, 0.42, 0.10), 'velours', D, cible=3600, h=0.0125)
    p.boite((0, 0, -0.058), (0.92, 0.41, 0.012), 'noir', 0.004, 2, D)
    p.finir()

    levier('levier', (0.0, 0.10, PLANCHER + 0.140), 0.30, 0.06)
    p = Piece('commandes')
    p.sol = None
    pedales(p, (-0.40, -0.315, -0.225), 0.50, PLANCHER + 0.02)
    # frein à main entre les sièges, plafonnier, pare-soleil, poignées de maintien
    x, y, z = 0.0, -0.20, PLANCHER + 0.135
    p.boite((x, y, z + 0.005), (0.055, 0.14, 0.012), 'noir', 0.004, 2)
    p.tube([(x, y + 0.03, z + 0.012), (x, y - 0.05, z + 0.055), (x, y - 0.13, z + 0.085)], [0.009, 0.0085, 0.0085], 'chrome', 10)
    p.tube([(x, y - 0.12, z + 0.081), (x, y - 0.22, z + 0.118)], [0.0135, 0.0145], 'noir', 12)
    p.cyl((x, y - 0.22, z + 0.118), (x, y - 0.232, z + 0.1225), 0.007, 'chrome', 12)
    zt = lambda y: float(PAVILLON(y)) - 0.030
    pare_soleils(p, 0.285, 0.275, 1.268, 0.36, champ=champ)
    p.boite((0, -0.10, 1.352), (0.11, 0.06, 0.018), 'creme', 0.006, 3)
    p.boite((0, -0.10, 1.342), (0.08, 0.042, 0.010), 'optique', 0.004, 2)
    # levier de ceinture : enrouleur et sangle le long du montant
    for t, s in COTES:
        p.M = cote(s)
        ruban(p, [(0.600, -0.395, 0.34), (0.622, -0.39, 0.62), (0.606, -0.385, 0.90), (0.532, -0.375, 1.20)], [(-1, 0, 0.1)] * 4, 0.022, 0.0009, 'noir', 6)
        p.boite((0.590, -0.395, 0.330), (0.04, 0.06, 0.07), 'noir', 0.008, 2)
        p.tour([(0.014, 0), (0.014, 0.006), (0, 0.008)], 'chrome', 16, repere((0.535, -0.375, 1.205), (0, -1, 0), (0, 0, 1)))
    p.finir()


def ancres():
    A = Ancres.poser
    for n, x, y in (('AVG', -1, Y_AV), ('AVD', 1, Y_AV), ('ARG', -1, Y_AR), ('ARD', 1, Y_AR)):
        A('roue_' + n, (x * VOIE, y, R_ROUE), (x, 0, 0), rayon=R_ROUE, rayon_max=0.31, entraxe=4, directrice=n[1] == 'V')
    A('moteur', MOTEUR, (0, 1, 0), baie=1, volume=[0.72, 0.62, 0.445])
    A('support_moteur_G', (-0.355, MOTEUR[1], 0.367))
    A('support_moteur_D', (0.355, MOTEUR[1], 0.367))
    A('boite', (0, 0.83, 0.36), (0, -1, 0))
    A('radiateur', (0, 1.475, 0.465), (0, 1, 0), baie=1)
    A('moteur_rehausse', REHAUSSE, (0, 1, 0))
    A('batterie_deportee', (0.30, -1.30, PLANCHER + 0.160))
    A('batterie', (0.355, 0.875, 0.451))
    A('echappement', (0.12, 0.66, 0.255), (0, -1, 0))
    A('siege_conducteur', (-SIEGE_X, SIEGE_Y, PLANCHER), assise=0.505)
    A('siege_passager', (SIEGE_X, SIEGE_Y, PLANCHER), assise=0.505)
    A('siege_arriere_G', (-0.23, -0.86, 0.41), assise=0.53)
    A('siege_arriere_D', (0.23, -0.86, 0.41), assise=0.53)
    A('oeil', OEIL, (0, 1, 0))
    A('volant', CV, (0, 1, 0), inclinaison=INCL)
    A('porte_G', (-0.690, 0.664, PLANCHER), (0, 0, 1))
    A('porte_D', (0.690, 0.664, PLANCHER), (0, 0, 1))
    A('capot', (0, 0.818, 0.862), (1, 0, 0), ouverture=1.05)
    A('loquet_capot', (0, 1.485, 0.690))
    A('hayon', (0, -1.13, 1.243), (1, 0, 0))
    A('attelage_arriere', (0, -1.70, 0.40), (0, -1, 0))
    A('attelage_avant', (0, 1.66, 0.36), (0, 1, 0))
    A('galerie', (0, -0.38, 1.47), charge=50)
    A('phare_G', (-PHARE[0], PHARE[1], PHARE[2]), (0, 1, 0))
    A('phare_D', PHARE, (0, 1, 0))
    A('feu_G', (-0.592, -1.60, 0.655), (0, -1, 0))
    A('feu_D', (0.592, -1.60, 0.655), (0, -1, 0))


if __name__ == '__main__' and 'forme' not in sys.argv:
    vider()
    chrono('')
    S = carrosserie()
    chrono('carrosserie')
    dessous(S)
    chrono('dessous')
    accastillage(S)
    chrono('accastillage')
    habitacle(S)
    chrono('habitacle')
    ancres()
    exporter('mini', 'Petite citadine ancienne', {'genre': 'carrosserie', 'chassis': 'mini', 'longueur': 3.36, 'largeur': 1.46, 'hauteur': 1.40, 'empattement': 2.08},
             absents_loin=('retro_central', 'retro_central_glace', 'aiguille', 'commandes', 'levier', 'baie_moteur', 'loquet', 'bequille', 'cadran_tours', 'cadran_jauges', 'cadran_vitesse', 'retro_G_glace', 'retro_D_glace'),
             libres=('capot', 'porteG', 'porteD', 'garniture_porte_G', 'garniture_porte_D', 'hayon', 'galerie', 'volant', 'aiguille', 'siege_av', 'levier', 'plaque'))

    # --- capots d'adaptation, chargés seulement quand le montage le demande
    vider()

    def capot_autre(nom, champ_, gonfle, trou=None, extras=None):
        S2 = Surface(champ_, (-0.52, 0.72, 0.55), (0.52, 1.62, 0.95 + gonfle), 0.0125)
        c, _ = S2.couper((S2.V, S2.F), zone_dessus(C_CAPOT, 0.55), 0.0085)
        p = Piece(nom, (0, 0.818, 0.862), {'axe': 'X', 'ouverture': 1.05, **(extras or {})})
        if trou:
            _, c = S2.couper(c, zone_dessus(trou, 0.55))
        b = p.surface(S2, c, 'peinture', 0.014, cible=4200, dos='noir', ep=0.012)
        return S2, p, b

    B = lambda P: ellipsoide(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1), (0, 1.11, 0.765), (0.285, 0.310, 0.245))
    S2, p, b = capot_autre('capot_bombe', lambda P: union(champ(P), B(P), 0.055), 0.12, extras={'cache_moteur': True, 'degagement_ajoute': 0.19})
    for s in (-1, 1):           # ouïes sur les flancs du bossage
        for k in range(5):
            A = sur(S2, (s * 1.2, 1.04 + k * 0.034, 0.895), (-s, 0, 0))
            p.boite((0, 0, 0.001), (0.013, 0.050, 0.006), 'noir', 0.0025, 2, A)
    embleme(p, sur(S2, (0, 1.497, 2), (0, 0, -1), (0, 1, 0)) @ T(0, 0, 0.002), 0.024)
    p.finir()

    # échancrure ouverte vers l'avant : un moteur de baie 3 dépasse du nez
    C_TROU = chemin([(-0.300, 0.868), (0.300, 0.868), (0.300, 1.70), (-0.300, 1.70)], 0.055, 8, True)
    S2, p, b = capot_autre('capot_decoupe', champ, 0.0, C_TROU, {'cache_moteur': False})
    # jonc de caoutchouc et rivets : coupé à la disqueuse, fini proprement
    trace = [(x, y, 0) for x, y in chemin([(-0.300, 1.478), (-0.300, 0.868), (0.300, 0.868), (0.300, 1.478)], 0.055, 8)]
    q, n = ligne(S2, trace, (0, 0, -1), 90)
    ruban(p, q - n * 0.001, n, 0.0075, 0.0075, 'caoutchouc', 8)
    q, n = ligne(S2, [(x * 1.075, 0.868 + (y - 0.868) - (0.022 if y < 0.92 else 0), 0) for x, y, _ in trace], (0, 0, -1), 34)
    for k in range(34):
        rivets(p, [q[k]], n[k], 0.0055)
    p.finir()
    exporter('mini_capots', 'Capots d’adaptation de la citadine', {'genre': 'capots', 'pour': 'mini', 'regle': 'capot_bombe si adaptations().capot = 1, capot_decoupe si 2 ; remplace la pièce capot'}, niveaux=((0.3, 90), (0.08, 24)))


if __name__ == '__main__' and 'forme' in sys.argv:
    vider()
    S = Surface(champ, (-0.86, -1.80, 0.12), (0.86, 1.76, 1.48), 0.02)
    p = Piece('forme')
    M = (S.V, S.F)
    p.surface(S, M, 'peinture', cible=60000)
    p.finir()
    import studio
    studio.habiller(1.0, {'peinture': '#2c6b78'})
    studio.decor()
    d = os.path.join(os.path.abspath(os.environ.get('ROADER_TRAVAIL', 'travail')), 'garage', '')
    os.makedirs(d, exist_ok=True)
    studio.camera((-3.4, 4.0, 1.5), (0, 0.05, 0.62), 26, d + 'forme_av.png', 900, 560, 24)
    studio.camera((3.4, -4.0, 1.5), (0, -0.05, 0.62), 26, d + 'forme_ar.png', 900, 560, 24)
    studio.camera((-9, 0, 0.9), (0, 0, 0.68), 11.5, d + 'forme_profil.png', 1000, 460, 24)
    studio.camera((0, 9, 0.9), (0, 0, 0.68), 11.5, d + 'forme_face.png', 500, 460, 24)
