"""Pièces cousues par-dessus un habit existant : col, revers, boutons. Chaque point suit le sommet de l'habit le plus proche. Repère : décimètres, y vers le haut, z vers l'avant."""
import numpy as np


def _i(x, xs, ys): return np.stack([np.interp(x, xs, [p[k] for p in ys]) for k in range(len(ys[0]))], -1)


class Surface:
    def __init__(s, p, tri, n): s.p, s.n = p[np.unique(tri)], n[np.unique(tri)]; s.i = np.unique(tri)
    def proche(s, q): return np.array([np.argmin(((s.p - x) ** 2).sum(1)) for x in q])
    def ecarter(s, q, e):
        """Repousse les points trop près de l'habit, ou dedans."""
        q = q.copy()
        for _ in range(3):
            for k, x in enumerate(q):
                d = ((s.p - x) ** 2).sum(1); j = np.argsort(d)[:6]; w = 1 / (d[j] + .004); w /= w.sum(); c = (s.p[j] * w[:, None]).sum(0); n = (s.n[j] * w[:, None]).sum(0); n /= np.linalg.norm(n) + 1e-9
                h = (x - c) @ n
                if h < e[k]: q[k] = x + n * (e[k] - h)
        return q
    def avant(s, x, y):
        d = (s.p[:, 0] - x) ** 2 + (s.p[:, 1] - y) ** 2 + np.where(s.n[:, 2] > .1, 0, 9); j = np.argsort(d)[:5]; w = 1 / (d[j] + .003); return float((s.p[j, 2] * w).sum() / w.sum())


def _nappe(nu, nv, retour=False):
    f = [[i * nv + j, i * nv + j + 1, (i + 1) * nv + j + 1, (i + 1) * nv + j] for i in range(nu - 1) for j in range(nv - 1)]
    return [q[::-1] for q in f] if retour else f


def caban(S):
    """Grand col à revers et deux rangées de boutons. Rend [(points, faces, uv, genre)]."""
    r = []; HY = [3.35, 3.9, 4.5, 5.0, 5.3, 5.5]
    for g in (1, -1):
        nu, nv = 13, 9; Q = []; E = []
        for y in np.linspace(HY[0], HY[-1], nu):
            a = np.interp(y, HY, [.10, .17, .34, .56, .74, .9]); l = np.interp(y, HY, [.02, .42, .84, 1.14, 1.2, .62])
            for v in np.linspace(0, 1, nv): x = g * (a + l * v); yy = y + .10 * v * (y > 4.9); Q.append([x, yy, S.avant(x, yy)]); E.append(.03 if v in (0, 1) else .15 + .05 * np.sin(np.pi * v))
        r.append((S.ecarter(np.array(Q), E), _nappe(nu, nv, g > 0), 'drap'))
    A = [-150, -125, -90, -45, 0, 45, 90, 125, 150]
    def sym(l): return [[-p[0], p[1], p[2]] for p in l[:0:-1]] + l
    haut = sym([[0, 6.42, -.44], [.6, 6.36, -.32], [.95, 6.16, .08], [1.0, 5.86, .5], [.9, 5.5, .86]]); bas = sym([[0, 5.42, -1.0], [.95, 5.42, -.9], [1.72, 5.6, -.1], [1.78, 5.36, .62], [1.52, 5.06, 1.05]])
    nu, nv = 37, 8; Q = []; E = []
    for t in np.linspace(-150, 150, nu):
        h, b = _i(t, A, haut), _i(t, A, bas)
        for v in np.linspace(0, 1, nv): c = h + (b - h) * v; c[1] += .16 * np.sin(np.pi * v) * (1 - v * .5); Q.append(c); E.append(.02 if v == 0 else .04 if v == 1 else .22)
    r.append((S.ecarter(np.array(Q), E), _nappe(nu, nv, True), 'drap'))
    for y, e in ((1.7, .62), (2.96, .62), (4.12, .86)):
        for g in (1, -1):
            x0 = g * e - .06; z = S.avant(x0, y) ; n = 10; P = [[x0, y, z + .25]]; P += [[x0 + .17 * np.cos(a), y + .17 * np.sin(a), z + .22] for a in np.arange(n) * 2 * np.pi / n] + [[x0 + .19 * np.cos(a), y + .19 * np.sin(a), z] for a in np.arange(n) * 2 * np.pi / n]
            r.append((np.array(P), [[0, 1 + k, 1 + (k + 1) % n] for k in range(n)] + [[1 + k, 1 + n + k, 1 + n + (k + 1) % n, 1 + (k + 1) % n] for k in range(n)], 'bouton'))
    return r


