"""Pièces des remorques de ROADER : remorques.glb.

Usage : blender -b -P assets/blender/remorques.py
Cotes de layoutOf(defaultSpec('caravane'|'plateau'|'terrasse')). Les flancs percés sont générés par le client.
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *  # noqa: E402,F403

LEN, WID, HEI, SOL = 3.9, 2.1, 2.5, 0.52     # caravane
HL, HW = LEN / 2, WID / 2
RR, Y_ESSIEU = 0.30, -0.12
MIROIR = Matrix.Diagonal((-1, 1, 1, 1))
I4 = Matrix.Identity(4)


def cote(s):
    return MIROIR if s < 0 else I4


def profile(p, pts, l, h, mat, r=0.004, haut=(0, 0, 1)):
    """Profilé rectangulaire l x h le long d'un chemin horizontal."""
    P = [V(q) for q in pts]
    an = []
    for i, q in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        n = V(haut).cross(t).normalized()
        k = t.cross(n)
        an.append([q + n * a + k * b for a, b in rect(-l / 2, -h / 2, l / 2, h / 2, r, 1)])
    p.loft(an, mat)


# ------------------------------------------------------------------ roulage
def fleche():
    """Timon en A. La tête d'attelage coiffe la rotule à 1,05 m devant la caisse, à 0,46 m du sol."""
    p = Piece('fleche', (0, HL, 0), {'attelage': [0, 1.05, 0.46]})
    for s in (-1, 1):
        profile(p, chemin([(s * 0.55, HL - 0.55, 0.44), (s * 0.55, HL - 0.12, 0.44), (s * 0.055, HL + 0.74, 0.46)], 0.10, 4), 0.045, 0.09, 'acier')
        p.boite((s * 0.33, HL + 0.255, 0.508), (0.05, 0.07, 0.01), 'noir', 0.004)
    profile(p, [(-0.26, HL + 0.30, 0.45), (0.26, HL + 0.30, 0.45)], 0.05, 0.06, 'acier')
    p.boite((0, HL + 0.62, 0.46), (0.17, 0.26, 0.075), 'acier', 0.010, 2)
    # soufflet, tête, verrou
    prof = [(0.044, 0)]
    for k in range(6):
        prof += [(0.044, 0.012 + k * 0.026), (0.034, 0.025 + k * 0.026)]
    p.tour(prof + [(0.034, 0.175), (0, 0.175)], 'caoutchouc', 18, dans_axe((0, HL + 0.74, 0.47), (0, HL + 1.0, 0.478)))
    p.boite((0, HL + 0.965, 0.485), (0.066, 0.15, 0.06), 'alu', 0.012, 2)
    p.tour([(0.028, -0.030), (0.044, -0.030), (0.046, 0.0), (0.040, 0.030), (0.022, 0.044), (0, 0.047)], 'alu', 22, Matrix.Translation((0, HL + 1.05, 0.462)))
    p.tour([(0, 0.02), (0.0265, 0.0), (0.028, -0.030)], 'noir', 22, Matrix.Translation((0, HL + 1.05, 0.462)))
    p.tube(chemin([(0, HL + 1.02, 0.515), (0, HL + 0.96, 0.555), (0, HL + 0.84, 0.560)], 0.04, 4), 0.011, 'noir', 10)
    p.cyl((-0.026, HL + 1.0, 0.512), (0.026, HL + 1.0, 0.512), 0.006, 'chrome', 8)
    # frein à main, prise électrique, chaînette
    p.tube([(0.06, HL + 0.66, 0.50), (0.06, HL + 0.62, 0.60), (0.06, HL + 0.54, 0.74)], [0.009, 0.009, 0.013], 'noir', 10)
    p.boite((0.06, HL + 0.66, 0.51), (0.02, 0.12, 0.06), 'orange', 0.005)
    cable = [(-0.05, HL + 0.55, 0.50), (-0.08, HL + 0.70, 0.54), (-0.07, HL + 0.86, 0.47), (-0.06, HL + 0.98, 0.50), (-0.05, HL + 1.10, 0.44)]
    p.tube(lisse(cable), 0.007, 'caoutchouc', 7)
    p.cyl((-0.05, HL + 1.09, 0.445), (-0.045, HL + 1.15, 0.425), 0.017, 'noir', 14, 0.004)
    # roue jockey relevée de 14 cm, pour ne jamais racler en route
    x, y = 0.15, HL + 0.42
    fixe, p.M = p.M, Matrix.Translation((0, 0, 0.14))
    p.boite((x - 0.05, y, 0.33), (0.10, 0.07, 0.06), 'noir', 0.008)
    p.cyl((x, y, 0.16), (x, y, 0.72), 0.024, 'acier', 16, 0.003)
    p.cyl((x, y, 0.72), (x, y, 0.745), 0.030, 'noir', 16, 0.004)
    p.tube(chemin([(x, y, 0.745), (x, y, 0.79), (x, y - 0.09, 0.79), (x, y - 0.09, 0.83)], 0.015, 3), 0.007, 'chrome', 8)
    p.cyl((x, y - 0.09, 0.80), (x, y - 0.09, 0.86), 0.012, 'noir', 12, 0.003)
    for s in (-1, 1):
        p.tube([(x, y, 0.185), (x + s * 0.035, y - 0.02, 0.16), (x + s * 0.035, y - 0.05, 0.085)], 0.007, 'acier', 6)
    p.anneau([(0.040, -0.026), (0.080, -0.024), (0.085, -0.012), (0.085, 0.012), (0.080, 0.024), (0.040, 0.026)], 'caoutchouc', 24, Matrix.Translation((x, y - 0.05, 0.085)) @ Matrix.Rotation(PI / 2, 4, 'Y'))
    p.cyl((x - 0.028, y - 0.05, 0.085), (x + 0.028, y - 0.05, 0.085), 0.042, 'jante', 18, 0.004)
    p.M = fixe
    # marchepied en tôle larmée sur le A
    p.plaque([(-0.36, 0.06), (0.36, 0.06), (0.235, 0.28), (-0.235, 0.28)], ep=0.006, mat='alu', b=0.002, seg=2, M=Matrix.Translation((0, HL, 0.502)))
    return p.finir()


