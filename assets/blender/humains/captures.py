"""Foulées capturées (100STYLE, Mason, Starke et Komura, CC BY 4.0, doi 10.1145/3522618), reportées sur notre squelette et ajoutées à anims.bin.
Chaque boucle est la moyenne des foulées les plus typiques d'une prise, calée sur la pose du pied gauche. Les deux courses viennent du Open Motion Project (ACCAD, Ohio State University, CC BY 3.0). Usage : python3 -I captures.py bvh/ corps_ref.npz corps.bin anims.bin sortie.bin accad/"""
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paquet
BVH, REFN, CORPS, ANIMS, SORTIE, ACCAD = sys.argv[1:7]; IPS = 30
R = np.load(REFN); REF = R['ref'] * .1; NOMS = [str(x) for x in R['os']]; I = {n: i for i, n in enumerate(NOMS)}
M, _ = paquet.lire(CORPS); OS = M['os']; PAR = [o['p'] for o in OS]; TETE = np.array([REF[o['t']].mean(0) for o in OS])
def mul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
conj = lambda q: q * np.array([-1, -1, -1, 1]); nor = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def tourne(q, v): v = np.broadcast_to(v, q.shape[:-1] + (3,)); return mul(mul(q, np.concatenate([v, np.zeros(v.shape[:-1] + (1,))], -1)), conj(q))[..., :3]
def arc(a, b): a, b = nor(np.asarray(a, float)), nor(np.asarray(b, float)); return nor(np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1))
def slerp(a, b, t): b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b); return nor(a * (1 - t) + b * t)
def ax(k, a): q = np.zeros(a.shape + (4,)); q[..., k] = np.sin(a / 2); q[..., 3] = np.cos(a / 2); return q
def lire_bvh(f):
    os_, pile, L = [], [], open(f).read().split('\n'); i = 0
    while not L[i].startswith('MOTION'):
        w = L[i].split()
        if w and w[0] in ('ROOT', 'JOINT'): os_.append([w[1], pile[-1] if pile else -1, None]); pile.append(len(os_) - 1)
        elif w and w[0] == 'End': pile.append(None)
        elif w and w[0] == 'OFFSET' and pile[-1] is not None: os_[pile[-1]][2] = [float(x) / 100 for x in w[1:]]
        elif w and w[0] == '}': pile.pop()
        i += 1
    D = np.array([[float(x) for x in l.split()] for l in L[i + 3:] if l.strip()]); n = len(D); Q, P = np.zeros((len(os_), n, 4)), np.zeros((len(os_), n, 3))
    for k, (nom, p, o) in enumerate(os_):
        e = np.radians(D[:, 3 + 3 * k:6 + 3 * k]); q = mul(mul(ax(1, e[:, 0]), ax(0, e[:, 1])), ax(2, e[:, 2]))
        if p < 0: Q[k] = q; P[k] = D[:, :3] / 100
        else: Q[k] = mul(Q[p], q); P[k] = P[p] + tourne(Q[p], np.array(o))
    return {o[0]: k for k, o in enumerate(os_)}, Q, P, os_
