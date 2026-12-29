"""Gestes à deux composés par nous, sans capture : poignée de main, tape dans la main, accolade. Chacun fait le même geste, vu de sa place : le contact est au milieu, devant soi.
Repère : pieds à l'origine, regard vers +z, gauche vers +x, l'autre en +z. Usage : python3 -I gestes_a_deux.py x corps_ref.npz corps.bin x dossier_sortie x [apercu.png]"""
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import captures as C, paquet
from captures import NOMS, I, PAR, TETE, ax, mul, conj, nor, tourne, cont, local
SORTIE = sys.argv[5]; IPS = 30; TETE[:, 1] -= C.REF[:, 1].min(); K = 0; T = np.zeros(1); Z0 = np.zeros(1)
GARDE = [b for b, n in enumerate(NOMS) if not n.startswith(('metacarpal', 'finger', 'toe', 'jaw', 'eye'))]
Y = np.array([0, 1., 0]); dx = lambda a, b: TETE[I[b]] - TETE[I[a]]
s5 = lambda u: (lambda x: x * x * x * (x * (6 * x - 15) + 10))(np.clip(u, 0, 1))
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
R = lambda y, p, r: mul(mul(ax(1, y), ax(0, p)), ax(2, r)); SG = {'.L': 1, '.R': -1}
def debut(d):
    global K, T, Z0, D; D = d; K = int(round(d * IPS)) + 1; T = np.linspace(0, d, K); Z0 = 0 * T
def c(*cles):
    """Valeurs tenues aux instants donnés, reliées en douceur : c((t, v), ...). v peut être un point."""
    t = np.array([a for a, _ in cles]); v = np.array([np.atleast_1d(np.array(x, float)) for _, x in cles]); i = np.clip(np.searchsorted(t, T, 'right') - 1, 0, len(t) - 2); f = s5((T - t[i]) / np.maximum(t[i + 1] - t[i], 1e-6))[:, None]; r = v[i] * (1 - f) + v[i + 1] * f; return r[:, 0] if r.shape[1] == 1 else r