def lisse(P, n=5):
    """Courbe de Catmull-Rom passant par les points."""
    P = [V(q) for q in P]
    Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(((b * 2) + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) * 0.5)
    return out + [P[-1]]


def chassis_remorque():
    p = Piece('chassis_remorque')
    for s in (-1, 1):
        profile(p, [(s * 0.55, -HL + 0.03, 0.44), (s * 0.55, HL - 0.03, 0.44)], 0.05, 0.11, 'acier')
        profile(p, [(s * (HW - 0.07), Y_ESSIEU - 0.42, 0.485), (s * (HW - 0.07), -HL + 0.02, 0.485)], 0.04, 0.05, 'acier')
        profile(p, [(s * (HW - 0.07), Y_ESSIEU + 0.42, 0.485), (s * (HW - 0.07), HL - 0.02, 0.485)], 0.04, 0.05, 'acier')
        # bras tiré et amortisseur
        p.tube([(s * 0.66, Y_ESSIEU + 0.24, 0.40), (s * 0.66, Y_ESSIEU, RR)], 0.032, 'noir', 10)
        p.cyl((s * 0.62, Y_ESSIEU, RR), (s * 0.80, Y_ESSIEU, RR), 0.030, 'acier', 14)
        p.cyl((s * 0.765, Y_ESSIEU, RR), (s * 0.80, Y_ESSIEU, RR), 0.105, 'acier', 24, 0.008)
        p.cyl((s * 0.60, Y_ESSIEU - 0.02, 0.32), (s * 0.60, Y_ESSIEU - 0.20, 0.46), 0.020, 'ocre', 12, 0.003)
    for y in (-HL + 0.04, -1.1, 0.75, HL - 0.05):
        profile(p, [(-HW + 0.06, y, 0.475), (HW - 0.06, y, 0.475)], 0.05, 0.05, 'acier')
    p.cyl((-0.68, Y_ESSIEU + 0.24, 0.40), (0.68, Y_ESSIEU + 0.24, 0.40), 0.045, 'acier', 14)
    # coffre de batterie et réserve d'eau
    p.boite((0.0, 0.95, 0.40), (0.62, 0.36, 0.17), 'noir', 0.02, 2)
    p.boite((0.0, -0.85, 0.40), (0.80, 0.42, 0.18), 'creme', 0.03, 2)
    p.cyl((0.30, -1.07, 0.40), (0.30, -1.09, 0.40), 0.035, 'orange', 16, 0.005)
    return p.finir()


def passage_roue():
    """Coque de passage de roue : pivot au centre de roue, face extérieure +X (à 0,14 m du pivot)."""
    p = Piece('passage_roue', (0, 0, 0), {'rayon': 0.37, 'exterieur': '+X', 'demi_largeur': 0.14})
    ch = chemin([(0.385, -0.02), (0.36, 0.18), (0.235, 0.37), (-0.235, 0.37), (-0.36, 0.18), (-0.385, -0.02)], 0.10, 5)
    x0, x1 = -0.135, 0.138
    A = [[(x, y * k, z * k) for y, z in ch] for x, k in ((x0, 1.0), (x1, 1.0))]
    p.loft(A, 'alu', ferme=False, fermer=False)
    B = [[(x, y * 0.985, z * 0.985 - 0.003) for y, z in ch[::-1]] for x in (x0 + 0.004, x1)]
    p.loft(B, 'noir', ferme=False, fermer=False)
    p.plaque(ch, ep=0.006, mat='noir', dos='alu', M=repere((x0 + 0.006, 0, 0), (0, 1, 0), (0, 0, 1)))
    # lèvre extérieure
    an = []
    for i, (y, z) in enumerate(ch):
        a, b = ch[max(0, i - 1)], ch[min(len(ch) - 1, i + 1)]
        t = V((b[0] - a[0], b[1] - a[1])).normalized()
        n = V((t.y, -t.x))
        if n.dot(V((y, z))) < 0:
            n = -n
        an.append([(x1 + w, y + n.x * r, z + n.y * r) for r, w in ((-0.010, -0.012), (-0.010, 0.022), (0.004, 0.030), (0.030, 0.026), (0.052, 0.012), (0.054, 0.0), (0.02, -0.012))])
    p.loft(an, 'alu')
    p.boite((0.0, -0.40, 0.03), (0.17, 0.008, 0.17), 'caoutchouc', 0.004)
    return p.finir()


def beq(s):
    nom = 'beq_ARG' if s < 0 else 'beq_ARD'
    x, y, z = s * 0.80, -HL + 0.22, 0.44
    p = Piece(nom, (x, y, z), {'course': 0.40})
    p.M = Matrix.Translation((x, y, 0))
    p.boite((0, 0, 0.445), (0.09, 0.10, 0.012), 'acier', 0.004)
    p.boite((0, 0, 0.33), (0.055, 0.055, 0.22), 'acier', 0.006, 2)
    p.boite((0, 0, 0.17), (0.042, 0.042, 0.24), 'alu', 0.005, 2)
    p.boite((0, 0, 0.0125), (0.15, 0.15, 0.025), 'noir', 0.010, 2)
    p.cyl((0, 0, 0.02), (0, 0, 0.06), 0.028, 'acier', 14, 0.004)
    p.cyl((0, -0.027, 0.40), (0, -0.075, 0.40), 0.012, 'acier', 10, 0.002)
    for sx in (-1, 1):
        p.vis((sx * 0.033, 0.035, 0.451), (0, 0, 1), 0.007, 'acier', 0.004, 6)
    return p.finir()