def porter(N, os_, Q):
    """Rotations monde de nos os, à partir des rotations monde de la source (son repos est un T sans rotation)."""
    n = Q.shape[1]; G = np.zeros((len(NOMS), n, 4)); G[..., 3] = 1; r0 = np.zeros((len(os_), 3))
    for k, (_, p, o) in enumerate(os_): r0[k] = (r0[p] if p >= 0 else 0) + np.array(o)
    d = lambda a, b: TETE[I[b]] - TETE[I[a]]; s = lambda a, b: r0[N[b]] - r0[N[a]]; met = lambda b, a, A=np.array([0, 0, 0, 1.]): G.__setitem__(I[b], mul(Q[N[a]], np.tile(A, (n, 1))))
    met('root', 'Hips')
    for b, a, c, t in (('spine05', 'Hips', 'Chest', .7), ('spine04', 'Chest', 'Chest2', .4), ('spine03', 'Chest2', 'Chest3', .3), ('spine02', 'Chest3', 'Chest4', .5), ('spine01', 'Chest4', 'Chest4', 0), ('neck01', 'Neck', 'Neck', 0), ('neck02', 'Neck', 'Head', .5)): G[I[b]] = slerp(Q[N[a]], Q[N[c]], t)
    for b in ('head', 'jaw', 'eye.L', 'eye.R'): met(b, 'Head')
    for b, a in (('.L', 'Left'), ('.R', 'Right')):
        met('clavicle' + b, a + 'Collar'); met('shoulder01' + b, a + 'Collar')
        U, F = arc(d('upperarm01' + b, 'lowerarm01' + b), s(a + 'Shoulder', a + 'Elbow')), arc(d('lowerarm01' + b, 'wrist' + b), s(a + 'Elbow', a + 'Wrist')); met('upperarm01' + b, a + 'Shoulder', U); met('upperarm02' + b, a + 'Shoulder', U); met('lowerarm01' + b, a + 'Elbow', F); G[I['lowerarm02' + b]] = slerp(mul(Q[N[a + 'Elbow']], np.tile(F, (n, 1))), mul(Q[N[a + 'Wrist']], np.tile(F, (n, 1))), .5); met('wrist' + b, a + 'Wrist', F)
        for k, x in enumerate(NOMS):
            if x.startswith(('metacarpal', 'finger')) and x.endswith(b): G[k] = G[I['wrist' + b]]
        C, J = arc(d('upperleg01' + b, 'lowerleg01' + b), s(a + 'Hip', a + 'Knee')), arc(d('lowerleg01' + b, 'foot' + b), s(a + 'Knee', a + 'Ankle')); met('upperleg01' + b, a + 'Hip', C); met('upperleg02' + b, a + 'Hip', C); met('lowerleg01' + b, a + 'Knee', J); met('lowerleg02' + b, a + 'Knee', J)
        p = arc(d('foot' + b, 'toe2-1' + b) * [1, 0, 1], s(a + 'Ankle', a + 'Toe') * [1, 0, 1]); met('foot' + b, a + 'Ankle', p); met('toe2-1' + b, a + 'Toe', p)
    return G