def dire(x): x = np.asarray(x, float); return nor(np.broadcast_to(x, (K, 3)))
def personne(pieds, z, x, dos, tangue, lacet, tete, mains, haut, enlace=None):
    """pieds : {côté: (z, levée)} ; z, x : avancée et décalage du bassin ; dos : buste penché ; tangue : buste sur le côté ; tete : (lacet, tangage, roulis) ; mains : {côté: (paume, doigts, normale de la paume)}."""
    G = np.zeros((len(NOMS), K, 4)); G[..., 3] = 1; P = np.zeros((len(NOMS), K, 3)); sou = .004 * np.sin(2 * np.pi * T / 3.2)
    lz = (pieds['.L'][0] + pieds['.R'][0]) / 2; larg = np.abs(pieds['.L'][0] - pieds['.R'][0]); H = np.stack([x, TETE[I['root'], 1] - .006 - .16 * larg ** 2 / .3 - .03 * np.abs(dos), z + TETE[I['root'], 2]], -1)
    root = R(lacet * .35, dos * .35, -tangue * .3); buste = R(lacet, dos + sou, tangue); hd = R(tete[0], tete[1], tete[2]); G[I['root']] = root
    for i, n in enumerate(['spine05', 'spine04', 'spine03', 'spine02', 'spine01']): G[I[n]] = C.slerp(root, buste, np.full((K, 1), [.2, .45, .7, .9, 1][i]))
    G[I['neck01']] = C.slerp(buste, hd, np.full((K, 1), .35)); G[I['neck02']] = C.slerp(buste, hd, np.full((K, 1), .7)); G[I['head']] = hd
    for n in ('jaw', 'eye.L', 'eye.R'): G[I[n]] = hd
    P[0] = H
    def place(n):
        b = I[n]; p = PAR[b]
        if p >= 0: place(NOMS[p]); P[b] = P[p] + tourne(G[p], TETE[b] - TETE[p])
        return P[b]
    for k, g in SG.items():
        pz, lv = pieds[k]; cp = Z0 + g * .13; q = R(cp, np.minimum(lv * 4., .3), Z0); f0 = TETE[I['foot' + k]]; bout = dx('foot' + k, 'toe2-1' + k); an = np.stack([Z0 + f0[0], Z0 + f0[1], pz + f0[2]], -1); an = an + tourne(R(cp, Z0, Z0), bout) - tourne(q, bout); an[:, 1] += lv
        G[I['foot' + k]] = q; G[I['toe2-1' + k]] = R(cp, Z0, Z0); G[I['upperleg01' + k]] = root; a = place('upperleg01' + k); l1, l2 = np.linalg.norm(dx('upperleg01' + k, 'lowerleg01' + k)), np.linalg.norm(dx('lowerleg01' + k, 'foot' + k)); m, e = membre(a, an, l1, l2, tourne(R(cp, Z0, Z0), np.array([g * .06, 0, 1.]))); tourner_os(G, 'upperleg01' + k, 'lowerleg01' + k, 'foot' + k, a, m, e, np.array([0, 0, -1.])); G[I['upperleg02' + k]] = G[I['upperleg01' + k]]; G[I['lowerleg02' + k]] = G[I['lowerleg01' + k]]
        w = haut[k]; cl = mul(buste, ax(2, g * .32 * w)); G[I['clavicle' + k]] = cl; G[I['shoulder01' + k]] = cl; a = place('upperarm01' + k); but, x_, n_ = mains[k]; x0, n0, lm = MAIN[k]; l1, l2 = np.linalg.norm(dx('upperarm01' + k, 'lowerarm01' + k)), np.linalg.norm(dx('lowerarm01' + k, 'wrist' + k))
        pole = tourne(buste, np.array([g * .45, -1., -.45])) * (1 - w[:, None]) + tourne(buste, np.array([g * 1., -.25, -.1])) * w[:, None]
        if enlace is not None: pole = nor(pole) * (1 - enlace[:, None]) + nor(tourne(buste, np.array([g * 1.3, -.35, .45]))) * enlace[:, None]
        n = perp(n_, x_); xm = x_; po = but - xm * lm * .92 - n * lm * .36
        for _ in range(8):
            m, e = membre(a, po, l1, l2, pole); tourner_os(G, 'upperarm01' + k, 'lowerarm01' + k, 'wrist' + k, a, m, e, np.array([0, 0, 1.])); f = nor(e - m); q01 = G[I['lowerarm01' + k]]; na = perp(tourne(q01, n0), f); nb = perp(n_, f); t = np.arctan2((np.cross(na, nb) * f).sum(-1), (na * nb).sum(-1)); t = np.unwrap(t); t = t - 2 * np.pi * np.round(t[0] / 2 / np.pi); p_ = np.linalg.norm(n_ - (n_ * f).sum(-1, keepdims=True) * f, axis=-1) ** 2 + .02; t = lisse(np.clip(t, -1.5, 1.5) * p_) / lisse(p_); tq = lambda u: np.concatenate([f * np.sin(u / 2)[:, None], np.cos(u / 2)[:, None]], -1)
            # le poignet plie de 50 degrés au plus : au-delà, la main suit l'avant-bras
            an_ = np.arccos(np.clip((x_ * f).sum(-1, keepdims=True), -1, 1)); xm = nor(x_ * np.minimum(1, .87 / np.maximum(an_, 1e-3)) + f * (1 - np.minimum(1, .87 / np.maximum(an_, 1e-3)))); n = perp(tourne(mul(tq(t), q01), n0), xm); po = but - xm * lm * .92 - n * lm * .36
        G[I['upperarm02' + k]] = G[I['upperarm01' + k]]; G[I['lowerarm02' + k]] = mul(tq(t * .55), q01); qm = mul(base(xm, n), conj(np.broadcast_to(base(x0, n0), (K, 4)))); G[I['wrist' + k]] = qm
        for j, nn in enumerate(NOMS):
            if nn.startswith(('metacarpal', 'finger')) and nn.endswith(k): G[j] = qm
    for n in NOMS: place(n)
    return G, P, {k: P[I['wrist' + k]] + tourne(G[I['wrist' + k]], (MAIN[k][0] * .92 + MAIN[k][1] * .36) * MAIN[k][2]) for k in SG}