# ------------------------------------------------------------------ carrosserie
def porte_cellule():
    """Battant de 0,72 x 1,80 m, charnière côté avant, face extérieure +X."""
    l, h, ep = 0.72, 1.80, 0.035
    p = Piece('porte_cellule', (HW, Y_ESSIEU - 0.72, SOL), {'axe': 'Z', 'ouverture': 1.9, 'largeur': l, 'hauteur': h})
    p.M = Matrix.Translation((HW, Y_ESSIEU - 0.72, SOL))
    F = repere((0.004, 0, 0), (0, 1, 0), (0, 0, 1))
    j = 0.006
    contour = chemin([(-l + j, j), (-j, j), (-j, h - j), (-l + j, h - j)], [0.03, 0.03, 0.13, 0.13], 6, True)
    baie = rect(-0.52, 1.00, -0.20, 1.55, 0.05, 5)
    p.plaque(contour, [baie], ep, 'peinture', b=0.004, seg=2, M=F, dos='bois_clair')
    # cornières alu dehors et dedans
    p.tube([F @ V((a, b, 0.001)) for a, b in contour], 0.0085, 'alu', 6, ferme=True)
    p.tube([F @ V((a, b, -ep + 0.001)) for a, b in chemin([(-l + 0.012, 0.012), (-0.012, 0.012), (-0.012, h - 0.012), (-l + 0.012, h - 0.012)], [0.03, 0.03, 0.13, 0.13], 5, True)], 0.006, 'alu', 6, ferme=True)
    p.tube([F @ V((a, b, 0.002)) for a, b in baie], 0.012, 'caoutchouc', 6, ferme=True)
    p.tube([F @ V((a, b, -ep)) for a, b in baie], 0.010, 'alu', 6, ferme=True)
    p.plaque(baie, ep=0.005, mat='verre', M=F @ Matrix.Translation((0, 0, -0.012)))
    # nervure horizontale et ouïe basse
    p.plaque(chemin([(-0.60, 0.10), (-0.12, 0.10), (-0.12, 0.86), (-0.60, 0.86)], 0.05, 4, True), [chemin([(-0.59, 0.11), (-0.13, 0.11), (-0.13, 0.85), (-0.59, 0.85)], 0.045, 4, True)], ep=0.006, mat='peinture', b=0.002, seg=2, M=F @ Matrix.Translation((0, 0, 0.004)))
    for k in range(5):
        p.boite(F @ V((-0.36, 0.17 + k * 0.022, 0.002)), (0.010, 0.18, 0.009), 'noir', 0.003)
    # charnières et poignée
    for z in (0.28, 0.92, 1.54):
        p.boite((0.009, -0.045, z), (0.008, 0.075, 0.075), 'alu', 0.003, 2)
        p.cyl((0.012, 0.0, z - 0.045), (0.012, 0.0, z + 0.045), 0.010, 'alu', 12, 0.002)
        for dz in (-0.022, 0.022):
            p.vis((0.013, -0.055, z + dz), (1, 0, 0), 0.006, 'acier', 0.002)
    y, z = -l + 0.075, 0.90
    p.boite((0.011, y, z), (0.012, 0.045, 0.19), 'noir', 0.005, 2)
    p.tube(chemin([(0.012, y, z + 0.06), (0.050, y, z + 0.055), (0.050, y, z - 0.055), (0.012, y, z - 0.06)], 0.02, 4), 0.009, 'chrome', 10)
    p.cyl((0.014, y, z - 0.080), (0.021, y, z - 0.080), 0.009, 'chrome', 12, 0.002)
    # intérieur : poignée, vide-poche en toile
    p.boite((-ep - 0.001, y, z), (0.010, 0.04, 0.15), 'alu', 0.004)
    p.tube(chemin([(-ep, y, z + 0.03), (-ep - 0.035, y, z + 0.03), (-ep - 0.035, y + 0.09, z + 0.03)], 0.012, 3), 0.007, 'chrome', 8)
    sac = [[V((-ep - d, yy, zz)) for yy, zz in ((-0.55, b), (-0.17, b))] for d, b in ((0.002, 0.70), (0.045, 0.69), (0.050, 0.52), (0.022, 0.45), (0.002, 0.45))]
    p.loft(sac, 'velours', ferme=False, fermer=False)
    p.tube([(-ep - 0.045, -0.55, 0.69), (-ep - 0.045, -0.17, 0.69)], 0.006, 'ocre', 6)
    for yy in (-0.55, -0.17):
        p.plaque([(-0.002, 0.70), (-0.045, 0.69), (-0.050, 0.52), (-0.022, 0.45), (-0.002, 0.45)], ep=0.002, mat='velours', M=repere((-ep, yy, 0), (1, 0, 0), (0, 0, 1)))
    return p.finir()


