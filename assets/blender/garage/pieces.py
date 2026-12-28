"""Éléments communs aux véhicules du garage : cadrans, volants, sièges, optiques, poignées, essuie-glaces, suspension."""
from base import *

PENCHE = lambda o, a: face_conducteur(o) @ Matrix.Rotation(-a, 4, 'X')     # face conducteur inclinée : le haut s'éloigne de a


def sur(S, o, d, haut=(0, 0, 1), dec=0.0):
    """Repère posé sur la surface touchée depuis o : z = normale, y au plus près de `haut`."""
    P, N = S.rayon(o, d)
    n = V(N[0])
    x = V(haut).cross(n).normalized()
    M = Matrix((x, n.cross(x), n)).transposed().to_4x4()
    M.translation = V(P[0]) + n * dec
    return M


def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def R(a, axe):
    return Matrix.Rotation(a, 4, axe)


# ------------------------------------------------------------------ optiques
def lentille(p, M, r, bombe, mat='optique', pas_=0.011, relief=0.0008, na=40, nr=9, ry=None):
    """Verre strié bombé, posé à z = 0 dans M."""
    P, T_ = [(0, 0, bombe + relief)], []
    for i in range(1, nr + 1):
        q = i / nr
        for k in range(na):
            a = 2 * PI * k / na
            x, y = r * q * math.cos(a), (ry or r) * q * math.sin(a)
            P.append((x, y, bombe * (1 - q * q) + relief * math.cos(2 * PI * x / pas_) * (1 if q < 0.96 else 0)))
    for k in range(na):
        T_.append((0, 1 + k, 1 + (k + 1) % na))
        for i in range(nr - 1):
            a, b = 1 + i * na + k, 1 + i * na + (k + 1) % na
            T_ += [(a, a + na, b + na), (a, b + na, b)]
    P = np.array(P)
    e = P[:, :2]
    gx = -2 * bombe * e[:, 0] / r ** 2 - relief * 2 * PI / pas_ * np.sin(2 * PI * e[:, 0] / pas_)
    gy = -2 * bombe * e[:, 1] / (ry or r) ** 2
    N = np.stack([-gx, -gy, np.ones(len(P))], 1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    p.maille(P, np.array(T_), N, mat, None, M)


def phare(p, M, r, coupelle=0.07, mat_fond='peinture', n=48):
    """Phare rond : cuvelage, cerclage chromé, verre strié, vis. z sort de la voiture."""
    p.tour([(r * 1.07, -coupelle), (r * 1.07, -0.004), (r * 1.02, 0.0)], mat_fond, n, M)
    p.anneau([(r * 0.93, 0.001), (r * 1.09, -0.004), (r * 1.115, 0.003), (r * 1.10, 0.012), (r * 1.05, 0.019), (r * 0.985, 0.021), (r * 0.955, 0.016)], 'chrome', n, M)
    p.anneau([(r * 0.93, 0.010), (r * 0.965, 0.010), (r * 0.965, 0.0165), (r * 0.94, 0.0165)], 'noir', n, M)
    lentille(p, M @ T(0, 0, 0.013), r * 0.95, r * 0.24)
    p.cyl(M @ V((0, -r * 1.085, 0.010)), M @ V((0, -r * 1.12, 0.010)), 0.004, 'acier', 8)


def feu_rond(p, M, r, mat, n=32, base='chrome'):
    p.anneau([(r * 0.9, 0.0), (r * 1.16, 0.0), (r * 1.18, 0.004), (r * 1.10, 0.010), (r * 0.98, 0.011)], base, n, M)
    p.tour([(r * 1.0, 0.004), (r * 0.98, 0.016), (r * 0.90, 0.021)], mat, n, M)
    lentille(p, M @ T(0, 0, 0.0205), r * 0.90, r * 0.12, mat, r * 0.25, 0.0005, n, 6)


# ------------------------------------------------------------------ instruments
def cadran(nom, c, r, maxi=140, incl=0.0, rouge=None, unite='km/h', gros=20, fin=5, jauges=False, cercle_='chrome'):
    """Cadran gradué ; mêmes réglages que ceux du fourgon (angles de -120° à +120°)."""
    ex = {'rayon': r, 'angle_min': -120, 'angle_max': 120, 'max': maxi, 'inclinaison': incl}
    if jauges:
        ex = {'rayon': r, 'essence': [0, r * 0.14], 'temperature': [0, -r * 0.71], 'angle_min': -50, 'angle_max': 50, 'echelle_aiguille': r / 0.112, 'inclinaison': incl}
    p = Piece(nom, c, ex)
    p.sol = None
    M = PENCHE(c, incl)
    p.aplat(cercle(0, 0, r, 48), 'cadran', M, 0.0, uv=lambda q: (q.x / (2 * r) + 0.5, q.y / (2 * r) + 0.5))
    p.anneau([(r - 0.002, -0.003), (r + 0.0045, -0.003), (r + 0.0052, 0.006), (r + 0.0034, 0.0105), (r + 0.0004, 0.0112), (r - 0.002, 0.007)], cercle_, 56, M)
    p.anneau([(r - 0.0045, 0.0), (r - 0.0015, 0.0), (r - 0.0015, 0.0075), (r - 0.0025, 0.0075)], 'noir', 48, M)
    po = lambda a, d, o=(0, 0): (o[0] + d * math.sin(math.radians(a)), o[1] + d * math.cos(math.radians(a)))

    def trait(a, d0, d1, e, mat='creme', o=(0, 0)):
        A, B = V(po(a, d0, o)), V(po(a, d1, o))
        n = V((B.y - A.y, A.x - B.x)).normalized() * e / 2
        p.aplat([tuple(A - n), tuple(A + n), tuple(B + n), tuple(B - n)], mat, M, 0.0006)
    if not jauges:
        for v in range(0, maxi + 1, fin):
            a = -120 + 240 * v / maxi
            g = v % gros == 0
            trait(a, r * (0.80 if g else 0.86), r * 0.93, r * (0.022 if g else 0.011), 'orange' if rouge and v >= rouge else 'creme')
        k = 10 if maxi < 100 else 1
        for v in range(0, maxi + 1, gros):
            q = po(-120 + 240 * v / maxi, r * 0.63)
            p.texte(str(v // k), M @ T(*q, 0.0006), r * (0.165 if k == 1 else 0.20), 'creme', 0, 2)
        p.texte(unite, M @ T(0, -r * 0.50, 0.0006), r * 0.15, 'creme', 0, 1)
        if k == 1:      # totalisateur
            for i in range(5):
                x = (i - 2) * r * 0.125
                p.aplat(rect(x - r * 0.055, -r * 0.80, x + r * 0.055, -r * 0.65), 'creme' if i == 4 else 'noir', M, 0.0006)
                p.texte('41870'[i], M @ T(x, -r * 0.725, 0.0009), r * 0.12, 'noir' if i == 4 else 'creme', 0, 1)
    else:
        for o, g_, d_ in (((0, r * 0.14), 'V', 'P'), ((0, -r * 0.71), 'F', 'C')):
            for i in range(9):
                bout = i >= 7 if g_ == 'F' else i <= 1
                trait(-50 + 100 * i / 8, r * (0.52 if i % 4 else 0.48), r * 0.59, r * (0.023 if i % 4 == 0 else 0.012), 'orange' if bout else 'creme', o)
            for a, t in ((-68, g_), (68, d_)):
                p.texte(t, M @ T(*po(a, r * 0.54, o), 0.0006), r * 0.17, 'creme', 0, 1)
        p.aplat(rect(-r * 0.93, -r * 0.054, r * 0.93, -r * 0.040), 'acier', M, 0.0006)
    return p.finir()


def aiguille(l=0.056):
    p = Piece('aiguille', extras={'longueur': l})
    p.sol = None
    M = face_conducteur((0, 0, 0))
    p.plaque([(-0.0022, -0.014), (0.0022, -0.014), (0.0016, l * 0.8), (0.0004, l), (-0.0004, l), (-0.0016, l * 0.8)], ep=0.0012, mat='ocre', b=0.0003, M=M @ T(0, 0, 0.0045))
    p.tour([(0, 0.0012), (0.0075, 0.0012), (0.0075, 0.0060), (0.0060, 0.0072), (0, 0.0074)], 'noir', 20, M)
    return p.finir()


def bouton(p, M, r, mat='noir'):
    p.tour([(0, 0), (r * 1.3, 0), (r * 1.3, 0.002), (r * 1.1, 0.004), (0, 0.004)], 'chrome', 24, M)
    p.tour([(r * 0.8, 0.003), (r, 0.006), (r * 1.02, 0.013), (r * 0.9, 0.018), (r * 0.5, 0.0195), (0, 0.0197)], mat, 24, M)


def volant(c, r, incl, branches=3, mat='noir', centre='plastique', rg=0.0125):
    """Volant modelé debout, pivot au moyeu, axe Y ; à incliner de `inclinaison` au montage."""
    p = Piece('volant', c, extras={'axe': 'Y', 'inclinaison': incl, 'rayon': r})
    p.sol = None
    M = face_conducteur(c)
    n, k = 80, 12
    an = []
    for i in range(n):
        a = 2 * PI * i / n
        e = V((math.cos(a), math.sin(a), 0))
        # crans de prise au dos de la jante
        q = 0.0012 * max(0, math.cos(a * 40))
        an.append([e * (r + (rg - (q if math.sin(b) < -0.2 else 0)) * math.cos(b)) + V((0, 0, (rg * 1.08 - (q if math.sin(b) < -0.2 else 0)) * math.sin(b))) for b in [2 * PI * j / k for j in range(k)]])
    p.loft(an + [an[0]], mat, bouts=(False, False), M=M)
    angles = {2: (0, 180), 3: (4, 176, 270), 4: (12, 168, 230, 310)}[branches]
    for ang in angles:
        Q = M @ R(math.radians(ang), 'Z')
        for y in (-0.0085, 0.0, 0.0085) if branches != 3 else (-0.007, 0.007):       # tiges d'acier jumelées
            p.tube([Q @ V((0.03, y * 1.4, -0.026)), Q @ V((0.06, y * 1.2, -0.024)), Q @ V((r * 0.6, y, -0.012)), Q @ V((r - 0.004, y, -0.001))], 0.0032, 'chrome', 8)
        p.ellipsoide(Q @ V((r - 0.008, 0, -0.001)), (0.018, 0.018, 0.010), mat, 14, 8, None)
    p.tour([(0.020, -0.075), (0.026, -0.070), (0.030, -0.045), (0.046, -0.032), (0.052, -0.022), (0.050, -0.012), (0.042, -0.006), (0, -0.002)], mat, 40, M)
    p.anneau([(0.029, -0.005), (0.036, -0.006), (0.036, 0.000), (0.030, 0.003)], 'chrome', 40, M)
    p.tour([(0.030, -0.004), (0.029, 0.003), (0.020, 0.006), (0, 0.0068)], centre, 32, M)
    p.texte('R', M @ T(0, 0, 0.0070), 0.026, 'creme', 0.0004, 2)
    return p.finir()


def colonne(p, c, incl, L=0.42, mat='noir'):
    """Colonne de direction sous le volant, avec comodos."""
    d = V((0, math.cos(incl), -math.sin(incl)))
    c = V(c)
    p.cyl(c + d * 0.055, c + d * L, 0.021, mat, 16)
    M = dans_axe(c + d * 0.05, c + d * 0.17)
    p.tour([(0.024, 0.0), (0.033, 0.006), (0.035, 0.05), (0.031, 0.115), (0.022, 0.12)], mat, 24, M)
    for s, dz in ((-1, 0.02), (1, 0.0)):
        a = c + d * 0.095 + V((s * 0.03, 0, dz))
        p.tube([a, a + V((s * 0.07, -0.004, 0.006)), a + V((s * 0.125, -0.022, 0.012))], [0.0045, 0.0038, 0.0038], 'chrome', 8)
        p.ellipsoide(a + V((s * 0.128, -0.023, 0.012)), (0.013, 0.008, 0.008), mat, 12, 8)
    k = c + d * 0.13 + V((0.034, 0, 0))
    p.cyl(k, k + V((0.012, 0, 0)), 0.012, 'chrome', 16, 0.002)
    p.plaque(chemin([(0, -0.004), (0.012, -0.004), (0.018, -0.011), (0.034, -0.011), (0.034, 0.011), (0.018, 0.011), (0.012, 0.004), (0, 0.004)], 0.003, 2, True), ep=0.002, mat='acier', b=0.0005, M=repere(k + V((0.012, 0, 0)), (1, 0, 0), (0, 0, 1)))


# ------------------------------------------------------------------ sièges
def coussin(p, c, s, mat, M=None, r=0.045, cotes=0.055, axe=0, creux=0.012, relief=0.007, cible=2600, h=0.011, bombe=0.02, gal=True):
    """Coussin capitonné en côtes. s : dimensions ; axe : direction à travers les côtes."""
    s = np.array(s, float)

    def champ(P):
        q = P.copy()
        top = np.clip((q[:, 2] / s[2] + 0.5) * 1.6 - 0.4, 0, 1)
        u = q[:, axe]
        v = q[:, 1 - axe]
        dedans = marche(np.abs(u), s[axe] / 2 - 0.045, s[axe] / 2 - 0.075) * marche(np.abs(v), s[1 - axe] / 2 - 0.035, s[1 - axe] / 2 - 0.06)
        pl = np.abs(np.cos(u * PI / cotes)) ** 0.7
        d = boite_r(q, (0, 0, 0), s, r, 2.6)
        dome = bombe * (1 - (q[:, 0] / s[0] * 1.6) ** 2 - (q[:, 1] / s[1] * 1.6) ** 2)
        d -= top * (dome + dedans * (relief * pl - relief * 0.6 - creux * np.clip(1 - (v / s[1 - axe] * 2.2) ** 2, 0, 1)) - (1 - dedans) * 0.0)
        return d * 0.85
    S = solide(p, champ, -s / 2 - 0.035, s / 2 + 0.035, h, mat, cible, T(*c) @ (M or Matrix()))
    if gal:       # passepoil de contour
        q = T(*c) @ (M or Matrix())
        pts = rect(-s[0] / 2 + 0.006, -s[1] / 2 + 0.006, s[0] / 2 - 0.006, s[1] / 2 - 0.006, r * 1.2, 6)
        z = s[2] / 2 - r * 0.42
        p.tube([q @ V((x, y, z)) for x, y in reech(pts, 40)], 0.0042, 'creme', 6, ferme=True)
    return S


def reech(pts, n):
    P = np.array(list(pts) + [pts[0]], float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    u = np.linspace(0, s[-1], n, endpoint=False)
    return [(float(np.interp(a, s, P[:, 0])), float(np.interp(a, s, P[:, 1]))) for a in u]


def siege(nom, c, larg=0.46, prof=0.46, dossier=0.50, pied=0.20, mat='velours', coque='noir', incl=0.24, tete=False):
    """Siège avant : glissières, piètement tubulaire, assise et dossier. Pivot au plancher sous l'assise."""
    x, y, z = c
    p = Piece(nom, c)
    p.sol = None
    za = z + pied
    for s in (-1, 1):
        p.boite((x + s * larg * 0.36, y, z + 0.012), (0.032, prof * 0.95, 0.018), 'acier', 0.003, 2)
        p.tube(chemin([(x + s * larg * 0.36, y + prof * 0.40, z + 0.02), (x + s * larg * 0.36, y + prof * 0.36, za), (x + s * larg * 0.36, y - prof * 0.40, za - 0.03), (x + s * larg * 0.36, y - prof * 0.42, z + 0.02)], 0.05, 5), 0.011, 'noir', 10)
    p.tube([(x - larg * 0.30, y + prof * 0.46, z + 0.03), (x + larg * 0.30, y + prof * 0.46, z + 0.03)], 0.006, 'acier', 8)
    A = T(x, y, za + 0.075) @ R(0.10, 'X')
    coussin(p, (0, 0, 0), (larg, prof, 0.13), mat, A)
    p.boite((0, 0, -0.062), (larg * 0.92, prof * 0.92, 0.03), coque, 0.012, 2, A)
    D = T(x, y - prof * 0.46, za + 0.10) @ R(PI / 2 + incl, 'X') @ T(0, dossier / 2, 0) @ R(PI, 'Y')
    coussin(p, (0, 0, 0), (larg * 0.97, dossier, 0.105), mat, D)
    # coque arrière du dossier
    solide(p, lambda P: boite_r(P, (0, 0, 0), (larg * 0.93, dossier * 0.95, 0.06), 0.028), (-larg / 2, -dossier / 2, -0.04), (larg / 2, dossier / 2, 0.04), 0.014, coque, 500, D @ T(0, 0, -0.042))
    for s in (-1, 1):
        h = A @ V((s * (larg / 2 + 0.006), -prof * 0.40, -0.02))
        p.cyl(h - V((s * 0.02, 0, 0)), h + V((s * 0.006, 0, 0)), 0.026, 'acier', 20, 0.003)
    return p.finir()


# ------------------------------------------------------------------ accastillage
def poignee(p, M, l=0.13):
    """Poignée de porte chromée à poussoir ; x vers l'arrière de la porte."""
    p.plaque(rect(-l / 2, -0.012, l / 2, 0.012, 0.011, 6), ep=0.004, mat='chrome', b=0.0015, seg=2, M=M @ T(0, 0, 0.003))
    p.tube([M @ V(q) for q in chemin([(-l * 0.40, 0, 0.0), (-l * 0.38, 0, 0.026), (l * 0.30, 0, 0.030), (l * 0.42, 0, 0.004)], 0.018, 6)], 0.0075, 'chrome', 12, ey=0.7)
    p.cyl(M @ V((l * 0.37, 0, 0.0)), M @ V((l * 0.37, 0, 0.012)), 0.0095, 'chrome', 20, 0.002)
    p.aplat(rect(l * 0.37 - 0.0008, -0.004, l * 0.37 + 0.0008, 0.004), 'noir', M, 0.0122)


def retro_rond(nom, base, n_base, c, r, oeil, glace=True, ry=None):
    """Rétroviseur chromé sur pied ; glace en pièce séparée, avec sa normale pour le reflet."""
    c, oeil = V(c), V(oeil)
    n = ((oeil - c).normalized() + V((0, -1, 0))).normalized()
    p = Piece(nom, base)
    M = repere(c, V((0, 0, 1)).cross(n), (0, 0, 1))
    k = (ry or r) / r
    E = Matrix.Diagonal((1, k, 1, 1))
    p.tour([(r * 0.94, 0.000), (r, 0.002), (r * 1.02, -0.004), (r * 0.99, -0.014), (r * 0.80, -0.030), (r * 0.45, -0.040), (0, -0.043)], 'chrome', 40, M @ E)
    b = V(base)
    nb = V(n_base).normalized()
    p.tour([(0.020, 0.0), (0.021, 0.004), (0.014, 0.010), (0.009, 0.013)], 'chrome', 24, dans_axe(b, b + nb))
    d = M @ V((0, 0, -0.036))
    p.tube(chemin([b + nb * 0.006, b + nb * 0.05, d], 0.05, 6), [0.0062] * 9, 'chrome', 10)
    p.finir()
    g = Piece(nom + '_glace', extras={'normale': list(n), 'centre': list(c), 'taille': [2 * r, 2 * r * k]})
    g.aplat(cercle(0, 0, r * 0.95, 40), 'chrome', M @ E, 0.0, uv=lambda q: (q.x / (2 * r) + 0.5, q.y / (2 * r) + 0.5))
    g.finir()


def retro_interieur(c, attache, oeil, l=0.23, h=0.058):
    c = V(c)
    n = ((V(oeil) - c).normalized() + V((0, -1, -0.06)).normalized()).normalized()
    p, g = Piece('retro_central'), Piece('retro_central_glace', extras={'normale': list(n), 'centre': list(c), 'taille': [l, h]})
    p.sol = None
    M = repere(c, V((0, 0, 1)).cross(n), (0, 0, 1))
    ov = lambda k: rect(-l / 2 * k, -h / 2 * k, l / 2 * k, h / 2 * k, h * 0.42, 6)
    p.plaque(ov(1.05), [ov(0.98)], 0.012, 'noir', b=0.003, seg=2, M=M @ T(0, 0, 0.003))
    p.loft([[V((a, b, w)) for a, b in ov(k)] for k, w in ((1.05, -0.006), (1.0, -0.015), (0.8, -0.022), (0.4, -0.025))], 'noir', M=M)
    g.aplat(ov(0.99), 'chrome', M, 0.0, uv=lambda q: (q.x / l + 0.5, q.y / h + 0.5))
    d = M @ V((0, 0, -0.022))
    p.ellipsoide(d, (0.012,) * 3, 'noir', 12, 8)
    p.tube([d, V(attache)], 0.0055, 'chrome', 10)
    p.ellipsoide(attache, (0.02, 0.02, 0.008), 'noir', 14, 6)
    p.finir()
    g.finir()


def essuie(p, S, pied, dir_bras, L, lame, o=(0, 2.0, 0.6)):
    """Bras et lame plaqués sur le pare-brise. pied : point du socle ; dir_bras : angle dans le plan de la vitre (0 = vers +X)."""
    M = pied
    p.tour([(0.013, -0.01), (0.013, 0.008), (0.009, 0.014), (0, 0.016)], 'acier', 16, M)

    def pt(x, y, w):
        q = M @ V((x, y, 0.3))
        P, N = S.rayon(q, -(M.to_3x3() @ V((0, 0, 1))), 0.8)
        return V(P[0]) + V(N[0]) * w, V(N[0])
    ca, sa = math.cos(dir_bras), math.sin(dir_bras)
    a0 = M @ V((0, 0, 0.012))
    bras = [a0] + [pt(ca * L * t, sa * L * t, w)[0] for t, w in ((0.25, 0.026), (0.6, 0.024), (1.0, 0.020))]
    p.tube(bras, [0.0062, 0.005, 0.0038, 0.003], 'acier', 8, ey=0.7)
    ang = dir_bras + lame[1]
    dx, dy = math.cos(ang), math.sin(ang)
    pts = [pt(ca * L + dx * lame[0] * t, sa * L + dy * lame[0] * t, 0.006) for t in np.linspace(-0.5, 0.5, 9)]
    ruban(p, [q + n * 0.004 for q, n in pts], [n for q, n in pts], 0.0032, 0.004, 'acier', 6)
    ruban(p, [q - n * 0.001 for q, n in pts], [n for q, n in pts], 0.0018, 0.0055, 'caoutchouc', 6)
    p.tube([pts[2][0] + pts[2][1] * 0.007, bras[-1], pts[6][0] + pts[6][1] * 0.007], 0.0025, 'acier', 6)


def plaque_immat(p, M, texte, l=0.44, h=0.10):
    p.plaque(rect(-l / 2, -h / 2, l / 2, h / 2, 0.010, 4), ep=0.0025, mat='email', b=0.0008, M=M @ T(0, 0, 0.0025))
    p.plaque(rect(-l / 2 + 0.004, -h / 2 + 0.004, l / 2 - 0.004, h / 2 - 0.004, 0.008), [rect(-l / 2 + 0.007, -h / 2 + 0.007, l / 2 - 0.007, h / 2 - 0.007, 0.006)], 0.0012, 'noir', M=M @ T(0, 0, 0.0036))
    p.texte(texte, M @ T(0, -0.002, 0.003), h * 0.72, 'noir', 0.0008, 3)
    for s in (-1, 1):
        p.vis(M @ V((s * (l / 2 - 0.022), 0, 0.002)), M.to_3x3() @ V((0, 0, 1)), 0.006, 'acier', 0.003, 10)


def levier(nom, c, L=0.34, coude=0.05, boule='noir', soufflet=True):
    p = Piece(nom, c)
    p.sol = None
    x, y, z = c
    if soufflet:
        prof = []
        for i in range(6):
            r = lerp(0.062, 0.020, i / 5.5)
            prof += [(r, 0.004 + i * 0.013), (r * 0.86, 0.004 + i * 0.013 + 0.007)]
        p.tour([(0.072, 0.0), (0.072, 0.004)] + prof + [(0.010, 0.085)], 'caoutchouc', 28, T(x, y, z))
    p.tube(chemin([(x, y, z + 0.02), (x, y, z + L * 0.45), (x, y - coude, z + L)], 0.10, 6), 0.0065, 'chrome', 12)
    M = T(x, y - coude * 1.02, z + L)
    p.tour([(0.007, -0.012), (0.011, -0.010), (0.020, 0.004), (0.0225, 0.018), (0.019, 0.030), (0.010, 0.037), (0, 0.0385)], boule, 28, M)
    return p.finir()


def manivelle(p, M, L=0.085):
    """Lève-vitre : platine, bras, boule."""
    p.tour([(0.020, 0), (0.020, 0.004), (0.013, 0.012), (0, 0.014)], 'chrome', 24, M)
    p.tube([M @ V((0, 0, 0.012)), M @ V((L * 0.5, 0, 0.017)), M @ V((L, 0, 0.020))], [0.008, 0.006, 0.006], 'chrome', 10, ey=0.6)
    p.cyl(M @ V((L, 0, 0.018)), M @ V((L, 0, 0.044)), 0.0085, 'noir', 16, 0.003, r2=0.0105)


def ressort(p, a, b, r, fil=0.006, tours=7, mat='noir', seg=6):
    a, b = V(a), V(b)
    M = dans_axe(a, b)
    L = (b - a).length
    n = int(tours * 11)
    p.tube([M @ V((r * math.cos(2 * PI * tours * i / n), r * math.sin(2 * PI * tours * i / n), L * i / n)) for i in range(n + 1)], fil, mat, seg)


def tambour(p, c, s, r=0.10, l=0.045):
    """Tambour de frein à ailettes, côté extérieur s."""
    M = T(*c) @ R(PI / 2 * s, 'Y')
    p.tour([(r * 1.04, -l), (r * 1.04, -l + 0.004), (r, -l + 0.006), (r, -0.010), (r * 0.93, 0), (r * 0.40, 0.003), (r * 0.38, 0.016), (0, 0.018)], 'fonte', 28, M)
    for k in range(2):
        p.anneau([(r - 0.002, -l + 0.012 + k * 0.013), (r + 0.005, -l + 0.0135 + k * 0.013), (r - 0.002, -l + 0.0155 + k * 0.013)], 'fonte', 24, M)


def rivets(p, pts, n, r=0.004, mat='acier'):
    for q in pts:
        p.tour([(r, 0), (r * 0.8, r * 0.45), (0, r * 0.6)], mat, 8, dans_axe(q, V(q) + V(n)))


def gaine(p, pts, r, mat='noir', seg=8, conge=0.03):
    p.tube(chemin(pts, conge, 5), r, mat, seg)


def pedales(p, xs, y, z, mat='noir'):
    for x in xs:
        p.tube(chemin([(x, y + 0.10, z + 0.30), (x, y + 0.06, z + 0.12), (x, y, z + 0.055)], 0.05, 5), 0.0065, 'noir', 8)
        M = T(x, y - 0.004, z + 0.055) @ R(PI / 2 - 0.55, 'X')
        p.boite((0, 0, 0), (0.058, 0.062, 0.010), 'caoutchouc', 0.004, 2, M)
        for k in range(5):
            p.boite((0, -0.022 + k * 0.011, 0.0062), (0.048, 0.004, 0.003), 'caoutchouc', 0, M=M)
