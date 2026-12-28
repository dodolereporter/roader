"""Reporte les animations CC0 de Quaternius (Universal Animation Library, version gratuite) sur le squelette réduit.
Sortie : anims.bin, quaternions locaux (repos = identité) échantillonnés à 20 images/s. Usage : python3 anims.py dossier_sortie"""
import glob, json, os, sys
import numpy as np
import mh, paquet

OUT = sys.argv[1]; FPS = 20
R = np.load('/home/dorian/.cache/roader-travail/humains/corps_ref.npz'); REF = R['ref'] * .1; NOMS = [str(x) for x in R['os']]
M, _ = paquet.lire(OUT + '/corps.bin'); OS = M['os']; PAR = [o['p'] for o in OS]
TETE = np.array([REF[o['t']].mean(0) for o in OS]); QUEUE = np.array([REF[o['q']].mean(0) for o in OS]); I = {n: i for i, n in enumerate(NOMS)}
f = glob.glob(mh.SOURCES + '/anims/x/*/glTF/*.gltf')[0]; g = json.load(open(f)); B = open(f[:-5] + '.bin', 'rb').read()

def acc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    return np.frombuffer(B, {5126: 'f4', 5123: 'u2', 5121: 'u1', 5122: 'i2'}[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).astype(float)
def mul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
conj = lambda q: q * np.array([-1, -1, -1, 1])
nor = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def tourne(q, v): return mul(mul(q, np.concatenate([v, np.zeros(v.shape[:-1] + (1,))], -1)), conj(q))[..., :3]
def arc(a, b):
    a, b = nor(a), nor(b); return nor(np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1))
def slerp(a, b, t):
    b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b); return nor(a * (1 - t) + b * t)

