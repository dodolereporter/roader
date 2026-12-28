"""Utilitaire de ROADER : toutes les pièces de vehicules.glb.

Usage : blender -b -P assets/blender/vehicules.py
Cotes de layoutOf(defaultSpec('utilitaire')) : 4,30 x 1,76 x 2,08 m, plancher à 0,50 m.
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *  # noqa: E402,F403
import commun  # noqa: E402

LEN, WID, HEI, RR = 4.30, 1.76, 2.08, 0.36
PLANCHER = 0.50
Y_AV, Y_AR, X_ROUE = 1.37, -1.081, 0.782           # essieux
X_SIEGE, Y_SIEGE, Z_SIEGE = 0.4136, 0.17, 0.82     # assise conducteur (x négatif)
Y_FACE, Y_DOS = 2.04, -2.055                       # tôles avant et arrière
CEINTURE = 1.24
VOLANT = V((-X_SIEGE, 0.62, 1.20))
R_VOLANT, INCL = 0.19, 0.5
CHARNIERE = (0.862, 0.866, PLANCHER)
MIROIR = Matrix.Diagonal((-1, 1, 1, 1))
COTES = (('G', -1), ('D', 1))


def cote(s):
    """Transformation du flanc droit vers le côté voulu."""
    return MIROIR if s < 0 else Matrix.Identity(4)


# ------------------------------------------------------------------ surfaces de carrosserie
FLANC = [(0.40, 0.846), (0.55, 0.862), (0.80, 0.875), (0.99, 0.878), (1.10, 0.870), (CEINTURE, 0.856), (1.80, 0.776), (2.1, 0.735)]


def flanc_x(y, z):
    x = interp(FLANC, z)
    if y > 1.0:
        x *= 1 - 0.045 * ((y - 1.0) / 1.04) ** 2
    for d in ((y - 1.965) / 0.08, (dos_y(z) + 0.07 - y) / 0.075):
        if d > 0:
            x -= 0.06 * (1 - math.sqrt(max(0.0, 1 - min(d, 1) ** 2)))
    return x


def S_flanc(y, z):
    return (flanc_x(y, z), y, z)


def capot_z(y):
    t = (y - 1.0) / 1.04
    return 1.215 - 0.045 * t - 0.075 * t * t


R_AILE = 0.05


def S_aile(y, v):
    """Aile avant développée : flanc, arrondi, puis dessus vers le capot."""
    H = capot_z(y)
    x0 = flanc_x(y, min(v, H - R_AILE))
    if v <= 0.9:
        return (x0, y, v)
    if v <= 1.10:
        return (x0, y, lerp(0.9, H - R_AILE, (v - 0.9) / 0.2))
    a = (v - 1.10) / R_AILE
    if a <= PI / 2:
        return (x0 - R_AILE * (1 - math.cos(a)), y, H - R_AILE + R_AILE * math.sin(a))
    return (x0 - R_AILE - (v - 1.10 - R_AILE * PI / 2), y, H)


def S_capot(x, y):
    H = capot_z(y) + 0.022 * (1 - (x / 0.62) ** 2)
    t = borne((0.47 - abs(x)) / 0.05)
    bord = borne((y - 1.03) / 0.05) * borne((2.0 - y) / 0.05)
    return (x, y, H + 0.016 * t * t * (3 - 2 * t) * bord)


BAIE_L = 0.618


def S_baie(x, v):
    """Plan du pare-brise : v = 0 à la base, BAIE_L en haut."""
    t = v / BAIE_L
    return (x, lerp(1.015, 0.765, t) - 0.05 * (x / 0.8) ** 2, lerp(1.235, 1.80, t))


def dos_y(z):
    return interp([(0.4, Y_DOS), (CEINTURE, Y_DOS), (1.80, -2.02)], z)


def S_dos(x, z):
    return (x, dos_y(z), z)


def arche(yc, pied=0.50):
    """Découpe de passage de roue, trapèze adouci, de l'avant vers l'arrière."""
    p = [(0.455, pied), (0.40, 0.67), (0.25, 0.835), (-0.25, 0.835), (-0.40, 0.67), (-0.455, pied)]
    return [(yc + a, b) for a, b in chemin(p, [0, 0.07, 0.10, 0.10, 0.07, 0], 4)]


def joint(p, poly, f, r=0.007, mat='caoutchouc', seg=5, dec=0.0, sens=1):
    """Joint le long d'un contour posé sur une surface f."""
    pts = []
    for a, b in poly:
        e = 1e-4
        n = (V(f(a + e, b)) - V(f(a - e, b))).cross(V(f(a, b + e)) - V(f(a, b - e))).normalized() * sens
        pts.append(V(f(a, b)) + n * dec)
    p.tube(pts, r, mat, seg, ferme=True)


GY = pas(-2.05, 2.05, 0.41)
GCOIN = [1.985, 2.005, 2.022, -1.985, -2.005, -2.025]
GZ = [0.55, 0.68, 0.80, 0.90, 0.99, 1.10, CEINTURE, 1.5]
FENETRE_AR = rect(-0.95, 1.305, -0.24, 1.715, 0.05)
FENETRE_PORTE = chemin([(0.785, 1.275), (0.592, 1.735), (-0.045, 1.735), (-0.045, 1.275)], 0.04, 4, True)
LUNETTE = rect(-0.60, 1.30, 0.60, 1.71, 0.06)


# ------------------------------------------------------------------ carrosserie
def caisse():
    p = Piece('caisse')
    for _, s in COTES:
        p.M = cote(s)
        flanc = [(-2.043, 0.50)] + arche(Y_AR)[::-1] + [(-0.112, 0.50), (-0.112, 1.80), (-2.008, 1.80), (-2.043, CEINTURE)]
        p.plaque(flanc, [FENETRE_AR], 0.028, 'peinture', S_flanc, dos='habitacle_clair', b=0.005, u=GY + GCOIN, v=GZ)
        joint(p, FENETRE_AR, S_flanc, 0.010, dec=0.002)
        p.tube([S_flanc(-0.60, 1.315), S_flanc(-0.60, 1.705)], 0.008, 'noir', 6)
        # montant de pare-brise
        p.plaque([(0.876, 1.205), (0.990, 1.205), (0.727, 1.80), (0.612, 1.80)], ep=0.045, mat='peinture', f=S_flanc, dos='habitacle', b=0.006, v=[CEINTURE, 1.4, 1.6])
        # rail de toit et bas de caisse
        p.boite((0.752, -0.64, 1.80), (0.05, 2.70, 0.03), 'habitacle_clair', 0.006)
        p.boite((0.722, -0.64, 1.783), (0.040, 2.68, 0.046), 'habitacle_clair', 0.010)     # feuillure : cache le jour au-dessus des portes
        p.boite((0.828, 0.39, 0.466), (0.05, 1.03, 0.062), 'noir', 0.012)
        p.boite((0.828, -0.365, 0.466), (0.05, 0.48, 0.062), 'noir', 0.012)
        p.boite((0.80, -1.80, 0.466), (0.05, 0.46, 0.062), 'noir', 0.012)
        # montant central côté habitacle
        p.plaque(rect(-0.195, 0.51, -0.116, 1.79), ep=0.022, mat='habitacle_clair', f=lambda y, z: (flanc_x(y, z) - 0.028, y, z), sens=-1, b=0.006, v=[0.8, 1.1, CEINTURE])
        # ouïes d'aération, trappe à carburant
        for k in range(5):
            y = -1.22 - k * 0.045
            p.boite((flanc_x(y, 1.52), y, 1.52), (0.012, 0.028, 0.15), 'noir', 0.004)
        if s > 0:
            M = face_droite((flanc_x(-1.78, 0.98), -1.78, 0.98))
            p.plaque(rect(-0.075, -0.075, 0.075, 0.075, 0.018), ep=0.006, mat='peinture', b=0.002, M=M @ Matrix.Translation((0, 0, 0.005)))
            p.cyl((0.878, -1.735, 0.98), (0.888, -1.735, 0.98), 0.011, 'acier', 12, 0.002)
        # moulure basse
        for a, b in ((-0.12, -0.60), (-1.56, -1.98)):
            p.tube([S_flanc(lerp(a, b, i / 2), 0.62) for i in range(3)], 0.011, 'noir', 5, ey=0.8)
    p.M = Matrix.Identity(4)
    # face arrière
    demi = [(flanc_x(dos_y(z) + 0.012, z) - 0.002, z) for z in (0.50, 0.80, 0.99, 1.10, CEINTURE, 1.80)]
    p.plaque([(-x, z) for x, z in demi[::-1]] + demi, [LUNETTE], 0.028, 'peinture', S_dos, dos='habitacle_clair', b=0.007, seg=2, v=[0.8, 0.99, 1.10, CEINTURE], u=[-0.4, 0, 0.4])
    joint(p, LUNETTE, S_dos, 0.010, dec=0.002)
    # hayon : rainure, charnières, poignée, éclairage de plaque
    contour_h = chemin([(-0.70, 0.60), (0.70, 0.60), (0.70, CEINTURE), (0.655, 1.765), (-0.655, 1.765), (-0.70, CEINTURE)], 0.03, 3, True)
    joint(p, contour_h, S_dos, 0.0045, 'noir', 4)
    for x in (-0.42, 0.42):
        p.boite((x, dos_y(1.77) - 0.008, 1.77), (0.10, 0.022, 0.035), 'acier', 0.006)
    p.boite((0, Y_DOS - 0.018, 1.02), (0.17, 0.022, 0.026), 'chrome', 0.008)
    for x in (-0.07, 0.07):
        p.cyl((x, Y_DOS + 0.002, 1.02), (x, Y_DOS - 0.02, 1.02), 0.014, 'chrome', 12, 0.003)
    # baie de pare-brise, auvent, traverse haute
    trap = [(-0.80, 0.0), (0.80, 0.0), (0.765, 0.30), (0.725, BAIE_L), (-0.725, BAIE_L), (-0.765, 0.30)]
    trou = chemin([(-0.765, 0.030), (0.765, 0.030), (0.703, 0.572), (-0.703, 0.572)], 0.05, 5, True)
    p.plaque(trap, [trou], 0.030, 'peinture', S_baie, dos='habitacle', b=0.005, u=pas(-0.8, 0.8, 0.16), sens=-1)
    joint(p, trou, S_baie, 0.013, dec=0.0, sens=-1)
    p.plaque([(-0.80, 0.93), (0.80, 0.93), (0.80, 0.99), (0.5, 1.026), (-0.5, 1.026), (-0.80, 0.99)], ep=0.03, mat='peinture', b=0.006, M=Matrix.Translation((0, 0, 1.232)))
    for s in (-1, 1):
        for k in range(9):
            p.boite((s * (0.16 + k * 0.035), 1.008, 1.231), (0.018, 0.024, 0.006), 'noir', 0.002, 1)
    p.boite((0, 0.72, 1.795), (1.42, 0.05, 0.035), 'habitacle_clair', 0.01)
    p.boite((0, -1.98, 1.79), (1.44, 0.03, 0.03), 'habitacle_clair', 0.01)
    return p.finir()


def aile(s):
    p = Piece('aile' + ('G' if s < 0 else 'D'))
    p.M = cote(s)
    vmax = 1.10 + R_AILE * PI / 2 + 0.205
    poly = [(0.884, 0.50)] + arche(Y_AV)[::-1] + [(2.034, 0.50), (2.034, vmax), (0.884, vmax)]
    p.plaque(poly, ep=0.014, mat='peinture', f=S_aile, dos='noir', b=0.004, u=GY + GCOIN[:3],
             v=[0.55, 0.68, 0.80, 0.90, 0.99, 1.05, 1.10, 1.12, 1.14, 1.16, 1.10 + R_AILE * PI / 2])
    # ouïe latérale, répétiteur, charnière de capot
    for k in range(5):
        z = 0.975 + k * 0.022
        p.boite((flanc_x(1.10, z), 1.06, z), (0.012, 0.19, 0.010), 'noir', 0.003)
    # vis apparentes sur le dessus
    for y in (1.12, 1.45, 1.78, 1.97):
        p.vis((0.655, y, capot_z(y)), (0, 0, 1), 0.007, 'acier', 0.003)
    return p.finir()


def capot():
    p = Piece('capot', (0, 1.03, capot_z(1.03)), {'axe': 'X', 'ouverture': 1.0})
    H = lambda x, y: S_capot(x, y)
    poly = [(-0.596, 1.03), (0.596, 1.03), (0.596, 1.6), (0.572, 2.034), (-0.572, 2.034), (-0.596, 1.6)]
    p.plaque(poly, ep=0.016, mat='peinture', f=H, dos='noir', b=0.005, u=[-0.47, -0.445, -0.42, -0.25, 0, 0.25, 0.42, 0.445, 0.47], v=pas(1.03, 2.034, 0.125) + [1.05, 1.08, 1.95, 2.0])
    # prise d'air et loquets
    for s in (-1, 1):
        for k in range(6):
            y = 1.16 + k * 0.03
            p.boite((s * 0.27, y, S_capot(0.27, y)[2] + 0.001), (0.17, 0.014, 0.008), 'noir', 0.003)
        z = capot_z(1.90)
        p.boite((s * 0.555, 1.90, z + 0.006), (0.035, 0.09, 0.012), 'caoutchouc', 0.005)
    return p.finir()


