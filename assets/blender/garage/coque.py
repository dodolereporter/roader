"""Éléments de carrosserie paramétrés, partagés par le camion, la sportive, le petit bus et le pick-up."""
from pieces import *
from moteurs import boulon


def verre(p, S, M, dec, cible):
    p.surface(S, M, 'verre', 0, cible=cible, dec=dec)


def embleme(p, M, r):
    p.tour([(r, 0), (r * 0.97, 0.003), (r * 0.86, 0.004), (r * 0.84, 0.0028), (0, 0.0028)], 'chrome', 36, M)
    k = r / 0.05
    p.aplat(cercle(0, 0, r * 0.83, 36), 'creme', M, 0.0030)
    p.aplat(cercle(0.002 * k, 0.010 * k, 0.017 * k, 24), 'orange', M, 0.0033)
    p.aplat([(-0.034 * k, -0.012 * k), (-0.016 * k, 0.008 * k), (-0.008 * k, 0), (0.004 * k, 0.014 * k), (0.017 * k, 0.001 * k), (0.022 * k, 0.005 * k), (0.035 * k, -0.012 * k), (0.026 * k, -0.028 * k), (-0.026 * k, -0.028 * k)], 'vert', M, 0.0036)


class Coque:
    """Surface d'un champ et ce qu'il en reste à mesure qu'on découpe."""

    def __init__(s, champ, bas, haut, h):
        s.S = Surface(champ, bas, haut, h)
        s.M = (s.S.V, s.S.F)

    def ouvrir(s, g, jeu=0.0, sym=False):
        """Découpe la région g dans le reste ; sym : des deux côtés à la fois."""
        k = (lambda P: g(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1))) if sym else g
        d, s.M = s.S.couper(s.M, k, jeu)
        return d

    def cotes(s, g, jeu=0.0):
        """Même région à droite puis à gauche : [(1, M), (-1, M)]."""
        return [(k, s.ouvrir(lambda P, k=k: g(P * np.array([k, 1, 1])), jeu)) for k in (1, -1)]

    def dans(s, M, g, k=1, jeu=0.0):
        return s.S.couper(M, lambda P: g(P * np.array([k, 1, 1])), jeu)


def joints_vitre(p, boucles, test, r=0.0105, chrome=True):
    for q, n in boucles:
        if test(q):
            bourrelet(p, (q, n), r, 'caoutchouc', 0.001, 8, 0.75, rentre=0.001)
            if chrome:
                bourrelet(p, (q, n), r * 0.33, 'chrome', r * 0.80, 6, 0.7, rentre=-0.001)


def baguette(p, S, pts, d=(-1, 0, 0), rl=0.0075, rh=0.005, mat='chrome', n=40, dec=0.002):
    q, m = ligne(S, pts, d, n)
    ruban(p, q + m * dec, m, rl, rh, mat, 8)


def puits(p, yc, zc, r, x0, x1, mat, dehors=False, toit=None):
    """Passage de roue : demi-cylindre et joue. dehors : vu depuis la roue."""
    a = np.linspace(-0.10, PI + 0.10, 33)
    d = 0.0 if dehors else 0.012
    c = V((x0, yc, zc))
    A = []
    for x, k in ((x1 + (0 if dehors else -0.01), 0), ((x0 + x1) / 2, 0), (x0 + 0.03, 0), (x0 + 0.008, 0.006), (x0, 0.030)):
        l = [V((x, yc + (r + d - k) * math.cos(t), zc + (r + d - k) * math.sin(t))) for t in a]
        if toit:
            for q in l:
                q.z = min(q.z, toit)
        A.append(l)
    bm = bmesh.new()
    G = [[bm.verts.new(q) for q in l] for l in A]
    for u, v in zip(G, G[1:]):
        for i in range(len(u) - 1):
            bm.faces.new((u[i], u[i + 1], v[i + 1], v[i]))
    cc = bm.verts.new(c)
    for i in range(len(a) - 1):
        bm.faces.new((G[-1][i], G[-1][i + 1], cc))
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    f = bm.faces[16]
    m = f.calc_center_median()
    if (f.normal.dot(V((m.x, yc, zc)) - m) > 0) != dehors:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    p.ajouter(bm, mat, fermer=False)