N = g['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; nid = {n.get('name'): i for i, n in enumerate(N)}
ordre = []
def visite(i):
    ordre.append(i)
    for c in N[i].get('children', []): visite(c)
for r in g['scenes'][0]['nodes']: visite(r)
def mondes(an, t):
    """Rotations et positions monde de chaque nœud aux instants t."""
    n = len(t); q = np.tile(np.array([0, 0, 0, 1.]), (len(N), n, 1)); p = np.zeros((len(N), n, 3)); s = np.ones((len(N), n, 3))
    for i, x in enumerate(N): q[i] = x.get('rotation', [0, 0, 0, 1]); p[i] = x.get('translation', [0, 0, 0]); s[i] = x.get('scale', [1, 1, 1])
    for c in an['channels']:
        sm = an['samplers'][c['sampler']]; T = acc(sm['input'])[:, 0]; V = acc(sm['output']); i = c['target']['node']; k = np.clip(np.searchsorted(T, t, 'right') - 1, 0, len(T) - 2 if len(T) > 1 else 0)
        u = np.clip((t - T[k]) / np.maximum(T[np.minimum(k + 1, len(T) - 1)] - T[k], 1e-6), 0, 1)[:, None]; a, b = V[k], V[np.minimum(k + 1, len(T) - 1)]
        if c['target']['path'] == 'rotation': q[i] = slerp(a, b, u)
        elif c['target']['path'] == 'translation': p[i] = a * (1 - u) + b * u
    Q, P = q.copy(), p.copy()
    for i in ordre:
        if i in par: j = par[i]; Q[i] = mul(Q[j], q[i]); P[i] = P[j] + tourne(Q[j], p[i] * s[j])
    return Q, P
AN = {a['name']: a for a in g['animations']}
Q0, P0 = mondes(AN['A_TPose'], np.array([0.])); Q0, P0 = Q0[:, 0], P0[:, 0]
src = lambda n, s: nid['DEF-' + n + s]
print('hanches', P0[nid['DEF-hips']], 'main G', P0[src('hand', '.L')], 'pied', P0[src('foot', '.L')], 'orteil', P0[src('toe', '.L')])

# os cible -> (os source, alignement repos->T)
CORR = {}
def dirS(a, b): return P0[b] - P0[a]
def lie(n, s, A=None): CORR[I[n]] = (s, np.array([0, 0, 0, 1.]) if A is None else A)
S = {n: nid['DEF-' + n] for n in ('hips', 'spine.001', 'spine.002', 'spine.003', 'neck', 'head')}
MELANGE = {}
lie('root', S['hips'])
for n, a, b, t in (('spine05', 'hips', 'spine.001', .6), ('spine04', 'spine.001', 'spine.002', .2), ('spine03', 'spine.001', 'spine.002', .8), ('spine02', 'spine.002', 'spine.003', .6), ('spine01', 'spine.003', 'spine.003', 0), ('neck01', 'spine.003', 'neck', .6), ('neck02', 'neck', 'head', .4)):
    MELANGE[I[n]] = (S[a], S[b], t)
lie('head', S['head']); lie('jaw', S['head']); lie('eye.L', S['head']); lie('eye.R', S['head'])
for s in ('.L', '.R'):
    d = lambda a, b: TETE[I[b + s]] - TETE[I[a + s]]
    lie('clavicle' + s, src('shoulder', s)); lie('shoulder01' + s, src('shoulder', s))
    ua, fa, ha = src('upper_arm', s), src('forearm', s), src('hand', s); idx, pin, mid = src('f_index.01', s), src('f_pinky.01', s), src('f_middle.01', s)
    A1 = arc(d('upperarm01', 'lowerarm01'), dirS(ua, fa)); A2 = arc(d('lowerarm01', 'wrist'), dirS(fa, ha))
    # main : repère complet (axe vers le majeur, normale de paume)
    def rep(o, i, m, p): x = nor(m - o); n = nor(np.cross(x, i - p)); y = np.cross(n, x); return np.stack([x, y, n], 1)
    Rm = rep(TETE[I['wrist' + s]], TETE[I['finger2-1' + s]], TETE[I['finger3-1' + s]], TETE[I['finger5-1' + s]]); Rs = rep(P0[ha], P0[idx], P0[mid], P0[pin]); X = Rs @ Rm.T
    w = np.sqrt(max(0, 1 + np.trace(X))) / 2; A3 = nor(np.array([X[2, 1] - X[1, 2], X[0, 2] - X[2, 0], X[1, 0] - X[0, 1], 4 * w * w]) )
    tw = mul(A3, conj(A2)); print('roulis main', s, np.degrees(2 * np.arccos(min(1, abs(tw[3])))))
    lie('upperarm01' + s, ua, A1); lie('upperarm02' + s, ua, A1); lie('lowerarm01' + s, fa, slerp(A2, A3, .25)); lie('wrist' + s, ha, A3)
    for k in range(1, 5): lie(f'metacarpal{k}{s}', ha, A3)
    for k, n in enumerate(('thumb', 'f_index', 'f_middle', 'f_ring', 'f_pinky'), 1):
        for j in (1, 2, 3):
            b = f'finger{k}-{j}{s}'; dm = (TETE[I[f'finger{k}-{j+1}{s}']] if j < 3 else QUEUE[I[b]]) - TETE[I[b]]; q = src(f'{n}.0{j}', s)
            ds = dirS(q, src(f'{n}.0{j+1}', s)) if j < 3 else dirS(src(f'{n}.02', s), q); lie(b, q, mul(arc(tourne(A3, dm), ds), A3))
    th, sh, ft = src('thigh', s), src('shin', s), src('foot', s); Lc = arc(d('upperleg01', 'lowerleg01'), dirS(th, sh)); Lj = arc(d('lowerleg01', 'foot'), dirS(sh, ft))
    lie('upperleg01' + s, th, Lc); lie('upperleg02' + s, th, Lc); lie('lowerleg01' + s, sh, Lj); lie('lowerleg02' + s, sh, Lj)
    a, b = d('foot', 'toe2-1') * [1, 0, 1], dirS(ft, src('toe', s)) * [1, 0, 1]; lie('foot' + s, ft, arc(a, b)); lie('toe2-1' + s, src('toe', s), arc(a, b))
hs = P0[nid['DEF-hips']][1]
CLIPS = {'attente': 'Idle_Loop', 'attente_parle': 'Idle_Talking_Loop', 'marche': 'Walk_Loop', 'marche_fiere': 'Walk_Formal_Loop', 'course': 'Jog_Fwd_Loop', 'sprint': 'Sprint_Loop', 'accroupi': 'Crouch_Idle_Loop', 'accroupi_marche': 'Crouch_Fwd_Loop',
         'assis': 'Sitting_Idle_Loop', 'assis_parle': 'Sitting_Talking_Loop', 'conduite': 'Driving_Loop', 'danse': 'Dance_Loop', 'pousse': 'Push_Loop', 'repare': 'Fixing_Kneeling', 'ramasse': 'PickUp_Table', 'choc': 'Hit_Chest', 'saut': 'Jump_Loop', 'reception': 'Jump_Land', 'nage': 'Swim_Idle_Loop', 'nage_avant': 'Swim_Fwd_Loop'}
quats, hips, tab, o = [], [], [], 0
for nom, sn in CLIPS.items():
    an = AN[sn]; D = max(g['accessors'][s['input']]['max'][0] for s in an['samplers']); n = max(2, int(round(D * FPS)) + 1); t = np.linspace(0, D, n)
    Q, P = mondes(an, t); G = np.zeros((len(NOMS), n, 4)); G[:, :, 3] = 1
    dl = lambda s: mul(Q[s], np.tile(conj(Q0[s]), (n, 1)))
    for b, (s, A) in CORR.items(): G[b] = mul(dl(s), np.tile(A, (n, 1)))
    for b, (a, c, k) in MELANGE.items(): G[b] = slerp(dl(a), dl(c), k)
    for s in ('.L', '.R'): G[I['lowerarm02' + s]] = slerp(G[I['lowerarm01' + s]], G[I['wrist' + s]], .5)
    L = G.copy()
    for b, p in enumerate(PAR):
        if p >= 0: L[b] = mul(conj(G[p]), G[b])
    L = np.where(L[:, :, 3:] < 0, -L, L) * np.array([1, -1, -1, 1])       # miroir x : repère du jeu
    h = (P[nid['DEF-hips']] - P0[nid['DEF-hips']]) / hs * [-1, 1, 1]
    quats.append(np.round(np.moveaxis(L, 0, 1) * 32767).astype(np.int16).reshape(-1)); hips.append(h.astype(np.float32).reshape(-1))
    # vitesse au sol : recul du pied en appui
    pf = [P[src('toe', s)] for s in ('.L', '.R')]; bas = np.argmin(np.stack([p[:, 1] for p in pf]), 0); dz = np.array([-(pf[bas[i]][i + 1, 2] - pf[bas[i]][i, 2]) for i in range(n - 1)]) / (D / (n - 1)); v = float(np.median(dz)) / hs
    tab.append({'n': nom, 'd': round(float(D), 3), 'k': n, 'o': o, 'boucle': 'Loop' in sn or sn == 'Fixing_Kneeling', 'v': round(v, 3)}); o += n; print(nom, n, 'vitesse/hanche', round(v, 2), 'hanche y', np.round(h[:, 1].min(), 2))
paquet.ecrire(OUT + '/anims.bin', {'os': NOMS, 'clips': tab}, {'q': np.concatenate(quats), 'h': np.concatenate(hips)}); print(os.path.getsize(OUT + '/anims.bin') / 1e3, 'ko')
