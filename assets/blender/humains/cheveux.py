"""Coiffures et pilosité créées pour ROADER : mèches fines en cartes, poussées depuis la peau, sans aucun modèle repris.
Usage : python3 cheveux.py dossier_sortie [id ...]"""
import json, os, sys
import numpy as np
from PIL import Image
import mh, outils, paquet, zones

OUT = sys.argv[1]; SEUL = set(sys.argv[2:])
R = np.load(__import__('os').environ.get('CORPS_REF', 'corps_ref.npz')); REF, W, OS = R['ref'][:mh.NCORPS], R['W'], list(R['os'])
BT = []
for i, f in enumerate(mh.base()[2]):
    if mh.base()[4][i] == 'body': BT += [(f[0], f[1], f[2]), (f[0], f[2], f[3])]
BT = np.array(BT); BN = outils.normales(REF, BT)
HAUT = np.where((REF[:, 1] > 2.5) & (np.abs(REF[:, 0]) < 2.4))[0]; HP, HN = REF[HAUT], BN[HAUT]; H2 = (HP * HP).sum(1)
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
SOMMET = np.array([0, 8.5, -.35])

# ---------------------------------------------------------------- atlas : 8 colonnes, racine en haut. R opacité, G variation, B profondeur
NC = 8
def atlas(T=1024):
    A = np.zeros((T, T, 3), np.float32); L = T // NC; Y = np.arange(T); t = Y / T; X = np.arange(L)[None]; g = np.random.default_rng(5)
    def colonne(k, n, ep, fx, fin=(.72, 1.), marge=.10, prof=None):
        c = np.zeros((T, L, 3), np.float32)
        for j in range(n):
            x, z = fx(j, n, t); f = g.uniform(*fin); e = ep * g.uniform(.7, 1.25) * np.clip((f - t) / .22, 0, 1) ** .6
            x = np.clip(x, -1 + marge * 2, 1 - marge * 2); cx = (x * .5 + .5) * L; a = np.clip(e[:, None] + .5 - np.abs(X - cx[:, None]), 0, 1) * ((t < f) & (t > g.uniform(0, .07)))[:, None]
            v = g.beta(1.6, 1.8); b = (j / n * .6 + .4) if prof is None else prof(j, n, z); b = np.broadcast_to(b, t.shape)
            r = 1 - .35 * np.clip(np.abs(X - cx[:, None]) / np.maximum(e[:, None], .5), 0, 1) ** 2
            c[..., 1] = c[..., 1] * (1 - a) + v * a; c[..., 2] = c[..., 2] * (1 - a) + (b[:, None] * r) * a; c[..., 0] = np.maximum(c[..., 0], a)
        A[:, k * L:(k + 1) * L] = c
    def droit(serre, amp, fr):
        def f(j, n, t):
            x0 = g.normal(0, .42) if serre else g.uniform(-.85, .85); x1 = x0 * g.uniform(.35, 1.0) + g.normal(0, .1); ph = g.uniform(0, 6.3)
            return x0 + (x1 - x0) * t ** 1.3 + amp * np.sin(t * fr * g.uniform(.85, 1.15) + ph) * t ** .5, None
        return f
    colonne(0, 62, .82, droit(False, .02, 5)); colonne(1, 36, .78, droit(False, .04, 6), (.45, 1.)); colonne(2, 20, .75, droit(True, .06, 7), (.4, 1.)); colonne(3, 44, .8, droit(True, .14, 9), (.55, 1.))
    # boucles : ressorts regroupés, le brin passe devant puis derrière
    def ressort(tours, amp, disp):
        def f(j, n, t):
            m = j % 3; ph = m * 2.1 + g.normal(0, .32); fr = tours * 6.283 * (1 + (m - 1) * .06); a = amp * (1 - .45 * t); return g.normal(0, disp) + (m - 1) * .20 * (1 - t) + a * np.sin(t * fr + ph), np.cos(t * fr + ph)
        return f
    pr = lambda j, n, z: .35 + .32 * (z * .5 + .5) + .33 * j / n
    colonne(4, 24, .85, ressort(2.6, .42, .10), prof=pr); colonne(5, 26, .85, ressort(6., .40, .13), prof=pr)
    # 6 : tresse, 7 : dreadlock ; opaques, sur tube
    u = (np.arange(L) + .5) / L * 2; v = t[:, None] * 13; s = np.abs((u % 1) - .5) * 2; m = (v + s * .55) % 1; brin = np.sin((u % 1) * 60 + v * 9) * .5 + .5
    A[:, 6 * L:7 * L] = np.dstack([np.ones((T, L)), .35 + .3 * brin, np.clip(.25 + .85 * np.sin(m * np.pi) ** .6 * (.8 + .2 * brin), 0, 1)])
    bruit = g.random((T // 4, L // 4)); b = np.asarray(Image.fromarray((bruit * 255).astype(np.uint8)).resize((L, T), Image.BICUBIC)) / 255.; h = np.sin(u * 40 + np.sin(t[:, None] * 60) * 2 + t[:, None] * 90) * .5 + .5
    A[:, 7 * L:] = np.dstack([np.ones((T, L)), .3 + .35 * b, np.clip(.35 + .4 * h * b + .3 * b, 0, 1)])
    # sous l'opacité, étend les couleurs pour éviter les liserés
    for k in range(6):
        c = A[:, k * L:(k + 1) * L]; c[..., 1:] = outils.dilater(c[..., 1:], c[..., 0] > .3, 5); c[..., 1:][c[..., 1] == 0] = .45
    Image.fromarray((A * 255).clip(0, 255).astype(np.uint8)).save(f'{OUT}/cheveux/meches.webp', quality=90, method=6)

# ---------------------------------------------------------------- pousse
def proche(p):
    r = np.zeros(len(p), int)
    for s in range(0, len(p), 512): q = p[s:s + 512]; r[s:s + 512] = np.argmin(H2[None] - 2 * q @ HP.T, 1)
    return r
def ecarter(p, h):
    i = proche(p); d = ((p - HP[i]) * HN[i]).sum(1); return p + HN[i] * np.maximum(0, h - d)[:, None], i
def racines(g, dens, n):
    """n racines à espacement régulier, tirées selon une densité peinte sur la peau."""
    T = BT[(dens(REF)[BT].max(1) > .02)]; a, b, c = REF[T[:, 0]], REF[T[:, 1]], REF[T[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); M = n * 7
    k = g.choice(len(T), M, p=ar / ar.sum()); u, v = g.random(M), g.random(M); s = u + v > 1; u[s], v[s] = 1 - u[s], 1 - v[s]; q = np.stack([1 - u - v, u, v], 1)
    P = a[k] * q[:, :1] + b[k] * q[:, 1:2] + c[k] * q[:, 2:]; N = nrm((BN[T[k]] * q[..., None]).sum(1)); ok = g.random(M) < dens(P); P, N = P[ok], N[ok]
    r = np.sqrt(ar.sum() / max(n, 1)) * .62; g_, pris = {}, []
    for i, p in enumerate(P):
        c0 = tuple((p // r).astype(int)); bon = True
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for j in g_.get((c0[0] + dx, c0[1] + dy, c0[2] + dz), ()):
                        if ((P[j] - p) ** 2).sum() < r * r: bon = False
        if bon: g_.setdefault(c0, []).append(i); pris.append(i)
        if len(pris) >= n: break
    return P[pris], N[pris]
def visage(p): return zones.ss(.75, 1.0, p[:, 2]) * zones.ss(1.0, .8, np.abs(p[:, 0])) * zones.ss(4.2, 4.6, p[:, 1]) * zones.ss(8.12, 7.95, p[:, 1])

def pousser(g, P, N, flux, L, h, seg, levee=.35, poids=.3, suivi=.5, desordre=.12, onde=0., tours=2., frange=False, colle=.8, axe=0.):
    """Courbes de mèches. L longueur par mèche, h hauteur minimale au-dessus de la peau."""
    n = len(P); wp = (np.arange(seg) + 1.) ** (.9 if seg > 6 else .2); wp /= wp.sum(); ds = (L / seg)[:, None]; d = nrm(N * levee + flux(P, N) * (1 - levee) + g.normal(0, desordre, (n, 3))); p = P - N * .01; l = [p]; ph = g.uniform(0, 6.3, n); biais = g.normal(0, desordre, (n, 3))
    e1 = nrm(np.cross(N, g.normal(0, 1, (n, 3)))); e2 = nrm(np.cross(N, e1))
    for s in range(seg):
        ds = (L * wp[s])[:, None]   # pas courts près du crâne, pour en suivre l'arrondi
        Nc = nrm(HN[proche(p)] * .8 + N * .2) if s else N; f = flux(p, Nc); d = nrm(d + f * suivi * (1.2 / seg) * 2 + np.array([0, -1, 0]) * poids * ds * 2.2 + biais * .5)
        if not frange: k = visage(p)[:, None]; d = nrm(d + k * np.stack([np.sign(P[:, 0] - axe + 1e-6 if axe else p[:, 0] + 1e-6) * 1.4, np.zeros(n), -np.full(n, .5)], 1))
        q = p + d * ds; hh = h * min(1, (s + 1) / max(1, seg * .35)); hh = np.maximum(hh, zones.ss(5.85, 5.4, q[:, 1]) * .30); i = proche(q); e = ((q - HP[i]) * HN[i]).sum(1); k = colle * zones.ss(6.2, 6.9, q[:, 1]); q = q + HN[i] * np.where(e < hh, hh - e, (hh * 1.15 - e) * k * (e < 1.2))[:, None]; d = nrm(q - p); p = q; l.append(p)
    for _ in range(1 if seg < 6 else 2):
        for i in range(2, seg): l[i] = l[i] * .5 + (l[i - 1] + l[i + 1]) * .25
    C = np.stack(l, 1)                                                  # n, seg+1, 3
    if onde: t = np.linspace(0, 1, seg + 1)[None, :, None]; a = ph[:, None, None] + t * tours * 6.283; C = C + (e1[:, None] * np.sin(a) + e2[:, None] * np.cos(a)) * onde * np.minimum(1, t * 2.5)
    return C

class Tas:
    def __init__(s): s.p, s.uv, s.t, s.rac, s.car = [], [], [], [], []; s.n = 0
    def cartes(s, g, C, larg, cols, couche, torsion=.35, effile=.55, v1=1.):
        """Rubans : cols = colonnes possibles de l'atlas, couche 0 (dessous, sombre) à 3."""
        n, m, _ = C.shape; T = nrm(np.gradient(C, axis=1)); i = proche(C.reshape(-1, 3)); Nn = HN[i].reshape(n, m, 3); out = nrm(C - np.array([0, 7.5, .25])); Nn = nrm(Nn * .5 + out * .7)
        a = g.normal(0, torsion, n)[:, None, None]; B = nrm(np.cross(T, Nn)); B = nrm(B * np.cos(a) + np.cross(T, B) * np.sin(a)); u = np.linspace(0, 1, m); w = (larg[:, None] * (1 - effile * u ** 2))[..., None] * .5
        V = np.stack([C - B * w, C + B * w], 2).reshape(-1, 3); k = g.choice(cols, n); mi = g.random(n) < .5; x0 = (k + .02) / NC + couche; x1 = (k + .98) / NC + couche; a0, a1 = np.where(mi, x1, x0), np.where(mi, x0, x1); v = 1 - u * v1 * .995 - .002
        U = np.stack([np.stack([np.repeat(a0[:, None], m, 1), np.tile(v, (n, 1))], -1), np.stack([np.repeat(a1[:, None], m, 1), np.tile(v, (n, 1))], -1)], 2).reshape(-1, 2)
        b = s.n + np.arange(n)[:, None] * m * 2 + np.arange(m - 1)[None] * 2; q = np.stack([b, b + 1, b + 3, b, b + 3, b + 2], -1).reshape(n, -1, 3); s.t.append(q.reshape(-1, 3)); s.car.append(np.repeat(np.arange(n) + (s.car[-1].max() + 1 if s.car else 0), q.shape[1])); s.p.append(V); s.uv.append(U); s.rac.append(np.repeat(C[:, 0], m * 2, 0)); s.n += len(V)
    def tubes(s, C, ray, col, couche=2, cotes=6, rep=1.):
        n, m, _ = C.shape; T = nrm(np.gradient(C, axis=1)); X = nrm(np.cross(T, np.array([.31, .1, .94]))); Y = np.cross(T, X); a = np.linspace(0, 2 * np.pi, cotes + 1); u = np.linspace(0, 1, m); r = (ray if ray.ndim == 2 else ray[:, None]) * np.where(u > .93, .45, 1) * (1 - .25 * u)
        V = (C[:, :, None] + (X[:, :, None] * np.cos(a)[None, None, :, None] + Y[:, :, None] * np.sin(a)[None, None, :, None]) * r[..., None, None]); U = np.empty((n, m, cotes + 1, 2)); U[..., 0] = (col + .03 + np.linspace(0, .94, cotes + 1)) / NC + couche; U[..., 1] = (.998 - u * .996 * rep)[None, :, None]
        b = s.n + (np.arange(n)[:, None, None] * m + np.arange(m - 1)[None, :, None]) * (cotes + 1) + np.arange(cotes)[None, None]; c = cotes + 1; q = np.stack([b, b + c, b + 1, b + 1, b + c, b + c + 1], -1).reshape(n, -1, 3)
        s.t.append(q.reshape(-1, 3)); s.car.append(np.repeat(np.arange(n) * 0 - 1, q.shape[1])); s.p.append(V.reshape(-1, 3)); s.uv.append(U.reshape(-1, 2)); s.rac.append(np.repeat(C[:, 0], m * c, 0)); s.n += n * m * c

ECH = {}
def ech():
    if not ECH:
        for k, (a, b) in enumerate([(5399, 11998), (791, 881), (962, 5320)]): ECH[k] = [a, b, float(abs(REF[a][k] - REF[b][k]))]
        # paires de secours si un repère est mal placé sur cet axe
        for k in range(3):
            if ECH[k][2] < .8: t = np.where(REF[:, 1] > 6.6)[0]; a, b = t[REF[t][:, k].argmin()], t[REF[t][:, k].argmax()]; ECH[k] = [int(a), int(b), float(abs(REF[a][k] - REF[b][k]))]
    return [ECH[k] for k in range(3)]

def ecrire(id, nom, cat, tas, coque=None, garde1=.5, garde2=.0):
    p, uv, t, rac, car = (np.concatenate(x) for x in (tas.p, tas.uv, tas.t, tas.rac, tas.car)); f_ = p[:, 2] > .85
    # mèche perdue : tombée sur le front d'une coupe dressée, passée devant la gorge, ou raide au-dessus de l'épaule
    perdu = (f_ & (np.abs(p[:, 0]) < .62) & (p[:, 1] < 7.95)) if id in ('afro', 'crepu') else ((np.abs(p[:, 0]) < .3) & (p[:, 1] < 6.6) & (p[:, 2] > .2)) | ((np.abs(p[:, 0]) > 1.5) & (p[:, 1] > 5.35) & (p[:, 1] < 7) & (id == 'long_lisse')) if cat == 'cheveux' else np.zeros(len(p), bool)
    ok = ~np.isin(car, np.unique(car[(car >= 0) & perdu[t].any(1)])); t, car = t[ok], car[ok]; g = np.random.default_rng(1); nc = car.max() + 1; al = g.random(max(nc, 1) + 1)
    t1 = t[(car < 0) | (al[car] < garde1)]; t2 = t[al[car] < garde2] if garde2 else t[:0]
    if coque is not None:   # calotte pleine, vue de loin seulement
        dens, ep = coque; k = np.where(dens(REF) > .5)[0]; m = -np.ones(len(REF), int); m[k] = np.arange(len(k)) + len(p); T = BT[(m[BT] >= 0).all(1)]; q = REF[k] + BN[k] * ep(REF[k])[:, None]
        t2 = np.concatenate([t2, m[T]]); p = np.concatenate([p, q]); uv = np.concatenate([uv, np.tile([.5 / NC + 2, .5], (len(k), 1))]); rac = np.concatenate([rac, REF[k]])
    if not len(t2): t2 = t1
    a, b = HAUT[proche(rac)], HAUT[proche(p)]; d = np.linalg.norm(p - REF[b], axis=1); w = np.clip(1 - d / 1.2, 0, 1) * .85; w = np.round(w, 2)
    base = REF[a] * (1 - w[:, None]) + REF[b] * w[:, None]; bd = np.round((p - base) * np.array([-1, 1, 1]), 3)
    ww = np.zeros((len(p), len(OS))); ww[:, OS.index('head')] = 1; kb = zones.ss(6.6, 5.2, p[:, 1])[:, None] * .75; ww = ww * (1 - kb) + W[b] * kb if cat == 'cheveux' else W[a].copy()
    jo = np.argsort(-ww, 1)[:, :4]; jw = np.take_along_axis(ww, jo, 1); jw /= jw.sum(1, keepdims=True); jq = np.round(jw * 255).astype(int); jq[:, 0] += 255 - jq.sum(1)
    assert len(p) < 65536, (id, len(p)); n = len(p); vide = np.packbits(np.zeros(mh.NCORPS, bool))
    paquet.ecrire(f'{OUT}/cheveux/{id}.bin', {'id': id, 'nom': nom, 'cat': cat, 'couche': 0, 'trame': 'peau', 'rug': .6, 'ech': ech(), 'ng': [0, 0, 0], 'mpuv': 1}, {'pv': b.astype(np.uint16), 'bv': np.stack([a, b, b], 1).astype(np.uint16), 'bw': np.stack([1 - w, w, w * 0], 1).astype(np.float32), 'bd': bd.astype(np.float32), 'carte': np.arange(n).astype(np.uint16), 'uv': np.round(uv, 4).astype(np.float32),
        'coul': np.full((n, 3), 128, np.uint8), 'jo': jo.astype(np.uint8), 'jw': jq.astype(np.uint8), 'cache': vide, **{f'tri{k}': x[:, [0, 1, 2]].astype(np.uint16) for k, x in enumerate((t, t1, t2))}})
    print(id, len(t), len(t1), len(t2), os.path.getsize(f'{OUT}/cheveux/{id}.bin') // 1024, 'ko')

# ---------------------------------------------------------------- directions de coiffage
tang = lambda d, N: nrm(d - N * (d * N).sum(1, keepdims=True))
def rayon(P, N): return tang(P - SOMMET + np.array([0, -.25, .12]), N)                       # épi au sommet, tout descend
def arriere(P, N): return tang(np.tile([0, -.25, -1.], (len(P), 1)), N)
def avant(P, N): return tang(np.stack([P[:, 0] * .35, -.15 + 0 * P[:, 0], .6 + .5 * (P[:, 1] > 7.9)], 1), N) * (P[:, 1] > 7.85)[:, None] + tang(np.stack([P[:, 0] * 0, -1 + 0 * P[:, 0], -.15 + 0 * P[:, 0]], 1), N) * (P[:, 1] <= 7.85)[:, None]
def raie(x0, rec=-.25):
    def f(P, N):
        s = np.where(P[:, 0] > x0, 1., -1.); h = zones.ss(7.7, 8.2, P[:, 1]); return tang(np.stack([s * (.3 + h), -.75 + .3 * h, np.full(len(P), rec)], 1), N)
    return f
def vers(pt, b=0.): return lambda P, N: tang(np.array(pt) - P + np.array([0, b, 0]), N)
def dresse(P, N): return nrm(N + np.array([0, .5, .15]))

CUIR = lambda recul=0., flou=.09: (lambda p: zones.cuir_chevelu(p, flou, recul))
haut = lambda p, a=7.75, b=7.98: zones.ss(a, b, p[..., 1])
def tete(g, tas, dens, n, flux, L, vol, seg=5, larg=.17, cols=(0, 1), sous=.4, trait=None, var=(.78, 1.12), effile=.55, **k):
    """Deux nappes : dessous plaqué et dense, dessus plus fin et désordonné."""
    if trait: k['axe'] = trait   # devant le visage, chaque mèche s'écarte du côté de la raie où elle est née
    for part, c, cl, h0, h1, la in ((sous, 0, (0,) if max(cols) < 4 else cols, .0, .45, 1.3), ((1 - sous) * .5, 2, cols, .35, .8, 1.), ((1 - sous) * .5, 3, cols, .6, 1., .85)):
        P, N = racines(g, dens, int(n * part)); l = (L(P) if callable(L) else np.full(len(P), L)) * g.uniform(*var, len(P)); v = (vol(P) if callable(vol) else np.full(len(P), vol)); h = .02 + v * g.uniform(h0, h1, len(P)); C = pousser(g, P, N, flux, l, h, seg, **k); tas.cartes(g, C, larg * la * g.uniform(.8, 1.25, len(P)), list(cl), c, torsion=k.get('desordre', .12) * 3, effile=effile)
    if trait is not None:   # raie : racines serrées de part et d'autre, une ligne fine reste visible
        P, N = racines(g, lambda p: dens(p) * np.exp(-((p[..., 0] - trait) / .16) ** 2) * haut(p, 7.7, 7.9), 300); l = (L(P) if callable(L) else np.full(len(P), L)) * g.uniform(.8, 1.05, len(P)); C = pousser(g, P, N, flux, l, .03 + (vol(P) if callable(vol) else vol) * g.uniform(.3, .9, len(P)), seg, **{**k, 'levee': .3}); tas.cartes(g, C, larg * .8 * g.uniform(.8, 1.2, len(P)), list(cols), 2, torsion=.1)
    # lisière : poils fins et courts le long de l'implantation, pour qu'aucune mèche ne commence d'un trait
    P, N = racines(g, lambda p: dens(p) * (1 - zones.cuir_chevelu(p, .05, .16)) * (zones.azimut(p) < 110), 420); l = np.minimum(L(P) if callable(L) else np.full(len(P), L), .55) * g.uniform(.5, 1.05, len(P)); C = pousser(g, P, N, flux, l, g.uniform(.015, .05, len(P)), 4, levee=.2, desordre=.10, poids=.1, axe=trait or 0.); tas.cartes(g, C, np.full(len(P), .075), [1, 2] if max(cols) < 4 else [2, 4], 1, torsion=.2, effile=.7)
    if trait is not None:   # la raie se referme : mèches plaquées qui partent au ras de la ligne, et bord du front doublé, sans quoi la peau se voit à travers
        P, N = racines(g, lambda p: dens(p) * zones.ss(.06, .03, np.abs(p[..., 0] - trait)) * haut(p, 7.55, 7.7), 280); l = np.minimum(L(P) if callable(L) else np.full(len(P), L), 1.1) * g.uniform(.7, 1., len(P)); C = pousser(g, P, N, flux, l, g.uniform(.02, .06, len(P)), 6, **{**k, 'levee': .1, 'desordre': .03}); tas.cartes(g, C, np.full(len(P), .17), list(cols), 1, torsion=.06, effile=.4)
        P, N = racines(g, lambda p: dens(p) * (1 - zones.cuir_chevelu(p, .05, .22)) * (zones.azimut(p) < 100), 320); l = np.minimum(L(P) if callable(L) else np.full(len(P), L), .8) * g.uniform(.7, 1.05, len(P)); C = pousser(g, P, N, flux, l, g.uniform(.02, .06, len(P)), 5, levee=.12, desordre=.05, poids=.2, axe=trait); tas.cartes(g, C, np.full(len(P), .13), list(cols), 1, torsion=.1, effile=.5)
S = {}
def style(nom, rase=.75, ligne=None):
    def d(f): S[f.__name__] = (nom, rase, f); return f
    return d
cq = lambda e, dens=None: (dens or CUIR(), lambda q: np.full(len(q), e))

@style('Rasé de près', 1.)
def ras(g, t): P, N = racines(g, CUIR(), 900); t.cartes(g, pousser(g, P, N, rayon, np.full(len(P), .09), np.full(len(P), .02), 1, levee=.7, colle=0), np.full(len(P), .16), [1, 2], 2); return cq(.03)
@style('Court classique')
def court(g, t): tete(g, t, CUIR(), 2000, avant, lambda P: .24 + .34 * haut(P), lambda P: .035 + .13 * haut(P), 5, .11, levee=.2, desordre=.10); return cq(.11)
@style('Dégradé', .95)
def degrade(g, t):
    d = CUIR(); tete(g, t, lambda p: d(p) * haut(p, 7.72, 7.9), 1200, avant, lambda P: .22 + .42 * haut(P, 7.8, 8.2), lambda P: .03 + .20 * haut(P, 7.8, 8.3), 5, .11, levee=.3, desordre=.10)
    P, N = racines(g, lambda p: d(p) * (1 - haut(p, 7.75, 7.9)), 600); t.cartes(g, pousser(g, P, N, rayon, np.full(len(P), .12), np.full(len(P), .02), 1), np.full(len(P), .15), [1, 2], 1); return cq(.12)
@style('Brosse', .9)
def brosse(g, t): tete(g, t, CUIR(), 2200, dresse, lambda P: .08 + .22 * haut(P, 7.7, 8.1), .02, 2, .09, cols=(1, 2), levee=.85, poids=0, desordre=.08, colle=0); return cq(.14)
@style('Raie sur le côté')
def raie_cote(g, t): tete(g, t, CUIR(), 1450, raie(.45, .05), lambda P: .30 + .85 * haut(P), lambda P: .04 + .15 * haut(P), 7, .12, trait=0.45, levee=.12, desordre=.045); return cq(.13)
@style('Peigné en arrière')
def arriere_plaque(g, t): tete(g, t, CUIR(), 1700, arriere, lambda P: .42 + .9 * haut(P), lambda P: .04 + .13 * haut(P), 7, .12, levee=.15, desordre=.035); return cq(.12)
@style('Dégarni', .35)
def degarni(g, t):
    d = lambda p: CUIR()(p) * (1 - haut(p, 7.72, 7.95)) * (zones.azimut(p) > 55); tete(g, t, d, 900, rayon, .34, .1, 4, .14, levee=.35, desordre=.13); P, N = racines(g, lambda p: CUIR(.4)(p) * haut(p), 110); t.cartes(g, pousser(g, P, N, arriere, np.full(len(P), .5), np.full(len(P), .03), 3), np.full(len(P), .15), [2], 1); return cq(.1, d)
@style('Bouclé')
def boucle(g, t): tete(g, t, CUIR(), 1700, rayon, lambda P: .36 + .34 * haut(P), lambda P: .06 + .24 * haut(P, 7.3, 8.1), 6, .16, cols=(4, 4, 5, 3), levee=.4, poids=.3, desordre=.22, onde=.045, tours=1.5, colle=.6); return cq(.22)
@style('Bouclé long')
def boucle_long(g, t): tete(g, t, CUIR(), 1200, raie(.1, -.3), lambda P: 1.5 + .8 * haut(P), lambda P: .10 + .26 * haut(P, 7., 8.), 9, .22, cols=(4, 4, 5), trait=0.1, levee=.35, poids=.6, desordre=.14, onde=.07, tours=2.5, colle=.6); return cq(.24), .3
@style('Crépu court', .95)
def crepu(g, t): tete(g, t, CUIR(), 2100, dresse, .2, .02, 2, .12, cols=(5,), levee=.8, poids=0, desordre=.35, colle=0); return cq(.15)
@style('Afro', .95)
def afro(g, t): tete(g, t, CUIR(0, .1), 2600, dresse, lambda P: .13 + .37 * haut(P, 6.85, 7.5) + .32 * haut(P, 7.3, 8.2), .02, 3, .24, cols=(5,), levee=.8, poids=0, suivi=.1, desordre=.42, onde=.07, tours=1., colle=0, var=(.86, 1.02), effile=-.25); return cq(.62)
@style('Ondulé mi-long')
def ondule(g, t): tete(g, t, CUIR(), 1200, raie(.35, -.25), lambda P: 1.0 + .75 * haut(P), lambda P: .06 + .17 * haut(P), 8, .15, cols=(3, 0, 1), trait=0.35, levee=.2, poids=.6, desordre=.07, onde=.04, tours=1.6); return cq(.18), .3
@style('Long lisse')
def long_lisse(g, t): tete(g, t, CUIR(), 950, raie(0, -.2), lambda P: 3. + .8 * haut(P), lambda P: .05 + .11 * haut(P), 8, .20, cols=(0, 0, 1), trait=0, levee=.12, poids=.9, desordre=.025); return cq(.13), .35
@style('Long ondulé')
def long_ondule(g, t): tete(g, t, CUIR(), 950, raie(-.4, -.2), lambda P: 2.7 + .8 * haut(P), lambda P: .06 + .19 * haut(P), 9, .21, cols=(3, 3, 0, 1), trait=-0.4, levee=.18, poids=.8, desordre=.06, onde=.05, tours=2.6); return cq(.18), .35
@style('Carré à frange')
def carre(g, t):
    d = CUIR(); av = lambda p: zones.ss(42, 34, zones.azimut(p)) * haut(p, 7.9, 8.05); tete(g, t, lambda p: d(p) * (1 - av(p)), 1250, raie(0, -.05), lambda P: 1.35 + .75 * haut(P), lambda P: .06 + .13 * haut(P), 8, .16, cols=(0, 0, 1), trait=0., levee=.12, poids=.9, desordre=.025)
    P, N = racines(g, lambda p: d(p) * av(p), 190); t.cartes(g, pousser(g, P, N, avant, np.full(len(P), .72) * g.uniform(.9, 1.05, len(P)), g.uniform(.05, .16, len(P)), 6, levee=.4, poids=.5, desordre=.05, frange=True), np.full(len(P), .18), [0, 1], 3); return cq(.2), .35
def attache(pt, h=.09):
    """Point de départ d'une queue : ramené sur le crâne, pour que rien ne flotte derrière la tête."""
    i = proche(np.array([pt], float))[0]; return HP[i] + HN[i] * h, HN[i]
def elastique(t, c, d, R=.115, r=.034):
    a = np.linspace(0, 2 * np.pi, 17); x = nrm(np.cross(d, np.array([1., .2, 0]))); y = np.cross(d, x); t.tubes((c + (x * np.cos(a)[:, None] + y * np.sin(a)[:, None]) * R)[None], np.array([[r] * 17]), 7, 1, 6)
def queue_(g, t, pt, n, L, larg, cols, onde=0., tours=2.):
    pt, no = attache(pt); tete(g, t, CUIR(), 1300, vers(pt), lambda P: np.minimum(np.linalg.norm(P - pt, axis=1) * 1.12, 2.1), .07, 7, .18, cols=(0, 0, 1), levee=.12, poids=0., suivi=1.2, desordre=.03)
    if n:   # les mèches sortent serrées de l'élastique, s'ouvrent, puis se resserrent vers la pointe
        ax = nrm(no * .8 + np.array([0, .1, -.35])); e = g.normal(0, .045, (n, 3)); e -= ax * (e @ ax)[:, None]; P = pt - ax * .16 + e; N = nrm(ax + e * 2.2); C = pousser(g, P, N, lambda p, q: np.tile([0, -1., -.12], (len(p), 1)), g.uniform(.72, 1.05, n) * L, g.uniform(.05, .34, n), 11, colle=0, levee=.95, poids=.55, suivi=.55, desordre=.045, onde=onde, tours=tours); t.cartes(g, C, np.full(n, larg), cols, 3, torsion=1.2); elastique(t, pt + ax * .10, ax)
@style('Queue de cheval')
def queue(g, t): queue_(g, t, (0, 7.95, -.86), 120, 2.6, .24, [0, 1, 3], .04); return cq(.08), .1
@style('Catogan')
def catogan(g, t): queue_(g, t, (0, 7.0, -.62), 70, 1.0, .2, [0, 1, 3], .03); return cq(.08), .1
@style('Chignon')
def chignon(g, t):
    pt = (0, 8.15, -.85); queue_(g, t, pt, 0, 0, 0, 0); pt, no = attache(pt, .20); n = 170; a = nrm(g.normal(0, 1, (n, 3))); b = nrm(np.cross(a, g.normal(0, 1, (n, 3)))); s = np.linspace(0, 2.4, 7)[None, :, None]; C = pt + (a[:, None] * np.cos(s) + b[:, None] * np.sin(s)) * g.uniform(.26, .34, n)[:, None, None]; t.cartes(g, C, np.full(n, .17), [0, 3], 2, torsion=.2, effile=.2); return cq(.08), .15
@style('Deux tresses')
def tresses(g, t):
    d = CUIR()
    for s in (1, -1):
        pt = ecarter(np.array([[s * .80, 6.98, .02]]), .06)[0][0]; tete(g, t, lambda p, s=s: d(p) * (p[..., 0] * s > -.01), 760, vers(pt), lambda P: np.linalg.norm(P - pt, axis=1) * 1.12, .06, 8, .16, cols=(0, 0, 1), levee=.1, poids=0, suivi=1.2, desordre=.02, trait=0.)
        C = pousser(g, pt[None], np.array([[s, 0, .1]]), lambda p, n, s=s: np.tile([s * .05, -1, .30], (len(p), 1)), np.array([2.7]), np.array([.17]), 16, levee=.05, poids=.6, desordre=0)[0]
        u = np.linspace(0, 15, 66); C = np.stack([np.interp(u, range(1, 17), C[1:, k]) if 0 else np.interp(u, np.arange(17) * 15 / 16, C[:, k]) for k in range(3)], 1)
        C[0] = pt
        for _ in range(4): C = ecarter(C, .17 + .24 * zones.ss(6.3, 5.7, C[:, 1:2])[:, 0])[0]; C[2:-1] = C[2:-1] * .5 + (C[1:-2] + C[3:]) * .25   # par-dessus le vêtement
        t.tubes(C[None], np.array([[.155 * (.80 + .32 * np.abs(np.sin(x / 65 * 13 * np.pi))) * (1 - .35 * x / 65) for x in range(66)]]), 6, 3, 8)
    return cq(.08), .1
@style('Dreadlocks', .95)
def dreads(g, t):
    P, N = racines(g, CUIR(), 120); C = pousser(g, P, N, raie(.0, -.4), 1.7 + .9 * haut(P) * g.uniform(.8, 1.1, len(P)), .06 + .16 * haut(P) * g.random(len(P)), 12, levee=.08, poids=.9, suivi=.9, desordre=.05, onde=.03, tours=1.5, colle=.75); t.tubes(C, g.uniform(.05, .075, len(P)), 7, 2, 6); return cq(.16)
@style('Dreadlocks courtes', .95)
def dreads_courtes(g, t):
    P, N = racines(g, CUIR(), 190); C = pousser(g, P, N, rayon, g.uniform(.55, .85, len(P)), .05 + .25 * haut(P) * g.random(len(P)), 6, levee=.6, poids=.4, desordre=.3, onde=.03, colle=.3); t.tubes(C, g.uniform(.045, .065, len(P)), 7, 2, 6); return cq(.25)
@style('Crête', .8)
def crete(g, t):
    d = CUIR(); P, N = racines(g, lambda p: d(p) * (np.abs(p[..., 0]) < .22) * haut(p, 7.2, 7.4), 420); C = pousser(g, P, N, lambda p, q: nrm(q + np.array([0, .4, -.35]) - np.array([1., 0, 0]) * p[:, :1] * 1.5), g.uniform(.8, 1.05, len(P)), np.full(len(P), .02), 5, colle=0, levee=.9, poids=0, desordre=.08); t.cartes(g, C, np.full(len(P), .19), [0, 1], 3, torsion=1.4)
    P, N = racines(g, lambda p: d(p) * (np.abs(p[..., 0]) >= .22), 700); t.cartes(g, pousser(g, P, N, rayon, np.full(len(P), .1), np.full(len(P), .02), 1), np.full(len(P), .15), [1, 2], 1); return cq(.05)

# ---------------------------------------------------------------- pilosité
B = {}
def poil(nom):
    def d(f): B[f.__name__] = (nom, f); return f
    return d
def bas(P, N): return tang(np.stack([P[:, 0] * .35, np.full(len(P), -1.), np.full(len(P), .25)], 1), N)
def cotes(c=-.45): return lambda P, N: tang(np.stack([np.sign(P[:, 0] + g0(P)) * 1., np.full(len(P), c) - np.abs(P[:, 0]) * 1.2, np.zeros(len(P))], 1), N)
g0 = lambda P: np.sin(P[:, 1] * 900) * .03
def barbe_(g, t, dens, n, L, ep, larg=.10, seg=3, cols=(1, 2, 2), des=.09, fl=bas, effile=.8):
    P, N = racines(g, dens, n); l = (L(P) if callable(L) else np.full(len(P), L)) * g.uniform(.7, 1.15, len(P))
    for c, (a, b) in enumerate(((0, .5), (.5, 1.))): k = (np.arange(len(P)) % 2) == c; t.cartes(g, pousser(g, P[k], N[k], fl, l[k], .015 + ep * g.uniform(a, b, k.sum()), seg, levee=.4, poids=.2, desordre=des, frange=True), larg * g.uniform(.8, 1.2, k.sum()), list(cols), 1 + c * 2, torsion=.4, effile=effile)
MOU = lambda p: zones.moustache(p, .045) * (p[..., 1] > 6.93)
menton = lambda p: zones.barbe(p) * zones.ss(.62, .5, np.abs(p[..., 0])) * zones.ss(.9, 1.1, p[..., 2])
def mous_(g, t, n=1100, L=.17, ep=.018, fl=None, des=.05): barbe_(g, t, MOU, n, L, ep, .030, 4, (2, 2, 1), des, fl or cotes(-1.7), .9)
@poil('Moustache')
def moustache(g, t): mous_(g, t)
@poil('Moustache fine')
def moustache_fine(g, t): mous_(g, t, 520, .09, .012)
@poil('Moustache en guidon')
def guidon(g, t):
    mous_(g, t, 800, .16, .024, cotes(-.3))
    for s in (1, -1): n = 46; u = np.linspace(0, 1, 7)[None, :, None]; a = np.array([s * .22, 6.96, 1.52]) + g.normal(0, .03, (n, 1, 3)); C = a + np.array([s * .42, -.07, -.33]) * u + np.array([0, .30, 0]) * u ** 3 + g.normal(0, .012, (n, 1, 3)) * (1 - u); C = ecarter(C.reshape(-1, 3), .045)[0].reshape(n, 7, 3); t.cartes(g, C, np.full(n, .07), [2, 3], 3, torsion=.8, effile=.75)
@poil('Barbe de trois jours')
def barbe_3j(g, t): barbe_(g, t, lambda p: np.maximum(zones.barbe(p), MOU(p)), 1000, .07, .015, .10, 1, (2,))
@poil('Barbe courte')
def barbe_courte(g, t): barbe_(g, t, zones.barbe, 1300, .17, .05, .11, 2); mous_(g, t, 420, .14, .025)
@poil('Barbe')
def barbe(g, t): barbe_(g, t, zones.barbe, 2100, lambda P: .24 + .26 * zones.ss(6.9, 6.5, P[:, 1]), .12, .085, 4); mous_(g, t)
@poil('Longue barbe')
def barbe_longue(g, t): barbe_(g, t, zones.barbe, 1300, lambda P: .3 + 1.5 * zones.ss(6.95, 6.45, P[:, 1]) * zones.ss(.5, 1.2, P[:, 2]), .16, .12, 6, (3, 0, 1), .07); mous_(g, t, 800, .2, .035)
@poil('Bouc')
def bouc(g, t): barbe_(g, t, menton, 420, .3, .08, .11, 3); mous_(g, t, 420, .16, .03)
@poil('Collier')
def collier(g, t): barbe_(g, t, lambda p: zones.barbe(p) * zones.ss(6.78, 6.6, p[..., 1] - .5 * np.clip(np.abs(p[..., 0]) - .55, 0, 1) * 1.6), 900, .26, .1, .12, 3)
@poil('Favoris')
def favoris(g, t): barbe_(g, t, lambda p: zones.barbe(p) * (np.abs(p[..., 0]) > .52), 620, .2, .07, .11, 2)

if __name__ == '__main__':
    os.makedirs(OUT + '/cheveux', exist_ok=True); atlas(); cat = {'cheveux': {'chauve': {'nom': 'Chauve', 'rase': .15}}, 'pilosites': {'aucune': {'nom': 'Aucune'}}}
    for id, (nom, rase, f) in S.items():
        cat['cheveux'][id] = {'nom': nom, 'rase': rase}
        if SEUL and id not in SEUL: continue
        t = Tas(); r = f(np.random.default_rng(abs(sum(ord(c) * (i + 3) for i, c in enumerate(id)))), t); c, g2 = r if isinstance(r[1], float) else (r, .0); ecrire(id, nom, 'cheveux', t, c, .5, g2)
    for id, (nom, f) in B.items():
        cat['pilosites'][id] = {'nom': nom}
        if SEUL and id not in SEUL: continue
        t = Tas(); f(np.random.default_rng(len(id) * 7), t); ecrire(id, nom, 'pilosite', t, None, .55, .3)
    json.dump(cat, open(OUT + '/cheveux/catalogue.json', 'w'), ensure_ascii=False, separators=(',', ':'))