def porte(S, s, M, vitre, pivot, poignee_, serrure, charnieres, trim=None, deflecteur=None, cible=5000, ouv=1.15, mat='peinture', dos='habitacle', nom=None, ceinture=None, charn=True, jr=0.009):
    """Portière complète. Positions en (y, z) sur le flanc droit."""
    t = 'G' if s < 0 else 'D'
    p = Piece((nom or 'porte') + t, (s * pivot[0], pivot[1], pivot[2]), {'axe': 'Z', 'ouverture': ouv * -s})
    b = p.surface(S, M, mat, 0.024, cible=cible, dos=dos, ep=0.022)
    zc = ceinture or 0
    joints_vitre(p, b, lambda q: q[:, 2].min() > zc, jr)
    if vitre is not None:
        verre(p, S, vitre, -0.006, 400)
    p.M = cote(s)
    if deflecteur:
        (y0, z0), (y1, z1) = deflecteur
        q, n = ligne(S, [(0, y0, z0), (0, y1, z1)], (-1, 0, 0), 10)
        ruban(p, q - n * 0.001, n, 0.0062, 0.0085, 'chrome', 8)
        ruban(p, q - n * 0.0005 + np.array([0, -0.0095, 0]), n, 0.004, 0.006, 'caoutchouc', 6)
    if poignee_:
        poignee(p, sur(S, (2, *poignee_), (-1, 0, 0)) @ R(PI, 'Z'), 0.130)
        A = sur(S, (2, *serrure), (-1, 0, 0))
        p.tour([(0.0115, 0), (0.0115, 0.003), (0.009, 0.0045), (0, 0.0045)], 'chrome', 20, A)
        p.aplat(rect(-0.0009, -0.005, 0.0009, 0.005), 'noir', A, 0.0047)
    if trim:
        baguette(p, S, [(0, a, b_) for a, b_ in trim])
    if charn:
        for y, z in charnieres:
            A = sur(S, (2, y, z), (-1, 0, 0))
            for k in (-1, 0, 1):
                p.cyl(A @ V((0, k * 0.019 - 0.0088, 0.004)), A @ V((0, k * 0.019 + 0.0088, 0.004)), 0.0068, mat, 12, 0.001)
    p.finir()


def garniture(S, s, pivot, contour, capitons, dec=-0.032, accoud=None, manette=None, ouvre=None, mat='habitacle', tissu='velours', nom='garniture_porte_', pas_cote=0.040, ouv=1.15):
    """Panneau intérieur de portière : fond tendu, côtes, joncs, accoudoir, lève-vitre."""
    t = 'G' if s < 0 else 'D'
    g = Piece(nom + t, (s * pivot[0], pivot[1], pivot[2]), {'axe': 'Z', 'ouverture': ouv * -s})
    g.sol = None
    g.M = cote(s)
    ys, zs = [a for a, _ in contour], [b for _, b in contour]
    f = nappe(S, (min(ys) - 0.02, max(ys) + 0.02), (min(zs) - 0.02, max(zs) + 0.02), dec)
    g.plaque(contour, ep=0.010, mat=mat, f=f, sens=-1, b=0.003, u=pas(min(ys), max(ys), 0.12), v=pas(min(zs), max(zs), 0.09))
    y0, y1, z0, z1 = capitons
    n = int((y1 - y0) / pas_cote * 5)
    Zs = [z0, z0 + 0.008] + [lerp(z0 + 0.02, z1 - 0.02, k / 3) for k in range(4)] + [z1 - 0.008, z1]
    bm = bmesh.new()
    G = []
    for i in range(n + 1):
        y = lerp(y0, y1, i / n)
        l = []
        for j, z in enumerate(Zs):
            e = 0 if j in (0, len(Zs) - 1) else 1
            r = 0.004 + 0.0055 * abs(math.sin((y - y0) / pas_cote * PI)) ** 0.6
            l.append(bm.verts.new((f(y, z)[0] - (0.0105 + r * e), y, z)))
        G.append(l)
    for a, b in zip(G, G[1:]):
        for j in range(len(Zs) - 1):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    bm.normal_update()
    if sum(fa.normal.x for fa in bm.faces) > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    g.ajouter(bm, tissu, fermer=False)
    for z in (z0 - 0.003, z1 + 0.003):
        g.tube([(f(y, z)[0] - 0.013, y, z) for y in np.linspace(y0, y1, 14)], 0.0045, 'chrome', 8)
    if accoud:
        y, z = accoud
        solide(g, lambda Q: boite_r(Q, (0, 0, 0), (0.060, 0.30, 0.048), 0.021), (-0.04, -0.17, -0.04), (0.04, 0.17, 0.04), 0.010, 'noir', 700, T(f(y, z)[0] - 0.034, y, z))
    if manette:
        manivelle(g, repere((f(*manette)[0] - 0.011, *manette), (0, -1, 0), (0, 0, 1)) @ R(-0.9, 'Z'))
    if ouvre:
        M = repere((f(*ouvre)[0] - 0.011, *ouvre), (0, -1, 0), (0, 0, 1))
        g.tour([(0.024, 0), (0.024, 0.003), (0.016, 0.008), (0, 0.009)], 'chrome', 24, M)
        g.tube([M @ V((0, 0, 0.008)), M @ V((0.04, 0, 0.016)), M @ V((0.082, -0.004, 0.018))], [0.008, 0.006, 0.0045], 'chrome', 10, ey=0.6)
    for y in np.linspace(min(ys) + 0.05, max(ys) - 0.05, 7):
        z = min(zs) + 0.035
        g.tour([(0.006, 0), (0.005, 0.0025), (0, 0.003)], 'chrome', 12, repere((f(y, z)[0] - 0.0105, y, z), (0, -1, 0), (0, 0, 1)))
    g.finir()