def _bouton(S, x0, y, r=.17):
    z = S.avant(x0, y); n = 10; a = np.arange(n) * 2 * np.pi / n; P = [[x0, y, z + .15]] + [[x0 + r * np.cos(k), y + r * np.sin(k), z + .12] for k in a] + [[x0 + (r + .02) * np.cos(k), y + (r + .02) * np.sin(k), z - .06] for k in a]
    return np.array(P), [[0, 1 + k, 1 + (k + 1) % n] for k in range(n)] + [[1 + k, 1 + n + k, 1 + n + (k + 1) % n, 1 + (k + 1) % n] for k in range(n)], 'bouton'



COUPES = []
COL = []   # ancien col rabattu : ce qui s'écarte de la peau de plus que cela, autour du cou, disparaît


def _bande(S, c, axe, t0, t1, e, genre, n=32, rangs=5, jeu=.12, rmax=.95, pc=88, coupe=0):
    """Bande de tissu cousue autour d'un membre, de t0 à t1 le long de l'axe : elle suit le contour lissé de l'habit et en cache le bord."""
    c, a = np.array(c, float), np.array(axe, float); a /= np.linalg.norm(a); u = np.cross(a, [0, 0, 1.]); u /= np.linalg.norm(u); v = np.cross(a, u); d = S.p - c; t = d @ a; x, y = d @ u, d @ v; r = np.hypot(x, y); th = np.arctan2(y, x)
    if coupe: COUPES.append((c, a, (t0 + t1) / 2, coupe, rmax))   # l'ancien bord s'arrête au milieu de la bande
    m = (t > min(t0, t1) - jeu) & (t < max(t0, t1) + jeu) & (r < rmax); A = np.linspace(-np.pi, np.pi, n + 1); R = np.zeros(n + 1)
    for i, k in enumerate(A): w = np.abs((th - k + np.pi) % (2 * np.pi) - np.pi) < .32; q = r[m & w]; R[i] = np.percentile(q, pc) if len(q) else np.nan
    R[:] = np.interp(A, A[~np.isnan(R)], R[~np.isnan(R)]); R = R[:-1]
    for _ in range(5): R = R * .5 + (np.roll(R, 1) + np.roll(R, -1)) * .25
    R = np.append(R, R[0]); T = np.linspace(t0, t1, rangs); E = np.full(rangs, e); E[0] = E[-1] = -.02; P = np.array([[c + a * h + (u * np.cos(k) + v * np.sin(k)) * (q + z) for h, z in zip([T[0], T[0] + (T[1] - T[0]) * .15, *T[2:-2], T[-1] - (T[1] - T[0]) * .15, T[-1]], E)] for k, q in zip(A, R)])
    return P.reshape(-1, 3), _nappe(n + 1, rangs), genre


def _poignets(S, l, e, fin=.02):
    r = []
    for g in (1, -1):
        q = S.p[S.p[:, 0] * g > 3.7]; c = q.mean(0); a = np.linalg.svd(q - c, full_matrices=False)[2][0]; a = a * np.sign(a[0] * g)   # axe de l'avant-bras lu sur la manche
        for _ in range(3): t = (q - c) @ a; f = np.percentile(t, 98); b = q[t > f - l - .1]; c = c + (b.mean(0) - c) - a * ((b.mean(0) - c) @ a)
        r.append(_bande(S, c, a, f - l, f + fin, e, 'comme', 24, coupe=1))
    return r


def mecano(S):
    """Poignets, bas de jambe et pied de col : bandes nettes par-dessus les bords."""
    r = _poignets(S, .5, .05)
    for g in (1, -1): q = S.p[(S.p[:, 0] * g > .2) & (S.p[:, 1] < -7.3)]; r.append(_bande(S, [q[:, 0].mean(), 0, q[:, 2].mean()], [0, 1, 0], q[:, 1].min() - .04, q[:, 1].min() + .62, .08, 'comme', 28, rmax=1.25, pc=97, coupe=-1))
    r.append(_bande(S, [0, 6.18, .22], [0, .9, .44], -.34, .30, .07, 'comme', 40, rmax=1.25, pc=94, coupe=1)); COL.append(.28); return r


def pilote(S):
    """Ceinture à boucle, cousue par-dessus l'étoffe."""
    c = [0, 0, .35]; r = [_bande(S, c, [0, 1, 0], 1.30, 1.66, .10, (.47, .96), 48, rmax=2.4, pc=97)]; P = r[0][0]; z = P[np.abs(P[:, 0]) < .3][:, 2].max(); b = np.array([[x, y, z + k] for k in (.09, -.02) for x, y in ((-.24, 1.25), (.24, 1.25), (.24, 1.71), (-.24, 1.71))]); r.append((b, [[0, 1, 2, 3], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], (.47, .96))); return r + _poignets(S, .4, .04)


