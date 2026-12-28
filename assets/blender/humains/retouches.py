"""Retouches de couleur des pièces : logos et emblèmes effacés, matières repeintes, creux des plis cuits dans la teinte.
Chaque retouche reçoit l'image (T, T, 3) en flottants 0-255, origine en haut, et la rend."""
import numpy as np
from PIL import Image


def bruit(T, e, graine=0): r = np.random.default_rng(graine); return np.asarray(Image.fromarray((r.random((max(2, T // e),) * 2) * 255).astype(np.uint8)).resize((T, T), Image.BICUBIC)).astype(np.float32) / 255
def etoffe(T, c, contraste=.14, graine=0):
    """Teinte vivante : grandes zones délavées, grain moyen, fil."""
    n = bruit(T, 160, graine) * .45 + bruit(T, 40, graine + 1) * .3 + bruit(T, 2, graine + 2) * .25; return np.array(c, np.float32) * (1 - contraste / 2 + contraste * n)[..., None]
def pres(a, c, tol): return np.abs(a - np.array(c, np.float32)).sum(-1) < tol
def rect(a, x0, y0, x1, y1, v):
    """Rectangle en fraction d'image."""
    T = a.shape[0]; s = np.s_[int(y0 * T):int(y1 * T), int(x0 * T):int(x1 * T)]; a[s] = v[s] if isinstance(v, np.ndarray) and v.ndim == 3 else v; return a


def mecano(a):   # badges et écussons couverts, bleu de travail passé
    T = a.shape[0]; b = etoffe(T, (44, 62, 96), .3, 101); L = a.mean(2, keepdims=True); k = np.where(L < 60, .86 + .28 * np.clip(L / 32, 0, 1.4), 1.); return b * k
def pilote(a):   # aucun écusson ni nom : toile sombre, empiècements orange, passepoils clairs
    T = a.shape[0]; g = etoffe(T, (58, 60, 64), .16, 111); o = etoffe(T, (196, 92, 34), .14, 113); orange = (a[..., 0] > 200) & (a[..., 2] < 90) & (a[..., 1] > 90)
    r = np.where(orange[..., None], o, g)
    r = rect(r, .715, .47, 1, 1, o); r = rect(r, 0, .1, .26, .24, g); r = rect(r, .36, .13, .51, .24, g); r = rect(r, .69, .12, .94, .18, g)
    return rect(r, .26, .01, .69, .065, etoffe(T, (26, 26, 28), .1, 115))
def visible(a):   # l'emblème protégé disparaît ; orange de chantier et bandes rétroréfléchissantes
    T = a.shape[0]; o = etoffe(T, (232, 98, 26), .12, 121); g = etoffe(T, (70, 74, 80), .16, 123); r = np.where(((a[..., 0] > 190) & (a[..., 1] < 70))[..., None], o, a)
    r = rect(r, .56, .575, 1, 1, o); r = rect(r, .57, .2, .985, .58, g); r = rect(r, .64, 0, .8, .075, g); return bandes(r, .52, .105, 1, .155)
def bandes(a, x0, y0, x1, y1):   # bande argentée au tissage losangé
    T = a.shape[0]; y, x = np.mgrid[0:T, 0:T] / T * 260; q = np.abs(((x + y) % 4) - 2) + np.abs(((x - y) % 4) - 2); return rect(a, x0, y0, x1, y1, (np.array([188, 192, 194], np.float32) * (.9 + .035 * q)[..., None]).astype(np.float32))
def chantier(a): T = a.shape[0]; return bandes(etoffe(T, (74, 78, 84), .18, 131), .46, .055, .94, .11)
def brousse(a): T = a.shape[0]; L = a.mean(2, keepdims=True); return etoffe(T, (160, 146, 116), .2, 141) * (.9 + .2 * np.clip(L / 45, 0, 1))
def daim(a):
    T = a.shape[0]; s = etoffe(T, (150, 118, 80), .34, 151); q = a.mean(2); r = np.where(((a[..., 0] - a[..., 2]) > 18)[..., None] & (q < 90)[..., None], s, a); return r
def caoutchouc(a):   # une seule matière moulée : plus de fermeture ni de coutures
    T = a.shape[0]; r = etoffe(T, (52, 74, 50), .1, 161); r = rect(r, .68, .05, .84, 1, etoffe(T, (34, 34, 32), .1, 163)); return rect(r, .86, .1, .93, .8, etoffe(T, (44, 58, 42), .1, 165))
def cavalier(a):   # le canard moulé sous la semelle et la pointure s'en vont
    T = a.shape[0]; a = np.where((a.mean(2) > 105)[..., None], a * .42, a); r = np.clip(a * 1.25, 0, 255) * np.array([2.15, 1.42, .95], np.float32); r[:, int(.66 * T):] *= np.array([.34, .40, .5], np.float32); return rect(r, .74, .26, .8, .35, etoffe(T, (52, 50, 48), .1, 171)) if 0 else rect(rect(r, .74, .25, .81, .5, etoffe(T, (54, 48, 42), .1, 171)), .74, .72, .81, .985, etoffe(T, (54, 48, 42), .1, 173))
def tweed_brun(a):   # chevrons brun et fauve, carreau vert mousse ; cuir de la ceinture et laiton de la boucle dans un coin libre
    T = a.shape[0]; i, j = np.indices((T, T)); z = np.where((j // 6) % 2 > 0, j % 6, 5 - j % 6); ch = ((i + z) // 2) % 2 > 0; r = etoffe(T, (142, 112, 78), .2, 201); r[ch] = etoffe(T, (98, 74, 50), .2, 203)[ch]; f = (j % 72 < 2) | (i % 72 < 2); r[f] = r[f] * .55 + np.array([70, 92, 58]) * .45
    r = rect(r, .59, .035, .75, .11, etoffe(T, (74, 44, 26), .2, 205)); r = rect(r, .9, .35, 1, .44, etoffe(T, (92, 50, 26), .24, 207)); return rect(r, .9, .45, 1, .51, etoffe(T, (176, 142, 78), .12, 209))
def caban(a): T = a.shape[0]; r = etoffe(T, (42, 51, 74), .28, 181); s = np.s_[int(.04 * T):int(.2 * T), int(.81 * T):int(.96 * T)]; r[s] = np.array([196, 158, 88]) * (.75 + .25 * a[s].mean(-1, keepdims=True) / max(a[s].mean(), 1)); return r   # drap uni ; boutons de laiton vieilli

def plis(pos, tri, uv, carte, T, force=.5):
    """Creux et arêtes du modèle d'origine, cuits dans la couleur : les plis restent lisibles une fois le maillage allégé."""
    n = len(pos); f = carte[tri]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); d = np.bincount(e[:, 0], minlength=n)
    lisse = lambda q: np.stack([np.bincount(e[:, 0], q[e[:, 1], k], n) for k in range(q.shape[1])], 1) / np.maximum(d, 1)[:, None]
    N = np.zeros((n, 3)); g = np.cross(pos[f[:, 1]] - pos[f[:, 0]], pos[f[:, 2]] - pos[f[:, 0]])
    for k in range(3): np.add.at(N, f[:, k], g)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); c = np.zeros(n); p = pos
    for tour in range(14):
        p = lisse(p)
        if tour in (1, 4, 8): c += ((p - pos) * N).sum(1) / (.012 * (1 + tour * .35))
    g = c[:, None]
    for _ in range(60): g = lisse(g)
    c = c - g[:, 0]   # les grandes formes du corps ne sont pas des plis
    c = lisse(np.clip(c / 3, -1.2, 1.2)[:, None])[:, 0]   # > 0 : creux
    im, po = np.zeros((T, T), np.float32), np.zeros((T, T), np.float32); q = uv[tri] % 1.0001 * [1, 1]; X = q[..., 0] * T; Y = (1 - q[..., 1]) * T; C = c[f]
    for i in range(len(tri)):
        x, y = X[i], Y[i]; x0, x1, y0, y1 = int(x.min()) - 1, int(x.max()) + 2, int(y.min()) - 1, int(y.max()) + 2
        if x1 - x0 > T / 3 or y1 - y0 > T / 3: continue
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, T), min(y1, T); D = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(D) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        gy, gx = np.mgrid[y0:y1, x0:x1] + .5; a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / D; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / D; k = 1 - a - b; m = (a > -.25) & (b > -.25) & (k > -.25)
        im[y0:y1, x0:x1][m] += (a * C[i, 0] + b * C[i, 1] + k * C[i, 2])[m]; po[y0:y1, x0:x1][m] += 1
    im = np.where(po > 0, im / np.maximum(po, 1), 0); return np.clip(1 - np.where(im > 0, im * .75, im * .3) * force, .45, 1.22)[..., None]
