"""Danse à deux composée par nous, sans capture : pas chassés de côté main dans la main, puis un tour sous le bras. 100 temps par minute, 16 temps, en boucle.
Repère commun : milieu du couple à l'origine, A regarde +z, B regarde -z ; la gauche de A est vers +x. Usage : python3 -I danse.py x corps_ref.npz corps.bin x dossier_sortie x [apercu.png]"""
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import captures as C, paquet
from captures import NOMS, I, PAR, TETE, ax, mul, conj, nor, tourne, cont, local
SORTIE = sys.argv[5]; TEMPS = .6; N = 16; IPS = 30; D = N * TEMPS; K = int(round(D * IPS)) + 1; T = np.linspace(0, D, K); B_ = T / TEMPS; ECART = .58
TETE[:, 1] -= C.REF[:, 1].min()   # hauteurs comptées depuis le sol
GARDE = [b for b, n in enumerate(NOMS) if not n.startswith(('metacarpal', 'finger', 'toe', 'jaw', 'eye'))]
Y = np.array([0, 1., 0]); dx = lambda a, b: TETE[I[b]] - TETE[I[a]]
s5 = lambda u: (lambda x: x * x * x * (x * (6 * x - 15) + 10))(np.clip(u, 0, 1))
def courbe(cles, pas=1.):
    """Valeurs tenues aux temps donnés, reliées en douceur et bouclées : [(temps, valeur)]."""
    c = sorted(cles); t = np.array([c[-1][0] - N] + [a for a, _ in c] + [c[0][0] + N]); v = np.array([np.atleast_1d(np.array(x, float)) for x in [c[-1][1]] + [b for _, b in c] + [c[0][1]]]); u = B_; i = np.clip(np.searchsorted(t, u, 'right') - 1, 0, len(t) - 2); f = s5((u - t[i]) / np.maximum(t[i + 1] - t[i], 1e-6)); return (v[i] * (1 - f[:, None]) + v[i + 1] * f[:, None]).squeeze()
def base(u, w):
    """Rotation qui porte x sur u et y sur w (déjà perpendiculaires)."""
    M = np.stack([u, w, np.cross(u, w)], -1); t = np.trace(M, axis1=-2, axis2=-1); q = np.zeros(M.shape[:-2] + (4,))
    K_ = np.zeros(M.shape[:-2] + (4, 4)); m = lambda i, j: M[..., i, j]
    K_[..., 0, 0] = m(0, 0) - m(1, 1) - m(2, 2); K_[..., 1, 1] = m(1, 1) - m(0, 0) - m(2, 2); K_[..., 2, 2] = m(2, 2) - m(0, 0) - m(1, 1); K_[..., 3, 3] = t
    for i, j, x in ((0, 1, m(0, 1) + m(1, 0)), (0, 2, m(0, 2) + m(2, 0)), (1, 2, m(1, 2) + m(2, 1)), (0, 3, m(2, 1) - m(1, 2)), (1, 3, m(0, 2) - m(2, 0)), (2, 3, m(1, 0) - m(0, 1))): K_[..., i, j] = K_[..., j, i] = x
    return np.linalg.eigh(K_)[1][..., -1]
perp = lambda v, u: nor(v - (v * u).sum(-1, keepdims=True) * u)
def membre(a, but, l1, l2, pole):
    """Coude ou genou : place du milieu, plié du côté de `pole`."""
    v = but - a; d = np.clip(np.linalg.norm(v, axis=-1, keepdims=True), .05, (l1 + l2) * .995); u = nor(v); c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d); h = l1 * np.sqrt(np.clip(1 - c * c, 0, 1)); m = a + u * (l1 * c) + perp(pole, u) * h; return m, a + u * d
def tourner_os(G, b1, b2, c, a, m, e, avant):
    """Oriente cuisse et jambe, ou bras et avant-bras, sans vriller : l'articulation garde son axe. `avant` : côté vers lequel elle se plie au repos."""
    u, f = nor(m - a), nor(e - m); w = f - (f * u).sum(-1, keepdims=True) * u; w = nor(w + 1e-6 * avant); h = np.cross(u, w); u0, f0 = nor(dx(b1, b2)), nor(dx(b2, c)); w0 = perp(np.broadcast_to(avant, u0.shape), u0); h0 = np.cross(u0, w0)
    G[I[b1]] = mul(base(u, w), conj(np.broadcast_to(base(u0, w0), (K, 4)))); G[I[b2]] = mul(base(f, np.cross(h, f)), conj(np.broadcast_to(base(f0, perp(np.cross(h0, f0), f0)), (K, 4)))); return h