def feux_remorque():
    """Pivot sur la face arrière, au sol. Contient aussi la rotule arrière, pour atteler la remorque suivante."""
    p = Piece('feux_remorque', (0, -HL, 0), {'attelage': [0, -0.16, 0.46]})
    for s in (-1, 1):
        M = face_conducteur((s * (HW - 0.21), -HL, 0.70))
        p.plaque(rect(-0.135, -0.052, 0.135, 0.052, 0.016, 3), ep=0.022, mat='noir', b=0.005, seg=2, M=M @ Matrix.Translation((0, 0, 0.020)))
        for x0, x1, m in ((-0.125, -0.045, 'feu_orange'), (-0.041, 0.055, 'feu_rouge'), (0.059, 0.125, 'optique')):
            a, b = (x0, x1) if s < 0 else (-x1, -x0)
            p.plaque(rect(a, -0.042, b, 0.042, 0.007, 2), ep=0.020, mat=m, b=0.006, seg=2, M=M @ Matrix.Translation((0, 0, 0.036)))
        # triangle réfléchissant
        T = face_conducteur((s * (HW - 0.42), -HL, 0.70))
        p.plaque(chemin([(-0.062, -0.042), (0.062, -0.042), (0, 0.064)], 0.012, 3, True), ep=0.010, mat='creme', b=0.002, M=T @ Matrix.Translation((0, 0, 0.010)))
        p.plaque(chemin([(-0.050, -0.035), (0.050, -0.035), (0, 0.050)], 0.010, 3, True), ep=0.008, mat='feu_rouge', b=0.002, M=T @ Matrix.Translation((0, 0, 0.015)))
        # feux de gabarit
        p.boite((s * (HW + 0.006), -HL + 0.10, 0.70), (0.020, 0.075, 0.034), 'feu_orange', 0.007, 2)
    # plaque et son éclairage
    M = face_conducteur((0, -HL - 0.002, 0.70))
    p.plaque(rect(-0.215, -0.052, 0.215, 0.052, 0.008), ep=0.004, mat='email', b=0.001, M=M @ Matrix.Translation((0, 0, 0.006)))
    p.plaque(rect(-0.208, -0.045, 0.208, 0.045, 0.006), [rect(-0.204, -0.041, 0.204, 0.041, 0.005)], ep=0.0006, mat='noir', M=M @ Matrix.Translation((0, 0, 0.0066)))
    p.texte('CONVOI 17', M @ Matrix.Translation((0.004, 0, 0.0064)), 0.070, 'noir')
    p.boite((0, -HL - 0.018, 0.765), (0.09, 0.034, 0.020), 'noir', 0.006, 2)
    p.boite((0, -HL - 0.018, 0.754), (0.06, 0.024, 0.006), 'optique', 0)
    # rotule arrière
    profile(p, [(0, -HL + 0.10, 0.385), (0, -HL - 0.06, 0.385)], 0.07, 0.05, 'noir')
    p.tube(chemin([(0, -HL - 0.04, 0.385), (0, -HL - 0.16, 0.385), (0, -HL - 0.16, 0.44)], 0.05, 5), 0.019, 'acier', 12)
    p.ellipsoide((0, -HL - 0.16, 0.46), (0.025, 0.025, 0.025), 'chrome', 18, 12)
    return p.finir()


L_STORE, H_STORE, Y_STORE = 2.0, 2.15, 0.65
N_BANDES = 14


def store():
    """Store roulé contre la paroi : bandes ocre et crème, cassette ouverte."""
    p = Piece('store', (HW, Y_STORE, H_STORE), {'largeur': L_STORE})
    p.M = Matrix.Translation((HW, Y_STORE, H_STORE))
    for k in range(N_BANDES):
        y0, y1 = (lerp(-L_STORE / 2 + 0.03, L_STORE / 2 - 0.03, (k + t) / N_BANDES) for t in (0, 1))
        r = 0.056
        an = [[V((0.075 + (r + 0.004 * math.cos(a * 1 + 1)) * math.cos(a), y, (r + 0.003 * math.sin(3 * a)) * math.sin(a))) for a in [2 * PI * i / 20 for i in range(20)]] for y in (y0, y1)]
        p.loft(an, 'ocre' if k % 2 == 0 else 'creme')
        # lambrequin festonné
        f = [(y0, 0.0), (y1, 0.0)] + [(lerp(y1, y0, i / 6), -0.065 - 0.028 * math.sin(PI * i / 6)) for i in range(7)]
        p.plaque(f, ep=0.003, mat='ocre' if k % 2 == 0 else 'creme', M=repere((0.128, 0, -0.022), (0, 1, 0), (0, 0, 1)))
    p.boite((0.012, 0, 0.055), (0.024, L_STORE, 0.030), 'alu', 0.005)
    for s in (-1, 1):
        p.boite((0.062, s * (L_STORE / 2 - 0.013), 0.0), (0.12, 0.022, 0.13), 'alu', 0.010, 2)
        p.cyl((0.075, s * (L_STORE / 2 - 0.004), 0), (0.075, s * (L_STORE / 2 + 0.008), 0), 0.022, 'noir', 16, 0.004)
    p.tube([(0.133, -L_STORE / 2 + 0.03, -0.020), (0.133, L_STORE / 2 - 0.03, -0.020)], 0.008, 'alu', 8)
    return p.finir()


def store_deploye():
    """Toile tendue, bras et deux mâts posés au sol (hauteur d'accroche : 2,15 m)."""
    p = Piece('store_deploye', (HW, Y_STORE, H_STORE), {'largeur': L_STORE, 'avancee': 1.75, 'hauteur': H_STORE})
    p.M = Matrix.Translation((HW, Y_STORE, H_STORE))
    av, chute = 1.75, 0.32
    n = 10
    toile = lambda t, y: V((0.03 + t * av, y, 0.03 - chute * t - 0.045 * math.sin(PI * t) * (1 - 0.3 * abs(y))))
    for k in range(N_BANDES):
        y0, y1 = (lerp(-L_STORE / 2 + 0.03, L_STORE / 2 - 0.03, (k + t) / N_BANDES) for t in (0, 1))
        m = 'ocre' if k % 2 == 0 else 'creme'
        for d, ordre in ((0.0, -1), (-0.003, 1)):
            an = [[toile(i / n, y) + V((0, 0, d)) for y in (y0, y1)[::ordre]] for i in range(n + 1)]
            p.loft(an, m, ferme=False, fermer=False)
        f = [(y0, 0.0), (y1, 0.0)] + [(lerp(y1, y0, i / 6), -0.13 - 0.045 * math.sin(PI * i / 6)) for i in range(7)]
        p.plaque(f, ep=0.003, mat=m, M=repere(toile(1, 0) + V((0.014, 0, -0.004)), (0, 1, 0), (0, 0, 1)))
    b = toile(1, 0)
    p.tube([(b.x, -L_STORE / 2 + 0.01, b.z), (b.x, L_STORE / 2 - 0.01, b.z)], 0.014, 'alu', 10)
    p.boite((0.015, 0, 0.04), (0.030, L_STORE, 0.05), 'alu', 0.006)
    for s in (-1, 1):
        y = s * (L_STORE / 2 - 0.03)
        p.cyl((b.x, y, b.z), (b.x, y, -1.05), 0.013, 'alu', 12)
        p.cyl((b.x, y, -1.0), (b.x, y, -H_STORE + 0.015), 0.017, 'alu', 12)
        p.cyl((b.x, y, -1.02), (b.x, y, -0.98), 0.024, 'noir', 14, 0.004)
        p.cyl((b.x, y, -H_STORE), (b.x, y, -H_STORE + 0.016), 0.040, 'noir', 18, 0.004)
        p.tube([(0.03, y, -0.35), (b.x * 0.55, y, toile(0.55, 0).z - 0.055)], 0.009, 'alu', 8)
        p.boite((0.012, y, -0.36), (0.022, 0.05, 0.09), 'noir', 0.005)
    # guirlande : douze ampoules chaudes
    fil = []
    for i in range(37):
        t = i / 36
        fil.append(V((b.x - 0.02, lerp(-L_STORE / 2 + 0.05, L_STORE / 2 - 0.05, t), b.z - 0.03 - 0.045 * abs(math.sin(PI * t * 6)))))
    p.tube(fil, 0.0025, 'noir', 4)
    for i in range(12):
        q = fil[int(1.5 + i * 3)]
        p.cyl(q, q + V((0, 0, -0.018)), 0.007, 'noir', 8)
        p.ellipsoide(q + V((0, 0, -0.032)), (0.013, 0.013, 0.017), 'lampe', 10, 6)
    return p.finir()