cont = lambda q: np.concatenate([q[:1], q[1:] * np.cumprod(np.where((q[1:] * q[:-1]).sum(-1) < 0, -1., 1.), 0)[..., None]])
def rech(a, u): k = np.minimum(np.floor(u).astype(int), len(a) - 2); f = (u - k).reshape((-1,) + (1,) * (a.ndim - 1)); return a[k] * (1 - f) + a[k + 1] * f
def lisse(x, k): n = np.hanning(2 * k + 1); n /= n.sum(); return np.stack([np.convolve(np.pad(c, k, 'edge'), n, 'valid') for c in x.T], 1)
def local(G): L = G.copy(); [L.__setitem__(b, mul(conj(G[p]), G[b])) for b, p in enumerate(PAR) if p >= 0]; return L
def foulee(f, sens, a, b):
    """sens : direction du pas par rapport au corps, en radians (0 devant, pi derrière, +pi/2 vers la gauche)."""
    N, Q, P, os_ = lire_bvh(f); Q, P = Q[:, a:b], P[:, a:b]; hs = 0.966; h = P[0]; v = np.gradient(lisse(h[:, [0, 2]], 25), axis=0) * 60; av = tourne(Q[0], np.array([0, 0, 1.])); cap = np.arctan2(av[:, 0], av[:, 2]); va = np.arctan2(v[:, 0], v[:, 1]); V = np.hypot(*v.T)
    ec = np.angle(np.exp(1j * (va - cap - sens))); pied = {}
    for s in ('Left', 'Right'):
        p = P[N[s + 'Toe']]; w = np.hypot(*np.gradient(lisse(p[:, [0, 2]], 2), axis=0).T) * 60; bas = p[:, 1] - np.percentile(p[:, 1], 3); q = (w < 0.32 * np.median(V[V > .3])) & (bas < .05); pied[s] = q
    q = pied['Left']; deb = [i for i in range(3, len(q)) if q[i] and not q[i - 1:i].any() and q[i:i + 5].all()]; cy = []
    for i, j in zip(deb, deb[1:]):
        vj = V[i:j]
        if not 25 < j - i < 130 or np.abs(ec[i:j]).mean() > .35 or vj.std() > (.45 if abs(np.sin(sens)) > .5 else .16) * vj.mean() or abs(vj[0] - vj[-1]) > .22 * vj.mean() or vj.mean() < .4 or np.ptp(np.unwrap(va[i:j])) > .7: continue
        cy.append((i, j, V[i:j].mean()))
    vm = np.percentile([c[2] for c in cy], 88); cy = [c for c in cy if abs(c[2] - vm) < .16 * vm]; K = 64; u0 = np.linspace(0, 1, K + 1); poses, meta = [], []
    G = porter(N, os_, Q); 
    for i, j, vi in cy:
        # la salle est petite, les foulées tournent : chacune est redressée dans le repère de sa trajectoire
        t = i + u0 * (j - i); ct = np.unwrap(va[i:j + 1]); x = np.arange(len(ct)); pt = np.polyfit(x, ct, 1); tr = np.polyval(pt, u0 * (j - i)) - sens; r = ax(1, -tr); g = np.stack([rech(cont(G[k]), t) for k in range(len(NOMS))]); g = nor(mul(np.broadcast_to(r, g.shape), g))
        X = rech(h, t); pas = tourne(slerp(r[:-1], r[1:], .5), np.diff(X, axis=0)); H = np.concatenate([np.zeros((1, 3)), np.cumsum(pas, 0)]); d = H[-1] * [1, 0, 1]; H = H - u0[:, None] * d; H[:, 1] += h[i, 1]; H[:, [0, 2]] -= H[:-1, [0, 2]].mean(0); po = {s: np.interp(t, np.arange(len(q)), pied[s]) for s in pied}; poses.append((local(g), H)); meta.append(((j - i) / 60, np.hypot(d[0], d[2]) / (j - i) * 60, po))
    ref = np.stack([p[0] for p in poses]); s0 = np.sign((ref * ref[:1]).sum(-1, keepdims=True)); ref = ref * np.where(s0 == 0, 1, s0); D = np.array([[np.sqrt(((x - y) ** 2).sum(-1).mean()) for y in ref] for x in ref]); med = D.mean(1).argmin(); top = np.argsort(D[med])[:6]
    L = nor(ref[top].mean(0)); H = np.mean([poses[k][1] for k in top], 0); T = float(np.mean([meta[k][0] for k in top])); vit = float(np.mean([meta[k][1] for k in top])); ap = {s: np.mean([meta[k][2][s] for k in top], 0) for s in pied}
    e = mul(conj(L[:, -1:]), L[:, :1]); e = np.where(e[..., 3:] < 0, -e, e); L = nor(mul(L, np.concatenate([e[..., :3] * u0[None, :, None], np.ones(L.shape[:-1] + (1,))], -1))); H = H + (H[0] - H[-1]) * u0[:, None]
    n = max(12, round(T * IPS)) + 1; u = np.linspace(0, K, n); L = np.stack([nor(rech(cont(x), u)) for x in L]); H = rech(H, u); H[-1] = H[0]; L[:, -1] = L[:, 0] * np.where((L[:, 0] * L[:, -2]).sum(-1, keepdims=True) < 0, -1, 1)
    fen = []
    for s in ('Left', 'Right'):
        m = np.concatenate([ap[s][:-1]] * 2) > .5; c = [i for i in range(1, 2 * K) if m[i] and not m[i - 1]]; best = max(((next((j for j in range(i, 2 * K) if not m[j]), 2 * K) - i, i) for i in (c or [0]))); fen.append([round(best[1] % K / K, 3), round(best[0] / K, 3)])
    print(os.path.basename(f), 'sens', round(sens, 2), 'foulées', len(cy), 'durée', round(T, 3), 'vitesse', round(vit, 2), 'appuis', fen, 'écart entre foulées', round(float(D[med][top].mean()), 4)); return L, H / [hs, hs, hs] - [0, 1, 0], T, vit / hs, sens, fen
def repos(f, a, b, d):
    """Attente : le passage le plus calme de la prise, fondu sur lui-même."""
    N, Q, P, os_ = lire_bvh(f); Q, P = Q[:, a:b], P[:, a:b]; G = local(porter(N, os_, Q)); G = np.stack([cont(x) for x in G]); n, fd = int(d * 60), 60; best = (9, 0)
    for i in range(0, G.shape[1] - n - fd, 10): e = np.abs(G[:, i:i + fd] - G[:, i + n:i + n + fd]).mean(); best = min(best, (e, i))
    i = best[1]; k = (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, fd)))[:, None]; L = G[:, i:i + n + 1].copy(); H = P[0, i:i + n + 1].copy(); L[:, :fd] = slerp(G[:, i + n:i + n + fd], G[:, i:i + fd], k); H[:fd] = P[0, i + n:i + n + fd] * (1 - k) + H[:fd] * k; H[:, [0, 2]] -= H[:, [0, 2]].mean(0); av = tourne(Q[0], np.array([0, 0, 1.])).mean(0); r = ax(1, np.array(-np.arctan2(av[0], av[2]))); L[0] = mul(np.broadcast_to(r, L[0].shape), L[0]); H = tourne(np.broadcast_to(r, (len(H), 4)), H); print('attente', best)
    m = int(d * 15) + 1; u = np.linspace(0, n, m); return np.stack([nor(rech(cont(x), u)) for x in L]), rech(H, u) / .966 - [0, 1, 0], d, 0, 0, [[0, 1], [0, 1]]