MAIN = {}
for c in ('.L', '.R'): w0 = TETE[I['wrist' + c]]; v = TETE[I['finger3-1' + c]] - w0; x0 = nor(v); n0 = perp(np.cross(TETE[I['finger2-1' + c]] - w0, TETE[I['finger5-1' + c]] - w0), x0); MAIN[c] = (x0, n0 if n0[1] < 0 else -n0, float(np.linalg.norm(v)))
def danseur(role, pas, tour, mains, haut, libre):
    """pas : [(temps, pied, x, z, cap)] places des pieds posés, dans le repère commun."""
    G = np.zeros((len(NOMS), K, 4)); G[..., 3] = 1; P = np.zeros((len(NOMS), K, 3)); cap0 = 0 if role == 'a' else np.pi; sg = {'.L': 1, '.R': -1}; ch0 = {c: TETE[I['foot' + c]] for c in sg}
    pied = {}; leve = {}; capp = {}
    for c in sg:
        l = [p for p in pas if p[1] == c]; X = np.zeros((K, 3)); L = np.zeros(K); l = [(l[-1][0] - N, *l[-1][1:4], l[-1][4] - tour)] + l + [(l[0][0] + N, *l[0][1:4], l[0][4] + tour)]
        for p, q in zip(l, l[1:]):
            j = (B_ >= p[0]) & (B_ < q[0] + 1e-9); u = np.clip((B_[j] - q[0] + .72) / .72, 0, 1); f = s5(u); a, b = np.array([p[2], p[3], p[4]]), np.array([q[2], q[3], q[4]]); X[j] = a * (1 - f[:, None]) + b * f[:, None]; r = np.hypot(*(b - a)[:2]) + abs(b[2] - a[2]) * .06; L[j] = np.sin(np.pi * u) ** 1.3 * (.018 + min(.05, r * .13))
        pied[c] = X; leve[c] = L
    # appui : le poids va sur le pied qui vient de se poser
    app = np.zeros(K); q = sorted(pas); q = [(q[-1][0] - N, *q[-1][1:])] + q + [(q[0][0] + N, *q[0][1:])]
    for p, r in zip(q, q[1:]): j = (B_ >= p[0]) & (B_ <= r[0]); u = s5((B_[j] - p[0]) / (r[0] - p[0])); app[j] = sg[p[1]] * (1 - u) + sg[r[1]] * u
    gg, dd = pied['.L'], pied['.R']; mil = (gg + dd) / 2; cap = mil[:, 2]; lat = np.stack([np.cos(cap), 0 * cap, -np.sin(cap)], -1); av = np.stack([np.sin(cap), 0 * cap, np.cos(cap)], -1)
    ryt = 2 * np.pi * B_; bas = .006 + .010 * np.cos(ryt) + .006 * np.cos(ryt / 2) ** 2   # descend sur le temps, remonte entre deux
    H = np.stack([mil[:, 0], TETE[I['root'], 1] - bas, mil[:, 1]], -1) + lat * (app * .042)[:, None] - av * .088   # bassin au-dessus des pieds, comme au repos
    R = lambda y, p, r: mul(mul(ax(1, y), ax(0, p)), ax(2, r)); ondule = app * .5 + .5 * np.sin(np.pi * B_ + .5) * app
    root = R(cap + app * .10, .03 + 0 * cap, app * .075); buste = R(cap - app * .09, .035 + .02 * np.cos(ryt), -app * .035); tete = R(cap - app * .03, .0 + .03 * np.cos(ryt - .6), app * .03 + 0 * ondule)
    G[I['root']] = root; os_ = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']
    for i, n in enumerate(os_): G[I[n]] = C.slerp(root, buste, np.full((K, 1), [.2, .45, .7, .9, 1][i]))
    G[I['neck01']] = C.slerp(buste, tete, np.full((K, 1), .35)); G[I['neck02']] = C.slerp(buste, tete, np.full((K, 1), .7)); G[I['head']] = tete
    for n in ('jaw', 'eye.L', 'eye.R'): G[I[n]] = tete
    P[0] = H
    def place(n):
        b = I[n]; p = PAR[b]
        if p >= 0: place(NOMS[p]); P[b] = P[p] + tourne(G[p], TETE[b] - TETE[p])
        return P[b]
    for c, g in sg.items():
        # jambe
        X = pied[c]; cp = X[:, 2] + g * .16; q = R(cp, np.minimum(leve[c] * 5.5, .32), 0 * cp); bout = dx('foot' + c, 'toe2-1' + c); an = np.stack([X[:, 0], np.full(K, ch0[c][1]), X[:, 1]], -1); an = an + tourne(R(cp, 0 * cp, 0 * cp), bout) - tourne(q, bout); an[:, 1] += leve[c]
        G[I['foot' + c]] = q; G[I['toe2-1' + c]] = R(cp, 0 * cp, 0 * cp); G[I['upperleg01' + c]] = root; a = place('upperleg01' + c); l1, l2 = np.linalg.norm(dx('upperleg01' + c, 'lowerleg01' + c)), np.linalg.norm(dx('lowerleg01' + c, 'foot' + c)); po = tourne(R(cp, 0 * cp, 0 * cp), np.array([g * .06, 0, 1.])); m, e = membre(a, an, l1, l2, po); tourner_os(G, 'upperleg01' + c, 'lowerleg01' + c, 'foot' + c, a, m, e, np.array([0, 0, -1.])); G[I['upperleg02' + c]] = G[I['upperleg01' + c]]; G[I['lowerleg02' + c]] = G[I['lowerleg01' + c]]
        # bras : la paume va à la prise ; l'épaule monte quand le bras se lève
        w = haut[c]; cl = mul(buste, ax(2, g * .32 * w)); G[I['clavicle' + c]] = cl; G[I['shoulder01' + c]] = cl; a = place('upperarm01' + c); but, x, n = mains[c]; lib = libre[c][:, None]
        rep = P[I['root']] + tourne(R(cap + app * .05, 0 * cap, 0 * cap), np.array([g * .27, .05, .2])); but, x, vr = mains[c]; lib = libre[c][:, None]; but = but * (1 - lib) + rep * lib; x = nor(x * (1 - lib) + tourne(buste, np.array([0, -.75, .6])) * lib); vr = vr * (1 - lib[:, 0]) * -g
        x0, n0, lm = MAIN[c]; l1, l2 = np.linalg.norm(dx('upperarm01' + c, 'lowerarm01' + c)), np.linalg.norm(dx('lowerarm01' + c, 'wrist' + c)); pole = tourne(buste, np.array([g * .38, -1., -.4])) * (1 - w[:, None]) + tourne(buste, np.array([g * 1., .1, -.2])) * w[:, None] + tourne(buste, np.array([g * 1.6, 0, 0])) * np.sin(np.pi * w)[:, None]; n = np.broadcast_to(-Y, (K, 3)); po = but - x * lm * .92
        # la torsion se choisit, la paume s'en déduit : l'avant-bras ne se vrille jamais plus qu'un vrai
        for _ in range(6):
            m, e = membre(a, po, l1, l2, pole); tourner_os(G, 'upperarm01' + c, 'lowerarm01' + c, 'wrist' + c, a, m, e, np.array([0, 0, 1.])); f = nor(e - m); q01 = G[I['lowerarm01' + c]]; tq = lambda t: np.concatenate([f * np.sin(t / 2)[:, None], np.cos(t / 2)[:, None]], -1); n = tourne(mul(tq(vr), q01), n0); xm = nor(x * .6 + f * .75); n = perp(n, xm); po = but - xm * lm * .92 - n * lm * .36
        G[I['upperarm02' + c]] = G[I['upperarm01' + c]]; G[I['lowerarm02' + c]] = mul(tq(vr * .55), q01); qm = mul(base(xm, n), conj(np.broadcast_to(base(x0, n0), (K, 4)))); G[I['wrist' + c]] = qm
        for k, nn in enumerate(NOMS):
            if nn.startswith(('metacarpal', 'finger')) and nn.endswith(c): G[k] = qm
    for n in NOMS: place(n)
    return G, P, {c: P[I['wrist' + c]] + tourne(G[I['wrist' + c]], (MAIN[c][0] * .92 + MAIN[c][1] * .36) * MAIN[c][2]) for c in sg}