PROFIL_LAME = [(-0.046, -0.010), (-0.044, 0.000), (-0.034, 0.010), (-0.014, 0.0165), (0.0, 0.0175), (0.014, 0.0165), (0.034, 0.010), (0.044, 0.000), (0.046, -0.010), (0.040, -0.006), (0.030, 0.004), (0.0, 0.011), (-0.030, 0.004), (-0.040, -0.006)]


def pare_chocs(p, S, z, amax, dec, yc, avant=True, mat='chrome', haut=1.0, butoirs=(0.27,), n=48, pattes=None, lisse=10, h_butoir=0.072):
    """Lame de pare-chocs à distance constante de la caisse ; rend le point du milieu."""
    a = np.linspace(-amax, amax, n)
    k = 1 if avant else -1
    d = np.stack([np.sin(a), np.cos(a) * k, np.zeros(n)], 1)
    P, N = S.rayon(np.array([0, yc, z]) + d * 2.2, -d, 2.2)
    N[:, 2] = 0
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    Q = P + N * dec
    for _ in range(lisse):
        Q[1:-1] = (Q[:-2] + Q[2:] + 2 * Q[1:-1]) / 4
    L = []
    for i in range(n):
        e = min(1.0, 0.42 + 0.58 * math.sin(min(1, min(i, n - 1 - i) / 5) * PI / 2))
        L.append([V(Q[i]) + V((0, 0, u * e * haut)) + V(N[i]) * w * (0.6 + 0.4 * haut) for u, w in PROFIL_LAME])
    p.loft(L, mat)
    for b in butoirs:
        for s in (-1, 1):
            i = int(np.argmin(np.abs(Q[:, 0] - s * b)))
            q, m = V(Q[i]), V(N[i])
            A = Matrix((V((0, 0, 1)).cross(m), V((0, 0, 1)), m)).transposed().to_4x4()
            A.translation = q + m * 0.012 * haut
            solide(p, lambda P: inter((np.hypot(P[:, 0] / 0.021, P[:, 2] / 0.030) * 0.021 - 0.021, np.abs(P[:, 1]) - h_butoir), 0.018), (-0.03, -h_butoir - 0.013, -0.04), (0.03, h_butoir + 0.013, 0.04), 0.006, mat, 800, A)
    for x, y0, y1 in pattes or ():
        for s in (-1, 1):
            p.boite((s * x, (y0 + y1) / 2, z), (0.04, abs(y1 - y0), 0.05), 'noir', 0.006, 2)
    return V(Q[n // 2])


def calandre_barres(p, S, zs, larg, prof=0.010, mat='chrome', rl=0.0042, rh=0.0085, grille=None):
    """Barrettes horizontales ; larg(z) : demi-largeur ; grille : (x max, z bas, z haut) pour le fond."""
    for z in zs:
        q, n = ligne(S, [(-larg(z), 0, z), (larg(z), 0, z)], (0, -1, 0), 26, 4.0)
        ruban(p, q - n * prof, n, rl, rh, mat, 8)
    if grille:
        x1, z0, z1 = grille
        m = int(x1 * 2 / 0.026)
        for k in range(m + 1):
            x = -x1 + 2 * x1 * k / m
            q, n = ligne(S, [(x, 0, z0), (x, 0, z1)], (0, -1, 0), 5, 4.0)
            ruban(p, q - n * (prof + 0.016), n, 0.0015, 0.0015, 'noir', 4)


def instruments(X, y, z, I, demi, dispo, fond='alu', coque='noir', limite=None, prof=0.27, casq=0.014):
    """Combiné ovale face au conducteur. dispo : [(pièce, dx, dz, rayon)]. Rend la fonction qui le verse dans une pièce, et le repère."""
    a, b = demi

    def verser(p):
        def champ(P):
            x, yy, zz = P[:, 0] - X, P[:, 1], P[:, 2]
            cy = yy - math.tan(I) * (zz - z)
            c = [np.hypot(x / a, (zz - z) / b) * b - b, y + 0.002 - cy, cy - y - prof]
            if limite:
                c.append(limite(np.abs(P[:, 0]), yy, zz))
            return inter(tuple(c), casq)
        solide(p, champ, (X - a - 0.04, y - 0.07, z - b - 0.03), (X + a + 0.04, y + prof + 0.05, z + b + 0.03), 0.0098, coque, 2000)
        A = PENCHE((X, y, z), I)
        p.plaque(cercle(0, 0, a - 0.013, 64, ry=b - 0.010), ep=0.004, mat=fond, b=0.001, M=A @ T(0, 0, 0.0035))
        p.anneau([(0.98, 0.0), (1.02, 0.0), (1.02, 0.007), (1.0, 0.009), (0.98, 0.006)], 'chrome', 64, A @ Matrix.Diagonal((a - 0.012, b - 0.009, 1, 1)))
    A = PENCHE((X, y, z), I)

    def cadrans(maxi=140):
        for n, dx, dz, r in dispo:
            c = tuple(A @ V((dx, dz, 0.0045)))
            if n == 'cadran_vitesse':
                cadran(n, c, r, maxi, I)
            elif n == 'cadran_tours':
                cadran(n, c, r, 60, I, rouge=50, unite='tr/min', gros=10, fin=2)
            else:
                cadran(n, c, r, 0, I, jauges=True)
        aiguille(0.050)
    return verser, cadrans, A


def autoradio(p, M):
    p.plaque(rect(-0.102, -0.034, 0.102, 0.034, 0.008, 4), ep=0.010, mat='alu', b=0.0015, M=M @ T(0, 0, 0.004))
    p.plaque(rect(-0.062, -0.014, 0.062, 0.018, 0.003), ep=0.003, mat='noir', b=0.001, M=M @ T(0, 0, 0.0065))
    for k in range(12):
        p.aplat(rect(-0.054 + k * 0.0098 - 0.0004, 0.002, -0.054 + k * 0.0098 + 0.0004, 0.010 if k % 3 == 0 else 0.007), 'creme', M, 0.0068)
    p.aplat(rect(0.012, -0.010, 0.0135, 0.015), 'orange', M, 0.0071)
    for x in (-0.082, 0.082):
        bouton(p, M @ T(x, 0, 0.004), 0.0125)
    for k in range(5):
        p.boite((-0.044 + k * 0.022, -0.024, 0.007), (0.017, 0.009, 0.009), 'creme', 0.002, 1, M)


def aerateur(p, M, r=0.026):
    p.anneau([(r * 0.77, 0.0), (r, 0.0), (r, 0.006), (r * 0.85, 0.008)], 'chrome', 28, M)
    for k in range(5):
        h = r * (-0.54 + k * 0.27)
        p.boite((0, h, 0.002), (2 * math.sqrt((r * 0.77) ** 2 - h * h), 0.0012, 0.010), 'noir', 0, M=M)
    p.tour([(r * 0.8, -0.012), (0, -0.012)], 'noir', 20, M)


def sous_tole(champ, x, y, z, axe=0, marge=0.034):
    """Ramène une coordonnée vers le centre jusqu'à passer sous la carrosserie."""
    q = [x, y, z]
    while q[axe] > 0.02 and champ(np.array([q]))[0] > -marge:
        q[axe] -= 0.006
    return q[axe]


def gouttiere_auvent(p, champ, demi, y0, y1, z0):
    """Gouttière noire entre la planche de bord et l'auvent : ferme la vue de l'habitacle sur la baie moteur."""
    p.plaque([(-demi, y0), (demi, y0), (demi, y1), (-demi, y1)], ep=0.002, mat='noir', f=lambda x, y: (x, y, min(lerp(z0, sous_tole(champ, x, y1, z0 + 0.09, 2, 0.007), float(marche(y, y0 + (y1 - y0) * 0.40, y1 - 0.006))), sous_tole(champ, x, y, z0 + 0.09, 2, 0.007))), sens=1, u=pas(-demi, demi, 0.05), v=pas(y0, y1, 0.03))


def baie_moteur(p, y0, y1, xj, zj0, zj1, demi_tablier, z_tab, moteur, xl, mat='peinture', capot_z=None, serre=None):
    """Tablier, joues, traverses, maître-cylindre, relais, faisceau, bac de batterie. zj1(y) : haut des joues ; serre(x, y, z) : x ramené sous la tôle."""
    xs = (lambda y, z: serre(xj, y, z)) if serre else (lambda y, z: xj)
    z0, z1 = z_tab
    c = [(-demi_tablier, z0), (demi_tablier, z0), (demi_tablier, z1 - 0.05), (demi_tablier - 0.10, z1), (-demi_tablier + 0.10, z1), (-demi_tablier, z1 - 0.05)]
    zm, dz = (z0 + z1) / 2, (z1 - z0)
    p.plaque(chemin(c, 0.03, 4, True), ep=0.004, mat=mat, dos='noir', b=0.001, f=lambda x, z: (x, y0 + 0.014 * float(bosse(x, 0, demi_tablier * 0.6) * bosse(z, zm, dz * 0.42)), z), u=pas(-demi_tablier, demi_tablier, 0.07), v=pas(z0, z1, 0.07), sens=-1)
    for x in (-0.72, -0.52, 0.52, 0.72):
        ruban(p, [(x * demi_tablier, y0 + 0.002, z) for z in np.linspace(z0 + dz * 0.12, z1 - dz * 0.15, 4)], [(0, 1, 0)] * 4, 0.014, 0.007, mat, 8)
    for t, s in COTES:
        p.M = cote(s)
        ys = np.linspace(y0, y1, 6)
        p.plaque([(y0, zj0), (y1, zj0)] + [(float(y), float(zj1(y))) for y in ys[::-1]], ep=0.003, mat=mat, dos='noir', f=lambda y, z: (xs(y, z), y, z), sens=-1, u=pas(y0, y1, 0.12), v=pas(zj0, float(zj1(y0)), 0.10))
        for y in np.linspace(y0 + 0.12, y1 - 0.12, 4):
            ruban(p, [(xs(y, z) - 0.001, y, z) for z in np.linspace(zj0 + 0.06, float(zj1(y)) - 0.05, 3)], [(-1, 0, 0)] * 3, 0.016, 0.006, mat, 8)
        if xl:
            p.boite((xl, moteur[1], moteur[2] - 0.075), (0.09, 0.11, 0.030), 'noir', 0.006, 2)
    p.M = Matrix.Identity(4)
    x, z_ = -demi_tablier * 0.55, z1 - dz * 0.30
    p.cyl((x, y0, z_), (x, y0 + 0.12, z_), 0.021, 'fonte', 20, 0.003)
    p.boite((x, y0 + 0.006, z_), (0.080, 0.010, 0.060), 'acier', 0.003, 2)
    p.tour([(0.026, 0.016), (0.029, 0.024), (0.029, 0.062), (0.031, 0.063), (0.031, 0.076), (0.026, 0.081), (0, 0.082)], 'creme', 24, T(x, y0 + 0.06, z_))
    p.tour([(0.032, 0.063), (0.032, 0.076), (0.026, 0.082), (0, 0.083)], 'noir', 24, T(x, y0 + 0.06, z_))
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.16, 0.08, 0.15), 0.022), (-0.09, -0.05, -0.09), (0.09, 0.05, 0.09), 0.011, 'creme', 700, T(xs(y1 - 0.06, float(zj1(y1)) - 0.06) - 0.10, y1 - 0.12, float(zj1(y1)) - 0.12))
    p.cyl((xs(y1 - 0.06, float(zj1(y1)) - 0.06) - 0.10, y1 - 0.12, float(zj1(y1)) - 0.05), (xs(y1 - 0.06, float(zj1(y1)) - 0.06) - 0.10, y1 - 0.12, float(zj1(y1)) - 0.028), 0.022, 'bleu', 20, 0.003)
    xr = -demi_tablier * 0.15
    p.boite((xr, y0 + 0.018, z1 - dz * 0.2), (0.14, 0.030, 0.066), 'noir', 0.006, 2)
    for k in range(6):
        p.boite((xr - 0.047 + k * 0.019, y0 + 0.036, z1 - dz * 0.2), (0.011, 0.008, 0.042), ('creme', 'orange', 'bleu')[k % 3], 0.001, 1)
    zf = z1 - dz * 0.12
    for s in (-1, 1):
        gaine(p, [(xr + s * 0.07, y0 + 0.02, z1 - dz * 0.2), (s * (xj - 0.10), y0 + 0.02, zf), (s * (xj - 0.016), y0 + 0.10, zf), (s * (xs(y1 - 0.10, float(zj1(y1)) - 0.045) - 0.016), y1 - 0.10, float(zj1(y1)) - 0.045), (s * (xs(y1, float(zj1(y1)) - 0.10) - 0.05), y1 - 0.01, float(zj1(y1)) - 0.10)], 0.0085, 'noir', 8, 0.05)
    A = repere((demi_tablier * 0.30, y0 + 0.0155, z1 - dz * 0.2), (-1, 0, 0), (0, 0, 1))
    p.plaque(rect(-0.045, -0.027, 0.045, 0.027, 0.004), ep=0.0015, mat='alu', b=0.0004, M=A @ T(0, 0, 0.004))
    p.texte('ROADER', A @ T(0, 0.012, 0.0042), 0.012, 'noir', 0.0002, 1)
    for z2 in (-0.004, -0.015):
        p.aplat(rect(-0.036, z2 - 0.003, 0.036, z2 + 0.003), 'noir', A, 0.0043)