def cavaliere(S):
    """Large ceinture de cuir à boucle de laiton, sanglée par-dessus la veste."""
    y0, y1 = 2.14, 2.60; r = [_bande(S, [0, 0, .35], [0, 1, 0], y0, y1, .09, (.95, .60), 48, rmax=2.5, pc=96)]; P = r[0][0]; z = P[np.abs(P[:, 0]) < .3][:, 2].max(); L, a, b, e = .27, y0 - .06, y1 + .06, .07   # cadre ouvert : quatre barrettes
    for x0, x1, h0, h1 in ((-L, L, a, a + e), (-L, L, b - e, b), (-L, -L + e, a, b), (L - e, L, a, b), (-.03, .03, a, b)):
        q = np.array([[x, y, z + k] for k in (.08, -.03) for x, y in ((x0, h0), (x1, h0), (x1, h1), (x0, h1))]); r.append((q, [[0, 1, 2, 3], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], (.95, .52)))
    return r


def chemise(S): return _poignets(S, .55, .04)


UV = {'drap': (.06, .06, .11), 'bouton': None}


def coudre(quoi, m, p, F, FT, vt, n, tri, REF=None):
    """Ajoute les pièces à l'habit : nouveaux sommets liés comme leur plus proche voisin."""
    S = Surface(p, tri, n); F = [list(f) for f in F]; FT = [list(f) for f in FT]; vt = np.asarray(vt); nb = len(p); V, W, D = [m['v']], [m['w']], [m['d']]
    m['nappes'] = []; COUPES.clear(); COL.clear(); L = globals()[quoi](S)
    for c, a, t, sens, rm in COUPES:
        d = p - c; h = d @ a; hors = ((h - t) * sens > 0) & (np.linalg.norm(d - h[:, None] * a, axis=1) < rm * 1.6); k = [not all(hors[x] for x in f) for f in F]; F, FT = [f for f, z in zip(F, k) if z], [f for f, z in zip(FT, k) if z]
    if COL:
        q = REF[(REF[:, 1] > 4.8) & (np.abs(REF[:, 0]) < 2.4)]; i = np.where((p[:, 1] > 5.45) & (np.abs(p[:, 0]) < 1.7))[0]; hors = np.zeros(len(p), bool); hors[i] = [np.sqrt(((q - x) ** 2).sum(1).min()) > COL[0] for x in p[i]]; k = [not any(hors[x] for x in f) for f in F]; F, FT = [f for f, z in zip(F, k) if z], [f for f, z in zip(FT, k) if z]
    for Q, f, genre, *forme in L:
        j = S.i[S.proche(Q)]; t0 = len(vt)
        if forme:   # grande pièce flottante : chaque point tient à trois points d'habit voisins, sans saut d'une morphologie à l'autre
            (g, nu, nv), = forme; k = np.arange(len(Q)); i, c = k // nv, k % nv; u = [m['v'][j[np.clip(i + e, 0, nu - 1) * nv + c], 0] for e in (-3, 0, 3)]; v = np.stack(u, 1); V.append(v); W.append(np.full((len(Q), 3), 1 / 3)); D.append(Q - REF[v].mean(1)); m['nappes'].append((nb, g, nu, nv))
        else: V.append(m['v'][j]); W.append(m['w'][j]); D.append(m['d'][j] + Q - p[j])
        u = np.stack([.4 + Q[:, 0] * .09, .08 + (Q[:, 1] - 3.2) * .09 + (Q[:, 2] < 0) * -Q[:, 2] * .05], 1) if genre == 'drap' else np.tile([.885, .88], (len(Q), 1)) + (Q[:, :2] - Q[0, :2]) * .02
        if forme:   # trame mesurée le long de l'étoffe, repliée pour rester dans la zone de drap de l'image
            g_ = Q.reshape(nu, nv, 3); a = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(g_[:, nv * 2 // 3], axis=0), axis=1))]) * .0775; b = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(g_, axis=1), axis=2).mean(0))]) * .0775
            a = .03 + np.abs((a - a[-1] / 2 + .37 + 7.4) % 1.48 - .74); u = np.stack([np.repeat(a[:, None], nv, 1), np.repeat(.62 - b[None], nu, 0)], -1).reshape(-1, 2)
        if genre == 'comme': i_ = {}; [i_.setdefault(a, b) for q, h in zip(F, FT) for a, b in zip(q, h)]; o = np.median(vt[[i_[x] for x in j if x in i_]], 0); u = o + (Q[:, :2] - Q.mean(0)[:2]) * .004
        elif not isinstance(genre, str): u = np.array(genre) + (Q[:, :2] - Q.mean(0)[:2]) * .002
        vt = np.concatenate([vt, u]); F += [[x + nb for x in q] for q in f]; FT += [[x + t0 for x in q] for q in f]; nb += len(Q)
    m['v'], m['w'], m['d'] = np.concatenate(V), np.concatenate(W), np.concatenate(D); return F, FT, vt, nb
