"""Sous le capot du fourgon, et de quoi en sortir le moteur : baie, chèvre d'atelier, berceau, petites pièces à tenir en main.

Usage : blender -b --python-exit-code 1 -P sous_capot.py    -> apps/client/public/models/garage/sous_capot.glb et .n1.glb
Repères. baie : x = 0 au milieu, y = 0 sous le milieu du moteur, z = hauteur au-dessus du sol (vilebrequin à 0,50).
chevre : crochet à l'aplomb de l'origine, mât et poignées derrière (-Y), sol à z = 0. chaine : 1 m sous le crochet, étirée par le client.
Autres : posées sur z = 0. Couleur de sommet : occlusion.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieces import *
import base
import moteurs

AV, AR = moteurs.AV, moteurs.AR
YF, YR = 0.485, -0.375          # traverse avant, tablier
objets = []


def neuve(nom):
    p = Piece(nom)
    p.sol = None
    objets.append(p)
    return p


def baie():
    p = neuve('baie')
    P = 'habitacle'
    for s in (-1, 1):
        # joue d'aile emboutie : droite en haut, creusée par le passage de roue
        def champ(Q, s=s):
            x, y, z = Q[:, 0] * s, Q[:, 1], Q[:, 2]
            w = np.hypot(y + 0.05, z - 0.36)
            bord = 0.60 - 0.085 * marche(0.47 - w, 0.0, 0.05) - 0.05 * marche(0.70 - z, 0, 0.25)
            bord = bord - 0.006 * (np.abs(np.sin((y + 0.02) * PI / 0.145)) > 0.93) * marche(z, 0.80, 0.86)
            return inter((np.abs(x - bord) - 0.006, np.abs(y - (YF + YR) / 2) - (YF - YR) / 2, z - 1.06 - 0.075 * marche(-y, -0.4, 0.38), 0.36 - z), 0.004)
        solide(p, champ, (min(s * 0.42, s * 0.64), YR - 0.02, 0.33), (max(s * 0.42, s * 0.64), YF + 0.02, 1.16), 0.0105, P, 5200)
        # gouttière d'aile et joint de capot
        bord = [V((s * 0.605, y, 1.062 + 0.075 * float(marche(np.array([-y]), -0.4, 0.38)[0]))) for y in np.linspace(YR, YF, 12)]
        p.tube(bord, 0.013, P, 8, ey=0.6)
        p.tube([q + V((-s * 0.004, 0, 0.012)) for q in bord], 0.007, 'caoutchouc', 8)
        # longeron, et vis d'aile
        p.boite((s * 0.36, 0.05, 0.395), (0.075, 0.95, 0.105), 'noir', 0.008, 2)
        for k in range(6):
            boulon_ = V((s * 0.606, YR + 0.08 + k * 0.145, 1.082))
            p.cyl(boulon_, boulon_ + V((0, 0, 0.007)), 0.0075, 'acier', 6, 0.001)
        # tourelle d'amortisseur
        p.tour([(0.088, 0.0), (0.086, 0.09), (0.074, 0.112), (0.030, 0.116), (0.028, 0.122), (0, 0.122)], P, 40, T(s * 0.535, -0.05, 0.80))
        for a in range(3):
            q = V((s * 0.535 + 0.05 * math.cos(a * 2.1), -0.05 + 0.05 * math.sin(a * 2.1), 0.914))
            p.cyl(q, q + V((0, 0, 0.014)), 0.008, 'acier', 6, 0.001)
        p.cyl((s * 0.535, -0.05, 0.92), (s * 0.535, -0.05, 0.955), 0.012, 'acier', 16, 0.002)
        # patte de support moteur, du longeron au silentbloc
        p.boite((s * 0.295, 0, 0.452), (0.13, 0.075, 0.012), 'noir', 0.004)
        p.plaque([(0, 0), (0.09, 0), (0, 0.05)], ep=0.006, mat='noir', M=repere((s * 0.34, 0.034, 0.446), (-s, 0, 0), (0, 0, -1)))
    # tablier : grande tôle embossée, insonorisant, bandeau d'auvent
    solide(p, lambda Q: inter((np.abs(Q[:, 1] - YR + 0.004 + 0.010 * bosse(Q[:, 2], 0.78, 0.028) + 0.010 * bosse(Q[:, 2], 0.60, 0.028) - 0.07 * marche(0.62 - Q[:, 2], 0, 0.22) * marche(0.24 - np.abs(Q[:, 0]), 0, 0.1) * -1) - 0.006, np.abs(Q[:, 0]) - 0.605, Q[:, 2] - 1.13, 0.36 - Q[:, 2]), 0.004), (-0.63, YR - 0.13, 0.33), (0.63, YR + 0.06, 1.15), 0.011, P, 5200)
    p.boite((0, YR - 0.005, 1.128), (1.20, 0.055, 0.024), P, 0.008, 2)
    p.tube([V((x, YR + 0.018, 1.146)) for x in np.linspace(-0.59, 0.59, 9)], 0.008, 'caoutchouc', 8)
    solide(p, lambda Q: inter((np.abs(Q[:, 1] - YR - 0.017) - 0.011 - 0.004 * np.sin(Q[:, 0] * 2 * PI / 0.05) * np.sin(Q[:, 2] * 2 * PI / 0.05), np.abs(Q[:, 0] + 0.02) - 0.21, np.abs(Q[:, 2] - 0.965) - 0.115), 0.012), (-0.26, YR - 0.01, 0.83), (0.22, YR + 0.05, 1.10), 0.008, 'noir', 3400)
    # traverse avant et supports de radiateur
    p.boite((0, YF + 0.02, 1.030), (1.17, 0.052, 0.030), P, 0.008, 2)
    p.boite((0, YF + 0.02, 0.40), (1.10, 0.07, 0.07), 'noir', 0.010, 2)
    for s in (-1, 1):
        p.boite((s * 0.42, YF + 0.02, 0.715), (0.24, 0.012, 0.60), P, 0.004)
        for z in (0.55, 0.88):
            p.cyl((s * 0.345, YF + 0.010, z), (s * 0.345, YF - 0.014, z), 0.009, 'acier', 6, 0.001)
    p.cyl((0, YF + 0.02, 1.045), (0, YF + 0.02, 1.062), 0.022, 'acier', 24, 0.002)      # gâche de serrure
    p.boite((0, YF + 0.005, 1.052), (0.075, 0.018, 0.012), 'acier', 0.002)
    # bac de batterie, à droite contre le tablier
    p.boite((0.425, -0.235, 0.772), (0.225, 0.275, 0.010), 'noir', 0.004)
    for x, y, a, b in ((0.425, -0.370, 0.225, 0.008), (0.425, -0.100, 0.225, 0.008), (0.315, -0.235, 0.008, 0.275)):
        p.boite((x, y, 0.787), (a, b, 0.034), 'noir', 0.002)
    p.plaque([(0, 0), (0.16, 0), (0, 0.20)], ep=0.006, mat='noir', M=repere((0.53, -0.10, 0.768), (-1, 0, 0), (0, 0, -1)))
    # maître-cylindre, assistance et bocal, à gauche côté pédalier
    M = T(-0.40, YR + 0.004, 0.945) @ AV
    p.tour([(0.102, 0.0), (0.104, 0.018), (0.098, 0.030), (0.103, 0.036), (0.098, 0.044), (0.080, 0.086), (0.034, 0.098), (0.030, 0.104), (0, 0.104)], 'noir', 44, M)
    p.cyl((-0.40, YR + 0.10, 0.945), (-0.40, YR + 0.245, 0.945), 0.020, 'fonte', 24, 0.003)
    solide(p, lambda Q: inter((np.abs(Q[:, 0] + 0.40) - 0.036, np.abs(Q[:, 1] - YR - 0.165) - 0.056, np.abs(Q[:, 2] - 1.000) - 0.026), 0.014), (-0.45, YR + 0.09, 0.96), (-0.35, YR + 0.24, 1.04), 0.006, 'creme', 900)
    p.tour([(0.026, 0), (0.026, 0.014), (0.022, 0.018), (0, 0.018)], 'noir', 24, T(-0.40, YR + 0.165, 1.024))
    for k in (0, 1):
        moteurs.gaine(p, [(-0.382, YR + 0.15 + k * 0.05, 0.945), (-0.345, YR + 0.15 + k * 0.05, 0.93), (-0.33, YR + 0.05, 0.80 - k * 0.02), (-0.33, YR + 0.03, 0.46)], 0.0032, 'laiton', 7)
    # vase d'expansion translucide, lave-glace, collecteur d'air
    for c, d, m in (((0.47, 0.30, 0.86), (0.062, 0.085, 0.085), 'creme'), ((-0.485, 0.31, 0.845), (0.055, 0.100, 0.100), 'email')):
        solide(p, lambda Q, c=c, d=d: inter(tuple(np.abs(Q[:, i] - c[i]) - d[i] for i in range(3)), 0.024) + 0.003 * bosse(Q[:, 2], c[2] + 0.02, 0.006), V(c) - V(d) - V((0.02, 0.02, 0.02)), V(c) + V(d) + V((0.02, 0.02, 0.02)), 0.0075, m, 1500)
        p.tour([(0.024, 0), (0.024, 0.016), (0.020, 0.020), (0, 0.020)], 'noir' if m == 'creme' else 'bleu', 24, T(c[0], c[1], c[2] + d[2] - 0.004))
    moteurs.durite(p, [(0.47, 0.30, 0.775), (0.47, 0.30, 0.70), (0.33, 0.40, 0.62)], 0.009, True)
    # faisceau : tresse principale, dérivations, boîte à fusibles, relais
    moteurs.gaine(p, [(-0.56, YR + 0.03, 1.02), (-0.20, YR + 0.045, 1.085), (0.22, YR + 0.045, 1.085), (0.54, YR + 0.03, 1.02), (0.575, -0.05, 1.03), (0.575, YF - 0.05, 1.01)], 0.0105, 'noir', 9)
    moteurs.gaine(p, [(-0.56, YR + 0.03, 1.02), (-0.578, 0.0, 1.03), (-0.575, YF - 0.05, 1.00)], 0.0075, 'noir', 8)
    p.boite((0.30, YR + 0.034, 0.975), (0.125, 0.050, 0.085), 'noir', 0.006, 2)
    for k in range(4):
        p.boite((0.258 + k * 0.028, YR + 0.062, 0.985), (0.020, 0.006, 0.040), ('orange', 'creme', 'ocre', 'bleu')[k], 0.0015)
    for k in range(5):
        p.boite((-0.18 + k * 0.10, YR + 0.052, 1.085), (0.013, 0.026, 0.026), 'noir', 0.002)
    # câble d'accélérateur, tuyaux de chauffage
    moteurs.gaine(p, [(-0.12, YR + 0.0, 0.86), (-0.10, YR + 0.12, 0.90), (0.02, YR + 0.20, 0.99)], 0.0042, 'noir', 7)
    for k in (0, 1):
        moteurs.durite(p, [(0.10 + k * 0.06, YR + 0.004, 0.80), (0.10 + k * 0.06, YR + 0.07, 0.80), (0.20 + k * 0.05, YR + 0.12, 0.72), (0.24 + k * 0.03, 0.02, 0.56)], 0.0115, True)
    # plaque d'identification
    p.plaque(rect(-0.05, -0.028, 0.05, 0.028, 0.004), ep=0.001, mat='alu', M=T(-0.235, YR + 0.006, 0.86) @ R(PI / 2, 'X') @ R(PI, 'Y'))
    p.finir()


def beq():
    p = neuve('bequille')     # tige de 1 m vers +Z, étirée ni déformée : le client la fait pivoter
    p.tube([V((0, 0, 0)), V((0, 0, 0.62)), V((0.012, 0, 0.645)), V((0.030, 0, 0.652))], 0.0048, 'acier', 10)
    p.tour([(0.0085, 0.03), (0.0095, 0.04), (0.0095, 0.13), (0.0085, 0.14)], 'orange', 16, T(0, 0, 0.42))
    p.finir()


def chevre():
    p = neuve('chevre')
    J = 'ocre'
    for s in (-1, 1):   # longerons bas, roulettes
        p.tube([V((s * 0.17, -1.02, 0.115)), V((s * 0.36, -0.86, 0.115)), V((s * 0.43, -0.55, 0.115)), V((s * 0.43, 0.42, 0.115))], 0.036, J, 16)
        for y in (0.42, -0.98):
            x = s * (0.43 if y > 0 else 0.17)
            p.boite((x, y, 0.108), (0.075, 0.085, 0.006), 'acier', 0.002)
            for d in (-1, 1):
                p.boite((x + d * 0.021, y - 0.016, 0.074), (0.004, 0.045, 0.066), 'acier', 0.001)
            p.tour([(0.012, -0.015), (0.044, -0.015), (0.048, -0.010), (0.048, 0.010), (0.044, 0.015), (0.012, 0.015)], 'fonte', 32, T(x, y - 0.02, 0.048) @ R(PI / 2, 'Y'))
            p.cyl((x - 0.028, y - 0.02, 0.048), (x + 0.028, y - 0.02, 0.048), 0.007, 'acier', 12, 0.001)
    p.boite((0, -0.93, 0.115), (0.50, 0.075, 0.075), J, 0.008, 2)
    p.boite((0, -0.93, 0.90), (0.088, 0.088, 1.52), J, 0.010, 2)      # mât
    for s in (-1, 1):
        p.plaque([(0, 0), (0.16, 0), (0, 0.22)], ep=0.008, mat=J, M=repere((s * 0.044, -0.93, 0.15), (s, 0, 0), (0, 0, 1)))
        p.tube([V((s * 0.05, -0.965, 1.02)), V((s * 0.09, -1.10, 1.03)), V((s * 0.24, -1.13, 1.03))], 0.013, 'acier', 12)
        p.tour([(0.0165, 0), (0.0175, 0.01), (0.0175, 0.095), (0.0165, 0.105), (0, 0.105)], 'caoutchouc', 18, dans_axe((s * 0.15, -1.13, 1.03), (s * 0.25, -1.13, 1.03)))
        p.boite((s * 0.050, -0.93, 1.66), (0.010, 0.13, 0.17), J, 0.004)
        p.boite((s * 0.050, -0.80, 0.52), (0.010, 0.16, 0.11), J, 0.004)
    p.boite((0, -0.455, 1.665), (0.078, 1.06, 0.078), J, 0.008, 2)     # flèche
    p.boite((0, 0.02, 1.665), (0.060, 0.26, 0.060), 'acier', 0.006, 2)
    p.cyl((-0.072, -0.93, 1.665), (0.072, -0.93, 1.665), 0.013, 'acier', 16, 0.002)
    p.cyl((-0.072, -0.775, 0.52), (0.072, -0.775, 0.52), 0.011, 'acier', 16, 0.002)
    a, b = V((0, -0.775, 0.52)), V((0, -0.40, 1.615))      # vérin hydraulique
    d = (b - a).normalized()
    p.tour([(0.0, 0), (0.048, 0.002), (0.050, 0.012), (0.050, 0.075), (0.043, 0.082), (0.043, 0.60), (0.046, 0.605), (0.046, 0.635), (0.030, 0.642), (0, 0.642)], 'orange', 36, dans_axe(a, a + d))
    p.cyl(a + d * 0.63, b, 0.021, 'chrome', 24, 0.002)
    for s in (-1, 1):
        p.boite((s * 0.040, -0.40, 1.60), (0.008, 0.075, 0.075), J, 0.003)
    p.cyl((-0.055, -0.40, 1.605), (0.055, -0.40, 1.605), 0.010, 'acier', 16, 0.002)
    q = a + d * 0.05
    p.tube([q + V((0.045, 0, 0)), q + V((0.085, -0.02, 0.02)), q + V((0.13, -0.19, 0.30))], 0.010, 'acier', 10)     # levier de pompe
    p.tour([(0.014, 0), (0.015, 0.01), (0.015, 0.10), (0, 0.11)], 'caoutchouc', 16, dans_axe(q + V((0.115, -0.14, 0.22)), q + V((0.13, -0.19, 0.30))))
    p.texte('1 T', T(0.0395, -0.36, 1.665) @ R(PI / 2, 'Z') @ R(PI / 2, 'X'), 0.045, 'noir', 0.0004, 2)
    p.texte('1 T', T(-0.0395, -0.36, 1.665) @ R(-PI / 2, 'Z') @ R(PI / 2, 'X'), 0.045, 'noir', 0.0004, 2)
    # émerillon et crochet
    p.tour([(0.012, 0), (0.017, 0.006), (0.017, 0.030), (0.010, 0.040), (0, 0.040)], 'acier', 20, T(0, 0, 1.585))
    p.tube([V((0, 0, 1.59)), V((0, 0, 1.565))] + [V((0.030 * math.sin(t), 0, 1.533 + 0.030 * math.cos(t))) for t in np.linspace(0.35, 4.4, 14)], 0.0088, 'acier', 10)
    p.finir()


def chaine():
    p = neuve('chaine')
    n = 25
    for k in range(n):
        M = T(0, 0, -(k + 0.5) / n) @ R(PI / 2 * (k % 2), 'Z')
        pts = [V((0.0095 * math.cos(t), 0, 0.017 * math.copysign(1, math.sin(t)) + 0.0095 * math.sin(t))) for t in np.linspace(0.01, 2 * PI - 0.01, 16)]
        p.tube([M @ q for q in pts], 0.0036, 'acier', 7, ferme=True)
    p.finir()


def berceau():
    p = neuve('berceau')
    for x in (-0.22, 0.22):
        p.boite((x, 0, 0.040), (0.075, 0.62, 0.080), 'bois_clair', 0.004)
    for y in (-0.25, 0.0, 0.25):
        p.boite((0, y, 0.094), (0.60, 0.095, 0.026), 'bois_clair', 0.003)
        for x in (-0.22, 0.22):
            for d in (-0.02, 0.02):
                p.cyl((x + d, y + d, 0.107), (x + d, y + d, 0.1085), 0.0042, 'acier', 8)
    p.finir()


def petites():
    # l'alternateur, couché sur son flanc
    p = neuve('mec_alternateur')
    vieux = dict(moteurs.ORGANES)
    moteurs.ORGANES.clear()
    moteurs.ORGANES['alternateur'] = p
    moteurs.alternateur(p, (0, 0.07, 0.072))
    p.boite((0.0, 0.012, 0.010), (0.045, 0.030, 0.020), 'alu', 0.003)
    p.finir()
    c = neuve('mec_courroie')
    moteurs.ORGANES['courroie'] = c
    ring = []
    for t in np.linspace(0, 2 * PI, 97)[:-1]:
        r = 0.125 + 0.030 * math.cos(2 * t) + 0.010 * math.cos(3 * t + 0.6)
        ring.append((r * math.cos(t) * 0.80, r * math.sin(t) * 1.06, 0.007 + 0.004 * math.sin(3 * t)))
    Q = np.array(ring)
    N = Q - Q.mean(0)
    N[:, 2] = 0
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    ruban(c, Q, N, 0.0055, 0.0042, 'caoutchouc', 6, ferme=True)
    c.finir()
    b = neuve('mec_bougies')
    for k in range(4):
        M = T(-0.066 + k * 0.044, 0.0, 0.012) @ R(PI / 2, 'X') @ T(0, 0, -0.035)
        b.tour([(0.0, -0.010), (0.0022, -0.010), (0.0022, -0.001), (0.0066, 0.0), (0.0070, 0.004), (0.0070, 0.018), (0.0095, 0.019), (0.0095, 0.0205)], 'acier', 18, M)
        b.tour([(0.0118, 0.0205), (0.0118, 0.030), (0.0085, 0.032)], 'acier', 6, M)
        b.tour([(0.0082, 0.031), (0.0072, 0.036), (0.0062, 0.040), (0.0068, 0.043), (0.0060, 0.046), (0.0066, 0.049), (0.0056, 0.052), (0.0050, 0.062)], 'email', 20, M)
        b.tour([(0.0036, 0.061), (0.0040, 0.064), (0.0032, 0.068), (0.0040, 0.071), (0, 0.073)], 'laiton', 14, M)
    b.boite((0, 0.0, 0.0018), (0.196, 0.13, 0.0036), 'carton', 0.001)
    b.finir()
    moteurs.ORGANES.clear()
    moteurs.ORGANES.update(vieux)


if __name__ == '__main__':
    vider()
    base.FACTEUR[0] = 0.8
    commun.MATERIAUX.setdefault('carton', ('#a9824f', 0, 0.95, 1, 0))
    for f in (baie, beq, chevre, chaine, berceau, petites):
        f()
        chrono(f.__name__)
    # chaque pièce s'ombre seule : elles ne partagent pas le même endroit
    for p in objets:
        occlusion([p.obj], sol=None, n=20 if p.nom != 'baie' else 28)
    objs = [p.obj for p in objets]
    for o in objs:
        print(f'{o.name:18s} {triangles(o)}')
    base._ecrire(os.path.join(GARAGE, 'sous_capot.glb'), objs)
    liste = []
    for o in objs:
        n = o.name
        o.name = n + '#'
        q = base.reduit(o, 0.25, 120)
        q.name = n
        liste.append(q)
    base._ecrire(os.path.join(GARAGE, 'sous_capot.n1.glb'), liste)
    print('n1', sum(triangles(q) for q in liste))