def pare_soleils(p, X, y, z, l=0.36, a=0.42, champ=None, bas=12):
    """Deux pare-soleil rembourrés, relevés contre le pavillon : tige coudée et platine côté montant, agrafe côté rétroviseur."""
    ciel = lambda x, y_: next((k for k in np.arange(z + 0.25, z - 0.25, -0.002) if float(champ(np.array([[x, y_, k]]))[0]) < -0.026), z)
    for _ in range(40):
        # couché le long du pavillon, puis baissé tant qu'un coin touche ; trop bas, on recule
        a = math.atan2(ciel(X, y + 0.06) - ciel(X, y - 0.06), 0.12)
        z = ciel(X, y) - 0.012
        for _ in range(bas):
            c = [T(X, y, z) @ R(a, 'X') @ V((u * (l / 2 + 0.01), v * 0.066, 0.008)) for u in (-1, 1) for v in (-1, 1)]
            if champ(np.array([list(q) for q in c])).max() < -0.026:
                break
            z -= 0.003
        else:
            y -= 0.010
            continue
        break
    for s in (-1, 1):
        A = T(s * X, y, z) @ R(a, 'X')
        solide(p, lambda P: boite_r(P, (0, 0, 0), (l, 0.13, 0.013), 0.0062), (-l / 2 - 0.02, -0.08, -0.02), (l / 2 + 0.02, 0.08, 0.02), 0.0066, 'habitacle_clair', 600, A)
        for u, bout in ((s, True), (-s, False)):   # dehors : la tige et son coude ; dedans : l'agrafe
            c = lambda x, yy, h: tuple(A @ V((x, yy, h)))
            xe = u * (l / 2 + (0.022 if bout else 0.012))
            haut = 0.006
            while haut < 0.09 and float(champ(np.array([list(A @ V((xe, 0.052, haut)))]))[0]) < -0.020:
                haut += 0.002
            p.tube([c(u * (l / 2 - 0.03), 0.052, 0), c(xe, 0.052, 0), c(xe, 0.052, haut)], 0.0038 if bout else 0.0032, 'chrome' if bout else 'noir', 8)
            p.cyl(c(xe, 0.052, haut - 0.005), c(xe, 0.052, haut), 0.013 if bout else 0.009, 'chrome' if bout else 'noir', 14)


