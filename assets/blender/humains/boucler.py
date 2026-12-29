"""Boucle une danse captée à deux : la fin rejoint le début, au même instant pour les deux, pendant un pas de base où les danseurs sont face à face.
boucler.py entrée_a entrée_b sortie_a sortie_b [début] [fin] [fondu], en secondes. Lancer avec python3 -I."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, paquet
fa, fb, sa, sb = sys.argv[1:5]; T0, T1, L = (float(x) for x in (sys.argv[5:8] or (.63, 9.6, .7)))
def poses(m, a):
    k = m['k']; q = a['q'].astype(float) / 32767; A, B = q.reshape(k, -1, 4), q.reshape(-1, k, 4).transpose(1, 0, 2); r = lambda Q: np.abs(np.abs((Q[1:] * Q[:-1]).sum(-1)) - 1).mean(); t = r(A) < r(B); return (A if t else B).copy(), t, a['h'].reshape(k, 3).astype(float)
D = [paquet.lire(f) for f in (fa, fb)]; P = [poses(*x) for x in D]; k = D[0][0]['k']; dt = D[0][0]['d'] / (k - 1); i, j, n = (round(x / dt) for x in (T0, T1, L)); K = j - i + 1; d = (K - 1) * dt
# le couple dérive un peu pendant la danse : on répartit ce chemin sur tout le tour, pour les deux ensemble
M = np.array([-1, 0, -1.]); da, db = (p[2][j] - p[2][i] for p in P); c = (da * [1, 0, 1] + db * M) / 2; print('dérive du couple', c.round(2), 'boucle', round(d, 3), 's')
f = np.arange(n + 1) / n; f = f * f * f * (f * (6 * f - 15) + 10)
def boucle(l, avant=0., apres=float('inf')):
    """Bornes d'une prise dans le tour : après le raccord, et pas au-delà de la fin."""
    return max(avant, l[0] - i * dt), min(apres, l[1] - i * dt)
for (m, a), (Q, t, h), s, out in zip(D, P, (1, -1), (sa, sb)):
    q, g = Q[i:j + 1].copy(), h[i:j + 1].copy(); r = np.arange(K)[:, None] / (K - 1); g -= r * c * [s, 0, s]
    B, G = Q[np.minimum(j + np.arange(n + 1), k - 1)].copy(), h[np.minimum(j + np.arange(n + 1), k - 1)] - (1 + np.arange(n + 1)[:, None] / (K - 1)) * c * [s, 0, s]; B *= np.where((B * q[:n + 1]).sum(-1, keepdims=True) < 0, -1, 1)
    q[:n + 1] = B * (1 - f[:, None, None]) + q[:n + 1] * f[:, None, None]; g[:n + 1] = G * (1 - f[:, None]) + g[:n + 1] * f[:, None]; q /= np.linalg.norm(q, axis=-1, keepdims=True); q[-1] = q[0]; g[-1] = g[0]
    ct = [[*x[:2], *boucle(x[2:4], .55, d - .1), *x[4:]] for x in m['contacts']]; la = [[x[0], *boucle(x[1:3]), x[3]] for x in m.get('lache', []) if x[1] < T1]
    m = {**m, 'd': round(d, 3), 'k': K, 'boucle': True, 'contacts': [[*x[:2], round(x[2], 2), round(x[3], 2), *x[4:]] for x in ct if x[3] > x[2] + .2], 'lache': [[x[0], round(x[1], 2), round(x[2], 2), x[3]] for x in la]}; m.pop('tableaux', None); print(m['contacts'], m['lache'], 'saut du bassin au plus', round(float(np.abs(np.diff(g, axis=0)).max()), 3))
    paquet.ecrire(out, m, {**a, 'q': np.round((q if t else q.transpose(1, 0, 2)) * 32767).astype(np.int16).ravel(), 'h': g.astype(np.float32).ravel()})
