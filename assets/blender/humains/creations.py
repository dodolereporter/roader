"""Pièces modelées pour ROADER : palmes, bob grenouille, long bonnet, casque-aquarium, cône, chapeau melon, chapeau de paille, montre, sacs. Aucun modèle externe.
Usage : python3 creations.py dossier_sortie [id ...] (après habits.py)"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import habits as H, mh, outils, paquet
OUT = sys.argv[1]; SEUL = set(sys.argv[2:]); REF, W, OS, HN = H.REF, H.W, list(H.R['os']), H.BN; NO = len(OS)
g = np.random.default_rng(3); nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
TETE_V = [int(np.argmin(((REF[:mh.NCORPS] - p) ** 2).sum(1))) for p in ([.74, 7.75, .5], [-.74, 7.75, .5], [0, 8.58, .55])]
def paire(k, m): i = np.where(m)[0]; a, b = i[REF[i][:, k].argmin()], i[REF[i][:, k].argmax()]; return [int(a), int(b), float(REF[b][k] - REF[a][k])]
B0 = REF[:mh.NCORPS]; MT = B0[:, 1] > 7.6; ECH_T = [paire(k, MT) for k in range(3)]

class Mod:
    def __init__(s): s.v, s.uv, s.t, s.lie, s.w = [], [], [], [], []; s.n = 0
    def aj(s, v, uv, t, w=None, lie=None):
        v = np.asarray(v, float).reshape(-1, 3); uv = np.asarray(uv, float).reshape(-1, 2); s.v.append(v); s.uv.append(uv); s.t.append(np.asarray(t).reshape(-1, 3) + s.n); s.w.append(w if w is not None else np.full((len(v), 1), -1)); s.lie.append(np.full(len(v), -1 if lie is None else lie)); s.n += len(v)
    def nappe(s, P, U, w=None, lie=None, inv=False):
        """P (m, n, 3) : grille de points, faces vers l'extérieur quand P tourne en sens trigonométrique vu de dessus et monte."""
        m, n = P.shape[:2]; a = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).ravel(); t = np.concatenate([np.stack([a, a + n, a + 1], 1), np.stack([a + 1, a + n, a + n + 1], 1)]); s.aj(P, U, t[:, ::-1] if inv else t, None if w is None else w.reshape(m * n, -1), lie)
def anneaux(prof, n=48, u=(0, 1), bosse=None, carre=2.):
    """prof : liste (cx, cy, cz, rx, rz, v). Superellipse d'exposant `carre`."""
    a = np.linspace(0, 2 * np.pi, n + 1); c, s_ = np.sin(a), np.cos(a); k = 2 / carre; X, Z = np.sign(c) * np.abs(c) ** k, np.sign(s_) * np.abs(s_) ** k; P = np.array([[(p[0] + p[3] * x, p[1], p[2] + p[4] * z) for x, z in zip(X, Z)] for p in prof]); U = np.array([[(u[0] + (u[1] - u[0]) * i / n, p[5]) for i in range(n + 1)] for p in prof])
    if bosse is not None: P = P + bosse(P, a)
    return P, U
def sphere(c, r, n=20, m=12, uv=(0, 0, 1, 1), ech=(1, 1, 1)):
    th = np.linspace(0, np.pi, m + 1); ph = np.linspace(0, 2 * np.pi, n + 1); d = np.stack([np.sin(th)[:, None] * np.sin(ph), -np.cos(th)[:, None] * np.ones(n + 1), np.sin(th)[:, None] * np.cos(ph)], -1); U = np.stack([uv[0] + (uv[2] - uv[0]) * (ph / (2 * np.pi))[None] * np.ones((m + 1, 1)), uv[1] + (uv[3] - uv[1]) * (th / np.pi)[:, None] * np.ones(n + 1)], -1); return np.array(c) + d * r * np.array(ech), U, d