def ecrire(nom, X, contacts, ecart, **plus):
    G, P, _ = X; L = local(nor(G))[GARDE]; h = (P[0] - [0, 0, TETE[0, 2]]) / TETE[0, 1]; L = np.where(L[..., 3:] < 0, -L, L) * [1, -1, -1, 1]; h = h * [-1, 1, 1] - [0, 1, 0]
    paquet.ecrire(f'{SORTIE}/{nom}.bin', {'n': nom, 'd': round(D, 3), 'k': K, 'boucle': False, 'os': [NOMS[x] for x in GARDE], 'ecart': ecart, 'contacts': contacts, **plus}, {'q': np.round(np.moveaxis(L, 0, 1) * 32767).astype(np.int16).reshape(-1), 'h': h.astype(np.float32).reshape(-1)})
REPOS = lambda g, z=0.: [g * .235, .80, .05 + z]
def lisse(v, s=3.):
    """Lissage dans le temps : la vrille n'a pas de sens quand la paume regarde le long de l'avant-bras."""
    o = np.arange(-12, 13); g = np.exp(-(o / s) ** 2 / 2); return np.convolve(np.pad(v, 12, mode='edge'), g / g.sum(), 'valid')
def pas(*l):
    """[(départ, arrivée, z)] : un pied qui se déplace. Rend sa place et sa levée."""
    p, z = np.zeros(K), np.zeros(K); av = 0.
    for a, b, v in l: f = s5((T - a) / (b - a)); p += (v - av) * f; z += np.sin(np.pi * np.clip((T - a) / (b - a), 0, 1)) ** 1.3 * (.03 + abs(v - av) * .12); av = v
    return p, z
def repos_main(g): return dire([0, -1, .12]), dire([-g, 0, -.18])
def mel(a, b, w): w = w[:, None]; return nor(a * (1 - w) + b * w)

def poignee(r):
    e = .92; d = .05 * r; w = c((.15 + d, 0), (.78, 1), (2.45, 1), (3.15 + d, 0)); s = np.clip((T - .95) / .12, 0, 1) * np.exp(-np.maximum(T - .95, 0) * .55) * (1 - s5((T - 2.15) / .25)); se = np.sin(2 * np.pi * 2.1 * (T - .95)) * .036 * s
    X0, N0 = repos_main(-1); X1, N1 = dire([.06, -.10, 1]), dire([1, .08, 0]); q = c((.12 + d, REPOS(-1)), (.45, [-.17, .90, .24]), (.78, [0, 1.04, e / 2]), (2.45, [0, 1.04, e / 2]), (2.8 + d, [-.16, .88, .27]), (3.3 + d, REPOS(-1))); q[:, 1] += se
    LX, LN = repos_main(1); lq = c((0, REPOS(1)), (.8, [.245, .80, .02]), (2.5, [.245, .80, .02]), (3.3, REPOS(1)))
    av = c((.2 + d, 0), (.8, .065), (2.45, .06), (3.2, 0)); dos = c((.15 + d, .01), (.85, .13), (1.5, .10), (2.4, .10), (3.1, .01)); hoche = .10 * np.exp(-((T - 1.05 - d) / .2) ** 2) + .06 * np.exp(-((T - 2.2 + d) / .22) ** 2)
    return personne({'.L': pas(), '.R': pas((.2 + d, .72, .13), (2.6 + d, 3.12, 0.))}, av, Z0 - .012 * w, dos, Z0, .16 * w, (-.02 * w, .02 + hoche - dos * .1, .03 * w * (1 if r else -1)), {'.R': (q, mel(X0, X1, w), mel(N0, N1, w)), '.L': (lq, LX, LN)}, {'.R': .06 * w, '.L': Z0})