def toit():
    p = Piece('toit')

    def anneau(hw, y0, y1, z, r, bombe):
        """Contour en plan, bord avant légèrement cintré comme le pare-brise."""
        c = chemin([(hw, y0), (hw, y1), (-hw, y1), (-hw, y0)], r, 6, True)
        out = []
        # répartition régulière sur les longs côtés
        for i, a in enumerate(c):
            b = c[(i + 1) % len(c)]
            d = math.dist(a, b)
            n = max(1, round(d / 0.24)) if d > 0.3 else 1
            out += [(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)) for k in range(n)]
        return [V((x, y - (bombe * (x / hw) ** 2 if y > (y0 + y1) / 2 else 0), z)) for x, y in out]

    def coque(d, dz):
        cotes = [(0.789, -2.045, 0.778, 1.786, 0.06), (0.791, -2.047, 0.782, 1.812, 0.06), (0.778, -2.038, 0.762, 1.822, 0.07), (0.752, -2.015, 0.700, 1.90, 0.09),
                 (0.722, -1.990, 0.615, 1.975, 0.12), (0.690, -1.955, 0.545, 2.025, 0.15), (0.635, -1.90, 0.47, 2.057, 0.18), (0.54, -1.80, 0.36, 2.074, 0.20), (0.30, -1.5, 0.05, HEI, 0.15)]
        n = None
        an = []
        for hw, y0, y1, z, r in cotes:
            # le bas de la doublure rentre à l'intérieur des tôles, sinon elle traverse la face arrière
            e = 0.045 if dz and z < 1.82 else d
            a = anneau(hw - e, y0 + e, y1 - e, max(z - dz, 1.787), r, 0.045)
            n = n or len(a)
            # même nombre de points sur chaque anneau : rééchantillonnage par longueur
            an.append(reech(a, 60))
        return an
    ext = coque(0, 0)
    p.loft(ext, 'peinture_toit', bouts=(False, True), fermer=False)
    # doublure intérieure, retournée vers l'habitacle
    inte = [a[::-1] for a in coque(0.022, 0.018)]
    p.loft(inte, 'habitacle_clair', bouts=(False, True), fermer=False)
    # tranche basse, à deux faces : on la voit du dehors portière ouverte et du dedans
    tranche = [ext[0], coque(0.045, 0.0)[0]]
    p.loft(tranche, 'peinture_toit', bouts=(False, False), fermer=False)
    p.loft(tranche[::-1], 'peinture_toit', bouts=(False, False), fermer=False)
    # gouttière
    gout = [q + V((q.x, q.y + 0.63, 0)).normalized() * 0.004 for q in reech(anneau(0.791, -2.047, 0.782, 1.800, 0.06, 0.045), 60)]
    p.tube(gout, 0.007, 'noir', 6, ferme=True)
    for s in (-1, 1):
        p.M = cote(s)
        # nervures et petite baie haute, ouïe
        f = lambda y, z: (interp([(1.822, 0.778), (1.90, 0.752), (1.975, 0.722)], z), y, z)
        fen = rect(-0.98, 1.845, -0.42, 1.955, 0.03)
        p.plaque(fen, ep=0.012, mat='noir', f=lambda y, z: (f(y, z)[0] + 0.007, y, z), b=0.004)
        p.plaque(rect(-0.95, 1.862, -0.45, 1.938, 0.02), ep=0.002, mat='verre', f=lambda y, z: (f(y, z)[0] + 0.0095, y, z))
        for k in range(6):
            p.boite((0.755, 0.10 + k * 0.026, 1.90), (0.012, 0.012, 0.075), 'noir', 0.003, M=None)
    p.M = Matrix.Identity(4)
    for x in (-0.36, -0.12, 0.12, 0.36):
        p.tube([(x, y, HEI - 0.004 if -1.5 < y < 0.0 else 2.070) for y in (-1.74, -1.5, 0.0, 0.26)], 0.010, 'peinture_toit', 8, ey=0.5)
    # plafonnier
    p.boite((0, -0.18, 2.045), (0.20, 0.10, 0.022), 'creme', 0.008)
    p.boite((0, -0.18, 2.032), (0.15, 0.065, 0.012), 'optique', 0.005)
    return p.finir()


def reech(pts, n):
    """Rééchantillonne une boucle à n points par longueur, en gardant les coins denses."""
    P = [V(q) for q in pts]
    # poids : longueur + angle, pour que les arrondis gardent leurs points
    N = len(P)
    w = [0.0]
    for i in range(N):
        a, b, c = P[i], P[(i + 1) % N], P[(i + 2) % N]
        ang = (b - a).angle(c - b) if (c - b).length > 1e-6 and (b - a).length > 1e-6 else 0
        w.append(w[-1] + (b - a).length + 0.35 * ang)
    out, j = [], 0
    for k in range(n):
        t = w[-1] * k / n
        while w[j + 1] < t:
            j += 1
        out.append(P[j].lerp(P[(j + 1) % N], (t - w[j]) / max(1e-9, w[j + 1] - w[j])))
    return out


def face_avant():
    p = Piece('face_avant')
    F = face_avant_((0, Y_FACE, 0))
    zt = capot_z(2.04) - 0.002
    bord = lambda z: flanc_x(2.034, z) - 0.004
    demi = [(bord(z), z) for z in (0.56, 0.80, 0.99)] + [(bord(0.99), zt - 0.045), (bord(0.99) - 0.012, zt - 0.014), (bord(0.99) - 0.045, zt)]
    p.plaque(demi + [(-x, z) for x, z in demi[::-1]], [rect(-0.40, 0.76, 0.40, 1.02, 0.02)], 0.02, 'peinture', dos='noir', b=0.007, seg=2, M=F)
    # encadrement sombre qui réunit calandre et phares
    p.plaque(rect(-0.735, 0.735, 0.735, 1.045, 0.035), [rect(-0.40, 0.76, 0.40, 1.02, 0.02)], 0.016, 'noir', b=0.005, M=F @ Matrix.Translation((0, 0, 0.012)))
    p.boite((0, Y_FACE - 0.05, 0.89), (0.82, 0.01, 0.28), 'noir', 0)
    for k in range(9):
        z = 0.782 + k * 0.027
        p.boite((0, Y_FACE - 0.004, z), (0.80, 0.026, 0.010), 'noir', 0.003, M=None)
    for x in (-0.27, -0.135, 0, 0.135, 0.27):
        p.boite((x, Y_FACE - 0.012, 0.89), (0.010, 0.024, 0.26), 'noir', 0.003)
    # emblème : un soleil levant, pas de marque
    M = face_avant_((0, Y_FACE + 0.012, 0.89))
    p.tour([(0, 0), (0.050, 0), (0.050, 0.004), (0.044, 0.008), (0, 0.008)], 'chrome', 32, M=M)
    p.aplat([(0.042 * math.cos(a), 0.042 * math.sin(a)) for a in [2 * PI * i / 32 for i in range(32)]], 'creme', M, 0.0084)
    p.aplat([(0.022 * math.cos(PI * i / 14), -0.002 + 0.022 * math.sin(PI * i / 14)) for i in range(15)], 'orange', M, 0.0090)
    p.aplat([(-0.038, -0.014), (-0.014, 0.012), (-0.004, 0.002), (0.012, 0.018), (0.038, -0.014)], 'vert', M, 0.0096)
    # jupe et baguettes
    p.boite((0, Y_FACE - 0.012, 0.60), (1.50, 0.02, 0.012), 'noir', 0.003)
    return p.finir()


def phares(nom):
    p = Piece(nom)
    for s in (-1, 1):
        M = face_avant_((s * 0.575, Y_FACE + 0.012, 0.89))
        if nom == 'phares_rondes':
            p.anneau([(0.128, 0.0), (0.130, 0.012), (0.122, 0.026), (0.108, 0.030), (0.103, 0.024), (0.103, 0.0)], 'chrome', 30, M)
            p.tour([(0.104, 0.004), (0.104, 0.018), (0.095, 0.026), (0.072, 0.034), (0.040, 0.0395), (0, 0.041)], 'optique', 30, M)
            for r in (0.045, 0.078):
                p.anneau([(r, 0.030), (r + 0.003, 0.030), (r + 0.003, 0.0415 - r * 0.12), (r, 0.0415 - r * 0.12)], 'chrome', 24, M)
            p.boite((0, 0, 0.0385), (0.004, 0.19, 0.004), 'chrome', 0.001, 1, M)
        elif nom == 'phares_carrees':
            p.plaque(rect(-0.135, -0.105, 0.135, 0.105, 0.02), [rect(-0.115, -0.085, 0.115, 0.085, 0.014)], 0.03, 'chrome', b=0.006, M=M @ Matrix.Translation((0, 0, 0.028)))
            p.plaque(rect(-0.117, -0.087, 0.117, 0.087, 0.014), ep=0.02, mat='optique', b=0.006, M=M @ Matrix.Translation((0, 0, 0.024)))
            for k in range(-4, 5):
                p.boite((k * 0.024, 0, 0.0245), (0.003, 0.165, 0.003), 'verre', 0.001, 1, M)
        else:
            # trappes relevées sur le dessus, caches pleins à la place des phares
            p.plaque(rect(-0.135, -0.115, 0.135, 0.115, 0.02), ep=0.02, mat='peinture', b=0.005, M=M @ Matrix.Translation((0, 0, 0.018)))
            z = capot_z(1.93)
            p.loft([[V((s * 0.575 + x, y, h)) for x, y, h in q] for q in (
                [(-0.12, 1.76, z - 0.02), (0.12, 1.76, z - 0.02), (0.12, 1.76, z + 0.012), (-0.12, 1.76, z + 0.012)],
                [(-0.12, 1.965, z - 0.03), (0.12, 1.965, z - 0.03), (0.12, 1.955, z + 0.125), (-0.12, 1.955, z + 0.125)])], 'peinture')
            M2 = face_avant_((s * 0.575, 1.962, z + 0.055))
            p.plaque(rect(-0.112, -0.055, 0.112, 0.06, 0.014), ep=0.008, mat='noir', b=0.003, M=M2 @ Matrix.Translation((0, 0, 0.006)))
            p.plaque(rect(-0.098, -0.043, 0.098, 0.048, 0.012), ep=0.008, mat='optique', b=0.004, M=M2 @ Matrix.Translation((0, 0, 0.012)))
    return p.finir()


def clignotants():
    p = Piece('clignotants')
    for s in (-1, 1):
        M = face_avant_((s * 0.575, Y_FACE, 0.675))
        p.plaque(rect(-0.075, -0.036, 0.075, 0.036, 0.012), ep=0.014, mat='noir', b=0.004, M=M @ Matrix.Translation((0, 0, 0.012)))
        p.plaque(rect(-0.066, -0.028, 0.066, 0.028, 0.010), ep=0.018, mat='feu_orange', b=0.007, M=M @ Matrix.Translation((0, 0, 0.028)))
        for y in (1.955,):
            q = face_droite((flanc_x(y, 0.93), y, 0.93)) if s > 0 else MIROIR @ face_droite((flanc_x(y, 0.93), y, 0.93))
            p.plaque(rect(-0.04, -0.018, 0.04, 0.018, 0.008), ep=0.022, mat='feu_orange', b=0.006, M=q @ Matrix.Translation((0, 0, 0.014)))
        p.plaque(rect(-0.05, -0.045, 0.05, 0.045, 0.008), ep=0.02, mat='feu_orange', b=0.005, M=face_conducteur((s * 0.755, Y_DOS - 0.022, 1.085)))
    return p.finir()


def feux_arriere():
    p = Piece('feux_arriere')
    for s in (-1, 1):
        x = s * 0.755
        p.plaque(rect(-0.062, 0.755, 0.062, 1.143, 0.014), ep=0.024, mat='noir', b=0.005, M=face_conducteur((x, Y_DOS - 0.014, 0)))
        p.plaque(rect(-0.05, 0.885, 0.05, 1.03, 0.008), ep=0.02, mat='feu_rouge', b=0.005, M=face_conducteur((x, Y_DOS - 0.024, 0)))
        p.plaque(rect(-0.05, 0.768, 0.05, 0.875, 0.008), ep=0.02, mat='optique', b=0.005, M=face_conducteur((x, Y_DOS - 0.024, 0)))
        for z in (0.878, 1.036):
            p.vis((x, Y_DOS - 0.014, z), (0, -1, 0), 0.004, 'chrome')
    # troisième feu, sous le toit
    p.plaque(rect(-0.12, 1.735, 0.12, 1.765, 0.008), ep=0.02, mat='feu_rouge', b=0.004, M=face_conducteur((0, -2.040, 0)))
    return p.finir()


def pare_chocs():
    p = Piece('pareChocs')
    # poutre rabattue sur les ailes
    pts = chemin([(-0.872, 1.84, 0), (-0.868, 2.085, 0), (0.868, 2.085, 0), (0.872, 1.84, 0)], 0.07, 5)
    sec = chemin([(-0.048, -0.072), (0.030, -0.072), (0.046, -0.050), (0.046, 0.050), (0.030, 0.072), (-0.048, 0.072)], 0.010, 2, True)
    an = []
    for i, q in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = V((-t.y, t.x, 0))
        an.append([q + n * a + V((0, 0, 0.535 + b)) for a, b in sec])
    p.loft(an, 'acier')
    p.boite((0, 2.128, 0.535), (1.50, 0.012, 0.032), 'noir', 0.005)
    # arceau
    arceau = chemin([(-0.40, 2.108, 0.60), (-0.40, 2.108, 0.80), (0.40, 2.108, 0.80), (0.40, 2.108, 0.60)], 0.10, 6)
    p.tube(arceau, 0.020, 'noir', 8)
    for s in (-1, 1):
        aile_ = chemin([(s * 0.40, 2.108, 0.76), (s * 0.71, 2.108, 0.76), (s * 0.71, 2.108, 0.60)], 0.10, 6)
        p.tube(aile_, 0.017, 'noir', 8)
        p.boite((s * 0.40, 2.108, 0.613), (0.075, 0.055, 0.014), 'noir', 0.004)
        p.boite((s * 0.60, 2.135, 0.535), (0.09, 0.012, 0.045), 'noir', 0.004)
        # anneau de remorquage
        p.tube([(s * 0.33 + 0.024 * math.cos(a), 2.128, 0.475 + 0.024 * math.sin(a)) for a in [2 * PI * k / 14 for k in range(14)]], 0.007, 'orange', 8, ferme=True)
        for x in (0.30, 0.50, 0.80):
            p.vis((s * x, 2.130, 0.565), (0, 1, 0), 0.008, 'acier', 0.005, 6)
    return p.finir()


def pare_chocs_ar():
    p = Piece('pareChocs_arriere')
    for s in (-1, 1):
        p.boite((s * 0.60, -2.10, 0.535), (0.50, 0.085, 0.125), 'acier', 0.016, 3)
        p.boite((s * 0.60, -2.144, 0.535), (0.40, 0.010, 0.030), 'noir', 0.004)
        for x in (0.42, 0.78):
            p.vis((s * x, -2.142, 0.57), (0, -1, 0), 0.008, 'acier', 0.004, 6)
    p.boite((0, -2.085, 0.52), (0.74, 0.055, 0.075), 'noir', 0.010)
    p.boite((0, -2.105, 0.562), (0.60, 0.075, 0.012), 'alu', 0.004)
    for k in range(9):
        p.boite((-0.26 + k * 0.065, -2.105, 0.570), (0.012, 0.062, 0.006), 'alu', 0.002, 1)
    return p.finir()