def lanterneau():
    p = Piece('lanterneau', (0, 0.2, HEI), {'taille': [0.62, 0.62]})
    p.M = Matrix.Translation((0, 0.2, HEI))
    p.plaque(rect(-0.31, -0.31, 0.31, 0.31, 0.05, 5), [rect(-0.24, -0.24, 0.24, 0.24, 0.03, 4)], ep=0.05, mat='creme', b=0.010, seg=2, M=Matrix.Translation((0, 0, 0.03)))
    # dôme entrouvert vers l'arrière
    D = Matrix.Translation((0, 0.27, 0.036)) @ Matrix.Rotation(-0.16, 4, 'X') @ Matrix.Translation((0, -0.27, 0))
    an = [[V((x, y, z)) for x, y in rect(-0.285 * k, -0.285 * k, 0.285 * k, 0.285 * k, 0.05 * k, 4)] for k, z in ((1.0, 0.0), (1.0, 0.022), (0.965, 0.036), (0.86, 0.050), (0.5, 0.060), (0.15, 0.062))]
    p.loft(an, 'verre', M=D)
    p.plaque(rect(-0.292, -0.292, 0.292, 0.292, 0.05, 4), [rect(-0.270, -0.270, 0.270, 0.270, 0.04, 4)], ep=0.018, mat='alu', b=0.003, M=D @ Matrix.Translation((0, 0, 0.012)))
    for s in (-1, 1):
        p.tube([(s * 0.22, -0.20, 0.0), D @ V((s * 0.22, -0.24, 0.0))], 0.006, 'acier', 8)
        p.boite((s * 0.16, 0.292, 0.040), (0.07, 0.03, 0.022), 'noir', 0.005)
    # cadre intérieur sous le plafond
    p.plaque(rect(-0.285, -0.285, 0.285, 0.285, 0.04, 4), [rect(-0.24, -0.24, 0.24, 0.24, 0.03, 4)], ep=0.018, mat='bois_clair', b=0.004, M=Matrix.Translation((0, 0, -0.052)))
    return p.finir()


def marchepied():
    p = Piece('marchepied', (HW, -HL + 0.75, 0), {'largeur': 0.55})
    p.M = Matrix.Translation((HW, -HL + 0.75, 0))
    p.plaque(rect(0.03, -0.26, 0.33, 0.26, 0.025, 3), ep=0.028, mat='alu', b=0.006, seg=2, M=Matrix.Translation((0, 0, 0.27)))
    p.plaque(rect(0.05, -0.235, 0.31, 0.235, 0.015, 3), ep=0.006, mat='caoutchouc', b=0.002, M=Matrix.Translation((0, 0, 0.274)))
    for k in range(6):
        p.boite((0.075 + k * 0.042, 0, 0.275), (0.012, 0.44, 0.004), 'caoutchouc', 0)
    for s in (-1, 1):
        a = chemin([(0.0, s * 0.215, 0.255), (0.30, s * 0.215, 0.255), (0.345, s * 0.235, 0.012)], 0.03, 3)
        p.tube(a, 0.012, 'acier', 10)
        p.tube([(0.03, s * 0.215, 0.255), (-0.005, s * 0.235, 0.012)], 0.012, 'acier', 10)
        for x in (0.345, -0.005):
            p.cyl((x, s * 0.235, 0.0), (x, s * 0.235, 0.028), 0.020, 'noir', 14, 0.004)
        p.tube([(0.015, s * 0.226, 0.13), (0.325, s * 0.226, 0.13)], 0.008, 'acier', 8)
    return p.finir()