def plafonnier(p, x, y, z):
    p.boite((x, y, z), (0.11, 0.06, 0.018), 'creme', 0.006, 2)
    p.boite((x, y, z - 0.010), (0.08, 0.042, 0.010), 'optique', 0.004, 1)


def roues_ancres(y_av, y_ar, voie_av, voie_ar, r, rmax, entraxe, jumelees=0.0):
    for n, s, y, v in (('AVG', -1, y_av, voie_av), ('AVD', 1, y_av, voie_av), ('ARG', -1, y_ar, voie_ar), ('ARD', 1, y_ar, voie_ar)):
        Ancres.poser('roue_' + n, (s * v, y, r), (s, 0, 0), rayon=r, rayon_max=rmax, entraxe=entraxe, directrice=n[1] == 'V')
        if jumelees and n[1] == 'R':
            Ancres.poser('roue_' + n + '_interieure', (s * (v - jumelees), y, r), (s, 0, 0), rayon=r, rayon_max=rmax, entraxe=entraxe, directrice=False)


def train(p, y, r, voie, x_int, z_ch, arriere=False, pont=False, rt=0.115, lames=4, L=0.45):
    """Suspension d'un essieu : lames et amortisseurs ; pont rigide ou triangles et ressorts."""
    for t, s in COTES:
        p.M = cote(s)
        if pont:
            for k in range(lames):
                l = L * (1 - k * 0.17)
                p.tube([(x_int, y + l * u, r - 0.055 - k * 0.0105 + (z_ch - r + 0.02) * u * u) for u in np.linspace(-1, 1, 9)], 0.0105, 'acier', 6, ey=0.45, haut=(0, 0, 1))
            for dy in (-0.04, 0.04):
                p.tube([(x_int - 0.035, y + dy, r - 0.09), (x_int - 0.035, y + dy, r + 0.045), (x_int + 0.035, y + dy, r + 0.045), (x_int + 0.035, y + dy, r - 0.09)], 0.006, 'acier', 8)
            p.cyl((x_int - 0.07, y - 0.09, r - 0.03), (x_int - 0.05, y - 0.16, z_ch + 0.10), 0.024, 'noir', 14, 0.002)
        else:
            for dy in (-0.15, 0.17):
                p.tube([(x_int - 0.10, y + dy, r - 0.035), (voie - 0.075, y, r - 0.075)], 0.015, 'noir', 10)
            p.cyl((voie - 0.082, y, r - 0.10), (voie - 0.082, y, r + 0.08), 0.022, 'fonte', 14, 0.003)
            ressort(p, (voie - 0.13, y, r + 0.05), (voie - 0.165, y, r + 0.30), 0.055, 0.007, 6)
            p.cyl((voie - 0.11, y, r - 0.04), (voie - 0.14, y, r + 0.18), 0.022, 'noir', 14, 0.002)
            p.tube([(0.10, y - 0.14, r - 0.02), (voie - 0.10, y - 0.12, r - 0.02)], 0.009, 'acier', 8)
        tambour(p, (voie - 0.018, y, r), 1, rt, 0.05)
    p.M = Matrix.Identity(4)
    if pont:
        p.cyl((-voie + 0.06, y, r), (voie - 0.06, y, r), 0.036 if rt < 0.15 else 0.055, 'noir', 18)
        k = 1 if rt < 0.15 else 1.55
        p.ellipsoide((0, y, r), (0.115 * k, 0.12 * k, 0.115 * k), 'fonte', 24, 14)
        p.anneau([(0.108 * k, -0.009), (0.124 * k, -0.009), (0.124 * k, 0.009), (0.108 * k, 0.009)], 'fonte', 28, T(0, y - 0.012, r) @ R(PI / 2, 'X'))
        for q in range(8):
            a = 2 * PI * q / 8
            boulon(p, (0.116 * k * math.cos(a), y - 0.021, r + 0.116 * k * math.sin(a)), (0, -1, 0), 0.006)


