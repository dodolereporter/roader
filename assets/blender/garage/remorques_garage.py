"""Nouvelles remorques du garage : une par lancement, toutes sur le même jeu de timon, essieu, feux et béquilles.

Usage : blender -b --python-exit-code 1 -P remorques_garage.py -- porte_voiture|serre|sauna|scene|goutte|bateau|citerne|chambre
Repère : origine au sol au centre du plancher, avant (timon) vers +Y. Un GLB par remorque : remorque_<clé>.glb.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coque import *

RR = 0.33                                      # rayon des roues de la famille « route »


# ------------------------------------------------------------------ train commun
def profil(p, a, b, l, h, mat='noir', r=0.006):
    """Tube rectangulaire de a à b."""
    a, b = V(a), V(b)
    d = (b - a).normalized()
    x = d.cross(V((0, 0, 1))) if abs(d.z) < 0.95 else V((1, 0, 0))
    x.normalize()
    M = Matrix((x, d, x.cross(d))).transposed().to_4x4()
    M.translation = (a + b) / 2
    p.boite((0, 0, 0), (l, (b - a).length, h), mat, r, 2, M)


def timon(L, zc, l=0.62, ecart=0.62, tete=0.46):
    """Timon en A, tête d'attelage à poignée, roue jockey, frein, câble et chaînes. L : demi-longueur du plancher."""
    p = Piece('fleche', (0, L, 0), {'attelage': [0, 1.10, tete]})
    y1 = L + 1.10
    for s in (-1, 1):
        profil(p, (s * ecart, L - 0.55, zc), (s * 0.045, y1 - 0.22, tete + 0.005), 0.060, 0.090)
    p.boite((0, y1 - 0.30, tete + 0.002), (0.15, 0.30, 0.012), 'noir', 0.003)
    # tête : corps embouti, poignée, soufflet
    solide(p, lambda P: union(inter((np.abs(P[:, 0]) - 0.036, np.abs(P[:, 1] + 0.10) - 0.13, np.abs(P[:, 2] - 0.035) - 0.034), 0.018), ellipsoide(P, (0, 0, 0.030), (0.046, 0.054, 0.046)), 0.02), (-0.06, -0.25, -0.03), (0.06, 0.07, 0.10), 0.0075, 'acier', 1500, T(0, y1, tete))
    p.tube(chemin([(0, y1 - 0.02, tete + 0.075), (0, y1 - 0.05, tete + 0.115), (0, y1 - 0.20, tete + 0.120)], 0.02, 4), 0.010, 'plastique', 10)
    for k in range(6):
        p.anneau([(0.022, -0.010), (0.034, 0), (0.022, 0.010)], 'caoutchouc', 20, T(0, y1 - 0.25 - k * 0.021, tete + 0.035) @ R(PI / 2, 'X'))
    p.cyl((0, y1 - 0.24, tete + 0.035), (0, y1 - 0.52, tete + 0.035), 0.021, 'acier', 16)
    # frein à main
    p.boite((0.055, y1 - 0.46, tete + 0.05), (0.010, 0.10, 0.09), 'acier', 0.002)
    p.tube([(0.055, y1 - 0.46, tete + 0.07), (0.055, y1 - 0.40, tete + 0.19), (0.055, y1 - 0.30, tete + 0.30)], 0.009, 'acier', 10)
    p.tube([(0.055, y1 - 0.315, tete + 0.285), (0.055, y1 - 0.24, tete + 0.365)], 0.014, 'noir', 10)
    # roue jockey
    x, y = -0.115, y1 - 0.50
    p.cyl((x, y, 0.21), (x, y, tete + 0.42), 0.024, 'acier', 18, 0.002)
    p.cyl((x, y, tete - 0.09), (x, y, tete + 0.13), 0.031, 'noir', 18, 0.003)
    p.tube(chemin([(x, y, tete + 0.42), (x, y, tete + 0.455), (x + 0.10, y, tete + 0.455), (x + 0.10, y, tete + 0.53)], 0.015, 4), 0.0075, 'acier', 8)
    p.cyl((x + 0.10, y, tete + 0.47), (x + 0.10, y, tete + 0.55), 0.013, 'noir', 12, 0.003)
    p.anneau([(0.055, -0.026), (0.096, -0.028), (0.104, -0.016), (0.104, 0.016), (0.096, 0.028), (0.055, 0.026)], 'caoutchouc', 36, T(x, y - 0.02, 0.104) @ R(PI / 2, 'Y'))
    p.tour([(0.056, -0.020), (0.030, -0.014), (0.020, -0.026), (0, -0.026)][::-1], 'jante', 24, T(x, y - 0.02, 0.104) @ R(PI / 2, 'Y'))
    p.tour([(0.056, 0.020), (0.030, 0.014), (0.020, 0.026), (0, 0.026)], 'jante', 24, T(x, y - 0.02, 0.104) @ R(PI / 2, 'Y'))
    for s in (-1, 1):
        p.boite((x + s * 0.036, y - 0.012, 0.165), (0.005, 0.034, 0.15), 'acier', 0.0015)
    # faisceau et chaînes
    gaine(p, [(0.03, L - 0.2, zc + 0.05), (0.03, y1 - 0.60, tete + 0.055), (0.07, y1 - 0.25, tete + 0.13), (0.10, y1 + 0.08, tete + 0.02), (0.13, y1 + 0.14, tete + 0.02)], 0.0065, 'noir', 8, 0.06)
    p.cyl((0.13, y1 + 0.13, tete + 0.02), (0.13, y1 + 0.20, tete + 0.02), 0.022, 'noir', 18, 0.004)
    for s in (-1, 1):
        for k in range(9):
            u = k / 8
            c = V((s * (0.05 + 0.015 * u), y1 - 0.32 + 0.36 * u, tete - 0.03 - 0.10 * math.sin(PI * u)))
            M = T(*c) @ R(math.atan2(-0.10 * PI * math.cos(PI * u), 0.36), 'X') @ R(PI / 2 * (k % 2), 'Y')
            p.tube([M @ V((0.011 * math.cos(a), 0.026 * math.sin(a), 0)) for a in np.linspace(0, 2 * PI, 13)[:-1]], 0.0038, 'acier', 6, ferme=True)
    p.finir()


def chassis(L, W, zc, essieux, voie, freins=True, traverses=6, xl=None):
    """Longerons, traverses, essieux à bras tirés, tambours."""
    xl = xl or min(W - 0.12, 0.62)
    p = Piece('chassis_remorque')
    for s in (-1, 1):
        profil(p, (s * xl, -L, zc), (s * xl, L, zc), 0.060, 0.100)
    for y in np.linspace(-L + 0.04, L - 0.04, traverses):
        profil(p, (-W + 0.03, float(y), zc + 0.02), (W - 0.03, float(y), zc + 0.02), 0.050, 0.060)
    for ye in essieux:
        p.cyl((-xl - 0.02, ye + 0.17, zc - 0.075), (xl + 0.02, ye + 0.17, zc - 0.075), 0.042, 'noir', 20, 0.004)
        for t, s in COTES:
            p.M = cote(s)
            p.boite((xl, ye + 0.17, zc - 0.06), (0.10, 0.14, 0.05), 'noir', 0.005)
            p.tube([(xl + 0.045, ye + 0.17, zc - 0.075), (xl + 0.05, ye, RR)], [0.036, 0.028], 'noir', 14, ey=0.6)
            p.cyl((xl + 0.03, ye, RR), (voie - 0.02, ye, RR), 0.026, 'acier', 16)
            tambour(p, (voie - 0.012, ye, RR), 1, 0.110, 0.045)
            for k in range(3):
                boulon(p, (xl + 0.031, ye + 0.13 + k * 0.04, zc + 0.01), (1, 0, 0), 0.007, 0.007)
        p.M = Matrix.Identity(4)
    p.finir()


def garde_boue(p, ye, x0, x1, r=0.385, mat='noir', a0=0.10, a1=PI - 0.10):
    """Aile roulée à bord tombé, sur équerres."""
    an = []
    for t in np.linspace(a0, a1, 17):
        c, s = math.cos(t), math.sin(t)
        q = lambda x, k: V((x, ye + (r + k) * c, RR + (r + k) * s))
        an.append([q(x0, 0), q((x0 + x1) / 2, 0.010), q(x1 - 0.012, 0.003), q(x1, -0.010), q(x1 - 0.004, -0.013), q(x1 - 0.016, -0.002), q((x0 + x1) / 2, 0.005), q(x0, -0.005)])
    p.loft(an, mat)