def elargisseur(nom, s, yc):
    p = Piece(nom)
    p.M = cote(s)
    ch = arche(yc, 0.47)
    ch = [(a, b) for a, b in ch]
    # densifie les segments droits
    d = []
    for a, b in zip(ch, ch[1:]):
        n = max(1, round(math.dist(a, b) / 0.09))
        d += [(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)) for k in range(n)]
    d.append(ch[-1])
    an = []
    for i, (y, z) in enumerate(d):
        a, b = d[max(0, i - 1)], d[min(len(d) - 1, i + 1)]
        t = V((b[0] - a[0], b[1] - a[1])).normalized()
        n = V((-t.y, t.x)) * -1            # vers l'extérieur de l'arche
        prof = [(-0.012, -0.030), (-0.012, 0.050), (-0.006, 0.058), (0.016, 0.058), (0.026, 0.052), (0.074, 0.008), (0.078, 0.0), (0.078, -0.010), (0.012, -0.010), (0.012, -0.030)]
        an.append([(flanc_x(y + n.x * r, z + n.y * r) + w, y + n.x * r, z + n.y * r) for r, w in prof])
    p.loft(an, 'noir')
    for i in range(2, len(d) - 2, 3):
        (y, z), a, b = d[i], d[i - 1], d[i + 1]
        t = V((b[0] - a[0], b[1] - a[1])).normalized()
        y, z = y + t.y * 0.055, z - t.x * 0.055
        p.vis((flanc_x(y, z) + 0.022, y, z), (0.75, t.y * 0.5, -t.x * 0.5), 0.007, 'acier', 0.004, 6)
    # bavette
    p.boite((0.80, yc - 0.475, 0.40), (0.17, 0.010, 0.20), 'caoutchouc', 0.004)
    return p.finir()


def porte(s):
    nom = 'porte' + ('G' if s < 0 else 'D')
    p = Piece(nom, (s * CHARNIERE[0], CHARNIERE[1], CHARNIERE[2]), {'axe': 'Z', 'ouverture': 1.15})
    p.M = cote(s)
    poly = [(0.868, 0.505), (0.868, 1.21), (0.602, 1.782), (-0.104, 1.782), (-0.104, 0.505)]
    p.plaque(poly, [FENETRE_PORTE], 0.030, 'peinture', S_flanc, dos='habitacle_clair', b=0.006, u=GY, v=GZ)
    joint(p, FENETRE_PORTE, S_flanc, 0.009, dec=0.002)
    joint(p, FENETRE_PORTE, lambda y, z: (flanc_x(y, z) - 0.028, y, z), 0.008)
    # vitre et déflecteur
    p.plaque([(a, b) for a, b in FENETRE_PORTE], ep=0.004, mat='verre', f=lambda y, z: (flanc_x(y, z) - 0.012, y, z))
    p.tube([(flanc_x(0.50, 1.28) - 0.012, 0.50, 1.275), (flanc_x(0.50, 1.735) - 0.012, 0.50, 1.735)], 0.009, 'noir', 8)
    # charnières et poignée
    for z in (0.66, 1.06):
        x = flanc_x(0.85, z)
        p.boite((x + 0.004, 0.835, z), (0.014, 0.075, 0.10), 'peinture', 0.004)
        p.cyl((x + 0.008, 0.874, z - 0.052), (x + 0.008, 0.874, z + 0.052), 0.009, 'acier', 10, 0.002)
        for dz in (-0.03, 0.03):
            p.vis((x + 0.011, 0.825, z + dz), (1, 0, 0), 0.006, 'acier', 0.003, 6)
    x = flanc_x(0, 1.135)
    p.plaque(rect(-0.10, -0.026, 0.10, 0.026, 0.012), ep=0.008, mat='noir', b=0.003, M=face_droite((x + 0.006, 0.02, 1.135)))
    p.tube(chemin([(x + 0.002, -0.055, 1.137), (x + 0.032, -0.05, 1.137), (x + 0.032, 0.075, 1.137), (x + 0.002, 0.08, 1.137)], 0.015, 4), 0.009, 'chrome', 10, ey=0.8)
    p.cyl((x, -0.062, 1.10), (x + 0.009, -0.062, 1.10), 0.010, 'chrome', 12, 0.002)
    # baguette basse
    p.tube([S_flanc(lerp(-0.095, 0.855, i / 6), 0.62) for i in range(7)], 0.011, 'noir', 6, ey=0.8)
    return p.finir()


def garniture(s):
    p = Piece('garniture_porte_' + ('G' if s < 0 else 'D'), (s * CHARNIERE[0], CHARNIERE[1], CHARNIERE[2]))
    p.M = cote(s)
    f = lambda y, z: (flanc_x(y, z) - 0.030, y, z)
    p.plaque(chemin([(0.845, 0.53), (0.845, 1.20), (0.812, 1.262), (-0.085, 1.262), (-0.085, 0.53)], 0.02, 3, True), ep=0.014, mat='habitacle_clair', f=f, sens=-1, b=0.005, v=GZ)
    g = lambda y, z: (flanc_x(y, z) - 0.0455, y, z)
    # bas sombre, bandes orange et ocre qui montent vers l'avant comme sur la planche de bord
    p.plaque(rect(-0.07, 0.545, 0.83, 0.80, 0.02), ep=0.006, mat='habitacle', f=g, sens=-1, b=0.002, v=[0.55, 0.68])
    h = lambda y, z: (flanc_x(y, z) - 0.046, y, z)
    for k, m in enumerate(('orange', 'ocre')):
        z = 1.125 - k * 0.034
        p.plaque([(-0.07, z), (0.30, z), (0.50, z + 0.055), (0.83, z + 0.055), (0.83, z + 0.086), (0.49, z + 0.086), (0.29, z + 0.031), (-0.07, z + 0.031)], ep=0.0015, mat=m, f=h, sens=-1, v=[1.10])
    x = flanc_x(0.3, 1.0) - 0.045
    # accoudoir, tirette, manivelle
    p.boite((x - 0.030, 0.17, 0.985), (0.065, 0.36, 0.042), 'noir', 0.014, 3)
    p.boite((x - 0.012, 0.17, 0.955), (0.028, 0.26, 0.03), 'noir', 0.008)
    p.plaque(rect(-0.055, -0.025, 0.055, 0.025, 0.012), ep=0.006, mat='noir', b=0.002, M=MIROIR @ face_droite((-(x - 0.002), 0.50, 1.045)))
    p.boite((x - 0.012, 0.49, 1.045), (0.010, 0.07, 0.016), 'chrome', 0.004)
    p.cyl((x, 0.58, 0.93), (x - 0.022, 0.58, 0.93), 0.020, 'noir', 20, 0.004)
    p.tube([(x - 0.018, 0.58, 0.93), (x - 0.028, 0.615, 0.90), (x - 0.028, 0.645, 0.875)], 0.007, 'chrome', 8)
    p.cyl((x - 0.024, 0.645, 0.875), (x - 0.062, 0.645, 0.875), 0.011, 'noir', 14, 0.003)
    # vide-poche et haut-parleur
    p.boite((x - 0.022, 0.24, 0.60), (0.05, 0.56, 0.10), 'habitacle', 0.012)
    p.cyl((x + 0.004, 0.70, 0.67), (x - 0.010, 0.70, 0.67), 0.062, 'noir', 28, 0.004)
    for r in (0.018, 0.034, 0.050):
        p.tube([(x - 0.011, 0.70 + r * math.cos(2 * PI * k / 20), 0.67 + r * math.sin(2 * PI * k / 20)) for k in range(20)], 0.003, 'acier', 4, ferme=True)
    # bouton de verrou, joint de vitre
    p.cyl((flanc_x(-0.03, 1.27) - 0.03, -0.03, 1.255), (flanc_x(-0.03, 1.29) - 0.03, -0.03, 1.295), 0.006, 'noir', 10, 0.002)
    p.boite((flanc_x(0.35, 1.262) - 0.034, 0.36, 1.262), (0.018, 0.84, 0.014), 'caoutchouc', 0.004)
    return p.finir()


def retro(s):
    c = 'G' if s < 0 else 'D'
    p, g = Piece('retro_' + c), Piece('retro_%s_glace' % c)
    # la glace regarde le conducteur (ou, à droite, sa symétrique) par la bissectrice
    centre = V((s * 0.985, 0.80, 1.40))
    oeil = V((-X_SIEGE, Y_SIEGE, Z_SIEGE + 0.72))
    n = ((oeil - centre).normalized() + V((s * 0.10, -1, -0.02)).normalized()).normalized()
    M = repere(centre, V((0, 0, 1)).cross(n), (0, 0, 1))
    p.plaque(rect(-0.082, -0.125, 0.082, 0.125, 0.032, 6), [rect(-0.073, -0.116, 0.073, 0.116, 0.026, 6)], 0.030, 'noir', b=0.004, M=M @ Matrix.Translation((0, 0, 0.004)))
    dos = [[V((a * k, b * k, w)) for a, b in rect(-0.082, -0.125, 0.082, 0.125, 0.032, 6)] for k, w in ((0.99, -0.018), (0.97, -0.036), (0.86, -0.052), (0.60, -0.060))]
    p.loft(dos, 'noir', M=M)
    g.plaque(rect(-0.0735, -0.1165, 0.0735, 0.1165, 0.026, 6), ep=0.003, mat='chrome', M=M, uv=lambda q: (q.x / 0.147 + 0.5, q.y / 0.233 + 0.5))
    g.extras = {'normale': [n.x, n.y, n.z], 'centre': list(centre), 'taille': [0.147, 0.233]}
    # bras double fixé sur la porte
    for z0, z1 in ((1.13, 1.33), (1.20, 1.47)):
        x0 = flanc_x(0.81, z0)
        p.tube(chemin([(s * (x0 - 0.004), 0.815, z0), (s * (x0 + 0.05), 0.815, z0 + 0.02), (s * 0.985, 0.835, z1)], 0.03, 4), 0.0075, 'noir', 8)
    p.boite((s * (flanc_x(0.81, 1.165) + 0.004), 0.815, 1.165), (0.012, 0.045, 0.12), 'noir', 0.005)
    p.finir()
    g.finir()


def vitres():
    p = Piece('vitres')
    for _, s in COTES:
        p.M = cote(s)
        p.plaque(FENETRE_AR, ep=0.004, mat='verre', f=lambda y, z: (flanc_x(y, z) - 0.012, y, z), u=[-0.6], v=[1.5])
    p.M = Matrix.Identity(4)
    p.plaque(LUNETTE, ep=0.004, mat='verre', f=lambda u, v: (u, dos_y(v) + 0.012, v), v=[1.5])
    p.finir()
    q = Piece('pare_brise')
    q.plaque(chemin([(-0.767, 0.028), (0.767, 0.028), (0.705, 0.574), (-0.705, 0.574)], 0.05, 5, True), ep=0.004, mat='verre', f=lambda x, v: V(S_baie(x, v)) - V((0, 0.012, 0.005)), sens=-1, u=pas(-0.77, 0.77, 0.19),
             uv=lambda c: (c.x / 1.534 + 0.5, (c.y - 0.028) / 0.546))
    q.finir()


def essuie_glaces():
    p = Piece('essuie_glaces')
    n = V((0, 0.913, 0.404))
    for x0, x1 in ((-0.62, -0.13), (0.06, 0.55)):
        a, b = V(S_baie(x0, 0.012)) + n * 0.024, V(S_baie(x1, 0.075)) + n * 0.024
        p.cyl(a - n * 0.03, a + n * 0.008, 0.015, 'noir', 14, 0.003)
        m = a.lerp(b, 0.56)
        p.tube([a, a.lerp(m, 0.3) + n * 0.006, m + n * 0.004], [0.008, 0.007, 0.005], 'noir', 8)
        q0, q1 = V(S_baie(lerp(x0, x1, 0.16), 0.062)), V(S_baie(x1 + 0.05, 0.090))
        lame = [q0.lerp(q1, t) + V((0, -0.05 * ((lerp(q0.x, q1.x, t) / 0.8) ** 2) + 0.05 * lerp((q0.x / 0.8) ** 2, (q1.x / 0.8) ** 2, t), 0)) for t in [i / 6 for i in range(7)]]
        p.tube([q + n * 0.013 for q in lame], 0.0045, 'caoutchouc', 6)
        p.tube([q + n * 0.021 for q in lame], 0.0035, 'noir', 6)
        p.boite(tuple(m + n * 0.012), (0.03, 0.014, 0.014), 'noir', 0.003)
    return p.finir()


def galerie():
    p = Piece('galerie')
    x, y0, y1, zb, zh = 0.66, -1.80, 0.36, 2.125, 2.245
    base = chemin([(x, y0, zb), (x, y1, zb), (-x, y1, zb), (-x, y0, zb)], 0.09, 5, True)
    p.tube(base, 0.014, 'noir', 8, ferme=True)
    p.tube([q + V((0, 0, zh - zb)) for q in base], 0.014, 'noir', 8, ferme=True)
    for y in [lerp(y0 + 0.12, y1 - 0.12, i / 5) for i in range(6)]:
        for s in (-1, 1):
            p.cyl((s * x, y, zb), (s * x, y, zh), 0.010, 'noir', 6)
        p.tube([(-x, y, zb), (x, y, zb)], 0.011, 'noir', 6)
    for k in (-0.4, 0, 0.4):
        for y in (y0, y1):
            p.cyl((k, y, zb), (k, y, zh), 0.010, 'noir', 6)
        p.tube([(k, y0, zb + 0.012), (k, y1, zb + 0.012)], 0.008, 'noir', 6)
    for y in (-1.55, -0.72, 0.12):
        for s in (-1, 1):
            p.tube([(s * x, y, zb), (s * 0.735, y, 2.02), (s * 0.768, y, 1.90)], 0.011, 'noir', 6)
            p.boite((s * 0.775, y, 1.865), (0.018, 0.07, 0.085), 'noir', 0.005)
    for s in (-1, 1):
        c = V((s * 0.45, y1 + 0.045, 2.235))
        M = face_avant_(tuple(c))
        p.tour([(0.0, -0.055), (0.045, -0.045), (0.078, -0.010), (0.084, 0.018), (0.076, 0.024), (0.074, 0.018), (0, 0.022)], 'noir', 28, M)
        p.tour([(0.074, 0.016), (0.06, 0.026), (0.03, 0.031), (0, 0.032)], 'feu_orange', 28, M)
        for a in (-0.026, 0.026):
            p.boite((a, 0, 0.036), (0.004, 0.15, 0.004), 'noir', 0.001, 1, M)
            p.boite((0, a, 0.036), (0.15, 0.004, 0.004), 'noir', 0.001, 1, M)
        p.cyl(tuple(c + V((0, -0.02, -0.12))), tuple(c + V((0, -0.02, -0.06))), 0.010, 'noir', 8)
    return p.finir()