def lire_accad(f):
    """Même chose pour les fichiers ACCAD : canaux dans un autre ordre, 30 images/s, noms d'os ramenés à ceux de 100STYLE."""
    os_, pile, ch, L = [], [], [], open(f, errors='replace').read().replace('\r', '').split('\n'); i = 0
    while not L[i].startswith('MOTION'):
        w = L[i].split()
        if w and w[0] in ('ROOT', 'JOINT'): os_.append([w[1], pile[-1] if pile else -1, None]); pile.append(len(os_) - 1)
        elif w and w[0] == 'End': pile.append(None)
        elif w and w[0] == 'OFFSET' and pile[-1] is not None: os_[pile[-1]][2] = [float(x) / 100 for x in w[1:]]
        elif w and w[0] == 'CHANNELS': ch.append(w[2:])
        elif w and w[0] == '}': pile.pop()
        i += 1
    ips = 1 / float(L[i + 2].split()[-1]); D = np.array([[float(x) for x in l.split()] for l in L[i + 3:] if l.strip()]); n = len(D); Q, P, c = np.zeros((len(os_), n, 4)), np.zeros((len(os_), n, 3)), 0
    for k, (_, p, o) in enumerate(os_):
        q = ax(0, np.zeros(n))
        for x in ch[k]:
            j = 'XYZ'.index(x[0])
            if 'pos' in x: P[k, :, j] = D[:, c] / 100
            else: q = mul(q, ax(j, np.radians(D[:, c])))
            c += 1
        Q[k] = q if p < 0 else mul(Q[p], q)
        if p >= 0: P[k] = P[p] + tourne(Q[p], np.array(o))
    # les repères d'os de ces fichiers sont quelconques, seules les positions des articulations sont sûres : les rotations sont refaites d'après elles
    J = {o[0]: P[k] for k, o in enumerate(os_)}; bout = lambda a, v: J[a] + tourne(Q[[o[0] for o in os_].index(a)], np.array(v) / 100)
    def rep(x, y, z): m = np.stack([x, y, z], -1); e = np.linalg.eigh(np.stack([np.stack([m[:, 0, 0] - m[:, 1, 1] - m[:, 2, 2], m[:, 1, 0] + m[:, 0, 1], m[:, 2, 0] + m[:, 0, 2], m[:, 2, 1] - m[:, 1, 2]], -1), np.stack([m[:, 1, 0] + m[:, 0, 1], m[:, 1, 1] - m[:, 0, 0] - m[:, 2, 2], m[:, 2, 1] + m[:, 1, 2], m[:, 0, 2] - m[:, 2, 0]], -1), np.stack([m[:, 2, 0] + m[:, 0, 2], m[:, 2, 1] + m[:, 1, 2], m[:, 2, 2] - m[:, 0, 0] - m[:, 1, 1], m[:, 1, 0] - m[:, 0, 1]], -1), np.stack([m[:, 2, 1] - m[:, 1, 2], m[:, 0, 2] - m[:, 2, 0], m[:, 1, 0] - m[:, 0, 1], m[:, 0, 0] + m[:, 1, 1] + m[:, 2, 2]], -1)], -2)); return cont(e[1][:, :, -1])
    orth = lambda v, a: nor(v - a * (v * a).sum(-1, keepdims=True)); xh = nor(J['LeftUpLeg'] - J['RightUpLeg']); mi = (J['LeftUpLeg'] + J['RightUpLeg']) / 2; T = {}
    def tronc(x, y): y = orth(y, x); return rep(x, y, np.cross(x, y))
    # l'inclinaison moyenne dépend de la place des articulations dans le dos : elle est ramenée à celle d'un coureur
    def droit(q, deg): b = np.arcsin(np.clip(-tourne(q, np.array([0, 0, 1.]))[:, 1], -1, 1)).mean(); return mul(q, np.broadcast_to(ax(0, np.array(np.radians(deg) - b)), q.shape))
    T['Hips'] = droit(tronc(xh, J['Spine'] - mi), 7); xe = nor(J['LeftArm'] - J['RightArm']); T['Chest4'] = droit(tronc(xe, J['Neck'] - J['Spine1']), 11); T['Chest3'] = slerp(T['Hips'], T['Chest4'], .75); T['Chest2'] = slerp(T['Hips'], T['Chest4'], .5); T['Chest'] = slerp(T['Hips'], T['Chest4'], .25); T['Neck'] = T['Chest4']; T['Head'] = tronc(nor(xe * .35 + xh * .65), bout('Head', [0, 11, 2]) - J['Neck'])
    al, a2 = np.arctan2(.06, .13), -np.arctan2(1, 6)
    for c, g in (('Left', 1), ('Right', -1)):
        cu, ti = nor(J[c + 'Leg'] - J[c + 'UpLeg']), nor(J[c + 'Foot'] - J[c + 'Leg']); h = np.cross(cu, ti); k = np.linalg.norm(h, axis=-1, keepdims=True); hx = nor(h * np.minimum(k * 2.5, 1) + xh * (1 - np.minimum(k * 2.5, 1)) * .4)   # axe du genou ; jambe tendue, celui du bassin
        for b, v in (('Hip', cu), ('Knee', ti)): x = orth(hx, v); T[c + b] = rep(x, -v, np.cross(x, -v))
        for b, v, r in (('Ankle', nor(J[c + 'ToeBase'] - J[c + 'Foot']), al), ('Toe', nor(bout(c + 'ToeBase', [0, 1, 6]) - J[c + 'ToeBase']), a2)): x = orth(hx, v); m = np.cross(v, x); T[c + b] = rep(x, np.cos(r) * m - np.sin(r) * v, np.sin(r) * m + np.cos(r) * v)
        br, av = nor(J[c + 'ForeArm'] - J[c + 'Arm']), nor(J[c + 'Hand'] - J[c + 'ForeArm']); hy = nor(np.cross(br, av)) * -g
        for b, v in (('Shoulder', br), ('Elbow', av)): y = orth(hy, v); T[c + b] = rep(v * g, y, np.cross(v * g, y))
        T[c + 'Wrist'] = T[c + 'Elbow']; T[c + 'Collar'] = T['Chest4']
    pos = {'Hips': J['Hips'], 'LeftToe': J['LeftToeBase'], 'RightToe': J['RightToeBase']}; NM = list(T); N = {x: k for k, x in enumerate(NM)}; pere = {'Shoulder': None, 'Elbow': 'Shoulder', 'Wrist': 'Elbow', 'Hip': None, 'Knee': 'Hip', 'Ankle': 'Knee', 'Toe': 'Ankle'}; o2 = [None] * len(NM); lj = lambda a, b: float(np.linalg.norm(J[b] - J[a], axis=-1).mean())
    for x in NM: o2[N[x]] = [x, -1, [0, 0, 0]]
    for c, g in (('Left', 1), ('Right', -1)):
        for b, p, o in (('Elbow', 'Shoulder', [g * .29, 0, 0]), ('Wrist', 'Elbow', [g * .28, 0, 0]), ('Knee', 'Hip', [0, -lj(c + 'UpLeg', c + 'Leg'), 0]), ('Ankle', 'Knee', [0, -lj(c + 'Leg', c + 'Foot'), 0]), ('Toe', 'Ankle', [0, -.06, .13])): o2[N[c + b]] = [c + b, N[c + p], o]
    return N, np.stack([T[x] for x in NM]), pos, o2, ips