def tape(r):
    """La main s'arme sur le côté, au large de l'épaule, puis part vers l'avant ; après le contact elle rebondit et redescend par l'extérieur. Rien ne passe devant le visage."""
    e = 1.06; d = .03 * r; f = .88; w = c((.1 + d, 0), (.48, 1), (1.1, 1), (1.85 + d, 0)); X0, N0 = repos_main(-1); X1, N1 = dire([.08, 1, .10]), dire([.05, .0, 1]); H = 1.52
    X2, N2 = dire([-.25, 1, -.35]), dire([.25, .35, 1]); q = c((.08 + d, REPOS(-1)), (.34, [-.44, 1.10, .20]), (.62, [-.45, 1.56, .02]), (.76, [-.27, 1.60, .22]), (f, [-.02, H, e / 2]), (f + .05, [-.02, H, e / 2]), (1.06, [-.15, H - .02, .42]), (1.30, [-.36, 1.30, .36]), (1.58 + d, [-.36, 1.00, .22]), (2.1 + d, REPOS(-1)))
    LX, LN = repos_main(1); lq = c((0, REPOS(1)), (.6, [.27, .82, .10]), (f, [.25, .80, -.03]), (1.6, REPOS(1)), (2.4, REPOS(1))); av = c((.15, 0), (.60, -.035), (f, .08), (1.2, .04), (2.0, 0)); dos = c((.1, .01), (.60, -.06), (f, .05), (1.2, .01), (2.0, .01)); lac = c((.1, 0), (.62, -.42), (f, .30), (1.2, .06), (2.0, 0))
    return personne({'.L': pas((.42, .80, .14), (1.45, 1.9, 0.)), '.R': pas()}, av, .0 * T, dos, c((.1, 0), (.60, -.05), (f, .05), (1.4, 0), (2.4, 0)), lac, (lac * .1, c((.1, .02), (.6, -.08), (1.05, -.06), (1.5, .07), (2.2, .02)), Z0), {'.R': (q, nor(c((.1, X0[0]), (.36, [-.3, .2, 1]), (.62, X2[0]), (f, X1[0]), (1.06, [.02, 1, -.05]), (1.30, [-.2, .5, 1]), (1.95 + d, X0[0]))), nor(c((.1, N0[0]), (.36, [1, .1, .3]), (.62, N2[0]), (f, N1[0]), (1.06, N1[0]), (1.30, [1, .1, .3]), (1.95 + d, N0[0])))), '.L': (lq, LX, LN)}, {'.R': c((.1, 0), (.55, .3), (f, .4), (1.5, .05), (2.4, 0)), '.L': Z0})
def accolade(r):
    """Bras ouverts vers le bas et les côtés, le droit passe au-dessus de l'épaule, le gauche sous le bras ; au départ les mains glissent du dos vers les bras de l'autre avant de lâcher."""
    e = .96; d = .06 * r; b = e / 2 - .16; ou = c((.1 + d, 0), (.62, 1), (3.10, 1), (3.75 + d, 0)); se = c((.7, 0), (1.25, 1), (2.72, 1), (3.12, .35), (3.40, 0)); zz = c((.25 + d, 0), (1.15, b), (2.86, b), (3.65 + d, 0)); dos_z = e - b
    X0, N0 = repos_main(-1); XL0, NL0 = repos_main(1); tap = .010 * np.maximum(0, np.sin(2 * np.pi * 2.3 * (T - 1.55))) * np.clip((T - 1.55) / .1, 0, 1) * (T < 1.55 + 3 / 2.3)
    qr = c((.08 + d, REPOS(-1)), (.62, [-.56, 1.08, .42]), (.90, [-.50, 1.28, dos_z + .02]), (1.12, [-.36, 1.38, dos_z + .15]), (1.36, [-.06, 1.34, dos_z + .115]), (2.66, [-.06, 1.34, dos_z + .115]), (2.98, [-.30, 1.30, dos_z + .02]), (3.24, [-.36, 1.16, .52]), (3.46, [-.36, 1.00, .34]), (3.90 + d, REPOS(-1))); qr[:, 2] -= tap
    ql = c((.08 + d, REPOS(1)), (.62, [.52, .98, .40]), (.90, [.45, 1.06, dos_z + .00]), (1.12, [.32, 1.10, dos_z + .15]), (1.36, [.05, 1.12, dos_z + .125]), (2.66, [.05, 1.12, dos_z + .125]), (2.98, [.33, 1.10, dos_z + .02]), (3.24, [.36, 1.06, .52]), (3.46, [.33, .96, .32]), (3.90 + d, REPOS(1))); ql[:, 2] -= tap * .4
    XR, NR = dire([1, -.25, .15]), dire([.05, -.05, -1]); XL, NL = dire([-1, .18, .15]), dire([-.05, 0, -1]); OX, ON = dire([-.45, -.35, 1]), dire([.75, .55, .35]); OXl, ONl = dire([.45, -.35, 1]), dire([-.75, .55, .35])
    return personne({'.L': pas((.62, 1.05, b + .02), (3.0, 3.42, 0.)), '.R': pas((.22 + d, .68, b - .04), (3.3 + d, 3.75, 0.))}, zz, c((.6, 0), (1.25, -.055), (2.70, -.055), (3.3, 0)), c((.2, .01), (.7, .05), (1.3, .13), (2.70, .13), (3.3, .03), (4, .01)), c((.6, 0), (1.2, .11), (2.70, .11), (3.2, 0)) + .012 * np.sin(2 * np.pi * T / 1.7) * se, c((.6, 0), (1.3, .10), (2.70, .10), (3.3, 0)), (c((.5, 0), (1.15, .22), (2.75, .22), (3.4, 0)), c((.6, .02), (1.3, .08), (2.70, .08), (3.3, -.03), (4, .02)), c((.5, 0), (1.15, .10), (2.75, .10), (3.4, 0))), {'.R': (qr, mel(mel(X0, OX, ou), XR, se), mel(mel(N0, ON, ou), NR, se)), '.L': (ql, mel(mel(XL0, OXl, ou), XL, se), mel(mel(NL0, ONl, ou), NL, se))}, {'.R': c((.1, 0), (.8, .3), (1.2, .5), (2.7, .5), (3.4, 0)), '.L': c((.1, 0), (.8, .2), (2.8, .25), (3.4, 0))}, se)