def ecrire(nom, G, P, cap, z, contacts):
    q = np.broadcast_to(ax(1, np.array(-cap)), G.shape); L = local(nor(mul(q, G)))[GARDE]; o = np.array([0, 0, z]); h = (tourne(q[0], P[0] - o) - [0, 0, TETE[0, 2]]) / TETE[0, 1]; L[:, -1] = L[:, 0]; h[-1] = h[0]; L = np.where(L[..., 3:] < 0, -L, L) * [1, -1, -1, 1]; h = h * [-1, 1, 1] - [0, 1, 0]
    paquet.ecrire(f'{SORTIE}/{nom}.bin', {'n': nom, 'd': round(D, 3), 'k': K, 'boucle': True, 'os': [NOMS[x] for x in GARDE], 'ecart': ECART, 'contacts': contacts}, {'q': np.round(np.moveaxis(L, 0, 1) * 32767).astype(np.int16).reshape(-1), 'h': h.astype(np.float32).reshape(-1)}); print(nom, K, 'images', os.path.getsize(f'{SORTIE}/{nom}.bin') // 1000, 'ko')
E1 = ECART / 2; za, zb = -E1, E1
# places du pied côté +x (g) et côté -x (d), aux temps où ils se posent
SUITE = [(1, 'g', .10), (2, 'd', -.10), (3, 'g', .37), (4, 'd', .17), (5, 'd', -.10), (6, 'g', .10), (7, 'd', -.37), (8, 'g', -.17)]
SUITE = [(1, 'g', .10), (2, 'd', -.10), (3, 'g', .37), (4, 'd', .17), (5, 'g', .37), (6, 'd', -.10), (7, 'g', .10), (8, 'd', -.37), (9, 'g', -.17), (10, 'd', -.13), (11, 'g', .10), (12, 'd', -.10), (13, 'g', .10), (14, 'd', -.22), (15, 'g', -.10), (16, 'd', -.37)]
SUITE = [(t - .28, c, x) for t, c, x in SUITE]
pa = [(t, '.L' if c == 'g' else '.R', x, za + (.07 if 8.5 < t < 13.5 else 0), 0.) for t, c, x in SUITE]
pb = []; TOUR = -2 * np.pi
for t, c, x in SUITE:   # B tourne sur sa droite, quatre pas sous le bras levé
    f = np.clip((t + .28 - 9) / 4, 0, 1); cap = np.pi + TOUR * f; pi_ = '.R' if c == 'g' else '.L'
    if 0 < f < 1: m = np.array([.0, zb - .05]); g = 1 if pi_ == '.L' else -1; pb.append((t, pi_, m[0] + np.cos(cap) * .095 * g, m[1] - np.sin(cap) * .095 * g, cap))
    else: pb.append((t, pi_, x, zb, cap))
milx = lambda pas: np.mean([courbe([(p[0], p[2]) for p in pas if p[1] == c]) for c in ('.L', '.R')], 0); cx = milx(pa)
leve = courbe([(8.3, 0), (9.6, 1), (13.1, 1), (15, 0)]); onde = np.stack([0 * T, .018 * np.cos(2 * np.pi * B_), 0 * T], -1); bal = np.sin(np.pi * B_); z0 = 0 * T; w = leve[:, None]
prise = lambda s: np.stack([cx + s * .235 + .012 * bal, 1.15 + z0, s * .02 * np.sin(np.pi * B_ / 2)], -1) + onde; lache = courbe([(8.1, 0), (9.2, 1), (13.8, 1), (15, 0)])
# main levée : juste au-dessus de la tête de B, presque sur l'axe du tour, pour que le bras garde sa place dans son dos
H1 = prise(1) * (1 - w) + np.stack([z0 + .015, z0 + 1.835, z0 + zb - .12], -1) * w; H1 += np.sin(np.pi * leve)[:, None] * [.40, .03, -.10];   # la main passe devant l'épaule, jamais contre
H2 = prise(-1); dire = lambda *v: np.broadcast_to(nor(np.array(v, float)), (K, 3)); melange = lambda a, b: nor(a * (1 - w) + b * w); deg = np.radians
# torsion de l'avant-bras : A tend la paume vers le haut, B pose la sienne dessus
A = danseur('a', pa, 0., {'.L': (H1, melange(dire(-.1, .05, 1), dire(-.1, .5, .8)), deg(88) * (1 - leve) + deg(-35) * leve), '.R': (H2, dire(.1, .05, 1), deg(88) + z0)}, {'.L': leve, '.R': z0}, {'.L': z0, '.R': lache})
tb = np.interp(B_, [9.1, 13.7], [np.pi, np.pi + TOUR]); xh = nor(np.stack([np.sin(tb) * .5 - np.cos(tb) * -.35, .75 + z0, np.cos(tb) * .5 + np.sin(tb) * -.35], -1))
B = danseur('b', pb, TOUR, {'.R': (H1, melange(dire(-.1, 0, -1), xh), deg(-70) * (1 - leve) + deg(10) * leve), '.L': (H2, dire(.1, 0, -1), deg(-70) + z0)}, {'.R': leve, '.L': z0}, {'.R': z0, '.L': lache})
if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True); fin, deb = 8.4 * TEMPS, 14.9 * TEMPS; toujours = [-1, round(D + 1, 2)]; l2 = [round(deb - D, 2), round(fin, 2)]
    ecrire('danse_duo_a', A[0], A[1], 0., za, [['mg', 'md', *toujours, 1], ['md', 'mg', *l2]]); ecrire('danse_duo_b', B[0], B[1], np.pi, zb, [['md', 'mg', *toujours, 1], ['mg', 'md', *l2]])
    e1, e2 = np.linalg.norm(A[2]['.L'] - B[2]['.R'], axis=1), np.linalg.norm(A[2]['.R'] - B[2]['.L'], axis=1); tenu = lache < .02; print('hauteur de tête', [round(float(X[1][I['head']][:, 1].max()) + .0, 2) for X in (A, B)], 'main levée à', T[e1.argmax()].round(1)); print('main levée : écart max %.3f m ; autre main, tenue : %.3f m' % (e1.max(), e2[tenu].max()))
    for n, X in (('a', A), ('b', B)):
        d = lambda q: np.degrees(2 * np.arccos(np.clip(np.abs((q[1:] * q[:-1]).sum(-1)), 0, 1))) * IPS; v = {k: (d(cont(local(X[0])[I[k]])).max(), round(float(d(cont(local(X[0])[I[k]])).argmax()) / IPS, 1)) for k in ('root', 'upperarm01.L', 'upperarm01.R', 'lowerarm01.L', 'wrist.L', 'wrist.R', 'lowerleg01.L')}; print(n, 'vitesses max °/s', {k: (int(x), s) for k, (x, s) in v.items()}, 'rayon', round(float(np.hypot(X[1][:, :, 0], X[1][:, :, 2]).max()), 2))
    if len(sys.argv) > 7:
        from PIL import Image, ImageDraw
        W, Hh, E = 300, 330, 145; n = 16; im = Image.new('RGB', (W * 8, Hh * 4), 'white'); dr = ImageDraw.Draw(im); LI = [(b, p) for b, p in enumerate(PAR) if p >= 0 and not NOMS[b].startswith(('jaw', 'eye', 'finger1'))]
        for k in range(n):
            f = int((k + .5) / n * (K - 1))
            for v in range(2):
                ox, oy = (k % 8) * W + W // 2, (k // 8 * 2 + v) * Hh + Hh - 18; a = .35 if v == 0 else 1.35
                for X, coul in ((A, (30, 90, 200)), (B, (210, 70, 30))):
                    p = X[1][:, f]; q = [(ox + E * (np.cos(a) * r[0] - np.sin(a) * r[2]), oy - E * (r[1] + .1 * (np.sin(a) * r[0] + np.cos(a) * r[2]))) for r in p]
                    for b, r in LI: dr.line([q[b], q[r]], fill=coul if '.R' not in NOMS[b] else tuple(int(c * .55) for c in coul), width=3)
                    c = q[I['head']]; dr.ellipse([c[0] - 11, c[1] - 26, c[0] + 11, c[1]], outline=coul, width=3)
                dr.text((ox - W // 2 + 6, oy - Hh + 24), f'{T[f]:.1f} s', fill='black')
        im.save(sys.argv[7])