def courir(f):
    """Course en ligne droite, à peine deux foulées : elles sont moyennées entre elles et avec leur image dans un miroir, décalée d'une demi-foulée."""
    N, Q, P, os_, ips = lire_accad(f); G = porter(N, os_, Q); n = Q.shape[1]; HH = P['Hips']; d = HH[-1] - HH[0]; r = np.broadcast_to(ax(1, np.array(-np.arctan2(d[0], d[2]))), (len(NOMS), n, 4)); G = local(nor(mul(r, G))); G = np.stack([cont(x) for x in G]); H = tourne(r[0], HH); av = tourne(Q[0], np.array([0, 0, 1.])); print('cap du corps contre trajet', round(float((av @ nor(d * [1, 0, 1])).mean()), 2))
    jb = [I[b + c] for b in ('upperleg01', 'lowerleg01', 'foot', 'upperarm01') for c in ('.L', '.R')]
    def ecart(T): t = np.arange(0, n - 1 - T, .5); return np.mean([(1 - np.abs((rech(G[b], t) * rech(G[b], t + T)).sum(-1))).mean() for b in jb])
    T = min(np.arange(.5 * ips, .95 * ips, .05), key=ecart); v = np.linalg.norm(H[-1, [0, 2]] - H[0, [0, 2]]) / (n - 1) * ips; hs = -(os_[N['LeftKnee']][2][1] + os_[N['LeftAnkle']][2][1]) + .115
    # le pied gauche se pose quand sa pointe, au ras du sol, cesse d'avancer
    def pose(c): p = P[c + 'Toe']; w = np.linalg.norm(np.gradient(p, axis=0), axis=1) * ips; q = (w < .36 * v) & (p[:, 1] < np.percentile(p[:, 1], 3) + .075); return q
    q = pose('Left'); deb = next(i for i in range(1, n) if q[i] and not q[i - 1]); fin = next(i for i in range(deb, n) if not q[i]); K = 64; u0 = np.linspace(0, 1, K + 1)
    def tour(u):
        # une foulée entre et sort de la moyenne en douceur, aux bouts de la prise
        t = [x for x in (deb + (u + k) * T for k in (-2, -1, 0, 1, 2)) if 0 <= x <= n - 1.001] or [min(max(deb + u * T, 0), n - 1.001)]; po = np.array([min(1, min(x, n - 1 - x) / 7) ** 2 + 1e-4 for x in t]); A = [np.stack([rech(G[b], np.array([x]))[0] for b in range(len(NOMS))]) for x in t]
        B = nor(sum(w * np.where((x * A[0]).sum(-1, keepdims=True) < 0, -x, x) for w, x in zip(po, A))); return B, sum(w * (rech(H, np.array([x]))[0] - [H[0, 0] + (H[-1, 0] - H[0, 0]) * x / (n - 1), 0, v * x / ips]) for w, x in zip(po, t)) / po.sum()
    PR = np.array([I[x[:-1] + ('R' if x.endswith('.L') else 'L')] if x.endswith(('.L', '.R')) else I[x] for x in NOMS]); po = [tour(u) for u in u0[:-1]]; L = np.zeros((K, len(NOMS), 4)); h = np.zeros((K, 3))
    for k in range(K): m, hm = po[(k + K // 2) % K]; L[k] = slerp(po[k][0], m[PR] * [1, -1, -1, 1], .5); h[k] = (po[k][1] + hm * [-1, 1, 1]) / 2
    # deux foulées seulement : le bruit restant est lissé sans déplacer la boucle
    z = np.array([.06, .24, .4, .24, .06]); L = np.stack([cont(L[:, b]) for b in range(len(NOMS))]); g = np.where((L[:, -1:] * L[:, :1]).sum(-1, keepdims=True) < 0, -1, 1); L = nor(sum(w * np.concatenate([L[:, -4:] * g, L, L[:, :4] * g], 1)[:, 4 + j:4 + j + K] for w, j in zip(z, (-2, -1, 0, 1, 2)))); h = sum(w * np.roll(h, -j, 0) for w, j in zip(z, (-2, -1, 0, 1, 2)))
    L = np.concatenate([L, L[:, :1] * g], 1); h = np.concatenate([h, h[:1]]); h[:, [0, 2]] -= h[:-1, [0, 2]].mean(0); D = T / ips; m = round(D * IPS) + 1; u = np.linspace(0, K, max(18, m)); L = np.stack([nor(rech(cont(x), u)) for x in L]); a = (fin - deb) / T; print(os.path.basename(f), 'durée', round(D, 3), 'vitesse', round(v, 2), 'appui', round(a, 3), 'jambe', round(hs, 3), 'bassin', h[:, 1].min().round(3), h[:, 1].max().round(3)); h = rech(h, u); h[-1] = h[0]
    return L, h / hs - [0, 1, 0], D, v / hs, 0, [[0, round(a, 3)], [.5, round(a, 3)]]
def redresser(L):
    """La personne filmée regardait le sol : nuque dans le prolongement du dos, regard à l'horizon. Le balancement de la foulée est gardé."""
    L = L.copy()
    def bas(b):
        M = L[b]; p = PAR[b]
        while p >= 0: M = mul(L[p], M); p = PAR[p]
        return np.arcsin(np.clip(-tourne(M, np.array([0, 0, 1.]))[:, 1], -1, 1)).mean()
    # en reculant ou de côté, elle regardait aussi par-dessus son épaule : buste et tête reviennent de face, en moyenne
    def monde(b):
        M = L[b]; p = PAR[b]
        while p >= 0: M = mul(L[p], M); p = PAR[p]
        return M
    def tourner(b, k, q): i = I[b]; g = monde(PAR[i]); L[i] = nor(mul(mul(mul(conj(g), np.broadcast_to(q, g.shape)), g), L[i]))
    for b, k in (('spine04', .5), ('spine02', .6), ('neck01', 1), ('neck02', 1), ('head', 1)):
        z = tourne(monde(I[b]), np.array([0, 0, 1.])).mean(0); y = ax(1, np.array(-np.arctan2(z[0], z[2]) * k))
        tourner(b, k, y); x = tourne(monde(I[b]), np.array([1., 0, 0])).mean(0); tourner(b, k, ax(2, np.array(-np.arcsin(np.clip(x[1], -1, 1)) * k)))
    ex = max(0, bas(I['spine02']) - np.radians(8))   # dos : pas plus de 8° vers l'avant en moyenne, réparti sur trois vertèbres
    for b in ('spine05', 'spine04', 'spine03'): L[I[b]] = nor(mul(L[I[b]], np.broadcast_to(ax(0, np.array(-ex / 3)), L[I[b]].shape)))
    for b, but in (('neck01', bas(I['spine01']) * .6 + np.radians(7)), ('neck02', None), ('head', np.radians(4))):
        k = I[b]; but = (bas(PAR[k]) * .5 + np.radians(2)) if but is None else but; L[k] = nor(mul(L[k], np.broadcast_to(ax(0, np.array(but - bas(k))), L[k].shape)))
    return L
B = lambda k: f'{BVH}/100STYLE_Neutral_Neutral_{k}.bvh'; PI = np.pi
JEU = {'pas_av': ('FW', 0, 327, 7445), 'pas_ar': ('BW', PI, 380, 8235), 'pas_g': ('SW', PI / 2, 354, 5730), 'pas_d': ('SW', -PI / 2, 354, 5730), 'trot_av': ('FR', 0, 357, 4227), 'trot_ar': ('BR', PI, 338, 5481), 'trot_g': ('SR', PI / 2, 340, 3066), 'trot_d': ('SR', -PI / 2, 340, 3066)}
COURSES = {'jog_av': 'Male2/Male2_C3_Run.bvh', 'course_av': 'Male1/Male1_C03_Run.bvh'}
if __name__ == '__main__':
    A, T = paquet.lire(ANIMS); clips = [c for c in A['clips'] if c['n'] not in JEU and c['n'] not in COURSES and c['n'] not in ('debout', 'sprint', 'course')]; q, H = T['q'].reshape(-1, len(NOMS), 4), T['h'].reshape(-1, 3); qs = [q[c['o']:c['o'] + c['k']] for c in clips]; hs = [H[c['o']:c['o'] + c['k']] for c in clips]
    for n, x in [*JEU.items(), *COURSES.items(), ('debout', None)]:
        L, h, d, v, sens, fen = foulee(B(x[0]), x[1], x[2], x[3]) if x and n in JEU else courir(f'{ACCAD}/{x}') if x else repos(B('ID'), 655, 1555, 8)
        L = redresser(L)
        L = np.where(L[..., 3:] < 0, -L, L) * [1, -1, -1, 1]; qs.append(np.round(np.moveaxis(L, 0, 1) * 32767).astype(np.int16)); hs.append((h * [-1, 1, 1]).astype(np.float32)); clips.append({'n': n, 'd': round(d, 3), 'k': L.shape[1], 'o': 0, 'boucle': True, 'v': round(v, 3), 's': round(-sens, 3), 'a': fen})
    o = 0
    for c in clips: c['o'] = o; o += c['k']
    paquet.ecrire(SORTIE, {'os': NOMS, 'clips': clips}, {'q': np.concatenate(qs).reshape(-1), 'h': np.concatenate(hs).reshape(-1)}); print(os.path.getsize(SORTIE) / 1e3, 'ko')