LISTE = {'poignee_duo': (poignee, 3.5, .92, [['md', 'md', .80, 2.42]], {}), 'tape_duo': (tape, 2.45, 1.06, [['md', 'md', .87, .93]], {'plat': True}), 'accolade_duo': (accolade, 4.0, .96, [['md', 'dh', 1.36, 2.66], ['mg', 'db', 1.36, 2.66]], {'serre': .26, 'plat': True})}
if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True); vues = []
    for nom, (f, d, e, k, plus) in LISTE.items():
        debut(d); A, B = f(0), f(1)
        for r, X in (('a', A), ('b', B)): ecrire(f'{nom}_{r}', X, k, e, **plus)
        V = lambda X: X * [-1, 1, -1] + [0, 0, e]; i = (T >= k[0][2]) & (T <= k[0][3]); v = lambda X, n: float(np.degrees(2 * np.arccos(np.clip(np.abs((X[0][I[n]][1:] * X[0][I[n]][:-1]).sum(-1)), 0, 1))).max() * IPS)
        print(nom, K, 'images ; mains droites', round(float(np.linalg.norm(A[2]['.R'] - V(B[2]['.R']), axis=1)[i].max()), 3), 'm ; têtes au plus près', round(float(np.linalg.norm(A[1][I['head']] - V(B[1][I['head']]), axis=1).min()), 2), 'torses', round(float(np.linalg.norm((A[1][I['spine03']] - V(B[1][I['spine03']]))[:, [0, 2]], axis=1).min()), 2), 'tours/s max', {n: round(v(A, n)) for n in ('root', 'upperarm01.R', 'lowerarm01.R', 'wrist.R', 'wrist.L')}); vues.append((nom, d, A[1].copy(), V(B[1]), K))
    if len(sys.argv) > 7:
        from PIL import Image, ImageDraw
        W, Hh, E = 240, 330, 150; im = Image.new('RGB', (W * 10, Hh * 6), 'white'); dr = ImageDraw.Draw(im); LI = [(b, p) for b, p in enumerate(PAR) if p >= 0 and not NOMS[b].startswith(('jaw', 'eye'))]
        for l, (nom, d, A, B, n) in enumerate(vues):
            for k in range(10):
                f = int((k + .5) / 10 * (n - 1))
                for v in range(2):
                    ox, oy = k * W + W // 2, (l * 2 + v) * Hh + Hh - 14; a = 1.45 if v == 0 else .45; e = LISTE[nom][2]
                    for X, coul in ((A, (30, 90, 200)), (B, (210, 70, 30))):
                        p = X[:, f] - [0, 0, e / 2]; q = [(ox + E * (np.cos(a) * r[0] - np.sin(a) * r[2]), oy - E * (r[1] + .1 * (np.sin(a) * r[0] + np.cos(a) * r[2]))) for r in p]
                        for b, r in LI: dr.line([q[b], q[r]], fill=coul if '.R' not in NOMS[b] else tuple(int(z * .5) for z in coul), width=3)
                        h = q[I['head']]; dr.ellipse([h[0] - 11, h[1] - 26, h[0] + 11, h[1]], outline=coul, width=3)
                    dr.text((ox - W // 2 + 6, oy - Hh + 24), f'{nom} {f / IPS:.1f} s', fill='black')
        im.save(sys.argv[7])