# ------------------------------------------------------------------ baies et rideaux
def cadre_baie():
    """Cadre de 1 x 1 m d'ouverture, plan YZ, face extérieure +X : joint noir, jonc alu, pare-closes intérieures."""
    p = Piece('cadre_baie', (0, 0, 0), {'ouverture': [1, 1]})
    M = repere((0, 0, 0), (0, 1, 0), (0, 0, 1))
    ext, trou = rect(-0.535, -0.535, 0.535, 0.535, 0.075, 6), rect(-0.485, -0.485, 0.485, 0.485, 0.055, 6)
    p.plaque(ext, [trou], ep=0.022, mat='noir', b=0.007, seg=2, M=M @ Matrix.Translation((0, 0, 0.014)))
    p.tube([M @ V((a, b, 0.013)) for a, b in rect(-0.522, -0.522, 0.522, 0.522, 0.070, 6)], 0.006, 'alu', 6, ferme=True)
    # tableau : habille l'épaisseur de la paroi (5 cm)
    p.plaque(rect(-0.500, -0.500, 0.500, 0.500, 0.060, 6), [trou], ep=0.052, mat='noir', M=M @ Matrix.Translation((0, 0, -0.004)))
    p.plaque(rect(-0.530, -0.530, 0.530, 0.530, 0.070, 6), [rect(-0.480, -0.480, 0.480, 0.480, 0.050, 6)], ep=0.014, mat='alu', b=0.004, seg=2, M=M @ Matrix.Translation((0, 0, -0.050)))
    # compas de fermeture, comme sur la référence
    for s in (-1, 1):
        p.boite((-0.070, s * 0.30, -0.488), (0.020, 0.055, 0.030), 'noir', 0.005, 2)
        p.boite((-0.082, s * 0.30, -0.470), (0.010, 0.016, 0.050), 'noir', 0.004, 2)
    return p.finir()


def rideau():
    """Panneau plissé de 1 x 1 m, plan YZ, centré ; tringle non comprise."""
    p = Piece('rideau', (0, 0, 0), {'taille': [1, 1]}, angle=80)
    ny, nz, plis = 88, 9, 11
    bm = bmesh.new()
    couche = bm.loops.layers.uv.verify()

    def pt(i, j, d):
        u, v = i / ny, j / nz
        amp = lerp(0.030, 0.016, v ** 2)                      # les plis se serrent sous la tringle
        a = 2 * PI * plis * u + 0.35 * math.sin(3 * v + 5 * u)
        return (amp * math.sin(a) + d, u - 0.5 + amp * 0.25 * math.sin(2 * a) * math.sin(PI * u), v - 0.5)
    for d, inv in ((0.0015, False), (-0.0015, True)):
        G = [[bm.verts.new(pt(i, j, d)) for j in range(nz + 1)] for i in range(ny + 1)]
        for i in range(ny):
            for j in range(nz):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                f = bm.faces.new([G[a][b] for a, b in (q[::-1] if inv else q)])
                for l, (a, b) in zip(f.loops, q[::-1] if inv else q):
                    l[couche].uv = (a / ny, b / nz)
    p.ajouter(bm, 'ocre', fermer=False, garder_uv=True)
    # galon en bas, ganse de tête
    for z, m in ((-0.470, 'orange'), (0.485, 'creme')):
        j = (z + 0.5) * nz
        p.tube([V(pt(i, j, 0)) for i in range(0, ny + 1)], 0.0045, m, 4, ey=2.2 if z < 0 else 1.6)
    return p.finir()


def hublot():
    p = Piece('hublot', (0, 0, 0), {'rayon': 0.17})
    M = repere((0, 0, 0), (0, 1, 0), (0, 0, 1))
    p.anneau([(0.165, -0.052), (0.180, -0.052), (0.180, 0.0), (0.212, 0.0), (0.214, 0.008), (0.205, 0.018), (0.185, 0.022), (0.170, 0.018), (0.165, 0.008)], 'laiton', 40, M)
    p.anneau([(0.160, 0.002), (0.172, 0.002), (0.172, 0.012), (0.160, 0.012)], 'caoutchouc', 40, M)
    p.tour([(0.168, 0.002), (0.168, 0.007), (0.10, 0.012), (0, 0.014)], 'verre', 36, M)
    p.anneau([(0.165, -0.064), (0.205, -0.064), (0.208, -0.054), (0.200, -0.050), (0.165, -0.050)], 'laiton', 40, M)
    for k in range(8):
        a = 2 * PI * (k + 0.5) / 8
        p.vis(M @ V((0.199 * math.cos(a), 0.199 * math.sin(a), 0.018)), (1, 0, 0), 0.007, 'laiton', 0.004)
    return p.finir()


# ------------------------------------------------------------------ plateau et terrasse
def plateau_ridelles():
    """Ridelles du plateau de 3,80 x 1,95 m : dessus du plancher à 0,60, chant haut à 0,95. L'arrière reste ouvert."""
    hl, hw, z0, z1 = 1.90, 0.975, 0.60, 0.95
    p = Piece('plateau_ridelles', extras={'len': 3.8, 'wid': 1.95, 'hei': 0.95})
    h = z1 - z0
    for s in (-1, 1):
        p.boite((s * (hw - 0.016), 0, z0 + h / 2 + 0.01), (0.022, 2 * hl - 0.10, h - 0.05), 'peinture', 0.004)
        for z in (z0 + 0.035, z0 + 0.175, z1 - 0.022):
            p.boite((s * (hw - 0.003), 0, z), (0.018, 2 * hl - 0.10, 0.035), 'peinture', 0.006, 2)
        p.boite((s * (hw - 0.016), 0, z1 - 0.006), (0.040, 2 * hl - 0.08, 0.014), 'acier', 0.004)
        for y in (-hl + 0.03, -0.62, 0.62, hl - 0.03):
            p.boite((s * (hw - 0.008), y, z0 + h / 2 - 0.03), (0.050, 0.055, h + 0.06), 'acier', 0.006)
        for y in (-0.70, 0.70, -1.5, 1.5):
            p.tube([V((s * (hw + 0.012), y + 0.022 * math.cos(a), z0 + 0.09 + 0.022 * math.sin(a))) for a in [2 * PI * i / 12 for i in range(12)]], 0.005, 'acier', 6, ferme=True)
    p.boite((0, hl - 0.016, z0 + h / 2 + 0.01), (2 * hw - 0.09, 0.022, h - 0.05), 'peinture', 0.004)
    for z in (z0 + 0.035, z0 + 0.175, z1 - 0.022):
        p.boite((0, hl - 0.003, z), (2 * hw - 0.09, 0.018, 0.035), 'peinture', 0.006, 2)
    p.boite((0, hl - 0.016, z1 - 0.006), (2 * hw - 0.06, 0.040, 0.014), 'acier', 0.004)
    # râtelier avant
    a = chemin([(-hw + 0.03, hl - 0.03, z1), (-hw + 0.03, hl - 0.03, z1 + 0.34), (hw - 0.03, hl - 0.03, z1 + 0.34), (hw - 0.03, hl - 0.03, z1)], 0.08, 5)
    p.tube(a, 0.017, 'acier', 10)
    for x in (-0.45, 0, 0.45):
        p.cyl((x, hl - 0.03, z1), (x, hl - 0.03, z1 + 0.34), 0.012, 'acier', 10)
    return p.finir()