def echappement_ligne(p, x, y0, y1, z, r=0.020, silencieux=None):
    gaine(p, [(x * 0.5, y0, z + 0.03), (x, y0 - 0.2, z), (x, y1 + 0.35, z)], r, 'acier', 14, 0.08)
    ys = silencieux if silencieux is not None else y1 + 0.55
    solide(p, lambda P: boite_r(P, (0, 0, 0), (0.17, 0.46, 0.105), 0.048), (-0.1, -0.25, -0.07), (0.1, 0.25, 0.07), 0.013, 'acier', 700, T(x, ys, z))
    gaine(p, [(x, ys - 0.2, z), (x + 0.02, y1 + 0.2, z + 0.01), (x + 0.02, y1, z)], r * 0.95, 'acier', 14, 0.05)
    p.anneau([(r * 0.8, 0), (r, 0), (r * 1.1, 0.05), (r * 0.9, 0.05)], 'chrome', 20, dans_axe((x + 0.02, y1 + 0.02, z), (x + 0.02, y1 - 0.04, z)))


def dessous_capot(p, S, traverses, l=0.022, h=0.008, dec=0.012):
    for pts in traverses:
        q, n = ligne(S, pts, (0, 0, -1), 18, 3.0)
        ruban(p, q - n * (dec + h), n, l, h, 'noir', 8)


