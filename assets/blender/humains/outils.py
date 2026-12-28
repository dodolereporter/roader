"""Géométrie : sommets par UV, niveaux de détail (meshoptimizer, mêmes sommets), normales, rasterisation en UV."""
import json, os, subprocess, tempfile
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))


def par_uv(faces, faces_uv, vt):
    """Dédouble les sommets aux coutures UV. Renvoie table (sommet uv -> sommet), uv, triangles."""
    ids, carte, uv, tri = {}, [], [], []
    for f, ft in zip(faces, faces_uv):
        q = []
        for a, b in zip(f, ft):
            k = (a, b) if b >= 0 else (a, -1)
            if k not in ids: ids[k] = len(carte); carte.append(a); uv.append(vt[b] if b >= 0 else (0, 0))
            q.append(ids[k])
        for i in range(1, len(q) - 1): tri.append((q[0], q[i], q[i + 1]))
    return np.array(carte, np.int32), np.array(uv, np.float32), np.array(tri, np.int32)


def simplifier(pos, uv, tri, ratios, erreur=0.02, verrou=None):
    """Niveaux de détail : seuls les indices changent, les sommets d'origine sont gardés."""
    d = tempfile.mkdtemp()
    np.asarray(pos, np.float32).tofile(d + '/p'); np.asarray(uv, np.float32).tofile(d + '/u'); np.asarray(tri, np.uint32).tofile(d + '/i')
    r = subprocess.run([os.environ.get('NODE', 'node'), os.path.join(ICI, 'simplifier.mjs'), d, json.dumps(ratios), str(erreur)], capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr)
    return [np.fromfile(f'{d}/o{k}', np.uint32).reshape(-1, 3).astype(np.int32) for k in range(len(ratios))]


def normales(v, tri):
    n = np.zeros_like(v); f = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    for k in range(3): np.add.at(n, tri[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def raster(uv, tri, attr, T):
    """Peint des attributs par sommet dans l'espace UV (v vers le haut -> ligne 0 en haut). Renvoie image, masque."""
    img = np.zeros((T, T, attr.shape[1]), np.float32); m = np.zeros((T, T), bool)
    p = np.stack([uv[:, 0] * T - .5, (1 - uv[:, 1]) * T - .5], 1)
    for a, b, c in tri:
        A, B, C = p[a], p[b], p[c]
        x0, y0 = np.floor(np.minimum(np.minimum(A, B), C)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(A, B), C)).astype(int) + 2
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, T), min(y1, T)
        if x1 <= x0 or y1 <= y0: continue
        d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        u = ((B[1] - C[1]) * (X - C[0]) + (C[0] - B[0]) * (Y - C[1])) / d; v = ((C[1] - A[1]) * (X - C[0]) + (A[0] - C[0]) * (Y - C[1])) / d; w = 1 - u - v
        s = (u >= -.02) & (v >= -.02) & (w >= -.02)
        if not s.any(): continue
        img[Y[s], X[s]] = u[s][:, None] * attr[a] + v[s][:, None] * attr[b] + w[s][:, None] * attr[c]; m[Y[s], X[s]] = True
    return img, m


def dilater(img, m, n):
    """Étend les bords des îlots UV pour éviter les liserés."""
    img = img.copy(); m = m.copy()
    for _ in range(n):
        s = np.zeros_like(img); c = np.zeros(m.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            r = np.roll(np.where(m[..., None], img, 0), (dy, dx), (0, 1)); k = np.roll(m, (dy, dx), (0, 1)); s += r; c += k
        q = (~m) & (c > 0); img[q] = s[q] / c[q][:, None]; m |= q
    return img