def terrasse_garde_corps():
    """Garde-corps de la terrasse de 3,80 x 2,10 m, main courante à 1,45 m, passage libre à l'arrière."""
    hl, hw, z0, z1 = 1.90, 1.05, 0.60, 1.45
    p = Piece('terrasse_garde_corps', extras={'len': 3.8, 'wid': 2.1, 'hei': 1.45})
    c = 0.045
    # main courante en bois sur poteaux, deux moitiés qui laissent l'arrière ouvert
    for s in (-1, 1):
        for y in (-hl + c, -hl / 3, hl / 3, hl - c):
            p.boite((s * (hw - c), y, (z0 + z1) / 2 - 0.02), (0.050, 0.050, z1 - z0 - 0.04), 'bois', 0.006, 2)
        p.boite((s * (hw - c), 0, z1 - 0.018), (0.085, 2 * hl - 0.01, 0.036), 'bois_clair', 0.010, 2)
        for z in (z0 + 0.12, z1 - 0.10):
            p.boite((s * (hw - c), 0, z), (0.028, 2 * hl - 0.12, 0.038), 'bois', 0.005)
        for k in range(24):
            y = lerp(-hl + 0.16, hl - 0.16, k / 23)
            if min(abs(y - q) for q in (-hl / 3, hl / 3)) > 0.05:
                p.boite((s * (hw - c), y, (z0 + z1) / 2 + 0.01), (0.016, 0.034, z1 - z0 - 0.24), 'creme', 0.004)
        # retour arrière : passage de wid - 0,30
        p.boite((s * (hw - 0.075), -hl + c, z1 - 0.018), (0.145, 0.085, 0.036), 'bois_clair', 0.010, 2)
    p.boite((0, hl - c, z1 - 0.018), (2 * hw - 0.10, 0.085, 0.036), 'bois_clair', 0.010, 2)
    for x in (-hw / 3, hw / 3):
        p.boite((x, hl - c, (z0 + z1) / 2 - 0.02), (0.050, 0.050, z1 - z0 - 0.04), 'bois', 0.006, 2)
    for z in (z0 + 0.12, z1 - 0.10):
        p.boite((0, hl - c, z), (2 * hw - 0.12, 0.028, 0.038), 'bois', 0.005)
    for k in range(13):
        x = lerp(-hw + 0.16, hw - 0.16, k / 12)
        if min(abs(x - q) for q in (-hw / 3, hw / 3)) > 0.05:
            p.boite((x, hl - c, (z0 + z1) / 2 + 0.01), (0.034, 0.016, z1 - z0 - 0.24), 'creme', 0.004)
    # jardinière fleurie côté gauche
    import random
    rnd = random.Random(5)
    p.boite((-hw - 0.055, 0.0, 1.20), (0.15, 0.95, 0.15), 'vert', 0.012, 2)
    p.boite((-hw - 0.055, 0.0, 1.272), (0.125, 0.92, 0.012), 'bois', 0)
    for i in range(34):
        q = V((-hw - 0.055 + rnd.uniform(-0.06, 0.05), rnd.uniform(-0.44, 0.44), 1.30 + rnd.uniform(0, 0.08)))
        p.ellipsoide(q, (rnd.uniform(0.03, 0.045), rnd.uniform(0.03, 0.05), 0.018), 'feuille', 6, 4, Matrix.Rotation(rnd.uniform(-0.8, 0.8), 4, 'X') @ Matrix.Rotation(rnd.uniform(-0.8, 0.8), 4, 'Y'))
        if i % 2 == 0:
            p.ellipsoide(q + V((-0.015, 0, 0.035)), (0.018, 0.018, 0.013), 'fleur', 7, 4)
    return p.finir()


def terrasse_parasol():
    p = Piece('terrasse_parasol', (0.45, 0.6, 0.60), {'rayon': 1.05})
    p.M = Matrix.Translation((0.45, 0.6, 0.60))
    p.tour([(0.20, 0), (0.20, 0.035), (0.17, 0.055), (0.05, 0.065), (0.035, 0.18), (0.028, 0.18), (0, 0.18)], 'noir', 28)
    p.cyl((0, 0, 0.10), (0, 0, 2.10), 0.018, 'bois_clair', 14)
    R, n = 1.05, 8
    zc, zb = 2.12, 1.78
    for k in range(n):
        a0, a1 = 2 * PI * k / n, 2 * PI * (k + 1) / n
        m = 'orange' if k % 2 else 'creme'
        for d, inv in ((0.0, True), (-0.004, False)):
            an = []
            for i in range(7):
                t = 0.03 + 0.97 * i / 6
                rang = []
                for j in range(6):
                    u = j / 5
                    a = lerp(a0, a1, u)
                    r = R * t * (1 - 0.055 * math.sin(PI * u) * t)
                    rang.append(V((r * math.cos(a), r * math.sin(a), lerp(zc, zb, t ** 1.25) - 0.035 * math.sin(PI * u) * t + d)))
                an.append(rang[::-1] if inv else rang)
            p.loft(an, m, ferme=False, fermer=False)
        # volant festonné
        bord = [V((lerp(R, R * 0.945, math.sin(PI * j / 6)) * math.cos(lerp(a0, a1, j / 6)), lerp(R, R * 0.945, math.sin(PI * j / 6)) * math.sin(lerp(a0, a1, j / 6)), zb - 0.035 * math.sin(PI * j / 6))) for j in range(7)]
        for inv in (False, True):
            f = [[q + V((0, 0, -0.10 - 0.02 * math.sin(PI * j / 6))) for j, q in enumerate(bord)], bord]
            f = [r[::-1] for r in f] if inv else f
            p.loft(f, 'ocre', ferme=False, fermer=False)
        p.tube([(0, 0, zc - 0.03), (R * 0.985 * math.cos(a0), R * 0.985 * math.sin(a0), zb - 0.008)], 0.007, 'bois_clair', 6)
        p.tube([(0, 0, zb - 0.10), (R * 0.5 * math.cos(a0), R * 0.5 * math.sin(a0), lerp(zc, zb, 0.5 ** 1.25) - 0.012)], 0.006, 'bois_clair', 6)
    p.cyl((0, 0, zb - 0.14), (0, 0, zb - 0.06), 0.032, 'bois', 16, 0.005)
    p.ellipsoide((0, 0, zc + 0.03), (0.026, 0.026, 0.035), 'bois', 14, 10)
    return p.finir()