def bruit(T, e, graine=0): r = np.random.default_rng(graine); return np.asarray(Image.fromarray((r.random((max(2, T // e),) * 2) * 255).astype(np.uint8)).resize((T, T), Image.BICUBIC)).astype(np.float32) / 255
def etoffe(T, c, contraste=.16, graine=0): n = bruit(T, 64, graine) * .5 + bruit(T, 16, graine + 1) * .3 + bruit(T, 2, graine + 2) * .2; return np.array(c, float) * (1 - contraste / 2 + contraste * n)[..., None]
def pointille(im, y, T, c, pas=9, ep=2, x0=0, x1=None):
    d = ImageDraw.Draw(im); [d.line([(x, y), (x + pas * .6, y)], fill=c, width=ep) for x in np.arange(x0, x1 or T, pas)]
def relief(L, k): gx = np.roll(L, -1, 1) - np.roll(L, 1, 1); gy = np.roll(L, -1, 0) - np.roll(L, 1, 0); return Image.fromarray(np.stack([127.5 - np.clip(gx * k, -.85, .85) * 127, 127.5 + np.clip(gy * k, -.85, .85) * 127, np.full_like(L, 255)], 2).clip(0, 255).astype(np.uint8))

def ecrire(id, nom, cat, mod, img, haut_, dom, couche, trame, rug, rigide=None, ech=None, os_=None, lods=(.45, .15), **meta):
    p, uv, t = np.concatenate(mod.v), np.concatenate(mod.uv), np.concatenate(mod.t); b = H.proche(p); w = np.zeros((len(p), NO + 8)); i = 0
    # poids : rigide sur un os, ou ceux de la peau la plus proche, ou fournis
    w[:, :NO] = W[b] if os_ is None else 0
    if os_ is not None: w[:, OS.index(os_)] = 1
    for q, v in zip(mod.w, mod.v):
        if q.shape[1] > 1: w[i:i + len(v)] = q
        i += len(v)
    if rigide is not None: bv = np.array(rigide) if np.ndim(rigide) == 2 else np.tile(rigide, (len(p), 1)); bw = np.full((len(p), 3), 1 / 3)
    else: bv = np.stack([b] * 3, 1); bw = np.tile([1., 0, 0], (len(p), 1))
    bd = np.round((p - (REF[bv] * bw[..., None]).sum(1)) * [-1, 1, 1], 3); jo = np.argsort(-w, 1, kind='stable')[:, :4]; jw = np.take_along_axis(w, jo, 1); jw /= jw.sum(1, keepdims=True); jq = np.round(jw * 255).astype(int); jq[:, 0] += 255 - jq.sum(1)
    d = p[t]; ok = np.linalg.norm(np.cross(d[:, 1] - d[:, 0], d[:, 2] - d[:, 0]), axis=1) > 1e-7; t = t[ok]; L = [t] + outils.simplifier(p * .1, uv, t, list(lods), .05); ng = [0, 0, 0]
    if cat == 'chaussures':
        for k in range(3): q = p[L[k]][:, :, 0].mean(1) > 0; ng[k] = int(q.sum()); L[k] = np.concatenate([L[k][q], L[k][~q]])
    A3 = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1).sum() * .01; a, e, c = uv[t[:, 0]], uv[t[:, 1]], uv[t[:, 2]]; A2 = np.abs((e[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (e[:, 1] - a[:, 1])).sum()
    m = {'id': id, 'nom': nom, 'cat': cat, 'couche': couche, 'trame': trame, 'rug': rug, 'ech': ech or [None] * 3, 'ng': ng, 'mpuv': float(np.sqrt(A3 / max(A2, 1e-6))), 'sens': 1, **meta}; coul = np.full((len(p), 3), 128, np.uint8); er = np.zeros(mh.NCORPS, bool)
    if meta.get('cacher') is not None: er[meta['cacher']] = True; del m['cacher']
    if img is not None:
        T = img.width; img.save(f'{OUT}/habits/{id}_c.webp', quality=86, method=6); m.update(dom=[round(x / 255, 3) for x in dom], uni=.7, alpha=False); pt = np.asarray(img.resize((64, 64), Image.BOX)); coul = pt[np.clip(((1 - uv[:, 1] % 1) * 64).astype(int), 0, 63), np.clip((uv[:, 0] % 1 * 64).astype(int), 0, 63)]
        if haut_ is not None: haut_.save(f'{OUT}/habits/{id}_n.webp', quality=86, method=6); m['nor'] = True
    X = np.arange(len(p)).astype(np.uint16)
    paquet.ecrire(f'{OUT}/habits/{id}.bin', m, {'pv': b.astype(np.uint16), 'bv': bv.astype(np.uint16), 'bw': bw.astype(np.float32), 'bd': bd.astype(np.float32), 'carte': X, 'uv': uv.astype(np.float32), 'coul': coul.astype(np.uint8), 'jo': jo.astype(np.uint8), 'jw': jq.astype(np.uint8), 'cache': np.packbits(er, bitorder='little'), **{f'tri{k}': x.astype(np.uint16) for k, x in enumerate(L)}})
    m['tris'] = [len(x) for x in L]; m['src'] = {'paquet': 'roader', 'piece': id, 'auteur': 'ROADER', 'licence': 'création originale', 'url': ''}; print(id, m['tris']); return m
chap = dict(cat='chapeau', couche=6, rigide=TETE_V, ech=ECH_T, os_='head')

def bob_grenouille():
    M = Mod(); T = 1024; CZ = .5
    def b(P, a): n = np.sin(a * 3 + .6) * .045 + np.sin(a * 5 + 2) * .025; k = np.clip((7.88 - P[..., 1]) / .3, 0, 1); q = np.zeros_like(P); q[..., 1] = n * k * 1.4 + .10 * np.cos(a * 2) * k; q[..., 0] = np.sin(a) * np.sin(a * 4) * .012; return q
    cor = [(0, 8.80, CZ, 1e-3, 1e-3, .995), (0, 8.79, CZ, .45, .54, .93), (0, 8.75, CZ, .72, .85, .885), (0, 8.67, CZ, .80, .94, .87), (0, 8.45, CZ, .835, .98, .80), (0, 8.2, CZ, .87, 1.02, .70), (0, 7.98, CZ, .90, 1.06, .61), (0, 7.88, CZ, .92, 1.08, .575), (0, 7.82, CZ, .99, 1.15, .54), (0, 7.74, CZ, 1.10, 1.26, .48), (0, 7.65, CZ, 1.21, 1.37, .41), (0, 7.57, CZ, 1.31, 1.47, .35), (0, 7.545, CZ, 1.325, 1.485, .34), (0, 7.54, CZ, 1.30, 1.46, .335), (0, 7.70, CZ, 1.09, 1.25, .26), (0, 7.82, CZ, .93, 1.09, .2), (0, 8.1, CZ, .85, 1., .1)]
    P, U = anneaux(cor[::-1], 64, (0, .995), b); U[..., 0] *= .7; M.nappe(P, U)
    for s in (1, -1):   # yeux : bourrelet de tissu à l'arrière, globe brillant devant, regard un peu divergent
        c = np.array([s * .40, 8.90, CZ + .48]); P, U, d = sphere(c, .37, 26, 16, (0, .6, .4, .95)); f = nrm(np.array([s * .16, .10, 1])); k = (d @ f)[..., None]; P = np.where(k > .30, P - d * .06 * np.clip((k - .30) * 6, 0, 1), P); M.nappe(P, U)
        P, U, d = sphere(c + f * .035, .345, 26, 18); r = nrm(np.cross([0, 1, 0], f)); h = np.cross(f, r); U = np.stack([.85 + (d @ r) * .13, .15 + (d @ h) * .13], -1); av = (d @ f) > -.2; U[~av] = [.85, .015]; M.nappe(P, U)
    im = etoffe(T, (118, 142, 66), .22, 4); I = Image.fromarray(im.clip(0, 255).astype(np.uint8)); dr = ImageDraw.Draw(I)
    L0 = bruit(T, 90, 8) * .8 + bruit(T, 30, 9) * .4; h = Image.fromarray((np.clip(L0, 0, 1.2) / 1.2 * 200).astype(np.uint8)); dh = ImageDraw.Draw(h)
    for v in (.86, .59, .575, .36, .40, .44, .48, .52, .3, .24): y = (1 - v) * T; pointille(I, y, T, (170, 186, 112), 8, 2, 0, .7 * T); dh.line([(0, y), (T, y)], fill=60, width=4)
    for k in range(4): x = k * .175 * T; dr.line([(x, .13 * T), (x, .425 * T)], fill=(82, 100, 44), width=3); dh.line([(x, .13 * T), (x, .425 * T)], fill=40, width=5)
    cx, cy = .85 * T, .85 * T; dr.rectangle([.71 * T, .7 * T, T, T], fill=(236, 232, 214)); [dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=q) for r, q in ((.150 * T, (228, 222, 196)), (.120 * T, (240, 237, 222)), (.062 * T, (20, 18, 16)))]; dr.ellipse([cx + 14, cy - 40, cx + 32, cy - 22], fill=(250, 250, 250)); dh.rectangle([.71 * T, .7 * T, T, T], fill=128)
    n = relief(np.asarray(h.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255, 5); return ecrire('bob_grenouille', 'Bob grenouille', mod=M, img=I.filter(ImageFilter.GaussianBlur(.5)), haut_=n, dom=(118, 142, 66), trame='toile', rug=.8, ligne=.42, **chap)

def long_bonnet():
    M = Mod(); T = 512; CZ = .48; n = 9; L = 13.; y0 = 8.95; base = [(0, 7.62, CZ, .86, 1.03, .0), (0, 7.60, CZ, .93, 1.10, .015), (0, 7.75, CZ, .955, 1.13, .03), (0, 7.95, CZ, .945, 1.115, .05), (0, 8.02, CZ, .90, 1.07, .058), (0, 8.04, CZ, .855, 1.02, .06), (0, 8.3, CZ, .81, .97, .09), (0, 8.6, CZ, .66, .80, .12), (0, 8.8, CZ, .50, .60, .145)]
    m = 40; s = np.linspace(0, 1, m); tail = [(0, y0 + L * x, CZ, .42 * (1 - x) ** .8 + .10, .48 * (1 - x) ** .8 + .10, .16 + .82 * x) for x in s]; prof = base + tail; cotes = lambda P, a: np.stack([np.sin(a) * np.cos(a * 22) * .018 * np.ones(len(P))[:, None], 0 * P[..., 1], np.cos(a) * np.cos(a * 22) * .018 * np.ones(len(P))[:, None]], -1)
    P, U = anneaux(prof, 44, (0, 1), cotes); w = np.zeros(P.shape[:2] + (NO + 8,)); k = np.clip((P[..., 1] - y0) / L * 8, 0, 7.999); h = P[..., 1] < y0 + .01; i0 = np.floor(k).astype(int)
    for r in range(P.shape[0]):
        for c in range(P.shape[1]):
            if h[r, c]: w[r, c, OS.index('head')] = 1; continue
            x, f = i0[r, c], k[r, c] - i0[r, c]; q = max(0, .5 - f) if f < .5 else 0; a = max(0, f - .5); pr = NO + x - 1 if x else OS.index('head'); w[r, c, pr] += q; w[r, c, NO + x] += 1 - q - a; w[r, c, min(NO + x + 1, NO + 7)] += a
    M.nappe(P, U, w); P, U, d = sphere((0, y0 + L + .25, CZ), .36, 26, 18, (0, .3, .5, .6)); P = P + d * (g.random(P.shape[:2])[..., None] * .12 - .03); P[:, -1] = P[:, 0]; w = np.zeros(P.shape[:2] + (NO + 8,)); w[..., NO + 7] = 1; M.nappe(P, U, w)
    a = etoffe(T, (168, 40, 38), .2, 11); y = np.arange(T) / T; raie = (((1 - y) * 14) % 1 > .5) & ((1 - y) > .16); a[raie] = etoffe(T, (228, 218, 198), .14, 13)[raie]; I = Image.fromarray(a.clip(0, 255).astype(np.uint8)); X = np.arange(T) / T; L_ = .5 + .5 * np.cos(X * 2 * np.pi * 44)[None] * np.ones((T, 1)) * (.7 + .3 * np.abs(np.sin(y * 260))[:, None]); c0 = TETE_V[2]
    ch = [[c0] + [round(float(q), 3) for q in (-(0 - REF[c0][0]), y0 + L * j / 8 - REF[c0][1], CZ - REF[c0][2])] for j in range(9)]
    return ecrire('long_bonnet', 'Très long bonnet', mod=M, img=I, haut_=relief(L_.astype(np.float32), 1.2), dom=(168, 40, 38), trame='laine', rug=.95, ligne=.28, chaine=ch, os='head', lods=(.5, .22), **chap)

def cone():
    M = Mod(); T = 512; CZ = .5; y = 8.02; prof = [(0, y, CZ, .90, 1.0, .02), (0, y + .02, CZ, .93, 1.03, .04)] + [(0, y + .1 + 3.1 * x, CZ, .84 * (1 - x) + .17 * x, .93 * (1 - x) + .17 * x, .08 + .88 * x) for x in np.linspace(0, 1, 14)] + [(0, y + 3.22, CZ, .12, .12, .98), (0, y + 3.1, CZ, .10, .10, .99), (0, y + 2.6, CZ, .1, .1, .999)]
    M.nappe(*anneaux(prof, 40)); pl = [(0, y - .06, CZ, .82, .9, .0), (0, y - .10, CZ, 1.25, 1.32, .0), (0, y - .07, CZ, 1.33, 1.4, .01), (0, y + .06, CZ, 1.33, 1.4, .02), (0, y + .12, CZ, 1.26, 1.33, .03), (0, y + .13, CZ, .8, .88, .05)]; P, U = anneaux(pl, 48, carre=5.); M.nappe(P, U)
    a = etoffe(T, (226, 84, 26), .14, 21); v = 1 - np.arange(T) / T; bl = ((v > .36) & (v < .52)) | ((v > .62) & (v < .74)); a[bl] = etoffe(T, (226, 226, 220), .1, 23)[bl]; ray = bruit(T, 5, 27) > .86; a[ray] *= .78; a[(v < .035)] = (42, 40, 40)
    return ecrire('cone', 'Cône de chantier', mod=M, img=Image.fromarray(a.clip(0, 255).astype(np.uint8)), haut_=None, dom=(226, 84, 26), trame='plastique', rug=.5, ligne=.5, **chap)

def aquarium():
    c = np.array([0, 7.62, .55]); r = 1.62; yb = 6.32; M = Mod(); T = 512; a0 = np.sqrt(r * r - (c[1] - yb) ** 2)
    col = [(0, yb - .16, c[2], a0 - .12, a0 - .12, .02), (0, yb - .18, c[2], a0 + .06, a0 + .06, .04), (0, yb - .1, c[2], a0 + .12, a0 + .12, .08), (0, yb + .06, c[2], a0 + .12, a0 + .12, .14), (0, yb + .1, c[2], a0 + .03, a0 + .03, .16)]; M.nappe(*anneaux(col, 48))
    gr = [(0, yb + .02, c[2], a0 - .02, a0 - .02, .22), (0, yb + .2, c[2], a0 + .10, a0 + .10, .32), (0, yb + .27, c[2], a0 - .02, a0 - .02, .38), (0, yb + .23, c[2], a0 - .16, a0 - .16, .44)]; P, U = anneaux(gr, 60); P[1:, :-1, 1] += g.random((3, 60)) * .07; P[:, -1] = P[:, 0]; M.nappe(P, U)
    for x, z, h in ((1.02, .2, 1.1), (1.1, .65, .7), (.95, 1.1, .85), (-1.05, .35, .95), (-1.0, 1.05, .6)):   # algues
        s = np.linspace(0, 1, 9)
        for q in range(3): px = x + .09 * np.sin(s * 6 + q * 2) + (q - 1) * .07; pz = z + .07 * np.cos(s * 5 + q); l = .06 * (1 - s * .8); P = np.stack([np.stack([px - l, yb + .2 + h * s * (1 - q * .15), pz], 1), np.stack([px + l, yb + .2 + h * s * (1 - q * .15), pz + .03], 1)], 1); M.nappe(P, np.stack([np.stack([s * 0 + .1, .5 + s * .1], 1), np.stack([s * 0 + .2, .5 + s * .1], 1)], 1))
    def poisson(p, e, lac):
        f = np.array([np.sin(lac), 0, np.cos(lac)]); dr = np.array([np.cos(lac), 0, -np.sin(lac)]); s = np.linspace(0, 1, 12); ht = np.sin(np.pi * s ** .75) ** .8 * .16 + .004; P, U = anneaux([(0, 0, 0, 1, 1, .66 + .1 * x) for x in s], 14); a = np.linspace(0, 2 * np.pi, 15)
        P = np.stack([p + f * (.5 - x) * .62 * e + (dr * np.cos(a)[:, None] * h * .55 + np.array([0, 1, 0]) * np.sin(a)[:, None] * h) * e for x, h in zip(s, ht)]); M.nappe(P, U)
        for pts in ([(-.27, 0, 0), (-.55, .2, .05), (-.48, 0, 0), (-.55, -.2, .05)], [(.02, .14, 0), (-.05, .27, 0), (-.2, .2, 0), (-.15, .1, 0)], [(.05, -.1, .05), (-.04, -.22, .1), (-.12, -.16, .08), (-.06, -.09, .05)]):
            V = np.array([p + (f * a_ + np.array([0, 1, 0]) * b_ + dr * c_) * e for a_, b_, c_ in pts]); M.aj(V, [(.5, .72)] * 4, [(0, 1, 2), (0, 2, 3)])
        for s_ in (1, -1): P, U, d = sphere(p + (f * .2 + np.array([0, .03, 0]) + dr * s_ * .055) * e, .026 * e, 8, 6, (.02, .93, .1, .96)); M.nappe(P, U)
    poisson(np.array([1.08, 7.75, .75]), 1., .5); poisson(np.array([-1.12, 7.25, .55]), .8, 2.6); poisson(np.array([-.55, 8.75, .7]), .7, 1.7)
    v = 1 - np.arange(T) / T; a = etoffe(T, (126, 128, 130), .1, 31); q = (v > .2) & (v < .47); a[q] = (np.array([188, 168, 132]) * (.55 + .7 * bruit(T, 7, 33))[..., None])[q]; q = (v > .47) & (v < .63); a[q] = (np.array([52, 112, 48]) * (.7 + .5 * bruit(T, 12, 34))[..., None])[q]; q = (v > .63) & (v < .8); a[q] = (np.array([238, 118, 26]) * (.8 + .35 * bruit(T, 8, 35))[..., None])[q]; a[v > .9] = (12, 12, 12)
    m = ecrire('aquarium', 'Casque-aquarium', mod=M, img=Image.fromarray(a.clip(0, 255).astype(np.uint8)), haut_=None, dom=(126, 128, 130), trame='plastique', rug=.4, ligne=1.3, double=True, **chap)
    G = Mod(); th0 = np.arcsin(np.clip((yb - c[1]) / r, -1, 1)); th = np.linspace(th0, np.pi / 2, 22); G.nappe(*anneaux([(0, c[1] + r * np.sin(x), c[2], max(r * np.cos(x), 1e-3), max(r * np.cos(x), 1e-3), .5) for x in th], 40))
    yo = 7.05; ro = np.sqrt((r - .02) ** 2 - (yo - c[1]) ** 2); G.nappe(*anneaux([(0, yo, c[2], ro, ro, .5), (0, yo, c[2], .98, 1.12, .5)], 40)); ecrire('aquarium_verre', '', mod=G, img=None, haut_=None, dom=None, trame='plastique', rug=.05, verre=True, **chap); return m

def palmes():
    M = Mod(); T = 512; m = (B0[:, 0] > 1.2) & (B0[:, 1] < -6.9); X = 1.93; ay = -8.18
    for s in (1, -1):
        # chausson : tranches le long du pied, puis tige autour de la cheville
        zs = np.array([-.42, -.36, -.2, .1, .5, .9, 1.3, 1.7, 2.05, 2.2]); n = 28; a = np.linspace(0, 2 * np.pi, n + 1); R_ = []
        for z in zs:
            q = m & (np.abs(B0[:, 2] - np.clip(z, -.2, 1.95)) < .17); h = min(B0[q][:, 1].max(), -7.05) if z < .55 else B0[q][:, 1].max(); w = (B0[q][:, 0].max() - B0[q][:, 0].min()) / 2; cx = (B0[q][:, 0].max() + B0[q][:, 0].min()) / 2; e = 1 if -.36 < z < 2.1 else (.55 if -.4 < z < 2.15 else .02)
            y0, y1 = ay - .07, h + .10; R_.append([(cx + (w + .09) * e * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .8, (y0 + y1) / 2 + (y1 - y0) / 2 * (e if e < 1 else 1) * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .75, z) for t in a])
        P = np.array(R_); U = np.stack([np.tile(np.linspace(0, 1, n + 1), (len(zs), 1)) * .45, np.repeat(np.linspace(.02, .4, len(zs))[:, None], n + 1, 1)], -1); P2 = P * [s, 1, 1]; M.nappe(P2, U, inv=s < 0)
        tige = [(1.86 * s, y, z, rx, rz, v) for y, z, rx, rz, v in ((-7.45, .22, .40, .58, .02), (-7.15, .16, .35, .46, .10), (-6.85, .16, .335, .42, .2), (-6.62, .17, .34, .42, .27), (-6.58, .17, .365, .445, .3), (-6.52, .17, .35, .43, .32), (-6.56, .17, .30, .38, .34))]; P, U = anneaux(tige, 28); U[..., 0] *= .45; M.nappe(P, U)
        # voilure : large, nervurée, relevée au bout
        nz, nx = 22, 17; z = np.linspace(0, 1, nz); x = np.linspace(-1, 1, nx); La = np.interp(z, [0, .15, .4, .8, .95, 1], [.42, .56, .82, 1.12, 1.14, 1.0]); Z = .55 + 4.3 * z; bout = np.interp(np.abs(x), [0, .5, 1], [.0, .10, -.12]); Yb = ay + .07 + np.interp(z, [0, .12, .22, .5, 1], [.62, .40, .16, .10, .42])
        nerv = .16 * np.exp(-((np.abs(x) - .93) / .05) ** 2)[None] * np.interp(z, [0, .2, .85, 1], [1, 1, .6, .2])[:, None] + .055 * sum(np.exp(-((x - k) / .05) ** 2) for k in (-.5, 0, .5))[None] * np.interp(z, [0, .25, .8, 1], [0, 1, .6, 0])[:, None]
        for f, inv in ((1, True), (-1, False)):
            P = np.stack([s * (X + .08 * z[:, None] + La[:, None] * x[None]), Yb[:, None] + f * (.028 + nerv), Z[:, None] + bout[None] * z[:, None] ** 4 * 1.6], -1); U = np.stack([.52 + .46 * (x[None] * .5 + .5) * np.ones((nz, 1)), .02 + .95 * z[:, None] * np.ones((1, nx))], -1); M.nappe(P, U, inv=(not inv) if s > 0 else inv)
        for i in (0, -1): P = np.stack([np.stack([s * (X + .08 * z + La * x[i]), Yb + f * (.028 + nerv[:, i]), Z + bout[i] * z ** 4 * 1.6], -1) for f in (1, -1)], 1); M.nappe(P, np.stack([np.stack([z * 0 + .53, z * .9], 1)] * 2, 1), inv=(i == 0) == (s > 0))
        P = np.stack([np.stack([s * (X + .08 + La[-1] * x), Yb[-1] + f * (.028 + nerv[-1]), Z[-1] + bout * 1.6], -1) for f in (1, -1)], 1); M.nappe(P, np.stack([np.stack([x * 0 + .6, x * 0 + .95], 1)] * 2, 1), inv=s < 0)
    a = etoffe(T, (232, 196, 28), .10, 41); u = np.arange(T) / T; v = 1 - u; a[:, u < .5] = etoffe(T, (30, 31, 33), .3, 43)[:, u < .5]; U_ = (u - .52) / .46 * 2 - 1
    for k in (-.93, -.5, 0, .5, .93): a[:, np.abs(np.abs(U_ - k) - .055) < .012] *= .72
    ray = (bruit(T, 4, 47) > .88)[..., None] * (u > .5)[None, :, None]; a = np.where(ray, a * .85, a); sale = (bruit(T, 60, 49)[..., None] > .62) * (u > .5)[None, :, None]; a = np.where(sale, a * [.93, .9, .8], a)
    ped = [int(np.argmin(((B0 - p) ** 2).sum(1))) for p in ([1.9, -8.18, -.2], [1.6, -8.1, 1.5], [2.25, -8.1, 1.3])]; mir = [int(np.argmin(((B0 - B0[i] * [-1, 1, 1]) ** 2).sum(1))) for i in ped]
    cad = np.where((B0[:, 1] < -6.95))[0]; pi = (B0[:, 0] > 1.2) & (B0[:, 1] < -6.9); p = np.concatenate(M.v); lie = np.where(p[:, :1] > 0, ped, mir)
    for q in range(len(M.w)): w = np.zeros((len(M.v[q]), NO + 8)); g_ = M.v[q][:, 0] > 0; w[g_, OS.index('foot.L')] = 1; w[~g_, OS.index('foot.R')] = 1; h = np.clip((M.v[q][:, 1] + 7.3) / .5, 0, 1) * .8; w *= 1 - h[:, None]; w[g_, OS.index('lowerleg02.L')] += h[g_]; w[~g_, OS.index('lowerleg02.R')] += h[~g_]; M.w[q] = w
    return ecrire('palmes', 'Palmes', 'chaussures', M, Image.fromarray(a.clip(0, 255).astype(np.uint8)), None, (232, 196, 28), 5, 'caoutchouc', .42, rigide=lie, ech=[paire(k, pi) for k in range(3)], cacher=cad)

def montre():
    M = Mod(); T = 256; iw, il = OS.index('wrist.L'), OS.index('lowerarm02.L'); C0 = np.array(B0[(W[:mh.NCORPS, il] > .5)].mean(0)); q = W[:mh.NCORPS, OS.index('lowerarm01.L')] > .5; ax = nrm(C0 - B0[q].mean(0)); c = C0 - ax * .02; r = B0[(np.abs((B0 - c) @ ax) < .1) & (np.linalg.norm(B0 - c, axis=1) < .6)]
    e1 = nrm(np.cross(ax, [0, 0, 1.])); e2 = np.cross(ax, e1); an = np.arctan2((r - c) @ e2, (r - c) @ e1); ra = np.linalg.norm(np.stack([(r - c) @ e1, (r - c) @ e2], 1), axis=1); a = np.linspace(-np.pi, np.pi, 41); f = np.array([ra[np.argsort(np.abs(np.angle(np.exp(1j * (an - x)))))[:4]].mean() for x in a]); f[-1] = f[0]
    lar, ep = .085, .035; pr = [(-lar, .004), (-lar, ep), (lar, ep), (lar, .004)]; P = np.array([[c + ax * h + (e1 * np.cos(x) + e2 * np.sin(x)) * (y + d) for x, y in zip(a, f)] for h, d in pr]); U = np.array([[(i / 40, .05 + .3 * k / 3) for i in range(41)] for k in range(4)]); M.nappe(P, U); 
    dos = nrm(B0[(W[:mh.NCORPS, iw] > .5)].mean(0) - c); haut = np.array([.25, .75, -.15]); haut = nrm(haut - ax * (haut @ ax)); k = np.argmin(np.abs(np.angle(np.exp(1j * (a - np.arctan2(haut @ e2, haut @ e1)))))); o = c + haut * (f[k] + .02); s1 = nrm(np.cross(haut, ax)); s2 = ax
    pf = [(.0, .17, .4), (.05, .185, .5), (.085, .175, .58), (.09, .15, .62), (.078, .145, .64), (.078, 1e-3, .99)]; b = np.linspace(0, 2 * np.pi, 29); P = np.array([[o + haut * h + (s1 * np.cos(x) + s2 * np.sin(x)) * r_ for x in b] for h, r_, _ in pf]); U = np.array([[((i / 28), v) if n_ < 4 else (.5 + np.cos(x) * .24 * (n_ == 4), .75 + np.sin(x) * .24 * (n_ == 4)) for i, x in enumerate(b)] for n_, (_, _, v) in enumerate(pf)]); M.nappe(P, U)
    I = Image.fromarray(etoffe(T, (74, 48, 32), .3, 51).clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(I); d.rectangle([0, .36 * T, T, .62 * T], fill=(176, 176, 172)); d.rectangle([0, 0, T, .5 * T], fill=(236, 232, 220)); cx, cy = .5 * T, .25 * T
    for i in range(12): x, y = np.sin(i * np.pi / 6), np.cos(i * np.pi / 6); d.line([(cx + x * 48, cy - y * 48), (cx + x * 57, cy - y * 57)], fill=(20, 20, 20), width=3)
    d.line([(cx, cy), (cx + 26, cy - 16)], fill=(15, 15, 15), width=4); d.line([(cx, cy), (cx - 12, cy - 44)], fill=(15, 15, 15), width=3); d.line([(cx, cy), (cx + 8, cy + 46)], fill=(190, 40, 30), width=1); d.rectangle([0, .51 * T, T, .64 * T], fill=(182, 182, 178))
    return ecrire('montre', 'Montre à aiguilles', 'montre', M, I, None, (74, 48, 32), 4, 'cuir', .5)

def ruban(M, pts, larg, h, v0, n=26, ep=.05):
    """Sangle posée sur le corps en suivant des points de passage."""
    pts = np.array(pts, float); s = np.linspace(0, len(pts) - 1, n); C = np.stack([np.interp(s, range(len(pts)), pts[:, k]) for k in range(3)], 1)
    for _ in range(12): i = H.proche(C); d = ((C - B0[i]) * HN[i]).sum(1); C = C + HN[i] * (h - d)[:, None] * .7; C[1:-1] = C[1:-1] * .4 + (C[:-2] + C[2:]) * .3
    i = H.proche(C); N = nrm(HN[i] + 1e-6); T_ = nrm(np.gradient(C, axis=0)); S = nrm(np.cross(T_, N)); P = np.stack([C - S * larg - N * ep, C - S * larg + N * ep * .3, C + S * larg + N * ep * .3, C + S * larg - N * ep], 0); U = np.array([[(x * 2 % 1 * .4, v0 + .02 * k) for x in np.linspace(0, 1, n)] for k in range(4)]); M.nappe(P, U)
def boite(M, c, r, prof, uv, n=36, carre=4., tan=0.):
    P, U = anneaux([(c[0], c[1] + y, c[2] - y * tan, r[0] * k, r[1] * k, uv[0] + (uv[1] - uv[0]) * v) for y, k, v in prof], n, (0, .98), carre=carre); return P, U
def sac_a_dos():
    M = Mod(); T = 1024; dz = B0[(np.abs(B0[:, 0]) < .7) & (np.abs(B0[:, 1] - 3.6) < .3)][:, 2].min(); c = (0, 3.0, dz - .78)
    pr = [(-1.95, .02, 0), (-1.93, .8, .06), (-1.75, .97, .12), (-1.2, 1.03, .25), (-.3, 1.04, .45), (.6, 1.0, .65), (1.35, .92, .82), (1.7, .72, .92), (1.82, .4, .97), (1.85, .02, 1)]; f = lambda y0, P, a: 0
    P, U = boite(M, c, (1.32, .70), pr, (.02, .6)); P[..., 2] += .05 * np.sin(P[..., 1] * 3) * (np.abs(P[..., 0]) < 1.1); P[..., 0] += .04 * np.sin(P[..., 1] * 5 + 1); M.nappe(P, U)
    P, U = boite(M, (0, 2.15, dz - 1.52), (.95, .22), [(-.8, .02, 0), (-.78, .8, .08), (-.6, 1, .2), (.3, 1, .7), (.5, .93, .88), (.55, .02, 1)], (.62, .8)); M.nappe(P, U); P, U, _ = sphere((0, 5.02, dz - .72), 1., 24, 12, (0, .82, .9, .97), (1.05, .30, .30)); M.nappe(P, U)   # couverture roulée
    for s in (1, -1): ruban(M, [(s * .75, 4.75, dz - .1), (s * .85, 5.35, -.1), (s * .95, 5.3, .6), (s * 1.0, 4.5, 1.2), (s * 1.15, 3.4, 1.1), (s * 1.45, 2.4, .4), (s * 1.0, 1.7, dz)], .17, .16, .9)
    a = etoffe(T, (112, 116, 78), .2, 61); v = 1 - np.arange(T) / T; q = v > .81; a[q] = etoffe(T, (142, 64, 44), .2, 62)[q]; q = v > .885; a[q] = etoffe(T, (74, 56, 40), .2, 63)[q]; I = Image.fromarray(a.clip(0, 255).astype(np.uint8)); h = Image.fromarray((bruit(T, 80, 64) * 170).astype(np.uint8)); dh = ImageDraw.Draw(h)
    for y in (.12, .5, .53, .7, .76): pointille(I, (1 - y) * T, T, (176, 172, 128), 10, 2); dh.line([(0, (1 - y) * T), (T, (1 - y) * T)], fill=30, width=5)
    return ecrire('sac_a_dos', 'Sac à dos et couverture', 'sac', M, I, relief(np.asarray(h.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255, 6), (112, 116, 78), 6, 'toile', .85, lods=(.5, .2))
def banane():
    M = Mod(); T = 512; y = 1.35; q = np.abs(B0[:, 1] - y) < .15; q &= np.abs(B0[:, 0]) < 1.8; zf = B0[q & (np.abs(B0[:, 0]) < .4)][:, 2].max(); a = np.linspace(0, 2 * np.pi, 13); R0 = B0[q]; pts = [(np.sin(x) * 1.5, y + .1 * np.cos(x), .3 + np.cos(x) * 1.2) for x in a]; ruban(M, pts, .11, .16, .9, 48)
    P, U = boite(M, (0, y + .05, zf + .32), (.92, .30), [(-.42, .02, 0), (-.40, .75, .1), (-.25, .97, .25), (.1, 1, .55), (.3, .93, .8), (.4, .7, .92), (.42, .02, 1)], (.02, .8)); P[..., 2] -= np.abs(P[..., 0]) ** 2 * .22; M.nappe(P, U)
    im = etoffe(T, (196, 52, 96), .14, 71); v = 1 - np.arange(T) / T; im[v > .85] = etoffe(T, (34, 34, 38), .2, 72)[v > .85]; im[(v > .60) & (v < .625)] = (30, 30, 32); q = (v > .3) & (v < .4); im[q] = etoffe(T, (52, 176, 178), .1, 73)[q]; I = Image.fromarray(im.clip(0, 255).astype(np.uint8)); return ecrire('banane', 'Sac banane', 'sac', M, I, relief(bruit(T, 50, 74), 2.5), (196, 52, 96), 6, 'nylon', .55, lods=(.5, .2))

def chapeau_melon():
    M = Mod(); T = 512; CZ = .5; th = np.linspace(np.pi / 2, .06, 12)
    cor = [(0, 7.99 + 1.0 * np.sin(x) ** .92, CZ, max(.90 * np.cos(x) ** .62, 1e-3), max(1.05 * np.cos(x) ** .62, 1e-3), .99 - .50 * i / 11) for i, x in enumerate(th)] + [(0, 8.0, CZ, .905, 1.055, .46), (0, 7.965, CZ, .95, 1.10, .43), (0, 7.95, CZ, 1.06, 1.21, .38), (0, 7.96, CZ, 1.17, 1.32, .32), (0, 8.00, CZ, 1.24, 1.39, .28), (0, 8.05, CZ, 1.262, 1.412, .25), (0, 8.075, CZ, 1.245, 1.395, .235), (0, 8.05, CZ, 1.222, 1.372, .22), (0, 7.975, CZ, 1.21, 1.36, .20), (0, 7.925, CZ, 1.12, 1.27, .16), (0, 7.915, CZ, .95, 1.10, .11), (0, 7.93, CZ, .875, 1.02, .08), (0, 8.3, CZ, .84, .98, .01)]
    def b(P, a): k = np.clip((P[..., 0] ** 2 / 1.0 + (P[..., 2] - CZ) ** 2 / 1.35 - .95) / .55, 0, 1); q = np.zeros_like(P); q[..., 1] = k * (.13 * np.sin(a) ** 2 - .05 * np.cos(a) ** 2); return q
    P, U = anneaux(cor[::-1], 64, (0, 1), b); M.nappe(P, U); a = etoffe(T, (52, 47, 44), .16, 81); v = 1 - np.arange(T) / T
    a[(v > .435) & (v < .56)] = etoffe(T, (24, 22, 22), .10, 82)[(v > .435) & (v < .56)]; a[(v > .225) & (v < .262)] = (24, 22, 22); a[v < .1] = etoffe(T, (86, 62, 44), .2, 83)[v < .1]
    L = bruit(T, 40, 84) * .25; L[(v > .435) & (v < .56)] += .35; return ecrire('chapeau_melon', 'Chapeau melon', mod=M, img=Image.fromarray(a.clip(0, 255).astype(np.uint8)), haut_=relief(L.astype(np.float32), 1.6), dom=(52, 47, 44), trame='laine', rug=.85, ligne=.45, **chap)

def chapeau_paille():
    M = Mod(); T = 1024; CZ = .5
    cor = [(0, 8.93, CZ, 1e-3, 1e-3, .999), (0, 8.93, CZ, .35, .42, .95), (0, 8.91, CZ, .60, .72, .90), (0, 8.84, CZ, .74, .88, .86), (0, 8.70, CZ, .80, .95, .82), (0, 8.4, CZ, .85, 1.0, .74), (0, 8.1, CZ, .885, 1.035, .66), (0, 7.98, CZ, .90, 1.05, .62), (0, 7.93, CZ, .96, 1.11, .59), (0, 7.90, CZ, 1.15, 1.30, .53), (0, 7.86, CZ, 1.40, 1.55, .45), (0, 7.79, CZ, 1.65, 1.80, .37), (0, 7.71, CZ, 1.86, 2.01, .30), (0, 7.695, CZ, 1.88, 2.03, .29), (0, 7.68, CZ, 1.86, 2.01, .28), (0, 7.76, CZ, 1.64, 1.79, .20), (0, 7.86, CZ, 1.15, 1.30, .11), (0, 7.89, CZ, .89, 1.04, .06), (0, 8.2, CZ, .85, 1.0, .01)]
    def b(P, a): r = np.sqrt((P[..., 0] / 1.88) ** 2 + ((P[..., 2] - CZ) / 2.03) ** 2); k = np.clip((r - .5) / .5, 0, 1) ** 1.5; q = np.zeros_like(P); q[..., 1] = k * (.10 * np.sin(a * 2 + .5) + .05 * np.sin(a * 5) - .06 * np.cos(a)); return q
    P, U = anneaux(cor[::-1], 72, (0, 1), b); M.nappe(P, U); v = 1 - np.arange(T) / T; u = np.arange(T) / T
    # tresse cousue en spirale : rangs parallèles, brins en chevrons
    rang = v * 58; f = rang % 1; ch = np.abs(((u[None] * 150 + np.where(np.floor(rang)[:, None] % 2 > 0, 1, -1) * f[:, None] * .9) % 1) - .5) * 2; h = np.clip(np.sin(f * np.pi), 0, 1)[:, None] ** .5 * (.55 + .45 * ch); a = np.array([206, 176, 116.])[None, None] * (.52 + .52 * h * (.8 + .4 * bruit(T, 9, 91)))[..., None]
    bd = (v > .63) & (v < .715); a[bd] = etoffe(T, (92, 44, 36), .16, 92)[bd]; h[bd] = .8
    return ecrire('chapeau_paille', 'Chapeau de paille', mod=M, img=Image.fromarray(a.clip(0, 255).astype(np.uint8)), haut_=relief(h.astype(np.float32), 1.3), dom=(190, 160, 104), trame='toile', rug=.9, ligne=.45, **chap)

def tube(M, C, ry, rn, U0, ferme=False, m=8):
    """Fil ou branche : section elliptique le long d'une ligne ; `ry` demi-hauteur, `rn` demi-épaisseur, U0 = (u, v) du centre de la pastille de couleur."""
    C = np.array(C, float); T_ = np.roll(C, -1, 0) - np.roll(C, 1, 0) if ferme else np.gradient(C, axis=0); T_ = nrm(T_); up = np.array([0, 0, 1.]); S = nrm(np.cross(T_, up) + 1e-9); N = nrm(np.cross(S, T_)); b = np.linspace(0, 2 * np.pi, m + 1)
    ry, rn = np.broadcast_to(ry, len(C)), np.broadcast_to(rn, len(C)); P = np.array([[c + s * np.cos(x) * a + k * np.sin(x) * e for x in b] for c, s, k, a, e in zip(C, S, N, ry, rn)])
    if ferme: P = np.concatenate([P, P[:1]])
    U = np.array([[(U0[0] + .03 * i / len(P), U0[1] + .03 * j / m) for j in range(m + 1)] for i in range(len(P))]); M.nappe(P, U)
OEIL = REF[W[:, OS.index('eye.L')] > .5].mean(0)
def lunettes(id, nom, forme, monture, couleur, verre, fil, rug):
    """Monture posée sur le nez : deux cercles galbés, pont, plaquettes, branches passant sur l'oreille. `forme` : angle -> (dx, dy) autour de l'œil."""
    M = Mod(); T = 128; ex, ey = abs(OEIL[0]) + .02, OEIL[1] - .02; zf = lambda x: 1.60 - .34 * np.abs(x) ** 2.1; a = np.linspace(0, 2 * np.pi, 40, endpoint=False); q = np.array([forme(x) for x in a])
    for g_ in (1, -1):
        X, Y = g_ * (ex + q[:, 0]), ey + q[:, 1]; C = np.stack([X, Y, zf(X)], 1); tube(M, C, fil[0], fil[1], (.1, .1), True)
        if verre:  # verre plein, légèrement bombé
            r = np.linspace(0, 1, 4); P = np.array([[(g_ * (ex + d[0] * k), ey + d[1] * k, zf(g_ * (ex + d[0] * k)) + .03 * (1 - k * k)) for d in np.concatenate([q, q[:1]])] for k in r]); U = np.array([[(.6 + .3 * k * np.cos(x), .75 + .2 * k * np.sin(x)) for x in np.append(a, 0)] for k in r]); M.nappe(P, U, inv=g_ < 0); M.nappe(P - [0, 0, .012], U, inv=g_ > 0)
        k = q[:, 0].argmax(); h = np.array([g_ * (ex + q[k, 0]), ey + .10, zf(ex + q[k, 0])]); o = np.array([g_ * .93, 7.50, .42]); L = [h, h + [g_ * .05, .01, -.05], (h * .5 + o * .5) + [g_ * .05, .02, 0], o, o + [-g_ * .01, -.06, -.14], o + [-g_ * .05, -.22, -.24]]; s = np.linspace(0, 5, 22); L = np.stack([np.interp(s, range(6), np.array(L)[:, i]) for i in range(3)], 1)
        for _ in range(3): L[1:-1] = L[1:-1] * .5 + (L[:-2] + L[2:]) * .25
        tube(M, L, np.linspace(fil[0] * 1.15, fil[0] * .9 + .012, 22), fil[1] * .8, (.1, .3)); n = np.array([[g_ * (ex + q[:, 0].min() + .02), ey - .02, zf(.1) - .02], [g_ * .15, ey - .06, 1.50], [g_ * .15, ey - .13, 1.48]]); tube(M, n, .018, .018, (.1, .1))
    b = ex + q[:, 0].min(); x = np.linspace(-b, b, 9); tube(M, np.stack([x, ey + .08 + .05 * (1 - (x / b) ** 2), zf(x) + .02], 1), fil[0], fil[1], (.1, .1))
    if monture == 'aviateur': x = np.linspace(-b - .12, b + .12, 11); tube(M, np.stack([x, ey + .235 + .0 * x, zf(x) + .02], 1), fil[0], fil[1], (.1, .1))
    im = np.zeros((T, T, 3)); im[:] = couleur; v = 1 - np.arange(T) / T; im[v > .5] = verre or couleur
    if verre: im[v > .5] = np.array(verre)[None, None] * (np.linspace(.75, 1.5, (v > .5).sum())[::-1][:, None, None])
    r3 = [int(np.argmin(((B0 - p) ** 2).sum(1))) for p in ([.62, 7.42, 1.1], [-.62, 7.42, 1.1], [0, 7.5, 1.49])]; tp = [int(np.argmin(((B0 - p) ** 2).sum(1))) for p in ([-.82, 7.5, .5], [.82, 7.5, .5], [0, 7.5, 1.49])]
    ech = [[tp[0], tp[1], float(B0[tp[1]][0] - B0[tp[0]][0])], None, [tp[0], tp[2], float(B0[tp[2]][2] - B0[tp[0]][2])]]
    return ecrire(id, nom, 'lunettes', M, Image.fromarray(im.clip(0, 255).astype(np.uint8)), None, couleur, 6, 'plastique', rug, rigide=r3, ech=ech, os_='head', lods=(.5, .2))
def se(a, rx, ry, n): c, s_ = np.cos(a), np.sin(a); return np.sign(c) * abs(c) ** (2 / n) * rx, np.sign(s_) * abs(s_) ** (2 / n) * ry
def lunettes_metal(): return lunettes('lunettes_metal', 'Lunettes à monture fine', lambda a: se(a, .235, .15, 3.6), 'fine', (92, 88, 82), None, (.014, .014), .3)
def lunettes_soleil():
    def f(a): x, y = se(a, .265, .215, 2.5); return x + .035 * (y < 0) * y / .2 * -1, y * (1.12 if y < 0 else .92)
    return lunettes('lunettes_soleil', 'Lunettes d’aviateur', f, 'aviateur', (168, 134, 72), (34, 38, 36), (.016, .016), .16)

def gavroche():
    """Casquette à huit quartiers : grand fond souple, bouton, bandeau et courte visière cousue."""
    M = Mod(); T = 1024; CZ = .48; cor = [(0, 8.86, CZ + .06, 1e-3, 1e-3, .999), (0, 8.86, CZ + .06, .25, .29, .93), (0, 8.83, CZ + .06, .55, .63, .85), (0, 8.76, CZ + .07, .85, .97, .77), (0, 8.63, CZ + .08, 1.08, 1.22, .69), (0, 8.47, CZ + .09, 1.17, 1.32, .61), (0, 8.31, CZ + .09, 1.13, 1.28, .53), (0, 8.18, CZ + .06, 1.02, 1.17, .45), (0, 8.10, CZ + .02, .93, 1.09, .38), (0, 8.05, CZ, .905, 1.06, .33), (0, 7.90, CZ, .90, 1.05, .22), (0, 7.88, CZ, .885, 1.035, .205), (0, 7.93, CZ, .87, 1.02, .19), (0, 8.2, CZ, .85, 1.0, .05)]
    def b(P, a):
        q = np.zeros_like(P); r = np.hypot(P[..., 0], P[..., 2] - CZ); h = P[..., 1]; k = np.clip((h - 8.08) / .25, 0, 1) * np.clip(r / .5, 0, 1); co = np.abs(np.sin(a * 4)) ** .5; pl = np.sin(a * 11 + 1.3) * .5 + np.sin(a * 17 + h * 5) * .5
        g_ = k * (.045 * (co - .75) + .022 * pl); q[..., 0] = P[..., 0] * g_; q[..., 2] = (P[..., 2] - CZ) * g_; q[..., 1] = k * (.03 * pl * np.clip(r, 0, 1) - .10 * np.clip(P[..., 2] - CZ, 0, 2) * np.clip(r, 0, 1) ** 2 + .035 * (co - .75) + .06 * np.sin(a) * 0); return q
    P, U = anneaux(cor[::-1], 96, (0, 2), b); M.nappe(P, U); S, SU, _ = sphere((0, 8.875, CZ + .06), .075, 14, 7, (.02, .9, .1, .97), (1, .55, 1)); M.aj(S, SU, tris(8, 15))
    # visière : croissant bombé, dessus, tranche et dessous
    th = np.linspace(-1.12, 1.12, 29); lg = .50 * np.cos(th / 1.12 * np.pi / 2) ** .55
    def vis(k, dy): return np.array([(np.sin(x) * (.90 + k * l * .62), 7.95 + dy - k * l * .36 - .30 * np.sin(x) ** 2 * (.3 + .4 * k), CZ + np.cos(x) * (1.05 + k * l * 1.12)) for x, l in zip(th, lg)])
    R = [vis(k, .035) for k in (0, .33, .66, .95)] + [vis(1.0, .015), vis(.97, -.02)] + [vis(k, -.03) for k in (.6, .3, 0)]; Pv = np.array(R[::-1]); Uv = np.array([[(.15 + .7 * i / 28, .40 + .28 * j / 8) for i in range(29)] for j in range(9)]); M.nappe(Pv, Uv)
    c1, c2 = np.array([112, 100, 84.]), np.array([70, 62, 54.]); a = etoffe(T, c1, .14, 101); i, j = np.indices((T, T)); ch = ((i + np.where((j // 16) % 2 > 0, j % 16, 16 - j % 16)) // 5) % 2 > 0; a[ch] = etoffe(T, c2, .14, 102)[ch]; f = (j % 128 < 2) | (i % 128 < 2); a[f] = a[f] * .5 + np.array([128, 66, 42]) * .5
    v = 1 - np.arange(T) / T; L = bruit(T, 3, 103) * .25 + ch * .12; cv = np.abs(((np.arange(T) / T) * 4 + .0) % 1 - .5) > .488; z = v > .34; a[np.ix_(z, cv)] *= .55; L[np.ix_(z, cv)] -= .5; a[v < .12] = etoffe(T, (74, 52, 40), .2, 104)[v < .12]
    return ecrire('gavroche', 'Casquette gavroche', mod=M, img=Image.fromarray(a.clip(0, 255).astype(np.uint8)), haut_=relief(L.astype(np.float32), 1.3), dom=(94, 84, 72), trame='laine', rug=.93, ligne=.42, **chap)
def tris(m, n): a = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).ravel(); return np.concatenate([np.stack([a, a + n, a + 1], 1), np.stack([a + 1, a + n, a + n + 1], 1)])

if __name__ == '__main__':
    fc = OUT + '/habits/catalogue.json'; cat = json.load(open(fc))
    for f in (bob_grenouille, long_bonnet, cone, aquarium, palmes, montre, sac_a_dos, banane, chapeau_melon, chapeau_paille, gavroche, lunettes_metal, lunettes_soleil):
        if not SEUL or f.__name__ in SEUL: cat[f.__name__] = f()
    json.dump(cat, open(fc, 'w'), ensure_ascii=False, separators=(',', ':'))