def galerie_charge():
    import random
    rnd = random.Random(17)
    p = Piece('galerie_charge')

    def sac(c, l, r, axe, mat):
        """Sac polochon sanglé, un peu affaissé."""
        an = []
        for i in range(13):
            t = i / 12
            k = min(1, math.sin(PI * min(0.5, min(t, 1 - t) * 3.2)) ** 0.5 if 0 < t < 1 else 0.35)
            an.append([V((l * (t - 0.5), r * k * math.cos(a) * (1.12 + 0.05 * math.sin(5 * a + i)), r * (0.88 + max(0.0, k * math.sin(a)) * 0.95 - (0.88 if math.sin(a) < -0.55 else 0) * 1.0 + min(0, k * math.sin(a)) * (0.88 if math.sin(a) >= -0.55 else 0)))) for a in [2 * PI * j / 22 for j in range(22)]])
        M = Matrix.Translation(c) @ Matrix.Rotation(axe, 4, 'Z')
        p.loft(an, mat, M=M)
        for t in (-0.24, 0.24):
            p.tube([M @ V((l * t, r * 1.17 * math.cos(a), max(0.012, r * 0.92 + r * 0.98 * math.sin(a)))) for a in [2 * PI * j / 18 for j in range(18)]], 0.013, 'bois_clair', 5, ferme=True, ey=0.4, haut=None)
    sac((-0.24, -0.62, 2.145), 0.78, 0.155, PI / 2, 'tissu')
    sac((0.18, -0.95, 2.145), 0.66, 0.135, PI / 2, 'velours')
    # bidons
    for y in (-1.40, -1.57):
        p.boite((-0.33, y, 2.145 + 0.21), (0.32, 0.145, 0.42), 'vert', 0.028, 2)
        p.boite((-0.33, y, 2.145 + 0.21), (0.24, 0.153, 0.31), 'vert', 0.02)
        p.tube(chemin([(-0.44, y, 2.55), (-0.44, y, 2.60), (-0.28, y, 2.60), (-0.28, y, 2.55)], 0.02, 3), 0.010, 'vert', 8)
        p.cyl((-0.215, y, 2.55), (-0.205, y, 2.60), 0.026, 'noir', 14, 0.005)
    # caisse en bois
    cx, cy, cz = 0.30, -1.48, 2.145
    for k in range(4):
        z = cz + 0.045 + k * 0.078
        for s in (-1, 1):
            p.boite((cx, cy + s * 0.19, z), (0.56, 0.016, 0.068), 'bois_clair', 0.004)
            p.boite((cx + s * 0.27, cy, z), (0.016, 0.37, 0.068), 'bois_clair', 0.004)
    for a in (-1, 1):
        for b in (-1, 1):
            p.boite((cx + a * 0.25, cy + b * 0.17, cz + 0.16), (0.03, 0.03, 0.32), 'bois', 0.004)
    p.boite((cx, cy, cz + 0.015), (0.54, 0.37, 0.016), 'bois_clair', 0.003)
    p.boite((cx, cy, cz + 0.27), (0.50, 0.34, 0.05), 'tissu', 0.02, 3)
    # rouleau de couchage
    p.cyl((-0.52, -0.10, 2.23), (0.34, -0.10, 2.23), 0.085, 'ocre', 24, 0.015)
    for x in (-0.33, 0.15):
        p.tube([(x, -0.10 + 0.089 * math.cos(a), 2.23 + 0.089 * math.sin(a)) for a in [2 * PI * j / 24 for j in range(24)]], 0.010, 'bois', 6, ferme=True)
    return p.finir()


def echelle():
    p = Piece('echelle')
    for y in (-1.66, -1.95):
        pts = chemin([(-(flanc_x(y, 0.93) + 0.01), y, 0.93), (-(flanc_x(y, 0.95) + 0.075), y, 0.95), (-(flanc_x(y, 1.70) + 0.085), y, 1.70), (-0.80, y, 2.16), (-0.66, y, 2.20)], 0.05, 5)
        p.tube(pts, 0.013, 'acier', 10)
        p.boite((-(flanc_x(y, 0.93) + 0.004), y, 0.93), (0.012, 0.05, 0.05), 'noir', 0.004)
        p.tube([(-(flanc_x(y, 1.62) + 0.0), y, 1.62), (-(flanc_x(y, 1.62) + 0.083), y, 1.62)], 0.009, 'noir', 8)
    for k in range(6):
        z = 1.03 + k * 0.19
        x = -(flanc_x(-1.8, z) + (0.077 if z < 1.7 else interp([(1.70, 0.080), (2.16, 0.075)], z)))
        if z > 1.72:
            x = -interp([(1.70, 0.875), (2.16, 0.80)], z)
        p.cyl((x, -1.955, z), (x, -1.655, z), 0.011, 'acier', 10)
        p.boite((x, -1.805, z + 0.004), (0.026, 0.22, 0.018), 'caoutchouc', 0.005)
    return p.finir()


def plaque_():
    p = Piece('plaque', extras={'texte': 'RIVES 17'})
    for M in (face_avant_((0, 2.136, 0.535)), face_conducteur((0.0, Y_DOS - 0.012, 0.80))):
        p.plaque(rect(-0.215, -0.052, 0.215, 0.052, 0.008), ep=0.004, mat='email', b=0.001, M=M @ Matrix.Translation((0, 0, 0.004)))
        p.plaque(rect(-0.208, -0.045, 0.208, 0.045, 0.006), [rect(-0.204, -0.041, 0.204, 0.041, 0.005)], ep=0.0006, mat='noir', M=M @ Matrix.Translation((0, 0, 0.0046)))
        p.texte('RIVES 17', M @ Matrix.Translation((0.004, 0, 0.0050)), 0.082, 'noir', 0)
        for x in (-0.19, 0.19):
            p.vis(tuple(M @ V((x, 0, 0.004))), tuple(M.to_3x3() @ V((0, 0, 1))), 0.005, 'chrome')
    return p.finir()


# ------------------------------------------------------------------ dessous
def plancher():
    p = Piece('plancher')
    poly = [(-0.80, -0.56), (-0.80, 0.90), (0.80, 0.90), (0.80, -0.56), (0.60, -0.56), (0.60, -1.60), (0.80, -1.60), (0.80, -2.03), (-0.80, -2.03), (-0.80, -1.60), (-0.60, -1.60), (-0.60, -0.56)]
    p.plaque(poly, ep=0.03, mat='caoutchouc', dos='noir', b=0.004, M=Matrix.Translation((0, 0, PLANCHER)))
    # rainures du tapis
    for i in range(-12, 13):
        x = i * 0.062
        for y0, y1 in (((-2.0, 0.80),) if abs(x) < 0.58 else ((-0.5, 0.80), (-2.0, -1.64))):
            p.boite((x, (y0 + y1) / 2, PLANCHER + 0.001), (0.014, y1 - y0, 0.006), 'caoutchouc', 0.002, 1)
    # tablier et repose-pieds incliné
    p.plaque([(-0.848, 0.02), (0.848, 0.02), (0.848, 0.69), (0.80, 0.75), (-0.80, 0.75), (-0.848, 0.69)], ep=0.02, mat='habitacle', dos='noir', M=face_conducteur((0, 0.93, 0.47)))
    p.loft([[(x, 0.92, PLANCHER), (x, 0.92, PLANCHER + 0.17), (x, 0.76, PLANCHER)] for x in (-0.80, 0.80)], 'caoutchouc')
    # tunnel
    t = chemin([(-0.13, 0), (-0.10, 0.10), (0.10, 0.10), (0.13, 0)], 0.04, 4)
    p.loft([[(x, y, PLANCHER - 0.004 + z) for x, z in t] for y in (-0.55, 0.92)], 'habitacle')
    # passages de roue arrière, visibles dedans et dessous
    for s in (-1, 1):
        prof = [(Y_AR + a, b) for a, b in chemin([(0.465, 0.47), (0.41, 0.69), (0.26, 0.86), (-0.26, 0.86), (-0.41, 0.69), (-0.465, 0.47)], 0.08, 4)]
        ex = [[(s * x, y, z) for y, z in prof] for x in (0.585, 0.84)]
        p.loft([a if s > 0 else a[::-1] for a in ex], 'habitacle', ferme=False, fermer=False)
        p.loft([[(s * (0.60 if i == 0 else 0.84), Y_AR + (y - Y_AR) * 0.975, z - 0.014) for y, z in (prof[::-1] if s > 0 else prof)] for i in (0, 1)], 'noir', ferme=False, fermer=False)
        p.plaque([(y * 1, z) for y, z in prof], ep=0.014, mat='habitacle', dos='noir', M=repere((s * 0.585, 0, 0), (0, 1, 0), (0, 0, 1)) @ Matrix.Diagonal((1, 1, -s, 1)))
    # pédales
    for x, l, h in ((-0.52, 0.055, 0.075), (-0.41, 0.075, 0.06), (-0.29, 0.045, 0.13)):
        c = V((x, 0.735, 0.665 if h < 0.1 else 0.64))
        M = Matrix.Translation(c) @ Matrix.Rotation(0.6, 4, 'X')
        p.boite((0, 0, 0), (l, 0.014, h), 'caoutchouc', 0.005, M=M)
        for k in (-1, 0, 1):
            p.boite((0, -0.008, k * h * 0.28), (l * 0.8, 0.004, 0.005), 'caoutchouc', 0.001, 1, M)
        p.tube([c + V((0, 0.008, 0)), c + V((0, 0.05, 0.09)), c + V((0, 0.12, 0.24))], 0.008, 'acier', 8)
    return p.finir()


def chassis():
    p = Piece('chassis', extras={'attelage': [0, -2.31, 0.46]})
    p.brut = True
    for s in (-1, 1):
        # longerons coudés au-dessus des essieux
        pts = chemin([(s * 0.40, 2.02, 0.49), (s * 0.40, 1.80, 0.50), (s * 0.36, 1.10, 0.50), (s * 0.38, 0.80, 0.42), (s * 0.38, -0.55, 0.42), (s * 0.40, -0.80, 0.455), (s * 0.40, -2.06, 0.455)], 0.12, 4)
        an = [[q + V((a, 0, b)) for a, b in rect(-0.028, -0.045, 0.028, 0.045, 0.006, 2)] for q in pts]
        p.loft(an, 'noir')
        # lames de ressort et amortisseurs
        for yc in (Y_AV, Y_AR):
            for k in range(3):
                l = 0.44 - k * 0.11
                p.tube([(s * 0.50, yc + t * l, 0.30 + 0.09 * t * t * (l / 0.44) ** 2 - k * 0.010 + 0.055) for t in (-1, -0.5, 0, 0.5, 1)], 0.028, 'acier', 4, ey=0.18, haut=(0, 0, 1))
            p.boite((s * 0.50, yc, 0.345), (0.075, 0.09, 0.075), 'noir', 0.008)
            for d in (-0.43, 0.43):
                p.boite((s * 0.46, yc + d, 0.44), (0.10, 0.045, 0.07), 'noir', 0.008)
            p.cyl((s * 0.57, yc - 0.07, 0.34), (s * 0.44, yc - 0.16, 0.60), 0.022, 'ocre', 12, 0.004)
            p.cyl((s * 0.57, yc - 0.07, 0.34), (s * 0.505, yc - 0.115, 0.47), 0.028, 'noir', 12, 0.004)
        # doublures d'ailes avant
        prof = [(Y_AV + a, b) for a, b in chemin([(0.48, 0.46), (0.42, 0.70), (0.27, 0.87), (-0.27, 0.87), (-0.42, 0.70), (-0.47, 0.46)], 0.08, 4)]
        a = [[(s * x, y, z) for y, z in prof] for x in (0.56, 0.845)]
        p.loft([q[::-1] if s > 0 else q for q in a], 'noir', ferme=False, fermer=False)
        a = [[(x, Y_AV + (y - Y_AV) * 1.012, z + 0.006) for x, y, z in q] for q in a]      # face vue du compartiment moteur
        p.loft([q if s > 0 else q[::-1] for q in a], 'noir', ferme=False, fermer=False)
        p.plaque(prof, ep=0.006, mat='noir', M=repere((s * 0.56, 0, 0), (0, 1, 0), (0, 0, 1)))
        # marchepied
        p.boite((s * 0.80, 0.38, 0.375), (0.15, 0.88, 0.022), 'acier', 0.006)
        for k in range(10):
            p.boite((s * 0.80, 0.02 + k * 0.08, 0.388), (0.12, 0.018, 0.006), 'noir', 0.002, 1)
        for y in (0.05, 0.70):
            p.tube([(s * 0.40, y, 0.42), (s * 0.62, y, 0.40), (s * 0.80, y, 0.368)], 0.014, 'noir', 8)
    for y in (1.92, 0.80, 0.10, -0.55, -1.55, -2.02):
        p.boite((0, y, 0.44 if abs(y) < 1 else 0.47), (0.78, 0.06, 0.06), 'noir', 0.008)
    # ponts, transmission
    for yc in (Y_AV, Y_AR):
        p.cyl((-0.70, yc, RR), (0.70, yc, RR), 0.038, 'noir', 14)
        p.ellipsoide((0.10, yc, RR), (0.13, 0.12, 0.125), 'noir', 14, 8)
        p.cyl((0.10, yc - 0.13, RR), (0.10, yc - 0.10, RR), 0.085, 'acier', 16, 0.006)
        for s in (-1, 1):
            p.cyl((s * 0.63, yc, RR), (s * 0.675, yc, RR), 0.125, 'acier', 24, 0.01)
    p.cyl((0.10, Y_AV - 0.10, RR), (0.04, 0.45, 0.41), 0.024, 'acier', 10)
    p.cyl((0.10, Y_AR + 0.12, RR), (0.04, 0.10, 0.41), 0.026, 'acier', 10)
    p.boite((0.03, 0.28, 0.42), (0.26, 0.40, 0.16), 'acier', 0.04, 3)
    p.boite((0, 0.72, 0.46), (0.24, 0.50, 0.17), 'acier', 0.05, 3)
    # échappement et réservoir
    p.tube(chemin([(-0.18, 1.2, 0.46), (-0.26, 0.6, 0.33), (-0.26, -0.70, 0.33), (-0.30, -1.0, 0.50), (-0.30, -1.45, 0.50), (-0.62, -1.95, 0.34), (-0.62, -2.10, 0.34)], 0.10, 4), 0.022, 'acier', 10)
    p.cyl((-0.26, 0.15, 0.33), (-0.26, -0.45, 0.33), 0.065, 'acier', 18, 0.02)
    p.boite((0.55, -1.80, 0.40), (0.24, 0.40, 0.17), 'noir', 0.03, 3)
    p.brut = False
    # moteur
    p.boite((0, 1.42, 0.68), (0.34, 0.56, 0.32), 'acier', 0.03, 2)
    p.boite((0, 1.42, 0.90), (0.24, 0.50, 0.12), 'orange', 0.025, 3)
    p.cyl((0.0, 1.42, 0.955), (0.0, 1.42, 0.985), 0.03, 'noir', 14, 0.005)
    p.cyl((0.27, 1.55, 0.93), (0.27, 1.55, 1.02), 0.12, 'noir', 28, 0.012)
    p.tube(chemin([(0.27, 1.45, 0.97), (0.27, 1.25, 0.97), (0.10, 1.20, 0.90)], 0.06, 4), 0.030, 'caoutchouc', 10)
    p.boite((-0.36, 1.22, 0.92), (0.18, 0.26, 0.19), 'noir', 0.010)
    for d in (-0.07, 0.07):
        p.cyl((-0.36, 1.22 + d, 1.01), (-0.36, 1.22 + d, 1.035), 0.011, 'laiton', 10, 0.002)
    p.boite((0, 1.90, 0.80), (0.72, 0.05, 0.42), 'noir', 0.008)
    p.cyl((0, 1.80, 0.80), (0, 1.86, 0.80), 0.15, 'noir', 20, 0.01)
    p.cyl((0, 1.70, 0.62), (0, 1.75, 0.62), 0.07, 'acier', 20, 0.005)
    # attelage : la rotule tombe exactement sur layoutOf().rear
    p.boite((0, -2.10, 0.385), (0.07, 0.22, 0.05), 'noir', 0.008)
    p.tube(chemin([(0, -2.18, 0.385), (0, -2.31, 0.385), (0, -2.31, 0.435)], 0.05, 5), 0.020, 'acier', 12)
    p.cyl((0, -2.31, 0.41), (0, -2.31, 0.445), 0.014, 'chrome', 12)
    p.ellipsoide((0, -2.31, 0.46), (0.025, 0.025, 0.025), 'chrome', 18, 12)
    p.boite((0.12, -2.12, 0.42), (0.07, 0.05, 0.06), 'noir', 0.008)
    return p.finir()