def feux(L, W, z, plaque='RIVES 82', y=None, larg=None):
    """Barre de feux arrière, catadioptres et plaque."""
    y = -L if y is None else y
    X = larg or W - 0.02
    p = Piece('feux_remorque', (0, y, 0))
    profil(p, (-X, y - 0.012, z), (X, y - 0.012, z), 0.040, 0.095)
    for t, s in COTES:
        p.M = cote(s)
        A = lambda x: repere((x, y - 0.036, z), (1, 0, 0), (0, 0, 1))
        p.plaque(rect(X - 0.262, z - 0.043, X - 0.006, z + 0.043, 0.012, 5), ep=0.012, mat='noir', b=0.003, M=repere((0, y - 0.034, 0), (1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.004))
        for x, m, r in ((X - 0.052, 'feu_rouge', 0.032), (X - 0.133, 'feu_orange', 0.032), (X - 0.212, 'recul', 0.030)):
            feu_rond(p, A(x), r, m, 26, 'noir')
        p.plaque(chemin([(X - 0.40, z - 0.032), (X - 0.30, z - 0.032), (X - 0.35, z + 0.042)], 0.006, 3, True), ep=0.007, mat='feu_rouge', b=0.002, M=repere((0, y - 0.034, 0), (1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.005))
    p.M = Matrix.Identity(4)
    plaque_immat(p, repere((0, y - 0.035, z), (1, 0, 0), (0, 0, 1)), plaque, 0.44, 0.085)
    p.finir()
    Ancres.poser('attelage_arriere', (0, y - 0.05, 0.46), (0, -1, 0))


def bequilles(L, W, zc):
    """Béquilles à manivelle : quatre pièces, course vers le bas."""
    for n, sx, sy in (('AVG', -1, 1), ('AVD', 1, 1), ('ARG', -1, -1), ('ARD', 1, -1)):
        x, y = sx * (W - 0.12), sy * (L - 0.16)
        p = Piece('beq_' + n, (x, y, zc - 0.05), {'course': 0.28})
        p.cyl((x, y, zc + 0.04), (x, y, zc - 0.22), 0.027, 'noir', 18, 0.002)
        p.cyl((x, y, zc - 0.20), (x, y, 0.195), 0.020, 'acier', 16)
        p.boite((x, y, 0.190), (0.13, 0.13, 0.010), 'acier', 0.003)
        p.finir()


def roues_r(essieux, voie, rmax=0.40):
    for i, ye in enumerate(essieux):
        for t, s in COTES:
            Ancres.poser(f'roue_{t}{i + 1 if len(essieux) > 1 else ""}', (s * voie, ye, RR), (s, 0, 0), rayon=RR, rayon_max=rmax, entraxe=5, directrice=False)
    Ancres.poser('attelage', (0, 0, 0))


def finir(cle, titre, L, W, H, **ex):
    a = Ancres.toutes['ancre_attelage']
    a.location = (0, L + 1.10, 0.46)
    libres = [q.nom for q in commun.Piece.toutes if q.nom.startswith(('porte', 'couvercle', 'rampe', 'beq_', 'store', 'bache', 'hayon', 'bateau', 'cuisine'))]
    exporter('remorque_' + cle, titre, {'genre': 'remorque', 'longueur': round(2 * L, 2), 'largeur': round(2 * W, 2), 'hauteur': H, 'hors_tout': round(2 * L + 1.10, 2), **ex}, libres=libres, absents_loin=tuple(q.nom for q in commun.Piece.toutes if q.nom.startswith(('beq_', 'outillage'))))


# ------------------------------------------------------------------ menuiserie partagée
def lames(p, f, u0, u1, v0, v1, larg, ep, mat, sens='u', jeu=0.004, trous=(), b=0.0025):
    """Bardage : lames le long de u (ou v), rainurées, interrompues aux ouvertures rectangulaires (u0, v0, u1, v1)."""
    a0, a1, b0, b1 = (v0, v1, u0, u1) if sens == 'u' else (u0, u1, v0, v1)
    n = max(1, round((a1 - a0) / larg))
    w = (a1 - a0) / n
    for k in range(n):
        c0, c1 = a0 + k * w + jeu / 2, a0 + (k + 1) * w - jeu / 2
        seg = [(b0, b1)]
        for (x0, y0, x1, y1) in trous:
            t0, t1, s0, s1 = (y0, y1, x0, x1) if sens == 'u' else (x0, x1, y0, y1)
            if c1 > t0 + 1e-3 and c0 < t1 - 1e-3:
                seg = [q for (g, d) in seg for q in ((g, min(d, s0)), (max(g, s1), d)) if q[1] - q[0] > 0.01]
        bouts = [(g, d, c0, c1) for g, d in seg]
        for (x0, y0, x1, y1) in trous:          # lame entamée par l'ouverture : on garde la languette
            t0, t1, s0, s1 = (y0, y1, x0, x1) if sens == 'u' else (x0, x1, y0, y1)
            if c1 > t0 + 1e-3 and c0 < t1 - 1e-3 and s1 - s0 > 0.02:
                bouts += [(max(b0, s0), min(b1, s1), a, b) for a, b in ((c0, min(c1, t0)), (max(c0, t1), c1)) if b - a > 0.008]
        for g, d, c0_, c1_ in bouts:
            m, l = ((g + d) / 2, (c0_ + c1_) / 2), (d - g, c1_ - c0_)
            if sens != 'u':
                m, l = m[::-1], l[::-1]
            p.boite((0, 0, 0), (l[0], l[1], ep), mat, b, 1, f(*m))


def mur(axe, x, sens):
    """Repère de paroi : f(u, v) place le centre d'une lame. axe 'X' : paroi de flanc (u = y) ; 'Y' : pignon (u = x)."""
    if axe == 'X':
        return lambda u, v: repere((x, u, v), (0, sens, 0), (0, 0, 1))
    return lambda u, v: repere((u, x, v), (-sens, 0, 0), (0, 0, 1))


def fenetre(p, M, l, h, cadre=0.045, mat='bois', croix=True, ep=0.05):
    """Châssis vitré dans le plan x, y de M."""
    for s in (-1, 1):
        p.boite((0, s * (h / 2 - cadre / 2), 0), (l, cadre, ep), mat, 0.004, 1, M)
        p.boite((s * (l / 2 - cadre / 2), 0, 0), (cadre, h - 2 * cadre, ep), mat, 0.004, 1, M)
    if croix:
        p.boite((0, 0, 0), (0.022, h - 2 * cadre, ep * 0.7), mat, 0.003, 1, M)
        if h > 0.5:
            p.boite((0, 0, 0), (l - 2 * cadre, 0.022, ep * 0.7), mat, 0.003, 1, M)
    p.boite((0, 0, 0), (l - 2 * cadre + 0.01, h - 2 * cadre + 0.01, 0.005), 'verre', 0, 1, M)


def plancher(L, W, z, mat='bois_clair', n=None, ep=0.028):
    p = Piece('plancher_remorque')
    n = n or round(2 * W / 0.14)
    w = 2 * W / n
    for k in range(n):
        p.boite((-W + (k + 0.5) * w, 0, z - ep / 2), (w - 0.004, 2 * L, ep), mat, 0.003)
    for s in (-1, 1):
        profil(p, (s * (W + 0.012), -L, z - 0.05), (s * (W + 0.012), L, z - 0.05), 0.024, 0.10, 'noir', 0.004)
        profil(p, (-W - 0.02, s * (L + 0.012), z - 0.05), (W + 0.02, s * (L + 0.012), z - 0.05), 0.024, 0.10, 'noir', 0.004)
    p.finir()


def lanterne(p, c, r=0.045):
    x, y, z = c
    p.cyl((x, y, z), (x, y, z + 0.02), r, 'laiton', 20, 0.003)
    p.cyl((x, y, z + 0.02), (x, y, z + 0.13), r * 0.80, 'lampe', 20)
    for k in range(6):
        a = 2 * PI * k / 6
        p.cyl((x + r * 0.9 * math.cos(a), y + r * 0.9 * math.sin(a), z + 0.02), (x + r * 0.9 * math.cos(a), y + r * 0.9 * math.sin(a), z + 0.13), 0.003, 'laiton', 6)
    p.tour([(r * 1.05, 0), (r * 1.05, 0.006), (r * 0.45, 0.035), (r * 0.30, 0.05), (0, 0.052)], 'laiton', 20, T(x, y, z + 0.13))


# ------------------------------------------------------------------ porte-voiture
def porte_voiture():
    L, W, zc, ess, voie = 2.15, 1.02, 0.50, (0.40, -0.36), 0.90
    timon(L, zc)
    p = Piece('chassis_remorque')
    for s in (-1, 1):
        profil(p, (s * 0.52, -L, zc), (s * 0.52, L, zc), 0.070, 0.12)
    for y in np.linspace(-L + 0.04, L - 0.04, 9):
        profil(p, (-0.70, float(y), zc + 0.02), (0.70, float(y), zc + 0.02), 0.05, 0.07)
    for ye in ess:
        p.cyl((-0.56, ye + 0.17, zc - 0.08), (0.56, ye + 0.17, zc - 0.08), 0.045, 'noir', 20, 0.004)
        for t, s in COTES:
            p.M = cote(s)
            p.tube([(0.60, ye + 0.17, zc - 0.08), (0.61, ye, RR)], [0.036, 0.028], 'noir', 14, ey=0.6)
            p.cyl((0.58, ye, RR), (voie - 0.02, ye, RR), 0.026, 'acier', 16)
            tambour(p, (voie - 0.012, ye, RR), 1, 0.115, 0.045)
        p.M = Matrix.Identity(4)
    p.finir()
    p = Piece('plateau')
    for t, s in COTES:
        p.M = cote(s)
        # chemins de roulement en tôle ajourée, bords relevés
        x0, x1 = 0.36, 0.76
        trous = [cercle(x0 + 0.075 + i * 0.0835, -L + 0.12 + j * 0.142, 0.026, 12) for i in range(4) for j in range(30)]
        p.plaque(rect(x0, -L, x1, L), trous, 0.005, 'alu', M=T(0, 0, zc + 0.062))
        for x in (x0, x1):
            p.boite((x, 0, zc + 0.080), (0.006, 2 * L, 0.050), 'alu', 0.001)
        for j in range(31):
            p.boite(((x0 + x1) / 2, -L + 0.05 + j * 0.142, zc + 0.065), (x1 - x0 - 0.02, 0.008, 0.008), 'alu', 0)
        # ailes doubles
        garde_boue(p, ess[0], 0.775, 1.03, a1=PI / 2 + 0.45, mat='alu')
        garde_boue(p, ess[1], 0.775, 1.03, a0=PI / 2 - 0.45, mat='alu')
        p.boite((0.90, (ess[0] + ess[1]) / 2, RR + 0.352), (0.25, 0.42, 0.006), 'alu', 0.002)
        # cales et sangles
        for y in (0.92, -0.98):
            p.boite(((x0 + x1) / 2, y, zc + 0.100), (0.32, 0.12, 0.060), 'orange', 0.022, 2)
        p.tube([((x0 + x1) / 2 - 0.13, 0.86, zc + 0.10), ((x0 + x1) / 2 - 0.13, 1.10, zc + 0.085)], 0.018, 'orange', 6, ey=0.1, haut=(0, 0, 1))
        for y in (-1.9, -0.9, 0.9, 1.9):
            p.tube([V((x1 + 0.030 + 0.020 * math.cos(a), y + 0.024 * math.sin(a), zc + 0.055)) for a in np.linspace(0, 2 * PI, 13)[:-1]], 0.006, 'acier', 8, ferme=True)
    p.M = Matrix.Identity(4)
    # treuil sur potence
    y = L - 0.10
    for s in (-1, 1):
        profil(p, (s * 0.16, y, zc + 0.05), (s * 0.05, y, zc + 0.56), 0.05, 0.05, 'noir')
    p.boite((0, y, zc + 0.57), (0.26, 0.20, 0.012), 'noir', 0.003)
    for s in (-1, 1):
        p.plaque(chemin([(-0.09, 0), (0.09, 0), (0.06, 0.17), (-0.06, 0.17)], 0.03, 4, True), ep=0.005, mat='acier', b=0.001, M=repere((s * 0.075, y, zc + 0.575), (0, 1, 0), (0, 0, 1)))
    p.cyl((-0.072, y, zc + 0.67), (0.072, y, zc + 0.67), 0.048, 'acier', 28)
    for k in range(9):
        p.anneau([(0.047, -0.006), (0.054, 0), (0.047, 0.006)], 'fonte', 24, T(-0.056 + k * 0.014, y, zc + 0.67) @ R(PI / 2, 'Y'))
    p.tour([(0.075, 0), (0.078, 0.004), (0.078, 0.014), (0.03, 0.018), (0, 0.018)], 'fonte', 32, T(0.078, y, zc + 0.66) @ R(PI / 2, 'Y'))
    p.tube(chemin([(0.10, y, zc + 0.66), (0.135, y, zc + 0.66), (0.135, y - 0.17, zc + 0.72)], 0.015, 4), 0.009, 'acier', 10)
    p.cyl((0.135, y - 0.17, zc + 0.72), (0.225, y - 0.17, zc + 0.72), 0.016, 'noir', 14, 0.004)
    p.tube([(0, y - 0.045, zc + 0.65), (0, y - 0.35, zc + 0.34), (0, y - 0.62, zc + 0.13)], 0.0042, 'acier', 6)
    p.tube(chemin([(0, y - 0.62, zc + 0.13), (0, y - 0.68, zc + 0.09), (0, y - 0.73, zc + 0.11), (0, y - 0.71, zc + 0.15)], 0.02, 5), 0.009, 'orange', 10)
    # butées avant
    for s in (-1, 1):
        p.tube(chemin([(s * 0.36, L - 0.25, zc + 0.06), (s * 0.36, L - 0.18, zc + 0.26), (s * 0.76, L - 0.18, zc + 0.26), (s * 0.76, L - 0.25, zc + 0.06)], 0.05, 5), 0.019, 'noir', 14)
    p.finir()
    for t, s in COTES:
        p = Piece('rampe_' + t, (s * 0.56, -L, zc + 0.05), {'axe': 'X', 'angle': 0.31, 'repos': -1.35, 'longueur': 1.65})
        # posée au sol dans le modèle : pente réelle
        a = math.asin((zc + 0.05) / 1.65)
        M = T(s * 0.56, -L, zc + 0.05) @ R(a, 'X')
        for x in (-0.17, 0.17):
            p.boite((x, -0.825, -0.02), (0.035, 1.65, 0.055), 'alu', 0.004, 1, M)
        for k in range(14):
            p.boite((0, -0.07 - k * 0.116, -0.008), (0.31, 0.030, 0.022), 'alu', 0.004, 1, M)
            for x in np.linspace(-0.13, 0.13, 7):
                p.boite((float(x), -0.07 - k * 0.116, 0.005), (0.010, 0.022, 0.007), 'alu', 0, 1, M)
        p.finir()
        Ancres.poser('rampe_' + t, (s * 0.56, -L, zc + 0.05), (1, 0, 0))
    feux(L, W, 0.43, larg=1.0)
    bequilles(L, 0.72, zc)
    Ancres.poser('charge', (0, 0, zc + 0.065), voies=[0.36, 0.76], longueur=4.0, charge=1900)
    Ancres.poser('treuil', (0, L - 0.10, zc + 0.67), (0, -1, 0))
    roues_r(ess, voie)
    finir('porte_voiture', 'Porte-voiture à deux essieux', L, 1.03, 1.25)


# ------------------------------------------------------------------ serre
def serre():
    L, W, zc, ess, voie, Z = 1.80, 0.98, 0.46, (0.0,), 1.10, 0.56
    timon(L, zc)
    chassis(L, W, zc, ess, voie)
    plancher(L, W, Z)
    ZB, ZE, ZF = Z + 0.46, Z + 1.52, Z + 2.02
    p = Piece('serre_structure')
    e = 0.040
    # soubassement de planches et montants d'aluminium laqué
    porte = (-0.38, Z, 0.38, Z + 1.86)
    for s in (-1, 1):
        lames(p, mur('X', s * (W - 0.018), s), -L + 0.02, L - 0.02, Z, ZB, 0.115, 0.022, 'bois')
        lames(p, mur('Y', s * (L - 0.018), s), -W + 0.03, W - 0.03, Z, ZB, 0.115, 0.022, 'bois', trous=[porte] if s < 0 else [])
        p.boite((s * (W - 0.018), 0, ZB + 0.018), (0.075, 2 * L + 0.03, 0.030), 'bois', 0.004)
        ys = np.linspace(-L + 0.02, L - 0.02, 7)
        for y in ys:
            profil(p, (s * (W - 0.02), float(y), ZB + 0.03), (s * (W - 0.02), float(y), ZE), e, e, 'peinture', 0.004)
            profil(p, (s * (W - 0.02), float(y), ZE), (0, float(y), ZF), 0.030, 0.042, 'peinture', 0.004)
        profil(p, (s * (W - 0.02), -L, ZE), (s * (W - 0.02), L, ZE), 0.055, 0.045, 'peinture', 0.004)
        # gouttière et descente
        p.loft([[V((s * (W + 0.022 + 0.030 * math.cos(a)), y, ZE - 0.012 + 0.030 * math.sin(a))) for a in np.linspace(PI, 2 * PI, 9)] + [V((s * (W + 0.022 + 0.027 * math.cos(a)), y, ZE - 0.010 + 0.027 * math.sin(a))) for a in np.linspace(2 * PI, PI, 9)] for y in (-L - 0.02, L + 0.02)], 'peinture')
        p.tube(chemin([(s * (W + 0.022), L - 0.03, ZE - 0.04), (s * (W + 0.022), L - 0.03, ZE - 0.12), (s * (W + 0.018), L - 0.03, Z + 0.02)], 0.03, 4), 0.017, 'peinture', 12)
    profil(p, (0, -L - 0.01, ZF + 0.008), (0, L + 0.01, ZF + 0.008), 0.055, 0.050, 'peinture', 0.006)
    # crête ouvragée
    for y in np.linspace(-L + 0.08, L - 0.08, 19):
        p.tour([(0.007, 0), (0.007, 0.012), (0.013, 0.022), (0.007, 0.034), (0, 0.048)], 'peinture', 12, T(0, float(y), ZF + 0.03))
    # pignons : montants, traverses
    for s in (-1, 1):
        y = s * (L - 0.02)
        for x in (-0.40, 0.40):
            zt = lerp(ZF, ZE, 0.40 / (W - 0.02))
            profil(p, (x, y, ZB if s > 0 else Z), (x, y, zt), e, e, 'peinture', 0.004)
        profil(p, (-W + 0.02, y, ZE), (W - 0.02, y, ZE), 0.036, 0.040, 'peinture', 0.004) if s > 0 else profil(p, (-0.40, y, Z + 1.88), (0.40, y, Z + 1.88), 0.036, 0.036, 'peinture', 0.004)
        for x in (-W + 0.02, W - 0.02):
            profil(p, (x, y, ZB), (x, y, ZE), e, e, 'peinture', 0.004)
    p.finir()

    p = Piece('serre_vitrage')
    for s in (-1, 1):
        for y0, y1 in zip(ys, ys[1:]):
            m, l = (y0 + y1) / 2, y1 - y0 - 0.036
            p.boite((s * (W - 0.018), m, (ZB + 0.03 + ZE - 0.02) / 2), (0.004, l, ZE - ZB - 0.05), 'verre', 0)
            q = V((-s * (W - 0.02), 0, ZF - ZE))
            M = repere((s * (W - 0.02) / 2, m, (ZE + ZF) / 2 + 0.012), (0, s, 0), (-s * (W - 0.02), 0, ZF - ZE))
            p.boite((0, 0, 0), (l + 0.02, q.length - 0.05, 0.004), 'verre', 0, 1, M)
        y = s * (L - 0.018)
        zf = lambda x: lerp(ZF, ZE, abs(x) / (W - 0.02))
        for x0, x1 in ((-W + 0.04, -0.42), (0.42, W - 0.04)):
            p.plaque([(x0, ZB + 0.03), (x1, ZB + 0.03), (x1, zf(x1) - 0.025), (x0, zf(x0) - 0.025)], ep=0.004, mat='verre', M=repere((0, y, 0), (1, 0, 0), (0, 0, 1)))
        z0 = ZB + 0.03 if s > 0 else Z + 1.90
        p.plaque([(-0.38, z0), (0.38, z0), (0.38, zf(0.38) - 0.03), (0, ZF - 0.03), (-0.38, zf(0.38) - 0.03)], ep=0.004, mat='verre', M=repere((0, y, 0), (1, 0, 0), (0, 0, 1)))
    p.finir()

    p = Piece('porte_serre', (-0.375, -L + 0.02, Z + 0.02), {'axe': 'Z', 'ouverture': -1.8})
    M = repere((0, -L + 0.012, Z + 0.94), (1, 0, 0), (0, 0, 1))
    fenetre(p, M, 0.745, 1.82, 0.065, 'peinture', False, 0.036)
    p.boite((0, -0.50, 0), (0.62, 0.055, 0.034), 'peinture', 0.004, 1, M)
    lames(p, lambda u, v: M @ T(u, v, 0), -0.31, 0.31, -0.85, -0.53, 0.10, 0.018, 'bois', 'v')
    p.tour([(0.022, 0), (0.022, 0.004), (0.010, 0.010), (0.010, 0.032), (0.024, 0.040), (0.026, 0.052), (0.016, 0.062), (0, 0.064)], 'laiton', 24, M @ T(0.335, -0.02, 0.018))
    for z in (-0.72, 0.0, 0.72):
        p.cyl(M @ V((-0.376, z - 0.04, 0.020)), M @ V((-0.376, z + 0.04, 0.020)), 0.008, 'laiton', 12, 0.002)
    p.finir()

    p = Piece('bacs')              # deux tables de culture, terre et étagère
    p.sol = None
    for s in (-1, 1):
        x0, x1 = 0.44, W - 0.05
        xm, l = s * (x0 + x1) / 2, x1 - x0
        for y in (-L + 0.14, 0.05, L - 0.14):
            for x in (x0 + 0.03, x1 - 0.03):
                p.boite((s * x, y, Z + 0.24), (0.045, 0.045, 0.48), 'bois', 0.004)
        p.boite((xm, 0.05, Z + 0.46), (l, 2 * L - 0.30, 0.020), 'bois', 0.003)
        for x in (x0, x1):
            p.boite((s * x, 0.05, Z + 0.55), (0.022, 2 * L - 0.28, 0.17), 'bois', 0.004)
        for y in (-L + 0.19, L - 0.09):
            p.boite((xm, y, Z + 0.55), (l, 0.022, 0.17), 'bois', 0.004)
        rng = np.random.default_rng(5 + s)
        ph = rng.random((5, 3)) * 6.28
        g = lambda x, y: 0.012 * math.sin(x * 21 + ph[0, 0]) * math.sin(y * 17 + ph[0, 1]) + 0.008 * math.sin(x * 47 + ph[1, 0]) * math.sin(y * 39 + ph[1, 1]) + 0.010 * math.cos(x * 2 * PI / 0.16)
        p.plaque(rect(xm - l / 2 + 0.01, -L + 0.20, xm + l / 2 - 0.01, L - 0.10), ep=0.004, mat='terre', f=lambda x, y: (x, y, Z + 0.605 + g(x, y)), u=pas(xm - l / 2, xm + l / 2, 0.038), v=pas(-L + 0.2, L - 0.1, 0.075))
        for y in np.linspace(-L + 0.30, L - 0.25, 4):     # étiquettes
            p.boite((s * (x0 + 0.05), float(y), Z + 0.65), (0.040, 0.004, 0.05), 'creme', 0.001)
            p.boite((s * (x0 + 0.05), float(y), Z + 0.61), (0.010, 0.004, 0.07), 'bois_clair', 0.001)
        # tuyau d'arrosage goutte à goutte
        p.tube([(xm, float(y), Z + 0.625 + 0.004 * math.sin(y * 9)) for y in np.linspace(-L + 0.22, L - 0.12, 14)], 0.0065, 'noir', 8)
        Ancres.poser('culture_' + ('G' if s < 0 else 'D'), (xm, 0.05, Z + 0.605), longueur=2 * L - 0.32, largeur=l - 0.04)
    p.finir()

    p = Piece('outillage')         # arrosoir et pots
    p.sol = None
    M = T(0.22, 1.42, Z)
    p.tour([(0.105, 0), (0.108, 0.004), (0.108, 0.20), (0.111, 0.205), (0.111, 0.212), (0.075, 0.235)], 'vert', 32, M)
    p.tube([M @ V((0, 0.10, 0.05)), M @ V((0, 0.21, 0.14)), M @ V((0, 0.33, 0.27))], [0.020, 0.015, 0.012], 'vert', 14)
    p.tour([(0.012, 0), (0.042, 0.045), (0.042, 0.052), (0, 0.056)], 'laiton', 24, dans_axe(M @ V((0, 0.325, 0.265)), M @ V((0, 0.40, 0.35))))
    p.tube([M @ V((0, 0.105 * math.cos(a), 0.21 + 0.13 * math.sin(a))) for a in np.linspace(0, PI, 11)], 0.009, 'vert', 10)
    for k, (x, y, r) in enumerate(((-0.22, 1.50, 0.075), (-0.24, 1.32, 0.060), (-0.10, 1.38, 0.048))):
        p.tour([(r * 0.70, 0), (r * 0.92, r * 1.35), (r * 1.06, r * 1.37), (r * 1.06, r * 1.70), (r * 0.94, r * 1.72), (r * 0.90, r * 1.45), (0, r * 1.45)], 'orange', 28, T(x, y, Z))
        p.tour([(r * 0.91, r * 1.46), (0, r * 1.50)], 'terre', 24, T(x, y, Z))
    p.finir()

    p = Piece('garde_boue')
    for t, s in COTES:
        p.M = cote(s)
        garde_boue(p, 0.0, W + 0.026, 1.215, mat='peinture')
    p.finir()
    feux(L, W, 0.42)
    bequilles(L, W, zc)
    Ancres.poser('porte_serre', (-0.375, -L + 0.02, Z + 0.02), (0, 0, 1))
    roues_r(ess, voie)
    finir('serre', 'Serre roulante', L, 1.22, round(ZF + 0.08, 2))


# ------------------------------------------------------------------ sauna tonneau
def sauna():
    L, W, zc, ess, voie = 1.70, 0.95, 0.42, (-0.05,), 1.12
    timon(L, zc)
    chassis(L, W, zc, ess, voie)
    ZC, RB, e = 1.52, 1.00, 0.042
    Y0, Y1 = -1.62, 1.62
    p = Piece('sauna_caisse')
    n = 46
    for k in range(n):              # douelles bouvetées
        a = 2 * PI * (k + 0.5) / n
        w = 2 * PI * RB / n - 0.004
        M = T(0, 0, ZC) @ R(-a, 'Y') @ T(0, 0, RB)
        p.boite((0, (Y0 + Y1) / 2, 0), (w, Y1 - Y0, e), 'bois', 0.005, 1, M)
    for y in (-1.40, -0.55, 0.55, 1.40):      # cerclages et tendeurs
        p.anneau([(RB + 0.021, -0.022), (RB + 0.026, -0.022), (RB + 0.026, 0.022), (RB + 0.021, 0.022)], 'acier', 72, T(0, y, ZC) @ R(PI / 2, 'X'))
        for s in (-1, 1):
            p.boite((s * (RB + 0.040), y, ZC + 0.06), (0.035, 0.040, 0.050), 'acier', 0.004)
            p.boite((s * (RB + 0.040), y, ZC - 0.06), (0.035, 0.040, 0.050), 'acier', 0.004)
            p.cyl((s * (RB + 0.042), y, ZC - 0.10), (s * (RB + 0.042), y, ZC + 0.10), 0.006, 'acier', 10)
            boulon(p, (s * (RB + 0.042), y, ZC + 0.085), (0, 0, 1), 0.009, 0.009)
    # berceaux
    for y in (-1.15, -0.05, 1.05):
        h = lambda x: ZC - math.sqrt(max(0, (RB + 0.022) ** 2 - x * x))
        xs = np.linspace(-0.72, 0.72, 25)
        p.plaque([(-0.74, zc + 0.05), (0.74, zc + 0.05)] + [(float(x), h(x)) for x in xs[::-1]], ep=0.06, mat='bois', b=0.003, M=repere((0, y - 0.03, 0), (1, 0, 0), (0, 0, 1)))
    # feuille continue au cœur des douelles : aucun jour entre elles
    l = (Y1 - Y0) / 2 - 0.01
    p.anneau([(RB - 0.005, -l), (RB + 0.005, -l), (RB + 0.005, l), (RB - 0.005, l)], 'bois', 92, T(0, 0, ZC) @ R(PI / 2, 'X'))
    # pignons : lames verticales découpées au rond
    def pignon(y, ouvertures, recul=0.0):
        a = np.linspace(0, 2 * PI, 49)[:-1]
        p.plaque([((RB - 0.022) * math.cos(t), ZC + (RB - 0.022) * math.sin(t)) for t in a], [[(o[0], o[1]), (o[2], o[1]), (o[2], o[3]), (o[0], o[3])] for o in ouvertures], 0.008, 'bois', M=repere((0, y, 0), (1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.004))
        w = 0.105
        m = int(2 * (RB - 0.02) / w)
        w = 2 * (RB - 0.02) / m
        for k in range(m):
            x0, x1 = -(RB - 0.02) + k * w + 0.002, -(RB - 0.02) + (k + 1) * w - 0.002
            f = lambda x: math.sqrt(max(0.0, (RB - 0.018) ** 2 - x * x))
            morceaux = [(-1, 1)]
            haut = [(x, ZC + f(x)) for x in np.linspace(x1, x0, 4)]
            bas = [(x, ZC - f(x)) for x in np.linspace(x0, x1, 4)]
            coupe = [o for o in ouvertures if x1 > o[0] + 0.004 and x0 < o[2] - 0.004]
            if coupe:
                o = coupe[0]
                polys = [bas + [(x1, o[1]), (x0, o[1])], [(x0, o[3]), (x1, o[3])] + haut]
            else:
                polys = [bas + haut]
            for q in polys:
                if max(b for _, b in q) - min(b for _, b in q) > 0.02:
                    p.plaque(q, ep=0.036, mat='bois', b=0.003, M=repere((0, y, 0), (1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.018))
    porte = (-0.36, ZC - 0.72, 0.36, ZC + 0.72)
    pignon(Y0 + 0.40, [porte])
    pignon(Y1 - 0.06, [(-0.42, ZC - 0.10, 0.42, ZC + 0.42)])
    # baie ronde-carrée au fond
    fenetre(p, repere((0, Y1 - 0.06, ZC + 0.16), (-1, 0, 0), (0, 0, 1)), 0.84, 0.52, 0.045, 'bois_clair', False, 0.055)
    # encadrement de porte
    for s in (-1, 1):
        p.boite((s * 0.385, Y0 + 0.385, ZC), (0.055, 0.075, 1.50), 'bois_clair', 0.005)
    p.boite((0, Y0 + 0.385, ZC + 0.745), (0.82, 0.075, 0.055), 'bois_clair', 0.005)
    p.boite((0, Y0 + 0.36, ZC - 0.735), (0.72, 0.13, 0.030), 'bois_clair', 0.005)
    # plancher
    for k in range(9):
        x = -0.52 + k * 0.13
        p.boite((x, (Y0 + Y1) / 2, ZC - 0.76), (0.122, Y1 - Y0 - 0.10, 0.026), 'bois_clair', 0.004)
    p.finir()

    p = Piece('sauna_interieur')
    p.sol = None
    for s in (-1, 1):
        for k in range(4):
            p.boite((s * (0.44 + k * 0.105), 0.38, ZC - 0.32), (0.092, 1.95, 0.026), 'bois_clair', 0.006, 2)
        for y in (-0.52, 0.38, 1.30):
            p.boite((s * 0.62, y, ZC - 0.365), (0.42, 0.04, 0.06), 'bois_clair', 0.004)
            p.boite((s * 0.46, y, ZC - 0.56), (0.05, 0.04, 0.38), 'bois_clair', 0.004)
        for z, x in ((0.02, 0.945), (0.16, 0.93), (0.30, 0.895)):     # dosseret
            p.boite((0, 0, 0), (0.09, 1.95, 0.020), 'bois_clair', 0.005, 1, T(s * (x - 0.035), 0.38, ZC + z) @ R(s * (PI / 2 - math.asin(z / RB)), 'Y'))
    # poêle à bois, pierres, garde-corps, conduit
    x, y, z = 0.0, 1.22, ZC - 0.745
    p.boite((x, y, z + 0.010), (0.52, 0.52, 0.014), 'acier', 0.003)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.cyl((x + sx * 0.14, y + sy * 0.14, z + 0.015), (x + sx * 0.14, y + sy * 0.14, z + 0.08), 0.014, 'fonte', 12)
    p.boite((x, y, z + 0.285), (0.36, 0.38, 0.41), 'fonte', 0.018, 3)
    p.boite((x, y - 0.195, z + 0.27), (0.27, 0.018, 0.26), 'fonte', 0.008, 2)
    p.boite((x, y - 0.206, z + 0.29), (0.19, 0.006, 0.15), 'lampe', 0.004)
    p.tube(chemin([(x + 0.115, y - 0.205, z + 0.24), (x + 0.115, y - 0.24, z + 0.24), (x + 0.115, y - 0.24, z + 0.33), (x + 0.115, y - 0.205, z + 0.33)], 0.012, 4), 0.006, 'laiton', 8)
    for h in (0.52, 0.60, 0.68):
        p.tube([(x + a, y + b, z + h) for a, b in rect(-0.19, -0.20, 0.19, 0.20, 0.03, 4)], 0.006, 'fonte', 8, ferme=True)
    for a, b in ((-0.19, -0.17), (0.19, -0.17), (-0.19, 0.17), (0.19, 0.17), (0, -0.2), (0, 0.2)):
        p.cyl((x + a, y + b, z + 0.48), (x + a, y + b, z + 0.69), 0.006, 'fonte', 8)
    rng = np.random.default_rng(3)
    for k in range(46):
        c = V((x + rng.uniform(-0.145, 0.145), y + rng.uniform(-0.155, 0.155), z + 0.52 + 0.16 * (k / 46)))
        if (c.x - x) ** 2 + (c.y - y - 0.06) ** 2 < 0.075 ** 2:
            continue
        r = rng.uniform(0.032, 0.048)
        M = R(rng.uniform(0, 6), 'Z') @ R(rng.uniform(0, 6), 'X')
        p.ellipsoide(c, (r, r * rng.uniform(0.7, 0.95), r * rng.uniform(0.55, 0.8)), 'fonte', 10, 6, M)
    p.cyl((x, y + 0.06, z + 0.49), (x, y + 0.06, ZC + RB - 0.02), 0.055, 'noir', 28)
    # seau et louche, thermomètre, lampe
    M = T(-0.42, -0.35, ZC - 0.305)
    for k in range(14):
        a = 2 * PI * k / 14
        p.boite((0, 0, 0.09), (0.041, 0.012, 0.18), 'bois_clair', 0.002, 1, M @ T(0.092 * math.cos(a), 0.092 * math.sin(a), 0) @ R(a + PI / 2, 'Z'))
    for h in (0.03, 0.14):
        p.anneau([(0.098, h - 0.008), (0.101, h - 0.008), (0.101, h + 0.008), (0.098, h + 0.008)], 'laiton', 28, M)
    p.tour([(0.088, 0.14), (0, 0.14)], 'eau_dormante', 24, M)
    p.tube([M @ V((0.02, 0, 0.12)), M @ V((0.10, 0.05, 0.25)), M @ V((0.19, 0.11, 0.38))], 0.009, 'bois_clair', 10)
    p.finir()

    p = Piece('sauna_cheminee')
    p.tour([(0.13, -0.02), (0.13, 0.004), (0.075, 0.05), (0.060, 0.055)], 'noir', 32, T(0, 1.28, ZC + RB + 0.012))
    p.cyl((0, 1.28, ZC + RB), (0, 1.28, ZC + RB + 0.42), 0.055, 'noir', 28)
    for k in range(3):
        a = 2 * PI * k / 3
        p.cyl((0.05 * math.cos(a), 1.28 + 0.05 * math.sin(a), ZC + RB + 0.41), (0.05 * math.cos(a), 1.28 + 0.05 * math.sin(a), ZC + RB + 0.47), 0.005, 'noir', 8)
    p.tour([(0.105, 0), (0.107, 0.006), (0.03, 0.05), (0, 0.054)], 'noir', 32, T(0, 1.28, ZC + RB + 0.465))
    p.finir()

    p = Piece('porte_sauna', (-0.355, Y0 + 0.40, ZC - 0.71), {'axe': 'Z', 'ouverture': -1.7})
    M = repere((0, Y0 + 0.395, ZC), (1, 0, 0), (0, 0, 1))
    lames(p, lambda u, v: M @ T(u, v, 0), -0.350, 0.350, -0.705, 0.705, 0.10, 0.034, 'bois', 'v', trous=[(-0.17, 0.05, 0.17, 0.52)])
    for v in (-0.52, 0.60, -0.03):
        p.boite((0, v, 0.026), (0.62, 0.085, 0.020), 'bois_clair', 0.004, 1, M)
    fenetre(p, M @ T(0, 0.285, 0.004), 0.36, 0.49, 0.030, 'bois_clair', False, 0.055)
    p.tube(chemin([M @ V((0.29, -0.16, 0.030)), M @ V((0.29, -0.16, 0.075)), M @ V((0.29, 0.10, 0.075)), M @ V((0.29, 0.10, 0.030))], 0.03, 5), 0.015, 'bois_clair', 14)
    for v in (-0.52, 0.60):
        p.boite((-0.20, v, 0.038), (0.28, 0.035, 0.005), 'fonte', 0.0015, 1, M)
        p.cyl(M @ V((-0.356, v - 0.045, 0.036)), M @ V((-0.356, v + 0.045, 0.036)), 0.010, 'fonte', 14, 0.002)
    p.finir()

    p = Piece('garde_boue')
    for t, s in COTES:
        p.M = cote(s)
        garde_boue(p, ess[0], 0.98, 1.24)
        p.boite((0.90, ess[0], RR + 0.385), (0.20, 0.05, 0.02), 'noir', 0.003)
    p.M = Matrix.Identity(4)
    # perron et bancs extérieurs, marche escamotable, lanterne
    for s in (-1, 1):
        for k in range(3):
            p.boite((s * (0.50 + k * 0.10), Y0 + 0.19, ZC - 0.36), (0.088, 0.36, 0.024), 'bois_clair', 0.005)
        p.boite((s * 0.60, Y0 + 0.19, ZC - 0.395), (0.32, 0.04, 0.05), 'bois_clair', 0.004)
        p.boite((s * 0.46, Y0 + 0.19, ZC - 0.58), (0.045, 0.045, 0.34), 'bois_clair', 0.004)
    p.boite((0, Y0 - 0.16, 0.42), (0.62, 0.24, 0.030), 'bois_clair', 0.006)
    for s in (-1, 1):
        profil(p, (s * 0.26, Y0 - 0.24, 0.40), (s * 0.26, Y0 + 0.10, 0.40), 0.03, 0.03, 'noir', 0.003)
    lanterne(p, (0.55, Y0 + 0.35, ZC + 0.30))
    p.finir()
    feux(L, W, 0.36)
    bequilles(L, W, zc)
    for t, s in COTES:
        Ancres.poser('banc_' + t, (s * 0.60, 0.30, ZC - 0.305), (-s, 0, 0), assise=ZC - 0.305)
    Ancres.poser('poele', (0, 1.22, ZC - 0.46), (0, -1, 0))
    Ancres.poser('fumee', (0, 1.28, ZC + RB + 0.50), (0, 0, 1))
    Ancres.poser('porte_sauna', (-0.355, Y0 + 0.40, ZC - 0.71), (0, 0, 1))
    roues_r(ess, voie)
    finir('sauna', 'Sauna tonneau roulant', L, 1.24, round(ZC + RB + 0.52, 2))


# ------------------------------------------------------------------ scène de concert
def scene():
    L, W, zc, ess, voie, Z = 2.30, 1.02, 0.56, (0.42, -0.34), 0.90, 0.74
    timon(L, zc)
    chassis(L, 0.80, zc, ess, voie, traverses=8, xl=0.60)
    H = Z + 2.05
    p = Piece('plancher_scene')
    p.sol = None
    for k in range(10):
        p.boite((-W + 0.102 * (2 * k + 1), 0, Z - 0.014), (0.200, 2 * L, 0.028), 'noir', 0.003)
    for s in (-1, 1):
        profil(p, (s * (W + 0.01), -L, Z - 0.055), (s * (W + 0.01), L, Z - 0.055), 0.030, 0.12, 'alu', 0.005)
        profil(p, (-W, s * (L + 0.01), Z - 0.055), (W, s * (L + 0.01), Z - 0.055), 0.030, 0.12, 'alu', 0.005)
    p.finir()
    p = Piece('scene_structure')
    e = 0.035
    # fond et joues en panneaux, avant ouvert côté droit
    lames(p, mur('X', -W + 0.02, -1), -L + 0.03, L - 0.03, Z, H, 0.42, 0.030, 'peinture', 'v', 0.006, b=0.005)
    p.boite((-W + 0.02, 0, (Z + H) / 2), (0.006, 2 * L - 0.08, H - Z), 'noir', 0)       # âme continue : aucun jour entre les panneaux
    for s in (-1, 1):
        lames(p, mur('Y', s * (L - 0.02), s), -W + 0.04, W - 0.04, Z, H, 0.40, 0.030, 'peinture', 'v', 0.006, b=0.005)
        p.boite((0, s * (L - 0.02), (Z + H) / 2), (2 * W - 0.10, 0.006, H - Z), 'noir', 0)
        for x in (-W + 0.03, W - 0.03):
            profil(p, (x, s * (L - 0.03), Z), (x, s * (L - 0.03), H), 0.060, 0.060, 'alu', 0.008)
    # toit cintré bâché sur arceaux
    zt = lambda x: H + 0.05 + 0.10 * (1 - (x / W) ** 2)
    p.plaque(rect(-W - 0.02, -L - 0.02, W + 0.02, L + 0.02), ep=0.012, mat='peinture_toit', dos='noir', f=lambda x, y: (x, y, zt(x)), u=pas(-W, W, 0.16))
    for s in (-1, 1):
        profil(p, (s * (W + 0.005), -L, H + 0.03), (s * (W + 0.005), L, H + 0.03), 0.05, 0.075, 'alu', 0.006)
        p.plaque([(-W, H)] + [(W, H)] + [(float(x), zt(x) - 0.004) for x in np.linspace(W, -W, 13)], ep=0.02, mat='alu', b=0.002, M=repere((0, s * L, 0), (1, 0, 0), (0, 0, 1)))
    # treillis d'éclairage en façade et au fond
    for x0, z0 in ((W - 0.20, H - 0.17), (-W + 0.22, H - 0.17)):
        d = 0.10
        pts = [(x0 - d / 2, z0), (x0 + d / 2, z0), (x0, z0 - d * 0.9)]
        for a, b in pts:
            p.cyl((a, -L + 0.06, b), (a, L - 0.06, b), 0.013, 'alu', 12)
        n = 22
        for k in range(n):
            y0, y1 = lerp(-L + 0.10, L - 0.10, k / n), lerp(-L + 0.10, L - 0.10, (k + 1) / n)
            for i in range(3):
                a, b = pts[i], pts[(i + 1) % 3]
                if k % 2:
                    a, b = b, a
                p.cyl((a[0], y0, a[1]), (b[0], y1, b[1]), 0.006, 'alu', 6)
    p.finir()
    # projecteurs orientables
    p = Piece('projecteurs')
    p.sol = None
    for i, y in enumerate((-1.7, -0.85, 0.0, 0.85, 1.7)):
        c = V((W - 0.20, y, H - 0.40))
        d = V((-0.75, 0.10 * (2 - i), -0.62)).normalized()
        M = dans_axe(c - d * 0.10, c + d * 0.10)
        p.tour([(0.035, -0.02), (0.060, 0.0), (0.075, 0.03), (0.075, 0.17), (0.084, 0.175), (0.084, 0.20), (0.070, 0.20), (0.066, 0.17)], 'noir', 28, M)
        p.tour([(0.066, 0.172), (0.03, 0.184), (0, 0.187)], ('orange', 'bleu', 'lampe', 'bleu', 'orange')[i], 24, M)
        for k in range(4):
            p.anneau([(0.074, 0.05 + k * 0.022), (0.082, 0.054 + k * 0.022), (0.074, 0.058 + k * 0.022)], 'noir', 24, M)
        p.tube(chemin([c + V((0, -0.085, 0)), c + V((0, -0.095, 0.12)), c + V((0, 0.095, 0.12)), c + V((0, 0.085, 0))], 0.02, 4), 0.007, 'noir', 8)
        p.cyl(c + V((0, 0, 0.12)), c + V((0, 0, 0.17)), 0.012, 'acier', 12)
        Ancres.poser(f'projecteur_{i + 1}', c + d * 0.12, tuple(d))
    # guirlande
    for k in range(17):
        y = -L + 0.15 + k * (2 * L - 0.30) / 16
        z = H - 0.03 - 0.045 * abs(math.sin(k * PI / 4))
        p.cyl((W + 0.035, y, z), (W + 0.035, y, z - 0.030), 0.011, 'noir', 10)
        p.ellipsoide((W + 0.035, y, z - 0.052), (0.020, 0.020, 0.027), 'lampe', 12, 8)
    p.tube([(W + 0.035, -L + 0.15 + k * (2 * L - 0.30) / 64, H - 0.03 - 0.045 * abs(math.sin(k * PI / 16))) for k in range(65)], 0.0035, 'noir', 6)
    p.finir()
    # enceintes, retours, micro
    p = Piece('sonorisation')
    p.sol = None
    for s in (-1, 1):
        y = s * (L - 0.36)
        for z0, h, n in ((Z, 0.62, 1), (Z + 0.63, 0.52, 2)):
            M = repere((W - 0.24, y, z0 + h / 2), (0, 1, 0), (0, 0, 1))
            p.boite((0, 0, -0.20), (0.48, h - 0.01, 0.40), 'noir', 0.010, 2, M)
            p.plaque(rect(-0.215, -h / 2 + 0.03, 0.215, h / 2 - 0.03, 0.02), ep=0.006, mat='fonte', b=0.002, M=M @ T(0, 0, 0.004))
            r = 0.185 if n == 1 else 0.115
            for v in ([0] if n == 1 else [-0.12, 0.13]):
                p.anneau([(r, 0.003), (r * 1.08, 0.003), (r * 1.08, 0.011), (r, 0.011)], 'noir', 36, M @ T(0, v, 0))
                p.tour([(r, 0.006), (r * 0.90, 0.010), (r * 0.82, 0.004), (r * 0.32, -0.030), (r * 0.30, -0.022), (0, -0.012)][:3] + [(r * 0.32, 0.0046), (r * 0.28, 0.010), (0, 0.014)], 'noir', 36, M @ T(0, v, 0))
            for u in (-1, 1):
                p.boite((u * 0.243, 0.06, -0.20), (0.006, 0.05, 0.13), 'acier', 0.002, 1, M)
    for y in (-0.75, 0.75):          # retours de scène
        p.plaque([(0, 0), (0.36, 0), (0.30, 0.12), (0.08, 0.30), (0, 0.22)], ep=0.46, mat='noir', b=0.004, M=repere((W - 0.10, y - 0.23, Z), (-1, 0, 0), (0, 0, 1)) @ T(0, 0, 0))
    x, y = W - 0.62, 0.0
    p.tour([(0.145, 0), (0.145, 0.012), (0.03, 0.026), (0, 0.027)], 'fonte', 36, T(x, y, Z))
    p.cyl((x, y, Z + 0.02), (x, y, Z + 1.25), 0.0105, 'chrome', 14)
    p.cyl((x, y, Z + 1.20), (x, y, Z + 1.27), 0.018, 'noir', 14, 0.003)
    p.tube([(x - 0.10, y, Z + 1.21), (x, y, Z + 1.28), (x + 0.0, y, Z + 1.28)], 0.008, 'chrome', 10)
    M = dans_axe((x, y, Z + 1.28), (x - 0.14, y, Z + 1.36))
    p.tour([(0.012, 0), (0.016, 0.10), (0.022, 0.125), (0.024, 0.128), (0.024, 0.136), (0.026, 0.150), (0.022, 0.172), (0.012, 0.183), (0, 0.186)], 'acier', 24, M)
    gaine(p, [(x + 0.01, y, Z + 1.26), (x + 0.10, y, Z + 0.7), (x + 0.06, y + 0.10, Z + 0.01), (x - 0.3, y + 0.55, Z + 0.008), (x - 0.75, y + 0.45, Z + 0.008), (-W + 0.1, y + 0.9, Z + 0.008)], 0.005, 'noir', 6, 0.12)
    p.finir()
    # volet latéral : sert de rallonge de scène, plié en position route
    p = Piece('porte_scene', (W + 0.045, 0, Z - 0.02), {'axe': 'Y', 'ouverture': PI / 2, 'avancee': 1.55})
    for k in range(int(1.55 / 0.155)):
        p.boite((W + 0.055, 0, Z + 0.06 + 0.155 * k), (0.030, 2 * L - 0.10, 0.150), 'bois_clair', 0.004)
    for y in np.linspace(-L + 0.10, L - 0.10, 6):
        profil(p, (W + 0.085, float(y), Z), (W + 0.085, float(y), Z + 1.55), 0.045, 0.030, 'alu', 0.004)
    p.finir()
    p = Piece('garde_boue')
    for t, s in COTES:
        p.M = cote(s)
        garde_boue(p, ess[0], 0.80, 1.05, a1=PI / 2 + 0.45, r=0.355)
        garde_boue(p, ess[1], 0.80, 1.05, a0=PI / 2 - 0.45, r=0.355)
    p.finir()
    feux(L, W, 0.47)
    bequilles(L, 0.92, zc)
    Ancres.poser('micro', (x, y, Z + 1.40), (-1, 0, 0))
    Ancres.poser('scene', (0, 0, Z), longueur=2 * L - 0.1, largeur=2 * W - 0.1, avancee=1.55)
    roues_r(ess, voie, 0.36)
    finir('scene', 'Scène de concert roulante', L, 1.06, round(H + 0.17, 2))


# ------------------------------------------------------------------ mini-caravane goutte d'eau
def goutte():
    L, W, zc, ess, voie = 1.45, 0.70, 0.36, (-0.22,), 0.86
    timon(L, zc, ecart=0.45)
    chassis(L - 0.08, W - 0.03, zc, ess, voie, xl=0.52, traverses=5)
    Z0 = 0.42
    haut = courbe([(-1.52, 0.60), (-1.42, 0.86), (-1.15, 1.16), (-0.70, 1.42), (-0.10, 1.560), (0.45, 1.575), (0.90, 1.46), (1.25, 1.18), (1.42, 0.86), (1.50, 0.62)])
    contour = [(y, float(haut(y))) for y in np.linspace(-1.50, 1.48, 60)]
    prof = poly_sd([(-1.47, Z0)] + contour + [(1.46, Z0)])

    def champ(P):
        x = np.abs(P[:, 0])
        d = prof(P[:, 1], P[:, 2])
        return inter((d, x - W + 0.012 * ((P[:, 1]) / 1.4) ** 2), 0.055)
    C = Coque(champ, (-W - 0.08, -1.66, Z0 - 0.08), (W + 0.08, 1.62, 1.70), 0.0145)
    S = C.S
    J = 0.0085
    C.ouvrir(lambda P: P[:, 2] - Z0 - 0.02)
    C.ouvrir(zone_cote(cercle(ess[0], RR, 0.40, 60), 0.4), sym=True)
    C_P = chemin([(0.86, 0.56), (0.86, 1.10), (0.62, 1.42), (0.20, 1.42), (0.12, 1.30), (0.12, 0.86), (0.26, 0.66), (0.36, 0.56)], [0.07, 0.22, 0.12, 0.08, 0.1, 0.18, 0.12, 0.06], 7, True)
    C_V = chemin([(0.755, 0.985), (0.735, 1.10), (0.575, 1.315), (0.260, 1.315), (0.225, 1.25), (0.225, 0.985)], [0.05, 0.12, 0.08, 0.06, 0.05, 0.05], 6, True)
    portes = C.cotes(zone_cote(C_P, 0.4), J)
    hayon = C.ouvrir(lambda P: np.maximum(np.maximum(P[:, 1] + 0.80, np.abs(P[:, 0]) - W + 0.075), 0.60 - P[:, 2]), J)
    hub = C.ouvrir(zone_cote(cercle(-0.50, 1.10, 0.135, 44), 0.4), sym=True)
    vav = C.ouvrir(zone_face(rect(-0.42, 1.00, 0.42, 1.26, 0.09, 7), 1, 0.9))
    # bas de caisse d'une autre teinte, séparé par une moulure en vague
    vague = lambda y: 0.80 + 0.055 * np.sin((y + 0.3) * 2.3)
    bas, M = S.couper(C.M, lambda P: P[:, 2] - vague(P[:, 1]))
    p = Piece('caisse_goutte')
    p.surface(S, bas, 'peinture', 0.012, cible=5200, dos='bois_clair', ep=0.012)
    b = p.surface(S, M, 'peinture_toit', 0.012, cible=5200, dos='bois_clair', ep=0.012)
    for q, n in b:
        c = q.mean(0)
        if 0.95 < c[2] < 1.3 and c[1] > 1.0 and np.ptp(q[:, 2]) < 0.40:
            bourrelet(p, (q, n), 0.0125, 'caoutchouc', 0.001, 8, 0.75)
            bourrelet(p, (q, n), 0.0050, 'chrome', 0.0095, 6, 0.8)
    for t, s in COTES:
        ys = np.linspace(-1.44, 1.42, 60)
        q, n = S.rayon(np.stack([np.full(60, s * 2.0), ys, vague(ys)], 1), (-s, 0, 0), 4)
        lib = ~((np.hypot(ys - ess[0], vague(ys) - RR) < 0.41) | ((ys > 0.10) & (ys < 0.88)))
        i0 = 0
        for i in range(61):
            if i == 60 or not lib[i]:
                if i - i0 > 3:
                    ruban(p, q[i0:i] + n[i0:i] * 0.002, n[i0:i], 0.009, 0.006, 'chrome', 8)
                i0 = i + 1
        # baguette d'arête, du bas arrière au bas avant
        yy = [(s * (W - 0.018), y, z - 0.012) for y, z in contour]
        p.tube(yy, 0.0125, 'alu', 10)
    for s in (-1, 1):           # cerclage des hublots
        a = np.linspace(0, 2 * PI, 41)[:-1]
        q, n = S.rayon(np.stack([np.full(40, s * 2.0), -0.50 + 0.139 * np.cos(a), 1.10 + 0.139 * np.sin(a)], 1), (-s, 0, 0), 4)
        p.tube([V(x) for x in q + n * 0.003], 0.0125, 'chrome', 10, ferme=True)
        p.tube([V((x[0] + 0.001 * s, -0.50 + (x[1] + 0.50) * 0.92, 1.10 + (x[2] - 1.10) * 0.92)) for x in q], 0.0065, 'caoutchouc', 8, ferme=True)
    verre(p, S, hub, -0.004, 160)
    verre(p, S, vav, -0.004, 240)
    # aérateur de toit
    A = sur(S, (0, 0.05, 3), (0, 0, -1), (0, 1, 0))
    p.tour([(0.15, 0), (0.155, 0.006), (0.150, 0.016), (0.06, 0.020), (0.06, 0.055), (0.13, 0.058), (0.135, 0.066), (0.10, 0.090), (0, 0.098)], 'alu', 36, A)
    embleme(p, sur(S, (0, 3, 0.86), (0, -1, 0)) @ T(0, 0, 0.002), 0.045)
    p.finir()
    for s, m in portes:
        v, m = C.dans(m, zone_cote(C_V, 0.4), s)
        g = 'GD'[s > 0]
        q = Piece('porte' + g, (s * (W - 0.02), 0.855, 0.60), {'axe': 'Z', 'ouverture': 1.7 * s})
        ba, ha = S.couper(m, lambda P: P[:, 2] - vague(P[:, 1]))
        q.surface(S, ba, 'peinture', 0.016, cible=1500, dos='bois_clair', ep=0.016)
        b = q.surface(S, ha, 'peinture_toit', 0.016, cible=2200, dos='bois_clair', ep=0.016)
        joints_vitre(q, b, lambda u: np.ptp(u[:, 1]) < 0.56 and u[:, 2].min() > 0.95, 0.0115)
        verre(q, S, v, -0.004, 200)
        ys = np.linspace(0.80, 0.19, 16)
        pp, n = S.rayon(np.stack([np.full(16, s * 2.0), ys, vague(ys)], 1), (-s, 0, 0), 4)
        ruban(q, pp + n * 0.002, n, 0.009, 0.006, 'chrome', 8)
        q.M = cote(s)
        poignee(q, sur(S, (2, 0.235, 0.930), (-1, 0, 0)) @ R(PI, 'Z'), 0.115)
        for z in (0.66, 1.02):
            A = sur(S, (2, 0.858, z), (-1, 0, 0))
            q.boite((0, 0, 0.004), (0.055, 0.050, 0.004), 'chrome', 0.0015, 1, A)
            q.cyl(A @ V((0, -0.028, 0.008)), A @ V((0, 0.028, 0.008)), 0.0075, 'chrome', 14, 0.0015)
        q.finir()
        Ancres.poser('porte_' + g, (s * (W - 0.02), 0.855, 0.60), (0, 0, 1))
    yh = -0.812
    zh = float(haut(yh))
    q = Piece('hayon', (0, yh, zh - 0.01), {'axe': 'X', 'ouverture': -1.25})
    ba, ha = S.couper(hayon, lambda P: P[:, 2] - vague(P[:, 1]))
    q.surface(S, ba, 'peinture', 0.016, cible=1200, dos='bois_clair', ep=0.016)
    q.surface(S, ha, 'peinture_toit', 0.016, cible=2600, dos='bois_clair', ep=0.016)
    A = sur(S, (0, -3, 0.72), (0, 1, 0))
    q.plaque(rect(-0.10, -0.016, 0.10, 0.016, 0.014, 5), ep=0.012, mat='chrome', b=0.004, M=A @ T(0, 0, 0.012))
    A = sur(S, (0, -3, 0.90), (0, 1, 0))
    q.texte('ROADER', A @ T(0, 0, 0.002), 0.060, 'chrome', 0.002, 3)
    for x in np.linspace(-0.5, 0.5, 3):
        q.cyl((x - 0.05, yh, zh + 0.004), (x + 0.05, yh, zh + 0.004), 0.009, 'chrome', 14, 0.002)
    q.finir()
    # intérieur : couchage, cloison, cuisine de hayon
    p = Piece('interieur_goutte')
    p.sol = None
    p.boite((0, 0, Z0 + 0.02), (2 * W - 0.05, 2.86, 0.030), 'bois_clair', 0.003)
    coussin(p, (0, 0.34, Z0 + 0.10), (2 * W - 0.10, 1.95, 0.13), 'tissu', cible=2600, h=0.024, cotes=0.24, axe=1)
    for s in (-1, 1):
        coussin(p, (0, 0, 0), (0.52, 0.34, 0.12), 'creme', T(s * 0.31, 1.06, Z0 + 0.24) @ R(-0.35, 'X'), cible=700, h=0.02, cotes=0.6, gal=False, relief=0.0, creux=0.0)
    yc = -0.70
    p.plaque([(-W + 0.03, Z0 + 0.03), (W - 0.03, Z0 + 0.03), (W - 0.03, 1.36), (-W + 0.03, 1.36)], ep=0.016, mat='bois_clair', b=0.002, M=repere((0, yc, 0), (1, 0, 0), (0, 0, 1)))
    # meuble
    p.boite((0, -1.02, 0.835), (2 * W - 0.07, 0.56, 0.030), 'bois', 0.006, 2)
    p.boite((0, -0.98, 0.62), (2 * W - 0.08, 0.50, 0.38), 'bois_clair', 0.004)
    for k in range(3):
        x = -0.43 + k * 0.43
        p.boite((x, -1.236, 0.63), (0.405, 0.016, 0.33), 'bois', 0.004)
        p.tour([(0.007, 0), (0.007, 0.010), (0.014, 0.016), (0.012, 0.024), (0, 0.026)], 'laiton', 16, repere((x + 0.15, -1.244, 0.74), (1, 0, 0), (0, 0, 1)))
    p.boite((0, yc - 0.11, 1.10), (2 * W - 0.08, 0.19, 0.018), 'bois', 0.004)
    # réchaud deux feux, évier, bocaux
    p.boite((-0.36, -1.02, 0.868), (0.46, 0.30, 0.040), 'email', 0.010, 2)
    for x in (-0.47, -0.25):
        p.tour([(0.045, 0), (0.045, 0.010), (0.030, 0.014), (0, 0.014)], 'fonte', 24, T(x, -1.00, 0.888))
        for a in range(4):
            p.boite((0.045, 0, 0.022), (0.06, 0.006, 0.010), 'fonte', 0.001, 1, T(x, -1.00, 0.888) @ R(a * PI / 2, 'Z'))
        bouton(p, repere((x, -1.172, 0.868), (1, 0, 0), (0, 0, 1)), 0.013)
    p.anneau([(0.130, 0.0), (0.150, 0.0), (0.150, 0.006), (0.135, 0.008)], 'acier', 40, T(0.36, -1.02, 0.850))
    p.tour([(0.132, 0.004), (0.120, 0.003), (0.10, 0.001), (0, 0.0005)], 'acier', 40, T(0.36, -1.02, 0.850))
    p.tube(chemin([(0.36, -0.86, 0.85), (0.36, -0.86, 1.02), (0.36, -0.99, 1.02), (0.36, -0.99, 0.985)], 0.04, 6), 0.009, 'laiton', 12)
    for k in range(5):
        x = -0.55 + k * 0.105
        p.tour([(0.034, 0), (0.036, 0.004), (0.036, 0.085), (0.030, 0.095)], 'verre', 20, T(x, yc - 0.11, 1.11))
        p.tour([(0.030, 0.002), (0.032, 0.004), (0.032, 0.05 + 0.006 * k), (0, 0.052 + 0.006 * k)], ('ocre', 'orange', 'bois', 'vert', 'creme')[k], 16, T(x, yc - 0.11, 1.11))
        p.tour([(0.031, 0.093), (0.033, 0.095), (0.033, 0.110), (0, 0.112)], 'laiton', 20, T(x, yc - 0.11, 1.11))
    plafonnier(p, 0, 0.55, 1.545)
    for t, s in COTES:
        p.M = cote(s)
        puits(p, ess[0], RR, 0.412, W - 0.17, W - 0.01, 'habitacle')
    p.finir()
    p = Piece('garde_boue')
    for t, s in COTES:
        p.M = cote(s)
        garde_boue(p, ess[0], W - 0.02, W + 0.27, r=0.392, mat='peinture', a0=0.02, a1=PI - 0.02)
        # joue arrondie
        a = np.linspace(0.02, PI - 0.02, 21)
        p.tube([(W + 0.262, ess[0] + 0.388 * math.cos(u), RR + 0.388 * math.sin(u)) for u in a], 0.010, 'chrome', 10)
        p.boite((W + 0.10, ess[0] - 0.40, RR - 0.02), (0.20, 0.006, 0.09), 'caoutchouc', 0.001)
    p.finir()
    feux(L, W, 0.42, y=-1.50, larg=W + 0.02)
    bequilles(L - 0.15, W, zc)
    Ancres.poser('couchage', (0, 0.34, Z0 + 0.17), longueur=1.95, largeur=1.28)
    Ancres.poser('cuisine', (0, -1.45, 0.85), (0, -1, 0))
    Ancres.poser('hayon', (0, yh, zh - 0.01), (1, 0, 0))
    roues_r(ess, voie, 0.37)
    finir('goutte', 'Mini-caravane goutte d’eau', L, W + 0.27, 1.68)


# ------------------------------------------------------------------ remorque et bateau
def bateau():
    L, W, zc, ess, voie = 2.10, 0.80, 0.44, (-0.55,), 0.95
    timon(L, zc, ecart=0.50)
    p = Piece('chassis_remorque')
    for s in (-1, 1):
        profil(p, (s * 0.50, L - 0.5, zc), (s * 0.62, 0.6, zc), 0.055, 0.09, 'acier')
        profil(p, (s * 0.62, 0.6, zc), (s * 0.62, -L, zc), 0.055, 0.09, 'acier')
    for y in (1.45, 0.55, -0.55, -1.40, -L + 0.03):
        profil(p, (-0.62, y, zc - 0.005), (0.62, y, zc - 0.005), 0.05, 0.06, 'acier')
    ye = ess[0]
    p.cyl((-0.66, ye + 0.17, zc - 0.075), (0.66, ye + 0.17, zc - 0.075), 0.042, 'acier', 20, 0.004)
    for t, s in COTES:
        p.M = cote(s)
        p.tube([(0.69, ye + 0.17, zc - 0.075), (0.70, ye, RR)], [0.036, 0.028], 'acier', 14, ey=0.6)
        p.cyl((0.66, ye, RR), (voie - 0.02, ye, RR), 0.026, 'acier', 16)
        tambour(p, (voie - 0.012, ye, RR), 1, 0.110)
        garde_boue(p, ye, 0.81, 1.08)
        for dy in (-0.2, 0.2):
            profil(p, (0.62, ye + dy, zc), (0.85, ye + dy, RR + 0.33), 0.03, 0.03, 'acier', 0.003)
        # patins latéraux feutrés
        for y in (0.30, -1.25):
            p.cyl((0.60, y, zc + 0.02), (0.60, y, zc + 0.20), 0.020, 'acier', 14)
        M = repere((0.58, -0.48, zc + 0.235), (0, 1, 0), (0.55, 0, 0.83))
        p.boite((0, 0, 0), (1.95, 0.095, 0.040), 'velours', 0.010, 2, M)
    p.M = Matrix.Identity(4)
    # rouleaux de quille
    for y in (1.45, 0.55, -0.55, -1.40, -L + 0.03):
        for s in (-1, 1):
            p.boite((s * 0.085, y, zc + 0.055), (0.008, 0.05, 0.085), 'acier', 0.002)
        p.cyl((-0.10, y, zc + 0.080), (0.10, y, zc + 0.080), 0.009, 'acier', 10)
        p.tour([(0.044, -0.075), (0.046, -0.06), (0.028, -0.010), (0.028, 0.010), (0.046, 0.06), (0.044, 0.075)], 'bleu', 24, T(0, y, zc + 0.080) @ R(PI / 2, 'Y'))
    # potence, treuil et butée d'étrave
    y = L - 0.06
    profil(p, (0, y, zc), (0, y - 0.05, zc + 0.68), 0.06, 0.06, 'acier')
    p.cyl((-0.05, y - 0.12, zc + 0.50), (0.05, y - 0.12, zc + 0.50), 0.045, 'acier', 24)
    for s in (-1, 1):
        p.boite((s * 0.055, y - 0.10, zc + 0.50), (0.005, 0.14, 0.13), 'acier', 0.002)
    p.tube(chemin([(0.06, y - 0.12, zc + 0.50), (0.10, y - 0.12, zc + 0.50), (0.10, y - 0.02, zc + 0.62)], 0.012, 4), 0.008, 'acier', 10)
    p.cyl((0.10, y - 0.02, zc + 0.62), (0.18, y - 0.02, zc + 0.62), 0.014, 'noir', 14, 0.003)
    p.tour([(0.045, -0.06), (0.047, -0.045), (0.022, 0), (0.047, 0.045), (0.045, 0.06)], 'noir', 24, T(0, y - 0.14, zc + 0.72) @ R(PI / 2, 'Y'))
    p.finir()

    # canot à clins vernis, posé sur les rouleaux
    ZQ = zc + 0.112
    y0, y1 = -2.02, 1.88
    st = np.linspace(0, 1, 27)
    demi = courbe([(0, 0.585), (0.25, 0.690), (0.5, 0.715), (0.72, 0.60), (0.88, 0.34), (0.97, 0.10), (1.0, 0.018)])
    livet = courbe([(0, 0.60), (0.3, 0.575), (0.6, 0.605), (0.85, 0.70), (1.0, 0.80)])
    quille = courbe([(0, 0.030), (0.2, 0.0), (0.75, 0.0), (0.90, 0.06), (0.97, 0.22), (1.0, 0.46)])
    plein = courbe([(0, 2.6), (0.4, 2.5), (0.75, 1.7), (1.0, 1.05)])

    def coque_(t, u, e=0.0):
        """t : arrière -> étrave ; u : 0 quille -> 1 livet."""
        b, zl, zq, n = float(demi(t)) - e, float(livet(t)), float(quille(t)) + e * 0.8, float(plein(t))
        a = u * PI / 2
        x = b * math.sin(a) ** (2 / n)
        z = zq + (zl - zq) * (1 - math.cos(a) ** (2 / n))
        return x, y0 + (y1 - y0) * t + 0.10 * max(0, u - 0.3) * t ** 6, ZQ + z
    p = Piece('bateau', (0, 0, ZQ), {'amovible': True, 'flotte': True, 'tirant': 0.16, 'longueur': 3.9})
    NV = 8                      # virures par bord
    for s in (-1, 1):
        for k in range(NV):
            u0, u1 = k / NV, (k + 1) / NV + (0.018 if k < NV - 1 else 0)
            an = []
            for t in st:
                A, B = V(coque_(t, u0)), V(coque_(t, u1))
                # clin : le bord haut passe sous la virure suivante
                n = V((0, 1, 0)).cross(B - A)
                n = (n if n.x > 0 else -n)
                n = n.normalized() if n.length > 1e-6 else V((0, 0, -1))
                if k == 0:
                    n = V((0.3, 0, -1)).normalized()
                q = [A + n * 0.011, B + n * 0.001, B - n * 0.009, A + n * 0.001]
                an.append([V((s * max(c.x, 0.006), c.y, c.z)) for c in q])
            p.loft(an, 'bois' if k < NV - 1 else 'peinture')
    # tableau arrière
    pts = [coque_(0, u) for u in np.linspace(0, 1, 13)]
    cont = [(x, z) for x, _, z in pts] + [(-x, z) for x, _, z in pts[::-1]]
    p.plaque(cont, ep=0.030, mat='bois', b=0.003, M=repere((0, y0 - 0.004, 0), (1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.004))
    # quille, étrave, liston, plat-bord
    p.tube([(0, y0 + (y1 - y0) * t, ZQ + float(quille(t)) - 0.012) for t in st[:-1]] + [(0, y1 + 0.02, ZQ + 0.47), (0, y1 + 0.085, ZQ + 0.86)], 0.022, 'bois', 8, ey=0.8)
    for s in (-1, 1):
        q = [coque_(t, 1.0) for t in st]
        p.tube([(s * (x + 0.012), y, z - 0.004) for x, y, z in q], 0.021, 'bois_clair', 10)
        p.tube([(s * max(0.012, x - 0.030), y, z + 0.008) for x, y, z in q], 0.030, 'bois', 8, ey=0.35, haut=(0, 0, 1))
        # dames de nage et avirons couchés
        x, y, z = coque_(0.46, 1.0)
        p.boite((s * (x - 0.028), y, z + 0.030), (0.050, 0.16, 0.022), 'bois_clair', 0.005)
        p.tube([(s * (x - 0.028) + 0.034 * math.cos(a), y, z + 0.085 + 0.040 * math.sin(a)) for a in np.linspace(-PI * 1.15, 0.15 * PI, 11)], 0.006, 'laiton', 8)
        xa = s * 0.20
        p.tube([(xa, y0 + 0.62, ZQ + 0.475), (xa * 1.1, 1.12, ZQ + 0.500)], 0.021, 'bois_clair', 12)
        M = T(xa, y0 + 0.50, ZQ + 0.478)
        p.loft([[M @ V((l * math.cos(a), yy, h * math.sin(a))) for a in np.linspace(0, 2 * PI, 13)[:-1]] for yy, l, h in ((0.16, 0.021, 0.021), (0.05, 0.030, 0.015), (-0.10, 0.062, 0.007), (-0.36, 0.070, 0.005), (-0.40, 0.050, 0.004))], 'bois_clair')
    # membrures, bancs, caillebotis
    for t in np.linspace(0.08, 0.86, 13):
        for s in (-1, 1):
            q = [coque_(t, u, 0.020) for u in np.linspace(0.02, 0.97, 11)]
            p.tube([(s * x, y, z) for x, y, z in q], 0.011, 'bois_clair', 6, ey=0.7)
    for t, l in ((0.10, 0.30), (0.42, 0.26), (0.70, 0.24)):
        x, y, z = coque_(t, 0.80, 0.02)
        p.boite((0, y, ZQ + 0.420), (2 * x - 0.02, l, 0.026), 'bois', 0.006, 2)
    for k in range(5):
        p.boite((-0.24 + k * 0.12, y0 + 1.75, ZQ + 0.105), (0.095, 2.2, 0.014), 'bois_clair', 0.003)
    # taquet, anneau d'étrave, cordage lové, bouée
    p.tube([(0.030 * math.cos(a), y1 + 0.075, ZQ + 0.50 + 0.030 * math.sin(a)) for a in np.linspace(0, 2 * PI, 13)[:-1]], 0.006, 'laiton', 8, ferme=True)
    p.tube([(0.13 * (1 - k / 260) * math.cos(k * 0.24), 1.02 + 0.13 * (1 - k / 260) * math.sin(k * 0.24), ZQ + 0.20 + 0.0006 * k) for k in range(150)], 0.0085, 'creme', 6)
    M = T(0, y0 + 0.62, ZQ + 0.16) @ R(0.15, 'X')
    p.anneau([(0.20 + 0.052 * math.cos(a), 0.045 * math.sin(a)) for a in np.linspace(0, 2 * PI, 15)[:-1]], 'orange', 44, M)
    p.tube([(0, y1 - 0.02, ZQ + 0.50), (0, L - 0.18, zc + 0.50)], 0.0045, 'creme', 6)
    p.finir()
    feux(L, W, 0.40, larg=0.92)
    Ancres.poser('mise_a_l_eau', (0, -L, zc + 0.10), (0, -1, 0))
    for t, s in COTES:
        Ancres.poser('nage_' + t, (s * 0.70, y0 + (y1 - y0) * 0.46, ZQ + 0.69), (s, 0, 0))
    Ancres.poser('banc_bateau', (0, y0 + (y1 - y0) * 0.42, ZQ + 0.433), (0, -1, 0))
    roues_r(ess, voie)
    finir('bateau', 'Remorque et canot de bois', L, 1.08, 1.45)


# ------------------------------------------------------------------ citerne
def citerne():
    L, W, zc, ess, voie = 1.85, 0.86, 0.50, (0.38, -0.38), 0.98
    timon(L, zc)
    chassis(L, 0.74, zc, ess, voie, xl=0.56)
    ZC, A_, B_ = 1.22, 0.86, 0.62
    lt = 1.68
    p = Piece('cuve', extras={'litres': 5200})

    def champ(P):
        x, y, z = P[:, 0], np.abs(P[:, 1]), P[:, 2] - ZC
        q = (np.abs(x / A_) ** 2.5 + np.abs(z / B_) ** 2.5) ** (1 / 2.5)
        d = (q - 1) * B_ * 0.86
        d = inter((d, y - lt + 0.16 * q ** 2 - 0.10), 0.045)
        return d
    S = Surface(champ, (-A_ - 0.05, -lt - 0.2, ZC - B_ - 0.05), (A_ + 0.05, lt + 0.2, ZC + B_ + 0.05), 0.022)
    bande = lambda P: np.abs(P[:, 2] - ZC) - 0.16
    m1, m2 = S.couper((S.V, S.F), bande)
    p.surface(S, m2, 'peinture_toit', 0, cible=6200)
    p.surface(S, m1, 'peinture', 0, cible=3200)
    for y in (-1.40, -0.70, 0.0, 0.70, 1.40):     # cerces soudées
        a = np.linspace(0, 2 * PI, 61)[:-1]
        o = np.stack([1.5 * np.sin(a), np.full(60, y), ZC + 1.5 * np.cos(a)], 1)
        q, n = S.rayon(o, -np.stack([np.sin(a), np.zeros(60), np.cos(a)], 1), 1.6)
        ruban(p, q + n * 0.002, n, 0.022, 0.007, 'acier', 8, ferme=True)
    for y in (-lt + 0.02, lt - 0.02):
        a = np.linspace(0, 2 * PI, 61)[:-1]
        o = np.stack([1.5 * np.sin(a), np.full(60, y), ZC + 1.5 * np.cos(a)], 1)
        q, n = S.rayon(o, -np.stack([np.sin(a), np.zeros(60), np.cos(a)], 1), 1.6)
        ruban(p, q, n, 0.014, 0.010, 'acier', 8, ferme=True)
    for t, s in COTES:
        p.texte('EAU POTABLE', repere((s * (A_ + 0.002), 0, ZC), (0, s, 0), (0, 0, 1)), 0.20, 'creme', 0.004, 3)
    # berceaux
    for y in (-1.15, 0, 1.15):
        xs = np.linspace(-0.70, 0.70, 21)
        f = lambda x: ZC - B_ * (1 - abs(x / A_) ** 2.5) ** (1 / 2.5)
        p.plaque([(-0.70, zc + 0.05), (0.70, zc + 0.05)] + [(float(x), f(x) + 0.006) for x in xs[::-1]], ep=0.05, mat='noir', b=0.003, M=repere((0, y - 0.025, 0), (1, 0, 0), (0, 0, 1)))
    # passerelle, main courante, trou d'homme
    zt = ZC + B_
    for s in (-1, 1):
        profil(p, (s * 0.24, -1.45, zt + 0.055), (s * 0.24, 1.45, zt + 0.055), 0.030, 0.045, 'acier', 0.003)
    for k in range(33):
        y = -1.44 + k * 0.09
        if abs(y - 0.35) > 0.27:
            p.boite((0, y, zt + 0.070), (0.46, 0.022, 0.012), 'acier', 0.001)
    for y in (-1.3, -0.4, 0.75, 1.35):
        for s in (-1, 1):
            p.boite((s * 0.24, y, zt + 0.015), (0.03, 0.04, 0.06), 'acier', 0.002)
    p.cyl((0, 0.35, zt - 0.03), (0, 0.35, zt + 0.075), 0.235, 'acier', 48)
    p.anneau([(0.23, 0.062), (0.262, 0.062), (0.262, 0.080), (0.23, 0.080)], 'acier', 48, T(0, 0.35, zt))
    p.tube(chemin([(0.27, -1.40, zt + 0.06), (0.27, -1.40, zt + 0.50), (0.27, 1.40, zt + 0.50), (0.27, 1.40, zt + 0.06)], 0.06, 5), 0.015, 'acier', 12)
    p.cyl((0.27, 0, zt + 0.06), (0.27, 0, zt + 0.50), 0.012, 'acier', 12)
    # échelle arrière
    y = -lt - 0.16
    for s in (-1, 1):
        p.tube(chemin([(0.42 + s * 0.17, y - 0.02, 0.50), (0.42 + s * 0.17, y - 0.04, zt - 0.20), (0.42 + s * 0.17, y + 0.22, zt + 0.10), (0.42 + s * 0.17, y + 0.42, zt + 0.045)], 0.10, 5), 0.014, 'acier', 12)
    for k in range(6):
        z = 0.60 + k * 0.20
        p.cyl((0.25, y - 0.021 - 0.003 * k, z), (0.59, y - 0.021 - 0.003 * k, z), 0.012, 'acier', 12)
    # niveau à glace, manomètre
    x = -0.30
    ys = -lt - 0.085
    p.cyl((x, ys - 0.03, ZC - 0.38), (x, ys - 0.03, ZC + 0.36), 0.011, 'verre', 14)
    p.cyl((x, ys - 0.03, ZC - 0.37), (x, ys - 0.03, ZC + 0.10), 0.008, 'bleu', 12)
    for z in (ZC - 0.39, ZC + 0.37):
        p.boite((x, ys - 0.01, z), (0.035, 0.09, 0.035), 'laiton', 0.005)
    p.finir()
    p = Piece('couvercle_cuve', (0, 0.60, zt + 0.085), {'axe': 'X', 'ouverture': 1.9})
    p.tour([(0.262, 0.080), (0.264, 0.086), (0.258, 0.098), (0.20, 0.118), (0.08, 0.130), (0, 0.132)], 'acier', 48, T(0, 0.35, zt))
    for k in range(6):
        a = 2 * PI * k / 6 + 0.3
        c = V((0.262 * math.cos(a), 0.35 + 0.262 * math.sin(a), zt + 0.085))
        p.cyl(c - V((0, 0, 0.035)), c + V((0, 0, 0.04)), 0.009, 'acier', 10)
        p.boite((0, 0, 0.045), (0.062, 0.016, 0.014), 'acier', 0.004, 1, T(*c) @ R(a + PI / 2, 'Z'))
    p.boite((0, 0.60, zt + 0.085), (0.11, 0.05, 0.025), 'acier', 0.004)
    p.finir()
    # coffret de vannes et tuyaux
    p = Piece('vannes')
    y = -lt - 0.10
    p.cyl((0, y + 0.06, 0.72), (0, y - 0.12, 0.72), 0.048, 'laiton', 28)
    p.tour([(0.075, 0), (0.075, 0.018), (0.050, 0.022)], 'laiton', 32, repere((0, y - 0.03, 0.72), (1, 0, 0), (0, 0, 1)))
    solide(p, lambda P: union(ellipsoide(P, (0, 0, 0), (0.066, 0.072, 0.066)), capsule(P, (0, 0, 0), (0, 0, 0.10), 0.030), 0.02), (-0.08, -0.09, -0.08), (0.08, 0.09, 0.14), 0.011, 'laiton', 900, T(0, y - 0.13, 0.72))
    M = T(0, y - 0.13, 0.845)
    p.anneau([(0.066 + 0.008 * math.cos(a), 0.008 * math.sin(a)) for a in np.linspace(0, 2 * PI, 9)[:-1]], 'plastique', 32, M)
    for k in range(3):
        p.boite((0.033, 0, 0), (0.066, 0.012, 0.007), 'plastique', 0.002, 1, M @ R(2 * PI * k / 3, 'Z'))
    p.cyl((0, y - 0.13, 0.80), (0, y - 0.13, 0.862), 0.008, 'acier', 10)
    p.cyl((0, y - 0.19, 0.72), (0, y - 0.27, 0.72), 0.052, 'alu', 28, 0.006)
    for s in (-1, 1):
        p.boite((s * 0.055, y - 0.245, 0.72), (0.022, 0.030, 0.020), 'alu', 0.004)
    # robinet de puisage
    p.cyl((-0.30, y + 0.05, 0.86), (-0.30, y - 0.07, 0.86), 0.013, 'laiton', 16)
    p.tube(chemin([(-0.30, y - 0.05, 0.86), (-0.30, y - 0.12, 0.86), (-0.30, y - 0.13, 0.80)], 0.03, 5), 0.012, 'laiton', 14)
    p.boite((-0.30, y - 0.075, 0.892), (0.060, 0.012, 0.010), 'laiton', 0.004)
    p.finir()
    p = Piece('tuyau')          # tuyau lové sur le flanc gauche
    c = V((-0.90, 0.95, 0.80))
    for k in range(5):
        r = 0.20 - 0.012 * (k % 2)
        p.tube([V((c.x - 0.02 - 0.036 * (k // 2 + (k % 2) * 0.5), c.y + r * math.cos(a), c.z + r * 0.95 * math.sin(a))) for a in np.linspace(0, 2 * PI, 25)[:-1]], 0.017, 'caoutchouc', 10, ferme=True)
    p.boite((-0.86, 0.95, 1.00), (0.20, 0.06, 0.03), 'acier', 0.004)
    p.finir()
    p = Piece('garde_boue')
    for t, s in COTES:
        p.M = cote(s)
        garde_boue(p, ess[0], 0.86, 1.12, a1=PI / 2 + 0.45, r=0.365)
        garde_boue(p, ess[1], 0.86, 1.12, a0=PI / 2 - 0.45, r=0.365)
        p.boite((0.72, 0, 0.60), (0.32, 0.05, 0.03), 'noir', 0.003)
    p.finir()
    feux(L, W, 0.42)
    bequilles(L, 0.74, zc)
    Ancres.poser('vanne', (0, -lt - 0.37, 0.72), (0, -1, 0))
    Ancres.poser('robinet', (-0.30, -lt - 0.23, 0.79), (0, 0, -1))
    Ancres.poser('trou_homme', (0, 0.35, zt + 0.08), (0, 0, 1))
    roues_r(ess, voie, 0.36)
    finir('citerne', 'Citerne d’eau', L, 1.12, round(zt + 0.52, 2))


# ------------------------------------------------------------------ chambre à baie vitrée
def chambre():
    L, W, zc, ess, voie, Z = 2.20, 1.05, 0.46, (0.35, -0.41), 0.93, 0.74
    timon(L, zc)
    chassis(L, 0.80, zc, ess, voie, traverses=7, xl=0.60)
    plancher(L, W, Z, 'bois')
    Hg, Hd = Z + 2.02, Z + 2.26            # toit en pente vers la gauche
    zt = lambda x: lerp(Hg, Hd, (x + W) / (2 * W))
    e = 0.055
    BAIE = (-1.45, Z + 0.10, 1.10, Z + 2.02)
    FG = (-0.55, Z + 1.05, 0.45, Z + 1.55)
    p = Piece('chambre_caisse')
    # bardage extérieur : lames verticales de mélèze ; intérieur : lames horizontales claires
    lames(p, mur('X', W - 0.012, 1), -L, L, Z - 0.06, Hd - 0.02, 0.118, 0.022, 'bois', 'v', trous=[BAIE])
    lames(p, mur('X', -W + 0.012, -1), -L, L, Z - 0.06, Hg - 0.02, 0.118, 0.022, 'bois', 'v', trous=[FG])
    lames(p, mur('X', W - e, -1), -L + 0.05, L - 0.05, Z, Hd - 0.08, 0.16, 0.014, 'bois_clair', trous=[BAIE], b=0.002)
    lames(p, mur('X', -W + e, 1), -L + 0.05, L - 0.05, Z, Hg - 0.08, 0.16, 0.014, 'bois_clair', trous=[FG], b=0.002)
    PORTE = (0.22, Z, 0.92, Z + 1.90)
    PAV_ = (-0.72, Z + 1.10, 0.72, Z + 1.75)
    for s, tr in ((-1, PORTE), (1, PAV_)):
        n = 18
        w = 2 * W / n
        for k in range(n):
            x0, x1 = -W + k * w + 0.002, -W + (k + 1) * w - 0.002
            q = [[(x0, Z - 0.06), (x1, Z - 0.06), (x1, zt(x1) - 0.02), (x0, zt(x0) - 0.02)]]
            if x1 > tr[0] + 0.005 and x0 < tr[2] - 0.005:
                q = [[(x0, tr[3]), (x1, tr[3]), (x1, zt(x1) - 0.02), (x0, zt(x0) - 0.02)]]
                if tr[1] > Z + 0.02:
                    q.append([(x0, Z - 0.06), (x1, Z - 0.06), (x1, tr[1]), (x0, tr[1])])
            for c in q:
                p.plaque(c, ep=0.022, mat='bois', b=0.0025, M=repere((0, s * L, 0), (1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.011))
        lames(p, mur('Y', s * (L - e), -s), -W + 0.06, W - 0.06, Z, Hg - 0.06, 0.16, 0.014, 'bois_clair', trous=[tr], b=0.002)
    # rehausse entre châssis et plancher : les roues passent dessous
    for y in np.linspace(-L + 0.10, L - 0.10, 6):
        if min(abs(y - ye) for ye in ess) > 0.36:
            p.boite((0, float(y), (zc + 0.05 + Z - 0.028) / 2), (2 * W - 0.10, 0.06, Z - 0.078 - zc), 'noir', 0.004)
    for s in (-1, 1):
        p.boite((s * 0.60, 0, (zc + 0.05 + Z - 0.028) / 2), (0.06, 2 * L - 0.1, Z - 0.078 - zc), 'noir', 0.004)
    # huisseries
    fenetre(p, repere((-W + 0.03, (FG[0] + FG[2]) / 2, (FG[1] + FG[3]) / 2), (0, -1, 0), (0, 0, 1)), 1.00, 0.50, 0.045, 'bois_clair', True, 0.095)
    fenetre(p, repere((0, L - 0.03, (PAV_[1] + PAV_[3]) / 2), (-1, 0, 0), (0, 0, 1)), 1.44, 0.65, 0.050, 'bois_clair', False, 0.095)
    for x in (PORTE[0] - 0.02, PORTE[2] + 0.02):
        p.boite((x, -L + 0.03, Z + 0.95), (0.045, 0.10, 1.94), 'bois_clair', 0.004)
    p.boite((0.57, -L + 0.03, Z + 1.925), (0.79, 0.10, 0.045), 'bois_clair', 0.004)
    # toit : bac acier nervuré, rive et gouttière, plafond
    n = 15
    us = [x + d for x in np.linspace(-L - 0.10, L + 0.10, n * 2 + 1)[1::2] for d in (-0.040, -0.022, 0.022, 0.040)]
    ner = lambda y: 0.026 * max(0, min(1, (0.040 - min(abs(y - c) for c in np.linspace(-L - 0.10, L + 0.10, n * 2 + 1)[1::2])) / 0.018))
    p.plaque(rect(-W - 0.09, -L - 0.10, W + 0.13, L + 0.10), ep=0.004, mat='peinture', dos='noir', f=lambda x, y: (x, y, zt(x) + 0.045 + ner(y)), v=us)
    p.plaque(rect(-W + 0.05, -L + 0.05, W - 0.05, L - 0.05), ep=0.012, mat='bois_clair', f=lambda x, y: (x, y, zt(x) - 0.055), sens=-1)
    for y in np.linspace(-L + 0.55, L - 0.55, 4):
        profil(p, (-W + 0.06, float(y), zt(-W + 0.06) - 0.10), (W - 0.06, float(y), zt(W - 0.06) - 0.10), 0.055, 0.085, 'bois', 0.005)
    for s in (-1, 1):
        profil(p, (-W - 0.09, s * (L + 0.085), zt(-W - 0.09) + 0.005), (W + 0.13, s * (L + 0.085), zt(W + 0.13) + 0.005), 0.024, 0.115, 'peinture', 0.004)
    profil(p, (W + 0.125, -L - 0.09, zt(W + 0.13) + 0.005), (W + 0.125, L + 0.09, zt(W + 0.13) + 0.005), 0.024, 0.115, 'peinture', 0.004)
    p.loft([[V((-W - 0.115 + 0.040 * math.cos(a), y, zt(-W) + 0.018 + 0.040 * math.sin(a))) for a in np.linspace(PI, 2 * PI, 9)] + [V((-W - 0.115 + 0.036 * math.cos(a), y, zt(-W) + 0.020 + 0.036 * math.sin(a))) for a in np.linspace(2 * PI, PI, 9)] for y in (-L - 0.12, L + 0.12)], 'peinture')
    lanterne(p, (0.12, -L - 0.06, Z + 1.55))
    p.boite((0.12, -L - 0.03, Z + 1.545), (0.06, 0.08, 0.015), 'noir', 0.003)
    p.finir()

    # baie coulissante : un vantail fixe, un mobile
    def vantail(nom, y0, y1, x, **ex):
        q = Piece(nom, (x, (y0 + y1) / 2, BAIE[1]), ex)
        fenetre(q, repere((x, (y0 + y1) / 2, (BAIE[1] + BAIE[3]) / 2), (0, 1, 0), (0, 0, 1)), y1 - y0, BAIE[3] - BAIE[1] - 0.09, 0.062, 'noir', False, 0.040)
        return q
    ym = (BAIE[0] + BAIE[2]) / 2
    q = vantail('baie_fixe', BAIE[0] + 0.045, ym + 0.03, W - 0.050)
    for y in (BAIE[0] + 0.022, BAIE[2] - 0.022):
        q.boite((W - 0.025, y, (BAIE[1] + BAIE[3]) / 2), (0.110, 0.045, BAIE[3] - BAIE[1]), 'noir', 0.004)
    for z in (BAIE[1] + 0.022, BAIE[3] - 0.022):
        q.boite((W - 0.025, ym, z), (0.110, BAIE[2] - BAIE[0], 0.045), 'noir', 0.004)
    q.finir()
    q = vantail('porte_baie', ym - 0.03, BAIE[2] - 0.045, W - 0.004, axe='Y', course=-1.16, coulisse=True)
    q.tube(chemin([(W + 0.018, ym + 0.002, Z + 0.95), (W + 0.055, ym + 0.002, Z + 0.95), (W + 0.055, ym + 0.002, Z + 1.25), (W + 0.018, ym + 0.002, Z + 1.25)], 0.02, 4), 0.010, 'laiton', 12)
    q.finir()
    q = Piece('porte_chambre', (0.225, -L, Z + 0.01), {'axe': 'Z', 'ouverture': -1.7})
    M = repere((0.57, -L + 0.004, Z + 0.955), (1, 0, 0), (0, 0, 1))
    lames(q, lambda u, v: M @ T(u, v, 0), -0.342, 0.342, -0.935, 0.935, 0.115, 0.036, 'peinture', 'v', trous=[(-0.17, 0.25, 0.17, 0.72)])
    fenetre(q, M @ T(0, 0.485, 0.004), 0.36, 0.49, 0.030, 'bois_clair', True, 0.055)
    q.tour([(0.024, 0), (0.024, 0.005), (0.010, 0.010), (0.010, 0.034), (0.024, 0.042), (0.026, 0.054), (0.016, 0.064), (0, 0.066)], 'laiton', 24, M @ T(0.285, 0.0, 0.018))
    for v in (-0.75, 0.0, 0.85):
        q.boite((-0.20, v, 0.021), (0.26, 0.032, 0.005), 'fonte', 0.0015, 1, M)
    q.finir()

    p = Piece('interieur_chambre')
    p.sol = None
    # lit à l'avant sous la fenêtre, sur caissons à tiroirs
    yl = L - 0.06 - 0.72
    p.boite((0, yl, Z + 0.19), (2 * W - 0.14, 1.42, 0.34), 'bois_clair', 0.006)
    for k in range(3):
        x = -0.62 + k * 0.62
        p.boite((x, yl - 0.716, Z + 0.19), (0.58, 0.018, 0.27), 'bois', 0.005)
        p.tube(chemin([(x - 0.06, yl - 0.725, Z + 0.22), (x - 0.06, yl - 0.75, Z + 0.22), (x + 0.06, yl - 0.75, Z + 0.22), (x + 0.06, yl - 0.725, Z + 0.22)], 0.01, 3), 0.005, 'laiton', 8)
    solide(p, lambda P: boite_r(P, (0, 0, 0), (2 * W - 0.18, 1.38, 0.18), 0.06), (-W, -0.75, -0.13), (W, 0.75, 0.13), 0.034, 'creme', 1400, T(0, yl, Z + 0.45))
    # couette : pli et tombé
    def couette(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        on = 0.010 * np.sin(x * 9 + 2.2 * np.sin(y * 5)) + 0.007 * np.sin(y * 13 + 3 * np.sin(x * 4)) + 0.005 * np.sin((x + y) * 23)
        return inter((np.abs(x) - W + 0.085, np.abs(y + 0.17) - 0.60, np.abs(z - on) - 0.036 - 0.018 * (1 - (x / 0.95) ** 2)), 0.05) * 0.8
    solide(p, couette, (-W, -0.85, -0.12), (W, 0.50, 0.13), 0.022, 'tissu', 5200, T(0, yl, Z + 0.565))
    p.boite((0, yl + 0.27, Z + 0.608), (2 * W - 0.24, 0.24, 0.030), 'creme', 0.014, 3)
    for s in (-1, 1):
        def oreiller(P):
            return ellipsoide(P, (0, 0, 0), (0.34, 0.23, 0.085)) * 0.6 + 0.4 * boite_r(P, (0, 0, 0), (0.62, 0.40, 0.11), 0.05) + 0.004 * np.sin(P[:, 0] * 17) * np.sin(P[:, 1] * 23)
        solide(p, oreiller, (-0.38, -0.27, -0.12), (0.38, 0.27, 0.12), 0.019, 'creme' if s < 0 else 'ocre', 1300, T(s * 0.46, yl + 0.50, Z + 0.64) @ R(0.30, 'X') @ R(s * 0.06, 'Z'))
    # étagère, livres, tablette et tabouret
    for z in (Z + 1.78,):
        p.boite((0, L - 0.17, z + 0.02), (1.60, 0.19, 0.022), 'bois', 0.004)
    rng = np.random.default_rng(11)
    x = -0.76
    for k in range(17):
        w, h = rng.uniform(0.018, 0.040), rng.uniform(0.13, 0.17)
        p.boite((x + w / 2, L - 0.15, Z + 1.811 + h / 2), (w - 0.001, 0.115, h), ('vert', 'orange', 'creme', 'bleu', 'velours', 'ocre')[int(rng.integers(6))], 0.002)
        x += w
    p.boite((-W + 0.24, -0.95, Z + 0.74), (0.36, 1.10, 0.030), 'bois', 0.006, 2)
    for y in (-1.42, -0.48):
        p.tube([(-W + 0.075, y, Z + 0.45), (-W + 0.38, y, Z + 0.72)], 0.012, 'noir', 10)
    p.tour([(0.165, 0.425), (0.170, 0.430), (0.170, 0.452), (0.160, 0.460), (0, 0.462)], 'bois', 36, T(-0.45, -0.95, Z))
    for k in range(3):
        a = 2 * PI * k / 3 + 0.4
        p.tube([(-0.45 + 0.10 * math.cos(a), -0.95 + 0.10 * math.sin(a), Z + 0.43), (-0.45 + 0.17 * math.cos(a), -0.95 + 0.17 * math.sin(a), Z + 0.005)], [0.016, 0.011], 'bois_clair', 12)
    # tapis, lampe, poutre de rideau
    p.plaque(rect(-0.40, -1.75, 0.75, -0.10, 0.03), ep=0.010, mat='velours', b=0.003, M=T(0.05, 0.55, Z + 0.011))
    lanterne(p, (-W + 0.22, -0.55, Z + 0.756))
    p.tube([(W - 0.125, y, Z + 2.075) for y in (BAIE[0] - 0.12, BAIE[2] + 0.12)], 0.010, 'laiton', 12)
    for y0, s in ((BAIE[0] + 0.02, 1), (BAIE[2] - 0.02, -1)):
        # drap plissé : ruban ondulé extrudé, plis plus serrés en tête
        ys, rideau = np.linspace(-0.17, 0.17, 56), []
        for z in np.linspace(0.98, -0.98, 9):
            amp, larg = lerp(0.015, 0.029, (0.98 - z) / 1.96), 1 + 0.10 * (0.98 - z) / 1.96
            u = lambda y: amp * math.sin(y * 2 * PI / 0.074 + 0.5 * math.sin(z * 2.1))
            c = (W - 0.125, y0 + s * 0.12, Z + 1.075)
            rideau.append([V((c[0] + u(y) + 0.002, c[1] + y * larg, c[2] + z)) for y in ys] + [V((c[0] + u(y) - 0.002, c[1] + y * larg, c[2] + z)) for y in ys[::-1]])
        p.loft(rideau, 'creme')
    p.finir()

    p = Piece('garde_boue')
    for t, s in COTES:
        p.M = cote(s)
        for ye in ess:
            puits(p, ye, RR, 0.375, 0.79, W - 0.005, 'noir', True, toit=0.706)
    p.M = Matrix.Identity(4)
    # terrasse et marches repliables à l'arrière
    for k in range(5):
        p.boite((0.57, -L - 0.10 - k * 0.075, 0.44), (0.80, 0.066, 0.024), 'bois', 0.004)
    for s in (-1, 1):
        profil(p, (0.57 + s * 0.36, -L + 0.05, 0.41), (0.57 + s * 0.36, -L - 0.42, 0.41), 0.035, 0.035, 'noir', 0.003)
    p.finir()
    feux(L, W, 0.36, y=-L - 0.012)
    bequilles(L, 0.92, zc)
    Ancres.poser('couchage', (0, yl, Z + 0.62), longueur=1.90, largeur=1.38, chevet=[1, 0, 0])
    Ancres.poser('porte_chambre', (0.225, -L, Z + 0.01), (0, 0, 1))
    Ancres.poser('baie', (W, ym, BAIE[1]), (1, 0, 0), largeur=BAIE[2] - BAIE[0], hauteur=BAIE[3] - BAIE[1])
    Ancres.poser('siege_bureau', (-0.45, -0.95, Z + 0.462), (-1, 0, 0), assise=Z + 0.462)
    roues_r(ess, voie, 0.34)
    finir('chambre', 'Chambre à baie vitrée', L, W + 0.13, round(Hd + 0.09, 2))


if __name__ == '__main__':
    for cle in sys.argv[sys.argv.index('--') + 1:]:
        vider()
        Ancres.toutes.clear()
        chrono('')
        globals()[cle]()
        chrono(cle)
