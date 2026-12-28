"""Pièces de mécanique à poser autour du moteur : radiateurs, batterie, boîtes, freins, attelages, adaptations.

Usage : blender -b --python-exit-code 1 -P accessoires.py
Radiateur : pivot au centre du faisceau, face avant vers +Y. Boîte : pivot au centre de la bride moteur, corps vers -Y.
Batterie : pivot dessous. Frein : pivot au centre de roue, extérieur vers +X. Attelage : pivot sur la traverse arrière, vers -Y.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieces import *
import base
from moteurs import boulon, AV, AR, cote_x, ventilateur


def piece_(nom, **ex):
    p = Piece(nom, extras=ex)
    p.sol = None
    return p


def radiateur(cle, l, h, e, rangs, ventil=0):
    p = piece_('radiateur_' + cle, radiateur=cle, largeur=l, hauteur=h, epaisseur=e)
    hb = 0.045
    hc = h - 2 * hb
    p.boite((0, 0, 0), (l - 0.05, e * 0.55, hc), 'noir', 0)
    n = int((l - 0.05) / 0.0092)
    for k in range(n):         # ailettes fines devant et derrière
        x = -(l - 0.05) / 2 + (k + 0.5) * (l - 0.05) / n
        p.boite((x, 0, 0), (0.0016, e * 0.92, hc), 'alu', 0)
    for k in range(int(hc / 0.026)):
        z = -hc / 2 + (k + 0.5) * hc / int(hc / 0.026)
        p.boite((0, 0, z), (l - 0.05, e * 0.80, 0.0030), 'laiton', 0)
    for s in (-1, 1):
        solide(p, lambda P: inter((np.abs(P[:, 0]) - l / 2, np.abs(P[:, 1]) - e * 0.72, np.abs(P[:, 2] - s * (hc / 2 + hb / 2)) - hb / 2), 0.014) - 0.0022 * np.clip(np.cos(P[:, 0] * 2 * PI / 0.075), 0, 1) ** 4, (-l / 2 - 0.01, -e - 0.01, s * (hc / 2 + hb / 2) - 0.035), (l / 2 + 0.01, e + 0.01, s * (hc / 2 + hb / 2) + 0.035), 0.0066, 'noir' if cle != 'grand' else 'alu', 1300)
        p.boite((s * (l / 2 - 0.014), 0, 0), (0.022, e * 1.05, hc + 0.01), 'noir' if cle != 'grand' else 'alu', 0.004)
        p.plaque(chemin([(-0.02, -0.035), (0.028, -0.035), (0.028, 0.035), (-0.02, 0.035)], 0.008, 3, True), [cercle(0.012, 0, 0.006, 12)], 0.003, 'acier', b=0.0008, M=repere((s * (l / 2 + 0.008), e * 0.3, hc * 0.28), (s, 0, 0), (0, 0, 1)))
        boulon(p, (s * (l / 2 + 0.020), e * 0.3 + 0.001, hc * 0.28), (0, 1, 0), 0.0055)
    p.tour([(0.017, 0), (0.017, 0.012), (0.026, 0.014), (0.028, 0.018), (0.028, 0.025), (0.020, 0.030), (0, 0.032)], 'laiton', 24, T(-l * 0.22 if ventil == 0 else l * 0.2, 0, h / 2 - 0.004))
    for x, z in ((l * 0.30, hc / 2 + hb * 0.5), (-l * 0.30, -hc / 2 - hb * 0.5)):
        p.tour([(0.021, 0), (0.0165, 0.010), (0.0165, 0.030), (0.0180, 0.034), (0.0165, 0.038), (0.0130, 0.038), (0.0130, 0.01)], 'laiton' if cle != 'grand' else 'alu', 20, T(x, -e * 0.70, z) @ AR)
    ex = {'durite_haute': [l * 0.30, -e * 0.7 - 0.035, hc / 2 + hb * 0.5], 'durite_basse': [-l * 0.30, -e * 0.7 - 0.035, -hc / 2 - hb * 0.5]}
    p.extras.update(ex)
    if ventil:                 # deux ventilateurs électriques dans leur buse
        for s in (-1, 1):
            c = V((s * l * 0.245, -e * 0.75 - 0.028, 0))
            M = T(*c) @ AV
            r = min(l * 0.235, hc * 0.46)
            p.anneau([(r * 1.01, -0.020), (r * 1.05, -0.020), (r * 1.05, 0.028), (r * 1.01, 0.028)], 'noir', 44, M)
            for k in range(4):
                p.boite((r * 0.55, 0, -0.018), (r * 0.98, 0.012, 0.005), 'noir', 0.001, 1, M @ R(PI / 2 * k + 0.4, 'Z'))
            p.tour([(0, -0.045), (0.030, -0.045), (0.034, -0.040), (0.034, -0.010), (0, -0.008)], 'noir', 24, M)
            for k in range(7):
                Q = M @ R(2 * PI * k / 7, 'Z')
                an = []
                for q in np.linspace(0.18, 0.97, 5):
                    a = lerp(0.8, 0.4, q)
                    w = r * 0.20
                    an.append([V((r * q, u * w * math.cos(a), u * w * math.sin(a) + 0.006 * (1 - u * u) + e_)) for u, e_ in ((-1, 0.001), (0, 0.001), (1, 0.001), (1, -0.001), (0, -0.001), (-1, -0.001))])
                p.loft(an, 'noir', M=Q)
            p.tour([(r * 0.20, -0.008), (r * 0.20, 0.010), (r * 0.12, 0.016), (0, 0.017)], 'noir', 24, M)
        p.plaque(rect(-l / 2 + 0.02, -hc / 2, l / 2 - 0.02, hc / 2, 0.01), [cercle(s * l * 0.245, 0, min(l * 0.235, hc * 0.46), 40) for s in (1, -1)], 0.003, 'noir', M=T(0, -e * 0.55 - 0.004, 0) @ R(PI / 2, 'X'))
    p.finir()


def batterie():
    p = piece_('batterie', kg=14)
    l, w, h = 0.185, 0.140, 0.165
    solide(p, lambda P: inter((np.abs(P[:, 0]) - l / 2, np.abs(P[:, 1]) - w / 2, P[:, 2] - h * 0.82, -P[:, 2]), 0.006) - 0.0022 * np.clip(np.cos(P[:, 0] * 2 * PI / 0.030), 0, 1) ** 6 * marche(np.abs(P[:, 2] - h * 0.4), h * 0.34, h * 0.30), (-l / 2 - 0.01, -w / 2 - 0.01, -0.008), (l / 2 + 0.01, w / 2 + 0.01, h * 0.85), 0.0048, 'noir', 2200)
    p.boite((0, 0, h * 0.86), (l + 0.004, w + 0.004, h * 0.12), 'creme', 0.004, 2)
    p.boite((0, w * 0.18, h * 0.935), (l * 0.86, w * 0.34, 0.012), 'creme', 0.003, 2)
    for k in range(6):
        p.tour([(0.0085, 0), (0.0085, 0.004), (0.006, 0.005), (0, 0.005)], 'orange', 14, T(-l * 0.36 + k * l * 0.144, w * 0.18, h * 0.935 + 0.006))
    for s, m in ((-1, 'noir'), (1, 'plastique')):
        x = s * l * 0.37
        q = V((x, -w * 0.28, h * 0.92))
        p.cyl(q, q + V((0, 0, 0.018)), 0.0085, 'acier', 16, 0.001)
        p.tour([(0.0135, 0.004), (0.0140, 0.016), (0.009, 0.018), (0, 0.018)], 'laiton', 18, T(*q))
        p.boite(q + V((0, -0.018, 0.010)), (0.012, 0.022, 0.011), 'laiton', 0.002)
        p.vis(q + V((0.006, -0.022, 0.010)), (1, 0, 0), 0.0045, 'acier', 0.008)
        p.tube(chemin([q + V((0, -0.028, 0.010)), q + V((0, -0.060, 0.012)), q + V((s * 0.02, -0.085, -0.05)), q + V((s * 0.03, -0.075, -0.16))], 0.035, 7), 0.0062, m, 10)
    # bride et tirants
    p.boite((0, 0.0, h * 0.945 + 0.004), (0.020, w + 0.035, 0.005), 'acier', 0.0015)
    for s in (-1, 1):
        p.cyl((0, s * (w / 2 + 0.012), 0.0), (0, s * (w / 2 + 0.012), h + 0.004), 0.0032, 'acier', 8)
        boulon(p, (0, s * (w / 2 + 0.012), h * 0.945 + 0.006), (0, 0, 1), 0.0055, 0.006)
    p.plaque(rect(-0.060, -0.026, 0.060, 0.026, 0.004), ep=0.0006, mat='ocre', M=repere((0, w / 2 + 0.0026, h * 0.42), (-1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.0006))
    p.texte('12 V  44 Ah', repere((0, w / 2 + 0.0034, h * 0.42), (-1, 0, 0), (0, 0, 1)), 0.018, 'noir', 0.0002, 1)
    p.finir()


def boite_v(cle, L, r0, r1, rv, mat='alu', prise=True, rapport=5):
    """Boîte de vitesses : cloche conique nervurée, carter, tirage de levier, sortie."""
    p = piece_('boite_' + cle, boite=cle, longueur=L)
    lc = 0.13 if rv < 0.2 else 0.19

    def champ(P):
        x, y, z = P[:, 0], -P[:, 1], P[:, 2]
        a = np.arctan2(z, x)
        q = np.hypot(x, z)
        rc = lerp(rv, r0 * 1.12, np.clip(y / lc, 0, 1) ** 0.75)
        cloche = inter((q - rc, -y, y - lc), 0.006) - 0.005 * np.clip(np.cos(a * 9), 0, 1) ** 8 * marche(y, 0.012, 0.03)
        W = lerp(r0, r1, np.clip((y - lc) / (L - lc), 0, 1))
        corps = inter((np.abs(x) - W * 0.92, z - W * 0.95, -z - W * 1.25, lc - 0.01 - y, y - L), 0.022)
        corps = corps - 0.0045 * np.clip(np.cos((y - lc) * 2 * PI / 0.062), 0, 1) ** 8
        d = union(cloche, corps, 0.02)
        for u in (lc + 0.012, lc + (L - lc) * 0.62):
            d = union(d, inter((np.abs(x) - r0 * 0.92 - 0.012, z - r0 * 0.95 - 0.010, -z - r0 * 1.25 - 0.010, np.abs(y - u) - 0.006), 0.012), 0.004)
        d = union(d, inter((np.abs(x) - r0 * 0.55, np.abs(y - L * 0.70) - r0 * 0.75, np.abs(z - r0 * 0.98) - 0.016), 0.008), 0.008)
        return union(d, capsule(np.stack([x, y, z], 1), (0, L, 0), (0, L + 0.045, 0), r1 * 0.55), 0.015) * 0.9
    m = max(rv, r0 * 1.35) + 0.02
    solide(p, champ, (-m, -L - 0.10, -m), (m, 0.015, m), 0.0066 if rv < 0.2 else 0.0095, mat, 6500)
    for k in range(10):
        a = 2 * PI * k / 10 + 0.3
        boulon(p, (rv * 0.92 * math.cos(a), -0.014, rv * 0.92 * math.sin(a)), (0, -1, 0), 0.0055, 0.007)
    for u in (lc + 0.012, lc + (L - lc) * 0.62):
        for a in np.linspace(0, 2 * PI, 9)[:-1]:
            boulon(p, (r0 * 0.98 * math.cos(a) * 0.98, -u - 0.005, r0 * 1.02 * math.sin(a) - 0.012), (0, -1, 0), 0.0045, 0.005)
    # sélecteur, bouchon, fourchette, flasque de sortie
    zt = r0 * 0.98 + 0.016
    p.tour([(0.030, 0), (0.030, 0.008), (0.020, 0.020), (0.012, 0.024), (0.010, 0.050), (0, 0.052)], 'acier', 24, T(0, -L * 0.70, zt))
    p.tour([(r1 * 0.75, 0), (r1 * 0.78, 0.003), (r1 * 0.78, 0.012), (r1 * 0.40, 0.014), (r1 * 0.36, 0.024), (0, 0.024)], 'acier', 32, T(0, -L - 0.042, 0) @ AR)
    for k in range(4):
        a = 2 * PI * k / 4 + PI / 4
        boulon(p, (r1 * 0.60 * math.cos(a), -L - 0.055, r1 * 0.60 * math.sin(a)), (0, -1, 0), 0.0058, 0.008)
    boulon(p, (r0 * 0.92, -L * 0.62, -r0 * 0.6), (1, 0, 0), 0.010, 0.007, 'laiton')
    p.boite((rv * 0.72, -lc * 0.55, -0.02), (0.05, 0.022, 0.026), 'acier', 0.004)
    p.boite((0, -L * 0.86, -r1 * 1.22 - 0.018), (0.16, 0.055, 0.022), 'caoutchouc', 0.005)
    if cle == 'cinqCourte':
        p.texte('MONTAGNE', repere((r0 * 0.935, -L * 0.56, 0.01), (0, 1, 0), (0, 0, 1)), 0.020, 'orange', 0.0008, 1)
    if cle == 'huitCamion':      # doubleur de gamme et prise de force
        p.tour([(0.10, 0), (0.105, 0.006), (0.105, 0.09), (0.09, 0.10), (0, 0.10)], mat, 36, T(0, -L * 0.93, 0.0) @ AR)
        p.boite((-r0 * 0.92 - 0.035, -L * 0.50, -0.03), (0.09, 0.17, 0.13), mat, 0.014)
        p.tour([(0.034, 0), (0.034, 0.04), (0.020, 0.044), (0.020, 0.08), (0, 0.08)], 'acier', 24, T(-r0 * 0.92 - 0.035, -L * 0.50 - 0.085, -0.03) @ AR)
    p.extras['sortie'] = [0, -L - 0.066, 0]
    p.finir()


def reducteur():
    p = piece_('boite_reducteur', boite='reducteur', longueur=0.20)

    def champ(P):
        x, y, z = P[:, 0], -P[:, 1], P[:, 2]
        Q = np.stack([x, y, z], 1)
        d = inter((np.hypot(x, z) - 0.150, -y, y - 0.055), 0.008)
        d = union(d, inter((np.hypot(x, z) - 0.115, 0.02 - y, y - 0.145), 0.018), 0.02)
        d = union(d, inter((np.hypot(x - 0.0, z + 0.115) - 0.105, 0.015 - y, y - 0.165), 0.018), 0.022)
        a = np.arctan2(z + 0.115, x)
        return (union(d, capsule(Q, (0, 0.16, -0.115), (0, 0.205, -0.115), 0.040), 0.015) - 0.004 * np.clip(np.cos(a * 10), 0, 1) ** 8 * marche(y, 0.05, 0.08)) * 0.9
    solide(p, champ, (-0.17, -0.27, -0.25), (0.17, 0.012, 0.17), 0.0066, 'alu', 4800)
    for k in range(10):
        a = 2 * PI * k / 10
        boulon(p, (0.139 * math.cos(a), -0.055, 0.139 * math.sin(a)), (0, -1, 0), 0.0052)
    p.tour([(0.045, 0), (0.047, 0.012), (0.024, 0.014), (0.022, 0.024), (0, 0.024)], 'acier', 32, T(0, -0.236, -0.115) @ AR)
    boulon(p, (0.098, -0.09, -0.14), (1, 0, 0), 0.010, 0.007, 'laiton')
    p.extras['sortie'] = [0, -0.26, -0.115]
    p.finir()


def freins():
    p = piece_('frein_tambours', frein='tambours', axe='X')
    tambour(p, (0.02, 0, 0), 1, 0.115, 0.055)
    p.tour([(0.118, -0.045), (0.120, -0.040), (0.030, -0.036)], 'noir', 36, cote_x(1))
    p.finir()
    for cle, r, e, n, coul in (('disques', 0.120, 0.010, 0, 'fonte'), ('renforces', 0.140, 0.022, 36, 'orange'), ('air', 0.190, 0.034, 40, 'noir')):
        p = piece_('frein_' + cle, frein=cle, axe='X', rayon=r)
        M = cote_x(1)
        p.anneau([(r * 0.58, -e / 2), (r, -e / 2), (r, -e / 2 + (e * 0.3 if n else e)), (r * 0.58, -e / 2 + (e * 0.3 if n else e))], 'acier', 56, M)
        if n:
            p.anneau([(r * 0.58, e / 2 - e * 0.3), (r, e / 2 - e * 0.3), (r, e / 2), (r * 0.58, e / 2)], 'acier', 56, M)
            for k in range(n):
                p.boite((r * 0.79, 0, 0), (r * 0.40, 0.0035, e * 0.5), 'fonte', 0, M=M @ R(2 * PI * k / n, 'Z'))
        p.tour([(r * 0.60, -e / 2 + 0.001), (r * 0.60, e / 2 + 0.018), (r * 0.56, e / 2 + 0.024), (0.032, e / 2 + 0.024), (0.030, e / 2 + 0.036), (0, e / 2 + 0.037)], 'fonte', 44, M)
        k_ = r / 0.12

        def champ(P):
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            q = np.hypot(y, z)
            a = np.arctan2(y, z)
            d = inter((np.abs(q - r * 0.86) - r * 0.27, np.abs(a) * r * 0.86 - 0.062 * k_, np.abs(x) - e / 2 - 0.030 * k_), 0.010)
            d = -union(-d, inter((np.abs(x) - e / 2 - 0.004, q - r * 1.02), 0.002), 0.003)
            return union(d, capsule(P, (-e / 2 - 0.02 * k_, 0, r * 0.84), (-e / 2 - 0.052 * k_, 0, r * 0.84), 0.027 * k_), 0.008)
        solide(p, champ, (-0.13 * k_, -0.09 * k_, r * 0.5), (0.08 * k_, 0.09 * k_, r * 1.22), 0.0058, coul, 2000)
        if cle == 'air':
            p.tour([(0, 0), (0.060, 0.002), (0.074, 0.02), (0.076, 0.040), (0.082, 0.044), (0.082, 0.052), (0.074, 0.058), (0.060, 0.085), (0, 0.09)], 'noir', 36, T(-0.11, 0, r * 0.84) @ cote_x(-1))
        durite(p, [(-e / 2 - 0.055 * k_, 0, r * 0.90), (-e / 2 - 0.10 * k_, 0.02, r * 0.95), (-e / 2 - 0.14 * k_, 0.05, r * 0.6)], 0.005, False)
        p.finir()


from moteurs import durite  # noqa: E402


def attelages():
    def boule(p, z=0.0, r=0.025):
        p.tour([(r * 0.62, -0.035), (r * 0.62, -0.012), (r * 0.70, -r * 0.6)] + [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(-0.75, PI / 2 - 0.30, 12)] + [(0, r * math.sin(PI / 2 - 0.30))], 'chrome', 32, T(0, -0.16, z + 0.055))
    for cle, e in (('boule', 0.024), ('bouleRenforcee', 0.034)):
        p = piece_('attelage_' + cle, attelage=cle, boule=[0, -0.16, 0.055])
        p.boite((0, 0.02, 0), (0.62 if e < 0.03 else 0.78, 0.045 + e * 0.4, 0.045 + e * 0.6), 'noir', 0.006, 2)
        for s in (-1, 1):
            p.boite((s * (0.30 if e < 0.03 else 0.38), 0.08, 0.01), (0.012, 0.16, 0.09), 'noir', 0.003)
            for k in range(2):
                boulon(p, (s * (0.308 if e < 0.03 else 0.388), 0.05 + k * 0.06, 0.01), (s, 0, 0), 0.009, 0.009)
        p.tube(chemin([(0, 0.0, -0.005), (0, -0.09, -0.012), (0, -0.16, -0.008), (0, -0.16, 0.030)], 0.045, 7), e * 0.62, 'noir', 16)
        if e > 0.03:
            for s in (-1, 1):
                p.plaque([(0, 0), (0.11, 0), (0, 0.11)], ep=0.008, mat='noir', b=0.001, M=repere((s * 0.004 + 0.004, -0.004, -0.02), (0, -1, 0), (s * 0.0 + 0.0, 0, 1)))
        boule(p)
        # prise électrique et anneaux de sécurité
        p.boite((0.13, -0.012, 0.006), (0.075, 0.006, 0.075), 'noir', 0.002)
        p.tour([(0.028, 0), (0.030, 0.004), (0.030, 0.028), (0.026, 0.034), (0, 0.035)], 'noir', 28, T(0.13, -0.014, 0.008) @ AR)
        p.boite((0.13, -0.046, 0.040), (0.05, 0.016, 0.010), 'noir', 0.003)
        for s in (-1, 1):
            p.tube([V((s * 0.075 + 0.0, -0.022 - 0.020 * math.sin(a), -0.020 + 0.020 * math.cos(a))) for a in np.linspace(0, 2 * PI, 17)[:-1]], 0.0045, 'acier', 8, ferme=True)
        p.finir()
    p = piece_('attelage_crochet', attelage='crochet', boule=[0, -0.16, 0.055])
    p.boite((0, 0.02, 0), (0.80, 0.070, 0.090), 'noir', 0.008, 2)
    p.plaque(rect(-0.10, -0.085, 0.10, 0.085, 0.012), [], 0.016, 'noir', b=0.003, M=repere((0, -0.016, 0.02), (1, 0, 0), (0, 0, 1)) @ T(0, 0, 0.016))
    for x in (-0.075, 0.075):
        for z in (-0.035, 0.08):
            boulon(p, (x, -0.034, z), (0, -1, 0), 0.012, 0.012)
    solide(p, lambda P: union(union(capsule(P, (0, -0.02, 0.0), (0, -0.12, -0.005), 0.030, 0.026), capsule(P, (0, -0.12, -0.005), (0, -0.165, 0.030), 0.026, 0.021), 0.02), capsule(P, (0, -0.165, 0.030), (0, -0.160, 0.055), 0.018), 0.012), (-0.05, -0.21, -0.05), (0.05, 0.0, 0.10), 0.0062, 'fonte', 1300)
    boule(p, 0.004)
    p.boite((0, -0.098, 0.108), (0.038, 0.12, 0.022), 'acier', 0.006, 2)
    p.cyl((0, -0.135, 0.125), (0, -0.135, 0.016), 0.011, 'chrome', 16, 0.002)
    p.tube([(0, -0.135, 0.125), (0.02, -0.135, 0.150), (0.05, -0.135, 0.152)], 0.005, 'acier', 8)
    p.boite((0, -0.040, 0.085), (0.050, 0.014, 0.075), 'acier', 0.004)
    p.finir()
    p = piece_('attelage_sellette', attelage='sellette', boule=[0, 0, 0.17])
    gorge = lambda P: np.where(P[:, 1] < 0.02, np.abs(P[:, 0]) - lerp(0.030, 0.17, np.clip((-P[:, 1] + 0.02) / 0.34, 0, 1) ** 1.2), np.hypot(P[:, 0], P[:, 1] - 0.02) - 0.030)
    solide(p, lambda P: np.maximum(inter((np.hypot(P[:, 0] / 0.44, (P[:, 1] + 0.02) / 0.36) * 0.36 - 0.36, np.abs(P[:, 2] - 0.155) - 0.016 - 0.0), 0.006), -gorge(P)), (-0.47, -0.41, 0.12), (0.47, 0.37, 0.19), 0.0105, 'fonte', 3000)
    for s in (-1, 1):
        p.plaque(chemin([(-0.17, 0), (0.17, 0), (0.05, 0.13), (-0.05, 0.13)], 0.02, 4, True), ep=0.030, mat='noir', b=0.004, M=repere((s * 0.34 + 0.015, 0.02, 0.0), (0, 1, 0), (0, 0, 1)))
        p.cyl((s * 0.29, 0.02, 0.105), (s * 0.40, 0.02, 0.105), 0.026, 'acier', 20, 0.003)
        for k in range(4):
            boulon(p, (s * 0.34, -0.12 + k * 0.093, 0.012), (0, 0, 1), 0.010, 0.010)
        p.boite((s * 0.34, 0.02, 0.005), (0.12, 0.42, 0.012), 'noir', 0.003)
    p.tube([(-0.12, 0.10, 0.12), (-0.35, 0.16, 0.115), (-0.50, 0.18, 0.115)], 0.010, 'acier', 10)
    p.finir()


def adaptations():
    p = piece_('cloche_adaptation', epaisseur=0.045, axe='Y')
    p.anneau([(0.100, -0.022), (0.152, -0.022), (0.152, -0.014), (0.146, -0.010), (0.146, 0.010), (0.156, 0.014), (0.156, 0.022), (0.100, 0.022)], 'alu', 56, AV)
    for k in range(10):
        a = 2 * PI * k / 10
        boulon(p, (0.138 * math.cos(a), 0.022, 0.138 * math.sin(a)), (0, 1, 0), 0.0055)
    p.finir()
    p = piece_('supports_soudes')          # berceau de fortune quand le moteur est trop gros
    for s in (-1, 1):
        p.boite((s * 0.33, 0, -0.03), (0.075, 0.40, 0.006), 'rouille', 0.001)
        p.boite((s * 0.33 + s * 0.035, 0, 0.0), (0.006, 0.40, 0.066), 'rouille', 0.001)
        for y in (-0.14, 0.0, 0.14):
            p.plaque([(0, 0), (0.07, 0), (0, 0.062)], ep=0.006, mat='rouille', M=repere((s * 0.368, y, -0.027), (-s, 0, 0), (0, 0, 1)))
        for y in np.linspace(-0.19, 0.19, 24):      # cordon de soudure
            p.ellipsoide((s * 0.364, y, -0.026), (0.005, 0.010, 0.005), 'acier', 7, 5)
    p.finir()


def supports_rehausses():
    """Chandelles soudées entre longeron et pattes du moteur, pour un moteur monté au-dessus du nez. Pivot : axe du vilebrequin."""
    p = piece_('supports_rehausses', hauteur=0.42)
    for s in (-1, 1):
        for y in (-0.10, 0.10):
            p.cyl((s * 0.375, y * 1.6, -0.42), (s * 0.345, y * 0.5, -0.045), 0.019, 'rouille', 16)
        p.boite((s * 0.375, 0, -0.415), (0.075, 0.42, 0.010), 'rouille', 0.002)
        p.boite((s * 0.340, 0, -0.040), (0.090, 0.16, 0.010), 'rouille', 0.002)
        p.cyl((s * 0.365, -0.10, -0.22), (s * 0.365, 0.10, -0.22), 0.013, 'rouille', 12)
        boulon(p, (s * 0.345, 0, -0.034), (0, 0, 1), 0.010, 0.012)
    p.finir()


if __name__ == '__main__':
    base.FACTEUR[0] = 0.7
    vider()
    chrono('')
    radiateur('petit', 0.40, 0.33, 0.040, 1)
    radiateur('moyen', 0.50, 0.42, 0.058, 2)
    radiateur('grand', 0.64, 0.52, 0.070, 3, 2)
    batterie()
    boite_v('quatre', 0.40, 0.080, 0.050, 0.135, rapport=4)
    boite_v('cinq', 0.48, 0.088, 0.056, 0.145)
    boite_v('cinqCourte', 0.52, 0.096, 0.062, 0.150, 'fonte')
    boite_v('six', 0.60, 0.104, 0.066, 0.160)
    boite_v('huitCamion', 0.86, 0.150, 0.100, 0.230, 'vert')
    reducteur()
    freins()
    attelages()
    adaptations()
    supports_rehausses()
    chrono('pièces')
    exporter('accessoires', 'Boîtes, radiateurs, batterie, freins, attelages', {'genre': 'accessoires'}, sol=None, niveaux=((0.28, 90),))