# ------------------------------------------------------------------ poste de conduite
CADRANS = {'cadran_vitesse': (-X_SIEGE, 0.793, 1.222), 'cadran_tours': (-X_SIEGE - 0.146, 0.793, 1.216), 'cadran_jauges': (-X_SIEGE + 0.146, 0.793, 1.216)}


def tableau_de_bord():
    p = Piece('tableau_de_bord', extras={'dessus': 1.288, 'place_sherlock': [0.24, 0.885, 1.288], 'place_canard': [0.02, 0.885, 1.288]})

    def poutre(sec, x0, x1, mat, b=0.004):
        p.plaque(sec, ep=x1 - x0, mat=mat, b=b, M=repere((x1, 0, 0), (0, 1, 0), (0, 0, 1)))
    # corps passager, corps sous les compteurs
    corps = chemin([(1.0, 1.252), (0.955, 1.288), (0.815, 1.288), (0.796, 1.276), (0.796, 1.112), (0.830, 1.098), (0.830, 0.962), (0.90, 0.90), (1.0, 0.90)], [0.01, 0.03, 0.014, 0.010, 0.006, 0.006, 0.03, 0.02, 0], 3, True)
    poutre(corps, -0.168, 0.795, 'habitacle')
    bas = chemin([(1.0, 1.20), (0.815, 1.20), (0.815, 1.128), (0.838, 1.112), (0.838, 0.975), (0.90, 0.92), (1.0, 0.92)], 0.008, 2, True)
    poutre(bas, -0.795, -0.168, 'habitacle')
    # tablette basse
    poutre(chemin([(0.92, 0.905), (0.755, 0.915), (0.750, 0.945), (0.765, 0.945), (0.77, 0.928), (0.92, 0.920)], 0.004, 2, True), 0.02, 0.795, 'noir', 0.002)
    # combiné : casquette, joues, platine
    x0, x1 = -0.668, -0.168
    casq = chemin([(1.0, 1.250), (0.93, 1.300), (0.83, 1.334), (0.765, 1.334), (0.752, 1.322), (0.758, 1.310), (0.802, 1.300), (0.802, 1.20), (1.0, 1.20)], [0, 0.04, 0.03, 0.008, 0.006, 0.006, 0.004, 0, 0], 3, True)
    poutre(casq, x0, x1, 'habitacle', 0.006)
    joue = chemin([(0.83, 1.328), (0.765, 1.328), (0.758, 1.312), (0.775, 1.13), (0.80, 1.115), (0.83, 1.115)], 0.010, 3, True)
    poutre(joue, x0, x0 + 0.016, 'habitacle', 0.005)
    poutre(joue, x1 - 0.016, x1, 'habitacle', 0.005)
    p.plaque(rect(x0 + 0.012, 1.118, x1 - 0.012, 1.306, 0.01), ep=0.02, mat='habitacle', b=0.003, M=face_conducteur((0, 0.796, 0)))
    p.boite(((x0 + x1) / 2, 0.795, 1.121), (x1 - x0 - 0.01, 0.05, 0.016), 'habitacle', 0.006)
    for x in (x0 + 0.030, -X_SIEGE - 0.0815, -X_SIEGE + 0.0815, x1 - 0.030):
        for z in (1.142, 1.291):
            p.vis((x, 0.796, z), (0, -1, 0), 0.0035, 'noir', 0.0015)
    # flanc gauche : aérateur rond
    poutre(chemin([(1.0, 1.250), (0.95, 1.270), (0.83, 1.280), (0.808, 1.268), (0.808, 1.12), (1.0, 1.12)], [0, 0.03, 0.02, 0.01, 0.006, 0], 3, True), -0.795, x0, 'habitacle')
    aerateur(p, (-0.732, 0.806, 1.205), 0.09, 0.09)
    # aérateur central, comme sur la référence
    aerateur(p, (-0.098, 0.794, 1.205), 0.105, 0.105)
    aerateur(p, (0.735, 0.794, 1.205), 0.085, 0.105)
    # boîte à gants : panneau crème, bandes, soleil sur sommets, plaquette
    gx0, gx1, gz0, gz1 = -0.022, 0.672, 1.128, 1.272
    F = face_conducteur((0, 0.796, 0))
    p.plaque(rect(gx0 - 0.005, gz0 - 0.005, gx1 + 0.005, gz1 + 0.005, 0.012), ep=0.002, mat='noir', M=F @ Matrix.Translation((0, 0, 0.0012)))
    p.plaque(rect(gx0, gz0, gx1, gz1, 0.010), ep=0.010, mat='habitacle', b=0.003, M=F @ Matrix.Translation((0, 0, 0.007)))
    G = F @ Matrix.Translation((0, 0, 0.0074))
    zc = gz0 + 0.012
    p.aplat([(gx0 + 0.008, zc), (gx1 - 0.008, zc), (gx1 - 0.008, zc + 0.080), (0.60, zc + 0.080), (0.575, zc + 0.116), (0.30, zc + 0.116), (0.25, zc + 0.060), (gx0 + 0.008, zc + 0.060)], 'creme', G)
    for k, m in enumerate(('orange', 'ocre')):
        z = zc + 0.034 - k * 0.016
        p.aplat([(gx0 + 0.008, z), (0.262, z), (0.292, z + 0.026), (0.345, z + 0.026), (0.345, z + 0.040), (0.285, z + 0.040), (0.255, z + 0.014), (gx0 + 0.008, z + 0.014)], m, G, 0.0004)
        p.aplat([(0.53, z + 0.022), (gx1 - 0.008, z + 0.022), (gx1 - 0.008, z + 0.036), (0.53, z + 0.036)], m, G, 0.0004)
    c = V((0.445, zc + 0.062))
    p.aplat([(c.x + 0.040 * math.cos(a), c.y + 0.040 * math.sin(a)) for a in [2 * PI * k / 36 for k in range(36)]], 'orange', G, 0.0006)
    p.aplat([(0.325, zc + 0.006), (0.385, zc + 0.052), (0.405, zc + 0.040), (0.445, zc + 0.078), (0.490, zc + 0.036), (0.512, zc + 0.050), (0.572, zc + 0.006)], 'creme', G, 0.0009)
    p.aplat([(0.335, zc + 0.006), (0.385, zc + 0.045), (0.407, zc + 0.031), (0.445, zc + 0.070), (0.490, zc + 0.027), (0.512, zc + 0.042), (0.560, zc + 0.006)], 'vert', G, 0.0012)
    p.boite((0.325, 0.780, gz1 - 0.012), (0.07, 0.016, 0.012), 'chrome', 0.004)
    B = F @ Matrix.Translation((0.095, 1.2495, 0.0074))
    p.plaque(rect(-0.062, -0.0155, 0.062, 0.0155, 0.005), ep=0.0025, mat='laiton', b=0.0008, M=B @ Matrix.Translation((0, 0, 0.0025)))
    p.aplat(rect(-0.058, -0.0125, 0.058, 0.0125, 0.003), 'creme', B, 0.0029)
    p.texte('ROADER', B @ Matrix.Translation((0, 0, 0.0030)), 0.023, 'noir', 0.0003)
    for x in (-0.0535, 0.0535):
        p.vis(tuple(B @ V((x, 0, 0.0028))), (0, -1, 0), 0.0025, 'laiton', 0.0008)
    # platine de commandes : deux boutons, tirette, interrupteurs
    H = face_conducteur((0.055, 0.830, 1.030))
    p.plaque(rect(-0.115, -0.045, 0.115, 0.045, 0.010), ep=0.004, mat='habitacle', b=0.002, M=H @ Matrix.Translation((0, 0, 0.004)))
    for x in (-0.065, 0.065):
        bouton(p, H @ Matrix.Translation((x, 0, 0.004)), 0.017)
    p.cyl(tuple(H @ V((0, 0.0, 0.004))), tuple(H @ V((0, 0.0, 0.012))), 0.006, 'noir', 12, 0.001)
    p.boite(tuple(H @ V((0, 0.012, 0.012))), (0.005, 0.012, 0.018), 'chrome', 0.002)
    for x in (-0.108, 0.108):
        for z in (-0.038, 0.038):
            p.vis(tuple(H @ V((x, z, 0.004))), (0, -1, 0), 0.003, 'acier', 0.001)
    for k in range(4):
        x = 0.500 + k * 0.048
        p.plaque(rect(-0.019, -0.026, 0.019, 0.026, 0.004), ep=0.004, mat='noir', b=0.001, M=face_conducteur((x, 0.827, 1.035)))
        p.boite((x, 0.823, 1.035), (0.022, 0.014, 0.036), ('orange' if k == 3 else 'noir'), 0.004, M=None)
    # cendrier / vide-poche et combiné radio
    p.boite((0.735, 0.822, 1.035), (0.07, 0.020, 0.075), 'noir', 0.008)
    # dégivrage : fentes au pied du pare-brise
    for x in (-0.45, 0.0, 0.42):
        p.plaque(rect(-0.13, -0.009, 0.13, 0.009, 0.006), ep=0.003, mat='noir', M=Matrix.Translation((x, 0.972, 1.274 if x > -0.2 else 1.282)))
    # colonne de direction, commodos, clé et porte-clés
    ax = V((0, math.cos(INCL), -math.sin(INCL)))
    a, b = VOLANT + ax * 0.045, VOLANT + ax * 0.24
    p.cyl(a, b, 0.036, 'noir', 20, 0.006)
    p.cyl(VOLANT + ax * 0.02, VOLANT + ax * 0.30, 0.013, 'acier', 12)
    for s, l in ((-1, 0.15), (1, 0.15)):
        o = VOLANT + ax * 0.075
        p.tube([o + V((s * 0.03, 0, 0)), o + V((s * 0.10, -0.004, 0.012)), o + V((s * l, -0.012, 0.022))], [0.0055, 0.005, 0.0075], 'noir', 8)
    k0 = VOLANT + ax * 0.105 + V((0.034, 0, -0.004))
    p.cyl(k0, k0 + V((0.018, -0.006, 0)), 0.013, 'chrome', 16, 0.002)
    p.boite(tuple(k0 + V((0.030, -0.010, 0))), (0.026, 0.004, 0.020), 'laiton', 0.0015)
    p.tube([k0 + V((0.044, -0.012, -0.010 + 0)) + V((0.011 * math.cos(t), 0, 0.011 * math.sin(t))) for t in [2 * PI * i / 16 for i in range(16)]], 0.0012, 'chrome', 5, ferme=True)
    m = k0 + V((0.044, -0.013, -0.040))
    MM = face_conducteur(tuple(m))
    p.tour([(0, 0), (0.0185, 0), (0.0185, 0.0025), (0, 0.0025)], 'laiton', 24, MM)
    p.aplat(cercle(0, 0, 0.0168, 24), 'creme', MM, 0.0028)
    p.aplat(cercle(0.002, 0.003, 0.0075, 18), 'orange', MM, 0.0031)
    p.aplat([(-0.0145, -0.007), (-0.005, 0.003), (0, -0.001), (0.006, 0.005), (0.0145, -0.007)], 'vert', MM, 0.0034)
    return p.finir()


def aerateur(p, c, l, h):
    """Grille d'aération orientable : cadre, lamelles, molette."""
    x, y, z = c
    p.plaque(rect(-l / 2, -h / 2, l / 2, h / 2, 0.010), [rect(-l / 2 + 0.008, -h / 2 + 0.008, l / 2 - 0.008, h / 2 - 0.008, 0.006)], ep=0.014, mat='noir', b=0.002, M=face_conducteur((x, y - 0.007, z)))
    p.boite((x, y + 0.0005, z), (l - 0.014, 0.002, h - 0.014), 'noir', 0)
    n = 6
    for k in range(n):
        q = Matrix.Translation((x, y - 0.0045, z - h / 2 + 0.008 + (h - 0.016) * (k + 0.5) / n)) @ Matrix.Rotation(-0.5, 4, 'X')
        p.boite((0, 0, 0), (l - 0.018, 0.0095, 0.0022), 'noir', 0.0008, 1, q)
    p.boite((x, y - 0.0095, z), (0.007, 0.006, 0.014), 'noir', 0.002)


