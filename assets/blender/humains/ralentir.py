"""Ralentit les passages trop vifs d'une danse captée, au même instant pour les deux : le geste reste le même, il prend seulement plus de temps.
ralentir.py entrée_a entrée_b sortie_a sortie_b [tour max en degrés par seconde] [articulation max]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, paquet
fa, fb, sa, sb = sys.argv[1:5]; TOUR = float(sys.argv[5]) if len(sys.argv) > 5 else 520.; ART = float(sys.argv[6]) if len(sys.argv) > 6 else 620.
D = [paquet.lire(f) for f in (fa, fb)]; k = D[0][0]['k']; d = D[0][0]['d']; dt = d / (k - 1)
def poses(m, a):
    q = a['q'].astype(float) / 32767; n = len(m['os']); A, B = q.reshape(k, n, 4), q.reshape(n, k, 4).transpose(1, 0, 2)
    r = lambda Q: np.abs(np.abs((Q[1:] * Q[:-1]).sum(-1)) - 1).mean(); t = r(A) < r(B); Q = (A if t else B).copy(); Q /= np.linalg.norm(Q, axis=-1, keepdims=True)
    for i in range(1, k): Q[i] *= np.where((Q[i] * Q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
    return Q, t
P = [poses(m, a) for m, a in D]; vit = lambda Q: np.degrees(2 * np.arccos(np.clip(np.abs((Q[1:] * Q[:-1]).sum(-1)), 0, 1))) / dt
V = [vit(Q) for Q, _ in P]; f = np.ones(k - 1)
for v in V: f = np.maximum(f, np.maximum(v[:, 0] / TOUR, v[:, 1:].max(1) / ART))
for r in 'ab': i = 'ab'.index(r); v = V[i]; b = v.max(0); print(r, 'bassin', round(b[0]), 'à', round(v[:, 0].argmax() * dt, 2), '; pires', [(D[i][0]['os'][j], round(b[j]), round(v[:, j].argmax() * dt, 2)) for j in np.argsort(-b)[:4]])
# maximum glissant puis lissage : on ralentit et on repart sans à-coup
R = 5; g = np.array([f[max(0, i - R):i + R + 1].max() for i in range(k - 1)]); w = np.hanning(2 * R + 3)[1:-1]; f = np.convolve(np.pad(g, R, 'edge'), w / w.sum(), 'valid')
T = np.concatenate([[0], np.cumsum(f * dt)]); K = round(T[-1] / dt) + 1; u = np.linspace(0, T[-1], K); x = np.interp(u, T, np.arange(k)); i = np.minimum(x.astype(int), k - 2); e = x - i
print('durée', d, '->', round(T[-1], 3), 'ralenti max', round(f.max(), 2)); C = lambda t: round(float(np.interp(t, np.arange(k) * dt, T)), 2)
for (m, a), (Q, t), out in zip(D, P, (sa, sb)):
    q = Q[i] * (1 - e)[:, None, None] + Q[i + 1] * e[:, None, None]; q /= np.linalg.norm(q, axis=-1, keepdims=True); h = a['h'].reshape(k, 3); h = h[i] * (1 - e)[:, None] + h[i + 1] * e[:, None]
    m = {**m, 'd': round(float(T[-1]), 3), 'k': K, 'contacts': [[c[0], c[1], C(c[2]), C(c[3]), *c[4:]] for c in m['contacts']]}; m.pop('tableaux')
    paquet.ecrire(out, m, {**a, 'q': np.round((q if t else q.transpose(1, 0, 2)) * 32767).astype(np.int16).ravel(), 'h': h.astype(np.float32).ravel()})