def loquet_bequille(pl, larg, L, S, pivot, ouverture):
    """Loquet de capot et béquille ; pl : point de la traverse avant. L'appui est cherché sous le capot ouvert, à distance L."""
    pied = V((larg, pl[1] - 0.023, pl[2]))
    appui, mieux = None, 9
    for yy in np.linspace(pl[1] - 0.05, pivot[1] + 0.15, 40):
        q, n = S.rayon((larg - 0.045, yy, 3), (0, 0, -1), 4)
        q = V(q[0]) - V(n[0]) * 0.024
        r = V(pivot) + Matrix.Rotation(ouverture, 3, 'X') @ (q - V(pivot))
        if abs((r - pied).length - L) < mieux:
            mieux, appui = abs((r - pied).length - L), q
    x, y, z = pl
    p = Piece('loquet', (x, y, z), {'axe': 'X', 'ouverture': 0.45})
    p.boite((x, y, z - 0.007), (0.085, 0.042, 0.006), 'acier', 0.002, 2)
    p.plaque(chemin([(-0.012, 0), (0.012, 0), (0.012, 0.030), (0.022, 0.042), (0.004, 0.046), (-0.004, 0.028), (-0.012, 0.024)], 0.004, 3, True), ep=0.006, mat='acier', b=0.001, M=repere((x + 0.003, y - 0.007, z - 0.004), (0, 1, 0), (0, 0, 1)))
    p.tube(chemin([(x + 0.006, y + 0.005, z + 0.01), (x + 0.05, y + 0.02, z + 0.01), (x + 0.085, y + 0.037, z + 0.014)], 0.02, 4), 0.0045, 'acier', 8)
    p.ellipsoide((x + 0.088, y + 0.038, z + 0.014), (0.012, 0.008, 0.008), 'orange', 12, 8)
    p.finir()
    p = Piece('bequille', (larg, y - 0.03, z), {'longueur': L, 'repos': [-1, 0, 0], 'appui_capot': list(appui)})
    p.tube(chemin([(larg, y - 0.045, z), (larg, y - 0.023, z), (larg - 0.025, y - 0.023, z), (larg - L + 0.01, y - 0.023, z), (larg - L, y - 0.023, z + 0.014)], 0.012, 4), 0.0046, 'acier', 8)
    p.finir()