def bouton(p, M, r):
    """Bouton moleté à collerette chromée."""
    p.tour([(0, 0), (r * 1.25, 0), (r * 1.25, 0.002), (r * 1.1, 0.004), (0, 0.004)], 'noir', 28, M)
    n = 40
    an = [[V((rr * (1 + (0.035 if k % 2 else 0)) * math.cos(2 * PI * k / n), rr * (1 + (0.035 if k % 2 else 0)) * math.sin(2 * PI * k / n), h)) for k in range(n)] for rr, h in ((r, 0.004), (r, 0.018), (r * 0.94, 0.021))]
    p.loft(an, 'chrome', M=M)
    p.tour([(0, 0.0212), (r * 0.80, 0.0212), (r * 0.76, 0.0222), (0, 0.0222)], 'noir', 24, M)
    p.boite((0, r * 0.45, 0.0226), (0.002, r * 0.6, 0.001), 'creme', 0, M=M)


def cadran(nom, r):
    c = CADRANS[nom]
    jauges = nom == 'cadran_jauges'
    ex = {'rayon': r, 'angle_min': -120, 'angle_max': 120, 'max': 140 if nom == 'cadran_vitesse' else 6000}
    if jauges:
        ex = {'rayon': r, 'essence': [0, 0.008], 'temperature': [0, -0.040], 'angle_min': -50, 'angle_max': 50, 'echelle_aiguille': 0.5}
    p = Piece(nom, c, ex)
    M = face_conducteur(c)
    p.aplat(cercle(0, 0, r, 48), 'cadran', M, 0.0, uv=lambda q: (q.x / (2 * r) + 0.5, q.y / (2 * r) + 0.5))
    p.anneau([(r - 0.002, -0.002), (r + 0.0045, -0.002), (r + 0.0050, 0.006), (r + 0.0030, 0.0105), (r + 0.0002, 0.0108), (r - 0.002, 0.007)], 'chrome', 48, M)
    p.anneau([(r - 0.0045, 0.0), (r - 0.0015, 0.0), (r - 0.0015, 0.0075), (r - 0.0025, 0.0075)], 'noir', 40, M)
    polaire = lambda a, d, o=(0, 0): (o[0] + d * math.sin(math.radians(a)), o[1] + d * math.cos(math.radians(a)))

    def trait(a, d0, d1, e, mat='creme', o=(0, 0)):
        A, B = V(polaire(a, d0, o)), V(polaire(a, d1, o))
        n = V((B.y - A.y, A.x - B.x)).normalized() * e / 2
        p.aplat([tuple(A - n), tuple(A + n), tuple(B + n), tuple(B - n)], mat, M, 0.0006)

    if not jauges:
        maxi, gros, fin = (140, 20, 5) if nom == 'cadran_vitesse' else (60, 10, 2)
        for v in range(0, maxi + 1, fin):
            a = -120 + 240 * v / maxi
            g = v % gros == 0
            rouge = nom == 'cadran_tours' and v >= 50
            trait(a, r * (0.80 if g else 0.86), r * 0.93, 0.0016 if g else 0.0008, 'orange' if rouge else 'creme')
        for v in range(0, maxi + 1, gros):
            a = -120 + 240 * v / maxi
            q = polaire(a, r * (0.64 if maxi == 140 else 0.62))
            p.texte(str(v if maxi == 140 else v // 10), M @ Matrix.Translation((*q, 0.0006)), r * (0.165 if maxi == 140 else 0.20), 'creme', 0, 2)
        p.texte('km/h' if maxi == 140 else 'tr/min', M @ Matrix.Translation((0, -r * 0.52, 0.0006)), r * 0.16, 'creme', 0, 1)
        if maxi == 60:
            p.texte('x1000', M @ Matrix.Translation((0, -r * 0.70, 0.0006)), r * 0.13, 'creme', 0, 1)
    else:
        for o, g_, d_ in (((0, 0.008), 'V', 'P'), ((0, -0.040), 'F', 'C')):
            for i in range(9):
                a = -50 + 100 * i / 8
                bout = (i >= 7) if g_ == 'F' else (i <= 1)
                trait(a, 0.029 if i % 4 else 0.027, 0.033, 0.0013 if i % 4 == 0 else 0.0007, 'orange' if bout else 'creme', o)
            for a, t in ((-68, g_), (68, d_)):
                p.texte(t, M @ Matrix.Translation((*polaire(a, 0.0305, o), 0.0006)), 0.0095, 'creme', 0, 1)
        p.aplat(rect(-r * 0.93, -0.0030, r * 0.93, -0.0022), 'acier', M, 0.0006)
        # pictogrammes : pompe et thermomètre
        p.aplat(rect(-0.004, 0.0245, 0.002, 0.0325), 'creme', M, 0.0006)
        p.aplat(rect(-0.0028, 0.0290, 0.0008, 0.0315), 'cadran', M, 0.0010)
        p.aplat([(0.0028, 0.0265), (0.0038, 0.0265), (0.0038, 0.0315), (0.0028, 0.0325)], 'creme', M, 0.0006)
        p.aplat(rect(-0.0008, -0.0205, 0.0008, -0.0125), 'creme', M, 0.0006)
        p.aplat(cercle(0, -0.0215, 0.0021, 12), 'creme', M, 0.0006)
    return p.finir()


def aiguille():
    p = Piece('aiguille', extras={'longueur': 0.056})
    M = face_conducteur((0, 0, 0))
    p.plaque([(-0.0022, -0.014), (0.0022, -0.014), (0.0016, 0.045), (0.0004, 0.056), (-0.0004, 0.056), (-0.0016, 0.045)], ep=0.0012, mat='ocre', b=0.0003, seg=1, M=M @ Matrix.Translation((0, 0, 0.0045)))
    p.tour([(0, 0.0012), (0.0075, 0.0012), (0.0075, 0.0060), (0.0060, 0.0072), (0, 0.0074)], 'noir', 20, M)
    return p.finir()


def volant():
    """Volant trois branches, modelé debout ; pivot au moyeu, axe Y."""
    p = Piece('volant', VOLANT, extras={'axe': 'Y', 'inclinaison': INCL, 'rayon': R_VOLANT})
    M = face_conducteur(VOLANT)     # w vers le conducteur
    n, k = 60, 10
    an = []
    for i in range(n):
        a = 2 * PI * i / n
        e = V((math.cos(a), math.sin(a), 0))
        r = 0.0158 + 0.0006 * math.cos(a * 36)
        # légère forme de pouce aux prises
        an.append([e * (R_VOLANT + r * 0.94 * math.cos(b)) + V((0, 0, r * 1.05 * math.sin(b))) for b in [2 * PI * j / k for j in range(k)]])
    p.loft(an + [an[0]], 'noir', bouts=(False, False), M=M)
    # couture intérieure
    p.tube([M @ V((math.cos(a) * (R_VOLANT - 0.0148), math.sin(a) * (R_VOLANT - 0.0148), 0.004)) for a in [2 * PI * i / 60 for i in range(60)]], 0.0012, 'acier', 4, ferme=True)
    # branches : gauche, droite, bas, ajourées et cintrées vers le moyeu
    creux = lambda d: -0.030 * (1 - borne((d - 0.045) / (R_VOLANT - 0.045)) ** 1.5)
    for ang in (math.radians(-6), math.radians(186), math.radians(270)):
        R = M @ Matrix.Rotation(ang, 4, 'Z')
        L0, L1 = 0.035, R_VOLANT - 0.006
        bord = [(L0, -0.030), (0.07, -0.025), (0.13, -0.0185), (L1, -0.022), (L1, 0.022), (0.13, 0.0185), (0.07, 0.025), (L0, 0.030)]
        trous = [cercle(0.083, 0, 0.0135, 14), cercle(0.117, 0, 0.0112, 14), cercle(0.147, 0, 0.0088, 12)]
        p.plaque(bord, trous, ep=0.006, mat='noir', f=lambda x, y: (x, y, creux(x) + 0.003), b=0.0015, u=pas(L0, L1, 0.03), M=R)
    # moyeu et médaillon
    p.tour([(0, -0.055), (0.030, -0.055), (0.034, -0.050), (0.040, -0.034), (0.057, -0.026), (0.060, -0.018), (0.060, -0.004), (0.056, 0.004), (0.049, 0.008), (0.047, 0.005), (0, 0.005)], 'noir', 36, M)
    p.anneau([(0.0435, 0.004), (0.0485, 0.004), (0.0480, 0.0075), (0.0440, 0.0075)], 'chrome', 48, M)
    r = 0.0436
    p.aplat(cercle(0, 0, r, 48), 'creme', M, 0.0062)
    p.aplat([(0.002 + 0.0185 * math.cos(a), 0.008 + 0.0185 * math.sin(a)) for a in [2 * PI * i / 32 for i in range(32)]], 'orange', M, 0.0066)
    d = lambda y: math.sqrt(max(0, r * r - y * y))
    for y0, y1, m in ((-0.016, -0.011, 'orange'), (-0.0225, -0.0175, 'ocre')):
        p.aplat([(-d(y0), y0), (d(y0), y0), (d(y1), y1), (-d(y1), y1)], m, M, 0.0066)
    p.aplat([(-0.034, -0.0095), (-0.017, 0.0065), (-0.010, 0.0010), (0.002, 0.0130), (0.013, 0.0020), (0.018, 0.0060), (0.035, -0.0095)], 'creme', M, 0.0070)
    p.aplat([(-0.032, -0.0095), (-0.017, 0.0045), (-0.010, -0.0015), (0.002, 0.0105), (0.013, -0.0005), (0.018, 0.0038), (0.033, -0.0095)], 'vert', M, 0.0074)
    bas = [(r * math.cos(a), r * math.sin(a)) for a in [math.radians(lerp(214, 326, i / 16)) for i in range(17)]]
    p.aplat(bas, 'vert', M, 0.0066)
    for a in (30, 150, 270):
        q = V((0.0535 * math.cos(math.radians(a)), 0.0535 * math.sin(math.radians(a)), 0.0045))
        p.vis(tuple(M @ q), (0, -1, 0), 0.0032, 'acier', 0.002, 6)
    return p.finir()


def retro_central():
    c = V((0.02, 0.62, 1.672))
    oeil = V((-X_SIEGE, Y_SIEGE, Z_SIEGE + 0.72))
    n = ((oeil - c).normalized() + V((0, -1, -0.06)).normalized()).normalized()
    p, g = Piece('retro_central'), Piece('retro_central_glace', extras={'normale': list(n), 'centre': list(c), 'taille': [0.252, 0.066]})
    M = repere(c, V((0, 0, 1)).cross(n), (0, 0, 1))
    ov = lambda l, h, r: chemin([(-l, -h), (l, -h), (l * 1.0, h), (-l * 1.0, h)], r, 6, True)
    p.plaque(ov(0.133, 0.040, 0.024), [ov(0.126, 0.033, 0.018)], 0.016, 'noir', b=0.003, M=M @ Matrix.Translation((0, 0, 0.003)))
    p.loft([[V((a, b, w)) for a, b in ov(0.133 * k, 0.040 * k, 0.024 * k)] for k, w in ((0.99, -0.010), (0.96, -0.020), (0.80, -0.029), (0.5, -0.033))], 'noir', M=M)
    g.plaque(ov(0.1265, 0.0335, 0.018), ep=0.002, mat='chrome', M=M, uv=lambda q: (q.x / 0.253 + 0.5, q.y / 0.067 + 0.5))
    d = M @ V((0, 0, -0.03))
    p.ellipsoide(d, (0.014, 0.014, 0.014), 'noir', 12, 8)
    p.tube(chemin([d, d + V((0, 0.045, 0.03)), (0, 0.700, 1.79)], 0.02, 4), 0.009, 'noir', 8)
    p.boite((0, 0.700, 1.788), (0.05, 0.035, 0.03), 'noir', 0.008)
    # pare-soleil relevés
    for s in (-1, 1):
        p.boite((s * 0.40, 0.655, 1.805), (0.42, 0.15, 0.016), 'habitacle_clair', 0.007, 3, None)
        p.cyl((s * 0.17, 0.715, 1.800), (s * 0.63, 0.715, 1.800), 0.006, 'acier', 8)
    p.finir()
    g.finir()


# Dossiers : penchés de 11° vers l'arrière, côtes et passepoil vers l'avant. Les coussins ont leur beau côté sur +z.
INCLINE = math.radians(11)


def dossier(x, y, z):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(PI, 4, 'Z') @ Matrix.Rotation(PI / 2 - INCLINE, 4, 'X')


def siege_av():
    z0 = PLANCHER
    p = Piece('siege_av', (-X_SIEGE, Y_SIEGE, z0))
    p.M = Matrix.Translation((-X_SIEGE, Y_SIEGE + 0.15, 0))  # avancé sur ses glissières : le dos du passager, à l'aplomb du pivot, touche le dossier
    # glissières et socle
    for s in (-1, 1):
        p.boite((s * 0.17, -0.055, z0 + 0.012), (0.03, 0.38, 0.020), 'acier', 0.004)
        p.tube(chemin([(s * 0.17, 0.10, z0 + 0.02), (s * 0.17, 0.10, z0 + 0.13), (s * 0.17, -0.20, z0 + 0.13), (s * 0.17, -0.20, z0 + 0.02)], 0.03, 3), 0.012, 'noir', 8)
    p.boite((0, -0.055, z0 + 0.150), (0.44, 0.37, 0.04), 'noir', 0.012)
    # assise courte : son bord s'arrête avant les mollets des petites tailles
    coussin(p, Matrix.Translation((0, -0.055, z0 + 0.245)) @ Matrix.Rotation(0.05, 4, 'X'), 0.48, 0.40, 0.155, 9)
    D = dossier(0, -0.279, z0 + 0.60)
    coussin(p, D, 0.47, 0.60, 0.125, 9)
    p.boite((0, 0, -0.068), (0.43, 0.56, 0.03), 'noir', 0.014, 2, D)
    for s in (-1, 1):
        p.cyl(D @ V((s * 0.07, 0.28, -0.02)), D @ V((s * 0.07, 0.38, -0.02)), 0.007, 'chrome', 8)
        p.cyl((s * 0.245, -0.215, z0 + 0.27), (s * 0.262, -0.215, z0 + 0.27), 0.035, 'noir', 18, 0.004)
    coussin(p, D @ Matrix.Translation((0, 0.425, -0.012)), 0.27, 0.15, 0.09, 5)
    return p.finir()


def coussin(p, M, l, L, h, cotes):
    """Coussin en velours côtelé : bourrelets dans le sens de la longueur, passepoil ocre."""
    n = cotes * 4
    haut = []
    LL = [-1, -0.97, -0.86, 0, 0.86, 0.97, 1]
    for t in LL:
        k = (1 - abs(t) ** 7) ** 0.5 if abs(t) < 1 else 0
        an = []
        for i in range(n + 1):
            x = i / n * 2 - 1
            e = (1 - abs(x) ** 7) ** 0.5 if abs(x) < 1 else 0
            bour = abs(math.sin(PI * (i / 4))) ** 0.6 * 0.012
            an.append(V((x * l / 2, t * L / 2, h / 2 * (0.25 + 0.75 * e * k) + bour * e * k)))
        for i in range(n, -1, -4):
            x = i / n * 2 - 1
            an.append(V((x * l / 2 * 0.99, t * L / 2 * 0.99, -h / 2 * (0.45 + 0.55 * k * ((1 - abs(x) ** 7) ** 0.5 if abs(x) < 1 else 0)))))
        haut.append(an)
    p.loft(haut, 'velours', M=M)
    b = chemin([(-l / 2, -L / 2, h * 0.115), (l / 2, -L / 2, h * 0.115), (l / 2, L / 2, h * 0.115), (-l / 2, L / 2, h * 0.115)], 0.012, 3, True)
    p.tube([M @ q for q in b], 0.0045, 'ocre', 6, ferme=True)


def siege_caisse():
    """La caisse en plastique du début, retournée, avec un vieux coussin ficelé dessus."""
    z0 = PLANCHER
    p = Piece('siege_caisse', (-X_SIEGE, Y_SIEGE, z0))
    p.M = Matrix.Translation((-X_SIEGE, Y_SIEGE + 0.14, z0))
    l, L, h = 0.42, 0.30, 0.275
    e = 0.008
    for (o, ax, w) in (((0, -L / 2, 0), (1, 0, 0), l), ((0, L / 2, 0), (-1, 0, 0), l), ((l / 2, 0, 0), (0, 1, 0), L), ((-l / 2, 0, 0), (0, -1, 0), L)):
        trous = []
        nc = 6 if w > 0.4 else 5
        for i in range(nc):
            for j in range(3):
                x = (i + 0.5) / nc * (w - 0.05) - (w - 0.05) / 2
                if j == 2 and abs(x) < 0.07:
                    continue
                z = 0.055 + j * 0.068
                trous.append(rect(x - 0.021, z - 0.022, x + 0.021, z + 0.022, 0.006, 1))
        trous.append(rect(-0.055, 0.168, 0.055, 0.205, 0.014, 3))
        p.plaque(rect(-w / 2, 0, w / 2, h), trous, ep=e, mat='plastique', M=repere(o, ax, (0, 0, 1)))
        for z in (0.012, 0.232, h - 0.012):
            a = V(o) + V(ax).cross(V((0, 0, 1))) * 0.004 + V((0, 0, z))
            p.boite(tuple(a), (abs(ax[0]) * w + 0.012, abs(ax[1]) * w + 0.012, 0.016), 'plastique', 0.004)
    for a in (-1, 1):
        for b in (-1, 1):
            p.boite((a * (l / 2 - 0.004), b * (L / 2 - 0.004), h / 2), (0.026, 0.026, h), 'plastique', 0.008)
    # fond de la caisse, devenu l'assise
    for i in range(6):
        p.boite((0, -L / 2 + 0.025 + i * 0.05, h - 0.004), (l - 0.01, 0.018, 0.010), 'plastique', 0.003)
    for i in range(6):
        p.boite((-l / 2 + 0.045 + i * 0.066, 0, h - 0.005), (0.016, L - 0.01, 0.008), 'plastique', 0.002)
    # coussin rapiécé et ficelle
    import random
    rnd = random.Random(3)
    n = 28
    an = []
    for t in [-1, -0.97, -0.85, -0.5, -0.15, 0.2, 0.55, 0.86, 0.97, 1]:
        k = (1 - abs(t) ** 5) ** 0.5 if abs(t) < 1 else 0
        an.append([V((math.copysign(abs(math.cos(a)) ** 0.45, math.cos(a)) * 0.195, t * 0.14, h + 0.024 + (0.021 * k + 0.004) * math.copysign(abs(math.sin(a)) ** 0.6, math.sin(a)) + (0.003 * math.sin(7 * a + t * 9) if math.sin(a) > 0 else 0))) for a in [2 * PI * i / n for i in range(n)]])
    p.loft(an, 'tissu')
    p.plaque(rect(-0.035, -0.03, 0.035, 0.03, 0.004), ep=0.003, mat='ocre', b=0.001, M=Matrix.Translation((0.09, 0.05, h + 0.0505)) @ Matrix.Rotation(0.3, 4, 'Z'))
    for x in (-0.10, 0.02):
        p.tube(chemin([(x, -L / 2 - 0.008, 0.20), (x, -L / 2 - 0.006, h + 0.022), (x, -0.10, h + 0.051), (x, 0.10, h + 0.051), (x, L / 2 + 0.006, h + 0.022), (x, L / 2 + 0.008, 0.20)], 0.02, 3), 0.003, 'bois_clair', 6)
    # dossier de fortune : planche et sangle sur deux tasseaux
    D = Matrix.Translation((0, -0.21, 0.25)) @ Matrix.Rotation(INCLINE, 4, 'X')
    for x in (-0.15, 0.15):
        p.boite((x, 0, 0.12), (0.035, 0.03, 0.70), 'bois', 0.004, M=D)
    for z in (0.19, 0.305, 0.42):
        p.boite((0, 0.022, z), (0.42, 0.018, 0.090), 'bois_clair', 0.004, M=D)
        for x in (-0.15, 0.15):
            p.vis(D @ V((x, 0.031, z)), D.to_3x3() @ V((0, 1, 0)), 0.005, 'acier', 0.002)
    return p.finir()


def banquette_ar():
    p = Piece('banquette_ar', extras={'places': 2})
    y, z0 = -0.67, PLANCHER
    p.boite((0, y - 0.05, z0 + 0.09), (1.10, 0.36, 0.16), 'noir', 0.012)
    for s in (-1, 1):
        coussin(p, Matrix.Translation((s * 0.286, y - 0.045, z0 + 0.245)) @ Matrix.Rotation(0.05, 4, 'X'), 0.565, 0.41, 0.15, 9)
        D = dossier(s * 0.286, y - 0.249, z0 + 0.56)
        coussin(p, D, 0.565, 0.54, 0.12, 9)
        p.boite((0, 0, -0.065), (0.53, 0.51, 0.02), 'noir', 0.008, 2, D)
        p.boite((s * 0.12, y + 0.02, z0 + 0.335), (0.03, 0.06, 0.035), 'noir', 0.006)
        p.boite((s * 0.12, y + 0.05, z0 + 0.342), (0.018, 0.012, 0.014), 'orange', 0.003)
    return p.finir()


def levier():
    p = Piece('levier')
    o = V((0.0, 0.50, PLANCHER + 0.095))
    p.tour([(0.075, 0), (0.070, 0.012), (0.045, 0.030), (0.050, 0.038), (0.030, 0.058), (0.034, 0.066), (0.016, 0.088), (0, 0.090)], 'caoutchouc', 24, Matrix.Translation(o))
    t = V((-0.02, 0.40, 0.93))
    p.tube([o + V((0, 0, 0.05)), o + V((0, -0.02, 0.18)), t], [0.009, 0.0085, 0.007], 'chrome', 10)
    p.ellipsoide(t + V((0, 0, 0.012)), (0.024, 0.024, 0.026), 'noir', 20, 14)
    p.tour([(0, 0), (0.013, 0), (0.0125, 0.0015), (0, 0.0015)], 'creme', 20, Matrix.Translation(t + V((0, 0, 0.0365))))
    # frein à main, bien rangé contre le tunnel
    b = V((0.09, 0.18, PLANCHER + 0.10))
    p.boite(tuple(b), (0.035, 0.16, 0.03), 'noir', 0.008)
    p.tube([b + V((0, -0.05, 0.01)), b + V((0, 0.08, 0.05)), b + V((0, 0.20, 0.115))], [0.010, 0.011, 0.013], 'noir', 10)
    p.cyl(b + V((0, 0.20, 0.115)), b + V((0, 0.212, 0.122)), 0.006, 'chrome', 10)
    return p.finir()


def radio_bord():
    c = (0.300, 0.828, 1.030)
    p = Piece('radio_bord', extras={'centre': list(c)})
    M = face_conducteur(c)
    p.boite((0, 0, -0.02), (0.205, 0.072, 0.052), 'noir', 0.006, 2, M)
    p.plaque(rect(-0.106, -0.040, 0.106, 0.040, 0.007), ep=0.005, mat='noir', b=0.002, M=M @ Matrix.Translation((0, 0, 0.007)))
    for x in (-0.080, 0.080):
        bouton(p, M @ Matrix.Translation((x, 0.002, 0.007)), 0.0145)
    p.plaque(rect(-0.050, 0.000, 0.050, 0.028, 0.003), ep=0.003, mat='chrome', b=0.001, M=M @ Matrix.Translation((0, 0, 0.0085)))
    p.aplat(rect(-0.046, 0.003, 0.046, 0.025, 0.002), 'lampe', M, 0.0088)
    for i in range(13):
        x = -0.040 + i * 0.080 / 12
        p.aplat(rect(x - 0.0004, 0.005, x + 0.0004, 0.012 if i % 3 else 0.016), 'noir', M, 0.0091)
    for i, t in enumerate(('88', '92', '96', '100', '104')):
        p.texte(t, M @ Matrix.Translation((-0.040 + i * 0.020, 0.0205, 0.0091)), 0.0058, 'noir', 0, 1)
    p.boite((0.012, 0.014, 0.0095), (0.0012, 0.020, 0.0012), 'orange', 0, M=M)
    for i in range(5):
        p.boite((-0.040 + i * 0.020, -0.016, 0.010), (0.017, 0.013, 0.010), 'creme' if i != 2 else 'orange', 0.002, 2, M)
    p.texte('RIVES FM', M @ Matrix.Translation((0, -0.031, 0.0073)), 0.0075, 'creme', 0, 1)
    return p.finir()


def canard_bord():
    c = V((0.02, 0.885, 1.2875))
    p = Piece('canard_bord', c)
    p.M = Matrix.Translation(c) @ Matrix.Rotation(PI - 0.25, 4, 'Z')     # il regarde le conducteur
    # corps en révolution déformée : ventre rond, queue relevée
    n = 20
    an = []
    for i in range(11):
        t = i / 10
        r = math.sin(PI * min(1, t * 0.93 + 0.05)) ** 0.62 * 0.044
        z = 0.0 + 0.064 * t
        an.append([V((r * 0.93 * math.cos(a), r * 1.16 * math.sin(a) - 0.004 - (0.012 * t ** 2 if math.sin(a) < -0.3 else 0), z + (0.016 * t * max(0, -math.sin(a)) ** 3))) for a in [2 * PI * k / n for k in range(n)]])
    p.loft(an, 'ocre')
    for s in (-1, 1):
        p.ellipsoide((s * 0.038, -0.008, 0.036), (0.010, 0.026, 0.017), 'ocre', 14, 8, Matrix.Rotation(-0.35, 4, 'X'))
        p.ellipsoide((s * 0.0125, 0.0335, 0.092), (0.0042, 0.003, 0.0052), 'noir', 10, 8)
        p.ellipsoide((s * 0.0118, 0.0360, 0.0938), (0.0013, 0.001, 0.0014), 'email', 8, 6)
    p.ellipsoide((0, 0.008, 0.088), (0.031, 0.030, 0.030), 'ocre', 18, 12)
    # bec
    p.ellipsoide((0, 0.040, 0.0835), (0.0125, 0.013, 0.0042), 'orange', 16, 8, Matrix.Rotation(0.18, 4, 'X'))
    p.ellipsoide((0, 0.038, 0.0785), (0.0095, 0.010, 0.0032), 'orange', 16, 8, Matrix.Rotation(-0.1, 4, 'X'))
    # bonnet d'aviateur : calotte, oreillettes, lunettes
    C = Matrix.Translation((0, 0.006, 0.090)) @ Matrix.Rotation(0.42, 4, 'X')
    p.tour([(0.0335 * math.cos(a), 0.0325 * math.sin(a)) for a in [PI / 2 * i / 8 for i in range(-1, 9, 2)]][:-1] + [(0, 0.0325)], 'cheveux', 20, C)
    p.anneau([(0.0325, -0.008), (0.0352, -0.007), (0.0355, -0.003), (0.0330, -0.002)], 'bois', 20, C)
    for s in (-1, 1):
        p.ellipsoide((s * 0.0305, 0.004, 0.079), (0.0050, 0.0120, 0.0165), 'cheveux', 14, 8)
        L = Matrix.Translation((s * 0.0140, 0.0290, 0.1085)) @ Matrix.Rotation(-PI / 2 + 0.62, 4, 'X') @ Matrix.Rotation(s * 0.25, 4, 'Y')
        p.anneau([(0.0092, 0), (0.0125, 0), (0.0125, 0.005), (0.0098, 0.006)], 'laiton', 20, L)
        p.tour([(0.0098, 0.001), (0.0085, 0.004), (0.004, 0.0056), (0, 0.006)], 'cadran', 20, L)
    p.tube([C @ V((0.0345 * math.cos(a), 0.0345 * math.sin(a), 0.004)) for a in [2 * PI * k / 20 for k in range(20)]], 0.0028, 'bois', 5, ferme=True)
    return p.finir()


# ------------------------------------------------------------------ mains
def main(s):
    """Main refermée sur la jante, manche vert sapin et poignet ocre. s = -1 à gauche."""
    th = math.radians(160 if s < 0 else 20)
    U, A = V((0, math.sin(INCL), math.cos(INCL))), V((0, -math.cos(INCL), math.sin(INCL)))
    X = V((1, 0, 0))
    R = X * math.cos(th) + U * math.sin(th)
    T = (X * -math.sin(th) + U * math.cos(th)) * (1 if s > 0 else -1)
    O = VOLANT + R * R_VOLANT
    pol = lambda phi, r, t: O + (R * math.cos(math.radians(phi)) + A * math.sin(math.radians(phi))) * r + T * t

    bm = bmesh.new()

    def boule(c, r):
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation(c))

    def os_(a, b, ra, rb):
        d = (b - a).length
        M = dans_axe(a, b) @ Matrix.Translation((0, 0, d / 2))
        bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=ra, radius2=rb, depth=d, matrix=M)
        boule(a, ra)
        boule(b, rb)

    poignet = O + A * 0.076 + R * 0.028 - T * 0.062
    coude = V((-X_SIEGE + s * (0.27 if s < 0 else 0.29), 0.20, 0.965))
    dv = (coude - poignet).normalized()
    doigts = ((0.034, 0.0094, 34, 0.0435, 1.0), (0.0125, 0.0099, 30, 0.0465, 1.0), (-0.0095, 0.0095, 28, 0.0450, 0.98), (-0.030, 0.0083, 28, 0.0410, 0.92))
    for i, (t, r, phi, rk, k) in enumerate(doigts):
        mcp = pol(phi, rk, t + 0.004)
        pip = pol(-52, 0.0405 * k, t + 0.002)
        dip = pol(-118, 0.0295 * k, t - 0.001)
        bout = pol(-182, 0.0250, t - 0.002)
        os_(mcp, pip, r * 1.16, r * 1.04)
        os_(pip, dip, r * 1.05, r * 0.94)
        os_(dip, bout, r * 0.94, r * 0.80)
        base = poignet + T * (0.020 - i * 0.014) + R * 0.004
        os_(base, mcp - A * 0.002, 0.0165, r * 1.36)
        boule(mcp + A * 0.0015 + R * 0.0015, r * 1.28)
    # paume, éminence du pouce, talon
    milieu = sum((pol(p_, rk, t) for t, _, p_, rk, _ in doigts), V((0, 0, 0))) / 4
    os_(poignet + T * 0.006 - R * 0.004, milieu - R * 0.014 + A * 0.006, 0.020, 0.018)
    os_(poignet - T * 0.012, pol(48, 0.040, -0.026), 0.0175, 0.015)
    cmc, mcpp, ip, boutp = poignet - R * 0.018 + T * 0.022, pol(104, 0.036, -0.006), pol(126, 0.0305, 0.026), pol(138, 0.0275, 0.051)
    os_(cmc, mcpp, 0.0165, 0.0135)
    os_(mcpp, ip, 0.0128, 0.0108)
    os_(ip, boutp, 0.0108, 0.0086)
    os_(cmc + R * 0.006, pol(62, 0.040, 0.012), 0.014, 0.0115)     # palmure pouce-index
    os_(poignet + T * 0.004, poignet + dv * 0.09, 0.0290, 0.0310)
    me = bpy.data.meshes.new('main')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('main', me)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('voxel', 'REMESH')
    m.mode, m.voxel_size = 'VOXEL', 0.0018
    m = o.modifiers.new('lisse', 'SMOOTH')
    m.factor, m.iterations = 0.5, 9
    m = o.modifiers.new('reduit', 'DECIMATE')
    m.ratio = 0.036
    m = o.modifiers.new('lisse2', 'SMOOTH')
    m.factor, m.iterations = 0.3, 1

    p = Piece('main_' + ('G' if s < 0 else 'D'), O, {'angle': 160 if s < 0 else 20}, angle=80)
    p.fusionner(o, 'peau')
    # ongle du pouce
    d = (boutp - ip).normalized()
    nn = (pol(138, 0.05, 0.05) - pol(138, 0.02, 0.05)).normalized()
    p.ellipsoide(boutp + nn * 0.0062 - d * 0.001, (0.0056, 0.0070, 0.0016), 'peau', 14, 8, repere((0, 0, 0), d.cross(nn), d))
    # poignet côtelé
    q0 = poignet + dv * 0.008
    B = dans_axe(q0, coude)
    n = 44
    an = []
    for h, r in ((0.0, 0.0335), (-0.002, 0.0365), (0.002, 0.0385), (0.020, 0.0395), (0.040, 0.0395), (0.046, 0.0380)):
        an.append([V((r * (1 + (0.022 if k % 2 else -0.010)) * math.cos(2 * PI * k / n), r * 0.90 * (1 + (0.022 if k % 2 else -0.010)) * math.sin(2 * PI * k / n), h)) for k in range(n)])
    p.loft(an, 'ocre', M=B, bouts=(True, False))
    # manche, plis de tissu
    L = (coude - q0).length
    n, N = 24, 20
    an = []
    for i in range(N + 1):
        t = i / N
        h = 0.040 + (L + 0.02) * t
        r = lerp(0.0420, 0.060, t ** 0.7)
        if i == 0:
            an.append([V((0.0385 * math.cos(a), 0.036 * math.sin(a), h)) for a in [2 * PI * k / n for k in range(n)]])
            r = 0.0435
        an.append([V(((r + pli(t, a, s)) * math.cos(a), (r * 0.94 + pli(t, a, s)) * math.sin(a), h)) for a in [2 * PI * k / n for k in range(n)]])
    p.loft(an, 'vert', M=B)
    return p.finir()