def rampe():
    """Rampe abaissée du plateau : charnière à 0,60 m, pied au sol 1,60 m plus loin."""
    hl, z = 1.90, 0.60
    L = 1.70
    ang = math.asin(0.575 / L)
    p = Piece('rampe', (0, -hl, z), {'axe': 'X', 'angle': ang, 'longueur': L, 'largeur': 1.60})
    T = Matrix.Translation((0, -hl, z)) @ Matrix.Rotation(ang, 4, 'X')       # local : y négatif le long de la rampe
    for s in (-1, 1):
        for x in (0.28, 0.80):
            p.boite((s * x, -L / 2, -0.030), (0.035, L, 0.060), 'acier', 0.005, M=T)
        for k in range(15):
            p.boite((s * 0.54, -0.06 - k * (L - 0.10) / 14, -0.012), (0.50, 0.045, 0.024), 'alu', 0.005, M=T)
        p.boite((s * 0.54, -L + 0.012, -0.028), (0.56, 0.030, 0.030), 'caoutchouc', 0.006, M=T)
    for y in (-0.03, -L * 0.5, -L + 0.06):
        p.boite((0, y, -0.044), (1.62, 0.04, 0.028), 'acier', 0.004, M=T)
    for x in (-0.80, -0.28, 0.28, 0.80):
        p.cyl((x - 0.03, -hl, z - 0.028), (x + 0.03, -hl, z - 0.028), 0.016, 'acier', 12, 0.002)
    return p.finir()


def canoe():
    """Canoë canadien de 3,40 m, posé sur sa quille ; pivot dessous, au centre."""
    p = Piece('canoe', (0, 0, 0), {'taille': [0.80, 3.40, 0.50]}, angle=60)
    n, m = 22, 14
    L = 1.70

    def section(t, d):
        """t de -1 à 1 le long de la coque ; demi-section du plat-bord gauche au plat-bord droit."""
        a = abs(t)
        w = 0.40 * max(0.0, 1 - a ** 2.6) ** 0.75 + 0.006
        haut = 0.33 + 0.17 * a ** 3.5
        bas = 0.0 + 0.10 * max(0, a - 0.80) ** 1.2 / 0.2 ** 1.2 * 0.9
        out = []
        for k in range(m + 1):
            b = PI * k / m
            x = -math.cos(b)
            z = math.sin(b)
            out.append(V((math.copysign(abs(x) ** 0.62, x) * max(0.002, w - d), t * (L - d * 1.0), max(bas + d, haut - (haut - bas - d) * z ** 0.62))))
        return out
    T = [math.copysign(1 - (1 - abs(k / n * 2 - 1)) ** 1.35, k / n * 2 - 1) for k in range(n + 1)]
    p.loft([section(t, 0.0)[::-1] for t in T], 'orange', ferme=False, fermer=False)
    p.loft([section(t, 0.012) for t in T], 'bois_clair', ferme=False, fermer=False)
    for i in (0, -1):
        p.tube([section(t, 0.004)[i] for t in T], 0.013, 'bois', 8)
    # membrures, bancs, traverse
    for t in [k / 11 * 1.7 - 0.85 for k in range(12)]:
        p.tube([q + V((0, 0, 0.002)) for q in section(t, 0.015)], 0.012, 'bois', 4, ey=0.35)
    for t in (-0.52, 0.52):
        w = 0.40 * max(0.0, 1 - abs(t) ** 2.6) ** 0.75
        p.boite((0, t * L, 0.265), (2 * w - 0.05, 0.22, 0.022), 'bois_clair', 0.006, 2)
    p.boite((0, 0, 0.318), (0.77, 0.055, 0.022), 'bois', 0.006, 2)
    # pagaie posée au fond
    p.tube([(0.10, -0.85, 0.30), (0.02, 0.60, 0.29)], 0.013, 'bois', 8)
    p.loft([[V((0.02 + a, y, 0.285 + b)) for a, b in cercle(0, 0, w, 12, ry=0.008)] for y, w in ((0.58, 0.014), (0.70, 0.055), (0.90, 0.075), (1.02, 0.068), (1.06, 0.03))], 'ocre')
    # liseré crème sur la coque
    for i in (1, m - 1):
        p.tube([section(t, -0.002)[i] for t in T[1:-1]], 0.007, 'creme', 5, ey=0.5)
    return p.finir()


def construire():
    fleche(); chassis_remorque(); passage_roue(); porte_cellule(); feux_remorque(); store(); store_deploye(); beq(-1); beq(1)
    plateau_ridelles(); terrasse_garde_corps(); terrasse_parasol(); rampe(); lanterneau(); marchepied()
    rideau(); cadre_baie(); hublot(); canoe()


if __name__ == '__main__':
    vider()
    construire()
    exporter('remorques.glb')