def joint_porte(p, S, contour, dec=0.030, l=0.017):
    """Joint de caoutchouc au pourtour intérieur des portes : ferme le jour entre la caisse et le battant."""
    pts = [(0, float(q[0]), float(q[1])) for q in contour]
    for t, s in COTES:
        p.M = cote(s)
        q, n = ligne(S, pts + pts[:1], (-1, 0, 0), 60)
        ruban(p, q[:-1] - n[:-1] * dec, n[:-1], l, 0.006, 'caoutchouc', 6, True)
    p.M = Matrix.Identity(4)


def joint_hayon(p, S, contour, dec=0.030, l=0.017):
    """Même joint pour un hayon : contour (x, z) relevé sur la face arrière."""
    pts = [(float(q[0]), 0, float(q[1])) for q in contour]
    q, n = ligne(S, pts + pts[:1], (0, 1, 0), 80, 4.0)
    ruban(p, q[:-1] - n[:-1] * dec, n[:-1], l, 0.006, 'caoutchouc', 6, True)


def gouttiere_capot(p, S, pts, l=0.024, dec=0.021, mat='peinture'):
    for t, s in COTES:
        p.M = cote(s)
        q, n = ligne(S, pts, (0, 0, -1), 24, 3.0)
        ruban(p, q - n * dec, n, l, 0.004, mat, 6)
        ruban(p, q - n * (dec - 0.0055) - np.array([0.012, 0, 0]), n, 0.0045, 0.0055, 'caoutchouc', 6)
    p.M = Matrix.Identity(4)


def capots_adaptation(famille, titre, champ, contour, zmin, boite_, pivot, ouverture, bosse_, trou, jeu=0.0085, h=0.0125, mat='peinture', cible=4200, extra=None):
    """Écrit <famille>_capots.glb : capot bombé et capot découpé, mêmes contours et pivot que le capot d'origine."""
    vider()
    (c, s_, k) = bosse_
    B = lambda P: ellipsoide(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1), c, s_)
    for nom, ch, tr in (('capot_bombe', lambda P: union(champ(P), B(P), k), None), ('capot_decoupe', champ, trou)):
        b0, b1 = boite_
        S2 = Surface(ch, b0, (b1[0], b1[1], b1[2] + (0.14 if tr is None else 0)), h)
        m, _ = S2.couper((S2.V, S2.F), zone_dessus(contour, zmin), jeu)
        p = Piece(nom, pivot, {'axe': 'X', 'ouverture': ouverture, 'cache_moteur': tr is None})
        if tr:
            _, m = S2.couper(m, zone_dessus(tr, zmin))
        b = p.surface(S2, m, mat, 0.014, cible=cible, dos='noir', ep=0.012)
        if tr:
            xm = max(abs(a) for a, _ in tr) + 0.02
            for q, n in b:
                if np.abs(q[:, 0]).max() < xm:
                    bourrelet(p, (q, n), 0.0085, 'caoutchouc', 0.001, 8, 1.0)
                    cc = np.cross(tangentes(q), n)
                    sa = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
                    for u in np.arange(0.02, sa[-1], 0.060):
                        i = int(np.searchsorted(sa, u)) % len(q)
                        d = cc[i] / np.linalg.norm(cc[i])
                        P_, N_ = S2.rayon(q[i] - d * 0.022 + n[i] * 0.05, -n[i], 0.3)
                        rivets(p, [P_[0]], N_[0], 0.0060)
        if extra:
            extra(p, S2)
        p.finir()
    exporter(famille + '_capots', titre, {'genre': 'capots', 'pour': famille, 'regle': 'capot_bombe si adaptations().capot = 1, capot_decoupe si 2 ; remplace la pièce capot'}, niveaux=((0.3, 90), (0.08, 24)))