def pli(t, a, s):
    k = borne(t * 6)
    return k * (0.0030 * math.sin(t * 34 + 2.2 * math.sin(a + s)) + 0.0022 * math.sin(t * 58 + 3 * a) + 0.0016 * math.sin(3 * a + t * 9))


# ------------------------------------------------------------------ roues
def pneu(p, r, l, usure=0.0, M=None, fin=True):
    """Pneu à crampons autour de Z : carcasse et deux rangs de pavés de chaque côté."""
    h = 0.016 * (1 - usure)
    rc = r - h
    w = l / 2
    prof = [(0.205, -w * 0.72), (0.222, -w * 0.90), (0.265, -w * 1.0), (0.310, -w * 0.985), (rc - 0.010, -w * 0.90), (rc, -w * 0.72), (rc, w * 0.72), (rc - 0.010, w * 0.90), (0.310, w * 0.985), (0.265, w * 1.0), (0.222, w * 0.90), (0.205, w * 0.72)]
    p.anneau(prof, 'caoutchouc', 40 if fin else 32, M)
    M = M or Matrix.Identity(4)
    n = 20
    for k in range(n):
        for s in (-1, 1):
            a = 2 * PI * (k + (0.5 if s > 0 else 0)) / n
            Rz = M @ Matrix.Rotation(a, 4, 'Z')
            # pavé central en chevron
            c = (rc + h / 2 - 0.003, 0, s * w * 0.27)
            p.boite((0, 0, 0), (h + 0.006, 0.066, w * 0.40), 'caoutchouc', 0.004 if fin else 0, 1, Rz @ Matrix.Translation(c) @ Matrix.Rotation(s * 0.38, 4, 'X'))
            # pavé d'épaule qui descend sur le flanc
            R2 = M @ Matrix.Rotation(a + PI / n, 4, 'Z')
            y = 0.036
            e = [(rc - 0.004, w * 0.56), (r - usure * 0.012, w * 0.56), (r - 0.003 - usure * 0.012, w * 0.90), (r - 0.020, w * 1.03), (r - 0.052, w * 1.07), (r - 0.056, w * 0.93)]
            p.loft([[V((x, yy, s * z)) for x, z in e] for yy in (-y, y)], 'caoutchouc', M=R2)


def voile(p, mat, M, ep=0.005):
    """Disque galbé : chaque secteur de 45° entoure une lumière ovale."""
    galbe = lambda r: interp([(0.0, 0.062), (0.070, 0.062), (0.085, 0.048), (0.118, 0.036), (0.150, 0.052), (0.186, 0.028)], r)
    bm = bmesh.new()
    secteurs, tours = 8, 32
    pt = lambda r, a, z=0.0: bm.verts.new((r * math.cos(a), r * math.sin(a), galbe(r) - z))
    for z in (0.0, ep):
        anneaux = [[pt(r, 2 * PI * k / tours, z) for k in range(tours)] for r in (0.034, 0.070, 0.085, 0.108)]
        dehors = [pt(0.187, 2 * PI * k / tours, z) for k in range(tours)]
        for A, B in zip(anneaux, anneaux[1:]):
            for k in range(tours):
                bm.faces.new((A[k], A[(k + 1) % tours], B[(k + 1) % tours], B[k]))
        for q in range(secteurs):
            am = 2 * PI * (q + 0.5) / secteurs
            ro = []
            for j in range(12):
                t = 2 * PI * j / 12
                r, a = 0.144 + 0.0185 * math.cos(t), am + 0.0275 / 0.144 * math.sin(t)
                ro.append(pt(r, a, z))
            i0 = q * 4
            ext = [dehors[(i0 + j) % tours] for j in range(5)]
            inte = [anneaux[-1][(i0 + j) % tours] for j in range(5)]
            # t = 0 pointe vers l'extérieur, t croissant vers les angles croissants
            bm.faces.new((ext[2], ext[3], ro[1], ro[0])); bm.faces.new((ext[1], ext[2], ro[0], ro[11]))
            bm.faces.new((ext[3], ext[4], ro[2], ro[1])); bm.faces.new((ext[0], ext[1], ro[11], ro[10]))
            bm.faces.new((ext[4], inte[4], ro[4], ro[3], ro[2])); bm.faces.new((inte[0], ext[0], ro[10], ro[9], ro[8]))
            bm.faces.new((inte[4], inte[3], ro[5], ro[4])); bm.faces.new((inte[1], inte[0], ro[8], ro[7]))
            bm.faces.new((inte[3], inte[2], ro[6], ro[5])); bm.faces.new((inte[2], inte[1], ro[7], ro[6]))
            LUM.append(ro)
    # parois des lumières
    for q in range(secteurs):
        A, B = LUM[q], LUM[q + secteurs]
        for j in range(12):
            bm.faces.new((A[j], A[(j + 1) % 12], B[(j + 1) % 12], B[j]))
    LUM.clear()
    p.ajouter(bm, mat, M=M)


LUM = []


def jante(p, mat, ext, M, moyeu=True, ecrous=6):
    """Jante tôle ajourée. ext : côté extérieur (+Z local)."""
    p.anneau([(0.205, -0.086), (0.216, -0.090), (0.216, -0.080), (0.206, -0.066), (0.190, -0.05), (0.186, 0.02), (0.198, 0.060), (0.208, 0.072), (0.218, 0.080), (0.218, 0.090), (0.210, 0.092),
              (0.194, 0.068), (0.180, 0.020), (0.182, -0.055)], mat, 40 if moyeu else 32, M)
    # voile embouti, percé de huit lumières, construit par secteurs pour rester léger
    voile(p, mat, M)
    for k in range(6):
        if k >= ecrous:
            continue
        a = 2 * PI * k / 6
        q = M @ V((0.053 * math.cos(a), 0.053 * math.sin(a), 0.061))
        d = (M.to_3x3() @ V((0, 0, 1))).normalized()
        p.cyl(q, q + d * 0.013, 0.0095, 'acier', 6, 0.002)
        p.cyl(q, q + d * 0.021, 0.005, 'acier', 8, 0.001)
    # valve
    a = PI / 8 * 3
    p.cyl(M @ V((0.176 * math.cos(a), 0.176 * math.sin(a), 0.030)), M @ V((0.166 * math.cos(a), 0.166 * math.sin(a), 0.060)), 0.0035, 'noir', 8)
    p.tour([(0, -0.06), (0.06, -0.06), (0.06, 0.02), (0.034, 0.03), (0.034, 0.058), (0, 0.058)], 'acier', 20, M)
    if moyeu:
        p.tour([(0.036, 0.056), (0.035, 0.082), (0.030, 0.090), (0.014, 0.093), (0, 0.093)], 'noir', 24, M)


VERS_X = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1)))


def roue(nom, rouillee=False):
    p = Piece(nom, extras={'axe': 'X', 'rayon': RR, 'exterieur': '+X'}, angle=32)
    pneu(p, RR, 0.215, 0.5 if rouillee else 0.0, VERS_X, not rouillee)
    jante(p, 'apprêt' if rouillee else 'jante', 1, VERS_X, moyeu=not rouillee, ecrous=4 if rouillee else 6)
    if rouillee:
        # fil de fer et rustine : on a fait avec ce qu'on avait
        p.plaque(rect(-0.03, -0.022, 0.03, 0.022, 0.008), ep=0.003, mat='noir', b=0.001, M=repere((0.111, 0.0, 0.27), (0, 1, 0), (0, 0, 1)))
    return p.finir()


def roue_secours():
    c = (0.36, -2.185, 1.02)
    p = Piece('roue_secours', extras={'centre': list(c)}, angle=32)
    M = repere(c, (1, 0, 0), (0, 0, 1))
    pneu(p, RR, 0.20, 0.15, M, False)
    jante(p, 'jante', 1, M, moyeu=False, ecrous=3)
    p.boite((c[0], Y_DOS - 0.03, c[2]), (0.10, 0.06, 0.30), 'noir', 0.008)
    # housse : bandeau crème à l'emblème
    p.tour([(0, 0.066), (0.128, 0.066), (0.128, 0.070), (0, 0.072)], 'creme', 40, M)
    motif(p, M @ Matrix.Translation((0, 0.0, 0.0725)), 0.17, 0.15, (0.6, 0.62, 0.26))
    return p.finir()


# ------------------------------------------------------------------ tout construire
def construire():
    caisse(); plancher(); chassis(); capot(); aile(-1); aile(1); porte(-1); porte(1); toit()
    face_avant(); pare_chocs(); pare_chocs_ar()
    for nom, s, y in (('elargisseur_AVG', -1, Y_AV), ('elargisseur_AVD', 1, Y_AV), ('elargisseur_ARG', -1, Y_AR), ('elargisseur_ARD', 1, Y_AR)):
        elargisseur(nom, s, y)
    for n in ('phares_rondes', 'phares_carrees', 'phares_escamotables'):
        phares(n)
    feux_arriere(); clignotants(); retro(-1); retro(1); vitres(); essuie_glaces(); galerie(); galerie_charge(); echelle(); plaque_()
    tableau_de_bord(); cadran('cadran_vitesse', 0.074); cadran('cadran_tours', 0.056); cadran('cadran_jauges', 0.056); aiguille(); volant(); retro_central()
    siege_av(); siege_caisse(); banquette_ar(); levier(); garniture(-1); garniture(1); radio_bord(); canard_bord(); main(-1); main(1)
    roue('roue'); roue('roue_rouillee', True); roue_secours()


if __name__ == '__main__':
    vider()
    construire()
    exporter('vehicules.glb')
